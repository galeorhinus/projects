cmake_minimum_required(VERSION 3.16)
# VC3: one bench firmware for the integrated controller board (PB-PPD-R02):
# VC2 valve commissioning + pump (shared source in ../valve-commission/main)
# and WT1 weighing (weigh.c, HX711 driver from ../weight-test). The standalone
# VC2 and WT1 projects are unchanged and still build on their own.
set(COMPONENTS main)
set(EXTRA_COMPONENT_DIRS ../encoder-test/components/as5600 ../weight-test/components/hx711)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(bench_vc3)
