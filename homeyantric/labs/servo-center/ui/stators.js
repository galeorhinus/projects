// Shaft-down rotor prediction and physical holes are independent of servo PWM.
const Stators=(()=>{
  const normalize=a=>((a%360)+360)%360;
  const base={id:'Universal',revision:'Nominal',count:3,idle:0,manual:null,cad:null,
    direction:null,phase:0,reserve:null,status:'Unverified',notes:'Equal logical spacing; not a mechanical validation.'};
  const presets=[base,{...base,id:'D-001 R10',revision:'v7.0q',cad:[80,160,240],status:'Historical experiment',
    notes:'Servo 1: outlet 1 ~910–920 µs; outlet 2 inaccessible in observed sweep; outlet 3 ~2438 µs. Angular convention unresolved.'},
    {...base,id:'D-001 R11',revision:'v7.0r',cad:[50,330,250],manual:[70,150,230],reserve:10,direction:-1,phase:120,status:'Provisional',
    notes:'Shaft-down CAD = normalize(120° − logical). Servo 1 predictions only: ~1143, 1753, 2362 µs. Not measured or used to command motion.'}];
  function validate(s){
    const num=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
    if(!s || typeof s.id!=='string'||!s.id.trim()||!Number.isInteger(s.count)||!num(s.count,1,6)||
      !num(s.idle,0,240)||![null,1,-1].includes(s.direction)||!Number.isFinite(s.phase)||
      !(s.reserve===null||num(s.reserve,0,240))||['notes','revision','status'].some(k=>typeof s[k]!=='string'))
      throw Error('Invalid stator fields. Check identifier, count, angles and convention.');
    for(const [v,max] of [[s.manual,240],[s.cad,360]]) if(v!==null && (!Array.isArray(v)||v.length!==s.count||
      v.some(x=>!(v===s.cad && x===null)&&!num(x,0,max))))throw Error('Provide one valid angle per outlet, or null for automatic/unknown.');
    return s;
  }
  function rows(s){
    validate(s);
    return Array.from({length:s.count+1},(_,k)=>{
      const angle=k?(s.manual?.[k-1]??240*k/s.count):s.idle;
      return {k,angle,hole:k?s.cad?.[k-1]??null:null,predicted:s.direction===null?null:normalize(s.phase+s.direction*angle)};
    });
  }
  return {presets,validate,rows};
})();
if(typeof module!=='undefined')module.exports=Stators;
