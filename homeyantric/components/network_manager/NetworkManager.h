#pragma once
#include "esp_http_server.h"
#include "wifiProvisioning.h"

class NetworkManager {
public:
    void begin();
    bool startWebServer();  // true when the web page is up
    void startSntp();
    void startMdns();

private:
    httpd_handle_t server = NULL;
    
    void initSPIFFS();
};
