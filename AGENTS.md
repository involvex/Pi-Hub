# AGENTS.md

## Commands

- `npm install`
- `npm run dev` — Express + Vite middleware on port 3000, HTTPS on 3443
- `npm run build` — production SPA in `dist/` and bundled `server.js`
- `npm start` — production server (`NODE_ENV=production`, `node server.js`)
- `npm run lint` — `tsc --noEmit`
- `npm run serve` / `npm run stop` — PM2 production process
- `sudo bash scripts/pi/install-kiosk.sh` — Pi boot server + Chromium/Chrome kiosk

Use npm only. Do not add Bun lockfiles or Bun scripts.

## Layout

- `server.ts` — Express API, WebSocket remote, Vite/static hosting, HTTP + HTTPS
- `httpsCerts.ts` — self-signed certs in `data/certs/`
- `src/views/` — app screens, including YouTube and the in-app browser
- `src/components/YouTubePlayer.tsx` — shared YouTube IFrame player
- `scripts/pi/` — systemd unit, kiosk launcher, and desktop autostart installer
- `public/icons/` — PWA icons
- `vite.config.ts` — React, Tailwind, `vite-plugin-pwa`

## Conventions

- Package manager is npm (`package-lock.json`)
- YouTube playback uses the IFrame Player API and `youtube-nocookie.com` embeds
- Keep HTTP on port 3000 for the TV; phones use HTTPS 3443 for PWA install
- TV kiosk URL is `http://127.0.0.1:3000`
- Do not cache `/api/*` or YouTube media in the service worker
- Production on Pi 2B should run the bundled `server.js`, not `tsx`

## Gotchas

- Raspberry Pi 2B cannot use Bun; install with npm
- Vite 8 needs Node 20.19+ / 22.12+
- `vite` currently expects esbuild `^0.27` or `^0.28`; keep the root esbuild range aligned so `npm install` succeeds
- Build `dist/` and `server.js` on a PC before copying to a Pi 2B
- Android PWA install needs the HTTPS origin; accept the self-signed warning first
- YouTube watch pages cannot be iframed; the browser view must detect a video ID and use `YouTubePlayer`
- YouTube embeds need a Referer; keep `Referrer-Policy: strict-origin-when-cross-origin`
- Demo queue IDs `jfKfPfyJRdk`, `ysz5S6PUM-U`, and `xRPjKQtRXR8` are unavailable and get migrated on load
- `data/` and `pi-media/` are gitignored runtime folders
- Leave HDMI kiosk with Alt+F4 or Ctrl+Alt+F2
- `pi-hub-kiosk.sh` relaunches Chromium after a crash or a failed start; Alt+F4 after the window has been up still exits
- TV density (`html[data-density="tv"]`) uses `pihub-view` hooks on every app route: Home, YouTube, ARD, Browser, Library, Files, Torrents, Remote, Plugins, and Settings
- Settings boot/share toggles persist preferences; they do not start OS services
- Torrent queue items stay `queued` with zeroed live counters; persisted `downloading` rows migrate on load

## Current work

Pi 2B HDMI kiosk is in place: Chromium relaunch after crash, production Node bundle, and TV density on every app route. Hardware soak on the Pi is still separate from this UI work.

## Learned preferences

- Use npm, not Bun, so the app can be installed on Raspberry Pi 2B
- Prefer a full embedded YouTube player over scraping youtube.com HTML
- Prefer systemd for Pi boot, not PM2

## Learned workspace facts

- Default ports: HTTP 3000, HTTPS 3443
- YouTube Data API / Google Cloud keys are not required for playback
- `trustedDependencies` was a leftover Bun field and is unused
- Pi 2B kiosk uses desktop autologin plus Chromium/Chrome `--kiosk`
