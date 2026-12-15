# Plan4Me

**BMIS 235 Final Project · Bella Gasca**

| | Link |
| --- | --- |
| 🌐 Project site (home page + presentation) | https://bellagasca.github.io/Plan4Me/ |
| 🎤 Presentation | https://bellagasca.github.io/Plan4Me/presentation.html |
| 🛠️ Live tool (the solution) | https://plan4-me.vercel.app |

The project site is plain HTML in [`docs/`](docs/) (no build step). The home page follows the required order: **The problem → The solution → Did it work? → name**. The problem statement, "Did it work?" and takeaways are written by me in [`docs/my-words.js`](docs/my-words.js), which both pages read.

## About the app

A calm scheduling assistant. Tell it what you need to do, and it reads your calendar and finds the best time, leaving room for breaks, rest and life.

Built with Next.js, TypeScript, Tailwind CSS and Supabase, hosted on Vercel. It reads Google or Apple calendars through a private link, and its task understanding and scheduling use its own logic (no paid AI service).

## Build stages

| Stage | What it adds | Status |
| --- | --- | --- |
| 1 | Visual website and all main pages, using sample calendar data | ✅ Done |
| 2 | Authentication and user accounts (Supabase) | ✅ Done |
| 3 | Connect your calendar (Google or Apple private link), import real events | ✅ Done |
| 4 | Plain-language task entry and the scheduling engine (free, no AI service) | ✅ Done |
| 5 | Add approved times to your calendar (one click), rescheduling with approval | ✅ Done |
| 6 | Full testing and launch prep on Vercel | ✅ Done |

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

### What Stage 4 adds

- **Just say it**: type a request like "I need three hours to finish my research paper by Sunday" and Plan4Me fills in the task (name, length, deadline, days, priority, category) for you to check. It's a free, rule-based reader (`lib/nlp/parse-task.ts`, 34 tests), not a paid AI service, and anything it guessed is flagged.
- **Scheduling engine** (`lib/engine/schedule.ts`, 27 tests): finds real open times from your calendar and ranks them using your breaks, working hours, workout time, study days, daily workload limit, free time to keep, deadline and priority. It explains each suggestion, splits long tasks into sessions when no single opening fits, and says plainly when nothing fits and why. A 480-task stress test found zero clashes with existing commitments.
- **Approve or say no**: approve a suggestion and it goes on your Plan4Me calendar (marked ✦) and counts as busy for later suggestions. "None of these" shows different times; "Remove from plan" undoes it.

### What Stage 5 adds

- **Add to your calendar in one click**: every approved time has "Add to Google Calendar" (opens Google pre-filled; you click Save) and an Apple/other `.ics` download. When the saved copy shows up in your connected calendar, Plan4Me recognizes it instead of showing it twice or calling it a clash.
- **Needs your attention** (dashboard and assistant):
  - **Clashes**: a new event in your calendar, or protected time you added later, now overlaps a planned session. You see what it clashes with, then the old time crossed out next to new options. Move it, keep it anyway, or remove the session.
  - **Check-ins** after a session: **Done**, **Missed it** (suggests when to make it up), or **Need more time** (pick 30 min to 2 hr and plan the extra session).
- **Urgent tasks**: if a task can't fit, Plan4Me checks whether moving one *lower-priority* Plan4Me session makes room, and finds that session a new home too. You see both changes and approve them together.
- **Always your call**: nothing moves until you click, suggestions wait until your calendar has loaded, and events in your own calendar are never changed. If you'd already added a moved session to your calendar, Plan4Me reminds you to update it there.
- Tested: re-planning (24 tests), calendar export round trip (13 tests), plus a browser click-through of every action.

### What Stage 6 adds

- **Security headers** on every page: a Content Security Policy (code and data only from this site and Supabase), no framing by other sites, no MIME sniffing, a strict referrer policy and no camera/microphone/location access.
- **Privacy and Terms pages** in plain language, describing how data is actually handled; linked from the footer and sign-up.
- **Your data** in Settings: download everything as a JSON file, or permanently delete your account (type DELETE to confirm). Deleting removes the account and, by cascade, all preferences, tasks, sessions and the calendar link.
- **Polish**: app icon, link-preview image for sharing, robots.txt and sitemap (personal pages are never indexed), friendly error and loading screens.
- **Accessibility**: every page passes an automated scan on desktop and phone for text contrast (WCAG AA), button/link names, form labels, a single main heading and page language; keyboard focus is clearly visible everywhere.

### Database

Tables live in Supabase (`profiles`, `tasks`, `calendar_connections`, `scheduled_blocks`). Every table has row level security, so each person can only read or change their own rows. The SQL that created them is in `supabase/migrations/`, kept for version control. It has already been applied to the project.

### Still to come

- Until a calendar is connected, a **sample calendar** is shown with a banner saying so.

## Launch checklist

Done:
- [x] Every table protected by row level security; tested with two users for each table
- [x] Calendar links encrypted; key only in Vercel; never sent to the browser
- [x] Security headers, privacy page, terms page, data download and account deletion
- [x] Accessibility scan: 0 issues on 11 pages (desktop and phone)
- [x] 143 automated tests plus browser click-throughs of every main flow

Before inviting other people:
- [ ] **Email delivery**: Supabase's built-in email only reaches members of your Supabase team, a few per hour. Set up custom SMTP (Supabase → Authentication → Emails → SMTP Settings), for example with Resend, which needs a domain you own.
- [ ] **Leaked-password protection** (Supabase → Authentication → Sign In / Providers → Email). Available on Supabase's paid plans.
- [ ] **Free-plan pause**: Supabase pauses free projects after about a week with no activity; restore it from the Supabase dashboard if that happens.
- [ ] Optional: a custom domain (Vercel → Project → Settings → Domains). If you add one, also update Supabase's Site URL and redirect URLs, and the site address in `app/robots.ts`, `app/sitemap.ts` and `app/layout.tsx`.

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
  privacy/, terms/            plain-language legal pages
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
  nlp/              reads plain-language task requests (tested)
  engine/           the scheduling engine and re-planning (tested)
  calendar-export.ts  one-click Google link and .ics file for approved times
  server/           server-only code: encryption, feed download, auth helper
  sample-data.ts    sample calendar shown before you connect your own
  store.tsx         loads and saves the signed-in user's tasks and preferences
```
