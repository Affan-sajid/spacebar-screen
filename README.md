# Space Bar Badminton — TV display

React (Vite + TypeScript) app for the tournament TV screen. UI design is pending; this repo contains the data pipeline.

## How data flows

The source site ([Shuttle](https://badminton-bice.vercel.app)) has no public JSON API, so:

1. `api/tournament.ts` (Vercel Function) fetches the tournament page HTML.
2. `server/parse.ts` parses it into typed JSON (`server/types.ts`): stats, on-court matches (live scores), order of play, latest results, per-category progress.
3. `src/lib/useTournament.ts` polls `/api/tournament` every 5s and keeps the last good snapshot if a refresh fails.

> The parser depends on the source site's markup. If the Shuttle layout changes, fix `server/parse.ts`.
> If you control Shuttle, exposing a JSON endpoint there would let us delete the parser.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173 — /api/tournament is served by a Vite dev middleware
npm run build
```

## Config

| Var | Default | Purpose |
| --- | --- | --- |
| `TOURNAMENT_ID` | `cmxewq6uz0000jv083t7kyyql` | Tournament to display |
| `SOURCE_BASE_URL` | `https://badminton-bice.vercel.app` | Source site |

Override per-screen with `?t=<tournamentId>` in the URL.

## Deploy

Import the repo in Vercel (framework preset: Vite). No env vars required.
