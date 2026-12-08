# C02d enclosure dimensions — 45-case estimate
2026-12-08 | ChatGPT | Base 09f6149c226d8a9144108d9b7ebd1d6bf582abb3. Owner requested enclosure dimensions for every orientation case. This extends README.md numerical envelope study; no final shell or printable solid.

Method: H021 archive SHA256 4707573f6ae6cdc6856ab62aaac772eae070091523aff24315117cdec92e7296 verified locally. Actual D001/D002/D004 STL bounds transformed from print to assembly pose give fixed combined X[-26,64.0126], Y[-26.5,28.5]. C02c pump and side lugs within this envelope. Use proposed compact Ø9 support-column footprints for every orientation, same rail and carrier reservations, 23T gear and aligned PCB as previous screen. Union projected occupied extents, add 2 mm each side (1 wall +1 clearance). No rounded corner or cap lip check. Height fixed at145, outer Z-41..104, earlier hose/pump reserves and 3 mm caps, not a newly optimized height. Compact electronics assumptions from C01: portrait 20×36×78 centered X-40,Y-5, Z-36..42; power30×45×20 centered X-35,Y0, Z78..98. Shift each independently left as necessary for conservative 2 mm X separation from every overlapping-Z/Y envelope (not globally optimized). Earlier reserves hose R25 and pump R19.6 included. All dimensions nominal; actual populated board, wiring, flow sensor, hose routing, rounded shell/cap features not validated. Service panel removed for retreat. No blocked case becomes viable merely by increasing box dimensions.

At encoder100, mechanical outer W×D and estimated complete W×D×H, L:
| Servo | Mechanical | Complete | L | Status |
|---|---|---|---:|---|
|0|94.013×65.651|118.013×65.651×145|1.123|blocked|
|42|94.013×65.651|118.013×65.651×145|1.123|passes selected envelope screen|
|90|94.013×69.750|118.013×69.750×145|1.194|blocked|
|180|107.263×65.651|130.013×65.651×145|1.238|passes selected envelope screen|
|270|94.013×78.401|118.013×78.401×145|1.342|blocked|

All 45 complete enclosure estimates: widths by servo 0/42/90/180/270 =118.013/118.013/118.013/130.013/118.013; common height145. Depth matrix below (mm).
|Encoder|0|42|90|180|270|
|---:|---:|---:|---:|---:|---:|
|105|65.2163|65.2163|69.7500|65.2163|77.9663|
|102|65.4974|65.4974|69.7500|65.4974|78.2474|
|101|65.5774|65.5774|69.7500|65.5774|78.3274|
|100|65.6506|65.6506|69.7500|65.6506|78.4006|
|99|65.7168|65.7168|69.7500|65.7168|78.4668|
|98|65.7762|65.7762|69.7500|65.7762|78.5262|
|97|65.8286|65.8286|69.7500|65.8286|78.5786|
|95|65.9125|65.9125|69.7500|65.9125|78.6625|
|90|66.0000|66.0000|69.7500|66.0000|78.7500|

Servo0/90/270 blocked across sampled cases. Servo42/180 at encoder105/102/101/100 pass selected screen;99/98/97 marginal pad clearance (<1.3 mm);95/90 blocked. The compact column geometry is NOT the retained C02 tower: if preserving original 42deg support footprint rather than replacing with compact columns, encoder100 mechanical96.255×65.987 and electronics118.255×65.987×145, ~1.131 L. 180deg option ~10.2% larger than compact42; electronics-side leftward translation accounts for extra width. 105deg yields the smallest depth but 100deg shifts encoder right ~1.96 with only ~0.435mm added depth and improved neck/PCB clearance. Recommend provisional packaging target120×67×145 for 100/42, not approved final shell. Previous H021 outer93×62×149 is not reusable. CSV and calculation script generated locally and provided in chat; this record captures result matrix and assumptions. No actual CAD changes or physical tests; retain existing handoff next gate.
