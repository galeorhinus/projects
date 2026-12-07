# Watering controller variants

2026-12-07 | Confirmed architecture, proposed file organization. Existing Design D files remain at controller/mechanical/; new single-outlet variant at controller/single-outlet/. No relocation or firmware changes in this checkpoint.

| Feature | Design D multi-outlet | Single-outlet |
| --- | --- | --- |
| ESP32 / 12 V pump | One each | One each |
| Flow measurement | Intended | Intended |
| Selector / servo / encoder | Present in design | Not required |
| OLED / status LED / buzzer | Not newly mandated; consider shared interface | Owner-required |
| Reservoir adapter / weighing platform | Shared compatible interface; scale optional | Shared compatible interface; scale optional |
| Mechanical source | [Design D](../controller/mechanical/) | [Single outlet](../controller/single-outlet/) |
| Firmware | Shared components/watering/ | Shared components/watering/ |

Independent mechanical and variant electronics revisions; common electronics design remains controller/electronics/. Keep the existing one-outlet production simulator and network interfaces unchanged. Future separate build profiles/capability flags are proposals, not implemented. Do not infer outlet mapping from calibration marks. Do not relocate existing H021 paths without transition review. Local UI component models and behavior need selection/validation; see single-outlet specifications.
