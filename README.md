# Pi-Hub

Touch-first media center for Raspberry Pi. The UI is a React + Vite SPA served by Express.

## Requirements

- Node.js 20.19+ or 22.12+ (needed by Vite 8)
- npm (this repo does not use Bun)

On a Raspberry Pi 2B with 1 GB RAM, build `dist/` and `server.js` on a PC, then copy the project to the Pi. `npm run build` on a Pi 2B is slow and can run out of memory.

## Setup

```bash
npm install
npm run build
npm start
```

`npm run build` writes the SPA to `dist/` and bundles the production server as `server.js`. `npm start` runs that bundle with Node.

Development (Vite middleware, HTTP + HTTPS):

```bash
npm install
npm run dev
```

## URLs

- TV / kiosk: [http://127.0.0.1:3000](http://127.0.0.1:3000)
- Phone / Android PWA: `https://<pi-ip>:3443`

HTTPS uses a self-signed certificate created on first start in `data/certs/`. On Android Chrome, open the HTTPS URL, accept the certificate warning, then use **Add to Home screen**.

Override ports with `PORT` and `HTTPS_PORT`.

## Raspberry Pi 2B HDMI kiosk

Use this path when the Pi is connected to a TV over HDMI and should open Pi-Hub fullscreen after boot.

1. Build on a PC: `npm install && npm run build`
2. Copy the project to the Pi, including `dist/` and `server.js`
3. On the Pi, install production dependencies if needed: `npm install --omit=dev`
4. Install the boot kiosk from the repo root:

```bash
sudo bash scripts/pi/install-kiosk.sh
```

The installer enables `pi-hub.service` so the Node server starts at boot, and adds a Chromium/Chrome `--kiosk` autostart for labwc and LXDE desktop sessions. It does not change passwords, SSH, or boot firmware settings.

If Chromium crashes, or if the server is still starting, the kiosk launcher waits and opens the browser again. A clean close after the window has been up (Alt+F4) leaves the desktop.

Finish these Pi OS settings if they are not already on:

- `sudo raspi-config` → System Options → Auto Login → Desktop Autologin
- `sudo raspi-config` → Display Options → Screen Blanking → No

Then reboot. The TV should open `http://127.0.0.1:3000` fullscreen.

Leave the kiosk with `Alt+F4`, or switch to another TTY with `Ctrl+Alt+F2`.

YouTube on a Pi 2B uses the Chromium embed player and may be limited to lower resolutions. Chromium plus a video embed is already heavy on 1 GB RAM.

## YouTube

Playback uses the free YouTube IFrame Player API and official `/embed` URLs. No Google Cloud project or API key is required. YouTube watch pages cannot be iframed; some videos also disable embedding and must be opened on YouTube.

## Other scripts

```bash
npm run lint
npm run serve
npm run stop
```

`npm run serve` starts the production server with PM2. Boot kiosk installs should use `pi-hub.service` instead of PM2.
