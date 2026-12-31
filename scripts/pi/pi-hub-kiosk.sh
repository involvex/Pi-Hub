#!/usr/bin/env bash
set -euo pipefail

KIOSK_URL="${PI_HUB_KIOSK_URL:-http://127.0.0.1:3000}"
LOCK_FILE="${XDG_RUNTIME_DIR:-/tmp}/pi-hub-kiosk.lock"
PROFILE_DIR="${HOME}/.config/pi-hub-chromium"
WAIT_SECONDS="${PI_HUB_KIOSK_WAIT_SECONDS:-90}"
BACKOFF_MIN=2
BACKOFF_MAX=15
# A clean Chromium close (Alt+F4) after this many seconds leaves the kiosk.
# Faster exits, including status 0, are treated as a failed start and relaunched.
CLEAN_EXIT_MIN_SECONDS=5

mkdir -p "$(dirname "$LOCK_FILE")" "$PROFILE_DIR"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  exit 0
fi

export DISPLAY="${DISPLAY:-:0}"
export WAYLAND_DISPLAY="${WAYLAND_DISPLAY:-wayland-0}"

wait_for_server() {
  local i
  for i in $(seq 1 "$WAIT_SECONDS"); do
    if command -v curl >/dev/null 2>&1; then
      if curl -fsS --max-time 2 "$KIOSK_URL" >/dev/null; then
        return 0
      fi
    elif command -v wget >/dev/null 2>&1; then
      if wget -q -T 2 -O /dev/null "$KIOSK_URL"; then
        return 0
      fi
    elif command -v python3 >/dev/null 2>&1; then
      if python3 - "$KIOSK_URL" <<'PY'
import sys, urllib.request
urllib.request.urlopen(sys.argv[1], timeout=2).read(64)
PY
      then
        return 0
      fi
    fi
    sleep 1
  done
  echo "Pi-Hub did not answer at ${KIOSK_URL} after ${WAIT_SECONDS}s." >&2
  return 1
}

pick_browser() {
  local candidate
  for candidate in chromium chromium-browser google-chrome google-chrome-stable; do
    if command -v "$candidate" >/dev/null 2>&1; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  echo "No Chromium or Chrome binary found." >&2
  return 1
}

increase_backoff() {
  backoff=$((backoff * 2))
  if ((backoff > BACKOFF_MAX)); then
    backoff=$BACKOFF_MAX
  fi
}

BROWSER="$(pick_browser)"
backoff=$BACKOFF_MIN

while true; do
  if ! wait_for_server; then
    echo "Pi-Hub is not answering; retrying in ${backoff}s." >&2
    sleep "$backoff"
    increase_backoff
    continue
  fi

  started=$(date +%s)
  set +e
  "$BROWSER" \
    --kiosk \
    --noerrdialogs \
    --disable-infobars \
    --disable-session-crashed-bubble \
    --no-first-run \
    --disable-translate \
    --disable-dev-shm-usage \
    --autoplay-policy=no-user-gesture-required \
    --check-for-update-interval=31536000 \
    --user-data-dir="$PROFILE_DIR" \
    "$KIOSK_URL"
  status=$?
  set -e
  elapsed=$(($(date +%s) - started))

  if [[ "$status" -eq 0 && "$elapsed" -ge "$CLEAN_EXIT_MIN_SECONDS" ]]; then
    exit 0
  fi

  echo "Kiosk browser exited (status ${status}, ran ${elapsed}s); relaunching in ${backoff}s." >&2
  sleep "$backoff"
  if ((elapsed >= CLEAN_EXIT_MIN_SECONDS)); then
    backoff=$BACKOFF_MIN
  else
    increase_backoff
  fi
done
