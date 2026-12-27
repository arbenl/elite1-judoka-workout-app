// Pure programming engine. No DOM, no storage. Tested by test.js.
{
const {X, S, M, std} = LIB;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), r5=v=>Math.max(5,Math.round(v/5)*5);
const AREAS=['legs','back','push','core','grip'];
const CAP=60, FLOOR=45;
const e1=(w,r)=>r<=1?w:w*(1+r/30);            // Epley
const fromOne=(one,r)=>r<=1?one:one/(1+r/30);

const C={ // six-step waves, stretched to the block length
  build:{pct:[.70,.73,.76,.78,.80,.82],sets:[4,4,5,5,5,5],reps:[6,6,5,5,4,4],keep:[.68,.70,.72,.73,.75,.76],ks:3,kr:5,oly:[.66,.69,.72,.75,.77,.79],or:2,fr:[.55,.6,.65,.7,.7,.75]},
  peak:{pct:[.80,.82,.84,.86,.88,.90],sets:[5,5,5,4,4,4],reps:[3,3,3,3,3,2],keep:[.75,.77,.78,.80,.82,.83],ks:3,kr:3,oly:[.76,.79,.82,.85,.87,.90],or:1,fr:[.7,.75,.75,.8,.8,.85]},
  engine:{pct:[.76,.77,.78,.79,.80,.80],sets:[3,3,3,3,3,3],reps:[4,4,3,3,3,3],keep:[.74,.74,.75,.75,.76,.76],ks:3,kr:3,oly:[.70,.71,.72,.73,.74,.75],or:2,fr:[.55,.6,.65,.65,.7,.7]}
};
const BLOCK={build:'Build',peak:'Peak',engine:'Conditioning'};
const at=(arr,x)=>{const i=clamp(x,0,5),a=Math.floor(i),b=Math.min(5,a+1);return arr[a]+(arr[b]-arr[a])*(i-a)};
const pick=(arr,x)=>arr[clamp(Math.round(x),0,5)];

/* ---------- goals ---------- */
const goal=(id,bw)=>{const s=std[id];return s.bw?[s.lo*bw,s.hi*bw]:[s.lo,s.hi]};
// Profile stores one-rep maxes for loads; the standard may be a 3RM.
const shown=(id,p)=>{const s=std[id],v=p.v[id];return v==null?null:s.kind==='load'?fromOne(v,s.rm):v};
const ratio=(id,p)=>{const v=shown(id,p);return v==null?null:v/goal(id,p.bw)[0]};

/* ---------- timing ---------- */
const itemSec=it=>{const x=X[it.id];if(it.sec)return it.sec*(x?.side?2:1);return (it.reps||0)*(x?.s||3)*(x?.side?2:1)};
function blockMin(b){
  if(b.min)return b.min;
  if(b.kind==='cond')return b.rounds*(b.work+b.off)/60+1;
  const w=b.items.reduce((t,i)=>t+itemSec(i)+10,0);
  return (b.rounds*w+(b.rounds-1)*b.rest+(b.ramp||0)*60+45)/60;
}
const sessionMin=s=>Math.round(s.blocks.reduce((t,b)=>t+blockMin(b),0));

/* ---------- session building ---------- */
function build(ctx){
  const {p,block,x,vol,condAdj=0,lift={},focus,areas=[],wk,base,lv={}}=ctx, c=C[block];
  const F=id=>focus.includes(id), over=Math.max(0,x-5)*.02;
  const load=(id,pct)=>{const e=X[id];return e.ref?r5((p.v[e.ref]||100)*e.k*pct*(lift[e.ref]||1)):undefined};
  const it=(id,o={})=>{const e=X[id],r={id,...o};if(e.t==='load')r.load=load(id,o.pct||.7);return r};
  const main=id=>{
    const f=F(id), pct=Math.min(.92,at(f?c.pct:c.keep,x)+(f?over:over/2));
    return {rounds:Math.max(2,(f?pick(c.sets,x):c.ks)+(f?clamp(vol,-2,1):Math.min(0,vol))),item:it(id,{reps:f?pick(c.reps,x):c.kr,pct:+pct.toFixed(3),main:1})};
  };
  const oly=(id,ref,reps)=>it(id,{reps,pct:Math.min(.93,at(c.oly,x)+over)});
  const reps=(id,m=1)=>{const s=X[id].std;return it(id,{reps:Math.max(2,Math.round((p.v[s]||6)*pick(c.fr,x)*(lift[s]||1)*m))})};
  const acc=(n=3)=>clamp(n+vol,2,4), up=(a,b)=>Math.round(a+(b-a)*clamp(x,0,5)/5);
  const plankSec=()=>Math.min(180,Math.round((p.v.pl||60)*(F('pl')?.6:.45)*(1+.06*clamp(x,0,6))/5)*5);
  const sup=(label,rounds,items,rest=75)=>({label,kind:items.length>1?'superset':'straight',rounds,items,rest});
  const giant=(items)=>({label:'Core circuit',kind:'giant',rounds:clamp(3+Math.min(0,vol),2,4),items,rest:25});
  const strong=(id,partner,rest)=>{const m=main(id);return {label:`${X[id].n}${F(id)?', this cycle’s focus':''}`,kind:'superset',rounds:m.rounds,items:[m.item,partner],rest:rest||(block==='peak'?135:110),ramp:4}};
  const pace=f=>{const v=(p.v.cp||2400)/720*f;return s=>Math.round(s/v)};
  const mmss=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`;
  const cond=(label,rounds,work,off,how)=>({label,kind:'cond',items:[],rounds:Math.max(2,rounds+condAdj+(vol<0?-1:0)),work,off,how});
  const run=(m,f,n,off)=>{const t=pace(f)(m);return cond('Run intervals',n,t,off,`Run ${m} m in about ${mmss(t)}, then walk ${mmss(off)}.`)};
  const jump=block==='peak'?'depth':'boxjump';
  const kneeOk=!areas.includes('legs');
  const three=ctx.count===3, two=ctx.count===2;

  const D1main=F('fs')&&!F('bs')&&(three||two)?'fs':'bs';
  let D3main='dl';
  if((three||two)&&!F('dl')){const other=D1main==='bs'?'fs':'bs';D3main=wk%2?'dl':other}
  const core={
    build:[[it('hollow',{sec:up(25,45)}),it('kneeraise',{reps:up(8,14)}),it('pallof',{reps:up(8,12)})],
           [it('plank',{sec:plankSec()}),it('sideplank',{sec:up(25,40)}),it('neck',{sec:40})],
           [it('abwheel',{reps:up(6,10)}),it('copen',{sec:up(15,30)}),it('russian',{reps:up(20,30)})],
           [it('plank',{sec:plankSec()}),it('vup',{reps:up(10,16)}),it('carry',{reps:30,pct:.9})]],
    peak:[[it('legraise',{reps:up(6,12)}),it('landmine',{reps:up(6,10)}),it('backext',{reps:12})],
          [it('plank',{sec:plankSec()}),it('getup',{reps:1,pct:1}),it('neck',{sec:40})],
          [it('abwheel',{reps:up(8,14)}),it('copen',{sec:up(25,40)}),it('hollowrock',{reps:up(12,24)})],
          [it('plank',{sec:plankSec()}),it('legraise',{reps:up(6,10)}),it('carry',{reps:30,pct:1.05})]]
  }[block==='peak'?'peak':'build'];

  const base1=(id,txt,min)=>({label:`Baseline: ${std[id].n}`,kind:'test',rounds:1,items:[],std:id,min,how:txt});
  let out;
  if(block==='engine'){
    const n=(a,b)=>Math.round(a+(b-a)*clamp(x,0,6)/6)+Math.max(0,vol);
    out=[
      {name:'Squat and bike',tag:'Lower',blocks:[strong(D1main,reps('pullup')),giant(core[0]),cond('Assault bike repeats',n(12,20),30,30,'30 seconds hard, 30 seconds easy pedal. Pick a wattage you can repeat on the last round.')]},
      {name:'Press and tempo run',tag:'Upper',blocks:[strong('bn',reps('gichin')),giant(core[1]),run(800,at([.95,.96,.98,1,1.02,1.03],x),3+(x>=3?1:0)+Math.max(0,vol),110)]},
      {name:'Hinge and sprints',tag:'Power',blocks:[{label:'Power clean',kind:'straight',rounds:4,items:[oly('powerclean','pc',2)],rest:75,ramp:2},strong(D3main,reps('pushup',.8)),giant(core[2]),run(200,at([1.15,1.17,1.2,1.22,1.25,1.27],x),n(6,10),75)]},
      {name:'Match rounds',tag:'Engine',blocks:[strong('fs',reps('pushup')),giant(core[3]),cond('Match-length bike rounds',3+(x>=2.5?1:0)+Math.max(0,vol),240,105,'Four minutes, the length of a match. Settle for 3:00, then attack the last minute as if you are behind on the board.')]}
    ];
  }else{
    const isB=block==='build';
    out=[
      {name:'Squat and pull',tag:'Lower',blocks:[
        {label:'Snatch complex',kind:'complex',rounds:clamp((F('sn')?5:4)+Math.min(0,vol),3,5),items:isB?[oly('hangsnatch','sn',2),oly('ohs','sn',2)]:[oly('powersnatch','sn',1),oly('hangsnatch','sn',1)],rest:60},
        strong(D1main,it(kneeOk?jump:'facepull',{reps:kneeOk?3:12})),
        sup('Pull and single leg',acc(F('pu')?4:3),[reps('pullup'),it(isB?'bss':'revlunge',{reps:isB?8:6,pct:up(70,85)/100})],60),
        giant(core[0]),
        isB?cond('Assault bike sprints',6,20,40,'20 seconds hard, 40 seconds easy.'):cond('Assault bike power',6,10,50,'10 seconds flat out, 50 seconds easy. Chase peak watts.')]},
      {name:'Press and grip',tag:'Upper',blocks:[
        strong('bn',reps('gichin')),
        sup('Push and row',acc(F('ps')||F('gi')?4:3),[reps('pushup'),it(isB?'girow':'dbrow',{reps:isB?up(8,12):8,pct:.85})],60),
        sup('Rotation and shoulders',acc(2),[it('medball',{reps:5}),it(isB?'dbpress':'pushpress',{reps:isB?8:5,pct:isB?.75:.78})],50),
        giant(core[1]),
        run(400,at(isB?[1,1.01,1.02,1.03,1.04,1.05]:[1.05,1.06,1.07,1.08,1.09,1.1],x),4,60)]},
      {name:'Clean and hinge',tag:'Power',blocks:[
        {label:'Clean complex',kind:'complex',rounds:clamp((F('pc')?5:4)+Math.min(0,vol),3,5),items:isB?[oly('cleanpull','pc',1),oly('hangclean','pc',2)]:[oly('powerclean','pc',F('pc')?2:1)],rest:75,ramp:2},
        strong(D3main,it(kneeOk?'broad':'facepull',{reps:kneeOk?3:12})),
        sup('Hamstrings and grip',acc(2),[it(isB?'slrdl':'backext',{reps:8,pct:.8}),(F('pu')&&!two)?reps('pullup',.8):it('towelhang',{sec:up(20,40)})],50),
        giant(core[2]),
        cond('Hill sprints or sled pushes',5,12,60,'12 seconds up a hill or behind a sled, walk back down.')]},
      {name:'Front squat and engine',tag:'Engine',blocks:[
        strong('fs',it('facepull',{reps:15})),
        sup('Rep strength ladder',acc(3),[reps('gichin',.9),reps('pushup',.9)],50),
        giant(core[3]),
        isB?cond('Match-length bike rounds',3,240,90,'Four minutes, the length of a match. Steady for 3:00, hard for the last minute.')
           :run(800,at([.98,.99,1,1.01,1.02,1.03],x),3,100)]}
    ];
  }
  // A complex is done without putting the bar down, so every part uses the lightest part's load.
  for(const s of out)for(const b of s.blocks)if(b.kind==='complex'){const m=Math.min(...b.items.map(i=>i.load));for(const i of b.items)i.load=m}
  out=out.slice(0,ctx.count);
  if(base&&base.length){ // first-week baselines for untested standards, folded into the sessions
    const put=(i,id,txt,min,replCond)=>{if(!base.includes(id)||!out[i])return;const b=base1(id,txt,min),bl=out[i].blocks;if(replCond){bl.pop();bl.push(b)}else bl.unshift(b)};
    put(0,'bj','Three jumps from two feet. Measure from the start line to your back heel. Log the best.',4);
    put(1,'gi','One strict set to technical failure, gi over the bar.',4);
    put(ctx.count===4?3:ctx.count-1,'cp','Run as far as you can in 12 minutes on a track or measured route. Even pace beats a fast start.',14,true);
  }
  for(const s of out){
    if(areas.length)for(const b of s.blocks)if(b.items&&b.items.some(i=>X[i.id].a.some(a=>areas.includes(a)&&a!=='core'))){
      if(b.rounds>2&&b.kind!=='giant')b.rounds--; b.eased=1;
      for(const i of b.items)if(i.load&&X[i.id].a.some(a=>areas.includes(a)))i.load=r5(i.load*.95);
    }
    const hip=M.map(m=>({track:m.id,level:clamp(lv[m.id]||0,0,m.lv.length-1)}));
    const duo=s.tag==='Upper'?[hip[2],hip[3]]:[hip[0],s.tag==='Lower'?hip[3]:hip[1]];
    s.blocks.unshift({label:'Warm-up',kind:'warm',min:7,rounds:1,items:[],drills:duo,how:{Lower:'2 min easy bike, 10 squats, 10 band pull-aparts, 5 snap-down jumps.',Upper:'2 min easy bike, 10 scap pull-ups, 10 push-ups, 10 band pull-aparts.',Power:'2 min easy bike, 10 hip hinges, 5 tall cleans with the bar, 5 pogo jumps.',Engine:'2 min easy bike, 10 squats, 20 m of skips, 20 m of high knees.'}[s.tag]});
    fit(s,vol);
  }
  return out;
}
function fit(s){
  const t=()=>s.blocks.reduce((a,b)=>a+blockMin(b),0);
  const find=k=>s.blocks.filter(k);
  let g=60;
  while(t()>CAP&&g--){
    const cond=find(b=>b.kind==='cond'&&b.rounds>2)[0], acc=find(b=>b.kind==='superset'&&!b.ramp&&b.rounds>2).pop(), core=find(b=>b.kind==='giant'&&b.rounds>2)[0];
    const last=find(b=>b.kind==='superset'&&!b.ramp).pop(), main=find(b=>b.ramp&&b.rounds>3)[0];
    if(acc)acc.rounds--; else if(core)core.rounds--; else if(cond&&cond.rounds>3)cond.rounds--; else if(last)s.blocks.splice(s.blocks.indexOf(last),1); else if(cond)cond.rounds--; else if(main)main.rounds--; else break;
  }
  const gap=FLOOR-t();
  if(gap>0)s.blocks.push({label:'Mobility cool-down',kind:'warm',min:Math.max(3,Math.ceil(gap)),rounds:1,items:[],drills:[{track:'hip',level:s.blocks[0].drills?.[0]?.track==='hip'?s.blocks[0].drills[0].level:0}],how:'Slow nasal breathing. Stay in the long holds.'});
  s.min=Math.round(t());
}
function testWeek(p,lv={}){
  const how={bs:'Work up in triples: 50, 65, 75, 85, 92%, then two attempts. Log your best 3-rep weight.',bn:'Same ramp as the squat. Use a spotter. Log your best 3-rep weight.',dl:'Triples to 85%, then two attempts. Stop if your back rounds. Log your best 3-rep weight.',fs:'Singles from 80%, then three attempts. Log your best single.',pc:'Singles from 75%, up to four attempts.',sn:'Singles from 75%, up to four attempts. Two misses ends it.',vj:'Three jumps, full rest. Standing reach subtracted from the top touch.',bj:'Three jumps, start line to back heel.',pu:'One strict set from a dead hang.',gi:'One strict set, gi over the bar.',ps:'One set, chest to floor, no rest at the top.',pl:'Hold until the hips drop.',cp:'Rest 10 minutes first, then 12 minutes on a measured route. If your legs are flat, run it on a separate day this week.'};
  const min={bs:18,bn:18,dl:18,fs:18,pc:17,sn:17,vj:6,bj:5,pu:5,gi:5,ps:5,pl:8,cp:17};
  return [['Jumps, back squat, pull-ups','Lower',['vj','bj','bs','pu']],['Snatch, front squat, push-ups','Lower',['sn','fs','ps']],['Clean, bench, judogi chin-ups','Power',['pc','bn','gi']],['Deadlift, plank, Cooper run','Engine',['dl','pl','cp']]].map(([name,tag,ids])=>{
    const s={name,tag,test:true,blocks:[{label:'Warm-up',kind:'warm',min:7,rounds:1,items:[],drills:[{track:'hip',level:lv.hip||0},{track:'ankle',level:lv.ankle||0}],how:'Easy bike, then the first lift with an empty bar.'},...ids.map(id=>({label:std[id].n,kind:'test',rounds:1,items:[],std:id,min:min[id],how:how[id]}))]};
    fit(s);return s});
}

/* ---------- weekly auto-regulation ---------- */
const itemKey=(b,i)=>b+'.'+i;
function readLogs(week,logs){
  const r={done:0,rpe:null,lifts:{},best:{}};let rs=[];
  week.sessions.forEach((s,k)=>{const l=logs[k];if(!l)return;if(l.done)r.done++;if(l.done&&l.journal?.rpe)rs.push(+l.journal.rpe);
    s.blocks.forEach((b,bi)=>(b.items||[]).forEach((it,ii)=>{
      const x=X[it.id],sets=((l.sets||{})[itemKey(bi,ii)]||[]).filter(q=>q&&q.d);
      if(!sets.length)return;
      if(it.main&&x.ref){const miss=sets.filter(q=>+q.r<it.reps-1||(+q.w&&+q.w<it.load*.95)).length, beat=sets.filter(q=>+q.w>=it.load*1.02&&+q.r>=it.reps||+q.r>=it.reps+2&&+q.w>=it.load).length;
        r.lifts[x.ref]=miss>=2?-1:beat>=2?1:(r.lifts[x.ref]||0)}
      if(x.ref&&x.k===1)for(const q of sets)if(+q.w&&+q.r>=1&&+q.r<=6)r.best[x.ref]=Math.max(r.best[x.ref]||0,e1(+q.w,+q.r));
      if(x.std)for(const q of sets){const v=+(x.t==='sec'?q.r:q.r);if(v)r.best[x.std]=Math.max(r.best[x.std]||0,v)}
    }))});
  if(rs.length)r.rpe=rs.reduce((a,b)=>a+b,0)/rs.length;
  return r;
}
function autoAdjust(sv,week,logs){
  const L=readLogs(week,logs), n=week.sessions.length, why=[];
  let step=1,vol=week.vol||0,count=clamp(sv.days?.length||n,2,4),cond=0,ease=[];const lift={};
  if(sv.feel==='easy'){step=2;vol=clamp(vol+1,-1,2);why.push('Last week was easy, so loads move up two steps instead of one and the working sets go up.')}
  else if(sv.feel==='hard'){step=0;vol=clamp(Math.min(vol,0)-1,-2,0);why.push('Last week was too hard, so loads hold where they were and each session loses sets.')}
  else {vol=vol<0?vol+1:vol;why.push('Last week was challenging, which is the target, so loads move up one step.')}
  if(sv.feel==='easy'&&L.rpe>=8.5){why.shift();step=1;vol=week.vol||0;why.push(`Your sessions averaged ${L.rpe.toFixed(1)} effort, so I kept it to one step despite the easy rating.`)}
  if(sv.sore>=4){if(step>1){step=1;why.shift();why.push('Loads move up one step, not two, because you are still sore.')}vol=Math.min(vol,sv.sore>=5?-2:-1);why.push('Soreness is high, so volume comes down until you recover.')}
  if(sv.feel==='hard'&&sv.sore>=4&&count>3){count=3;why.push('Too hard and very sore together drops you to three sessions this week.')}
  if(L.done<n/2){why.shift();step=Math.min(step,0);vol=Math.min(vol,0);why.push(`You finished ${L.done} of ${n} sessions, so this week repeats those loads before moving on.`)}
  if(sv.areas?.length&&sv.sore>=3){ease=sv.areas.filter(a=>AREAS.includes(a));if(ease.length)why.push(`Lighter work for: ${ease.map(a=>AREA_N[a]).join(', ')}.`)}
  if(sv.mat>=4){cond=-1;why.push(`${sv.mat} mat sessions already cover a lot of conditioning, so the finishers are shorter.`)}
  for(const k in L.lifts){if(L.lifts[k]<0){lift[k]=-.05;why.push(`${std[k].n}: missed reps, so it drops 5%.`)}else if(L.lifts[k]>0&&step>0){lift[k]=.025;why.push(`${std[k].n}: you beat the target, so it gets an extra 2.5%.`)}}
  return {source:'rules',step,vol,count,cond,ease,lift,swaps:[],why};
}
const AREA_N={legs:'legs',back:'back',push:'chest and shoulders',core:'core',grip:'grip and forearms'};
// Claude's reply is untrusted: keep only known fields inside safe limits.
function clampAdj(a,rules){
  const num=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==null&&v!==''?clamp(+v,lo,hi):d, o={...rules,source:'coach'};
  a=a&&typeof a==='object'?a:{};
  o.step=num(a.step,0,2,rules.step);o.vol=Math.round(num(a.vol,-2,2,rules.vol));o.cond=Math.round(num(a.cond,-2,1,rules.cond));
  o.count=Math.round(num(a.count,2,rules.count,rules.count));
  o.ease=Array.isArray(a.ease)?a.ease.filter(v=>AREAS.includes(v)):rules.ease;
  o.lift={...rules.lift};if(a.lift&&typeof a.lift==='object')for(const k in a.lift)if(std[k])o.lift[k]=num(a.lift[k],-.15,.05,0);
  o.swaps=Array.isArray(a.swaps)?a.swaps.filter(s=>s&&Object.hasOwn(X,s.from)&&Object.hasOwn(X,s.to)&&s.from!==s.to).slice(0,4).map(s=>({from:s.from,to:s.to})):[];
  o.why=Array.isArray(a.why)?a.why.filter(t=>typeof t==='string'&&t.trim()).slice(0,6).map(t=>t.slice(0,280)):[];
  if(!o.why.length)o.why=rules.why;
  return o;
}
function swapItem(it,to,p,lift={}){
  const a=X[it.id],b=X[to],n={...it,id:to};delete n.main;
  if(b.t==='load'){const pct=it.pct||.7;n.pct=pct;n.load=r5((p.v[b.ref]||100)*b.k*pct*(lift[b.ref]||1))}else delete n.load;
  if(b.t==='sec'&&!n.sec){n.sec=30;delete n.reps}
  if(b.t!=='sec'&&n.sec){n.reps=8;delete n.sec}
  if(b.unit==='m')n.reps=30;else if(a.unit==='m')n.reps=8;
  if(b.std&&b.t==='bw')n.reps=Math.max(2,Math.round((p.v[b.std]||6)*.6));
  if(b.k===1&&it.main)n.main=1;
  return n;
}

/* ---------- weeks and cycles ---------- */
const cycleLen=c=>c.blocks.reduce((t,b)=>t+b.len,0);
function makeWeek({p,cycle,n,b,wk,ph,vol=0,lift={},cond=0,count=4,ease=[],swaps=[],lv,base=[],test=false}){
  const w={kind:'week',n,cycle:cycle.n,b,wk,ph,vol,lift,cond,test};
  if(test){w.sessions=testWeek(p,lv);return w}
  const bl=cycle.blocks[b], x=bl.len>1?ph/(bl.len-1)*5:ph;
  w.block=bl.type;
  w.sessions=build({p,block:bl.type,x,vol,condAdj:cond,lift,focus:cycle.focus,areas:ease,wk,count,base,lv});
  for(const s of w.sessions){for(const q of swaps)for(const k of s.blocks)if(k.items)k.items=k.items.map(i=>i.id===q.from?swapItem(i,q.to,p,lift):i);
    if(swaps.length){s.blocks=s.blocks.filter(k=>k.label!=='Mobility cool-down');fit(s)}}
  return w;
}
// Where the next week falls. {cycleEnd:true} means a new cycle has to be written first.
function nextSlot(prev,cycle){
  if(prev.test)return {cycleEnd:true};
  if(prev.wk+1<cycle.blocks[prev.b].len)return {b:prev.b,wk:prev.wk+1};
  if(prev.b+1<cycle.blocks.length)return {b:prev.b+1,wk:0,newBlock:true};
  return cycle.test?{test:true,b:prev.b,wk:prev.wk+1}:{cycleEnd:true};
}
function advance({prev,cycle,adj,p,lv}){
  const slot=nextSlot(prev,cycle);if(slot.cycleEnd)return null;
  const lift={...prev.lift};for(const k in adj.lift)lift[k]=+clamp((lift[k]||1)*(1+adj.lift[k]),.7,1.1).toFixed(3);
  const len=cycle.blocks[slot.b].len;
  const ph=slot.newBlock?Math.max(0,(adj.step-1)*.5):clamp(prev.ph+adj.step,0,len);
  return makeWeek({p,cycle,n:prev.n+1,b:slot.b,wk:slot.wk,ph,vol:adj.vol,lift,cond:adj.cond,count:adj.count,ease:adj.ease,swaps:adj.swaps,lv,test:!!slot.test});
}
function rankGaps(p,past=[]){
  const recent=id=>{const k=[...past].reverse().findIndex(c=>c.focus.includes(id));return k===0?.45:k===1?.75:1};
  return S.map(s=>({id:s.id,ratio:ratio(s.id,p),est:!!(p.est&&p.est[s.id])})).map(g=>({...g,score:g.ratio==null?0:Math.max(0,1-g.ratio)*std[g.id].w*recent(g.id)})).sort((a,b)=>b.score-a.score);
}
const HEAVY=['bs','bn','dl','fs','pc','sn'], WORK=['pu','gi','ps','pl','cp'];
function writeCycle({p,past=[],n,len=6,weeksSinceTest=0}){
  const g=rankGaps(p,past), last=past[past.length-1], why=[];
  const a=g.find(q=>HEAVY.includes(q.id));
  let b=g.find(q=>WORK.includes(q.id)&&!q.est);
  const cp=g.find(q=>q.id==='cp'), hadEngine=last&&last.blocks.some(k=>k.type==='engine');
  if(past.length&&!hadEngine&&!cp.est&&cp.ratio<.92)b=cp;
  b=b||g.find(q=>WORK.includes(q.id));
  const pc=q=>Math.round(q.ratio*100)+'%';
  why.push(`${std[a.id].n} is at ${pc(a)} of its goal and has the most carryover to your other lifts, so it leads this cycle.`);
  why.push(`${std[b.id].n} is at ${pc(b)}, so it is the endurance focus${b.id==='cp'?' and gets a full conditioning block':''}.`);
  const blocks=b.id==='cp'?[{type:'engine',len},{type:'peak',len}]:[{type:'build',len},{type:'peak',len}];
  return finishCycle({kind:'cycle',n,focus:[a.id,b.id],blocks,why},weeksSinceTest);
}
// Max-out weeks land only when 12 or more training weeks have passed: two to four a year.
function finishCycle(c,since){c.since=since;c.test=since+cycleLen(c)>=12;return c}
function clampCycle(a,rules,since){
  const o={...rules,why:rules.why};if(!a||typeof a!=='object')return o;
  if(Array.isArray(a.focus)){const f=a.focus.filter(k=>std[k]);if(f.length){o.focus=[...new Set(f)].slice(0,2)}}
  if(Array.isArray(a.blocks)){const b=a.blocks.filter(k=>k&&Object.hasOwn(C,k.type)).slice(0,3).map(k=>({type:k.type,len:Math.round(clamp(+k.len||6,4,6))}));const t=b.reduce((s,k)=>s+k.len,0);if(b.length>1&&t>=8&&t<=12)o.blocks=b}
  if(Array.isArray(a.why)){const w=a.why.filter(t=>typeof t==='string'&&t.trim()).slice(0,6).map(t=>t.slice(0,320));if(w.length)o.why=w}
  return finishCycle(o,since);
}
globalThis.ENG={AREAS,AREA_N,BLOCK,C,CAP,FLOOR,HEAVY,WORK,e1,fromOne,goal,shown,ratio,blockMin,sessionMin,build,testWeek,itemKey,readLogs,autoAdjust,clampAdj,swapItem,cycleLen,makeWeek,nextSlot,advance,rankGaps,writeCycle,finishCycle,clampCycle,fit};
}
