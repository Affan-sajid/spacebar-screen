# Space Bar Badminton — TV display

A full-screen 1920×1080 slideshow for the venue TV, built from the design handoff in
[`spacebar-tv-handoff/`](spacebar-tv-handoff/README.md) (see `SPEC.md` there). Vite + React + TypeScript, deployed on Vercel.

**Open on the TV laptop:** `https://<your-deployment>/t/cmxewq6uz0000jv083t7kyyql/tv` (or just `/`), then go full-screen
(or launch Chrome with `--kiosk <url>`). **Turn off the laptop's sleep and screensaver.**

## How data flows

The source app ([Shuttle](https://badminton-bice.vercel.app)) has no public JSON API, so the server scrapes it:

1. `api/tv.ts` (Vercel Function) fetches the tournament page and every category page.
2. `server/parse.ts` (homepage: stats, live scores) and `server/category.ts` (each category: rounds, matches, winners,
   scores, walkovers, affiliations, ISO start times, planned slots for undrawn rounds) parse the HTML.
3. `server/tvData.ts` is the **single mapper** to the `TvData` contract (`server/tv-types.ts`, copied from the handoff).
4. The view (`src/tv/`) polls `/api/tv` every 15 s and updates in place: the loop, the current slide and the reveal
   animations are never restarted. A failed refresh keeps the last data; after 2 minutes the LIVE chip shows "Reconnecting…".

> The scrapers depend on Shuttle's markup. If its layout changes, fix `server/parse.ts` / `server/category.ts`.
> If you control Shuttle, a JSON endpoint there would let us delete them.

## URL options

| Option | Default | |
| --- | --- | --- |
| `seconds` | 12 | seconds per slide |
| `every` | 4 | show the announcement after every N slides |
| `popup` | 15 | seconds the announcement stays up |
| `announce=off` | on | never show the announcement |
| `hold=<rail label>` / `hold=announcement` | — | freeze on one slide (setup, screenshots) |
| `accent=%23F79CFF` | `#FFE816` | highlight colour |
| `fixture` / `fixture=long` | — | render the handoff's sample snapshot (or it with every name doubled, for overflow QA) |
| `t=<id>` or path `/t/<id>/tv` | env `TOURNAMENT_ID` | which tournament |
| `fund=<url>` / `fund=off` | SpaceBar Cup fund page | last slide: fund design, then that page full screen |
| `fundIntro` / `fundPage` | 5 / 15 | seconds of the fund design, then of the full-screen page |
| `sound=off` | on | sound effects (no background music) |
| `volume` | 0.7 | 0–1 |
| `sfx` | — | show buttons to audition every sound |

**Sound:** a short music sting when the loop returns to the Welcome slide, a minimal click on every
other slide change, and stingers for real events only (a new match on court, a match finishing, a new
champion — each once, never stacked). Browsers only allow audio after a click or key press on the
page; a "Press any key for sound" chip shows until then. For an unattended screen, start Chrome with
`--autoplay-policy=no-user-gesture-required`. The note button in the hover controls mutes it.

The announcement poster lives at `public/tv/chip-in-for-the-cup.png`; announcements are configured in
`server/tvData.ts` (`DEFAULT_ANNOUNCEMENTS`).

## Develop

```bash
npm install
npm run dev     # /api/tv and /api/tournament are served by a Vite dev middleware
npm run build
```

Env (optional): `TOURNAMENT_ID`, `SOURCE_BASE_URL` (default `https://badminton-bice.vercel.app`).
