from collections import defaultdict
from skidl import Pin, Part, Alias, SchLib, SKIDL, TEMPLATE

from skidl.pin import pin_types

SKIDL_lib_version = '0.0.1'

addressableWiring = SchLib(tool=SKIDL).add_parts(*[
        Part(**{ 'name':'Terminal', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Terminal'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'TerminalBlock:TerminalBlock_bornier-2_P5.08mm', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'SolderPad', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'SolderPad'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'Connector_PinHeader_2.54mm:PinHeader_1x01_P2.54mm_Vertical', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Header_22', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Header_22'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'Connector_PinHeader_2.54mm:PinHeader_1x22_P2.54mm_Vertical', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC),
            Pin(num='3',name='Pin_3',func=pin_types.UNSPEC),
            Pin(num='4',name='Pin_4',func=pin_types.UNSPEC),
            Pin(num='5',name='Pin_5',func=pin_types.UNSPEC),
            Pin(num='6',name='Pin_6',func=pin_types.UNSPEC),
            Pin(num='7',name='Pin_7',func=pin_types.UNSPEC),
            Pin(num='8',name='Pin_8',func=pin_types.UNSPEC),
            Pin(num='9',name='Pin_9',func=pin_types.UNSPEC),
            Pin(num='10',name='Pin_10',func=pin_types.UNSPEC),
            Pin(num='11',name='Pin_11',func=pin_types.UNSPEC),
            Pin(num='12',name='Pin_12',func=pin_types.UNSPEC),
            Pin(num='13',name='Pin_13',func=pin_types.UNSPEC),
            Pin(num='14',name='Pin_14',func=pin_types.UNSPEC),
            Pin(num='15',name='Pin_15',func=pin_types.UNSPEC),
            Pin(num='16',name='Pin_16',func=pin_types.UNSPEC),
            Pin(num='17',name='Pin_17',func=pin_types.UNSPEC),
            Pin(num='18',name='Pin_18',func=pin_types.UNSPEC),
            Pin(num='19',name='Pin_19',func=pin_types.UNSPEC),
            Pin(num='20',name='Pin_20',func=pin_types.UNSPEC),
            Pin(num='21',name='Pin_21',func=pin_types.UNSPEC),
            Pin(num='22',name='Pin_22',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Capacitor', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Capacitor'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'Capacitor_THT:CP_Radial_D10.0mm_P5.00mm', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'WS2812B', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'WS2812B'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'LED_THT:LED_D5.0mm-4', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='VDD',func=pin_types.UNSPEC),
            Pin(num='2',name='DOUT',func=pin_types.UNSPEC),
            Pin(num='3',name='VSS',func=pin_types.UNSPEC),
            Pin(num='4',name='DIN',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Resistor', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Resistor'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Terminal_3', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Terminal_3'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'TerminalBlock:TerminalBlock_bornier-3_P5.08mm', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC),
            Pin(num='3',name='Pin_3',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'MH', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'MH'}), 'ref_prefix':'U', 'fplist':None, 'footprint':'MountingHole:MountingHole_3.2mm_M3', 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Hole',func=pin_types.UNSPEC)] })])