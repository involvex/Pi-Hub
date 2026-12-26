# AGENTS.md

## Commands

- `npm install`
- `npm run dev` — Express + Vite middleware on port 3000, HTTPS on 3443
- `npm run build` — production SPA + PWA assets in `dist/`
- `npm start` — production server (`NODE_ENV=production`, `tsx server.ts`)
- `npm run lint` — `tsc --noEmit`
- `npm run serve` / `npm run stop` — PM2 production process

Use npm only. Do not add Bun lockfiles or Bun scripts.

## Layout

- `server.ts` — Express API, WebSocket remote, Vite/static hosting, HTTP + HTTPS
- `httpsCerts.ts` — self-signed certs in `data/certs/`
- `src/views/` — app screens, including YouTube and the in-app browser
- `src/components/YouTubePlayer.tsx` — shared YouTube IFrame player
- `public/icons/` — PWA icons
- `vite.config.ts` — React, Tailwind, `vite-plugin-pwa`

## Conventions

- Package manager is npm (`package-lock.json`)
- YouTube playback uses the IFrame Player API and `youtube-nocookie.com` embeds
- Keep HTTP on port 3000 for the TV; phones use HTTPS 3443 for PWA install
- Do not cache `/api/*` or YouTube media in the service worker

## Gotchas

- Raspberry Pi 2B cannot use Bun; install with npm
- Vite 8 needs Node 20.19+ / 22.12+
- `vite` currently expects esbuild `^0.27` or `^0.28`; keep the root esbuild range aligned so `npm install` succeeds
- Android PWA install needs the HTTPS origin; accept the self-signed warning first
- YouTube watch pages cannot be iframed; the browser view must detect a video ID and use `YouTubePlayer`
- YouTube embeds need a Referer; keep `Referrer-Policy: strict-origin-when-cross-origin`
- Demo queue IDs `jfKfPfyJRdk`, `ysz5S6PUM-U`, and `xRPjKQtRXR8` are unavailable and get migrated on load
- `data/` and `pi-media/` are gitignored runtime folders

## Current work

YouTube embed playback, dead demo video IDs, npm-only Pi setup, self-signed HTTPS, and Android PWA install.

## Learned preferences

- Use npm, not Bun, so the app can be installed on Raspberry Pi 2B
- Prefer a full embedded YouTube player over scraping youtube.com HTML

## Learned workspace facts

- Default ports: HTTP 3000, HTTPS 3443
- YouTube Data API / Google Cloud keys are not required for playback
- `trustedDependencies` was a leftover Bun field and is unused
