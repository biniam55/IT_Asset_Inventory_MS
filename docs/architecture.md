# IT Asset Inventory System — Architecture Reference

## 1. Overview

The IT Asset Inventory System is a centralized, offline-capable web application that replaces the company's manual Excel-based inventory process. It runs entirely on the company LAN and does not depend on any external cloud service.

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Company LAN                            │
│                                                             │
│  ┌────────────┐    ┌───────────────────────────────────┐    │
│  │  Tablets   │    │         Docker Host               │    │
│  │  Laptops   │◄──►│  ┌─────────────────────────────┐  │    │
│  │  Desktops  │    │  │  Nginx (port 80 → 443)      │  │    │
│  └────────────┘    │  └────────────┬────────────────┘  │    │
│                    │               │ HTTPS              │    │
│  ┌────────────┐    │  ┌────────────▼────────────────┐  │    │
│  │ IT Managers│◄──►│  │  Next.js App (port 3000)   │  │    │
│  │ Directors  │    │  │  - React UI (App Router)   │  │    │
│  └────────────┘    │  │  - API Route Handlers      │  │    │
│                    │  │  - JWT Auth Middleware      │  │    │
│                    │  └────────────┬────────────────┘  │    │
│                    │               │                    │    │
│                    │  ┌────────────▼────────────────┐  │    │
│                    │  │  MongoDB (port 27017)       │  │    │
│                    │  │  - Persistent volume        │  │    │
│                    │  └─────────────────────────────┘  │    │
│                    └───────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### Containers

| Container | Image | Purpose |
|---|---|---|
| `it-asset-app` | Custom (Node 22 Alpine) | Next.js application server |
| `it-asset-mongo` | mongo:7 | Primary data store |
| `it-asset-nginx` | nginx:alpine | TLS termination, reverse proxy, rate limiting |

---

## 3. Application Architecture

The application follows a layered architecture within a single Next.js monorepo.

```
Browser (PWA)
│
├── UI Layer
│   ├── React Server Components (data-heavy read pages)
│   └── React Client Components (forms, interactive UI)
│
├── Offline Layer (browser only)
│   ├── Service Worker (app shell caching, offline fallback)
│   ├── IndexedDB (pending operations queue, cached session)
│   └── SyncEngine (upload queue, retry, conflict detection)
│
└── HTTP (fetch to Next.js API)
        │
        ├── Edge Middleware (JWT verification, route protection)
        │
        └── Next.js Route Handlers (/api/*)
                ├── Auth middleware (requireAuth, requireRole)
                ├── Branch access enforcement
                ├── Zod validation
                ├── Business logic services
                ├── Audit logging
                └── MongoDB (native driver)
```

---

## 4. Folder Structure

```
it-asset-inventory/
│
├── app/                        # Next.js App Router
│   ├── (auth)/login/           # Login page (unauthenticated)
│   ├── (dashboard)/            # Authenticated layout group
│   │   ├── layout.tsx          # App shell: sidebar + topbar
│   │   ├── dashboard/          # Main dashboard
│   │   ├── assets/             # Asset list, detail, registration
│   │   ├── inventory/          # Inventory sessions
│   │   ├── branches/           # Branch management
│   │   ├── departments/        # Department management
│   │   ├── users/              # User management
│   │   ├── reports/            # Reports and exports
│   │   ├── audit-logs/         # Audit log viewer
│   │   └── settings/           # System settings
│   ├── api/                    # Route Handlers (backend API)
│   │   ├── auth/               # Login, logout, refresh, me
│   │   ├── assets/             # Asset CRUD + sync endpoint
│   │   ├── branches/           # Branch CRUD
│   │   ├── departments/        # Department CRUD
│   │   ├── users/              # User CRUD
│   │   ├── inventory-sessions/ # Session CRUD
│   │   ├── dashboard/          # Aggregated stats
│   │   ├── reports/            # Export endpoints
│   │   └── sync/               # Offline sync submission
│   └── offline/                # Offline fallback page
│
├── components/
│   ├── ui/                     # Primitive UI components (shadcn-style)
│   ├── layout/                 # Sidebar, TopBar
│   ├── assets/                 # Asset table, forms per category
│   ├── dashboard/              # Stat cards, charts
│   ├── sync/                   # Sync status bar, conflict resolver
│   └── common/                 # PageHeader, EmptyState, LoadingSpinner
│
├── lib/
│   ├── db/                     # MongoDB connection + typed collections
│   ├── auth/                   # JWT sign/verify, password hashing, middleware
│   ├── offline/                # IndexedDB schema, SyncEngine
│   ├── validations/            # Zod schemas (shared client + server)
│   ├── services/               # Business logic (asset, audit, report)
│   ├── utils/                  # ULID generator, pagination, response helpers
│   └── constants/              # Roles, asset categories, conditions, navigation
│
├── types/                      # TypeScript type definitions
├── hooks/                      # React hooks (useAuth, useSyncStatus, etc.)
├── scripts/                    # seed.ts, migrate.ts
├── docker/                     # Dockerfile, docker-compose, nginx, certs
├── public/                     # Static files, manifest.json, sw.js, icons
└── docs/                       # This documentation
```

---

## 5. Database Schema

### Collections

#### `users`
Stores all system user accounts.

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `employeeId` | String | Company employee ID |
| `fullName` | String | |
| `email` | String | Unique, lowercase |
| `passwordHash` | String | bcrypt, cost 12 |
| `role` | Enum | See roles below |
| `status` | Enum | active / inactive / suspended |
| `primaryBranchId` | ObjectId | Required for technicians |
| `primaryBranchName` | String | Snapshot for display |
| `authorizedBranchIds` | ObjectId[] | Branches this user can access |
| `lastLogin` | Date | |
| `createdAt` / `updatedAt` | Date | |
| `createdBy` | ObjectId | |

#### `branches`
Company branches created by Super Admin.

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `code` | String | Unique, uppercase (e.g., "HQ", "BR01") |
| `name` | String | Full branch name |
| `region` | String | Optional grouping |
| `address` | String | |
| `status` | Enum | active / inactive |

#### `departments`
Departments and divisions within a branch.

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `branchId` | ObjectId | Parent branch |
| `branchName` | String | Snapshot |
| `name` | String | Department name |
| `divisionName` | String | Sub-division / section |
| `status` | Enum | active / inactive |

#### `assetCategories`
Configurable asset type definitions.

| Field | Type | Notes |
|---|---|---|
| `code` | String | "LAPTOP", "PRINTER", etc. |
| `name` | String | Display name |
| `detailsSchema` | String | Which details schema applies |
| `icon` | String | Lucide icon name |
| `isActive` | Boolean | |
| `sortOrder` | Number | |

#### `assets` (core collection)

Uses a **discriminated union** pattern: common base fields plus a `details` subdocument whose structure varies by `categoryCode`.

**Base fields (all categories):**

| Field | Type | Notes |
|---|---|---|
| `internalAssetId` | String | ULID — permanent, system-generated |
| `serialNumber` | String | Manufacturer serial; nullable |
| `assetTag` | String | Physical label |
| `categoryCode` | Enum | LAPTOP / DESKTOP / MONITOR / etc. |
| `manufacturer` | String | |
| `model` | String | |
| `branchId` | ObjectId | Permanent reference |
| `branchName` | String | **Snapshot** — preserved if branch renamed |
| `departmentId` | ObjectId | |
| `departmentName` | String | Snapshot |
| `divisionName` | String | Snapshot |
| `physicalLocation` | String | Room / floor / desk |
| `condition` | Enum | good / fair / poor / faulty / retired |
| `inventoryStatus` | Enum | inventoried / pending / missing / disposed |
| `currentUserName` | String | Free text — person using the asset |
| `inventoryTakenBy` | ObjectId | User who recorded this |
| `inventoryTakenByName` | String | Snapshot |
| `inventoryDate` | Date | |
| `inventorySessionId` | ObjectId | Optional link to annual session |
| `details` | Object | Category-specific subdocument |
| `syncOperationId` | String | Idempotency key from offline client |
| `source` | Enum | online / offline_sync |
| `remarks` | String | |
| `isDeleted` | Boolean | Soft delete |

**Computer details** (Laptop, Desktop):

| Field | Notes |
|---|---|
| `hostname` | Computer name |
| `processor` / `ram` / `storage` | Hardware specs |
| `operatingSystem` / `osVersion` / `osInstallDate` | OS info |
| `ipAddress` / `macAddress` | Network |
| `domainJoined` / `domainName` | Domain membership |
| `manageEngineStatus` | installed / not_installed / unknown |
| `netskopeStatus` | installed_active / installed_inactive / not_installed / unknown |
| `memoryTagNumber` | Physical RAM tag label |
| `linkedMonitorAssetId` | Reference to separately registered monitor |

**Monitor details:** screenSize, resolution, panelType, connectionType

**Printer details:** printerType, isNetworked, ipAddress, tonerModel, isColorPrinter

**Scanner details:** scannerType, isNetworked, ipAddress

**Copy Machine details:** isMFP, isNetworked, ipAddress, tonerModel, isColorCopier

**UPS details:** capacity, upsType, batteryStatus, connectedEquipment

#### `inventorySessions`
Annual inventory collection events per branch.

| Field | Notes |
|---|---|
| `name` | e.g., "2024 Annual Inventory — HQ" |
| `year` | Integer |
| `branchId` / `branchName` | |
| `assignedTechnicianIds` | |
| `status` | planned / in_progress / completed / cancelled |
| `targetAssetCount` / `collectedCount` | Progress tracking |
| `isLocked` | Prevents edits after completion |

#### `syncOperations`
Server-side idempotency tracker for offline submissions.

| Field | Notes |
|---|---|
| `operationId` | UUID from client — unique key |
| `status` | pending / processing / completed / failed / conflict |
| `operationType` | create_asset / update_asset |
| `payload` | Original submitted data |
| `resultResourceId` | The asset _id created/updated |
| `conflictDetails` | Server vs client versions if conflict |
| TTL | Auto-deleted 90 days after `processedAt` |

#### `auditLogs`
Immutable record of all system actions. TTL: 2 years.

---

## 6. Authentication & Authorization

### Authentication flow

```
1. POST /api/auth/login  →  verify password  →  issue JWT (httpOnly cookie)
2. Every request         →  Edge Middleware   →  verify JWT  →  inject user headers
3. API routes            →  requireAuth()     →  read payload from cookie
4. After 8h (online)     →  refresh token     →  new access token issued silently
5. Offline mode          →  JWT valid 24h     →  technician works without re-auth
```

### Token storage

Tokens are stored in `httpOnly` cookies — not `localStorage`. This prevents JavaScript-based XSS attacks from stealing tokens.

| Cookie | TTL | Path |
|---|---|---|
| `iam_access_token` | max(JWT_EXPIRES_IN, 24h) | `/` |
| `iam_refresh_token` | 7 days | `/api/auth` |

### Role-Based Access Control (RBAC)

| Role | Key Permissions |
|---|---|
| `super_admin` | Full system access, user management, all branches |
| `it_admin` | Manage inventory and departments across authorized branches |
| `branch_technician` | Register and edit assets in assigned branches only |
| `it_manager` | View inventory, generate reports, authorized branches |
| `director` | Read-only dashboard and reports, all branches |

**Branch access is enforced at the query level** — the MongoDB filter always includes the user's authorized branch IDs. Frontend filtering alone is never trusted.

---

## 7. Offline Synchronization

### Client-side components

```
IndexedDB (via idb library)
├── pendingOps store     — queue of unsynced operations
│     { operationId, type, payload, status, retryCount, ... }
└── session store        — cached auth token + user profile

SyncEngine (runs in browser main thread)
├── Triggered by: network restore, app open, manual sync button
├── Reads all pendingOps with status = "pending"
├── For each op: POST /api/sync/submit
└── Handles: success, conflict, transient failure (exponential backoff)
```

### Sync flow

```
Offline: Technician registers asset
  → generateOperationId() (UUID v4)
  → Save to IndexedDB with status = "pending"
  → Show "Saved locally — pending sync" badge

Online restored:
  → SyncEngine.startSync()
  → For each pending op:
      POST /api/sync/submit { operationId, type, payload }
      Server checks syncOperations for operationId:
        ├─ Already exists + completed → return success (idempotent)
        ├─ New → validate → save asset → mark completed
        └─ Conflict → return conflict details

  On success:   mark IndexedDB op as "synced"
  On conflict:  mark as "conflict" → show resolution UI
  On failure:   increment retryCount, exponential backoff (1s→60s max)
                after 10 retries → flag "manual_intervention_required"
```

### Conflict detection

A conflict is raised when an asset with the same `serialNumber + branchId + categoryCode` was created or modified server-side while the client was offline. The server returns both versions; the technician chooses which to keep.

---

## 8. API Endpoints

All endpoints return `{ success: boolean, data?, error?, pagination? }`.

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | None | Authenticate and receive tokens |
| POST | `/api/auth/logout` | Any | Clear tokens |
| POST | `/api/auth/refresh` | Refresh cookie | Issue new access token |
| GET | `/api/auth/me` | Any | Get current user profile |

### Users
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/users` | Super Admin | List users |
| POST | `/api/users` | Super Admin | Create user |
| GET | `/api/users/[id]` | Self or Super Admin | Get user |
| PATCH | `/api/users/[id]` | Super Admin | Update user |
| DELETE | `/api/users/[id]` | Super Admin | Deactivate user |

### Branches
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/branches` | Any (filtered) | List authorized branches |
| POST | `/api/branches` | Super Admin | Create branch |
| GET | `/api/branches/[id]` | Any | Get branch |
| PATCH | `/api/branches/[id]` | Super Admin | Update branch |
| DELETE | `/api/branches/[id]` | Super Admin | Deactivate branch |

### Departments
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/departments` | Any (filtered) | List departments |
| POST | `/api/departments` | Super Admin, IT Admin | Create department |
| GET | `/api/departments/[id]` | Any | Get department |
| PATCH | `/api/departments/[id]` | Super Admin, IT Admin | Update |
| DELETE | `/api/departments/[id]` | Super Admin | Deactivate |

### Assets *(Milestone 2)*
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/assets` | Any (branch-filtered) | List assets with filters |
| POST | `/api/assets` | Tech, IT Admin, Super Admin | Register asset |
| GET | `/api/assets/[id]` | Any (branch access) | Get asset detail |
| PATCH | `/api/assets/[id]` | Tech (own branch), IT Admin | Update asset |
| DELETE | `/api/assets/[id]` | IT Admin, Super Admin | Soft delete |

### Sync
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/sync/submit` | Any | Submit offline operation (idempotent) |

---

## 9. Key Design Decisions

### Why no ORM?
The MongoDB native driver gives direct control over queries, projections, and aggregations. An ORM (like Mongoose) adds overhead and abstraction that isn't needed when the data model is well-defined.

### Why ULID for asset IDs?
ULIDs are:
- Sortable by creation time (unlike UUID v4)
- URL-safe (no special characters)
- Globally unique without a database round-trip
- Usable offline (the client can generate one before syncing)

This means a technician's offline device can assign a permanent asset ID locally, and the server accepts it without collision risk.

### Why name snapshots on assets?
Branch names, department names, and technician names are **denormalized** (copied) onto each asset record at the time of creation. If a branch is renamed later, historical inventory records still show the name that was correct at collection time. References (`branchId`) are also kept for filtering and joining.

### Why custom SyncEngine instead of Background Sync API?
The Background Sync API (Service Worker) has inconsistent browser support and doesn't fire when the browser tab is closed on some platforms. The custom SyncEngine runs in the main browser context whenever the app is open, with explicit retry logic, user-visible status, and conflict reporting.

### Why `httpOnly` cookies for JWT?
Tokens in `localStorage` are readable by any JavaScript running on the page — including injected scripts. `httpOnly` cookies are inaccessible to JavaScript entirely; only the browser sends them with requests.

---

## 10. Real-Time Updates — Deferred Decision

Real-time push (WebSockets or Server-Sent Events) was evaluated and **deliberately deferred** for Phase 1. The system uses standard HTTP fetch — data loads on page navigation and refreshes on user action.

**Rationale:** Inventory collection is an annual batch event, not a continuous high-frequency operation. Polling on page load is sufficient for the usage pattern. Full-duplex WebSockets would complicate the Docker deployment (sticky sessions, connection limits) without meaningful benefit for this phase.

**If live dashboard updates become a requirement** (e.g., managers watching progress in real time during collection day), the recommended approach is **Server-Sent Events (SSE)** via a Next.js Route Handler streaming response — one-directional server push, no extra infrastructure, automatic browser reconnect. This can be added to the dashboard stats endpoint without changing the rest of the architecture.

---

## 11. Future Phase 2 — Asset Lifecycle

The database is designed to accommodate Phase 2 without schema redesign:

- **`assetAssignments`** collection: records who each asset is assigned to, with start/end dates and signed document references.
- **`assetTransactions`** collection: handover, return, exchange, temporary department assignment events.
- The `assets.currentUserName` free-text field migrates to a foreign key to `employees` and to the active `assetAssignment`.
- The five-year laptop eligibility clock starts from the **first assignment date** in `assetAssignments`, not `assets.createdAt`.
- Branch technician scope remains unchanged — they still only access their assigned branches.
