# ESP32-S3 N16R8 44-pin board — owner's batch

2026-12-23 | Claude | base `2a94d22`. Mechanical and pin-order reference for the owner's batch of ESP32-S3 boards. Measured on one board; the rest of the batch is assumed to match until a board says otherwise. No electrical test was made for this record.

Identify the board by its hardware, not by a vendor name (earlier records use both hiBCTR and AYWHP): ESP32-S3 N16R8 module, two USB-C ports side by side, RST and BOOT buttons, RGB LED, 2 × 22 pins.

All dimensions in mm.

## Measured by the owner

| Dimension | Value | Evidence |
|---|---:|---|
| Two USB-C ports, outer side to outer side | 20.74 | caliper photo, 2026-12-23 |
| Gap between the two ports | 2.91 | caliper photo, 2026-12-23 |
| Width of one port | 8.8 to 8.9 | caliper photo, 2026-12-23; the last digit is not readable |
| Ports stick out past the end of the board | 0.4 | owner's statement, 2026-12-23 |
| Overall length, antenna tip to port face | 63.79 | caliper, [E002 supplement](../../../controller/electronics/Current_Specifications.md#e002-photo-evidence-supplement--2026-12-06) |
| Pin row spacing | 25.40 | owner's measurement, 2026-12-06 |
| Female socket used under the board, plastic height only | 8.34 | caliper photo, 2026-12-23; this is the socket, not the ESP32 |

## Calculated

| Dimension | Value | From |
|---|---:|---|
| Port centre to port centre | 11.83 | (20.74 + 2.91) / 2 |
| Each port centre from the midpoint between the ports | 5.91 | half of the above |
| Width of one port, cross-check | 8.92 | (20.74 − 2.91) / 2 |
| Port centre above the protoboard's top face, on these sockets | about 14.0 | 8.34 + 2.5 + 1.6 + 1.6, the last three estimated below |

Two cables fit side by side only if each plug body is narrower than about 11.8.

## Not measured

| Dimension | Value | Evidence |
|---|---:|---|
| Board width × length, without antenna and port overhang | 28 × 57 | listing |
| Pin pitch | 2.54 | nominal |
| Header spacer height under the board | 2.5 | photo estimate |
| Board thickness | 1.6 | photo estimate |
| Port centre above the board's top face | 1.6 | photo estimate |

Measure these before a close fit depends on them.

## Pin order

Component side up, antenna at the top, USB-C ports at the bottom. Position 1 is at the antenna end.

| Position | Left | Right |
|---:|---|---|
| 1 | 3V3 | GND |
| 2 | 3V3 | TX |
| 3 | RST | RX |
| 4 | 4 | 1 |
| 5 | 5 | 2 |
| 6 | 6 | 42 |
| 7 | 7 | 41 |
| 8 | 15 | 40 |
| 9 | 16 | 39 |
| 10 | 17 | 38 |
| 11 | 18 | 37 |
| 12 | 8 | 36 |
| 13 | 3 | 35 |
| 14 | 46 | 0 |
| 15 | 9 | 45 |
| 16 | 10 | 48 |
| 17 | 11 | 47 |
| 18 | 12 | 21 |
| 19 | 13 | 20 |
| 20 | 14 | 19 |
| 21 | 5V (printed 5Vin) | GND |
| 22 | GND | GND |

Checked 2026-12-23 against the printed labels in the owner's top-view photo. Labels 14 and 19 are partly hidden by the USB port solder; their positions agree with the earlier table and the listing.

The order is the same in every place the repository records it for the watering controller:

- [Current_Specifications.md, E002 supplement](../../../controller/electronics/Current_Specifications.md#e002-photo-evidence-supplement--2026-12-06), the original table (2026-12-06)
- [Watering_Breadboard_E003.scad](../../../controller/electronics/Watering_Breadboard_E003.scad) and [Watering_Breadboard_E004.py](../../../controller/electronics/Watering_Breadboard_E004.py)
- [PB-PPD-R01.py](../../../controller/electronics/PB-PPD-R01.py), which the PB-PPD-R02 generator also reads
- [PB-FHG-R01 placement.json](../../../controller/electronics/layouts/PB-FHG-R01/placement.json)
- [C-WTR-R01 netlist.json](../../../controller/electronics/circuits/C-WTR-R01/netlist.json), for the pins it uses

This is a check of the printed labels, not of electrical continuity.

## Known difference in existing CAD

Watering_Breadboard_E003.scad draws the ports 1 mm past the board end (an assumption made before this measurement). The measured value is 0.4. That file is a visual model and is left unchanged; use 0.4 in new work.
