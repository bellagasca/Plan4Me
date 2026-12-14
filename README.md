# Plan4Me

A calm scheduling assistant. Tell it what you need to do, and it reads your calendar and finds the best time, leaving room for breaks, rest and life.

Built with Next.js, TypeScript and Tailwind CSS. Google Calendar, Supabase and an AI API are added in later stages.

## Build stages

| Stage | What it adds | Status |
| --- | --- | --- |
| 1 | Visual website and all main pages, using sample calendar data | ✅ Done |
| 2 | Authentication and user accounts (Supabase) | ✅ Done |
| 3 | Connect your calendar (Google or Apple private link), import real events | ✅ Done |
| 4 | Plain-language task entry (AI) and the scheduling engine | Next |
| 5 | Approve suggestions, add them to your calendar (one click), rescheduling with approval | |
| 6 | Full testing and launch prep on Vercel | |

### What works in Stage 1

- **Homepage** at `/` with "How it works", the three promises and a footer.
- **Dashboard** (`/dashboard`) with a personal greeting, today's schedule, real free-time math, the week at a glance, upcoming deadlines and tasks waiting to be scheduled.
- **My Calendar** (`/calendar`) with working day, week and month views, previous/next/today navigation, color by category and a "now" line. Phones open in day view.
- **Add a Task** (`/tasks/new`) with a working form (duration, deadline, preferred days, priority, category, notes) and validation. Saved tasks appear on the dashboard and in the assistant.
- **Assistant** (`/assistant`) shows your waiting tasks, how the assistant decides, and an example of the recommendation layout (clearly labeled).
- **Settings** (`/settings`) with working hours, wake-up and bedtime, workout time, breaks, daily maximum, free time to protect, study days and protected personal time. Saved settings change the dashboard's free-time calculation.

### What Stage 2 adds

- **Accounts**: sign up (with email confirmation), sign in, sign out, forgot password and change password.
- **Protected pages**: the dashboard, calendar, tasks, assistant and settings need you to be signed in. Visitors who aren't are sent to the sign-in page and back again afterwards.
- **Saved to your account**: tasks and preferences live in Supabase, so they follow you to any device. Anything saved in the browser during Stage 1 is moved into the account the first time you sign in.
- **Privacy by design**: row level security means each person can only read or change their own rows. Signed-out visitors can't read anything.

### What Stage 3 adds

- **Connect your calendar** in Settings by pasting its private link: Google Calendar's "Secret address in iCal format", or an Apple (iCloud) public calendar link. Outlook links work too. No Google Cloud project or billing account needed.
- **Your real events** replace the sample calendar everywhere: dashboard, week/day/month views and the free-time calculation. All-day events, repeating events, moved or cancelled occurrences, time zones and "free" events are handled.
- **Kept fresh**: events reload every 10 minutes and when you come back to the tab, with a "Refresh now" button.
- **Disconnect** at any time; the stored link is deleted.
- **Security**: the link is encrypted (AES-256-GCM) before it's saved. The key exists only in Vercel, so neither the database nor the browser ever sees the link in plain text. Only Google, iCloud and Outlook addresses are accepted.
- **Limit by design**: a private link is read-only, so approved suggestions will open your calendar pre-filled for a one-click save (Stage 5) rather than being added silently.

### Database

Tables live in Supabase (`profiles` and `tasks`). The SQL that created them is in `supabase/migrations/`, kept for version control. It has already been applied to the project.

### Still to come

- Until a calendar is connected, a **sample calendar** is shown with a banner saying so.
- Plain-language understanding, "Find a time", Approve/Reject and "Connect Google Calendar" are visibly **disabled and labeled with their stage**. No button pretends to work.

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Other commands: `npm run build` (production build), `npm run typecheck`.

## Deploy on Vercel

1. Go to https://vercel.com/new and choose **Continue with GitHub**.
2. Import `bellagasca/Plan4Me`, keep the detected Next.js settings, and click **Deploy**.

Every push to `main` then updates the live site, and other branches get preview links.

Environment variables needed (Project → Settings → Environment Variables):

| Name | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → your project → Connect |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → your project → Settings → API Keys (starts with `sb_publishable_`) |
| `CALENDAR_LINK_SECRET` | Already set (sensitive). Changing it means everyone reconnects their calendar. |

In Supabase → Authentication → URL Configuration, the Site URL is the live site and the redirect URLs include `https://plan4-me.vercel.app/**` and `http://localhost:3000/**`.

## Keys and secrets

`.env.example` lists the keys later stages will need. Copy it to `.env.local`, which git ignores, and fill in values there. On Vercel, add them under **Project → Settings → Environment Variables**. Never commit real keys.

## Project structure

```
app/
  layout.tsx, globals.css     fonts and the design theme
  page.tsx                    public homepage
  (auth)/                     sign in, sign up, forgot and update password
  auth/callback, auth/signout email-link and sign-out handlers
  (app)/                      app pages with the shared sidebar
    dashboard/ calendar/ tasks/new/ assistant/ settings/
components/
  layout/  calendar/  dashboard/  tasks/  assistant/  settings/  ui/  icons.tsx
proxy.ts            keeps the sign-in session fresh and guards app pages
supabase/migrations/  database tables and security rules
lib/
  supabase/         Supabase clients for the browser, server and proxy
  types.ts          shared data types
  dates.ts          date helpers
  availability.ts   free-time math (the base of the Stage 4 engine)
  ical/             reads calendar feeds: time zones, repeats, exceptions (tested)
  server/           server-only code: encryption, feed download, auth helper
  sample-data.ts    sample calendar shown before you connect your own
  store.tsx         loads and saves the signed-in user's tasks and preferences
```
