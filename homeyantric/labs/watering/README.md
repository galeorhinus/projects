# Watering hardware labs

Independent ESP-IDF experiments, following labs/bed-rf precedent. Proposed sequence: encoder-test, servo-test, selector-test, flow-test, load-cell-test, pump-test. H024 is the first standalone diagnostic here. The existing [servo-center bench](../servo-center/README.md) already covers servo/selector calibration and optional timed pump experiments; reuse it rather than duplicating or moving it. First agree on actual board pins and electrical safety. See ../../devices/watering/handoff/Firmware.md and ../../docs/Repository_Transition.md. Keep build artifacts and credentials out of Git; share production drivers when appropriate. Do not flash/erase without owner approval.

Encoder: [H024 read-only diagnostic, wiring and operator instructions](encoder-test/README.md). See the lab validation record for actual stationary, wrap and manual return captures.

[Coupled valve bench](coupled-bench/README.md): separate native USB app for live angle and explicitly confirmed one-shot servo commands. Deployed on bench; passive encoder telemetry verified, waveform unverified.

[Assembled valve commissioning](valve-commission/README.md) is the default local bench workflow. Teach two physical outlets, then measure encoder position at intermediate outlets. Requires dedicated VC1 firmware; not production Settings. VC2 adds a timed pump channel on GPIO7 (bench MOSFET, buzzer stand-in) with a servo interlock; the workbench uses it for outlet dose tests.

Weighing platform: [WT1 HX711 diagnostic and calibration](weight-test/README.md), a standalone native-USB app with a Web Serial dashboard (DT GPIO5 / SCK GPIO6 bench pins). Compiled and simulated only; flashing it replaces any other lab image on the board.
