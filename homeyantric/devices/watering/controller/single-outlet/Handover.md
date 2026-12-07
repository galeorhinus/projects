# Single-outlet controller handoff

2026-12-07 | Initial requirements, base `19b6b10609eb16bea3a81bec433d41f42a38dc63`. Separate design session recommended; existing Design D v7.2d/H021 remains unchanged.

Owner confirmed direct single outlet, no selector/servo/encoder, and added LCD, LED and buzzer. Read [Current_Specifications.md](Current_Specifications.md) for requirements versus provisional component candidates. Shared reservoir adapter and optional wired weighing platform remain independent. Shared electronics and firmware owners retain responsibility for GPIO, power, driver and control contracts.

Next: inventory actual pump, flow sensor, ESP32 carrier, regulators, driver and desired LCD/LED/buzzer; measure physical envelopes and connector orientations; agree on electrical interface with electronics session; then develop a compact parametric enclosure with accessible display/indicator, protected sound opening and serviceable dry electronics. Reuse proven parts if verified; do not assume Design D dimensions. Confirm independent design/part nomenclature before first release. No model or physical validation yet.
