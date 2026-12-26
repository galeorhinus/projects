#pragma once

#include <string>
#include "esp_err.h"

// Called from the setup task each time the device gets an address.
typedef void (*wifiProvisioningSuccessCb)(const char* sta_ip);

typedef struct {
    wifiProvisioningSuccessCb onSuccess;
} wifiProvisioningConfig;

// Joins the saved Wi-Fi, or opens the setup network when there is none, when it cannot be
// reached at start, or when device::requestSetup was called before the restart.
esp_err_t wifiProvisioningStart(const wifiProvisioningConfig *config);
void wifiProvisioningCloseAp(void);
const char* wifiProvisioningGetHostname(void);
std::string wifiProvisioningGetSsid(void);
bool wifiProvisioningIsSetupOpen(void);
