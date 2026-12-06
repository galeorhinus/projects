# Controller electronics — development log

## E001 — 2026-12-06 — conversation migration (ChatGPT)

Base `2942a10c494135edd75eeba1436258614bb4cbec` (H024). Documentation-only checkpoint; no part, electrical hardware, firmware or CAD revision increment. Existing repository handoffs and actual source take precedence over historical summaries.

| Period | Decision / observation | Evidence status |
| --- | --- | --- |
| Before 2026-11-30 | 12 V manual pump switch, parallel active buzzer and red LED, 22/28 AWG leads discussed; RGB LED test; flow and load-cell alternatives considered | Recovered historical context; not final schematic |
| 2026-11-30 | User corrected earlier two-pump proposal: exactly one pump per unit | Confirmed requirement |
| 2026-11-30 | User corrected fixed-three-outlet assumption: count variable, single direct outlet may have no selector; each ESP32 advertises its location and is controllable | Confirmed requirement |
| 2026-11-30 | Universal controller, common configurable firmware, autonomous schedules, common API proposed | Assistant proposals only; preserve existing discovery/RPC |
| 2026-12-01 | User considered passive buzzer and asked about sound/ringtones/music; assistant compared PWM piezo, I2S MAX98357A and UART DFPlayer, preferring I2S plus miniature speaker | Exploration; no selection or test |
| 2026-12-06 | Reconciled with hiBCTR S3 N16R8, H021 geometry and H024 diagnostic candidate GPIO1/47 | Repository inspection; no hardware or build test |

Discrepancies: earlier three-outlet/25 kg 180° servo/52×66 packaging assumptions are not current mechanical authority; separate-pump proposal superseded; historical active buzzer is distinct from newly considered passive buzzer; I2S option is not a confirmed BOM item. Production Kconfig and peer discovery parse only 1–4 outlets although H021 CAD has five; no production selector commands or real pump actuation. Do not alter firmware or dimensions to reconcile documentation. See [current specifications](Current_Specifications.md) and [active electronics handoff](../../handoff/Electronics.md) for next gates. No schematic, netlist, PCB, new source code or test log to migrate from this chat. Other subsystem source remains in its existing owner directory.
