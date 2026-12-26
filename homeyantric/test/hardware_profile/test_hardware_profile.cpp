#include <cstdio>
#include <cstring>
#include <set>
#include <string>

#include "Hardware.h"
#include "Pump.h"
#include "nvs.h"

using namespace watering;

static int checks, failures;
#define CHECK(x) (++checks, (x) ? void() : (++failures, void(printf("line %d: %s\n", __LINE__, #x))))

// ---- Stand-ins for the chip ----
static int64_t now_us = 1000000;
int64_t esp_timer_get_time() { return now_us; }
static std::string saved;
static bool writeFails;
esp_err_t nvs_open(const char *, int mode, nvs_handle_t *) {
    return mode == NVS_READONLY && saved.empty() ? ESP_ERR_NVS_NOT_FOUND : ESP_OK;
}
esp_err_t nvs_get_str(nvs_handle_t, const char *, char *out, size_t *len) {
    if (saved.size() + 1 > *len) return ESP_ERR_NVS_INVALID_LENGTH;
    memcpy(out, saved.c_str(), saved.size() + 1);
    return ESP_OK;
}
esp_err_t nvs_set_str(nvs_handle_t, const char *, const char *text) {
    if (writeFails) return ESP_FAIL;
    saved = text;
    return ESP_OK;
}
esp_err_t nvs_commit(nvs_handle_t) { return ESP_OK; }
void nvs_close(nvs_handle_t) {}
const char *esp_err_to_name(esp_err_t) { return ""; }

static void boards() {
    for (const Board &b : kBoards) {
        CHECK(findBoard(b.id) == &b);
        // No pin twice, none the N16R8 module keeps for itself, and a pin exactly where a part can go.
        const Pins &p = b.pins;
        std::set<int> used;
        auto pin = [&](int n, bool wanted) {
            CHECK((n != kNoPin) == wanted);
            if (n == kNoPin) return;
            CHECK(used.insert(n).second);
            CHECK(n > 0 && n <= 48 && !(n >= 22 && n <= 37) && n != 19 && n != 20 && n != 43 && n != 44);
            CHECK(n != 3 && n != 45 && n != 46);
        };
        for (int n : {p.servo, p.pump, p.sda, p.scl}) pin(n, true);
        for (int n : {p.scaleData, p.scaleClock}) pin(n, b.parts & Scale);
        pin(p.flow, b.parts & Flow);
        pin(p.buzzer, b.parts & Buzzer);
        for (int n : {p.next, p.water, p.stop}) pin(n, b.parts & Buttons);
        for (int i = 0; i < kMaxSoil; ++i) pin(p.soil[i], i < b.soil);
    }
    CHECK(!findBoard(""));
    CHECK(!findBoard("PB-PPD"));
}

static void rules() {
    Profile p{"PB-PPD-R02", Valve::Geared, 3, Scale, 0};
    CHECK(!profileProblem(p));
    for (int n = -1; n <= 7; ++n) {
        p.outlets = n;
        CHECK(!profileProblem(p) == (n >= 1 && n <= 5));
    }
    p.valve = Valve::None;
    p.outlets = 2;
    CHECK(!strcmp(profileProblem(p), "outlets"));
    p.outlets = 1;
    CHECK(!profileProblem(p));
    p.parts = Buzzer;
    CHECK(!strcmp(profileProblem(p), "parts"));
    p.parts = 0;
    p.soil = 1;
    CHECK(!strcmp(profileProblem(p), "soil"));
    p.board = "PB-FHG-R02";
    CHECK(!profileProblem(p));
    p.soil = 4;
    CHECK(!strcmp(profileProblem(p), "soil"));
    p.board = "other";
    CHECK(!strcmp(profileProblem(p), "board"));
    CHECK(encoderDirection(Valve::Geared) == -1 && encoderDirection(Valve::Direct) == 1 && !encoderDirection(Valve::None));
}

static void savedForm() {
    for (const Board &b : kBoards)
        for (Valve v : {Valve::None, Valve::Geared, Valve::Direct})
            for (int parts = 0; parts < 32; ++parts)
                for (int outlets = 1; outlets <= 5; ++outlets) {
                    const Profile p{b.id, v, outlets, static_cast<uint8_t>(parts), b.soil};
                    Profile q;
                    const bool ok = parseProfile(formatProfile(p), &q);
                    CHECK(ok == !profileProblem(p));
                    if (ok) CHECK(q.board == p.board && q.valve == v && q.outlets == outlets && q.parts == parts && q.soil == b.soil);
                }
    const std::string good = "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;soil=0";
    Profile p;
    CHECK(parseProfile(good, &p));
    for (size_t n = 0; n < good.size(); ++n) CHECK(!parseProfile(good.substr(0, n), &p));
    for (const char *bad : {
             "v=2;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;soil=0",
             "v=1;board=PB-PPD-R09;valve=geared;outlets=3;parts=scale;soil=0",
             "v=1;board=PB-PPD-R02;valve=belt;outlets=3;parts=scale;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=6;parts=scale;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale,scale;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale,;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=lamp;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;soil=0;",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;soil=0;pump=2",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;soil=0;soil=0",
             "v=1;board=PB-PPD-R02;valve=geared;outlets=3;parts=scale;moist=0"})
        CHECK(!parseProfile(bad, &p));
}

static void lock() {
    Profile p;
    Pins pins;
    CHECK(!hardware(&p, &pins) && !strcmp(hardwareStatus(), "unset"));  // before loading
    CHECK(!command(true).running);
    loadHardware();
    CHECK(!strcmp(hardwareStatus(), "unset") && !command(true).running && !status().running);

    for (const std::string &text : {std::string("v=2;board=new"), std::string(500, 'x')}) {
        saved = text;
        loadHardware();
        CHECK(!strcmp(hardwareStatus(), "unknown") && !hardware(&p, &pins) && !command(true).running);
    }

    CHECK(!saveHardware({"PB-PPD-R02", Valve::Geared, 6, 0, 0}) && !hardware(nullptr));
    writeFails = true;
    CHECK(!saveHardware({"PB-PPD-R02", Valve::Geared, 5, 0, 0}) && !hardware(nullptr));
    writeFails = false;
    CHECK(saveHardware({"PB-PPD-R02", Valve::Geared, 5, Scale, 0}));
    CHECK(hardware(&p, &pins) && p.outlets == 5 && pins.scl == 47 && pins.scaleData == 5);
    CHECK(command(true).running);

    // A change stops a run, and a restart reads the same profile back.
    CHECK(saveHardware({"PB-FHG-R02", Valve::Direct, 3, Buzzer, 0}) && !status().running);
    loadHardware();
    CHECK(hardware(&p, &pins) && p.board == "PB-FHG-R02" && p.outlets == 3 && pins.scl == 2 && pins.buzzer == 5);

    CHECK(command(true).running);
    now_us += 29999999;
    CHECK(status().running);
    CHECK(command(true).running);  // does not extend the run
    now_us += 1;
    CHECK(!status().running);
    CHECK(command(true).running && !command(false).running);
}

int main() {
    boards();
    rules();
    savedForm();
    lock();
    printf("%d checks, %d failures\n", checks, failures);
    return failures != 0;
}
