# L004 R01 — Variable Voltage Design layout reservation

Reserved for [C002 R01](../../circuits/C002_R01/README.md) on [B004 R01](../../boards/B004_R01/README.md). Preserve 5V Design B003/L003 as an independent option. Use its GPIO map, 44-pin socket coverage and peripheral connector functions as baseline. Candidate J3 input 5 V or 12 V; J4 must carry matching protected VIN; all other electronic loads stay on regulated 5 V or 3.3 V. No bypass jumper. Confirm exact pin numbering and silk voltage labels; incompatible raw power inputs must not be confused with 5V-only board. Keep compact, serviceable, away from antenna/sensors and respect thermal constraints and actual module height.

No editable PCB, component placement, routing, board DRC or production files yet. Next produce schematic and approved component candidates then route and assess clearance/current/thermal/EMI/assembly/fit. Do not interpret this reservation as an incremented B003 or completed PCB.
