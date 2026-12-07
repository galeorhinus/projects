# Single-outlet controller — initial requirements

2026-12-07 | Documentation checkpoint S000 (identifier proposed; not a CAD release). Initial base `19b6b10609eb16bea3a81bec433d41f42a38dc63`; OLED correction base `fbd021185865ecf58f34b2152eb92b8a317a6a93`.

## Requirements and candidates

| Item | State |
| --- | --- |
| Controller | One ESP32 per unit; ESP32-S3 N16R8 44-pin carrier is the existing platform, actual variant board selection/fit to verify |
| Hydraulic | One 12 V DC pump, direct single outlet, flow sensor intended; no selector, servo or AS5600 |
| OLED display | Owner corrected LCD to OLED on 2026-12-07; pictured DORHEA 0.96-inch 128×64 SSD1306 I2C blue/yellow module is the reference candidate. Four connections labeled GND, VCC, SCL, SDA. Purchase/ownership, exact module dimensions, voltage and address not confirmed |
| LED | Required by user; RGB status LED proposed, not a selected part |
| Buzzer | Required by user; passive piezo/PWM proposed, not a selected part. Richer speaker audio remains a separate exploratory option, not required |
| Power and switching | Regulated ESP32/sensor power, pump driver/protection, reset-safe state, actual current measurements and component selection pending |
| Optional scale | External weighing platform and cable interface; absence must be supported |
| Reservoir | External passive adapter via tubing; no shared enclosure mounting requirement |
| Enclosure | Independent compact printable design; actual component envelopes, joint placement/drainage (no dedicated wet/dry partition), accessible OLED, LED and sound aperture/protection, wire routing, cooling, antenna/USB/service clearance pending |
| Network | Existing shared HomeYantric role, discovery and labels; preserve simulated pump contract until physical-control contract separately approved |

## Local interface proposals

OLED pages may show device/room name, connectivity, watering state, measured delivered/target dose, last and next watering, reservoir weight/level if sensor fitted and valid, and faults. Do not display fabricated measurement or show a missing sensor as empty. Proposed status colors: green ready, blue watering, amber warning/offline, red fault. Short completion tone and distinct audible warning patterns; nonblocking output, no effect on safety deadlines; mute policy to be agreed. All behaviors remain proposals. Use shared driver abstractions where practical and consider reuse in Design D only after approval.

OLED module supply range, I2C pull-up voltage and address must be verified before connection; use a 3.3 V-compatible interface or suitable level translation. Typical SSD1306 addresses are 0x3C/0x3D, not yet verified for this board. Blue/yellow regions are fixed on the pictured type, not software-selectable colors. Measure PCB outline, active window, mounting-hole coordinates and connector clearance before enclosure CAD. Consider display timeout/dimming to reduce OLED aging. LED current limiting, common-anode/cathode, buzzer voltage/current and transistor driver need actual part selection. No GPIO, bus address, rail, panel dimension or enclosure cutout approved. Keep I2C and role pin audit coordinated with electronics; do not assume H024 encoder pins are production assignments.

No CAD, schematic, firmware, procurement, build or physical test performed in this checkpoint.

## 2026-12-07 — Design S v0.1a / S001 R01 skeletal study

Owner approved direct tubing to existing pump ports and flow sensor, no printed barbs, no dedicated wet/dry partition, and 90-degree rotation of the protoboard into the former selector/servo space. Common open skeleton with removable cosmetic sleeve and UI/connection caps proposed. Keep tubing joints away from electronics where practical; evaluate drainage, pump-off siphoning, wiring and USB access. S001 R01 is a study only, not a released print. Source: [Design_S_v0_1a_Skeleton.scad](Design_S_v0_1a_Skeleton.scad). H021 pump interfaces translated from original Z=-8 to Z=0: lower aperture Ø34.9 and original three tabs; collar starts Z37, height 15.5, OD33.2, stepped bores Ø29.2/27.8 with step at 13.5. Newly proposed frame: 50×75×1.6 protoboard, 4 mm standoffs, four Ø3.3 holes 3.5 mm from board edges, 9×6 rails and diagonal brace, three pump cage posts. Board in XZ plane. H021 pump Ø33.2×94.1 reference is not a measured detailed profile and intentionally overlaps support features in the preview. ESP32 reference uses E003 envelope estimates and measured header spacing; flow reserve is a placeholder, not a mount. No enclosure dimensions approved. S002 sleeve, S003 UI cap, S004 connection cap proposed. Next measure actual protoboard, pump and flow sensor, verify axial insertion/retention, tool/connector/antenna clearances and slicer supports; iterate before print release.
