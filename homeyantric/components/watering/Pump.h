#pragma once

namespace watering {
struct Status {
    bool running;
    unsigned elapsedSeconds;
};
constexpr unsigned maxRunSeconds = 30;
// Called from the HTTP server task. The bench profile has no GPIO output.
Status status();
Status command(bool on);
}
