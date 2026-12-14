# WT1 validation record

## 2026-12-12 — implementation checkpoint (Claude, base `3ebbd722`)

Tests run on the MacBook, ESP-IDF v5.2.2 at `~/esp/esp-idf`, Apple clang, Node v11.6.0, Google Chrome headless.

| Check | Result |
|---|---|
| Clean ESP32-S3 build (`idf.py -B <tmp> -D IDF_TARGET=esp32s3 build`) | PASS: 0 compiler warnings. `weight_test.bin` 0x2e040 bytes (188,480) in a 0x100000 app partition, 82 % free. |
| Host C tests `tests/test_hx711` (`-Wall -Wextra -Werror`) | PASS. Simulated HX711: exactly 25 pulses, SCK left low, whole transfer inside one critical section with no pulse outside it, longest simulated high phase under 50 µs (the 100 µs power cycle is the only long high). Sign extension of 0, 1, `0x7FFFFF`, `0x800000`, `0xFFFFFF` and mixed words. Stuck-low DOUT flagged. Monitor: 4 settling samples excluded, moving average with rounding, eviction, 10.000 Hz rate, valid-sample age, saturation excluded and counted, `STUCK` state, one timeout per elapsed period, resettling after timeout, restart with and without clearing counters, configuration bounds. |
| Node model tests `tests/model.test.js` | PASS. Protocol parsing and rejection of malformed lines; sample standard deviation; steadiness guard (noise accepted, step and ramp rejected); positive and negative factors; noise-level calibration rejected; linearity fit; press direction, distinctness and agreement; corner deviations; drift slope; calibration record validation; CSV quoting. |
| Headless-Chrome dashboard smoke `tests/dashboard-smoke.py` (synthetic telemetry, no serial port; 3 consecutive passes) | PASS. Offline gate; uncalibrated counts display; `WT1 AVG` command; Stage A snapshot; Stage B three agreeing sensors and one reversed sensor flagged as a mismatch; capture aborted by `EVENT TIMEOUT` with nothing changed; tare; capture rejected when the weight is placed mid-capture; negative factor (−43 counts/g) giving 500.0 g / 0.500 kg; return to zero; 1000 g linearity point keeps the factor; calibration unchanged in memory and localStorage across a simulated disconnect, device restart and sequence reset; corner table; recording kept after stop and CSV rows with grams and notes; 15 s stability run; saturated conversion hides the weight; clear and restore previous. |
| Existing benches (`servo-center/tests/commission-smoke.py`, `browser-smoke.py`) | PASS. Not modified. |

**Not done.** No serial port opened, no board flashed or erased, no powered HX711, excitation measurement, ADC reading, load response, calibration or timing measurement on hardware. Real SCK pulse widths and the critical-section duration have not been measured with a logic analyser. Compile and simulation results are not evidence of hardware operation.

**Next gate (operator approval).**
1. Confirm the bridge terminals and meter units, and disconnect the pump and servo.
2. Approve flashing WT1 to the named ESP32-S3. Flashing replaces its current firmware: VC1 must be reflashed afterwards to resume valve work.
3. Passive serial check: `INFO`, about 10 Hz `S` lines, `H` state `OK`.
4. Stage A with measured VCC and excitation.

## 2026-12-12 — first deployment attempt: board flash failure (Claude)

Operator approved flashing the connected ESP32-S3 (MAC 20:6E:F1:85:5E:AC, rev v0.2, N16R8, 8 MB AP_3v3 PSRAM) through the left native USB port (`USB JTAG/serial debug unit`).

- **Flash attempts:** three, all aborted with "Serial data stream stopped": stub at 460800 with the bootloader write reaching 100 % unconfirmed, stub at 115200, and the ROM loader with no stub, which failed after the erase command. No write was verified. The bootloader, partition and app regions are in an unknown, possibly partly erased state.
- **Flash ID:** invalid on every read: manufacturer `00` with device `1fff`/`0fff`/`07ff`, size unknown. That held on native USB and on the USB-UART port (`/dev/cu.usbmodem5AB90777381`), at 460800, 115200 and 57600, with and without the stub, after USB power cycles, and **with every external wire removed (USB only)**.
- **Recovery commands:** non-destructive flash commands (0xFF, 0xAB, 0x66/0x99) were accepted; the ID was unchanged and the status register read `00`.
- **Ruled out:**
  - power: operator measured 3V3 at the header as 3.309 V;
  - strapping: efuses force the flash supply to 3.3 V from VDD3P3_RTC_IO, so GPIO45 has no effect, and the ROM boot log shows `boot:0x8` (SPI_FAST_FLASH_BOOT);
  - transport: both ports and all baud rates fail the same way.
- **ROM boot log:** repeated `invalid header: 0xffffff03`.

**Conclusion:** the module's SPI flash does not respond, independent of the HX711, the cable and the port. Treat this board as faulty. Whether the flash failed before or during the first write is unknown; no repository record names this MAC. WT1 has still not run on hardware. Next: flash WT1 to another ESP32-S3 with the same DT GPIO5 / SCK GPIO6 wiring, after operator approval.

## 2026-12-12 — WT1 flashed on replacement board (Claude)

Board: ESP32-S3 (QFN56) rev v0.2, 8 MB AP_3v3 PSRAM, MAC 98:88:E0:04:4A:00, flash manufacturer 0x68 (Boya), device 0x4018, 16 MB. It arrived running an app with a TinyUSB CDC port (303A:4001, "Espressif Device"), which esptool's automatic reset could not reach.

- **USB-UART port** (`/dev/cu.usbmodem5A460695491`): chip and flash ID read fine, but bulk transfers were corrupted. The stub upload failed with checksum error 0107, and ROM-loader writes at 115200 and 57600 were rejected after sequence 0 (0105). Those attempts erased the old bootloader region, so the board then stayed in ROM download mode.
- **Native USB port** (`/dev/cu.usbmodem14301`, USB-Serial/JTAG): flashed at 460800 with the stub. Bootloader, app (188,480 bytes) and partition table all **hash verified**, then hard reset.
- **Passive check, HX711 not connected, nothing sent:** in 6 s the board sent 13 `WT1 H` lines (500 ms period, state `TIMEOUT`, age −1, timeout count +1 per 500 ms, 32 → 44) and 13 `WT1 EVENT TIMEOUT`. There were no `S` lines, malformed lines or resets. This confirms that a missing HX711 (DT pulled up) is reported as a timeout and never as data.

Next: power off, connect the HX711 (red 3V3, black GND, green GPIO5, white SCK GPIO6), repeat the passive check, then Stage A with the measured VCC and excitation.

## 2026-12-12/13 — hardware calibration, overnight hold and zero check (Claude)

Board MAC 98:88:E0:04:4A:00, WT1 as flashed above, HX711 at DT GPIO5 / SCK GPIO6, USB power only. PETG platform with the overload stop screws **removed**. Room about 72 °F (owner).

- **Electrical:** about 10.86 Hz conversion rate. Over 567,341 samples (including about 13 h of continuous logging) there were 0 timeouts, 0 invalid samples, 0 saturated samples and no USB reconnects.
- **Calibration (dashboard, Stage C):**

  | Point | Result |
  |---|---|
  | Tare | σ 23.8 counts |
  | 524.4 g | factor −345.0544 counts/g |
  | Zero check | +0.47 g |
  | 8175 g (175 g jug + 8000 g water) | read 8175.20 g |
  | Least-squares fit | −345.0628 counts/g; worst error 0.01 g |

  The factor stays −345.0544.
- **Stop screws:** before they were removed, they carried part of the load. The platform read 2385 g against 4681 g on a kitchen scale, and 5.7 kg against about 9.5 kg.
- **Overnight hold at 8175 g** (2026-12-12 22:07 → 2026-12-13 09:48, `tools/wt1_log.py`, read-only):
  - creep of +2.6 g in the first 30–45 min;
  - then a steady fall of about 2.4 g/h, reaching −18.9 g;
  - evaporation from the 35 mm opening would be well under 0.1 g/h, so it does not explain the fall.
- **Pump-out** (12 V pump on a 5 V supply, sitting on the jug):
  - 11.75 g/s (0.705 L/min), steady to about ±1 % from 8.0 kg down to 1.2 kg;
  - flow stopped when the pump lost supply voltage.
- **Unload and zero check:**
  - empty jug: 151.2 g against 175 g;
  - jug removed, giving the jug's weight as 174.7 g by difference, so the span is intact;
  - bare platform: **−24.1 g** at 10:12, recovering to −20.8 g by 10:54, then flat to slightly negative (−21.0 g at 11:18);
  - after an hour, a **zero offset of about −21 g** (0.26 % of the 8 kg load) remains.
- **Conclusion:** after about 12 h at 8 kg, the platform's zero shifted by about −21 g. Only about 3 g came back within 70 minutes. Calibration scale (counts per gram) was unchanged. This is a zero shift inside the load cells or the PETG frame (permanent set or slow settling). It is not a load shunt, because the bare platform still reads low.

**Open:**
- Repeat the load–unload cycle. That shows whether the shift was a one-off first-load settling (clamped joints, PETG bedding in) or recurs with every fill.
- Leave the bare platform for longer to see whether it recovers fully.
- Production must not rely on a single factory tare. Options: re-zero whenever the empty jug is known to be in place, or accept about 25 g of uncertainty. That is small compared with the 500 mL low-water margin.
- Stage B (sensor press tests) and Stage D (corners) have not been run.
- The overload stops still need setting.
- The 24 g drop at pump switch-off (1178 → 1154 g) is unexplained.

Raw log (58 MB) kept locally at `captures/2026-12-12-overnight-8175g.csv`; per-minute summary committed as `captures/2026-12-12-overnight-8175g.minute.csv`.

## 2026-12-13 — second load cycle: leak, and the zero holds (Claude)

The board was re-plugged and came up as `/dev/cu.usbmodem14401`, with the same WT1 calibration (factor −345.0544, tare 200464.1). Logged with `tools/wt1_log.py`, read-only. The HX711 timeout counter stayed at 1, a count already reached when the board was re-plugged, so no new timeouts. 0 invalid, 0 saturated.

- **Bare platform before loading:** −22.4 g (13:40–13:41).
- **Steps by difference:**
  - empty jug: 175.0 g, its true weight, so the span is intact;
  - funnel and cap: 127.6 g;
  - water, four lots of about 2 kg weighed on the kitchen scale: 2006.9, about 2021, 2003.8 and 2008 g, total about 8040 g.
  - Each lot read 4–21 g over its kitchen-scale weight. The kitchen scale's accuracy is unknown.
- **Hold (13:48–16:43):**
  - **Creep:** +5.3 g rise in the first 15 minutes.
  - **Leak:** then an accelerating, smooth fall: 30 g/h, then 46 g/h, then 62 g/h, −113 g by 16:40. The owner then found a **leak**, so these hold readings say nothing about drift.
  - **Bench disturbance:** at 14:35–14:40 the reading swung about ±110 g; the cause was not recorded.
  - **Noise:** unchanged at about 0.07 g per sample throughout.
- **Bare platform after unloading** (jug removed about 16:44):
  - −20.8 g, settling between −20.96 and −21.34 g, and −21.26 g at 17:13 when USB dropped;
  - net change across the cycle: about **+1 g**, against **−21 g** after the first overnight hold.
- **Conclusion:** the first night's zero shift does not repeat. A second load of about 8.3 kg for about 3 h left the zero within about 1 g, so the −21 g looks like a **one-off first-load settling** of the PETG frame or the cell mounts, not a shift on every fill.
- **Caveats:**
  - one short (3 h) repeat only;
  - the leak means the platform carried a slowly falling load rather than a constant one;
  - more cycles, including a long hold, would confirm the result.
- **Afterwards:** a USB disconnect at 17:13:18. When the port returned on 2026-12-14 at 13:50 it was sending `VC1 STATE` lines, so VC1 is now on the board at that port. The logger never transmits. It was stopped at 14:23.

Per-minute summary: `captures/2026-12-13-cycle2.minute.csv`. Raw log (17 MB) kept locally only.
