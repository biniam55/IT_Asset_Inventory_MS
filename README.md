# IT Asset Inventory System

An enterprise IT Asset Inventory Management System for tracking and managing IT equipment across company branches. Designed for offline-first use by field technicians on tablets, with centralized reporting for IT managers and directors.

---

## Documentation

| Document | Description |
|---|---|
| [Architecture Reference](docs/architecture.md) | System design, database schema, auth flow, API endpoints, offline sync design |
| [Deployment Guide](docs/deployment.md) | Docker setup, TLS certificate, MongoDB backup, firewall configuration |
| [User Guide](docs/user-guide.md) | Per-role instructions for all users: Super Admin, IT Admin, Technician, Manager, Director |

---

## Quick Start (Development)

### Prerequisites
- Node.js 22+
- MongoDB running locally on port 27017

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local — no changes needed for local dev

# 3. Seed the database (creates super admin + asset categories)
npm run seed

# 4. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

**Default credentials:**
- Email: `admin@company.com`
- Password: `ChangeMe@123`

> Change this password immediately after first login.

---

## Quick Start (Production / Docker)

```bash
# 1. Configure environment
cp .env.production.example .env.production
# Edit .env.production — set JWT_SECRET and admin credentials

# 2. Generate self-signed TLS certificate
cd docker && bash generate-certs.sh && cd ..

# 3. Build and start
docker compose -f docker/docker-compose.yml --env-file .env.production up -d --build

# 4. Seed the database
docker compose -f docker/docker-compose.yml exec app npm run seed
```

Navigate to `https://<server-ip>` on any LAN-connected device.

For detailed deployment instructions see [docs/deployment.md](docs/deployment.md).

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS v4 |
| UI Components | Radix UI primitives (shadcn-style), Lucide Icons |
| Backend | Next.js Route Handlers, TypeScript |
| Database | MongoDB 7 (native driver — no ORM) |
| Validation | Zod (shared client + server schemas) |
| Auth | JWT in httpOnly cookies, bcrypt password hashing |
| Offline | Service Worker, IndexedDB, custom SyncEngine |
| Infrastructure | Docker, Docker Compose, Nginx (TLS termination) |

---

## User Roles

| Role | Access |
|---|---|
| Super Admin | Full system: users, branches, all assets, audit logs |
| IT Admin | Inventory management across authorized branches |
| Branch Technician | Asset registration in assigned branch; offline capable |
| IT Manager | View inventory and reports across authorized branches |
| Director | Read-only executive dashboard and reports |

---

## Development Milestones

| Milestone | Status | Description |
|---|---|---|
| 1 — Foundation | ✅ Complete | Auth, user/branch/department management, Docker, PWA |
| 2 — Asset Registration | 🔄 Next | Category-aware forms, duplicate detection, full CRUD |
| 3 — Asset Management | ⏳ Pending | Search, filters, inventory sessions |
| 4 — Offline-First | ⏳ Pending | IndexedDB queue, SyncEngine, conflict resolution |
| 5 — Dashboard & Reports | ⏳ Pending | Charts, statistics, Excel/PDF export |
| 6 — Polish & Testing | ⏳ Pending | Responsive, accessibility, security audit, tests |
| 7 — Deployment | ⏳ Pending | Production hardening, data migration/import tool |

---

## Project Structure

```
it-asset-inventory/
├── app/            # Next.js App Router (pages + API routes)
├── components/     # React components
├── lib/            # Business logic, DB, auth, utilities
├── types/          # TypeScript type definitions
├── hooks/          # React hooks
├── scripts/        # Database seed and migration scripts
├── docker/         # Dockerfile, docker-compose, nginx, certs
├── public/         # Static files, PWA manifest, service worker
└── docs/           # Architecture, deployment, and user documentation
```

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run seed` | Seed database (super admin + asset categories) |
| `npm run type-check` | TypeScript type checking |
| `npm run lint` | ESLint |
