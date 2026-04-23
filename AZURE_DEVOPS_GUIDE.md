# Azure DevOps Integration Guide

This guide walks you through setting up Azure DevOps integration in the Notification Management System.

## Overview

The integration allows the system to:
- **Monitor build pipeline status** — get notified when builds succeed or fail
- **Track work items** — receive alerts when bugs or tasks are assigned to you
- **Watch pull requests** — get notified when PR status changes

All notifications are delivered both in-app and via email (configurable).

---

## Step 1: Create a Personal Access Token (PAT)

1. Go to your Azure DevOps organization: `https://dev.azure.com/{your-org}`
2. Click **User settings** (gear icon in top-right) → **Personal access tokens**
3. Click **+ New Token**
4. Configure:
   - **Name**: `Notification System`
   - **Organization**: Select your organization (or "All accessible organizations")
   - **Expiration**: Set an appropriate expiry
   - **Scopes**:
     - **Build**: Read
     - **Work Items**: Read
     - **Code**: Read (for pull requests)
5. Click **Create** and **copy the token** immediately (it won't be shown again)

> **Security**: Store the PAT securely. The system encrypts it in the database. Never commit it to source control.

---

## Step 2: Configure in the Application

1. Log in to the Notification Management System
2. Navigate to **Azure DevOps** in the sidebar
3. Fill in the configuration form:
   - **Organization**: Your Azure DevOps organization name (the part after `dev.azure.com/`)
   - **Project**: The project name within your organization
   - **Personal Access Token**: Paste the PAT from Step 1
   - **Sync Interval**: How often to poll for changes (default: 5 minutes)
4. Select which **Monitored Events** to track:
   - ✅ Build Status
   - ✅ Work Item Assigned
   - ✅ PR Status Changes
5. Click **Save Configuration**
6. Click **Test Connection** to verify the setup

---

## Step 3: What Gets Synced

### Build Pipelines
Every sync cycle fetches the 10 most recent builds. If a build has completed (succeeded or failed) and no notification exists for it yet, the system creates:
- **High priority** notification for failed builds
- **Low priority** notification for succeeded builds

### Work Items
The system queries work items in your project. When a new work item (Bug, Task, etc.) is found that doesn't have a corresponding notification, it creates a **Medium priority** notification.

### Pull Requests
Completed pull requests are checked. When a PR status change is detected, a **Medium priority** in-app notification is created.

---

## Step 4: Manual Sync

Click **Sync Now** on the Azure DevOps page to trigger an immediate sync instead of waiting for the next scheduled poll.

---

## Step 5: Automatic Polling

In development mode, the Azure poller runs inside the main server process on a 5-minute interval. In production, it runs in the separate worker process:

```bash
cd backend
npm run worker
```

The poller:
1. Finds all active Azure DevOps configurations
2. For each user with an active config, calls `syncAll()`
3. Checks builds, work items, and pull requests
4. Creates notifications for new events
5. Queues email delivery via Bull

---

## API Reference

All Azure DevOps endpoints require authentication.

### Save Configuration
```
POST /api/azure-devops/config
Body: { organization, project, pat, syncIntervalMinutes, monitoredEvents }
```

### Get Configuration
```
GET /api/azure-devops/config
```

### Test Connection
```
POST /api/azure-devops/test-connection
```

### Get Build Statuses
```
GET /api/azure-devops/builds
Returns: Array of { id, buildNumber, status, result, sourceBranch, definition, startTime, finishTime, requestedBy }
```

### Get Work Items
```
GET /api/azure-devops/work-items?type=Bug&assignedTo=John
Query params: type (optional), assignedTo (optional)
Returns: Array of { id, title, state, type, assignedTo, url }
```

### Get Pull Requests
```
GET /api/azure-devops/pull-requests?status=active
Query params: status (active|completed|abandoned)
Returns: Array of { id, title, status, sourceBranch, targetBranch, createdBy, creationDate, repository }
```

### Trigger Sync
```
POST /api/azure-devops/sync
```

---

## Troubleshooting

| Issue | Solution |
|-------|---------|
| "Connection failed" on test | Verify PAT is correct and not expired. Check org/project names match exactly. |
| No builds showing | Ensure the PAT has **Build: Read** scope. Check that the project has build pipelines. |
| No work items showing | Ensure the PAT has **Work Items: Read** scope. |
| No pull requests showing | Ensure the PAT has **Code: Read** scope. |
| Duplicate notifications | The system uses `metadata.buildId`/`workItemId`/`prId` to deduplicate. If you see duplicates, the metadata may have changed. |
| PAT expired | Generate a new PAT and update the configuration in the app. |

---

## Security Best Practices

1. **Use minimal scopes** — only grant Read access to the required areas
2. **Set expiration** — don't create tokens that never expire
3. **Rotate regularly** — update your PAT before it expires
4. **Revoke compromised tokens** immediately via Azure DevOps settings
5. **Use HTTPS** — all Azure DevOps API calls use HTTPS
6. **Don't log PATs** — the system never logs the full PAT value
