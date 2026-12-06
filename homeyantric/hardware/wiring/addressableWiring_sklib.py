from collections import defaultdict
from skidl import Pin, Part, Alias, SchLib, SKIDL, TEMPLATE

from skidl.pin import pin_types

SKIDL_lib_version = '0.0.1'

addressableWiring = SchLib(tool=SKIDL).add_parts(*[
        Part(**{ 'name':'ESP32_S3', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'ESP32_S3'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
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
            Pin(num='22',name='Pin_22',func=pin_types.UNSPEC),
            Pin(num='23',name='Pin_23',func=pin_types.UNSPEC),
            Pin(num='24',name='Pin_24',func=pin_types.UNSPEC),
            Pin(num='25',name='Pin_25',func=pin_types.UNSPEC),
            Pin(num='26',name='Pin_26',func=pin_types.UNSPEC),
            Pin(num='27',name='Pin_27',func=pin_types.UNSPEC),
            Pin(num='28',name='Pin_28',func=pin_types.UNSPEC),
            Pin(num='29',name='Pin_29',func=pin_types.UNSPEC),
            Pin(num='30',name='Pin_30',func=pin_types.UNSPEC),
            Pin(num='31',name='Pin_31',func=pin_types.UNSPEC),
            Pin(num='32',name='Pin_32',func=pin_types.UNSPEC),
            Pin(num='33',name='Pin_33',func=pin_types.UNSPEC),
            Pin(num='34',name='Pin_34',func=pin_types.UNSPEC),
            Pin(num='35',name='Pin_35',func=pin_types.UNSPEC),
            Pin(num='36',name='Pin_36',func=pin_types.UNSPEC),
            Pin(num='37',name='Pin_37',func=pin_types.UNSPEC),
            Pin(num='38',name='Pin_38',func=pin_types.UNSPEC),
            Pin(num='39',name='Pin_39',func=pin_types.UNSPEC),
            Pin(num='40',name='Pin_40',func=pin_types.UNSPEC),
            Pin(num='41',name='Pin_41',func=pin_types.UNSPEC),
            Pin(num='42',name='Pin_42',func=pin_types.UNSPEC),
            Pin(num='43',name='Pin_43',func=pin_types.UNSPEC),
            Pin(num='44',name='Pin_44',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Conn_2', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Conn_2'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Conn_4', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Conn_4'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC),
            Pin(num='3',name='Pin_3',func=pin_types.UNSPEC),
            Pin(num='4',name='Pin_4',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Capacitor', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Capacitor'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'WS2812B', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'WS2812B'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='VDD',func=pin_types.UNSPEC),
            Pin(num='2',name='DOUT',func=pin_types.UNSPEC),
            Pin(num='3',name='VSS',func=pin_types.UNSPEC),
            Pin(num='4',name='DIN',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Resistor', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Resistor'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC)] }),
        Part(**{ 'name':'Conn_3', 'dest':TEMPLATE, 'tool':SKIDL, 'aliases':Alias({'Conn_3'}), 'ref_prefix':'U', 'fplist':None, 'footprint':None, 'keywords':None, 'description':'', 'datasheet':None, 'pins':[
            Pin(num='1',name='Pin_1',func=pin_types.UNSPEC),
            Pin(num='2',name='Pin_2',func=pin_types.UNSPEC),
            Pin(num='3',name='Pin_3',func=pin_types.UNSPEC)] })])