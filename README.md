# Heartline — call center performance, with a pulse

An interactive, clickable demo of a call center performance platform, built for HeartCentrix to show what
live floor visibility, AI call-quality review, coaching, rewards and ADP timesheet reminders could look like in one place.

**Everything in it is made-up demo data.** No real people, calls, ADP records or texts. Nothing is sent anywhere.

## How to open it

Double-click `index.html`. That's it — no install, no server, no internet connection needed.
It works on a laptop or large monitor in a current Chrome, Edge or Safari, and adapts to iPad and iPhone.

### Open on iPhone/iPad

An iPhone or iPad cannot double-click a folder of files, so serve the folder from a computer on the same Wi-Fi
(still no internet needed):

1. On the computer, in this folder, run `python3 -m http.server 8000` (stop it with Ctrl-C when you are done).
2. On the iPhone or iPad, open Safari and go to `http://<computer-name-or-IP>:8000`.
3. Optional: Share → **Add to Home Screen**. It gets the Heartline icon and opens full screen, without Safari's bars.

What changes on smaller screens:

- **iPhone**: the sidebar becomes a drawer behind the menu button, search folds into an icon, tables become stacked cards,
  the "Issue reward" form opens as a full-screen sheet, and on a call the player stays pinned while you read the transcript.
- **iPad portrait / landscape**: icon rail (tap the top-left button to expand it over the page); the leaderboard is ranked cards in portrait.
- **iPad Pro landscape**: the full desktop layout with touch-sized controls.
- Anything explained by a hover tooltip on desktop also answers a tap (chart values, attendance days, score weights).

This was checked in a headless Chromium emulating those screen sizes with touch, not on physical devices.

## Getting around

The sidebar on the left is always there and jumps between the six main areas. The area you are in stays highlighted,
including when you have drilled into an agent or a call from it.

| Sidebar item | What it shows |
|--------------|---------------|
| **Live agent board** | Every agent's status (On call, Available, After-call work, Break), time in status and call timer. Statuses change on their own every few seconds. Filter by team, or click a status tile. |
| **Leaderboard** | Agents ranked by a weighted score (30% quality, 30% outcomes, 25% productivity, 15% attendance) with rank movement, trend lines, team filter and Today / Week / Month. |
| **Agent scorecards** | A card per agent with this week's score, QA, CSAT, handle time and any strikes or open coaching alerts. Sort by top score, needs attention or name. Click a card for the full agent page. |
| **Coaching flags** | Two tabs. *Coaching alerts*: who needs a conversation and why, with evidence and a suggested action (try "Mark as coached"). *AI quality flags*: the feed of flagged call moments with the exact words that triggered each one. |
| **Rewards** | Automatic gift cards and bonus points, budget used vs. remaining, recent rewards. Try "Issue now" or "Issue reward". |
| **Timesheet reminders** | Nicole's ADP auto-text flow: who is missing a timesheet, texts sent, follow-ups and the reminder funnel, with the actual SMS thread. Select Connor Walsh and try "Send a nudge now". |

From any of these you can drill down:

- **Agent page**: scorecard, call history, ADP attendance (punches, lates, no-shows, 3-strike rule), coaching history, badges and rewards.
- **Call page**: transcript with the AI quality score, a rubric breakdown and the flagged moments highlighted. The play button steps through the call.

Other controls:

- The button at the top left collapses the sidebar to an icon rail and remembers your choice.
  On a medium-width window the sidebar is an icon rail by default and the button expands it over the page.
  On a narrow window the sidebar is hidden and the button opens it as a drawer.
- Use the breadcrumb or the back arrow at the top to move back up, and press `/` to search for an agent.

## Good people to look at

- Standouts: Mateo Alvarez, Imani Okafor, Priya Raman, Daniel Kim
- Need coaching: Tyler Brooks (attendance strikes), Kayla Whitfield (compliance), Marcus Delgado (tone, trending down), Brianna Scott (dead air, handle time)

## Notes

- Data is generated from a fixed seed, so the people, scores, calls and flags are the same on every load.
  Dates are anchored to a demo clock: the real date and time on a weekday afternoon (1–4 PM); at any other time
  (mornings, evenings, weekends) it is set to mid-afternoon on the most recent weekday, so nothing is stamped in the future.
  The header clock on wide screens is labelled "demo time". Today's call counts are "so far", up to that clock.
- Actions you take (alerts marked coached, flags reviewed, rewards issued, timesheet nudges) are remembered in this browser.
  **Reset demo** at the bottom of the sidebar (in the menu drawer on a phone) clears them and reloads a clean demo; your theme and sidebar choice are kept.
- Light and dark themes: it follows the device setting until you use the sun/moon switch at the bottom of the sidebar, then remembers your choice.
- Plain HTML, CSS and JavaScript. No frameworks, build step, CDN or network requests.

```
index.html
icons/ apple-touch-icon (home-screen icon)
css/   tokens (dark + light themes), base (shell), components, views, mobile (touch sizing, tablet + phone layouts, safe areas)
js/    core, data, calls, derive, store (remembered actions), ui, charts, live, app
js/views/   board, leaderboard, agents, agent, call, flags, coaching, rewards, timesheets
```
