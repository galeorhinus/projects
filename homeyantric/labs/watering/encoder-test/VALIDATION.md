# H024 validation — 2026-12-06

Codex | implementation base `78c13117` | independent lab only. No port opened, flash/erase performed, or actuator initialized by this validation. No sensor or hardware was connected for the tests.

## Compile evidence

Fresh independent temporary configs and build trees. ESP-IDF v5.2.2 (`3b8741b172dc951e18509698dee938304bcf1523`), target esp32s3. Verified each generated sdkconfig: GPIO1/47, 16 MB flash, default UART, single-app partition table. The device transport sets 100 kHz with external pull-ups; these are compile-time settings, not measurements.

| Application build | CONFIG_H024_CSV | App binary bytes | App slot bytes | Result |
| --- | --- | ---: | ---: | --- |
| Human-readable | off | 208,768 | 1,048,576 | PASS |
| Tagged CSV | on | 209,040 | 1,048,576 | PASS |

IDF's bundled mbedTLS emitted its CMake deprecation warning in both builds; no application compiler warnings observed. Do not confuse these single-app lab builds with the separate legacy 4 MB production OTA failures ([Bed WROVER #1](https://github.com/galeorhinus/projects/issues/1), [Light ESP32 #2](https://github.com/galeorhinus/projects/issues/2)).

Reproduce from this lab directory with ESP-IDF activated (no flash commands):

```sh
D=$(mktemp -d)
printf 'CONFIG_H024_CSV=y\n' > "$D/csv.defaults"
for mode in human csv; do
  defaults=sdkconfig.defaults
  [ "$mode" != csv ] || defaults="$defaults;$D/csv.defaults"
  idf.py -B "$D/$mode" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/$mode/sdkconfig" \
    -D SDKCONFIG_DEFAULTS="$defaults" build || exit 1
done
```

## Host evidence

CTest: 1/1 executable passed, AppleClang 17 with warnings as errors. The fixture links the actual portable driver and polling state machine, with scripted probe and register-read callbacks. It covers:

- All 4,096 raw codes across eight status-flag combinations; masking reserved bits, degree units, AGC and magnitude.
- Failure on either of the two burst reads: error propagated, partial sample cleared. Absent device, repeated backoff up to one second, re-probe after a read failure and reference on return.
- Both directions through zero, positive and negative unwrapped counts, both exactly half-turn directions rejected, missing/weak/strong field and time-gap re-reference.

The host suite does not emulate IDF electrical transactions, UART delivery, a wedged bus, or magnet physics. A polling interval cannot disambiguate real movement of half a revolution or more per sample.

## Physical acceptance: pending

Verify the exact carrier pins, breakout supply/pull-ups and DIR first. Using the [operator guide](README.md), record probe and disconnect/reconnect, magnet absent/weak/strong/normal observations as attainable, two seam crossings in opposite directions, and a tagged serial capture. Record board, magnet/gap and direction. Until then, neither carrier wiring nor measured travel, sign, phase, alignment or closed-loop control is validated.

## 2026-12-07 - dual-breadboard preflight (Codex, base 68fafb5d)

Clean ESP32-S3 builds using the local IDF 5.2.2 installation and external build/sdkconfig paths. Both use the lab defaults plus CONFIG_H024_CSV=y. UART0 variant: 0x33090 bytes. Bench variant additionally enables CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG=y: 0x32f10 bytes in a 0x100000 app slot. Generated config confirmed 16 MB, IO1 SDA and IO47 SCL. Host CTest decoder_and_poll_session passed (1/1, fixtures only). Mac passive enumeration found a USB JTAG/serial debug unit; board identity still needs operator confirmation. No port opened, flash performed or sensor samples acquired. The native-console selection is a local build override, not a change to H024 defaults.

## 2026-12-07 - first physical probe (Codex, base 23025b23)

Owner authorized dedicated board flash. ESP-IDF 5.2.2 H024, native USB CSV, IO1/47, 100 kHz; esptool identified S3 rev 0.2 with 8 MB embedded PSRAM and verified writes. [Actual serial capture](captures/2026-12-07-first-probe.csv): 15 attempts, 190-11682 ms since boot, all ESP_ERR_NOT_FOUND probing 0x36. No angle or field samples; stability and rotation not tested. Powered preflight values do not establish SDA/SCL continuity. Next: isolate wiring/endpoints with power off before retrying. No actuator tested.

**USB reconnect, same firmware (Codex; base 2c7bcb2b):** Owner measured near-zero ohms IO1-to-SDA, IO47-to-SCL and ground-to-ground; 19.9 kOhm between the signal lines with power off. Fresh [12-second serial capture](captures/2026-12-07-reconnect.csv) again showed 15 probe errors, no ACK and no sensor data. Header supplied from the same H024 schema. Next identify the exact breakout and its supply circuit; if a logic analyzer is available, observe SCL/SDA at the breakout and the ninth (ACK) clock. No reflash or actuator operation.

**First valid stationary capture (Codex, 2026-12-07; base 8ada8ca3):** Following correction of crossed leads (green SDA to IO1, yellow SCL to IO47) and USB reconnect, unchanged H024 detected 0x36. [Measured CSV](captures/2026-12-07-stationary.csv): 238 valid samples over 11.853 s, one segment, zero communication errors. Raw 2989 throughout (262.7051 encoder degrees; 0 counts peak-to-peak), MD=1/ML=0/MH=0, AGC=85, magnitude 2131-2135. No rotation, wraparound, accuracy or repeatability claim from this stationary test.

**Manual turn and return (Codex, 2026-12-07; base dcc519cb):** [Serial capture through operator completion](captures/2026-12-07-manual-turn.csv): 1570 valid samples over 78.45 s, one segment, no comm errors, MD always set, ML/MH always clear. Raw wrap crossings: two increasing and two decreasing; unwrapped counts remained continuous. Start 2884, minimum -1073 (347.8 encoder degrees below start), end 2779 (-105 counts, -9.23 degrees relative to start). AGC 55-82; magnitude 2042-2165. Clockwise outbound was requested; viewing side and exact mechanical return alignment not independently measured. One manual return is not a repeatability or backlash measurement. Next: repeated visually aligned returns to a fixed witness mark.

**Manual witness-mark returns (Codex, 2026-12-07; base 3836112e):** [Serial capture through operator completion](captures/2026-12-07-manual-returns.csv), initial mark 2470 counts. All 1786 samples valid in one segment, zero comm errors, MD=1/ML=0/MH=0. Six returns inferred from settled plateaus following excursions, not independently time-marked by operator. Representative raw counts at 32/42/52 s since boot (requested CCW returns): 2472/2488/2497. At 63/69/79 s (requested CW returns): 2473/2473/2506. Within-direction spans 2.20 and 2.90 encoder degrees; pooled span 2.99 degrees (34 counts at 360/4096 deg/count). Two holds shorter than requested; sixth plateau later shifted from 2506 to 2513 without another full excursion. Using final sample instead would give 3.60 degrees pooled span. Measures manual alignment plus mechanics and sensing, not standalone encoder accuracy, valve positioning or a backlash specification.
