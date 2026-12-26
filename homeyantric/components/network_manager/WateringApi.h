#pragma once
#include "esp_http_server.h"

// /rpc/Watering.Hardware: which board, valve, outlets and parts this controller has.
void registerWateringHardware(httpd_handle_t server);
