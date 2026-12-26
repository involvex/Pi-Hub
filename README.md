# Pi-Hub

Touch-first media center for Raspberry Pi. The UI is a React + Vite SPA served by Express.

## Requirements

- Node.js 20.19+ or 22.12+ (needed by Vite 8)
- npm (this repo does not use Bun)

On a Raspberry Pi 2B with 1 GB RAM, build `dist/` on a PC when you can, then copy the project and run `npm start` on the Pi.

## Setup

```bash
npm install
npm run build
npm start
```

Development (Vite middleware, HTTP + HTTPS):

```bash
npm install
npm run dev
```

## URLs

- TV / kiosk: [http://localhost:3000](http://localhost:3000)
- Phone / Android PWA: `https://<pi-ip>:3443`

HTTPS uses a self-signed certificate created on first start in `data/certs/`. On Android Chrome, open the HTTPS URL, accept the certificate warning, then use **Add to Home screen**.

Override ports with `PORT` and `HTTPS_PORT`.

## YouTube

Playback uses the free YouTube IFrame Player API and official `/embed` URLs. No Google Cloud project or API key is required. YouTube watch pages cannot be iframed; some videos also disable embedding and must be opened on YouTube.

## Other scripts

```bash
npm run lint
npm run serve
npm run stop
```

`npm run serve` starts the production server with PM2.
