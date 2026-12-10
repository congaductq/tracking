# Tiến Độ: project tracking

A Jira-style project tracker. Built with Next.js 16, Firebase (Google sign-in + Firestore) and Tailwind. It deploys to Vercel and installs as a PWA.

The UI is in **Vietnamese by default**. Users can switch to English from the sidebar or the login page, and the choice is saved per browser.

## Features

- **Google sign-in**, with roles stored in Firestore and enforced by `firestore.rules`:
  - **Admin (Quản trị viên)**: full access. Manages users (role, enable/disable) and sees every project.
  - **Member (Thành viên)**: creates projects and works on issues in projects they belong to.
  - **Viewer (Người xem)**: read-only.
- **Invite-only sign-up**: an admin adds an email and role under **Admin → Mời thành viên**. Only invited Google accounts can create an account, and they get the invited role. Invites can be sent from your mail app or copied into a chat.
- **Projects**: key prefix (e.g. `WEB-12`), color, lead, members.
- **Kanban board**: drag and drop (mouse, touch, keyboard). Filter by assignee, type, priority and sprint, or show only your own issues.
- **Backlog and sprints**: create, start and complete sprints. Unfinished issues return to the backlog.
- **List view**: sortable table with CSV export (UTF-8 BOM, so Excel opens Vietnamese text correctly).
- **Timeline**: Gantt-style roadmap. Shows epics with child progress, sprint bars, today marker, and overdue outlines.
- **Reports**: status, type and priority breakdowns, workload per person, created vs resolved, sprint burndown, velocity. Every chart can switch to a table view.
- **Calendar**: month grid of due dates (agenda list on phones). Click a day to create an issue due that day.
- **List view bulk edit**: select rows to change status, assignee, priority or sprint, or delete them all at once.
- **Issue detail**: inline editing, checklists (sub-tasks), watchers, comments with **@mentions**, comment editing, change history (append-only activity log), epics, story points, dates, labels. Descriptions and comments support `**bold**`, `*italic*`, `` `code` ``, `- ` lists and links.
- **Notifications**: bell with unread count for assignments, mentions, and comments or status changes on issues you watch.
- **Search**: `Ctrl/⌘ + K` finds issues and projects across everything you can see. It ignores Vietnamese diacritics, so "tich hop" finds "Tích hợp".
- **Shortcuts**: `C` creates an issue inside a project.
- **Dashboard**: your assigned issues, cross-project progress, 14-day trend, recent activity.
- **PWA**: installable, with an "Install app" button. Android/desktop get the native prompt; iOS gets Share → Add to Home Screen steps. Static assets are cached offline, and Firestore keeps its own offline cache.

## 1. Firebase setup (one time)

In the [Firebase console](https://console.firebase.google.com/) for project `tracking-5321d`:

1. **Authentication → Sign-in method → Google → Enable.**
2. **Firestore Database → Create database** (production mode; pick a region close to your users, e.g. `asia-southeast1`).
3. **Deploy the security rules.** The app won't work until this is done:
   ```bash
   npx firebase login
   npm run deploy:rules
   ```
   (Alternatively, paste `firestore.rules` into Firestore → Rules → Publish.)
4. **Authentication → Settings → Authorized domains**: add your Vercel domain (e.g. `your-app.vercel.app`) once you have it. `localhost` is already there.

### Make yourself admin (first admin only)

Sign-up is invite-only, so the very first admin is invited by hand:
Firestore → **Start collection** `invites` → document ID = your Google email in lower case → fields `email` (same email, string), `role` = `admin` (string), `invitedBy` = `bootstrap` (string). Then sign in. From then on, invite everyone else from the **Admin** page in the app.

## 2. Run locally

```bash
cp .env.local.example .env.local   # already filled in for tracking-5321d
npm install
npm run dev                        # http://localhost:3000
```

The service worker only registers in production builds (`npm run build && npm start`), so it never interferes with hot reload.

## Local testing with the Firebase emulators (no real data touched)

The emulators need **Java 11+** (`brew install openjdk` or any JDK).

```bash
npm run emulators        # terminal 1: Auth + Firestore emulators, UI at http://127.0.0.1:4000
npm run seed             # terminal 2: Vietnamese demo data, written through the real security rules
npm run dev:emulator     # terminal 2: app at http://localhost:3000 wired to the emulators
```

In emulator mode the login page shows a **test sign-in** box, so no Google account is needed. Seeded accounts:

| Role | Name | Email |
|---|---|---|
| admin | Nguyễn Văn An | an@example.com |
| member | Trần Thị Bình | binh@example.com |
| member | Lê Minh Châu | chau@example.com |
| viewer | Phạm Quốc Dũng | dung@example.com |

Any other email is refused until an admin invites it.

**Security-rules tests** (49 cases covering every role, disabled accounts, notifications, comments and the activity log):

```bash
npm run test:rules
```

## 3. Deploy to Vercel

**Option A: Git (recommended).** Push this folder to GitHub, then in Vercel choose **Add New → Project → Import**. Under **Environment Variables**, add the six `NEXT_PUBLIC_FIREBASE_*` values from `.env.local`, then deploy.

**Option B: CLI.**
```bash
vercel login
vercel link
# add each variable from .env.local for production:
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY production
# …repeat for the other five…
vercel --prod
```

Then add the Vercel domain to Firebase's **Authorized domains** (step 1.4).

> The Firebase web config values are not secrets: access is controlled by `firestore.rules`. They're kept in env vars so the same code can point at a different Firebase project.

## Install on a phone

Open the deployed site, then:
- **Android (Chrome):** tap **Cài ứng dụng / Install app** in the menu or on the login screen.
- **iPhone (Safari):** tap the same button for the steps: Share → **Thêm vào MH chính** (Add to Home Screen).

## Project structure

```
src/
  app/
    login/                    Google sign-in
    (app)/                    signed-in area (auth guard + shell)
      page.tsx                dashboard
      projects/               list + create
      projects/[id]/          board, backlog, list, timeline, reports, settings, issues/[issueId]
      admin/                  user & role management
    manifest.ts, icon.tsx, apple-icon.tsx, pwa-icon/   PWA manifest and generated icons
  components/                 UI, charts, issue detail/form, filters, PWA install button
  lib/
    firebase.ts               lazy Firebase init + offline cache
    auth.tsx                  auth state, profile sync, role flags
    data.ts                   Firestore hooks and mutations
    metrics.ts                burndown, velocity, created/resolved
    i18n/                     vi.ts (base) + en.ts. Add a key to vi.ts and TypeScript requires it in en.ts.
public/sw.js                  service worker
firestore.rules               role-based security rules
scripts/seed.mjs              emulator demo data
scripts/rules.test.mjs        security-rules tests
```

### Data model

```
users/{uid}                       role, active, displayName, email, photoURL
invites/{email}                   lower-cased email → role (admin only; the invitee may read their own)
projects/{pid}                    name, key, color, leadId, memberIds[], issueCounter
projects/{pid}/issues/{iid}       key, title, status, type, priority, assigneeId, sprintId, epicId, …
projects/{pid}/issues/{iid}/comments/{cid}
projects/{pid}/sprints/{sid}      name, goal, startDate, endDate, status
projects/{pid}/activity/{aid}     append-only change log
users/{uid}/notifications/{nid}   in-app notifications (owner reads; editors create)
```
