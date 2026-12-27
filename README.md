# Rock Family Hub

Family calendar and hub for the kitchen iPad (landscape) and our phones.
See [SPEC.md](SPEC.md) for features, people and colours, and `design-reference.html` for the approved look.

**Stage 1 (this build):** foundation + Month view. The other screens are "coming soon" placeholders.

## Stack

- Next.js 16 (App Router, TypeScript), plain CSS: CSS modules plus global tokens in `app/globals.css`
- Supabase: Postgres, Auth (one shared household login), Realtime
- Plus Jakarta Sans via `next/font`
- Dates use en-AU and Australia/Melbourne (`lib/dates.ts`)

## First-time setup

### 1. Supabase keys

Copy the values from Supabase → **Project Settings → API Keys** into `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

A legacy `anon` key works too. Never put the `service_role` or secret key in this app.

### 2. Database

Supabase → **SQL Editor → New query**: paste all of `supabase/migrations/0001_init.sql` and click **Run**.
This creates every v1 table, locks them to signed-in users (RLS) and turns on realtime for `events`. It is safe to run again.

Then do the same with `supabase/migrations/0002_realtime_all.sql`, which turns on realtime for the shopping list, meals, chores and bills so every device updates live. Also safe to run again.

Then `supabase/migrations/0003_quick_add.sql`, which stores the Shopping screen's quick-add chips (starting with the usual staples) so options you add stay put on every device.

Then `supabase/migrations/0004_meal_slots.sql`, which lets each day on the meal plan have a lunch as well as a dinner (existing meals become dinners).

Then `supabase/migrations/0005_tom_laura.sql`, which adds "Tom + Laura" to the people events and chores can be for.

Then `supabase/migrations/0006_bill_paid.sql`, which lets Bills' "Mark paid" be undone exactly and keeps month-end bills on their day.

Then `supabase/migrations/0007_event_end_date.sql`, which adds an end date for multi-day events (holidays, trips). The app needs it: run it before deploying this version.

Then `supabase/migrations/0008_special_dates.sql`, which adds birthdays, anniversaries and other special dates (Victorian public holidays are worked out by the app). Until it's run, the calendar still works without special dates.

Then `supabase/migrations/0009_shopping_order.sql`, which adds drag-to-reorder for the shopping list and quick-add chips. The Shopping screen needs it: run it before deploying this version.

### 3. The household login

1. Supabase → **Authentication → Users → Add user → Create new user**. Enter the household email and a password, and tick **Auto Confirm User**.
2. Supabase → **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Leave the Email provider on (that is what the login uses).
3. Leave session time-box and inactivity timeout off (Authentication → Sessions) so the iPad stays signed in.

To sign a device out, open `/signout` (it is deliberately not in the menu).

### 4. Run it

```
npm install
npm run dev
```

Open http://localhost:3000.

To try it on the iPad over home Wi-Fi, run `npm run dev:lan` and open `http://<this-PC's-IP>:3000` on the iPad.
If the page loads but nothing works, add that address to `allowedDevOrigins` in `next.config.ts`.

## Add to the iPad Home Screen

On the deployed (https) site in Safari: **Share → Add to Home Screen**. It opens full screen as "Rock Family Hub".
Sign in once inside the Home Screen app: it keeps its own sign-in, separate from Safari.

## Today widget (Scriptable)

A Home Screen / Lock Screen widget for iPhone or iPad showing today: next events, dinner, chores done and bills due.
It reads only `GET /api/summary`, a read-only route that returns a small, versioned JSON summary, so app and database
changes don't break the widget.

1. **Keys** (server-only, never `NEXT_PUBLIC_`), in `.env.local` and in Vercel → Settings → Environment Variables:
   - `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API Keys → **Secret keys** (`sb_secret_...`).
     Only the summary route uses it, only to read.
   - `SUMMARY_API_KEY`: any long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`).
   Redeploy after adding them on Vercel.
2. **Check it:** `curl -H "Authorization: Bearer <SUMMARY_API_KEY>" https://rock-family-hub.vercel.app/api/summary`
   returns JSON; without the header it returns 401.
3. **Widget:** install **Scriptable** from the App Store, make a new script, paste in `widget/RockFamilyHub.js`, tap ▶,
   choose **Set the key** and paste the `SUMMARY_API_KEY`. Then add a Scriptable widget, long-press it → **Edit Widget**
   → Script: the one you made. Small, medium, large and Lock Screen sizes all work.

To change the key: update `SUMMARY_API_KEY` on Vercel (and redeploy), then **Set the key** again in Scriptable.

## Useful scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on localhost:3000 |
| `npm run dev:lan` | Dev server reachable from other devices on the network |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run icons` | Re-render the placeholder app icons in `public/` |

## Layout

```
app/
  layout.tsx            fonts, metadata, theme bootstrap
  globals.css           design tokens (colours, people, radii)
  manifest.ts           PWA manifest
  login/                sign-in page + server action
  auth/signout/         POST route that signs out
  (hub)/                everything behind the login, wrapped in the app shell
    page.tsx            Month (home)
    today|week|...      coming-soon placeholders
components/
  shell/                icon rail, header (date, colour key, clock), phone tab bar
  month/                month grid, selected-day panel, event sheet
lib/
  dates.ts              Melbourne date helpers
  events.ts             event types + queries
  people.ts             who keys and labels
  supabase/             browser, server and proxy clients
proxy.ts                refreshes the session; sends signed-out visitors to /login
supabase/migrations/    SQL to run in the Supabase SQL editor
```
