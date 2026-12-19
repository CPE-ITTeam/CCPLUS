# CC-Plus Onboarding & Administration Guide

Follow these steps in order after installing CC-Plus and creating your consortium tenant:

## 0. Server & Consortium Initialization (ServerAdmin)
- Verify global SMTP mail settings and default locale/time zone under **Server → Server Settings**.
- Confirm background queue workers (`php artisan queue:work` via systemd or Supervisor) are running.
- Create or activate your consortium tenant under **Consortia**.

## 1. Organization Structure (Types → Institutions → Groups)
Import or create organizational records in dependency order:
1. **Institution Types** *(ConsoAdmin)*: Define institution categories first if groups restrict membership by type.
2. **Institutions**: Add or import member institutions with unique Local IDs, IP ranges, and fiscal year / time zone settings.
3. **Institution Groups**: Create consortial or subgroup collections and assign member institutions.

> **Tip:** Every dataset page includes an **Export** option to generate a two-tab `.xlsx` workbook (`How to Import` guide + data tab).

## 2. Platforms & Full COUNTER Registry Refresh
- Fresh installations seed the baseline COUNTER Registry.
- Open **Platforms** and run **Bulk Action → Full Registry Refresh** (or `php artisan ccplus:refresh-registry`) to sync the latest vendor SUSHI URLs, supported reports (`PR`, `DR`, `TR`, `IR`), and required credential fields.

## 3. Platform Connections & SUSHI Credentials
- **Multi-Institution / Consortium Rollouts:** Toggle platforms and reports on **Credentials → Connections** first. CC-Plus automatically creates `Incomplete` credential stubs for every eligible institution—then **Export** on **Credentials**, fill in the keys, and **Import**.
- **Single Institution Onboarding:** Go to **Credentials → Export**, choose **All Active Platforms — Onboarding Setup Sheet**, fill in only the platforms your library subscribes to (leaving grayed-out cells and unused rows untouched), and **Import**.

## 4. Initial Manual Harvest (Historical Backfill)
- Open **Harvests → Manual Harvest**, select target Platforms, Institutions/Groups, and a `From / To` month range to backfill historical usage.
- Monitor progress in **Harvest Queue** and inspect completion statuses in **Harvest Log**.

## 5. Build, Run & Save Reports
- Open **Reports → Run / Build Report** to query usage across `PR`, `DR`, `TR`, and `IR` metrics and save recurring views under **Saved Reports**.

## 6. Invite Additional Users & Assign Roles
- Add institutional administrators or read-only report viewers under **Users** (or **Account → Users** for single-institution tenants).

## 7. Audit Credentials & Resolve Bad Credentials
- Use **Credentials → Credentials Audit** to verify Platform and Institution validation status across active connections.
- Review **Credentials → Bad Credentials** to resolve invalid Customer IDs, Requestor IDs, API Keys, or IP-whitelist blocks flagged during harvests.
