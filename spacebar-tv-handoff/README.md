# Space Bar Badminton: TV display handoff

This is a full-screen 1920×1080 display for the venue TV at Space Bar Badminton (Bright Sports Centre, Sun 13 Dec 2026). It runs as a slideshow. Nine slides advance on their own, with a wipe transition between them. A "Chip in for the cup" fund poster pops up over the slides every few slides.

It was designed in Claude Design. Right now it is a **static snapshot** of the tournament as of 11:35 AM, 13 Dec. The job for Claude Code is to build it into the tournament app so it runs on live data.

## Start here

1. Open `prototype/index.html` in Chrome. It is the working reference: the layout, motion and playback logic all run, with the snapshot data. It works offline because the fonts are bundled.
2. Look through `screenshots/`. They show each slide and the pop-up exactly as designed.
3. Read `SPEC.md` for the visual system, slide rules, motion, playback logic and how live data should drive it.
4. Use `data/tv-data.ts` as the data contract. `data/tv-data.sample.json` is the snapshot expressed in that shape.

## What's in the folder

```
spacebar-tv-handoff/
├── README.md                 this file
├── SPEC.md                   full build spec + acceptance checklist
├── prototype/
│   ├── index.html            standalone, working prototype (open in Chrome)
│   ├── tv.js                 playback controller (slides, pop-up, clock, scaling)
│   ├── fonts/                Anton, Hanken Grotesk, Instrument Serif, Pixelify Sans (OFL, licences included)
│   └── assets/chip-in-for-the-cup.png   the announcement poster (shown as-is)
├── screenshots/              01–09 slides + 10 announcement, 1920×1080 PNG
├── design/
│   ├── Main.dc.html          original Claude Design artboard source (exact values)
│   └── tokens.css            colours, fonts and shared component styles as CSS
└── data/
    ├── tv-data.ts            TypeScript contract the TV view should consume
    └── tv-data.sample.json   today's snapshot in that shape (use as a test fixture)
```

Prototype URL options: `?seconds=12&every=4&popup=15&announce=off&hold=Champion` (`hold` takes any rail label, or `announcement`).

## Prompt for Claude Code

Copy this into Claude Code from the root of the tournament app's repo, with this folder copied into the repo:

```text
Read spacebar-tv-handoff/README.md, then spacebar-tv-handoff/SPEC.md.

Build the TV display as a new route in this app at /t/[tournamentId]/tv.
- Match the screenshots in spacebar-tv-handoff/screenshots at 1920×1080. prototype/index.html and prototype/tv.js are the reference implementation for layout, motion and playback; port them to this app's stack rather than iframing them.
- Drive it from this app's real tournament data through the TvData contract in data/tv-data.ts. Write one mapper from our models/queries to TvData; do not hard-code the snapshot. Use data/tv-data.sample.json as a test fixture.
- Follow SPEC.md for which slides appear, when to skip or paginate them, and how live refresh works (refresh every 15 s without restarting the slideshow or replaying animations).
- Self-host the fonts from prototype/fonts and serve the announcement poster from prototype/assets.

Before writing code, list which of our models/queries you will map to each TvData field, and flag anything in SPEC.md you can't satisfy with the data we have. Finish by checking every item in SPEC.md's acceptance checklist.
```

## Things to know

- **Snapshot data.** The canvas and prototype hold the 11:35 AM state: two Men's Singles Round 2 matches in play, Fiona Aju as the Women's Singles champion, and the doubles draw from 2:00 PM. Nothing in it updates. That is the reason for this handoff.
- **The live point score was left off the "On court" slide on purpose,** because a static score is wrong within a minute. With live data it should come back; SPEC.md §4.2 has the design for it.
- **The poster is an image.** Its "Needed ₹10,000" figure is baked in. Swap the PNG when it changes, or ask for a live version of the fund panel.
- **The poster's QR was checked.** It decodes to `upi://pay?pa=samadmj4-2%40oksbi&cu=INR&tn=SpaceBar%20Cup%20fund&pn=Abdul%20Samad%20M%20J`.
- **The current app.** The public site at badminton-bice.vercel.app looks like a Next.js App Router app, and it already polls `/api/version`. Claude Code should confirm both against the repo.
- **Design canvas.** The editable design lives at https://claude.ai/artifact/ELMTcNy4bTfHj5RRJNJRju.
