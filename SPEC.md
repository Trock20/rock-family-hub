# Rock Family Hub – v1 spec

Agreed 21 Dec 2026. Design mockup: https://claude.ai/artifact/U72e3DUnmCwnBZd6Y3HjPe

## Platform
- Web app: Next.js (App Router) on Vercel, plain CSS (no Tailwind), Supabase database with realtime sync.
- Primary device: iPad Air 5th gen (M1), landscape, propped in the kitchen, wall-mounted later. Also usable on phones (bottom tab bar layout).
- Single shared household login (Supabase Auth, one account, sign-ups disabled). iPad stays signed in. Installed to the Home Screen as "Rock Family Hub" and run in Guided Access.
- Workflow: build and test locally, push to GitHub, Vercel deploys.
- No external calendar sync: the hub is the calendar.

## People and colours
| Key | Label | Dot | Soft bg | Text |
|---|---|---|---|---|
| tom | Tom | #3E9E4F | #E2F3E4 | #22672F |
| laura | Laura | #E04A6A | #FCE4EA | #A3203F |
| zoe | Zoe | #E8B10C | #FDF3D1 | #7A5800 |
| tom_laura | Tom + Laura | #0891B2 | #DDF3F8 | #0B6478 |
| tom_zoe | Tom + Zoe | #8B5CC9 | #EFE6FA | #5B3596 |
| laura_zoe | Laura + Zoe | #EE7A2F | #FDE9DA | #9A4510 |
| family | Family | #2F6FD6 | #E1EBFB | #1E4FA3 |

Dark mode: soft bg = dot colour at ~26–30% opacity; text = light tint of the dot colour.
App accent (primary buttons, "paid" state): #0F766E. Month and Week event pills show the title only (the colour shows who); Today and Month's selected-day panel show the person's name. (Decided 22 Dec 2026.)

## Screens (left rail on iPad, in this order)
1. **Month – home/default.** App opens here and returns here after idle. Monday-start grid, up to 2 event pills per day + "+N more", prev/next/today buttons, tap a day → side panel listing that day's events with "Add event".
2. **Today:** today's events, chores due today, tonight's dinner, bills due soon.
3. **Week:** Mon–Sun columns, tap empty space to add, tap an event to edit.
4. **Shopping:** shared list, large tick-offs, "Got it" section with Clear, quick-add chips. New items go on top; drag the ≡ handle to reorder the list; in quick-add Edit mode, drag chips to reorder and tap × to remove.
5. **Meals:** 7-day dinner plan, optional ingredients per meal, select ingredients → "Add to shopping list".
6. **Chores:** scheduled (daily / weekly / fortnightly, e.g. bins alternating recycling and general) and one-off; assigned to a person or shared (family).
7. **Bills:** name, amount, due date, repeat; "Mark paid" rolls to the next due date; overdue = red, due within 7 days = amber.

Multi-day all-day events (holidays, trips) have a start and end date and show as one bar spanning the days on Month and Week (on phones, Week shows a "Day 2 of 5" card in each day); Today and the widget show "Day 2 of 5".

## Special dates
Birthdays 🎂, anniversaries 🥂 and other dates ⭐ that need no person or time, added via "+ Add event" → Special date. Most repeat every year (an "Other" date can be once only); an optional year gives "Laura turns 36" / "10 years". Victorian public holidays 🇦🇺 are added automatically (not the Friday before the AFL Grand Final, which is set each year: add it as an Other date). Neutral paper colour, never a person's colour. Month shows them in a label row at the top of the week's day cells (icons beside the number on phones); Week, Today and the day panel show cards; the widget shows today's under the date. Reminders in the alerts banner 7 days before and on the day (not for public holidays).

## Alerts banner (top of screen)
Bins the night before, events within the next hour, bills due/overdue, chores left today. Tap → jumps to the item. Dismissed alerts reappear only if the item is still outstanding. No phone notifications in v1.

## Look
Bright, warm, clean. Background #F6F1E9, cards #FFFFFF, ink #2A2420, muted #6B6158, lines #EAE2D6. Font: Plus Jakarta Sans. Touch targets at least 44px. Dark mode toggle (manual for now). Week starts Monday. Locale en-AU, timezone Australia/Melbourne. Idle for a few minutes → back to Month; dims at night.

## Later (not v1)
Kids' routines (Zoe at 3–4), phone notifications, automatic dark mode in the evening.
