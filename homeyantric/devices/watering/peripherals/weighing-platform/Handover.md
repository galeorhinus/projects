# Weighing platform handoff

2026-12-10 | ChatGPT | Independent optional wired peripheral W1.1.

Current [CAD](cad/Weighing_Platform_W1.1_Overload_Stops.scad) is an unloaded geometry study only, two identical halves. Read [specifications](Current_Specifications.md) and [development log](Development_Log.md). User approved handle-located narrow H-frame, central HX711 in one half, wiring between halves and single cable to controller above jug. Actual load cells still unmeasured; sensor mounts, overload stop hardware and calibration, cover/retention, cable strain relief and stability qualification pending. Do not use with filled jug yet. Controller must support operation without weight sensing; define safe fault behavior before integration. Shared interface ../../docs/Interface_Specifications.md unchanged. Next obtain sensor photographs and dimensions and verify fit of empty jug. STL binary transfer pending.

W1.1 adds provisional M4 stop mounting recesses; no calibrated protection yet. See development log. W1.0 preserved.
