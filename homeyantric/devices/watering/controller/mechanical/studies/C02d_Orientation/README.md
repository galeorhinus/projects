# C02d shell-axis orientation study — results

2026-12-08 | ChatGPT | Base cdf4171607f4bdd918d5a01af38a9f0a365b5f97. Approved study brief BRIEF.md was committed before investigation. Source C02c ffc015739adcc65d869ea839656d2f6d19d3b27c and C02d plan study. **Envelope study, not printable CAD or a qualified assembly.** H021 and all trial solids unchanged.

## Method
Sampled 9 encoder azimuths (105,102,101,100,99,98,97,95,90 degrees) by 5 servo azimuths (0,42,90,180,270): 45 configurations. Fixed servo axis origin, encoder centres on radius23; rails run global +Y and PCB square aligned globally. Gear envelope radius12.5, gear plane Z36..39.5, board half width11.5 Z43.2..44.7, Ø19 neck through PCB band, original pump centre(44,0) R16.6 Z-6.1..88. Original three mounting axes (-11.5,-22),(23.5,-8),(5,24) retained. Third pad R5 Z29..31.5, proposed axle/head sweep R2.6 from engaged centre to +4Y (existing Ø5.2 countersink); conservative overlapping Z bands. Servo body/ears from C02c Z56.75..97.15 and 66.25..69. Original support envelope compared with four candidate Ø9 vertical columns centred on servo-local x=-14.75,+34.75 and y=±5, subtract R13 servo-centred relief to preserve 0.5 radial clearance beyond gear envelope and 1mm beyond flange. Columns assumed Z29..66.25 for conservative hardware interference. Near-pilot nominal residual radial ligament ~1.22mm; no strength approval. Carrier reservation rectangle X centre±18.8, Y centre−7.5..+11, not actual new solid. Rail pair at X centre±15.5 with capsule radius4.5 spanning Y centre−5..+7; clamp bores initially Y centre−3. Axle and gear sweep evaluated as vertical capsules, board and carrier sweep as translated rectangles. Shapely 2.1.2 polygon approximations with 128 segments per quadrant; negative outputs mean overlap area mm², **not negative distances**. Actual printed parts not changed/rendered. Numerical study and plots completed locally. Reproduction script reports core calculations; no claim of full CAD collisions or gear mesh.

## Encoder results (mm unless overlap)
| Azimuth | X | Y | Pad to axle sweep | Ø19 neck to PCB | Gear outer Y |
|---|---:|---:|---:|---:|---:|
|105|-5.953|22.216|3.353|1.216|34.716|
|102|-4.782|22.497|2.182|1.497|34.997|
|101|-4.389|22.577|1.789|1.577|35.077|
|100|-3.994|22.651|1.394|1.651|35.151|
|99|-3.598|22.717|0.998|1.717|35.217|
|98|-3.201|22.776|0.601|1.776|35.276|
|97|-2.803|22.829|0.203|1.829|35.329|
|95|-2.005|22.912|overlap 1.819 mm²|1.912|35.412|
|90|0|23|overlap 14.340 mm²|2.000|35.500|

Candidate 100deg preferred; rightward1.959, outward Y0.434 relative to105. Allows 0.3 pad relief allowance leaving ~1.094 clearance to axle-head sweep; 99 leaves <1 even before allowance. Mount3 driver access before inserting cartridge, not through installed gear. Retain original selector screw axis and pad; reshape carrier underside pocket along actual +Y slide, verify seat and structural wall. Right rail may need relief around fixed pad driver cylinder; clamp nut envelope/washer seats and nearby pad need detailed checks. At100, rail outer Y34.151, carrier reserve Y33.651, board Y34.151, encoder gear Y35.151; candidate straight wall Y36.151 (round up to36.2) for nominal 1mm gear clearance. This is engaged-state local upper-wall bound, not complete enclosure. Service with shell panel off: gear reaches Y39.151 at +4 retreat. Board/connector, actual populated electronics, rounded corners, cap and wiring not validated. 

## Servo results at encoder100
| Servo azimuth | Body+ears to pump | Compact posts to pump | Compact posts to gear sweep | Compact posts to PCB sweep |
|---|---:|---:|---:|---:|
|0|overlap180.649 mm²|overlap127.231 mm²|3.670|1.651|
|42|2.842|3.428|9.474|10.473|
|90|17.400|20.596|overlap96.197 mm²|overlap107.952 mm²|
|180|9.900|8.574|8.747|5.003|
|270|17.400|20.596|overlap87.072 mm²|overlap98.736 mm²|

42deg retains existing servo orientation, original post envelopes clear projected gear/PCB at engaged100 (9.822/10.473); direct compact post reservations also clear candidate carrier sweep by3.173. 180deg viable only with redesigned narrower near support: original rotated tower overlaps pump by15.319mm², proposed compact columns clear pump and carrier sweep by5.651. Far columns extend to X-39.25 vs existing base approximately X-28.24, ~11mm more negative. 180 potentially conflicts with earlier unmeasured portrait electronics/power reserve; no full package optimization. 0 blocked with pump fixed. 90/270 blocked for direct continuous support columns; alternative overhead cantilevers not evaluated. Recommend retaining servo body42 for compactness but align external cradle outline, rail/PCB axes to shell. Servo body orientation does not dictate exterior perimeter shape. Candidate 180 remains alternative. Owner has not yet approved final orientation.

## Next gate
Build C02d actual 23T adapter, driven gear, asymmetric shell-aligned base/carrier (four replacements), preserving hydraulic mounts and pump, axle/insert/rotor dimensions. Verify Ø19 neck, 1.6 nominal gear-root ligament and odd-tooth mesh phase, nominal gear separation during +Y retreat, lower hub, third pad relief and fastener installation, rail alignment/stops/clamp capture, continuous 3D clearance and supports. Shell panel removed for retraction. Real hardware PCD, screw length, neck wall/strength, actual PCB/connector envelope, sensor/servo calibration and physical testing still pending. No firmware/shared interface/release changes. Do not print a new functional assembly from this study alone.
