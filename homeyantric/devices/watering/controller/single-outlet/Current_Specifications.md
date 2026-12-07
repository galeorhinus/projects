# Single-outlet controller — initial requirements

2026-12-07 | Documentation checkpoint S000 (identifier proposed; not a CAD release). Base `19b6b10609eb16bea3a81bec433d41f42a38dc63`.

## Requirements and candidates

| Item | State |
| --- | --- |
| Controller | One ESP32 per unit; ESP32-S3 N16R8 44-pin carrier is the existing platform, actual variant board selection/fit to verify |
| Hydraulic | One 12 V DC pump, direct single outlet, flow sensor intended; no selector, servo or AS5600 |
| LCD | Required by user; 20×4 character I2C LCD is a proposed candidate, not a selected module |
| LED | Required by user; RGB status LED proposed, not a selected part |
| Buzzer | Required by user; passive piezo/PWM proposed, not a selected part. Richer speaker audio remains a separate exploratory option, not required |
| Power and switching | Regulated ESP32/sensor power, pump driver/protection, reset-safe state, actual current measurements and component selection pending |
| Optional scale | External weighing platform and cable interface; absence must be supported |
| Reservoir | External passive adapter via tubing; no shared enclosure mounting requirement |
| Enclosure | Independent compact printable design; actual component envelopes, wet/dry separation, accessible LCD, LED and sound aperture/protection, wire routing, cooling, antenna/USB/service clearance pending |
| Network | Existing shared HomeYantric role, discovery and labels; preserve simulated pump contract until physical-control contract separately approved |

## Local interface proposals

LCD pages may show device/room name, connectivity, watering state, measured delivered/target dose, last and next watering, reservoir weight/level if sensor fitted and valid, and faults. Do not display fabricated measurement or show a missing sensor as empty. Proposed status colors: green ready, blue watering, amber warning/offline, red fault. Short completion tone and distinct audible warning patterns; nonblocking output, no effect on safety deadlines; mute policy to be agreed. All behaviors remain proposals. Use shared driver abstractions where practical and consider reuse in Design D only after approval.

LCD supply, backpack and pull-up voltage must be verified: common 5 V I2C backpacks may pull SDA/SCL to 5 V; use a verified 3.3 V-compatible interface or level translation. LED current limiting, common-anode/cathode, buzzer voltage/current and transistor driver need actual part selection. No GPIO, bus address, rail, panel dimension or enclosure cutout approved. Keep I2C and role pin audit coordinated with electronics; do not assume H024 encoder pins are production assignments.

No CAD, schematic, firmware, procurement, build or physical test performed in this checkpoint.
