idf_component_register(SRCS "wifiProvisioning.cpp" "SetupLogic.cpp" "DeviceSettings.cpp"
                         "Household.cpp" "HouseholdDevice.cpp"
                    INCLUDE_DIRS "include"
                    EMBED_TXTFILES "provisioning.html" "styles.css"
                    REQUIRES
                        esp_wifi 
                        esp_http_server 
                        nvs_flash 
                        mdns 
                        json
                        mbedtls
                        esp_netif 
                        esp_event 
                        lwip 
                        esp_timer
                        esp_system 
                        board_config
                        matter
                        freertos)
