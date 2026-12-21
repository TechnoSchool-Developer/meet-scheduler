# MeetFlow — Google Meet Client Scheduler

A full-stack Next.js web application for managing clients and scheduling **Google Meet** meetings with automatic Meet link generation, Google Calendar invites, conflict detection, and working hours settings.

## Features

- **Dashboard (`/`)** — Overview of today's meetings, upcoming calls, client count, and Google Calendar sync status.
- **Client Directory (`/clients`)** — Add, edit, search, and delete clients; view each client's profile and full meeting history (`/clients/[id]`).
- **Meeting Scheduler (`/meetings/new`)** — Select multiple clients or add guest emails, pick date/time/duration/timezone, detect conflicts, and automatically generate a Google Meet link.
- **Meetings Management (`/meetings`)** — Filter by Upcoming / Past / Cancelled / All, copy Meet links, join calls, reschedule, mark done, or cancel (synced with Google Calendar when connected).
- **Settings (`/settings`)** — Connect/disconnect Google Calendar via OAuth 2.0 (refresh tokens encrypted with AES-256-GCM), set default timezone & duration, and configure weekly working hours.
- **Zero-setup Demo Mode** — Works immediately out of the box with SQLite and simulated Meet links until you add your Google Cloud OAuth credentials.

## Quick Start

```bash
npm install
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Enabling Real Google Meet Links

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **Google Calendar API**.
3. Configure the **OAuth Consent Screen** (add your Google account as a test user while in testing mode).
4. Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
5. Add the credentials to `.env`:
   ```env
   GOOGLE_CLIENT_ID="your-client-id"
   GOOGLE_CLIENT_SECRET="your-client-secret"
   ```
6. Restart the dev server, go to **Settings**, and click **Connect Google Calendar**.

## Enabling Gmail Email Notifications

To send real email notifications via Gmail when a meeting is scheduled, rescheduled, or cancelled:

1. Enable **2-Step Verification** on your Google account.
2. Create a **Google App Password** at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Add these variables to `.env`:
   ```env
   GMAIL_USER="your-email@gmail.com"
   GMAIL_APP_PASSWORD="your-16-char-app-password"
   ```
4. Restart the dev server.

## Production Database (PostgreSQL)

To switch from SQLite to PostgreSQL (e.g., Supabase or Neon):
1. Change `provider = "sqlite"` to `provider = "postgresql"` in `prisma/schema.prisma`.
2. Update `DATABASE_URL` in `.env` to your PostgreSQL connection string.
3. Run `npx prisma db push`.
