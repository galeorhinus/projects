# Watering shared interface register

Updated 2026-12-06. Status: initial coordination notes, not approval of unverified dimensions. Exact H021 source/docs remain authoritative for controller geometry once imported. Change shared interfaces only after coordinating affected owners.

| Interface | State / value | Status |
| --- | --- | --- |
| Controller assembly | Design D v7.2d / H021, integrated selector/cradle/enclosure/ESP32/pump | Mechanical baseline; functional validation pending |
| Hydraulic selector | Five outlets plus inlet; nominal logical positions 0, 60, 120, 180, 240 degrees | H021 CAD; physical phase/calibration pending |
| Gear ratio | Encoder relative to horn: -1.4 | H021 nominal; verify measured sign/offset/wrap |
| Tubing | Existing silicone 6.35 ID x 9.525 OD mm (1/4 x 3/8 in) | H021 recovered existing tubing; verify actual mating adapter/barbs |
| Reservoir adapter | Passive, tubing only | User confirmed architecture; bottle geometry pending owner |
| Weighing platform | Optional sensor cable to controller | User confirmed architecture; load cell/ADC placement and connector pinout pending |
| ESP32-S3 board | hiBCTR N16R8, 44 pins, header spacing 25.40 mm | User measured spacing; dimensions/clearance to D015 pending |
| AS5600 | I2C 0x36, 3.3 V proposed; DIR wiring verify unpowered | GPIO8/9 provisional, potential GPIO8 LED conflict; no final assignments |
| Pump | 12 V DC | Actual flow at operating head, peak current, driver and safe cutoff pending |
| Servo | High-torque geared servo | Actual supply, current, travel, PWM limits and calibration pending |
| Scale | HX711/load cells candidate | Sensor capacity/rating, wiring and calibration pending; optional |
| Network | Existing HomeYantric discovery and shared UI | Preserve current RPC/mDNS contracts; extend capabilities compatibly |

All dimensions mm unless stated. No final wiring diagram or approved GPIO map yet. Do not derive new reservoir geometry from these notes alone.
