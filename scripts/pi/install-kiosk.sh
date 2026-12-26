#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PI_HUB_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
SERVICE_SRC="${SCRIPT_DIR}/pi-hub.service"
SERVICE_DST="/etc/systemd/system/pi-hub.service"
KIOSK_SCRIPT="${SCRIPT_DIR}/pi-hub-kiosk.sh"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this installer as root: sudo bash scripts/pi/install-kiosk.sh" >&2
  exit 1
fi

PI_USER="${SUDO_USER:-}"
if [[ -z "${PI_USER}" || "${PI_USER}" == "root" ]]; then
  echo "Run the installer with sudo from the desktop user that should own the kiosk session." >&2
  exit 1
fi

PI_HOME="$(getent passwd "${PI_USER}" | cut -d: -f6)"
if [[ -z "${PI_HOME}" || ! -d "${PI_HOME}" ]]; then
  echo "Could not resolve the home directory for ${PI_USER}." >&2
  exit 1
fi

NODE_BIN="$(command -v node || true)"
if [[ -z "${NODE_BIN}" ]]; then
  echo "Node.js is not installed or not on PATH." >&2
  exit 1
fi

if [[ ! -f "${PI_HUB_DIR}/server.js" || ! -f "${PI_HUB_DIR}/dist/index.html" ]]; then
  echo "Build Pi-Hub on a PC first, then copy dist/ and server.js to this Pi." >&2
  echo "From the repo root: npm install && npm run build" >&2
  exit 1
fi

chmod +x "${KIOSK_SCRIPT}"

escape_sed() {
  printf '%s' "$1" | sed -e 's/[\/&]/\\&/g'
}

NODE_BIN_ESC="$(escape_sed "${NODE_BIN}")"
PI_HUB_DIR_ESC="$(escape_sed "${PI_HUB_DIR}")"
PI_USER_ESC="$(escape_sed "${PI_USER}")"

sed \
  -e "s/__PI_USER__/${PI_USER_ESC}/g" \
  -e "s/__PI_HUB_DIR__/${PI_HUB_DIR_ESC}/g" \
  -e "s/__NODE_BIN__/${NODE_BIN_ESC}/g" \
  "${SERVICE_SRC}" > "${SERVICE_DST}"

install_autostart_line() {
  local target_file="$1"
  local snippet_src="$2"
  local marker="pi-hub-kiosk.sh"
  mkdir -p "$(dirname "${target_file}")"
  touch "${target_file}"
  chown "${PI_USER}:${PI_USER}" "$(dirname "${target_file}")" "${target_file}"
  if grep -Fq "${marker}" "${target_file}"; then
    return 0
  fi
  {
    printf '\n'
    sed "s/__PI_HUB_DIR__/${PI_HUB_DIR_ESC}/g" "${snippet_src}"
  } >> "${target_file}"
  chown "${PI_USER}:${PI_USER}" "${target_file}"
}

install_autostart_line \
  "${PI_HOME}/.config/labwc/autostart" \
  "${SCRIPT_DIR}/labwc-autostart"
install_autostart_line \
  "${PI_HOME}/.config/lxsession/LXDE-pi/autostart" \
  "${SCRIPT_DIR}/lxde-autostart"

systemctl daemon-reload
systemctl enable --now pi-hub.service

echo
echo "Pi-Hub kiosk install complete."
echo "Server: systemd unit pi-hub.service serving ${PI_HUB_DIR}"
echo "TV URL: http://127.0.0.1:3000"
echo
echo "Finish these Pi OS settings if they are not already on:"
echo "  sudo raspi-config"
echo "  - System Options -> Auto Login -> Desktop Autologin"
echo "  - Display Options -> Screen Blanking -> No"
echo
echo "Reboot to open the fullscreen kiosk: sudo reboot"
echo "Leave kiosk with Alt+F4, or switch TTY with Ctrl+Alt+F2."
echo "Phone remote stays on HTTPS port 3443."
