# C-WTR-R01 — integrated watering controller circuit

Legacy technical key: C001 R01. See [naming policy](../../Design_Versioning.md).

Status: existing E007/E006 v7 proposal, not built/qualified as a combined controller. Registered 2026-12-16; no circuit change. Source snapshot: `850812ab189af7ca03a2932df5ff1e12ca014a91`.

- [Original E007 schematic source](../../Watering_Schematic_E007.py) and [PDF](../../Watering_Schematic_E007.pdf); [PDF generator](../../Watering_Schematic_E007_pdf.py).
- [Logical netlist](netlist.json): extracted from E006 PARTS and E007 U1 terminal definitions; normalizes +5V to V5 and FLOW to FLOW5. Contains no hole positions. Original electrical source retained; reconcile any discrepancy explicitly before revising. Values from E007. No new schematic render.
- [Existing specifications](../../Current_Specifications.md) contain component and GPIO details, including E006 v7 connector decisions. Board-specific column notes in E007 are inherited from L001, not circuit requirements.

Inherited qualification blockers: 3.3 V IRLZ34N drive at actual motor current; 5 V source current and wiring; simultaneous USB/external power isolation unverified (prior owner experience is not a backfeed qualification); flow signal type/level; actual S8050 terminal order; buzzer type and conditional flyback; combined firmware and actuator interlock. No approval of these as production hardware by assigning an ID. J9 negative is the switched collector, not GND; preserve E006 pin order. Do not silently treat all connectors as ground-first (J3, J4 and J9 have specific pin orders).
