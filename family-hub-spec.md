# Rock Family Hub – v1 spec

Agreed 21 Dec 2026. Mockup: https://claude.ai/artifact/U72e3DUnmCwnBZd6Y3HjPe

## Platform
- Web app: Next.js on Vercel, plain CSS (no Tailwind), Supabase database with realtime sync.
- Primary device: iPad Air 5th gen (A2588, M1), landscape, propped in kitchen → wall-mounted later. Also usable on Tom's and Laura's phones (bottom tab bar layout).
- Single shared household login (Supabase Auth, one account, sign-ups disabled); iPad stays signed in. Add to Home Screen ("Rock Family Hub") + Guided Access for kiosk use.
- Build workflow: Claude Code in PowerShell / VS Code on Tom's laptop → test locally → push to GitHub (Trock20) → Vercel deploys. Tom has an existing Supabase account.
- No external calendar sync – the hub is the calendar.

## People & colours
| Who | Dot | Soft bg | Text |
|---|---|---|---|
| Tom | #3E9E4F (green) | #E2F3E4 | #22672F |
| Laura | #E04A6A (pink-red) | #FCE4EA | #A3203F |
| Zoe | #E8B10C (yellow) | #FDF3D1 | #7A5800 |
| Tom + Zoe | #8B5CC9 (purple) | #EFE6FA | #5B3596 |
| Laura + Zoe | #EE7A2F (orange) | #FDE9DA | #9A4510 |
| Family | #2F6FD6 (blue) | #E1EBFB | #1E4FA3 |
App accent (buttons, paid state): #0F766E teal. Names always shown on event pills.

## Screens
- **Month (home / default):** the app opens here and returns here after idle. May change later.
- **Today:** events, chores due today, tonight's dinner, bills due soon.
- **Week:** Mon–Sun columns, tap empty space to add, tap event to edit.
- **Month detail:** Monday-start grid, 2 events per cell + "+N more", tap a day → side panel with full list + add.
- **Shopping:** shared list, big tick-offs, "Got it" section with Clear, quick-add chips.
- **Meals:** 7-day dinner plan; optional ingredients per meal; select ingredients → "Add to shopping list".
- **Chores:** scheduled (daily/weekly/fortnightly, e.g. bins alternating recycling) and one-off; assigned to a person or shared.
- **Bills:** name, amount, due date, repeat; "Mark paid" rolls to next due date; overdue in red, due-soon in amber.

## iPad alerts banner
Bins the night before, events coming up, bills due/overdue, chores left today. Tap → jumps to item. Dismissed alerts reappear only if still outstanding. iPad only – no phone notifications in v1.

## Look
Bright, warm, clean (off-white #F6F1E9 background), Plus Jakarta Sans. Dark mode toggle (manual, later auto in evening). Week starts Monday. Idle → returns to Month; dims at night.

## Later
Kids' routines (Zoe ~3–4), phone notifications, Tom + Laura colour, auto dark mode.
