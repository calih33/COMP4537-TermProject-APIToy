#!/usr/bin/env bash
# Starts pigpiod, the hardware server, then (after npm i) your Node server.
# Stops everything cleanly on Ctrl+C or when the service stops.

# ----------------- edit these -----------------
TURRET_DIR="${TURRET_DIR:-$HOME/COMP4537-TermProject-APIToy/hardware}"   # folder that contains the turret/ package
NODE_DIR="${NODE_DIR:-$HOME/COMP4537-TermProject-APIToy/backend}"        # your Node project (has package.json)
NODE_ENTRY="${NODE_ENTRY:-server.js}"
PYTHON="${PYTHON:-python3}"
LOG_DIR="${LOG_DIR:-$HOME/turret-logs}"
VENV_DIR="${VENV_DIR:-$TURRET_DIR/../.venv}"
export TURRET_PAN="${TURRET_PAN:-servo}"
export TURRET_PORT="${TURRET_PORT:-5000}"                                # hardware server port
# -----------------------------------------------

mkdir -p "$LOG_DIR"
log() { echo "[$(date +%T)] $*"; }

PIDS=()
cleanup() {
  log "stopping"
  for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null; done
  wait 2>/dev/null
  exit "${1:-0}"
}
trap 'cleanup 0' INT TERM

# 1. pigpiod (needed for the servos)
if [ "${SKIP_PIGPIO:-0}" != "1" ]; then
  if pgrep -x pigpiod >/dev/null; then
    log "pigpiod already running"
  else
    log "starting pigpiod"
    sudo pigpiod || { log "pigpiod failed to start"; exit 1; }
    sleep 1
  fi
fi

# 2. Python venv: create it if missing, activate it, update the requirements
cd "$TURRET_DIR" || { log "cannot find $TURRET_DIR"; exit 1; }
if [ ! -f "$VENV_DIR/bin/activate" ]; then
  log "creating venv at $VENV_DIR"
  "$PYTHON" -m venv --system-site-packages "$VENV_DIR" >>"$LOG_DIR/pip.log" 2>&1 \
    || { log "could not create the venv (try: sudo apt install python3-venv), see $LOG_DIR/pip.log"; exit 1; }
else
  log "using existing venv"
fi
# shellcheck disable=SC1091
source "$VENV_DIR/bin/activate"
 
log "updating python packages from requirements.txt"
pip install --upgrade -r requirements.txt >>"$LOG_DIR/pip.log" 2>&1 \
  || log "pip install failed (offline?), continuing with the installed packages"
 
# 3. hardware server
log "starting hardware server"
python -m turret >>"$LOG_DIR/hardware.log" 2>&1 &
HW_PID=$!
PIDS+=("$HW_PID")
 
ready=0
for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:$TURRET_PORT/status" >/dev/null; then ready=1; break; fi
  kill -0 "$HW_PID" 2>/dev/null || { log "hardware server exited, see $LOG_DIR/hardware.log"; cleanup 1; }
  sleep 0.5
done
[ "$ready" = 1 ] || { log "hardware server never became ready, see $LOG_DIR/hardware.log"; cleanup 1; }
log "hardware server ready"

# 3. npm i, then the Node server
cd "$NODE_DIR" || { log "cannot find $NODE_DIR"; cleanup 1; }
log "running npm i"
npm i >>"$LOG_DIR/npm.log" 2>&1 || log "npm i failed (offline?), continuing with the installed modules"

log "starting node server"
node "$NODE_ENTRY" >>"$LOG_DIR/node.log" 2>&1 &
PIDS+=("$!")

# 4. Start the ngrok service
ngrok http --url=guided-buzzard-rationally.ngrok-free.app 3000 >>"$LOG_DIR/ngrok.log" 2>&1 & # replace with locally configured ngrok url
log "starting ngrok service" 

# if either server dies, stop everything (the service manager can then restart it all)
wait -n
log "a server exited, see logs in $LOG_DIR"
cleanup 1
