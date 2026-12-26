# Bed looks, the + Save button and lost connection

Claude, 2026-12-25. Based on `d1df6b5c` (pull request 7). Compiled and tested against a simulated
bed in a browser. **Nothing has been flashed or run on a bed yet.**

## Looks

Settings > Look & Feel on the bed page now offers three looks. Each phone keeps its own choice
(`bedLook` in local storage); a phone that has never chosen gets Circular Minimal.

| Look | What it is | Drawn by |
| --- | --- | --- |
| Circular Minimal | The look that was there before | `index.html`, `bed-visualizer.js`, `style-c` |
| Bedroom | A sleeper seen from the side; drag either end of the bed to set a position | `bed-looks.js` |
| Turntable | The bed in 3D; swipe to turn it | `bed-looks.js` |

Olive Outline and Classic are no longer offered for the bed. Lights and watering still use them:
their choice stays in `uiStyle`, and `style-a` and `style-b` are untouched in `style.css`.

Bedroom and Turntable load a font from Google when the phone is online and use a built-in one otherwise.

## Bed commands (`/rpc/Bed.Command`)

Existing commands and replies keep working. New:

| Command | Fields | Does |
| --- | --- | --- |
| `MOVE_TO` | `head`, `foot` in seconds | Goes to a position, kept inside the travel limits, and stops there |
| `SAVE_P3` | `label`, `symbol` | Stores the current position in the user's own button |
| `P3` | | Goes to that position; does nothing while the button is empty |
| `RESET_P3` | | Empties the button |

Changed: `RESET_<slot>_POS` and `RESET_<slot>_LABEL` now restore the defaults. Before, they wrote to
names nothing reads, so Reset had no effect. `RESET_<slot>` does both.

`Bed.Status` adds `p3_head`, `p3_foot`, `p3_label` (empty while the button is empty), `p3_sym`, and
`activePreset`: the command whose position the bed is driving to, or empty. The preset table is
`components/bed_control/BedPresets.h`.

P1 and P2 start as Work (head 22 s, foot 14 s) and TV (head 16 s, foot 25 s) on a bed set up fresh. A bed
already in use keeps its own names and positions until someone presses Reset. **Both positions are guesses.**

## Lost connection

When `Bed.Status` has not answered for 5 seconds, all three looks say "Can't reach the bed" and show
the last position seen. The buttons and settings are off; only the device tabs work. The page keeps
trying every second and comes back by itself. This replaces the LIVE badge on the bed page.

## To test on the bed

Watch the bed, with the wired remote in reach.

- [ ] Each preset goes to the position the picture shows, and stops by itself.
- [ ] Head, All and Foot: a tap keeps going until Stop or the end; a hold stops on release.
- [ ] All down with one part higher than the other: both reach the bottom.
- [ ] Bedroom: drag each end; the bed stops where it was set. Touch a handle while the bed moves: it stops.
- [ ] Work and TV are comfortable. If not, correct them in `BedPresets.h` and `PRESET_DEFAULTS` in `app.js`.
- [ ] + Save in each look; restart the bed; the button is still there. Empty it in Settings > Presets.
- [ ] Settings > Presets > Reset restores a changed name and position.
- [ ] Move with the wired remote: the page follows.
- [ ] Unplug the bed: the page says so within about 5 seconds, the tabs work, and it recovers.
- [ ] Two phones with different looks name the same target while a preset runs.
- [ ] Turntable turns and moves smoothly on the phones in use.

## Known limits

- The 4 MB `bed_wrover` build was already too large for its app space (issue 1). These looks add about
  20 KB. The S3 build has room.
- Old browsers without `inert` show the lost-connection card but do not lock the buttons under it.
