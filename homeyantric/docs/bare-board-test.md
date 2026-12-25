# PR 7: testing on a bare ESP32-S3 from the MacBook

Author: Claude, 2026-12-24, code at `c63024b`. Board results from 2026-12-24 at `d1df6b5c` are under [Results so far](#results-so-far). What the change does: [wifi-setup-and-pin.md](wifi-setup-and-pin.md).

Use a spare ESP32-S3 N16R8 with nothing connected, not the valve or scale board: step 3 erases it. Flash the watering firmware. Its pump is simulated and drives no pins. Do not flash an installed bed, light or watering device without the owner's approval.

## Steps

1. Get the code in a separate copy, from inside the `projects` folder:

   ```sh
   git fetch origin
   git worktree add ../projects-pr7 claude/project-thread-bcx4ep
   cd ../projects-pr7/homeyantric
   ```

2. Build with ESP-IDF 5.2.2:

   ```sh
   . ~/esp/esp-idf/export.sh
   idf.py -B build_watering_esp32s3 -D IDF_TARGET=esp32s3 -D SDKCONFIG="$PWD/build_watering_esp32s3/sdkconfig" -D SDKCONFIG_DEFAULTS="configs/sdkconfig.defaults;configs/sdkconfig.defaults.watering;configs/sdkconfig.defaults.partitions.esp32s3" build
   ```

3. Plug one cable into the native USB port. The UART port corrupted bulk transfers on this Mac before (see `labs/watering/weight-test/VALIDATION.md`). The right port reports "USB-Serial/JTAG"; otherwise move the cable to the other port. Check that this is the spare board before erasing.

   ```sh
   ls /dev/cu.usbmodem*
   python -m esptool -p /dev/cu.usbmodemXXXX flash_id
   idf.py -B build_watering_esp32s3 -p /dev/cu.usbmodemXXXX erase-flash
   idf.py -B build_watering_esp32s3 -p /dev/cu.usbmodemXXXX flash monitor
   ```

4. The monitor prints "HomeYantric setup network" with its name and password. Press RST if it was missed. Join it on a phone. If the page does not open, go to `http://192.168.4.1`.

`idf.py monitor` needs a real terminal, so the owner may have to run it in their own window. Do not copy the setup password, Wi-Fi details or raw logs into this public repository.

The setup button is BOOT (GPIO 0). Hold it for 3 seconds while the board is running, then let go. Held while the board starts, it selects USB download mode instead. A bare board has no status LED on GPIO 15/16/17, so look for "Button held" in the monitor.

## What this board can test

Numbers follow the list in [wifi-setup-and-pin.md](wifi-setup-and-pin.md#board-tests-before-merging). Start with 1, 2, 3 and 6.

| Test | Bare board | Result |
| --- | --- | --- |
| 1 Setup network, password, QR code | Yes | 2026-12-24, board A: name and password on the console matched the phone's list and joined; setup page opened. Name checked against the MAC (`333c` → Gasus). QR code not checked yet |
| 2 Wrong Wi-Fi password | Yes | 2026-12-24, board A. At `7a12ccc`: **failed**, the setup network disappeared after the wrong password and the phone never saw an error. Fixed in `d1df6b5c`. Rerun: "That password did not work", page still usable, phone stayed joined; the right password then worked |
| 3 Success page and address | Yes | 2026-12-24, board A at `d1df6b5c`: success page showed the address; `homeyantric-gasus.local` opened the app on the home Wi-Fi and resolved from the Mac. Setup network closed itself 45 s later |
| 4 Router off for 10 minutes | Yes | |
| 5 Update from the current firmware | Address and names only. Flash `main` first, then update over Wi-Fi | |
| 6 Hold the button; old Wi-Fi returns after 10 minutes | Yes | |
| 7 Press stops the bed | No, needs a bed | |
| 8 PIN and passes across two boards | No, needs a second board | |
| 9 Forgotten PIN | Setting a new PIN only; taking it over needs a second board | |
| 10 Clock after a restart | Yes | |
| 11 Failed update goes back | Yes. Upload an update, then switch the router off as soon as the board restarts | |
| 12 Erase everything | The erase only; position and limits need a bed | |

## Results so far

Run by the owner with Claude, 2026-12-24 and 25, from the Mac.

**Board A** is the valve bench ESP32-S3 N16R8 (MAC `fc:01:2c:d1:33:3c`), erased and flashed with the owner's approval because the spare failed. Its VC2 firmware and calibration were read back first and kept off the repository. The spare (MAC `20:6e:f1:85:5e:ac`) reboots endlessly: its flash chip does not answer (ID `00/0fff`, then `00/07ff`; reads return a repeating pattern). It was not written to.

Bugs found and fixed in `d1df6b5c`:

- **The setup network disappeared after a failed join.** At 40 MHz it followed the 20 MHz home router to channel 8 and stopped broadcasting, for more than 5 minutes, while every task was idle and the firmware still recorded setup as open with the error. Now 20 MHz; on the rerun it followed the router and stayed up.
- **The watering build ignored the button.** GPIO 0 was not configured and the button task was not started, so test 6 could not have passed.

Seen, not yet explained:

- One restart at 19:48 did not rejoin the home Wi-Fi for at least a minute: code 15 and 2 alternating, then 39, every 30 seconds. The owner checked that the saved password was the right one, without showing it. It was back on by 23:57; when it got back is not known. Restarts at 23:59 and later rejoined in about 3 seconds. The router had seen six wrong-password attempts from this board in the 1¾ hours before.
- Log lines saved on the device after a restart can carry a wrong date: lines from a start with uptime of 3 seconds are dated 2026-12-25 00:02, read at 23:58 on the 24th. The live clock was correct (`System.Time` matched the Mac). Look at this in test 10.
- Every device announces itself on mDNS as "HomeYantric Device", so this one became "HomeYantric Device-2". The setup page asks for a Matter QR code on a non-Matter build and the console logs a 404.
- The owner set the household PIN on the setup page. The protected calls refuse without it.

Record the date, commit, who ran it and what was seen. Leave a test empty until it has been run. The owner decides on merging.
