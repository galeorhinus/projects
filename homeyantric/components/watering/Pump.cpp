#include "Pump.h"
#include "Hardware.h"
#include "esp_timer.h"

namespace watering {
static constexpr int64_t runUs = maxRunSeconds * 1000000LL;
static int64_t deadlineUs = 0;

static Status snapshot(int64_t now) {
    if (now >= deadlineUs) return {false, 0};
    return {true, static_cast<unsigned>((runUs - (deadlineUs - now)) / 1000000)};
}

Status status() {
    return snapshot(esp_timer_get_time());
}

Status command(bool on) {
    const auto now = esp_timer_get_time();
    if (!on || !hardware(nullptr)) deadlineUs = 0;
    else if (now >= deadlineUs) deadlineUs = now + runUs;
    return snapshot(now);
}
}
