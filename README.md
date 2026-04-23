# OneSignal Notification Management System

This project now uses OneSignal as the mobile push channel across the Android app, backend, and website.

## Stack

| Layer | Technology |
|-------|-----------|
| Android | Kotlin, OneSignal SDK, WebView |
| Backend | Node.js, Express, Mongoose |
| Frontend | React, Tailwind CSS, Vite |
| Database | MongoDB |
| Queue | Bull with in-memory fallback |
| Email | Nodemailer |
| Auth | JWT |

## Folder Layout

```text
notification-system/
  backend/
  frontend/
  android-client/
```

## System Flow

```text
Website event / external event
  -> POST /api/notify
  -> MongoDB storage
  -> priority rule engine
  -> OneSignal push delivery
  -> optional email queue
  -> website dashboard + Android WebView portal
```

## What Is Implemented

### Backend

- JWT-protected notification APIs
- MongoDB notification storage
- OneSignal push delivery through the REST API
- user to OneSignal external ID mapping
- priority rule engine
  - banking and critical content -> high
  - work content -> medium
  - social content -> low
- user preferences
  - push notifications enabled
  - email alerts enabled
  - only high-priority alerts
  - daily summary flag
  - configurable rule list
- email queue with retry fallback
- notification read/unread controls
- delivery status tracking for push and email

### Website

- notification dashboard with filters:
  - type
  - priority
  - status
  - date
- trigger notification modal using `POST /api/notify`
- per-notification controls:
  - mark read/unread
  - delete
  - toggle email alert
- settings page for:
  - push notifications
  - email alerts
  - only high priority alerts
  - daily summary flag
  - device label
- automatic sync of the logged-in user to the backend OneSignal external ID

### Android App

- OneSignal SDK integration
- runtime notification permission request
- `OneSignal.login(userId)` after website login via WebView bridge
- OneSignal tags:
  - `role`
  - `email_on`
  - `push_on`
- foreground push display
- click handling with deep-link path routing into the WebView
- WebView shell for the existing website with:
  - JavaScript enabled
  - DOM storage enabled
  - back navigation handling

## Quick Start

### 1. Backend

```bash
cd backend
npm install
copy .env.sample .env
npm run dev
```

Required configuration:

- `MONGODB_URI`
- `JWT_SECRET`
- `EMAIL_*`
- `ONESIGNAL_APP_ID`
- `ONESIGNAL_API_KEY`

Notes:

- If local MongoDB is unavailable, the app falls back to in-memory MongoDB in development.
- If Redis is unavailable, the email queue falls back to in-memory processing.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

- [http://localhost:5173](http://localhost:5173)

Backend URL:

- [http://localhost:5000](http://localhost:5000)

### 3. OneSignal Setup

1. Create a OneSignal app.
2. Copy the app ID and REST API key into `backend/.env`.
3. In the OneSignal dashboard, configure your Android platform credentials.
4. Use the website user ID as the OneSignal external ID.
5. Ensure notifications include a `path` value in their data payload for deep linking.

The backend already sends push payloads in this shape:

```json
{
  "app_id": "YOUR_APP_ID",
  "include_aliases": {
    "external_id": ["userId"]
  },
  "target_channel": "push",
  "headings": {
    "en": "title"
  },
  "contents": {
    "en": "message"
  },
  "data": {
    "path": "/notifications",
    "priority": "high"
  }
}
```

### 4. Android App Setup

Open `android-client` in Android Studio.

Add the following to your local `gradle.properties` or user Gradle properties:

```properties
ONESIGNAL_APP_ID=your-onesignal-app-id
WEB_APP_URL=http://10.0.2.2:5173
```

For a physical device, replace `WEB_APP_URL` with a reachable host, for example:

- `http://192.168.x.x:5173`

Then:

1. Sync Gradle.
2. Run the app on a device or emulator.
3. Log into the website inside the app.
4. Allow notification permission when prompted.
5. Trigger a notification from the website.
6. Tap the push notification and confirm the app opens the right page.

## Main API Endpoints

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/profile`
- `PATCH /api/auth/settings`
- `PATCH /api/auth/push-identity`

### Notifications

- `POST /api/notify`
- `POST /api/notifications`
- `GET /api/notifications`
- `GET /api/notifications/mine`
- `GET /api/notifications/unread-count`
- `GET /api/notifications/:id`
- `PUT /api/notifications/:id`
- `DELETE /api/notifications/:id`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/:id/unread`
- `PATCH /api/notifications/:id/email-alert`
- `PATCH /api/notifications/mark-all-read`

### Email

- `GET /api/emails/logs`
- `POST /api/emails/retry-failed`

## Notify API Payload

```json
{
  "userId": "string",
  "title": "Important Alert",
  "message": "Build failed in production pipeline",
  "type": "event",
  "priority": "HIGH",
  "path": "/notifications"
}
```

## MongoDB Notification Shape

```json
{
  "recipient": "ObjectId",
  "userId": "ObjectId string",
  "title": "Important Alert",
  "message": "Build failed in production pipeline",
  "type": "event",
  "priority": "high",
  "status": "delivered",
  "readStatus": false,
  "pushStatus": "sent",
  "emailAlertEnabled": true,
  "source": "website-event",
  "createdAt": "ISO timestamp"
}
```

## Email Alerts

Alert emails are queued when:

- notification priority is `high`, or
- the user enables broader email alerts

Email format:

```text
Subject: Important Alert
Body: {title} - {message}
```

## Security Notes

- all notification APIs are JWT-protected
- non-admin users cannot target other users through protected flows
- titles and messages are sanitized before storage
- use HTTPS in production for both backend and website
- use a production OneSignal Android configuration before release

## Current Limits

- the daily summary preference is stored, but a scheduled summary sender is not implemented yet
- Android code was updated for OneSignal, but it was not built on a device inside this environment
- if MongoDB is unavailable locally, development data falls back to memory
