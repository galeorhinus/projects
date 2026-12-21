# VC3 — combined bench firmware (valve, pump and scale on one port)

Claude, 2026-12-21, base `d5b0e6e6`. **Review branch `watering/vc3-combined-bench`. Built and tested on the host only; not flashed, not run on hardware.**

For the integrated controller board (PB-PPD-R02), where one ESP32-S3 has the AS5600 encoder (J6), servo (J2), pump MOSFET (J4) and HX711 scale (J1). A USB port can be opened by one program only, so the workbench needs one firmware that speaks both protocols on one port. Design: ChatGPT's 2026-12-21 combined Stage 1 firmware proposal in [the watering handoff](../../../devices/watering/handoff/Handover.md).

## What it is

- **Valve and pump: VC2, unchanged.** This project compiles [`../valve-commission/main/bench.c`](../valve-commission/main/bench.c) and `model.c` with `VC3=1`. Three `#ifdef VC3` hooks add weighing; without the flag the preprocessed VC2 source differs only in the line numbers the error-check macros print. Every VC2 rule still holds: pump and servo never together, everything off at boot, `VC1 OFF` stops all, board-enforced pump deadline, 1 s host lease. `VC1 VERSION` answers **VC3**.
- **Weighing: WT1 protocol 1, unchanged lines and commands** ([`main/weigh.c`](main/weigh.c), ported from [`../weight-test/main/weight_test.c`](../weight-test/main/weight_test.c), which is unchanged). HX711 on GPIO5 DT / GPIO6 SCK, average 10, timeout 500 ms.
- **One serial reader** (the valve loop). Lines starting `WT1 ` go to the weighing channel and are answered `WT1 ACK …`; they **do not renew the actuator lease**, so only valve-link traffic keeps a held pulse, the encoder stream or a pump run alive. Everything else is VC2.
- **Separate HX711 task, pinned to core 1, priority 5, 1 ms poll** (`CONFIG_FREERTOS_HZ=1000`; the valve loop's 20 ms period is unchanged because it uses `pdMS_TO_TICKS`). So bounded I2C waits, servo refills and USB output on the valve loop (core 0) never delay a conversion read, and a missing or faulty HX711 (timeouts) never blocks valve or pump safety. A missing encoder never stops weighing. Monitor state is shared under a mutex; each line is printed with one call outside it.
- **Output on the port:** VC1 STATE (10 Hz) and, while leased, VC1 E (per `RATE`), plus WT1 S (each conversion, about 10 Hz) and WT1 H (2 Hz).
- **Line endings:** as VC2, a line ends with `\n` and a `\r` makes the line invalid. (Standalone WT1 also accepted `\r`.) The workbench sends `\n`.

## Workbench

Connect in **USB · real valve** mode as usual. When the board answers VC3, the **Weighing** tab shares the valve link's port automatically (pill: *Connected · VC3 via valve link*); its own Connect button is disabled. If the encoder is not answering, the valve link refuses as before and says so; the Weighing tab can then connect to the same board on its own for weighing only. The valve and weighing boards of the older two-board setup (VC2 + WT1) still work as before. Tests: [`workbench-vc3-smoke.py`](../../servo-center/tests/workbench-vc3-smoke.py) (fake VC3 port).

## Build

    source ~/esp/esp-idf/export.sh
    D=<scratch dir>
    idf.py -B "$D/build" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/sdkconfig" build

ESP-IDF v5.2.2. Standalone VC2 (`../valve-commission`) and WT1 (`../weight-test`) build the same way and remain the recovery images.

## Flashing (operator approval required)

Not flashed. Proposed first run, only after approval, on a known-good carrier (not the quarantined board with 1.9 Ω 3V3–GND): USB only with J3 disconnected; servo, pump and AS5600 cables disconnected; then check boot-off (gate 0 V), WT1 telemetry with J1, then AS5600 with J6, then P05/P06 loaded tests one at a time. Flashing the app does not erase NVS, so a valve calibration stored by VC2 on the same ESP32 (namespace `vc1`) stays.

## Test status (2026-12-21)

| Check | Result |
|---|---|
| VC3 ESP32-S3 build | PASS, no warnings; 0x4c450 bytes, 70 % of the app partition free |
| VC2 standalone build | PASS, 0x4b650 bytes (same size as before); preprocessed `bench.c` identical apart from error-check line numbers |
| WT1 standalone build | PASS, 0x2e040 bytes |
| Host tests | valve `tests/targets.c` PASS; `test_hx711.c` PASS |
| Workbench | new `workbench-vc3-smoke.py` PASS; weighing, USB, pump, simulator, commission, browser smoke tests, profile and WT1 model tests, WT1 dashboard smoke PASS |
| On hardware | **Not run.** Timing of the HX711 task under full telemetry, lease and pump deadline under load, and USB behaviour with both streams are unverified |
