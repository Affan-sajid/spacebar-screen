# SPEC: Space Bar Badminton TV display

The reference for every value below is `design/Main.dc.html` (the Claude Design artboard) and its standalone port `prototype/index.html` + `prototype/tv.js`. When this document and the prototype disagree, the prototype wins on visuals and this document wins on behaviour with live data.

## 1. Goal

A route, `/t/[tournamentId]/tv`, that someone opens on the laptop driving the venue TV, puts full-screen, and leaves running all day. It cycles through tournament slides automatically, stays correct as matches finish, and every few slides shows the fund-raising poster as a pop-up. It must not need anyone touching it.

## 2. Stage and layout

- **Fixed stage of 1920×1080 CSS px**, scaled uniformly to fit the window with `transform: scale()`. It is letterboxed on black and never reflows. A 4K TV gets the same layout at 2×. Scale factor: `min(innerWidth / 1920, innerHeight / 1080)`, centred.
- **Regions (y, in stage px):**
  - **Top bar, 0–130.** Padding 0 80px, with a 2px ink rule along its bottom edge. Brand mark and name on the left. On the right: the hover-only controls, a LIVE chip and the clock.
  - **Slide area, 130–964.** Each slide has padding 36px top, 80px sides and 28px bottom, which leaves a 1760×770 content box.
  - **Rail, 964–1080.** Inset 80px left and right. One segment per slide in the current loop.
- **Background:** paper colour with a 48px grid of 1px lines at `rgba(11,11,11,.05)`.

## 3. Visual system (TinkerHub / TinkerSpace branding)

The look follows tinkerhub.org and tinkerhub.org/tinkerspace: cream paper, black ink, heavy condensed headlines, retro "window" cards with "– □ ×" title bars, and one highlighter colour. `design/tokens.css` has all of this as CSS.

### Colours

| Token | Value | Use |
|---|---|---|
| `--paper` | `#FBF6EA` | page background |
| `--card` | `#FFFFFF` | cards, windows, table body |
| `--ink` | `#0B0B0B` | text, borders, hard shadows, label boxes |
| `--ink-2` | `#2E2E2E` | serif flourish lines |
| `--muted` | `#5C5C5C` | small secondary text (≥ 4.5:1 on paper and white) |
| `--dim` | `#6E6E6E` | losing names/scores, "vs": use at ≥ 20px only |
| `--accent` | `#FFE816` | the single highlighter (TinkerHub yellow). Alternates: `#F79CFF`, `#C3FF16`, `#AEBEE8` |
| `--live` | `#FF0059` | live dot only (TinkerHub status pink) |
| `--focus` | `#5F5CE5` | keyboard focus ring (TinkerHub purple) |

Text that sits on `--accent` is always `--ink`.

### Fonts (all on Google Fonts, all OFL; self-hosted copies are in `prototype/fonts`)

| Family | Role |
|---|---|
| **Anton** 400 | headlines, all numbers (scores, times, stats), court names, label boxes |
| **Hanken Grotesk** 400–800 | body, player names, details |
| **Instrument Serif** italic | small flourishes: "versus", "at Bright Sports Centre", the champion line |
| **Pixelify Sans** 400–600 | *only* non-numeric chrome: window titles (Final, Champion, Announcement), rail labels, chips (W/O, Complete, Scheduled), table header |

**Rule:** no digits in Pixelify Sans. In that face "2" reads as "8" and "C" as "O" from across a hall. Court numbers, times and scores are always set in Anton.

### Components

- **Label box** (the eyebrow over each title): ink background, paper text, Anton 26px uppercase, letter-spacing .04em, padding 8px 16px 10px.
- **Slide title:** Anton 84px, line-height .95, uppercase. The label box sits 14px above it, and the header block is about 138px tall.
- **Card:** white, 2px ink border, hard shadow `6–8px 6–8px 0 ink`, no radius.
- **Window card:** a card with a 50–54px title bar (2px ink bottom border). The title is on the left, with decorative "– □ ×" (an 84×20 SVG, 2.5px strokes) on the right. A highlighted window has an `--accent` title bar.
- **Highlight block** (winning score, champion surname, "Badminton"): `--accent` background, 3px ink border, optional hard shadow 8–10px.
- **Chips:** 2px ink border or ink background, Pixelify 16–20px uppercase. Use Anton when the chip holds a number ("Court 2").
- **Progress bar:** 22px tall, 2px ink border, paper or white track, `--accent` fill with a 2px ink right edge. The total row uses an ink fill on yellow.
- **Live dot:** 12px `--live` circle with a pulsing ring, `box-shadow 0 → 14px`, 1.6s, infinite.

## 4. Slides

The default loop order is below. A slide whose data is empty is **skipped**, and the rail shows only the slides in the current loop. Pagination rules keep text at the designed sizes. Never shrink type to fit more in; add a page instead.

### 4.1 Welcome (rail: "Welcome"), always shown
- Left: label box "Tournament day · {date}". Title "SPACE BAR" in Anton 184px, then "BADMINTON" in a highlight block. Under it, a serif line "at {venue}" at 50px. Then "Matches played" with an `{played} / {toFinal}` progress bar.
- Right: a 2×2 grid of stat cards: players & teams, categories, matches to the finals, courts. Each is a 112px Anton number with a 22px label. Under the grid, a card with a QR code to the public tournament page and "Live scores on your phone".

### 4.2 On court now (rail: "On court")
- Shows matches with status **live**. There are two window cards side by side, one per court, titled "Court N" in Anton. Each card holds: category · round, an "In play" chip with a live dot, the two names (Anton 84px) separated by a serif "versus", and a footer reading "Next on court N · {time} · {category · round}" with the next match line.
- **Live score (new; it was not in the snapshot design):** when a live score is available, put the current game score at the right end of each name row, in Anton 120px. The leader's score goes in a highlight block (as on Results); a tie shows no highlight. Change the chip to "Game {n}".
- 1 live match: the card spans the full width. 0 live: skip the slide. More than 2: paginate, 2 courts per page.

### 4.3 Champion (rail: "Champion")
- One slide per category whose **final is complete**, newest first. Left: label box "{Category} · Final", a "Champion" chip with a trophy icon, the first name in Anton 250px with the surname in a highlight block, and a serif line "won the final {a}–{b} against {runner-up}". Right: a "Final" window (accent title bar) and, if known, the "Semi-final" window(s), each showing names and Anton 68px scores, with the loser dimmed.
- If a name is longer than about 9 characters per line, let it wrap onto 2 lines. Above 2 lines, step down to 200px.

### 4.4 Latest results (rail: "Results")
- The most recently completed round that has scored matches. Each match is one card on a 5-column grid: winner (right-aligned, Anton 60px) | winning score in a highlight block (Anton 156px) | "–" | losing score (dim) | loser (dim). Show 2 per page.

### 4.5 Round recap (rail: "Round 1", or the round's name)
- One round's full picture. On the left, "Played": up to 3 compact score cards (winner row with the score in a highlight block, loser row dimmed). On the right, "Through on a walkover": up to 5 rows of "{winner}" over "{opponent}" with a black "W/O" chip. Paginate beyond that.
- For a walkover, the winner is the entrant who advanced. In the current app's data that is the second-listed entrant, so confirm it from the data rather than the order.

### 4.6 Coming up (rail: "Coming up")
- The next 5 rows of the order of play that haven't started, inside one white card. Each row has the time (Anton 60px plus a 26px AM/PM), a court chip ("Court 2" / "Courts 1 & 2"), a small uppercase category · round line, and the match line at 36px.
- Undrawn matches of the same round in consecutive slots collapse into one row ("Three matches, 1:00–1:15 PM", "One semi-final on each court", "Winners of the two semi-finals"). Final rows get the `--accent` background and an inverted court chip.

### 4.7 Draw (rail: the category, e.g. "Doubles")
- The next round with a published draw that hasn't started yet. It is a grid of time column (140px) × Court 1 × Court 2. Each cell is a card: team A (one player per line, with the affiliation below) | serif "vs" | team B. TBD slots show "To be decided" with an "Awaiting players" chip.
- 4 time slots per page; paginate beyond that.

### 4.8 Finals (rail: "Finals")
- Up to 4 window cards, one per category, ordered by time:
  - Complete: accent card with a "Champion" title bar, the champion's name in Anton 92px, and "Won {a}–{b} against {runner-up}".
  - Scheduled with known players: the time in Anton 100px, the court, and the players with their affiliation.
  - Players not decided yet: the time, the court, and "Winners of the two semi-finals at {time}".

### 4.9 Progress (rail: "Progress")
- A semantic `<table>` with columns Category (33%) | Played (41%: progress bar plus Anton 40px "x / y") | Upcoming (13%) | To be drawn (13%). The header row is ink with paper text. Completed categories get a "Complete" chip. The totals row is in `<tfoot>` on `--accent`.

## 5. Motion

Only `transform` and `opacity` are animated. There are no blur or backdrop filters, because TV-attached laptops are often weak.

| What | Spec |
|---|---|
| Slide in | opacity 0→1 (.6s ease) and translateX(90px→0) (1s `cubic-bezier(.16,1,.3,1)`), both delayed .3s |
| Slide out | opacity 1→0 (.45s) and translateX(0→-120px) (.8s `cubic-bezier(.7,0,.84,0)`) |
| Staggered reveal | each `.rv` element rises 34px→0 with opacity 0→1, .9s `cubic-bezier(.16,1,.3,1)`, delay `--d × 90ms + 420ms`. `.rvl` slides in from the left instead; `.rvc` (champion name) wipes in with `clip-path` |
| Bars | scaleX 0→1, 1.4s, delay .9s |
| Wipe stinger | on each slide change, a 240px `--accent` band with 4px ink edges, followed .1s later by a 26px ink band. Both are skewed −16° and sweep from x −700 to +2400 over 1s `cubic-bezier(.65,0,.35,1)` |
| Rail | the active segment fills linearly over the slide duration. Earlier segments stay full at 30% opacity |
| Pop-up | the scrim fades in (.45s). The window rises 60px and scales .9→1 with an overshoot (.7s `cubic-bezier(.34,1.56,.64,1)`). A 10px countdown bar along the window bottom fills over the pop-up duration |
| Reduced motion | `prefers-reduced-motion: reduce` turns off the wipe and the reveals |

To restart a CSS animation on every slide change, the prototype alternates the `data-run` attribute between `a` and `b`, which map to two identical keyframes. In React a changing `key` does the same job.

## 6. Playback logic (see `prototype/tv.js`)

State: `idx`, `prev`, `paused`, `pop`, `since` (slides shown since the last pop-up).

- After `seconds` (default **12**) on a slide, the timer fires. If announcements are on and `since + 1 >= every` (default **4**), the pop-up opens and `since` resets to 0. Otherwise the slideshow moves to the next slide and `since` goes up by 1.
- The pop-up stays up for `popupSeconds` (default **15**). The slideshow then closes it and moves to the next slide.
- Manual navigation (rail click, previous/next) closes the pop-up and doesn't count toward `since`.
- Pause stops all timers and shows the bars full. Resume restarts the current slide's timer from zero.
- Holding one slide or the announcement, for setup and screenshots, is done with a query param: `?hold=<rail label>|announcement`.
- Settings come from query params with these defaults: `seconds=12`, `every=4`, `popup=15`, `announce=on|off`, `accent=%23FFE816`. Optionally persist them per tournament on the server so organisers can change them without touching the TV.

## 7. Announcement pop-up

- The image is `prototype/assets/chip-in-for-the-cup.png` (1024×1280), shown **as-is** at 730×912. It sits in a window whose title bar is `--accent` with a speaker icon, "Announcement", a decorative "– □", and a real close button (44px). The whole window is 736×976 with a 3px ink border and a 16px hard shadow, centred over an `rgba(11,11,11,.72)` scrim.
- `role="dialog"` and the image's `alt` text are in the prototype.
- If you make the announcement configurable, allow a list of announcements (image + alt + enabled) that are shown in turn.

## 8. Live data

- The view consumes **`TvData`** (`data/tv-data.ts`). Build it on the server from the app's own models. The view must not know about database shapes.
- **Refresh:** fetch fresh `TvData` every 15s (the app already polls `/api/version`, which may be reusable as a change signal). Apply updates **in place**:
  - Never restart the loop, never replay the reveal animations, and never reset `idx` on a refresh.
  - Rebuild the slide list after each refresh. If the slide on screen is no longer valid (e.g. no live matches left), let it finish its time, then go to the next valid slide.
  - Text and numbers update silently. An optional enhancement is a quick 200ms highlight flash on a score that changed.
- **Clock** comes from the device time, formatted for Asia/Kolkata (`h:mm` plus AM/PM).
- **Times** in `TvData` are ISO strings; format them in the view.
- **Failure:** if a refresh fails, keep showing the last good data. After 2 minutes without fresh data, show a small "Reconnecting…" chip in place of the LIVE chip. Never blank the screen.

## 9. Controls and kiosk behaviour

- The top-bar controls appear only on hover or keyboard focus. In order: announce now (speaker), previous, pause/resume, next. They are real `<button>`s with `aria-label`s and 48px targets. Rail segments are buttons too.
- The cursor hides after 3s without movement.
- No global keyboard shortcuts are required. Optional: arrow keys and space, if the app has no conflicting handlers.
- The page should also work when opened with Chrome `--kiosk`. Suggest disabling the laptop's sleep and screensaver in the README of the PR.

## 10. Acceptance checklist

- [ ] `/t/[id]/tv` renders at 1920×1080 matching `screenshots/01–10` (same fonts, sizes, colours, borders and shadows) and scales cleanly to 1366×768 and 3840×2160 with letterboxing.
- [ ] All data comes through one `TvData` mapper; `data/tv-data.sample.json` renders identically to the screenshots.
- [ ] Slides with no data are skipped; the rail reflects the active loop; overflow paginates instead of shrinking text.
- [ ] No text overflows its box on any slide with the sample data, or with names twice as long.
- [ ] Transitions, staggered reveals, wipe, rail fill and the pop-up match §5; only transform and opacity animate.
- [ ] The pop-up appears after every 4 slides for 15s by default, configurable, can be turned off, and has a working close button.
- [ ] Refreshing data every 15s never restarts the loop or replays animations; a failed refresh keeps the last data.
- [ ] Live scores show on "On court" when available, with the leader highlighted.
- [ ] No digits are set in Pixelify Sans.
- [ ] Text contrast is ≥ 4.5:1 (≥ 3:1 at 24px and above); focus rings are visible; the controls are real buttons.
- [ ] Runs for 8 hours in Chrome without memory growth (clear timers on unmount; no leaked intervals).
