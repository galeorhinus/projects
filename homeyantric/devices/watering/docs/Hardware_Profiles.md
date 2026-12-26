# Hardware profiles

Claude, 2026-12-26. Owner decisions, 2026-12-26: one firmware for every controller version, with the hardware saved on each controller; up to five outlets, configurable; both encoder gears have the same number of teeth, so the older 28:20 pair needs no support.

Each controller saves one profile in **Settings > Hardware** (`/rpc/Watering.Hardware`). The household PIN protects it. "Erase everything" keeps it.

| Setting | Choices |
| --- | --- |
| Circuit board | A board from the table below. It sets the pins. |
| Valve | Encoder on gears (counts backwards, -1), encoder on the valve shaft (+1), or no valve |
| Outlets | 1 to 5; 1 without a valve |
| Parts fitted | Scale, flow sensor, buzzer, display, buttons, soil sensors. Only those whose pins are settled on that board are offered. |

The ESP32 board is not a setting. The controller reads its chip, flash size and in-package PSRAM and shows them. A different chip or flash size needs its own build, because the partition table is fixed at build time.

**Without a valid profile the pump and valve stay off.** That covers a new controller, an unknown board and a profile saved by newer firmware. Stop always works. Outlet angles, encoder offset, servo travel, pump flow and scale zero are calibration, not hardware, and are not in the profile. Changing the board or valve must make old calibration invalid once calibration is stored on the controller.

## Pins

| | `PB-PPD-R02`, 70 x 50 mm | `PB-FHG-R02`, five-hole |
| --- | --- | --- |
| Servo / pump gate | 4 / 7 | 4 / 7 |
| Encoder SDA / SCL | 1 / 47 | 1 / 2 |
| Scale data / clock | 5 / 6 | 47 / 21 |
| Buzzer | Not settled | 5 |
| Flow sensor | Not settled | 11 |
| Buttons NEXT / WATER / STOP | Not settled | 40 / 39 / 38 |
| Display | Not settled | Shares the encoder's two pins |
| Soil sensors | None | 8, 9, 10 |

- **PB-PPD-R02:** pins from [C-WTR-R01](../controller/electronics/circuits/C-WTR-R01/netlist.json) and the [as-built record](../controller/electronics/layouts/PB-PPD-R02/README.md). Its Stage 2 parts are not fitted. The circuit gives the buzzer 18, flow 9 and buttons 15/16/17; a later drawing outside this repository moves flow to 11 and the buzzer to 12. Choose one before adding them here. PB-PPD-R01 uses the same pins for the parts offered.
- **PB-FHG-R02:** from Claude's layout proposal, version 6 (2026-12-23), which is not in this repository or the design registry yet. Not known to be built. Check the pins against the board before its first use. It differs from PB-FHG-R01.

The table in code is `kBoards` in [HardwareProfile.cpp](../../../components/watering/HardwareProfile.cpp). A new board gets a new row and a new id. Never change the pins of a board that has been built.

## Status

Nothing drives a pin yet: the production pump is still simulated and there is no valve driver. When the VC2 valve and pump control moves in, it must take its pins from `watering::hardware()` and do nothing when that returns false.

Checks: `test/hardware_profile/run.sh`. No board was flashed for this change.
