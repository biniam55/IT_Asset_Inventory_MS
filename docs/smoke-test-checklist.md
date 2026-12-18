# Smoke Test Checklist

Run through this checklist after each deployment or major change.

## 1. Authentication

> **Dev mode (http://localhost:3000):** skip the HTTPS item — it only applies to the Docker deployment.

- [ ] Login page loads (in Docker mode: over HTTPS with self-signed cert warning — accept it)
- [ ] Login with super admin credentials succeeds
- [ ] Invalid password shows generic error (no user enumeration)
- [ ] Logout clears session and redirects to login
- [ ] Audit Logs page shows `login` and `logout` entries

## 2. Administration

- [ ] Create a branch (super admin)
- [ ] Create a department under that branch
- [ ] Create a user (e.g., branch technician) assigned to the branch
- [ ] Audit Logs page shows `create` entries for user/branch/department
- [ ] Log in as the technician — sidebar only shows permitted items

## 3. Asset Registration

- [ ] Register a laptop with full computer details (hostname, specs, ME/Netskope)
- [ ] Register a monitor, printer, scanner, copy machine, and UPS
- [ ] Attempt to register a duplicate serial number (same branch + category) — 409 conflict shown
- [ ] Same serial in a *different* branch is allowed
- [ ] Asset list shows all registered assets with correct badges
- [ ] Asset detail page renders category-specific technical details
- [ ] Edit an asset — changes save and appear in audit log with before/after diff
- [ ] Delete an asset — disappears from list; audit log shows `soft_delete`

## 4. Inventory Sessions

- [ ] Create a session for a branch with a target count
- [ ] Register an asset while the session is selected
- [ ] Session detail page shows updated collected count
- [ ] Progress report (`/reports`) shows the session with correct percentage
- [ ] Deleting a session requires it not to be locked

## 5. Reports & Dashboard

- [ ] Dashboard shows real counts (not zeros) after registering assets
- [ ] Category/condition/status breakdowns match registered assets
- [ ] Branch breakdown links filter the asset list correctly
- [ ] Excel export downloads a valid .xlsx that opens in Excel
- [ ] Reports page progress bars reflect session completion

## 6. Excel Import

- [ ] Download the import template (export with no assets or minimal fields)
- [ ] Fill in 2–3 rows: valid asset, duplicate serial, unknown category
- [ ] Preview shows which rows will import and which will be skipped with reasons
- [ ] Confirm import — valid rows appear in asset list
- [ ] Audit Logs shows `bulk_import` with imported/skipped counts

## 7. Offline Sync

- [ ] Open the app, then switch browser to offline (DevTools → Network → Offline)
- [ ] Offline banner appears; SyncButton shows "Offline + pending count"
- [ ] Register an asset while offline — "saved offline" message shown
- [ ] Go back online — sync triggers automatically within ~1.5s
- [ ] Synced asset appears in the asset list
- [ ] Force a conflict (register duplicate serial offline, sync) — conflict page shows both versions
- [ ] Resolve the conflict with server or client version
- [ ] Sync Operations page lists pending/failed/synced ops with retry working

## 8. Docker Deployment

- [ ] `docker compose -f docker/docker-compose.yml config` validates
- [ ] `.env.production` exists with a strong generated `JWT_SECRET` (never committed)
- [ ] Certs generated: `bash docker/generate-certs.sh`
- [ ] `docker compose -f docker/docker-compose.yml up -d --build` starts all three services
- [ ] `docker compose -f docker/docker-compose.yml ps` shows app/mongo/nginx healthy
- [ ] https://localhost serves the app through nginx with TLS
- [ ] Seed script creates the super admin on first boot
- [ ] Change the seeded admin password immediately after first login

## 9. Security Spot Checks

- [ ] Unauthenticated API call returns 401 (e.g., `curl /api/assets` without cookie)
- [ ] Technician cannot access another branch's assets (403)
- [ ] Technician cannot open `/users` or `/audit-logs` (role-gated)
- [ ] JWT cookie is httpOnly (inspect in DevTools → Application → Cookies)
- [ ] `.env.production` is not in `git status`
