# Changelog

All notable changes to Pi-Hub are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-31

First tagged release. Ships the Pi 2B HDMI kiosk path, TV layout, and the
YouTube embed + HTTPS PWA work from the commits below.

### Added

- Raspberry Pi 2B HDMI boot kiosk: `pi-hub.service` (systemd), Chromium/Chrome
  `--kiosk` autostart for labwc and LXDE, and `scripts/pi/install-kiosk.sh`
- Chromium relaunch after a crash or a failed start; Alt+F4 after the window
  has been up still exits the kiosk
- TV density (`html[data-density="tv"]`) on every app route: Home, YouTube,
  ARD, Browser, Library, Files, Torrents, Remote, Plugins, and Settings
- HTTPS on port 3443 with self-signed certs in `data/certs/` so Android can
  install the PWA
- Embedded YouTube IFrame player (`youtube-nocookie.com` embeds); no Google
  Cloud API key required
- Real-time OS hardware monitor
- Audio equalizer panel with Web Audio API
- Touch-first Pi-Hub media center UI (Home, YouTube, ARD, Browser, Library,
  Files, Torrents, Remote, Plugins, Settings)

### Fixed

- Restored YouTube embed playback and replaced unavailable demo queue videos
  (`jfKfPfyJRdk`, `ysz5S6PUM-U`, `xRPjKQtRXR8`) on load
- Torrent queue items now stay `queued` with zeroed live counters; persisted
  `downloading` rows migrate on load instead of showing invented peers, seeds,
  or fake transfer progress

### Changed

- Package manager is npm (`package-lock.json`); leftover Bun lockfile removed
- Production on Pi 2B runs the bundled `server.js`, not `tsx`
- Settings boot/share toggles persist preferences; they do not start OS
  services
