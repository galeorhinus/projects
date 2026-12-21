idf_component_register(
    SRCS "../../valve-commission/main/bench.c" "../../valve-commission/main/model.c" "weigh.c"
    INCLUDE_DIRS "." "../../valve-commission/main"
    PRIV_REQUIRES as5600 hx711 driver esp_timer nvs_flash)
# Turns on the weighing hooks in bench.c; without it bench.c is VC2.
target_compile_definitions(${COMPONENT_LIB} PRIVATE VC3=1)
