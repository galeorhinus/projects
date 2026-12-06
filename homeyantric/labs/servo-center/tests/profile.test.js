'use strict';
const assert=require('assert');
const C=require('../ui/profile');
function sample(direction=1) {
  return Object.assign(C.blank(),{
    schema_version:1,assembly_id:'fixture',safe_min_us:500,safe_max_us:2500,pulse_direction:direction,
    measured_us:direction===1?[700,1000,1480,1770,2200]:[2200,1770,1480,1000,700]
  });
}
function check(name,test) {test(); console.log('PASS',name);}
check('piecewise increasing and decreasing mappings, all knots and endpoint rejection',()=>{
  for(const dir of [1,-1]){
    const p=sample(dir);
    C.angles.forEach((a,i)=>assert.strictEqual(C.interpolate(p,a),p.measured_us[i]));
    for(let i=0;i<4;i++) assert.strictEqual(C.interpolate(p,60*i+30),Math.round((p.measured_us[i]+p.measured_us[i+1])/2));
    for(const angle of [-1,241,NaN,Infinity,'60']) assert.throws(()=>C.interpolate(p,angle));
  }
  assert.strictEqual(C.interpolate(sample(),80),1160);
  assert.strictEqual(C.interpolate(sample(-1),80),1673);
});
check('invalid tables block production, interpolation and exports',()=>{
  for(const change of [
    p=>p.measured_us[4]=null,p=>p.measured_us[3]=1480,p=>p.measured_us[4]=1650,
    p=>p.measured_us[0]=499,p=>p.measured_us[0]=700.5,p=>p.measured_us.reverse(),
    p=>p.safe_max_us=p.safe_min_us,p=>p.reverse_us[2]=3000,p=>p.assembly_id=' ',
    p=>p.logical_angles[1]=59,p=>p.pulse_direction=null,p=>p.schema_version=9
  ]){
    const p=sample();change(p);
    for(const fn of [C.validate,C.production,C.header,C.csv])assert.throws(()=>fn(p));
    assert.throws(()=>C.interpolate(p,0));
  }
});
check('idle and outlet grids for one through six outlets',()=>{
  for(let n=1;n<=6;n++){
    const rows=C.outlets(sample(),n);
    assert.strictEqual(rows.length,n+1);
    rows.forEach((r,k)=>{assert.strictEqual(r.k,k);assert.strictEqual(r.angle,k*240/n);assert.strictEqual(r.pulse,C.interpolate(sample(),r.angle));});
  }
  assert.deepStrictEqual(C.outlets(sample(),3).map(r=>r.angle),[0,80,160,240]);
  for(const n of [0,7,2.5,NaN])assert.throws(()=>C.outlets(sample(),n));
});
check('reverse measurement uses local signed slope without changing primary PWM',()=>{
  const p=sample(-1);p.reverse_us[2]=1500;
  assert.deepStrictEqual(C.difference(p,2),{us:20,deg:20/((1480-1770)/60)});
  assert.strictEqual(C.interpolate(p,120),1480);
});
check('partial interpolation offers estimates only within measured span',()=>{
  const p=sample();p.measured_us=[null,1100,null,1700,null];
  assert.strictEqual(C.estimate(p,2),1400);assert.strictEqual(C.estimate(p,4),null);
  assert.throws(()=>C.outlets(p,3));assert.doesNotThrow(()=>C.shape(p));
});
check('completed JSON round-trip and firmware arrays',()=>{
  const p=sample();assert.throws(()=>C.production(p));
  p.calibrated_at=new Date().toISOString();C.production(p);
  const q=C.importProfile(JSON.parse(JSON.stringify(p)));
  assert.deepStrictEqual(p,q);assert(C.header(p).includes('{700, 1000, 1480, 1770, 2200}'));
  assert.strictEqual(C.csv(p).trim().split('\n').length,6);
  delete q.reverse_us;delete q.servo_model;assert.deepStrictEqual(C.importProfile(q).reverse_us,[null,null,null,null,null]);
  p.calibrated_at='1';assert.throws(()=>C.importProfile(p));
});

check('directional profiles use unrounded means and inverse piecewise mapping',()=>{
  const p={...C.blank(),assembly_id:'Servo 1',pulse_direction:1,
    measured_us:[691,1096,1536,1956,2393],reverse_us:[691,1096,1531,1956,2393]};
  assert.strictEqual(C.knot(p,2),1533.5);
  assert.strictEqual(C.interpolate(p,150),1745);
  assert.strictEqual(C.logicalAt(p,1533.5),120);
  assert.strictEqual(C.logicalAt(p,600),null);
  p.reverse_us[0]=null;assert.throws(()=>C.interpolate(p,60));
});
