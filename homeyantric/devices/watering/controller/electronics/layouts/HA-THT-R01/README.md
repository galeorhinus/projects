# HA-THT-R01 — HomeYantric watering controller · 5 V (legacy HAND R01)

Legacy technical key: L005 R01.

Codex · 2026-12-19 · base b6cc58440096b4118f4d1082c692aed6cc524654  
C001 R01 · B005 R01 · L005 R01 · digital review only

Open HA-THT-R01.kicad_pro in KiCad 10 with the standard footprint libraries installed. Keep the schematic, board, local Watering symbols and library tables together. The editable KiCad files are the design sources. These files have no assembly release. No Gerbers, pick-and-place package or order are included. The PDF review and bare-board renders accompany the downloadable review ZIP. Use the 1:1 hole pattern on page 3 for dry fitting. Check the printed 50 mm bar first.

## Board choices

All soldered parts are through-hole. Fit the full two 22-contact sockets and solder all their contacts. U1 plugs into J10 on the left and J11 on the right, antenna up. Each row has 2.54 mm pitch. The first pads are (10.70, 2.00) and (36.10, 2.00) mm from top left, positive Y down. The 48.2 × 61.5 mm board has two copper layers with ground pours on both sides. Proposed stack is 1.6 mm FR4. The board has a central top copper setback, 1.50 mm main 5 V and drain tracks, 1.40 mm local pump return links and a single signal via. These dimensions have no assigned load rating. Confirm actual antenna position and RF clearance.

H1 and H2 use 2.70 mm nonplated holes at (4.40, 56.80) and (43.50, 4.20) mm with 6 mm diameter copper keepouts. Use insulated hardware. The 3.50 mm nonplated hole under Q1 is separate. Leave it empty. Insulate the whole live tab from the PCB and carrier. Measure the actual gap under the plugged-in ESP32, including projections and solder tails. Verify USB plug access and lid clearance. No enclosure changes were made.

## Connections

Use numbered pads. Pin 1 is square. The board follows the C001 R01 netlist even where a general header-order note differs. Right-side JSTs have pin 1 at the bottom in this layout. Verify shroud and crimp orientation on your real parts.

| Ref | Purpose | Pin 1 location from front | Pins in ascending order |
|---|---|---|---|
| J1 | Scale HX711 | top | GND, 3V3, IO5 DT, IO6 SCK |
| J2 | Servo | top | GND, V5, IO4 |
| J3 | Regulated input | bottom | V5, GND |
| J4 | Pump | bottom | V5, DRAIN switched return |
| J6 | Encoder | bottom | GND, 3V3, IO1 SDA, IO47 SCL |
| J7 | Flow | top | GND, V5, FLOW5 to R3/R4 |
| J8 | Panel | top | GND, 3V3, IO1, IO47, IO15, IO16, IO17 |
| J9 | Buzzer | bottom | BUZC switched return, V5 |

## Population and checks

1. Verify BOM dimensions against the physical stock, including lead diameters, screw terminal locating pegs, J2 polarity and actual ESP32-S3 pin labels. Use the back silk and exposed connector joints for probes.
2. Stage 1 uses J1, J2, J3, J4, J6, J10, J11, C1, D1, Q1, R1, R2 and the removable U1. Fit low parts before sockets and plug in U1 last. D1 band to K, C1 positive to square pad. Q1 is IRLZ34N, G/D/S. An IRLZ44N substitution requires a separate pin, drive, load and thermal check. Neither is qualified here at 3.3 V.
3. Leave J7, J8, J9, R3, R4, R5 and Q2 empty for Stage 1. Check S8050 E/B/C against the actual maker, buzzer type and flyback requirement, flow levels and the shared I2C pull-ups before populating these functions.
4. With all power removed check continuity and rail isolation. Disconnect external power and loads for USB programming. No USB backfeed isolation, reverse protection or onboard fuse is provided. Use only regulated 5 V on J3 with suitable external current limiting and overcurrent protection. Never feed 12 V to this design.
5. Test incrementally with loads disconnected at first. Verify 5 V and 3V3, safe gate state at reset, sensor readings and physical interlocks. Measure servo peaks and pump startup and loaded current before approving traces, terminals, supply, wiring, flyback and switching losses. Test under supervision away from water. No fabrication, fit, firmware, RF, thermal, motor, servo or hydraulic test has been performed for HAND.

## Digital verification

KiCad 10.0.8 schematic ERC returned zero warnings and errors. Passive pin types check connectivity only. DRC with zone refill, all track errors and schematic parity returned zero violations, unconnected items and mismatches. No design-specific exclusions. Standard ignored checks are reported in erc.txt and drc.json. The source-to-schematic-to-PCB comparison passed for 64 terminals on 19 nets plus 27 individually isolated socket contacts. It checked 91 plated component holes and three nonplated holes, excluding the signal via.

To repeat, run `/usr/bin/python3 verify.py` with KiCad 10 pcbnew and kicad-cli available. This refreshes Hole_map.csv and reports. It reads the bundled c001.json or the repository circuit file. Compare any edits to the latest source before release. The through-hole design is independent of the existing B003 surface-mount review and B004 variable-voltage work.

Naming migration: the project/board filename is now the preferred implementation identifier. Existing PCB copper, silkscreen and historical DRC/ERC report contents remain unchanged; original names printed in the board and reports denote the same R01 review.
