#!/usr/bin/env bash
# Read-only Pi-Hub soak checks. Prints PASS/FAIL for automated checks and a
# manual TV/phone checklist. Does not start, stop, install, or rewrite anything.
set -euo pipefail

HTTP_URL="${PI_HUB_SOAK_HTTP_URL:-http://127.0.0.1:3000}"
HTTPS_URL="${PI_HUB_SOAK_HTTPS_URL:-https://127.0.0.1:3443}"
SERVICE_NAME="${PI_HUB_SOAK_SERVICE:-pi-hub}"
UNIT_PATH="/etc/systemd/system/${SERVICE_NAME}.service"

fails=0

pass() {
  printf 'PASS  %s\n' "$1"
}

fail() {
  printf 'FAIL  %s\n' "$1"
  fails=$((fails + 1))
}

info() {
  printf 'INFO  %s\n' "$1"
}

print_manual_checklist() {
  cat <<'EOF'

Manual checks (run these at the TV and on a phone; this script cannot see them):
  [ ] Reboot the Pi: the kiosk opens http://127.0.0.1:3000 fullscreen with no extra clicks.
  [ ] After Chromium has been up more than 5 seconds, kill the Chromium process: it relaunches with backoff.
  [ ] Kill Chromium within 5 seconds of start: that exit is treated as a failed start and Chromium relaunches.
  [ ] After the window has been up, press Alt+F4: the kiosk exits to the desktop and does not relaunch.
  [ ] Ctrl+Alt+F2 leaves the kiosk session for another TTY.
  [ ] With TV density on, open every route: Home, YouTube, ARD, Browser, Library, Files, Torrents, Remote, Plugins, Settings.
  [ ] Play one YouTube embed while TV density is on.
  [ ] On a phone, open https://<pi-ip>:3443, accept the self-signed certificate warning, then Add to Home screen.

This script is read-only. It does not reboot, kill Chromium, or change Pi OS settings.
EOF
}

echo "Pi-Hub soak check (read-only)"
echo "HTTP  ${HTTP_URL}"
echo "HTTPS ${HTTPS_URL}"
echo
print_manual_checklist
echo
echo "Automated checks"

if command -v systemctl >/dev/null 2>&1; then
  active_state="$(systemctl is-active "${SERVICE_NAME}" 2>/dev/null || true)"
  if [[ "${active_state}" == "active" ]]; then
    pass "systemd unit ${SERVICE_NAME} is active"
  else
    fail "systemd unit ${SERVICE_NAME} is ${active_state:-unknown} (expected active)"
  fi
else
  fail "systemctl is not available"
fi

exec_start=""
if command -v systemctl >/dev/null 2>&1; then
  exec_start="$(systemctl show -p ExecStart --value "${SERVICE_NAME}" 2>/dev/null || true)"
fi
if [[ -z "${exec_start}" && -r "${UNIT_PATH}" ]]; then
  exec_start="$(grep -E '^ExecStart=' "${UNIT_PATH}" || true)"
fi

if [[ -z "${exec_start}" ]]; then
  fail "could not read ExecStart for ${SERVICE_NAME}"
elif [[ "${exec_start}" == *tsx* ]]; then
  fail "ExecStart uses tsx; production on Pi 2B must run server.js (${exec_start})"
elif [[ "${exec_start}" == *server.js* ]]; then
  pass "ExecStart runs bundled server.js (${exec_start})"
else
  fail "ExecStart does not point at server.js (${exec_start})"
fi

if command -v curl >/dev/null 2>&1; then
  if curl -fsS --max-time 5 "${HTTP_URL}/api/state" >/dev/null; then
    pass "HTTP ${HTTP_URL}/api/state responded"
  else
    fail "HTTP ${HTTP_URL}/api/state did not respond"
  fi

  if curl -kfsS --max-time 5 "${HTTPS_URL}/api/state" >/dev/null; then
    pass "HTTPS ${HTTPS_URL}/api/state responded (self-signed cert accepted with -k)"
  else
    fail "HTTPS ${HTTPS_URL}/api/state did not respond"
  fi
else
  fail "curl is not available"
fi

if command -v node >/dev/null 2>&1; then
  node_ver="$(node --version 2>/dev/null || true)"
  node_ver="${node_ver#v}"
  node_major="${node_ver%%.*}"
  node_rest="${node_ver#*.}"
  node_minor="${node_rest%%.*}"
  if [[ "${node_major}" =~ ^[0-9]+$ && "${node_minor}" =~ ^[0-9]+$ ]]; then
    if (( node_major > 20 || (node_major == 20 && node_minor >= 19) )); then
      pass "Node.js ${node_ver} meets 20.19+"
    else
      fail "Node.js ${node_ver} is below 20.19"
    fi
  else
    fail "could not parse Node.js version (${node_ver:-missing})"
  fi
else
  fail "node is not on PATH"
fi

kiosk_line=""
if command -v pgrep >/dev/null 2>&1; then
  kiosk_line="$(pgrep -af -- '--kiosk' 2>/dev/null | grep -E 'chromium|chrome' | grep -v pgrep | head -n 1 || true)"
fi
if [[ -n "${kiosk_line}" ]]; then
  pass "Chromium/Chrome kiosk process is running"
  info "${kiosk_line}"
else
  fail "no Chromium/Chrome process with --kiosk was found"
fi

echo
echo "Headroom (informational, not a pass/fail)"
if command -v free >/dev/null 2>&1; then
  info "memory"
  free -h | sed 's/^/      /'
else
  info "free is not available"
fi
if command -v df >/dev/null 2>&1; then
  info "disk"
  df -h . | sed 's/^/      /'
else
  info "df is not available"
fi

echo
if (( fails > 0 )); then
  printf 'Automated soak result: FAIL (%d check(s))\n' "${fails}"
  print_manual_checklist
  exit 1
fi

echo "Automated soak result: PASS"
print_manual_checklist
exit 0
