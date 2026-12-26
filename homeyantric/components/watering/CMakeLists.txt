idf_component_register(SRCS "Pump.cpp" "Hardware.cpp" "HardwareProfile.cpp" INCLUDE_DIRS "."
                    PRIV_REQUIRES esp_timer nvs_flash)
