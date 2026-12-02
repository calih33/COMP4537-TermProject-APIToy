# Hardware turret service

The hardware service runs on the Raspberry Pi and controls the toy blaster's
pan axis and trigger servo. It is a small Flask service that wraps the
`Turret` device facade. The Node.js backend can proxy its controls through the
authenticated `/api/v1/devices/turret/...` routes; see
[`backend/README.md`](../backend/README.md) for those endpoints.

## Contents

- [Project layout](#project-layout)
- [Parts and tools](#parts-and-tools)
- [Hardware assembly](#hardware-assembly)
- [Wiring](#wiring)
- [Install on the Raspberry Pi](#install-on-the-raspberry-pi)
- [Start on boot](#start-on-boot)
- [First run and calibration](#first-run-and-calibration)
- [Run in simulation mode](#run-in-simulation-mode)
- [Configuration](#configuration)
- [Hardware API](#hardware-api)
- [Troubleshooting](#troubleshooting)
- [Safety and network access](#safety-and-network-access)

## Project layout

| Path | Purpose |
| --- | --- |
| `turret/app.py` | Creates the device, configuration, event log, and API server; starts and shuts down the service |
| `turret/device.py` | Turret facade for pan, arming, firing, servo, status, and shutdown operations |
| `turret/api.py` | Flask JSON API that maps HTTP requests to `Turret` methods |
| `turret/pan.py` | Pan axis: `ServoPan` (default) and `StepperPan` (optional), plus the factory that picks one |
| `turret/trigger.py` | Servo trigger control, firing cooldown, and trigger parking |
| `turret/safety.py` | Arm state, idle timeout, and fire abort handling |
| `turret/drivers.py` | Real Raspberry Pi GPIO drivers and simulated drivers |
| `turret/config.py` | All tunable settings (pins, angles, limits, timings) |
| `turret/debug_page.py` | The browser debug page served at `/debug` |
| `requirements.txt` | Flask and Raspberry Pi GPIO dependencies |
| `start_turret.sh` | Starts `pigpiod`, the Python venv, the hardware service, then the Node backend |
| `turret.service` | systemd unit that runs `start_turret.sh` on boot |

## Parts and tools

Parts:

- Raspberry Pi 4 with its own power supply
- 2 hobby servos: one for the pan axis, one for the trigger. The pan servo
  should be metal gear if possible. A plastic-gear servo works only if the
  turntable rolls freely (see assembly step 4).
- Servo horns (they come in the servo bag) and the small center screws
- Foam board for the base and the turntable
- 4 marbles and 4 bottle caps or small jar lids, for the turntable supports
- Zip ties, a small piece of foam for padding, and string for the trigger
- A phone charger rated 5V and at least 2A, to make the servo power supply
- A breadboard with a Pi GPIO attachment, and jumper wires
- The blaster (electric, about 1 kg, 22 x 16 cm). It is not modified in any way.

Tools: hot glue gun, wire strippers, soldering iron, scissors or a utility
knife, a multimeter (recommended), and heat shrink tubing or electrical tape.

## Hardware assembly

You only need to do the hardware setup once. Test everything in
[simulation mode](#run-in-simulation-mode) first, and keep the blaster off the
turntable until the pan and trigger servos are working.

1. **Cut the foam board.**
   - Base: about 30 x 30 cm. Glue two layers together for stiffness.
   - Turntable: a little bigger than the blaster, about 35 x 15 cm.
   - Wall Mount: Slightly bigger than the turntable, about  35 x 20 cm
2. **Attach the wall mount to the turntable.** Use hot glue to attach the base
   and wall mount together, long sides touching. Optionally, use a smaller
   piece of foam board on both the base and wall mount to add support.
3. **Mount the pan servo.** Mark the center of the base and hot glue the pan
   servo upright there, shaft pointing up, with its wire pointing toward the
   back. Leave some slack in the wire.
4. **Make the turntable supports.** Glue 4 bottle caps, open side up, to the
   base at equal distances around the servo, near where the edges of the
   turntable will sit. Drop one marble in each cap. The plate rests on the
   marbles, and they carry its weight. Make sure the marbles are all the same
   height, and add layers of foam under any low cap.
5. **Test the roll.** Rest the turntable on the marbles with the blaster on it
   and give it a gentle nudge. It should turn with almost no effort. If it
   sticks, check that all 4 marbles touch the plate. Do not attach the plate to
   the servo until it rolls freely. If you use a plastic-gear servo, forcing
   the plate by hand can strip the gears.
6. **Attach the turntable to the servo.**
   - Do the [first run](#first-run-and-calibration) power-up steps first so the
     pan servo moves to its center position.
   - Press a servo horn onto the shaft pointing straight ahead, then lift it off.
   - Hot glue the horn to the center of the underside of the turntable.
   - Press it back onto the shaft and tighten the center screw.
   - Leave a gap of 1 to 2 mm between the horn and the top of the servo body so
     the plate's weight rests on the marbles, not on the servo.
7. **Mount the blaster.** Cut slits about 5 mm wide in the wall mount on either
   side of where the blaster will sit. 4-5 zip ties should be sufficient. Put
   the blaster into position, then attach the zip ties on the opposite sides of each
   other to keep the blaster in position, then attach the rest. 
8. **Mount the trigger servo.** Zip tie or hot glue the trigger servo to the
   turntable close to the trigger, shaft pointing up, so the horn swings in the
   same direction the trigger pulls. Tie a string from the horn to a small loop
   around the trigger. The string should be slack when the servo is at its
   rest position, and the trigger's own spring resets it.
9. **Place the electronics.** Put the Pi and the breadboard on the base, not the
   turntable. Leave loops of slack in the trigger servo's wires where they cross
   to the turntable. The pan limit of 90 degrees each way keeps them from
   twisting.
10. **Build the power supply.** See [Servo power supply](#servo-power-supply).
11. **Wire everything.** See [Wiring](#wiring).

It should look like this in the end:

![Final product top](./images/top_view.jpg)

![Final product side](./images/side_view.jpg)

### Servo power supply

The servos must not be powered from the Pi's own 5V pin. They need their own
5V supply, rated at least 2A, with its ground connected to the Pi's ground.

1. Cut the output cable of a 5V phone charger. If it is a USB cable, the red
   wire is +5V and the black wire is ground. Cut the white and green wires
   short and insulate them.
2. Strip the red and black wires and solder each to a jumper wire or pin  header that plugs into the breadboard.
3. Cover every joint with heat shrink or electrical tape.
4. Before connecting anything, use a multimeter to check that the output is
   about 5V and that red is positive. Plug the charger into the wall only after
   the wiring is insulated.

## Wiring

The Pi connects to the breadboard through the GPIO attachment. Check the
orientation of the attachment against the labels on the breakout before
powering the Pi, since a backwards connection can damage it.

| From | To |
| --- | --- |
| Supply +5V (red) | Breadboard + rail |
| Supply ground (black) | Breadboard ground rail |
| Breadboard ground rail | A Pi GND pin (for example physical pin 34) |
| Breadboard + rail | Pan servo power (red) and trigger servo power (red) |
| Breadboard ground rail | Pan servo ground (brown or black) and trigger servo ground |
| Pi GPIO 13 (physical pin 33) | Pan servo signal (orange or yellow) |
| Pi GPIO 12 (physical pin 32) | Trigger servo signal (orange or yellow) |

```mermaid
flowchart LR
  PSU["5V supply (phone charger)"] -->|"+5V"| PWR["Breadboard + rail"]
  PSU -->|"ground"| GND["Breadboard ground rail"]
  PWR --> PAN["Pan servo"]
  PWR --> TRIG["Trigger servo"]
  GND --> PAN
  GND --> TRIG
  GND --> PIGND["Pi GND (pin 34)"]
  PI["Raspberry Pi 4"] -->|"GPIO 13 (pin 33)"| PAN
  PI -->|"GPIO 12 (pin 32)"| TRIG
```

Notes:

- The Pi runs from its own power supply. Do not connect the servo supply's +5V
  to any Pi pin.
- The ground connection between the supply and the Pi is required. Without it,
  the servos get no usable signal.
- The Adafruit motor HAT and I2C are no longer used. I2C can stay turned off.
- To use a 28BYJ-48 stepper for the pan axis instead of a servo, wire it
  through a ULN2003 driver board: IN1 to IN4 to GPIO 17, 18, 27, and 22, and
  the board's power from the 5V supply with a common ground. Then set
  `TURRET_PAN=stepper`. A stepper cannot connect directly to the GPIO pins.

## Install on the Raspberry Pi

These steps assume Raspberry Pi OS on a Raspberry Pi 4, with the repository
cloned to the Pi.

1. Install the system packages:

   ```bash
   sudo apt update
   sudo apt install -y pigpio python3-venv python3-pip curl
   ```

   Node.js and npm must also be installed for the backend. See
   [`backend/README.md`](../backend/README.md).

2. Start the `pigpio` daemon. The servos need it. To start it by hand:

   ```bash
   sudo pigpiod
   ```

   The startup script (below) does this for you.

3. From the repository's `hardware` directory, create the virtual environment
   and install the requirements:

   ```bash
   cd hardware
   python3 -m venv --system-site-packages .venv
   source .venv/bin/activate
   python -m pip install --upgrade -r requirements.txt
   ```

4. Run the service by hand to test it:

   ```bash
   python -m turret
   ```

   By default this runs the real hardware drivers and listens only on
   `127.0.0.1:5000`. Check it with `curl http://127.0.0.1:5000/status`. Stop it
   with Ctrl+C. The shutdown handler stops pan movement, parks the servo, and
   releases the pan driver.

## Start on boot

`start_turret.sh` starts everything in order:

1. Starts `pigpiod`, unless it is already running.
2. Creates the Python venv if it does not exist, activates it, and runs
   `pip install --upgrade -r requirements.txt`. If the Pi is offline, it logs a
   warning and keeps the packages that are already installed.
3. Starts the hardware service and waits until `/status` responds.
4. Runs `npm i` in the backend folder, then starts the Node backend.

If either server stops, the script stops both and exits so the service manager
can restart them. Logs go to `~/turret-logs` (`hardware.log`, `node.log`,
`npm.log`, `pip.log`).

To set it up:

1. Put `start_turret.sh` and `turret.service` in the `hardware` directory and
   make the script runnable:

   ```bash
   chmod +x start_turret.sh
   ```

2. Edit the variables at the top of `start_turret.sh`, or set them as
   environment variables:

   | Variable | Default | Description |
   | --- | --- | --- |
   | `TURRET_DIR` | `~/turret-project` | Folder containing `turret/` and `requirements.txt` (the `hardware` directory) |
   | `NODE_DIR` | `~/turret-server` | The Node backend folder (the `backend` directory) |
   | `NODE_ENTRY` | `server.js` | The file the backend runs with `node` |
   | `PYTHON` | `python3` | System Python, only used to create the venv |
   | `VENV_DIR` | `$TURRET_DIR/.venv` | Where the venv is created |
   | `LOG_DIR` | `~/turret-logs` | Log folder |
   | `TURRET_PAN` | `servo` | `servo` or `stepper` |
   | `TURRET_PORT` | `5000` | Hardware service port |
   | `SKIP_PIGPIO` | `0` | Set to `1` to skip starting `pigpiod` (for testing in simulation mode) |

3. Edit `turret.service`: change `pi` in `User=` to your username, and set
   `ExecStart=` to the full path of `start_turret.sh`.

4. Install and start the service:

   ```bash
   sudo cp turret.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now turret
   ```

5. Watch it start with `journalctl -u turret -f`, or check the logs in
   `~/turret-logs`. After changing the script or the code, restart it with
   `sudo systemctl restart turret`.

Notes:

- The first start takes longer because it builds the venv and downloads
  packages.
- `sudo pigpiod` needs passwordless sudo, which the default Pi user has.
- If Node was installed with nvm, the service will not find it. Add the nvm
  Node folder to the `Environment=PATH=` line in `turret.service`.

## First run and calibration

Do this with the blaster unloaded and its battery removed, and with the string
not yet attached to the trigger.

1. Start the service. The pan servo moves to its center position.
2. Open the debug page at `http://127.0.0.1:5000/debug` on the Pi. From another
   computer, use an SSH tunnel: `ssh -L 5000:localhost:5000 pi@<pi-address>`,
   then open `http://localhost:5000/debug`.
3. Test the pan axis with the slider and the nudge buttons. If left and right
   are backwards, set `invert_pan` in `turret/config.py`. Use "Set zero here"
   to mark the forward direction.
4. Press Arm, then use the servo angle slider to find the angle where the
   trigger servo pulls the string just far enough to move the trigger. Set
   `servo_pull` in `turret/config.py` to that angle, and `servo_rest` to an
   angle where the string is slack.
5. Disarm, attach the blaster battery and load, and test a short fire from the
   debug page while pointed at a safe target.

## Run in simulation mode

Simulation uses software-only stepper and servo drivers. It requires Flask but
does not access GPIO. From the repository's `hardware` directory:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install flask
$env:TURRET_SIM = "1"
python -m turret
```

On macOS/Linux, activate the environment with
`source .venv/bin/activate` and set simulation mode with
`export TURRET_SIM=1`.

The service listens at `http://127.0.0.1:5000` by default. Check it with:

```bash
curl http://127.0.0.1:5000/status
```

Stop it with Ctrl+C.

## Configuration

These are the environment variables read by `turret.config.Config.from_env`:

| Variable | Default | Description |
| --- | --- | --- |
| `TURRET_HOST` | `127.0.0.1` | Address on which Flask listens |
| `TURRET_PORT` | `5000` | Flask listening port |
| `TURRET_SIM` | `0` (real drivers) | Set to `1` to use simulated drivers |
| `TURRET_PAN` | `servo` | Pan axis type: `servo` or `stepper` |

Other device tuning values are defined in `turret/config.py`:

| Setting | Default | Description |
| --- | --- | --- |
| `pan_servo_pin` | `13` | GPIO pin for the pan servo |
| `pan_servo_speed` | `60` | Pan servo speed in degrees per second. Lower it for a heavy plate |
| `pan_limit_deg` | `90` | Pan range in degrees each way from center |
| `invert_pan` | `False` | Flip left and right |
| `servo_pin` | `12` | GPIO pin for the trigger servo |
| `servo_rest`, `servo_pull` | `20`, `100` | Trigger servo angles with the string slack and pulling |
| `fire_ms_default`, `fire_ms_max` | `400`, `3000` | Default and maximum trigger hold time in milliseconds |
| `fire_cooldown` | `0.5` | Seconds between fires |
| `arm_timeout` | `120` | Seconds of inactivity before it disarms itself |
| `stepper_pins` | `(17, 18, 27, 22)` | ULN2003 IN1 to IN4 pins, stepper mode only |

## Hardware API

Successful action requests return the current turret status as JSON. Errors
return `{ "ok": false, "error": "message" }` with the corresponding HTTP status.
Requests that need values accept a JSON body.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/status` | Current pan, servo, arm, and firing state |
| GET | `/log` | Recent event log |
| GET | `/debug` | Browser-based local control and status page |
| POST | `/pan/to` | Move to absolute `{ "deg": number }`; position is limited to ±90° by default |
| POST | `/pan/by` | Move by relative `{ "deg": number }` |
| POST | `/pan/center` | Move to center |
| POST | `/pan/stop` | Stop pan movement |
| POST | `/pan/zero` | Set current position as zero |
| POST | `/pan/release` | Stop and release the pan motor |
| POST | `/arm` | Arm the trigger system |
| POST | `/disarm` | Disarm and abort firing |
| POST | `/estop` | Stop, disarm, and park the servo |
| POST | `/fire` | Fire using optional `{ "ms": number }`; defaults to 400 ms and is capped at 3000 ms |
| POST | `/servo/angle` | Set `{ "angle": number }` from 0–180; requires arming |
| POST | `/servo/rest` | Return the servo to its resting position |

Firing requires the device to be armed. The service automatically disarms after
120 seconds without activity, enforces a 0.5-second firing cooldown, and caps a
fire command at 3000 ms by default. See `turret/config.py` for the current
defaults.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| "Could not start the servo" error | `pigpiod` is not running. Run `sudo systemctl enable --now pigpiod` or `sudo pigpiod` |
| Servos twitch or do nothing | The supply ground is not connected to a Pi GND pin, or the servos are not powered from the 5V supply |
| Pi reboots when a servo moves | The servos are drawing from the Pi's 5V pin, or the charger is rated below 2A |
| Servo clicks or slips under load | Stop at once. The plate is sticking or the servo's plastic gears are skipping. Fix the friction (check the marbles), lower `pan_servo_speed`, and do not force the plate by hand |
| Left and right are backwards | Set `invert_pan` in `turret/config.py` |
| Trigger servo does not pull far enough | Raise `servo_pull`, or use a shorter horn arm and retie the string |
| Plate wobbles or tilts | The 4 marbles are different heights, or the blaster is off center |
| Service never becomes ready on boot | Check `~/turret-logs/hardware.log` and `~/turret-logs/pip.log` |
| `pip install` fails on first boot | The Pi was offline. Connect it and restart the service: `sudo systemctl restart turret` |

## Safety and network access

This service directly controls physical hardware. Test with `TURRET_SIM=1`
first, keep the mechanism pointed in a controlled direction, and never aim or
fire at people or animals. Wear eye protection, and unload the blaster and
remove its battery while calibrating. Insulate all soldered power connections,
and unplug the supply before changing the wiring.

The Flask service does not authenticate requests, and `/debug` also exposes
device controls. Keep the default loopback bind when possible. If remote access
is required, expose only the Node backend, through a private network such as
Tailscale, and keep the hardware service on localhost. Use firewall rules that
allow only the backend host, and do not expose this service directly to the
public internet.
