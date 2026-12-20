# PB-FHG-R01 — five-hole grouped-pad protoboard implementation

Legacy technical key: L002 R01; C001 R01 on B002 R01. See [naming policy](../../Design_Versioning.md).

Status: **provisional, topology-checked only, not a build drawing**. References [C001 R01](../../circuits/C-WTR-R01/README.md) and [B002 R01](../../boards/B-FHG-R01/README.md). Base `d4569861d81399d599b6e15f94c05b00c3a4e55c`. Same electrical components, netlist and connector pin assignments; no firmware changes.

## Proposed cut

Core stock columns 3–21, rows 2–28, counted from top-left core five-hole bank (not isolated edge pads). Cut halfway between hole centers: 19 × 27 holes, 48.26 × 68.58 mm at assumed 2.54 pitch, inside 50 × 70 envelope. Stock-coordinate offsets in JSON are illustrative only. Three intact-in-width buses, local columns 4/10/16 = 3V3/GND/V5. The two outer banks are partial (3 holes each); cut severs their copper and bus ends. Remove copper back from both cut faces, inspect and meter-test before use. Do not cut yet; actual pitch, edge distances, enclosure retention and acceptable dimensional undersize need owner confirmation.

## Placement and routing study

[Front](front.svg) · [Mirrored underside](back.svg) · [Wire schedule](wires.csv) · [Machine-readable placement](placement.json) · [Validation](validation.json). All coordinates in local component-side column,row convention, 1-based. On underside use mirrored drawing, not reversed row numbering. Header columns 5/15, rows 3–24; remove socket contacts L12, L16, L19, L20, R5, R9, R12, R13, R14, R19 completely (not just unsoldered) to permit unrelated nets on those five-hole pads. Keep other unused pins isolated, R11 support only. Verify availability of removable female socket contacts; if not feasible, redesign or use verified copper isolation on both faces. Q1 upright candidate, not folded; actual height clearance unverified. Resistors and diode underneath ESP32 on separate pad groups. Connector body outlines not modeled (drawings indicate pin spans only); Q2 pinout and C1 lead pitch/diameter require measurements. JST-XH nominal 2.5 mm vs 2.54 board pitch, verify fit. No antenna/USB/body, enclosure mount or underside wire-height qualification.

| Part | Pin : label @ col,row |
| --- | --- |
| J1 | 1:GND @ 2,2; 2:VCC @ 2,3; 3:DT @ 2,4; 4:SCK @ 2,5 |
| J2 | 1:GND @ 2,7; 2:+5V @ 2,8; 3:SIG @ 2,9 |
| J7 | 1:GND @ 2,11; 2:+5V @ 2,12; 3:SIG @ 2,13 |
| J8 | 1:GND @ 2,16; 2:3V3 @ 2,17; 3:SDA @ 2,18; 4:SCL @ 2,19; 5:BTN1 @ 2,20; 6:BTN2 @ 2,21; 7:BTN3 @ 2,22 |
| J6 | 1:GND @ 18,2; 2:VCC @ 18,3; 3:SDA @ 18,4; 4:SCL @ 18,5 |
| J3 | 1:+5V @ 18,7; 2:GND @ 18,8 |
| C1 | 1:+ @ 17,10; 2:− @ 17,12 |
| Q1 | 1:G @ 18,14; 2:D @ 18,15; 3:S @ 18,16 |
| J4 | 1:+ @ 18,19; 2:− @ 18,20 |
| J9 | 1:BZ− @ 18,25; 2:BZ+ @ 18,26 |
| R1 | 1:IO7 @ 7,9; 2:GATE @ 7,14 |
| R2 | 1:GATE @ 8,14; 2:GND @ 8,18 |
| R3 | 1:FLOW5 @ 7,21; 2:IO9 @ 7,17 |
| R4 | 1:IO9 @ 9,17; 2:GND @ 9,22 |
| R5 | 1:IO18 @ 12,7; 2:BUZB @ 12,11 |
| Q2 | 1:E @ 13,14; 2:B @ 13,15; 3:C @ 13,16 |
| D1 | 1:K @ 13,25; 2:A @ 13,21 |

Nine heavy links shown as direct lead-to-lead wire connections (pump, servo, diode and supply capacitor), not as reliance on narrow stock copper. Use suitably rated short insulated conductors and mechanically secure rated multi-wire junctions; actual J3/J4 solder termination capacity and current remain unverified. Signal jumpers have unique free hole ends. Path shapes in the underside view are illustrative, not fixed wire routes. Recheck electrical and mechanical safety before committing to soldering; retain C001 power/backfeed and MOSFET qualification gates.

## Digital check

Generator uses separate B002 board model, C001 netlist and L002 placement. Ran generator logic in JavaScript: 18 components, 64 logical terminals, 19 logical nets, 36 ordinary jumpers, 9 heavy direct links; no modeled short or split nets, no duplicate occupied holes, header separation 25.4 mm. NC socket pads included as isolation constraints. Regenerate via `node generate.js` (Node wrapper not independently run in this environment). No physical tests, full footprint collision check, enclosure fit, actual current, thermal or wire routing validation. Next obtain actual board continuity and measurements, review cut and component envelopes with owner, then make assembly drawings. Do not energize this proposal.
