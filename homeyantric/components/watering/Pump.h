#pragma once

namespace watering {
struct Status {
    bool running;
    unsigned elapsedSeconds;
};
constexpr unsigned maxRunSeconds = 30;
// Called from the HTTP server task. The bench profile has no GPIO output.
Status status();
// Start does nothing until this controller has a hardware profile (Hardware.h). Stop always works.
Status command(bool on);
}
