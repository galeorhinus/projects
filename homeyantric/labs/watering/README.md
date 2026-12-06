# Watering hardware labs

Independent ESP-IDF experiments, following labs/bed-rf precedent. Proposed sequence: encoder-test, servo-test, selector-test, flow-test, load-cell-test, pump-test. No test application lives in this subdirectory yet. The existing [servo-center bench](../servo-center/README.md) already covers servo/selector calibration and optional timed pump experiments; reuse it rather than duplicating or moving it. First agree on actual board pins and electrical safety. See ../../devices/watering/handoff/Firmware.md and ../../docs/Repository_Transition.md. Keep build artifacts and credentials out of Git; share production drivers when appropriate. Do not flash/erase without owner approval.

Encoder preparation: [read-only AS5600 diagnostic proposal and pin audit](encoder-test/README.md). No encoder implementation or hardware test yet.
