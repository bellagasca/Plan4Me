# Plan4Me

A calm scheduling assistant. Tell it what you need to do, and it reads your calendar and finds the best time, leaving room for breaks, rest and life.

Built with Next.js, TypeScript and Tailwind CSS. Google Calendar, Supabase and an AI API are added in later stages.

## Build stages

| Stage | What it adds | Status |
| --- | --- | --- |
| 1 | Visual website and all main pages, using sample calendar data | ✅ Done |
| 2 | Authentication and user accounts (Supabase) | Next |
| 3 | Sign in with Google, connect Google Calendar, import real events | |
| 4 | Plain-language task entry (AI) and the scheduling engine | |
| 5 | Approve suggestions, create events in Google Calendar, rescheduling with approval | |
| 6 | Full testing and launch prep on Cloudflare | |

### What works in Stage 1

- **Homepage** at `/` with "How it works", the three promises and a footer.
- **Dashboard** (`/dashboard`) with a personal greeting, today's schedule, real free-time math, the week at a glance, upcoming deadlines and tasks waiting to be scheduled.
- **My Calendar** (`/calendar`) with working day, week and month views, previous/next/today navigation, color by category and a "now" line. Phones open in day view.
- **Add a Task** (`/tasks/new`) with a working form (duration, deadline, preferred days, priority, category, notes) and validation. Saved tasks appear on the dashboard and in the assistant.
- **Assistant** (`/assistant`) shows your waiting tasks, how the assistant decides, and an example of the recommendation layout (clearly labeled).
- **Settings** (`/settings`) with working hours, wake-up and bedtime, workout time, breaks, daily maximum, free time to protect, study days and protected personal time. Saved settings change the dashboard's free-time calculation.

### Honest limits in Stage 1

- Calendar events are **sample data**, and every app page says so.
- Tasks and settings are saved **in your browser** (localStorage) until accounts arrive in Stage 2.
- Plain-language understanding, "Find a time", Approve/Reject and "Connect Google Calendar" are visibly **disabled and labeled with their stage**. No button pretends to work.

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Other commands: `npm run build` (production build), `npm run typecheck`.

## Deploy on Cloudflare Workers

The app runs on Cloudflare through the OpenNext adapter (`@opennextjs/cloudflare`). Worker settings live in `wrangler.jsonc`.

In the Cloudflare dashboard, go to **Workers & Pages → plan4me → Settings → Builds** and set:

| Setting | Value |
| --- | --- |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Production branch | `main` |

Pushes to `main` deploy the live site. Other branches get preview versions.

To deploy from your own computer instead, run `npm run deploy` (first run `npx wrangler login`). To test the Cloudflare version locally, run `npm run preview`.

Stage 1 needs no environment variables.

## Keys and secrets

`.env.example` lists the keys later stages will need. Copy it to `.env.local`, which git ignores, and fill in values there. On Cloudflare, add them under **Worker → Settings → Variables and Secrets** (and under **Builds → Variables** for anything the build needs). Never commit real keys.

## Project structure

```
app/
  layout.tsx, globals.css     fonts and the design theme
  page.tsx                    public homepage
  (app)/                      app pages with the shared sidebar
    dashboard/ calendar/ tasks/new/ assistant/ settings/
components/
  layout/  calendar/  dashboard/  tasks/  assistant/  settings/  ui/  icons.tsx
lib/
  types.ts          shared data types
  dates.ts          date helpers
  availability.ts   free-time math (the base of the Stage 4 engine)
  sample-data.ts    Stage 1 sample events (removed in Stage 3)
  store.tsx         Stage 1 browser storage (moves to Supabase in Stage 2)
```
