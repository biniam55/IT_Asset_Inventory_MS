# IT Asset Inventory System — User Guide

## Who This Guide Is For

This guide covers all five user roles:

- **Super Admin** — sets up and manages the entire system
- **IT Admin** — manages inventory across assigned branches
- **Branch Technician** — registers assets in the field
- **IT Manager** — views inventory and generates reports
- **Director** — views executive dashboards

---

## Logging In

1. Open a browser and navigate to the system URL (provided by your IT administrator, e.g., `https://it-asset.company.local`).
2. Enter your company email address and password.
3. Click **Sign In**.

If you see a certificate warning in your browser, contact your IT administrator — they need to install the security certificate on your device.

> **First login:** The default Super Admin account uses the credentials set during deployment. Change this password immediately after first login (see *Changing Your Password* below).

---

## Changing Your Password

1. Click your name in the top-right corner.
2. Select **Settings**.
3. Navigate to **Change Password**.
4. Enter your current password and your new password.
5. Click **Save**.

Passwords must be at least 8 characters and contain uppercase letters, lowercase letters, and numbers.

---

## Installing the App on a Tablet (Recommended for Technicians)

The system is a Progressive Web App (PWA) — it can be installed on a tablet like a native app and works offline.

### Android tablet
1. Open Chrome and navigate to the system URL.
2. Tap the browser menu (⋮) → **Add to Home Screen**.
3. Tap **Add**. The app icon appears on your home screen.

### iPad
1. Open Safari and navigate to the system URL.
2. Tap the Share button (□↑) → **Add to Home Screen**.
3. Tap **Add**.

Once installed, open the app from the home screen. It opens in full-screen mode without browser chrome.

---

## Working Offline

The app is designed for offline use. Here is what changes when you lose connectivity:

- An **orange banner** appears at the top: *"You are offline — data will sync automatically when connection is restored."*
- The sync indicator in the sidebar changes from green (Connected) to orange (Offline mode).
- You can continue registering assets normally. Each record is saved to your device.
- A badge on the sync indicator shows how many records are waiting to upload.

When you reconnect to the LAN, the app automatically uploads all pending records. You will see the badge count decrease to zero when sync is complete.

**Your data is never lost.** Records saved offline are stored securely on your device until they are confirmed uploaded. Do not clear your browser data or uninstall the app while you have pending records.

---

## For Super Admins

### Initial Setup Sequence

Perform this sequence before any technicians start collecting inventory:

1. **Change the default admin password** (Settings → Change Password)
2. **Create branches** (Administration → Branches → Add Branch)
3. **Create departments** for each branch (Administration → Departments → Add Department)
4. **Create user accounts** for all technicians, admins, and managers (Administration → Users → Add User)

### Creating a Branch

1. Go to **Administration → Branches**.
2. Click **Add Branch**.
3. Fill in:
   - **Branch Code** — short uppercase identifier, e.g., `HQ`, `BR-ADDIS-01`
   - **Branch Name** — full name, e.g., "Addis Ababa Headquarters"
   - **Region** — optional grouping
   - **Address** — optional
4. Click **Save**.

### Creating a Department

1. Go to **Administration → Departments**.
2. Click **Add Department**.
3. Select the **branch** this department belongs to.
4. Enter the **department name** and optional **division / section** name.
5. Click **Save**.

### Creating a User Account

1. Go to **Administration → Users**.
2. Click **Add User**.
3. Fill in the required fields:
   - **Employee ID** — company ID number
   - **Full Name**
   - **Email** — used for login
   - **Password** — the user changes this after first login
   - **Role** — select the appropriate role (see role descriptions below)
4. For **Branch Technicians**: select their **Primary Branch**. They will only be able to access this branch's inventory.
5. For **IT Admins and IT Managers**: select all **Authorized Branches** they should access.
6. Click **Create User**.

### Role Descriptions

| Role | What They Can Do |
|---|---|
| **Super Admin** | Full access to everything — users, branches, departments, all assets, all reports, audit logs |
| **IT Admin** | Manage inventory and departments in their authorized branches; view reports; manage inventory sessions |
| **Branch Technician** | Register and edit assets in their assigned branch; collect inventory offline |
| **IT Manager** | View inventory across authorized branches; view dashboards; generate and export reports |
| **Director** | View the executive dashboard and reports; read-only access |

### Deactivating a User

1. Go to **Administration → Users**.
2. Find the user and click their name.
3. Click **Deactivate Account**.
4. Confirm the action.

Deactivated users cannot log in. Their historical inventory records are preserved.

---

## For Branch Technicians

### Your Daily Workflow

1. **Log in** at the start of your shift — this caches your session for offline use.
2. **Connect to the LAN** (Wi-Fi or cable) if available, to ensure your session is fresh.
3. Navigate to **Assets → Register Asset** and begin collecting inventory.
4. At the end of your shift, check that the sync indicator shows "Connected" and the pending badge shows zero.

### Registering an Asset

1. Go to **Assets → Register Asset** (or tap the **+** button).
2. **Select the asset category** (Laptop, Desktop, Monitor, Printer, etc.). The form updates to show fields relevant to that category.
3. Fill in the **common fields**:
   - **Serial Number / Service Tag** — scan the barcode or type manually. If the device has no serial number, leave blank and add a remark.
   - **Manufacturer** and **Model**
   - **Department** — select from the list or type to search
   - **Physical Location** — room number, floor, or desk location
   - **Current User** — the person currently using this device
   - **Condition** — assess the physical state of the device
   - **Inventory Status** — typically "Inventoried"; use "Missing" if the asset is not physically present
   - **Remarks** — any notes about the device
4. Fill in the **category-specific fields** (see sections below).
5. Click **Save Asset**.

If you are online, the record is saved immediately to the server and the inventory count updates.
If you are offline, the record is saved to your device and will upload automatically when you reconnect.

### Duplicate Serial Number Warning

If you enter a serial number that already exists for another asset in your branch, the system shows a warning: *"An asset with this serial number already exists in this branch."*

- If the serial number belongs to a **different physical device** (some manufacturers reuse serials), proceed and add a remark explaining the situation.
- If you have accidentally scanned the same device twice, discard the new entry.

### Laptop-Specific Fields

| Field | How to Fill |
|---|---|
| **Hostname** | Check System Properties or the sticker on the device |
| **Memory Tag Number** | Physical label on the RAM module, if present |
| **Processor** | Check System Information |
| **RAM** | Check System Information (e.g., "8 GB", "16 GB") |
| **Storage** | Check Disk Management (e.g., "256 GB SSD") |
| **Operating System** | Windows version and build |
| **Domain Joined** | Check System Properties |
| **ManageEngine Status** | Is Endpoint Central agent installed and visible in system tray? |
| **Netskope Status** | Is Netskope client installed? Is it active (connected)? |
| **Linked Monitor** | If a standalone monitor is connected, search for and link its asset record |

### Checking Sync Status

The sync indicator is always visible in the bottom-left of the sidebar:

| Indicator | Meaning |
|---|---|
| Green dot, "Connected" | Online; all records are synced |
| Orange dot, "Offline mode" with a number | Offline; that many records are pending |
| Spinning icon | Currently syncing |

You can also trigger a manual sync at any time by clicking the sync indicator and selecting **Sync Now**.

---

## For IT Admins

### Managing Inventory Sessions

Inventory sessions represent a formal annual inventory collection for a branch.

**Creating a session:**
1. Go to **Inventory Sessions → New Session**.
2. Select the **branch** and the **year**.
3. Enter a **name** (e.g., "2024 Annual Inventory — Addis HQ").
4. Set a **target asset count** if known from the previous year.
5. Assign the **technician(s)** responsible.
6. Click **Create Session**.

Technicians can link their asset registrations to a session, enabling you to track collection progress in real time.

**Closing a session:**
When all assets have been inventoried, change the session status to **Completed**. This locks the session — records linked to it become read-only. This protects the integrity of the annual inventory record.

### Reviewing Offline-Synced Records

When technicians sync their offline records, you may see assets with the **offline_sync** source label. Review these for:
- Missing required fields
- Serial number conflicts
- Incorrect branch or department assignments

Correct any issues by editing the asset record.

---

## Searching and Filtering Assets

1. Go to **Assets**.
2. Use the **search bar** to search by serial number, asset ID, model, manufacturer, hostname, or current user name.
3. Use the **filter panel** to narrow results by:
   - Branch
   - Department
   - Asset category
   - Condition
   - Inventory status
   - Date range
4. Click on any asset row to view its full detail.

### Exporting Assets

1. Apply any filters you need.
2. Click **Export** → choose **Excel (.xlsx)** or **PDF**.
3. The file downloads to your device.

---

## For IT Managers and Directors

### Dashboard

The dashboard provides a real-time summary of:
- Total assets across all authorized branches
- Asset counts by category (laptops, desktops, monitors, printers, UPS, etc.)
- Asset counts by condition
- Inventory collection progress per branch
- Recently registered assets

**Directors** see a simplified executive view focused on totals and collection progress.
**IT Managers** see the full operational dashboard including condition breakdowns and recent activity.

Use the **branch filter** at the top of the dashboard to focus on a specific branch.

### Reports

Go to **Reports** to generate:

| Report | Description |
|---|---|
| **Asset Summary** | All assets with key fields; filterable by branch, category, condition |
| **Inventory Progress** | Collection completion percentage per branch |
| **Asset Condition** | Assets grouped by physical condition |

Each report can be exported as Excel or PDF.

---

## Frequently Asked Questions

**Q: I can't log in. What should I do?**
Contact your IT administrator to check that your account is active and your password is correct. If you forgot your password, an administrator can reset it.

**Q: I registered an asset offline and now I don't see it in the main list.**
Check the sync indicator. If it shows pending records, your device has not yet connected to the LAN. Connect to the company network and wait for the automatic sync, or tap **Sync Now**.

**Q: An asset shows a "Conflict" status after sync.**
This means the same asset was also modified from another device while you were offline. The system shows you both versions. Review the differences and choose which version to keep, or enter corrected values manually.

**Q: I accidentally registered the same asset twice.**
Search for the duplicate by serial number or hostname. Open the duplicate record and use **Delete** (soft delete) to remove it. The original record is preserved. Only IT Admins and Super Admins can delete records.

**Q: The app is asking me to log in again after a day of offline work.**
Offline sessions last 24 hours from your last login. If you work for longer than 24 hours without connecting to the LAN, you will need to log in again when you reconnect. Any offline records you saved are still on your device and will sync after you log in.

**Q: Can I use the app on my personal phone?**
The app works in any modern browser. However, it is designed and tested for tablet use. For best results, use a company-managed tablet or laptop.

**Q: Where are the asset records stored?**
All confirmed records are stored in the central MongoDB database on the company server. Offline records are temporarily stored on your device until they are synced.
