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
