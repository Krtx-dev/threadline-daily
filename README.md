# Threadline

A short, original daily route puzzle built for Meltdown Hacks. Every player receives the same puzzle for a given UTC date. Routes are generated deterministically, with a valid solution guaranteed. Progress, hints, and solved days are saved locally in the browser.

**Play:** https://krtx-dev.github.io/threadline-daily/

## Play

Connect **S** to **F** in exactly **18 steps**. Move one square at a time, horizontally or vertically. Visit signals **1–4** in order. Do not enter blocked squares or cross your own route. Tap a neighboring square, or use arrow keys. Press **Z** to undo and **H** for a hint. The puzzle changes at 00:00 UTC.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite. `npm run build` checks TypeScript and produces a static site in `dist/`. The site has no backend, account system, or API keys and can be hosted on any static hosting service.

## Credits

Game concept, puzzle generator, and implementation were created for this entry. Typography uses Google Fonts: DM Sans and DM Serif Display, licensed under the SIL Open Font License. The interface is code-native. The Devpost promotional thumbnail in `assets/` was created with OpenAI image generation and is not part of the playable game.
