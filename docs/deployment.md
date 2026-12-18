# IT Asset Inventory System — Deployment Guide

## Prerequisites

The server must have the following installed:

- **Docker** 24.0 or later
- **Docker Compose** v2 (bundled with Docker Desktop; or `docker compose` plugin)
- **OpenSSL** (for certificate generation — usually pre-installed on Linux)
- At least **4 GB RAM** and **20 GB disk space**
- A static IP address on the company LAN

---

## Step 1 — Prepare the server

```bash
# Confirm Docker is running
docker --version
docker compose version

# Create a directory for the project
mkdir -p /opt/it-asset-inventory
cd /opt/it-asset-inventory
```

Copy the entire project folder to the server, or clone it from your repository.

---

## Step 2 — Configure environment variables

```bash
# Copy the example file
cp .env.production.example .env.production

# Edit with your values
nano .env.production
```

The minimum values you must set:

```env
# A strong random secret — generate with:
# openssl rand -base64 64
JWT_SECRET=<your-64-character-random-secret>

# Change the default admin password
SEED_SUPER_ADMIN_PASSWORD=<YourStrongPassword>
SEED_SUPER_ADMIN_EMAIL=admin@yourcompany.com
```

**Never commit `.env.production` to version control.**

---

## Step 3 — Generate the TLS certificate

The system uses a self-signed certificate for HTTPS on the LAN.

```bash
cd docker
bash generate-certs.sh
```

This creates `docker/certs/server.crt` and `docker/certs/server.key`.

**Optional — use an internal CA certificate instead:**

If your company has an internal Certificate Authority, replace the generated files with your CA-signed certificate and key:

```bash
cp /path/to/your/server.crt docker/certs/server.crt
cp /path/to/your/server.key docker/certs/server.key
```

---

## Step 4 — Build and start the containers

```bash
# From the project root
docker compose -f docker/docker-compose.yml --env-file .env.production up -d --build
```

This starts three containers:
- `it-asset-nginx` — HTTPS reverse proxy on ports 80 and 443
- `it-asset-app` — Next.js application
- `it-asset-mongo` — MongoDB database

Check that all containers are running:

```bash
docker compose -f docker/docker-compose.yml ps
```

Expected output:
```
NAME               STATUS
it-asset-nginx     Up
it-asset-app       Up
it-asset-mongo     Up (healthy)
```

---

## Step 5 — Run the database seed

This creates the super admin account and all asset categories:

```bash
docker compose -f docker/docker-compose.yml exec app npm run seed
```

Expected output:
```
✓ Indexes created
✓ Asset categories seeded (7 categories)
✓ Super admin created: admin@yourcompany.com

⚠️  Change the default password immediately after first login!
```

---

## Step 6 — Verify the installation

Open a browser on a computer connected to the company LAN and navigate to:

```
https://<server-ip-address>
```

You will see a browser certificate warning because the certificate is self-signed. Accept the warning (details below under "Trusting the certificate").

Log in with the credentials you set in `.env.production`.

---

## Trusting the Self-Signed Certificate

To avoid the browser warning on every device:

### Windows (IT admin distributes via Group Policy)

1. Export `docker/certs/server.crt`
2. Open `certmgr.msc` on the client machine
3. Navigate to **Trusted Root Certification Authorities → Certificates**
4. Right-click → **All Tasks → Import**
5. Select `server.crt` and complete the wizard

### Android / iOS (tablets used by technicians)

Install the certificate as a trusted CA in device settings. The exact path varies by device:
- Android: **Settings → Security → Install from storage**
- iOS: **Settings → General → VPN & Device Management → Install Profile**

### For the PWA to install correctly

The browser requires HTTPS with a trusted certificate before allowing "Add to Home Screen" (PWA installation). Distributing the certificate via Group Policy on managed devices is the recommended approach.

---

## Updating the Application

To deploy a new version:

```bash
# Pull latest code
git pull

# Rebuild and restart — zero-downtime is not guaranteed during rebuild
docker compose -f docker/docker-compose.yml --env-file .env.production up -d --build app

# If database schema changes require re-seeding (categories only — safe to re-run)
docker compose -f docker/docker-compose.yml exec app npm run seed
```

---

## MongoDB Backup

### Automated daily backup (recommended)

Create a cron job on the host server:

```bash
# Edit crontab
crontab -e

# Add this line — runs at 2:00 AM every day
0 2 * * * docker exec it-asset-mongo mongodump --db it_asset_inventory --out /data/backup/$(date +\%Y-\%m-\%d) --quiet
```

The backup is written inside the container. Mount a host directory to persist it:

Add this volume to the `mongo` service in `docker-compose.yml`:
```yaml
volumes:
  - mongo-data:/data/db
  - /opt/backups/mongodb:/data/backup
```

### Manual backup

```bash
# Create a backup
docker exec it-asset-mongo mongodump \
  --db it_asset_inventory \
  --out /data/backup/manual-$(date +%Y-%m-%d) \
  --quiet

# Copy to host
docker cp it-asset-mongo:/data/backup/manual-$(date +%Y-%m-%d) ./backups/
```

### Restore from backup

```bash
# Copy backup into container
docker cp ./backups/2024-12-01 it-asset-mongo:/data/restore/

# Restore
docker exec it-asset-mongo mongorestore \
  --db it_asset_inventory \
  --drop \
  /data/restore/2024-12-01/it_asset_inventory
```

**`--drop` removes existing data before restoring. Use with caution.**

---

## Monitoring

### View application logs

```bash
# All containers
docker compose -f docker/docker-compose.yml logs -f

# Application only
docker compose -f docker/docker-compose.yml logs -f app

# Last 100 lines
docker compose -f docker/docker-compose.yml logs --tail=100 app
```

### Check container resource usage

```bash
docker stats it-asset-app it-asset-mongo it-asset-nginx
```

### MongoDB status

```bash
docker exec -it it-asset-mongo mongosh --eval "db.adminCommand('serverStatus').ok"
```

---

## Stopping and Restarting

```bash
# Stop all containers (data is preserved in volumes)
docker compose -f docker/docker-compose.yml down

# Start again
docker compose -f docker/docker-compose.yml up -d

# Restart a single container
docker compose -f docker/docker-compose.yml restart app
```

---

## Firewall Configuration

On the Docker host server, ensure these ports are accessible from the LAN:

| Port | Protocol | Purpose |
|---|---|---|
| 80 | TCP | HTTP (redirects to 443) |
| 443 | TCP | HTTPS (main application) |

MongoDB port 27017 should **not** be exposed outside the Docker network.

Example using `ufw` (Ubuntu):
```bash
ufw allow 80/tcp
ufw allow 443/tcp
ufw deny 27017/tcp
```

---

## DNS Configuration (Optional)

For a friendly URL instead of an IP address, add a DNS record on your internal DNS server:

```
it-asset.company.local  →  <server-ip-address>
```

Then update `.env.production`:
```env
NEXT_PUBLIC_APP_URL=https://it-asset.company.local
```

And update the CN in `generate-certs.sh` to match the hostname before regenerating the certificate.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Container `it-asset-app` exits immediately | Missing `.env.production` or invalid `JWT_SECRET` | Check `docker logs it-asset-app` |
| `it-asset-mongo` unhealthy | MongoDB not ready yet | Wait 30s; run `docker compose restart app` |
| Login page loads but login fails | Seed not run | Run `npm run seed` inside the app container |
| HTTPS certificate error | Self-signed cert not trusted | Import certificate on client devices |
| "Failed to fetch" on forms | App container unreachable from Nginx | Check `docker compose ps`; ensure `it-asset-app` is Up |
| PWA install prompt not appearing | Not on HTTPS or cert not trusted | Trust the certificate on the device |
