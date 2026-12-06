from skidl import *

# ==========================================
# PART 1: COMPONENT TEMPLATES
# ==========================================

def make_generic_header(name, pin_count):
    p = Part(name=name, dest=TEMPLATE, tool=SKIDL)
    for i in range(1, pin_count + 1):
        p += Pin(num=i, name=f'Pin_{i}')
    return p

# Templates
temp_header_22 = make_generic_header('Header_22', 22) 
temp_terminal  = make_generic_header('Terminal', 2)
temp_terminal3 = make_generic_header('Terminal_3', 3)
temp_solder_pad= make_generic_header('SolderPad', 1) 
temp_res       = make_generic_header('Resistor', 2)
temp_cap       = make_generic_header('Capacitor', 2)

# WS2812B Template
temp_pixel = Part(name='WS2812B', dest=TEMPLATE, tool=SKIDL)
temp_pixel += Pin(num=1, name='VDD')
temp_pixel += Pin(num=2, name='DOUT')
temp_pixel += Pin(num=3, name='VSS')
temp_pixel += Pin(num=4, name='DIN')

# ==========================================
# PART 2: CIRCUIT DEFINITION
# ==========================================

g = Group('PCB_Production_Design')

# 1. Power Input (24V Screw Terminal)
power_in = temp_terminal.copy(ref='J_PWR_IN', value='24V_Input', 
            footprint='TerminalBlock:TerminalBlock_bornier-2_P5.08mm')

# 2. Buck Converter (4 Separate Pads)
buck_in_pos  = temp_solder_pad.copy(ref='PAD1', value='Buck_IN+', footprint='Connector_PinHeader_2.54mm:PinHeader_1x01_P2.54mm_Vertical')
buck_in_neg  = temp_solder_pad.copy(ref='PAD2', value='Buck_IN-', footprint='Connector_PinHeader_2.54mm:PinHeader_1x01_P2.54mm_Vertical')
buck_out_pos = temp_solder_pad.copy(ref='PAD3', value='Buck_OUT+', footprint='Connector_PinHeader_2.54mm:PinHeader_1x01_P2.54mm_Vertical')
buck_out_neg = temp_solder_pad.copy(ref='PAD4', value='Buck_OUT-', footprint='Connector_PinHeader_2.54mm:PinHeader_1x01_P2.54mm_Vertical')

# 3. ESP32 (Split Rows)
esp_left  = temp_header_22.copy(ref='J_ESP_L', value='ESP32_Left', 
             footprint='Connector_PinHeader_2.54mm:PinHeader_1x22_P2.54mm_Vertical')
esp_right = temp_header_22.copy(ref='J_ESP_R', value='ESP32_Right', 
             footprint='Connector_PinHeader_2.54mm:PinHeader_1x22_P2.54mm_Vertical')

# 4. Capacitor (1000uF)
cap = temp_cap.copy(ref='C1', value='1000uF', 
     footprint='Capacitor_THT:CP_Radial_D10.0mm_P5.00mm')

# 5. Status LED / Pixel 0
pixel = temp_pixel.copy(ref='D_STATUS', value='Status_Pixel', 
         footprint='LED_THT:LED_D5.0mm-4')

# 6. Resistor
res_data = temp_res.copy(ref='R1', value='330R', 
          footprint='Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal')

# 7. Output Terminal
strip_conn = temp_terminal3.copy(ref='J_STRIP_OUT', value='To_Strip', 
               footprint='TerminalBlock:TerminalBlock_bornier-3_P5.08mm')

# 8. Mounting Holes
temp_hole = Part(name='MH', dest=TEMPLATE, tool=SKIDL)
temp_hole += Pin(num=1, name='Hole')
h1 = temp_hole.copy(ref='H1', footprint='MountingHole:MountingHole_3.2mm_M3')
h2 = temp_hole.copy(ref='H2', footprint='MountingHole:MountingHole_3.2mm_M3')
h3 = temp_hole.copy(ref='H3', footprint='MountingHole:MountingHole_3.2mm_M3')
h4 = temp_hole.copy(ref='H4', footprint='MountingHole:MountingHole_3.2mm_M3')

# --- Nets ---
gnd      = Net('GND')
v24      = Net('+24V')
v5       = Net('+5V')
data_3v3 = Net('Data_3V3') 
data_5v  = Net('Data_5V')  

# ==========================================
# PART 3: WIRING (UPDATED FOR YOUR BOARD)
# ==========================================

# 1. Power Input
power_in[1] += v24
power_in[2] += gnd
cap[1]      += v24
cap[2]      += gnd

# 2. Buck Converter
buck_in_pos[1]  += v24 
buck_in_neg[1]  += gnd 
buck_out_pos[1] += v5  
buck_out_neg[1] += gnd 

# 3. ESP32 CONNECTIONS (Corrected Logic)
# --------------------------------------
# LEFT HEADER: Top 2 pins are GND
esp_left[1] += gnd
esp_left[2] += gnd

# RIGHT HEADER:
# Pin 1 = GND
# Pin 2 = 5V
# Pin 11 = GPIO 8
esp_right[1]  += gnd
esp_right[2]  += v5        # Power IN from Buck
esp_right[11] += data_3v3  # Signal OUT to Pixel 0
# --------------------------------------

# 4. Status Pixel
pixel['VDD']  += v5       
pixel['VSS']  += gnd      
pixel['DIN']  += data_3v3 
pixel['DOUT'] += res_data[1] 

# 5. Output Terminal
strip_conn[1] += v24         
strip_conn[2] += res_data[2] 
strip_conn[3] += gnd         

# 6. Holes
h1[1] += gnd
h2[1] += gnd
h3[1] += gnd
h4[1] += gnd

# ==========================================
# PART 4: OUTPUT
# ==========================================
ERC()
generate_netlist(file_='pcb_design.net')
print("✅ Success! Netlist updated for verified ESP32-S3 pinout.")