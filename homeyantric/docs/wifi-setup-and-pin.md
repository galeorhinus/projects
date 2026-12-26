# Wi-Fi setup, household PIN and reset

Applies to bed, light and watering builds without Matter. Author: Claude, 2026-12-24, base `b42dd19`.

## Setting up a device

- A new device opens a setup network named after its chip, such as `HomeYantric-Gazom`, with a password of two words, such as `tulip-moss`. The name is the last four hex digits of the MAC written as a Proquint word. The password is random and picked once.
- Both are printed on the USB serial console at start, and in the app under **PIN, Clock & Label**, with a QR code to print.
- After setup the address is `http://homeyantric-gazom.local`. Devices set up on older firmware keep their old `homeyantric-NN` address.
- New Wi-Fi details are saved only after they work. If the saved Wi-Fi stays away, the device keeps trying, and it also opens its setup network.
- The setup page sends the phone's time zone. Older devices get it the first time someone opens the app.

## Button (GPIO 0)

| Action | Result |
| --- | --- |
| Press | Stops the bed. Does nothing on lights and watering. |
| Hold 3 s, LED turns yellow, let go | Opens Wi-Fi setup. Everything is kept, the current Wi-Fi too. A new household PIN can be set there. |

Setup opened this way closes after 10 minutes without a change. **Erase everything** is only in the app. It keeps a bed's position and travel limits, and a watering controller's hardware settings.

## Household PIN

- One PIN of 4 to 8 digits for all devices. Firmware updates, Wi-Fi changes, the watering hardware, the setup label, the pass list and erasing ask for it. Everyday controls do not.
- No device is in charge. Each keeps a full copy and exchanges it with the others, encrypted with a household key, at start, after a change and every 5 minutes.
- A device joins the others when the same PIN is typed on it. The PIN is held in RAM for 15 minutes for this.
- "Keep this phone signed in" gives the browser a pass. Passes can be cancelled one by one, and a new PIN ends them all.
- Five wrong tries lock PIN entry for a while on that device.
- Pages from other websites cannot send commands. Pages from another HomeYantric device, and programs that send no `Origin` header, can.

Limits:

- PINs and passes travel unencrypted inside the home Wi-Fi.
- For 15 minutes after a PIN is typed, a false device on the same Wi-Fi could pose as a HomeYantric device and be sent that PIN.
- Until a PIN is set, nothing asks for one, and the first person to set it wins.

## Calls for apps

| Call | Use |
| --- | --- |
| `GET /rpc/Device.Info` | Who are you: permanent `id`, name, room, type, address, firmware, sensors |
| `GET /rpc/System.Pin`, `POST {pin}` or `{pin,new}` | Is a PIN set; check it; change it |
| `GET /rpc/Home.Pass`, `POST {add}` or `{cancel}` | List, create and cancel passes |
| `GET /rpc/System.Time`, `POST {tz,name}` | Clock and POSIX time zone |
| `GET /rpc/System.Setup` | Setup network, password and address |
| `POST /reset_wifi`, `POST /rpc/System.Erase {confirm:"erase"}` | Open Wi-Fi setup; erase |

Send `X-HomeYantric-Pin` or `X-HomeYantric-Pass` with the protected calls. Devices announce themselves as `_homeyantric._tcp` with `id` and `api` in the TXT record.

## Updates

A firmware update is accepted once the device is on Wi-Fi and its web page is up. If that has not happened after 10 minutes, it returns to the previous firmware. Recovery from a crash at start also needs the new bootloader, which only a USB flash installs. The first update from older firmware has neither.

## Checked on 2026-12-24

- ESP-IDF 5.2.2, ESP32-S3 16 MB profile, compile only: bed 1,322,560 bytes, light 1,353,424, watering 1,272,160, in a 4,194,304-byte slot.
- `test/setup_logic/run.sh` 52 checks, `test/household/run.sh` 223 checks, `test/time_zone/run.sh` 400 zones: no failures. Six place names are left out of the time zone test, see the script.
- Setup page and app in headless Chromium against a simulated device. The household exchange between three processes on a PC.
- Not built: 4 MB ESP32 profiles (already over size on the baseline) and Matter.
- Nothing was flashed. No board was used.

## Board tests before merging

Use a spare ESP32-S3 first, then one bed or light. Steps for the Mac and what a bare board can test: [bare-board-test.md](bare-board-test.md).

- [ ] New board: the setup network and password match the console, and the QR code joins it on iPhone and Android.
- [ ] Wrong Wi-Fi password: the page says so, stays usable, and the right one then works.
- [ ] The success page shows the address, and it opens on the home Wi-Fi.
- [ ] Router off for 10 minutes, then on: the device reconnects by itself.
- [ ] Update from the current firmware over Wi-Fi: address, names, presets, position and travel limits are unchanged.
- [ ] Hold the button 3 s and let go: setup opens. Leave it for 10 minutes: the old Wi-Fi is back.
- [ ] Bed moving, press the button: it stops at once. Also stops when an update or restart starts.
- [ ] Two boards: set the PIN on one and type it on the other. A pass from one works on both, a cancelled one on neither.
- [ ] Forgotten PIN: hold the button, set a new one, and the second board takes it over.
- [ ] Clock and time zone are right after a restart.
- [ ] An update that cannot get on Wi-Fi goes back by itself after 10 minutes.
- [ ] Erase everything: the bed keeps its position and travel limits.
