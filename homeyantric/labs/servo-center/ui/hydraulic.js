/* Diagnostic calculations only: no serial transport, persistence or actuation. */
const Hydraulic=(()=>{
  const empty=()=>({angles:{},phase:null,direction:null,reserve:null});
  const norm=x=>((x%360)+360)%360;
  function target(s,k,o) {
    const row=Stators.rows(s)[k];
    if(!row) throw Error('Choose a valid outlet.');
    const direction=o.direction??s.direction, phase=o.phase??s.phase;
    let angle=row.angle;
    if(o.phase!==null || o.direction!==null) {
      if(row.hole!==null && direction!==null) angle=norm((row.hole-phase)*direction);
    }
    angle=o.angles[k]??angle;
    const reserve=o.reserve??s.reserve??0;
    return {...row,nominal:row.angle,angle,predicted:direction===null?null:norm(phase+direction*angle),
      allowed:Number.isFinite(angle)&&angle>=0&&angle<=240-reserve};
  }
  function margin(p,value) {
    const ends=[Calibration.knot(p,0),Calibration.knot(p,4)].sort((a,b)=>a-b);
    return Math.min(value-ends[0],ends[1]-value);
  }
  function observation(p,s,k,o,state,approach,notes){
    const t=target(s,k,o), a=Calibration.logicalAt(p,state.pulse);
    if(!state.on || a===null || !t.allowed || a>240-(o.reserve??s.reserve??0))
      throw Error('Reading outside the calibrated test range.');
    const nominal=Calibration.interpolate(p,t.nominal),calc=Calibration.interpolate(p,t.angle);
    return {timestamp:new Date().toISOString(),assembly:p.assembly_id,stator:s.id,revision:s.revision,outlet:k,
      nominal_deg:t.nominal,target_deg:t.angle,hole_cad_deg:t.hole,predicted_cad_deg:t.predicted,
      nominal_us:nominal,calculated_us:calc,commanded_us:state.target,aligned_us:state.pulse,
      estimated_deg:a,deviation_deg:a-t.nominal,deviation_us:state.pulse-nominal,
      margin_us:margin(p,state.pulse),approach,overrides:structuredClone(o),notes,
      calibration_curve:Calibration.angles.map((_,i)=>Calibration.knot(p,i)),stator_snapshot:structuredClone(s)};
  }
  function groups(records){
    const map=new Map();
    for(const r of records){
      const key=JSON.stringify([r.assembly,r.stator_snapshot,r.outlet,r.approach,r.overrides,r.calibration_curve]);
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(r);
    }
    return Array.from(map.values(),rs=>{
      const us=rs.map(r=>r.aligned_us);
      return {first:rs[0],n:rs.length,mean:us.reduce((a,b)=>a+b)/rs.length,
        error:rs.reduce((a,r)=>a+r.deviation_deg,0)/rs.length,
        spread:Math.max(...us)-Math.min(...us),margin:Math.min(...rs.map(r=>r.margin_us))};
    });
  }
  return {empty,target,observation,groups,margin};
})();
if(typeof module!=='undefined')module.exports=Hydraulic;
