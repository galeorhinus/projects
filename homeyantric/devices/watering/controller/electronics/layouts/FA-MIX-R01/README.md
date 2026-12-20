# FA-MIX-R01 — HomeYantric compact controller PCB (legacy L003 R01) (REVIEW ONLY)

Legacy technical key: L003 R01.

Circuit C001 R02 (SMD candidate packages; same external wiring and net topology as C001 R01) • Board B003 R01 • 45.0 × 58.5 mm (2,632.5 mm², 24.8% smaller than 50 × 70 mm).

Open FA-MIX-R01.kicad_pcb in KiCad 10 or later; editable PCB layout, actual standard-library footprints, two-layer routing and filled GND zones. PCB_Preview.svg/png illustrates component placement and the actual top/bottom trace geometry (not a 3D model or plane rendering). The full two 22-pin socket rails are spaced 25.40 mm; all 44 socket pins are installed, 17 electrically used and the other 27 separately isolated. ESP32 remains removable; proposed SMD components beneath the ESP32. No new native KiCad schematic; the baseline logical schematic is E007 and netlist_R02.json documents exact package pad mapping. See VALIDATION.md and drc.json.

## Connectors (pin 1 to last, actual numbers independent of physical orientation)

| Ref | Purpose | Pin sequence |
|---|---|---|
| J1 | HX711 JST-XH 4 | GND / 3V3 / IO5 DT / IO6 SCK |
| J7 | Flow JST-XH 3 | GND / V5 / FLOW5 (divider input) |
| J8 | Panel JST-XH 7 | GND / 3V3 / IO1 SDA / IO47 SCL / IO15 / IO16 / IO17 |
| J6 | Encoder JST-XH 4 | GND / 3V3 / IO1 SDA / IO47 SCL |
| J9 | Buzzer JST-XH 2 | BUZC switched negative / V5 |
| J2 | Servo 2.54 mm | GND / V5 / IO4 |
| J3 | Input terminal | V5 / GND |
| J4 | Pump terminal | V5 / DRAIN switched negative |

Top view, antenna/top end upwards. Left JST pin 1 top, right JST pin 1 bottom in this candidate placement (not the old all-pin-1-at-top convention); out-facing latch convention intended but verify exact physical housing key/plug and independent pin numbering. Do not reverse wires by color/position only. J9 pin 1 is not GND. J2 pin 1 top; J3 and J4 pin 1 bottom. Terminals oriented to open toward outer edge; verify exact terminal body and mating access. Two diagonal M2.5 clearance holes, 2.7 mm NPTH, nominal 6 mm copper/washer keepouts; board-local centres (3.7,54.3) and (41.3,5.0) mm, top-left origin. Use insulated hardware; check antenna. No enclosure changes.

## Assembly options (same PCB, no release)
- Bare board: no installed parts.
- Partial PCBA: factory solders J1/J2/J3/J4/J6/J7/J8/J9/J10/J11 through-hole connectors/headers, owner finishes SMT.
- Complete PCBA: factory solders those ten connector/socket components plus nine SMT devices (Q1, Q2, D1, C1, R1–R5). Owner plugs in ESP32 and external modules. Exact sourcing, assembly costing, PCB fabrication parameters and factory DFM review are pending.

## Before fabrication
1. Confirm actual ESP32 board envelope, overhang/antenna clearance, socket height, access to USB and JST/terminal insertion; verify proposed H1/H2 attach to enclosure. Current board is compact but minimum footprint has not been proven. No explicit antenna keepout has been released; verify required copper-free region/overhang from exact carrier and Espressif layout guidance, revise if necessary.
2. Confirm actual pump current (startup, loaded head and running) and servo peak/holding current; qualify 5 V operation of nominal 12 V pump and supply/wiring/terminal fuse and thermal requirements. Validate drain/source traces, neck-downs, via/plane return, transient/EMI & copper weight; proposed 2-layer FR4 1.6 mm, copper weight not qualified. No 12 V input to this inherited 5 V topology.
3. Confirm candidate AO4404B 30 V logic-level MOSFET (Rds(on) specified at 2.5 V gate); SS34B-HF 3 A 40 V diode must meet actual pump current and transient needs; S8050 J3Y verified B/E/C for selected vendor variant, not generic pin order; low-profile capacitor KEMET 470 µF 10 V 7343-43 polymer candidate 4.3 mm height, verify inrush/ripple/derating and clearance. Confirm factory stock and alternates, source and correct footprints. No magnetic buzzer flyback diode in inherited design; confirm actual piezo/magnetic type before use.
4. No USB backfeed isolation in C001 inherited architecture; verify safe powering, do not connect USB and external 5 V simultaneously without validation. Review circuit and complete native schematic/ERC and parity, board DFM, silk labels, thermal relief, ground return, actual board dimensions. Perform physical fit and controlled prototype tests before release.
5. No Gerbers/drill production files or approved BOM/CPL provided. Do not submit this review archive to a manufacturer as a production package.

Candidate component data:
- https://www.aosmd.com/res/datasheets/AO4404B.pdf
- KEMET T530X477M010ATE020; use exact manufacturer's datasheet and catalog dimensions.
- Comchip SS34B-HF; Phoenix 1725656; exact S8050 J3Y vendor B/E/C pin map. Supplier availability not checked.

Reproduction: KiCad 10 + system Python pcbnew, numpy/scipy; run generate.py with output directory and ROUTE_SEED=25; generator uses bundled baseline c001.json or repository circuits/C-WTR-R01/netlist.json. Run preview.py with output directory. See placement.json (not a manufacturing artifact).

Naming migration: the project/board filename is now the preferred implementation identifier. Existing PCB copper, silkscreen and historical DRC/ERC report contents remain unchanged; original names printed in the board and reports denote the same R01 review.
