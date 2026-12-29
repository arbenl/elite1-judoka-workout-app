// Pure programming engine. No DOM, no storage. Tested by test.js.
{
const {X, S, M, std, PLAUSIBLE, GUESS, OLYMPIC, EASIER, PAIN, PAIN_COND, PAIN_TRACK, TEST_ITEM} = LIB;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), r5=v=>Math.max(5,Math.floor(v/5+1e-9)*5), clone=v=>JSON.parse(JSON.stringify(v));
const HEAVY=['bs','bn','dl','fs','pc','sn'], WORK=['pu','gi','ps','pl','cp'];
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
// The 405 lb front squat is the first owner's goal. Profiles made later scale it to bodyweight.
const goal=(id,p)=>{const s=std[id];if(id==='fs'&&p.made)return [1.9*p.bw,1.9*p.bw];return s.bw?[s.lo*p.bw,s.hi*p.bw]:[s.lo,s.hi]};
// Profile stores one-rep maxes for loads; the standard may be a 3RM.
const shown=(id,p)=>{const s=std[id],v=p.v[id];return v==null?null:s.kind==='load'?fromOne(v,s.rm):v};
const ratio=(id,p)=>{const v=shown(id,p);return v==null?null:v/goal(id,p)[0]};

/* ---------- numbers people type ---------- */
// "82,5" is 82.5. A separator before exactly three digits means thousands only where that is possible.
function parseNum(text,thousands){
  let t=String(text??'').trim();
  if(thousands&&/^\d{1,2}[.,]\d{3}$/.test(t))t=t.replace(/[.,]/,'');
  t=t.replace(',','.');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(t)?+t:NaN;
}
const RANGE={load:[20,1100],vj:[10,150],bj:[50,400],pu:[0,100],gi:[0,100],ps:[0,300],pl:[1,3600],cp:[400,5500]};
const inRange=(id,v)=>{const [a,b]=RANGE[std[id].kind==='load'?'load':id];return Number.isFinite(v)&&v>=a&&v<=b};
const implausible=(id,p)=>HEAVY.includes(id)&&p.v?.[id]>PLAUSIBLE[id]*p.bw&&p.ok?.[id]!==p.v[id];
// What the plan may calculate with. A lift is tested only through a number the person gave
// or a logged test. Training bests raise the value, never the tested status.
function view(p,stds=[]){
  const q=clone(p);q.un={};
  for(const id of HEAVY){
    if(p.v[id]!=null&&!inRange(id,p.v[id])){ // no number to call tested; a low one still holds the loads down
      q.un[id]=1;q.v[id]=p.v[id]>0&&p.v[id]<RANGE.load[0]?Math.min(p.v[id],GUESS[id]*p.bw):GUESS[id]*p.bw;continue;
    }
    const tested=p.v[id]!=null&&!p.est?.[id]&&(p.v0?.[id]===p.v[id]||p.tested?.[id]||stds.some(s=>s.id===id&&(s.src==='test'||s.src==='manual')));
    if(!tested||implausible(id,p))q.un[id]=1;
    // Untested: the bodyweight estimate, unless logged training sets have shown more.
    if(q.un[id]&&(p.v[id]==null||implausible(id,p)||p.trained?.[id]!==p.v[id]))q.v[id]=Math.min(implausible(id,p)?Infinity:p.v[id]??Infinity,GUESS[id]*p.bw);
  }
  return q;
}
// The lightest weight the app ever shows: 5 lb, or 2.5 kg, which is a little more. It can already be too much.
const KG=2.20462,LIGHTEST=2.5*KG;
// A planned load as it is shown in kilos: the next 2.5 kg below, never less than one step.
const kilos=lb=>Math.max(2.5,Math.floor(lb/KG/2.5+1e-6)*2.5);
// The most anyone may lift for these reps.
function mostLoad(id,reps,p){
  const e=X[id];
  let lim=.97/(1+(reps||1)/30);
  if(OLYMPIC.includes(id))lim=Math.min(lim,.93);
  if(e.unit==='m')lim=1.1;
  if(p.un?.[e.ref])lim=Math.min(lim,.6);
  return (p.v[e.ref]||GUESS[e.ref]*p.bw)*e.k*lim;
}
const capLoad=(id,reps,p)=>r5(mostLoad(id,reps,p)),tooHeavy=(i,p)=>X[i.id].t==='load'&&mostLoad(i.id,i.reps,p)<LIGHTEST;
const banned=(id,pain)=>(pain||[]).some(a=>X[id].a.includes(a)||PAIN[a].includes(id));
const allowed=(id,p,pain)=>!(OLYMPIC.includes(id)&&p.un?.[X[id].ref])&&!banned(id,pain);
const swapOptions=(id,p,pain)=>X[id].alt.filter(a=>allowed(a,p,pain)&&!tooHeavy({id:a,reps:15},p));

/* ---------- timing ---------- */
const LIFTS=new Set(['complex','superset','giant','straight']);
const itemSec=it=>{const x=X[it.id];if(it.sec)return it.sec*(x?.side?2:1);return (it.reps||0)*(x?.s||3)*(x?.side?2:1)};
// Work that can be counted is counted. Only warm-ups and tests say themselves how long they take.
function blockMin(b){
  if(b.kind==='cond')return b.rounds*(b.work+b.off)/60+1;
  if(!LIFTS.has(b.kind))return b.min||0;
  const w=b.items.reduce((t,i)=>t+itemSec(i)+10,0);
  return (b.rounds*w+(b.rounds-1)*b.rest+(b.ramp||0)*60+45)/60;
}
const sessionMin=s=>Math.round(s.blocks.reduce((t,b)=>t+blockMin(b),0));

/* ---------- session building ---------- */
function build(ctx){
  const {p,block,x,vol,condAdj=0,lift={},focus,areas=[],pain=[],wk,base,lv={}}=ctx, c=C[block];
  const F=id=>focus.includes(id), over=Math.max(0,x-5)*.02;
  const load=(id,pct)=>{const e=X[id];return e.ref?r5((p.v[e.ref]||GUESS[e.ref]*p.bw)*e.k*pct*(lift[e.ref]||1)):undefined};
  const it=(id,o={})=>{const e=X[id],r={id,...o};if(e.t==='load')r.load=load(id,o.pct||.7);return r};
  const main=id=>{
    const f=F(id), pct=Math.min(.92,at(f?c.pct:c.keep,x)+(f?over:over/2));
    return {rounds:Math.max(2,(f?pick(c.sets,x):c.ks)+(f?clamp(vol,-2,1):Math.min(0,vol))),item:it(id,{reps:f?pick(c.reps,x):c.kr,pct:+pct.toFixed(3),main:1})};
  };
  const oly=(id,ref,reps)=>it(id,{reps,pct:Math.min(.93,at(c.oly,x)+over)});
  const reps=(id,m=1)=>{const s=X[id].std;return it(id,{reps:clamp(Math.round((p.v[s]||1)*pick(c.fr,x)*(lift[s]||1)*m),1,Math.max(1,Math.floor(p.v[s]||1)))})};
  const acc=(n=3)=>clamp(n+vol,2,4), up=(a,b)=>Math.round(a+(b-a)*clamp(x,0,5)/5);
  const plank=()=>{ // a share of the best hold, never more than 80% of it
    const best=p.v.pl||20,s=Math.min(180,best*Math.min(.8,(F('pl')?.6:.45)*(1+.06*clamp(x,0,6))));
    return s<5?it('deadbug',{reps:6}):it('plank',{sec:s<15?Math.floor(s):Math.round(s/5)*5});
  };
  const sup=(label,rounds,items,rest=75)=>({label,kind:items.length>1?'superset':'straight',rounds,items,rest});
  const giant=(items)=>({label:'Core circuit',kind:'giant',rounds:clamp(3+Math.min(0,vol),2,4),items,rest:25});
  const strong=(id,partner,rest)=>{const m=main(id);return {label:`${X[id].n}${F(id)?', this cycle’s focus':''}`,kind:'superset',rounds:m.rounds,items:[m.item,partner],rest:rest||(block==='peak'?135:110),ramp:4}};
  const pace=f=>{const v=(p.v.cp||2400)/720*f;return s=>Math.round(s/v)};
  const mmss=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`;
  const cond=(label,rounds,work,off,how)=>({label,kind:'cond',mode:/bike/i.test(label)?'bike':/hill/i.test(label)?'hill':'run',items:[],rounds:Math.max(2,rounds+condAdj+(vol<0?-1:0)),work,off,how});
  const run=(m,f,n,off)=>{const t=pace(f)(m);return cond('Run intervals',n,t,off,`Run ${m} m in about ${mmss(t)}, then walk ${mmss(off)}.`)};
  const jump=block==='peak'?'depth':'boxjump';
  const kneeOk=!areas.includes('legs');
  const three=ctx.count===3, two=ctx.count===2;

  const D1main=F('fs')&&!F('bs')&&(three||two)?'fs':'bs';
  let D3main='dl';
  if((three||two)&&!F('dl')){const other=D1main==='bs'?'fs':'bs';D3main=wk%2?'dl':other}
  const core={
    build:[[it('hollow',{sec:up(25,45)}),it('kneeraise',{reps:up(8,14)}),it('pallof',{reps:up(8,12)})],
           [plank(),it('sideplank',{sec:up(25,40)}),it('neck',{sec:40})],
           [it('abwheel',{reps:up(6,10)}),it('copen',{sec:up(15,30)}),it('russian',{reps:up(20,30)})],
           [plank(),it('vup',{reps:up(10,16)}),it('carry',{reps:30,pct:.9})]],
    peak:[[it('legraise',{reps:up(6,12)}),it('landmine',{reps:up(6,10)}),it('backext',{reps:12})],
          [plank(),it('getup',{reps:1,pct:1}),it('neck',{sec:40})],
          [it('abwheel',{reps:up(8,14)}),it('copen',{sec:up(25,40)}),it('hollowrock',{reps:up(12,24)})],
          [plank(),it('legraise',{reps:up(6,10)}),it('carry',{reps:30,pct:1.05})]]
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
  if(p.un?.sn)out.forEach(s=>s.blocks.forEach((b,i)=>{if(b.label==='Snatch complex')s.blocks[i]=sup('Hinge power',4,[it('kbswing',{reps:10}),it('goblet',{reps:6})],60)}));
  if(p.un?.pc)out.forEach(s=>s.blocks.forEach((b,i)=>{if(b.label==='Clean complex'||b.label==='Power clean')s.blocks[i]=sup('Hinge power',4,[it('kbswing',{reps:10}),it('medball',{reps:5})],60)}));
  out=two?twoDays(out,focus):out.slice(0,ctx.count);
  if(base&&base.length){ // first-week baselines for untested standards, folded into the sessions
    const put=(i,id,txt,min,replCond)=>{if(!base.includes(id)||!out[i])return;const b=base1(id,txt,min),bl=out[i].blocks;if(replCond){bl.pop();bl.push(b)}else bl.unshift(b)};
    put(0,'bj','Three jumps from two feet. Measure from the start line to your back heel. Log the best.',4);
    put(1,'gi','One strict set to technical failure, gi over the bar.',4);
    put(ctx.count===4?3:ctx.count-1,'cp','Run as far as you can in 12 minutes on a track or measured route. Even pace beats a fast start.',14,true);
  }
  for(const s of out){
    if(areas.length)for(const b of s.blocks)if(b.items&&b.items.some(i=>X[i.id].a.some(a=>areas.includes(a)&&(a!=='core'||b.kind==='giant')))){
      if(b.rounds>2&&(b.kind!=='giant'||areas.includes('core')))b.rounds--; b.eased=1;
      for(const i of b.items)if(i.load&&X[i.id].a.some(a=>areas.includes(a)))i.load=r5(i.load*.95);
    }
    const hip=M.map(m=>({track:m.id,level:clamp(lv[m.id]||0,0,m.lv.length-1)}));
    const duo=s.tag==='Upper'?[hip[2],hip[3]]:[hip[0],s.tag==='Lower'?hip[3]:hip[1]];
    s.blocks.unshift({label:'Warm-up',kind:'warm',min:7,rounds:1,items:[],drills:duo,how:{Lower:'2 min easy bike, 10 squats, 10 band pull-aparts, 5 snap-down jumps.',Upper:'2 min easy bike, 10 scap pull-ups, 10 push-ups, 10 band pull-aparts.',Power:'2 min easy bike, 10 hip hinges, '+(p.un?.pc?LIGHT:CLEANS)+', 5 pogo jumps.',Engine:'2 min easy bike, 10 squats, 20 m of skips, 20 m of high knees.'}[s.tag]});
    if(pain.length)applyPain(s,pain,p,lift);
    lighten(s,p,pain);finalize(s,p);
    fit(s,pain);
  }
  return out;
}
// Two sessions cannot hold everything: keep the pair that covers the cycle's focus.
function twoDays(all,focus){
  const has=(s,f)=>s.blocks.some(b=>(f==='cp'&&b.mode==='run')||b.items.some(i=>X[i.id].std===f||(X[i.id].ref===f&&(i.main||f==='pc'||f==='sn'))||(f==='vj'&&(i.id==='boxjump'||i.id==='depth'))||(f==='bj'&&i.id==='broad')));
  let best=[0,1],score=-1;
  for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++){
    const n=focus.filter(f=>has(all[a],f)||has(all[b],f)).length+(has(all[a],focus[0])||has(all[b],focus[0])?.5:0);
    if(n>score){score=n;best=[a,b]}
  }
  return best.map(i=>all[i]);
}
// Exercises for which even the lightest weight is too much: another one, or none.
function lighten(s,p,pain=[]){
  for(const b of s.blocks){
    if(!LIFTS.has(b.kind)||!b.items.some(i=>tooHeavy(i,p)))continue;
    b.items=b.items.flatMap(i=>{
      if(!tooHeavy(i,p))return [i];
      const to=swapOptions(i.id,p,pain).find(a=>!b.items.some(q=>q.id===a));
      return to?[swapItem(i,to,p)]:[];
    });
    b.kind=b.items.length>1?(b.kind==='giant'?'giant':'superset'):'straight';
    if(!b.items.some(i=>i.main)){delete b.ramp;if(b.items.length&&b.kind!=='giant')b.label=X[b.items[0].id].n}
  }
  s.blocks=s.blocks.filter(b=>!LIFTS.has(b.kind)||b.items.length);
}
// Last word on every load: the cap, one bar weight within a complex, and an honest percentage.
function finalize(s,p){
  for(const b of s.blocks){
    for(const i of b.items||[])if(i.load)i.load=Math.min(r5(i.load),capLoad(i.id,i.reps,p));
    if(b.kind==='complex'){const m=Math.min(...b.items.map(i=>i.load));for(const i of b.items)i.load=m}
    for(const i of b.items||[])if(i.load){
      const e=X[i.id];i.pct=+(i.load/((p.v[e.ref]||GUESS[e.ref]*p.bw)*e.k)).toFixed(3);
      if(p.un?.[e.ref])i.find=1;
    }
  }
}
// Sharp pain: nothing that loads the area stays, in any part of the session.
const PAIN_HOW='Five minutes of easy movement that does not touch the sore area. Stop if it hurts.';
// A warm-up written before the pain was known may still load the area in its words.
const staleWarm=(s,pain)=>pain.length>0&&!s.rest&&s.blocks.some(b=>b.kind==='warm'&&b.label==='Warm-up'&&b.how!==PAIN_HOW);
function applyPain(s,pain,p,lift){
  const cond=['run','bike','hill'].filter(m=>pain.every(a=>PAIN_COND[a].includes(m))),tracks=new Set(M.map(m=>m.id).filter(t=>pain.every(a=>PAIN_TRACK[a].includes(t))));
  s.blocks=s.blocks.filter(b=>{
    if(b.kind==='warm'){
      b.how=PAIN_HOW;
      b.drills=(b.drills||[]).filter(d=>tracks.has(d.track));
      return true;
    }
    if(b.kind==='test')return b.std==='cp'?cond.includes('run'):!banned(TEST_ITEM[b.std],pain);
    if(b.kind==='cond'){
      if(cond.includes(b.mode))return true;
      if(!cond.length)return false;
      Object.assign(b,{label:'Easy run',mode:'run',rounds:1,work:480,off:0,how:'Eight minutes at a pace where you can talk. Stop if it hurts.'});
      return true;
    }
    const n=b.items.length;
    b.items=b.items.flatMap(i=>{
      if(!banned(i.id,pain))return [i];
      const to=X[i.id].alt.find(a=>allowed(a,p,pain));
      return to?[swapItem(i,to,p,lift)]:[];
    });
    if(b.kind==='complex')b.kind=b.items.length>1?'superset':'straight';
    if(b.items.length&&b.items.length<n&&b.kind==='superset')b.kind=b.items.length>1?'superset':'straight';
    if(!b.items.some(i=>i.main)){delete b.ramp;if(b.items.length)b.label=X[b.items[0].id].n}
    return b.items.length>0;
  });
  s.pain=pain;
  if(!s.blocks.some(b=>b.kind!=='warm')){
    s.name='Rest day';s.tag='Rest';s.rest=true;
    s.blocks=[restBlock('Nothing suitable is left while this area hurts. Rest, and have it checked before you load it.')];
  }
}
// Every rule a finished week must meet, whoever wrote it. Returns what is wrong.
// The barbell warm-up is for people who can clean; everyone else gets the light one.
const CLEANS='5 tall cleans with the bar',LIGHT='5 light kettlebell deadlifts';
const isExercise=id=>typeof id==='string'&&Object.hasOwn(X,id);
function validate(w,p,pain=w.pain||[]){
  const bad=[];
  if(!w.sessions.length)bad.push('a week without sessions');
  for(const s of w.sessions){
    if(s.blocks.reduce((t,b)=>t+blockMin(b),0)>CAP+.01)bad.push(s.name+': over an hour');
    for(const b of s.blocks){
      if(b.kind==='test'&&(b.std==='cp'?pain.some(a=>!PAIN_COND[a].includes('run')):banned(TEST_ITEM[b.std],pain)))bad.push(b.std+': test on a painful area');
      if(b.kind==='cond'&&pain.some(a=>!PAIN_COND[a].includes(b.mode)))bad.push(b.label+': conditioning on a painful area');
      if((b.drills||[]).some(d=>pain.some(a=>!PAIN_TRACK[a].includes(d.track))))bad.push('drill on a painful area');
      const loads=new Set;
      for(const i of b.items||[]){
        if(!isExercise(i.id)){bad.push('unknown exercise');continue}
        if(!(i.reps>0||i.sec>0))bad.push(i.id+': no amount');
        if(X[i.id].t==='load'&&!(i.load>0&&i.load<=capLoad(i.id,i.reps,p)))bad.push(`${i.id}: ${i.load} lb x ${i.reps} over the cap`);
        if(tooHeavy(i,p))bad.push(i.id+': too heavy at any weight');
        if(!allowed(i.id,p,pain))bad.push(i.id+': not allowed now');
        if(b.kind==='complex')loads.add(i.load);
      }
      if(loads.size>1)bad.push(b.label+': two bar weights in a complex');
    }
  }
  return bad;
}
const restBlock=how=>({label:'Rest',kind:'warm',min:1,rounds:1,items:[],drills:[],how}),trains=s=>s.blocks.some(b=>b.kind!=='warm');
function fit(s,pain=[]){
  const t=()=>s.blocks.reduce((a,b)=>a+blockMin(b),0);
  const find=k=>s.blocks.filter(k);
  let g=60;
  while(t()>CAP&&g--){
    const cond=find(b=>b.kind==='cond'&&b.rounds>2)[0], acc=find(b=>b.kind==='superset'&&!b.ramp&&b.rounds>2).pop(), core=find(b=>b.kind==='giant'&&b.rounds>2)[0];
    const last=find(b=>b.kind==='superset'&&!b.ramp).pop(), main=find(b=>b.ramp&&b.rounds>3)[0];
    if(acc)acc.rounds--; else if(core)core.rounds--; else if(cond&&cond.rounds>3)cond.rounds--; else if(last)s.blocks.splice(s.blocks.indexOf(last),1); else if(cond)cond.rounds--; else if(main)main.rounds--; else break;
  }
  if(!s.rest&&!trains(s)){s.rest=true;s.blocks=[restBlock('Nothing in this session fits into an hour, so rest today.')]}
  const gap=s.rest?0:FLOOR-t(), track=M.map(m=>m.id).find(k=>pain.every(a=>PAIN_TRACK[a].includes(k)));
  if(gap>0&&track)s.blocks.push({label:'Mobility cool-down',kind:'warm',min:Math.max(3,Math.ceil(gap)),rounds:1,items:[],drills:[{track,level:s.blocks[0].drills?.find(d=>d.track===track)?.level||0}],how:'Slow nasal breathing. Stay in the long holds.'});
  s.min=Math.round(t());
}
// Minutes a test takes. The short ones of the first week may take less.
const TEST_MIN={bs:18,bn:18,dl:18,fs:18,pc:17,sn:17,vj:6,bj:5,pu:5,gi:5,ps:5,pl:5,cp:23},BASE_MIN={bj:4,gi:4,cp:14};
// A maximum of this standard is reasonable now.
const mayTest=(id,p,known={})=>!p.un?.[id]||(!['pc','sn'].includes(id)&&known[id]>=4);
// Which of the four test sessions make sense: no maximum of a lift that was never tested,
// unless it has been trained and logged for four weeks. The rest are listed in full.
function testWeek(p,lv={},{which,known={},had=[]}={}){
  const how={bs:'Work up in triples: 50, 65, 75, 85, 92%, then two attempts. Log your best 3-rep weight.',bn:'Same ramp as the squat. Use a spotter. Log your best 3-rep weight.',dl:'Triples to 85%, then two attempts. Stop if your back rounds. Log your best 3-rep weight.',fs:'Singles from 80%, then three attempts. Log your best single.',pc:'Singles from 75%, up to four attempts.',sn:'Singles from 75%, up to four attempts. Two misses ends it.',vj:'Three jumps, full rest. Standing reach subtracted from the top touch.',bj:'Three jumps, start line to back heel.',pu:'One strict set from a dead hang.',gi:'One strict set, gi over the bar.',ps:'One set, chest to floor, no rest at the top.',pl:'Hold until the hips drop.',cp:'Rest 10 minutes first, then run 12 minutes on a measured route. If your legs are flat, run it on a separate day this week.'};
  return [['Jumps, back squat, pull-ups','Lower',['vj','bj','bs','pu']],['Snatch, front squat, push-ups','Lower',['sn','fs','ps']],['Clean, bench, judogi chin-ups','Power',['pc','bn','gi']],['Deadlift, plank, Cooper run','Engine',['dl','pl','cp']]].map(([name,tag,ids],i)=>{
    if(which&&!which.includes(i))return null;
    ids=ids.filter(id=>!had.includes(id)&&mayTest(id,p,known));
    if(!ids.length)return null;
    const s={name,tag,test:true,blocks:[{label:'Warm-up',kind:'warm',min:7,rounds:1,items:[],drills:[{track:'hip',level:lv.hip||0},{track:'ankle',level:lv.ankle||0}],how:'Easy bike, then the first lift with an empty bar.'},...ids.map(id=>({label:std[id].n,kind:'test',rounds:1,items:[],std:id,min:TEST_MIN[id],how:how[id]}))]};
    fit(s);s.t=i;return s}).filter(Boolean);
}

// Test days need a rest day between them. from: the first weekday that is far enough from the last test.
function spacedDays(days,from=0){
  const out=[];
  for(const d of [...days].sort((a,b)=>a-b))if(d>=from&&(!out.length||d-out.at(-1)>=2))out.push(d);
  return out.length?out:[Math.min(6,Math.max(from,...days))];
}
const dayNo=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
// null when a test session may be opened today, otherwise the number of days still to wait.
// others: dates on which other test sessions were done.
function testWait(today,others){
  const waits=others.filter(Boolean).map(d=>2-Math.abs(dayNo(today)-dayNo(d))).filter(n=>n>0);
  return waits.length?Math.max(...waits):null;
}

/* ---------- weekly auto-regulation ---------- */
const itemKey=(b,i)=>b+'.'+i;
// The prescription a set was done under. It is stored in the log with the first set.
const rxOf=(b,i)=>{const it=b.items[i],o={id:it.id,rounds:b.rounds};for(const k of ['load','reps','sec','main'])if(it[k]!=null)o[k]=it[k];return o};
const rxSame=(a,b)=>!!a&&!!b&&['id','load','reps','sec','main','rounds'].every(k=>(a[k]??null)===(b[k]??null));
const strength=b=>!['warm','cond','test'].includes(b.kind)&&(b.items||[]).length>0;
// A set counts when something was lifted or held: a tick on zero reps is nothing.
const worked=(q,it)=>!!q&&!!q.d&&+q.r>0&&(!it?.load||+q.w>0);
// Was the work of a session really logged? A tick on the last page is not enough.
function evidence(s,l){
  if(!l)return false;
  if(s.test)return whole0(s).blocks.every(b=>!b.std||l.tests?.[b.std]!=null); // also what waits for now
  let want=0,did=0;
  s.blocks.forEach((b,bi)=>{if(strength(b))b.items.forEach((it,ii)=>{const k=itemKey(bi,ii);want+=b.rounds;if(rxSame(l.rx?.[k],rxOf(b,ii)))did+=Math.min(b.rounds,(l.sets?.[k]||[]).filter(q=>worked(q,it)).length)})});
  if(want)return did>=want/2;
  return s.blocks.some((b,bi)=>(b.kind==='cond'&&l.cond?.[bi]?.d)||(b.std&&l.tests?.[b.std]!=null));
}
const isDone=(s,l)=>!!l?.done&&evidence(s,l);
// What the plan asked of a set. Exactly the load that kilos show for the plan is that load, not less or
// more; any other weight is held to the plan itself.
const asked=(q,rx)=>rx.load&&Math.abs(q.w-kilos(rx.load)*KG)<.02?+q.w:rx.load;
function readLogs(week,logs){
  const r={done:0,of:0,rpe:null,lifts:{},best:{},unsure:0,lifted:{}},rs=[];
  week.sessions.forEach((s,k)=>{
    const l=logs[k];
    if(!s.rest){r.of++;if(isDone(s,l))r.done++}
    if(!l)return;
    if(l.done&&l.journal?.rpe)rs.push(+l.journal.rpe);
    // Only lifts a plan may hold count, also in weeks long past: an exercise put into a warm-up decides nothing.
    s.blocks.forEach((b,bi)=>LIFTS.has(b?.kind)&&Array.isArray(b.items)&&b.items.forEach((it,ii)=>{
      if(!soundItem(it))return;
      const key=itemKey(bi,ii),sets=(l.sets?.[key]||[]).filter(q=>q&&q.d),rx=l.rx?.[key];
      if(!sets.length)return;
      if(!rxSame(rx,rxOf(b,ii))){r.unsure++;return} // not sure what these were: they decide nothing
      const x=X[rx.id];
      if(rx.main&&x.ref){
        if(sets.some(q=>worked(q,rx)))r.lifted[x.ref]=1;
        const miss=sets.filter(q=>+q.r<rx.reps||(+q.w&&+q.w<asked(q,rx)*.95)).length, beat=sets.filter(q=>(+q.w>=asked(q,rx)*1.02&&+q.r>=rx.reps)||(+q.r>=rx.reps+2&&+q.w>=asked(q,rx))).length;
        r.lifts[x.ref]=miss>=2?-1:beat>=2?1:(r.lifts[x.ref]||0);
      }
      if(x.ref&&x.k===1)for(const q of sets)if(+q.w&&+q.r>=1&&+q.r<=6)r.best[x.ref]=Math.max(r.best[x.ref]||0,e1(+q.w,+q.r));
      if(x.std)for(const q of sets)if(+q.r)r.best[x.std]=Math.max(r.best[x.std]||0,+q.r);
    }));
  });
  if(rs.length)r.rpe=rs.reduce((a,b)=>a+b,0)/rs.length;
  return r;
}
// Weeks in which a lift was trained and logged.
function liftWeeks(pairs){const n={};for(const [w,l] of pairs)for(const k in readLogs(w,l).lifted)n[k]=(n[k]||0)+1;return n}
// Maximal tests need a body that trained and recovered. pairs: [week, logs], oldest first.
function testReady(pairs,sv){
  const last=pairs.filter(([w])=>!w.test).slice(-4).map(([w,l])=>readLogs(w,l)),done=last.reduce((t,r)=>t+r.done,0),of=last.reduce((t,r)=>t+r.of,0);
  if(sv.pain?.length)return {ok:false,why:'Max-outs wait while something hurts.'};
  if(sv.postpone)return {ok:false,why:'You postponed the max-out week, so this week repeats the last one.'};
  if(sv.feel==='hard'||sv.sore>3)return {ok:false,why:'You are not recovered enough to max out, so this week repeats the last one and testing is offered again.'};
  if(!of||done<of*.6)return {ok:false,why:`You logged ${done} of the last ${of} sessions. Max-outs come after at least 60% of them, so this week repeats the last one.`};
  return {ok:true};
}
// Test sessions of this max-out run that are still open.
// Version 1 did not number its test sessions, so the number follows from what they test.
const TEST_OF={vj:0,bj:0,bs:0,pu:0,sn:1,fs:1,ps:1,pc:2,bn:2,gi:2,dl:3,pl:3,cp:3};
const testNo=s=>s.t??TEST_OF[s.blocks.find(b=>b.std)?.std];
// The session before a competition made it smaller.
const whole0=s=>s.full&&Array.isArray(s.full.blocks)?s.full:s;
// A test session is finished when every standard in it has a result.
const testsLeft=(w,logs)=>w.test?[...new Set([...w.sessions.map((s,k)=>[whole0(s),k]).filter(([s,k])=>s.blocks.some(b=>b.std&&logs[k]?.tests?.[b.std]==null)).map(([s])=>testNo(s)),...(w.left||[])])]:(w.left||[]);
function autoAdjust(sv,week,logs){
  const L=readLogs(week,logs), n=L.of||1, why=[], pain=(sv.pain||[]).filter(a=>AREAS.includes(a));
  let step=1,vol=week.vol||0,count=clamp(sv.days?.length||week.sessions.length,2,4),cond=0,ease=[],hold=false;const lift={};
  if(sv.feel==='easy'){step=2;vol=clamp(vol+1,-1,2);why.push('Last week was easy, so loads move up two steps instead of one and the working sets go up.')}
  else if(sv.feel==='hard'){step=0;vol=clamp(Math.min(vol,0)-1,-2,0);why.push('Last week was too hard, so loads hold where they were and each session loses sets.')}
  else {vol=vol<0?vol+1:vol;why.push('Last week was challenging, which is the target, so loads move up one step.')}
  if(sv.feel==='easy'&&L.rpe>=8.5){why.shift();step=1;vol=week.vol||0;why.push(`Your sessions averaged ${L.rpe.toFixed(1)} effort, so I kept it to one step despite the easy rating.`)}
  if(sv.sore>=4){if(step>1){step=1;why.shift();why.push('Loads move up one step, not two, because you are still sore.')}vol=Math.min(vol,sv.sore>=5?-2:-1);why.push('Soreness is high, so volume comes down until you recover.')}
  if(sv.feel==='hard'&&sv.sore>=4&&count>3){count=3;why.push('Too hard and very sore together drops you to three sessions this week.')}
  if(!week.test&&!L.of){why.shift();hold=true;step=0;vol=Math.min(vol,0);why.push('Last week was rest, so this week picks up the plan where it was.')}
  else if(!week.test&&L.done<n/2){if(sv.feel!=='hard')why.shift();hold=true;step=0;vol=Math.min(vol,0);why.push(`You logged enough work in ${L.done} of ${n} sessions, so this week repeats that week before moving on.`)}
  if(sv.areas?.length&&sv.sore>=3){ease=sv.areas.filter(a=>AREAS.includes(a));if(ease.length)why.push(`Lighter work for: ${ease.map(a=>AREA_N[a]).join(', ')}.`)}
  if(sv.mat>=4){cond=-1;why.push(`${sv.mat} mat sessions already cover a lot of conditioning, so the finishers are shorter.`)}
  for(const k in L.lifts){if(L.lifts[k]<0){lift[k]=-.05;why.push(`${std[k].n}: missed reps, so it drops 5%.`)}else if(L.lifts[k]>0&&step>0&&!pain.length){lift[k]=.025;why.push(`${std[k].n}: you beat the target, so it gets an extra 2.5%.`)}}
  if(pain.length){if(step>0&&why.length)why.shift();step=0;vol=Math.min(vol,0);why.unshift(`Sharp pain in: ${pain.map(a=>AREA_N[a]).join(', ')}. Everything that loads it is out this week. Have it checked before you load it again.`)}
  if(L.unsure)why.push('Some sets have no confirmed exercise, so they were not counted. You can confirm them under History.');
  return {source:'rules',step,vol,count,cond,ease,lift,hold,pain,swaps:[],why};
}
const AREA_N={legs:'legs',back:'back',push:'chest and shoulders',core:'core',grip:'grip and forearms'};
// Claude's reply is untrusted, and it may only make the week easier than the rules did.
function clampAdj(a,rules){
  const num=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==null&&v!==''?clamp(+v,lo,hi):d, o={...clone(rules),source:'coach'};
  a=a&&typeof a==='object'?a:{};
  o.step=num(a.step,0,rules.step,rules.step);
  o.vol=Math.round(num(a.vol,-2,rules.vol,rules.vol));
  o.cond=Math.round(num(a.cond,-2,rules.cond,rules.cond));
  o.count=Math.round(num(a.count,2,rules.count,rules.count));
  if(Array.isArray(a.ease))o.ease=[...new Set([...rules.ease,...a.ease.filter(v=>AREAS.includes(v))])];
  if(a.lift&&typeof a.lift==='object')for(const k in a.lift)if(Object.hasOwn(std,k))o.lift[k]=num(a.lift[k],-.15,rules.lift[k]||0,rules.lift[k]||0);
  o.swaps=Array.isArray(a.swaps)?a.swaps.filter(s=>s&&Object.hasOwn(EASIER,s.from)&&EASIER[s.from].includes(s.to)&&!banned(s.to,[...(rules.pain||[]),...o.ease])).slice(0,4).map(s=>({from:s.from,to:s.to})):[];
  o.why=Array.isArray(a.why)?a.why.filter(t=>typeof t==='string'&&t.trim()).slice(0,6).map(t=>t.slice(0,280)):[];
  if(!o.why.length)o.why=rules.why;else if(rules.pain?.length)o.why.unshift(rules.why[0]);
  return o;
}
function swapItem(it,to,p,lift={}){
  const a=X[it.id],b=X[to],n={...it,id:to};delete n.main;
  if(b.t==='load'){const pct=it.pct||.7;n.pct=pct;n.load=r5((p.v[b.ref]||GUESS[b.ref]*p.bw)*b.k*pct*(lift[b.ref]||1))}else delete n.load;
  if(b.t==='sec'&&!n.sec){n.sec=30;delete n.reps}
  if(b.t!=='sec'&&n.sec){n.reps=8;delete n.sec}
  if(b.unit==='m')n.reps=30;else if(a.unit==='m')n.reps=8;
  if(b.std&&b.t==='bw')n.reps=Math.max(1,Math.floor((p.v[b.std]||1)*.6));
  if(b.std==='pl')n.sec=Math.max(1,Math.min(n.sec||30,Math.floor((p.v.pl||20)*.6)));
  if(b.k===1&&it.main)n.main=1;
  if(n.load)n.load=Math.min(n.load,capLoad(to,n.reps,p));
  return n;
}
// Swap one item of a session. A complex with a new part is no longer one: it becomes separate sets.
function swapIn(s,bi,ii,to,p,lift){
  const b=s.blocks[bi];
  b.items[ii]=swapItem(b.items[ii],to,p,lift);
  if(b.kind==='complex')b.kind='superset';
  finalize(s,p);
}

/* ---------- weeks and cycles ---------- */
const cycleLen=c=>c.blocks.reduce((t,b)=>t+b.len,0);
function makeWeek({p,cycle,n,b,wk,ph,vol=0,lift={},cond=0,count=4,ease=[],swaps=[],pain=[],lv,base=[],test=false,left=null,days=[0,2,4],from=0,known={},had=[]}){
  const w={kind:'week',n,cycle:cycle.n,b,wk,ph,vol,lift,cond,test};
  if(pain.length)w.pain=pain;
  if(test){
    const all=testWeek(p,lv,{which:left||undefined,known,had}),on=spacedDays(days,from);
    w.sessions=all.slice(0,on.length);
    w.days=on.slice(0,w.sessions.length);
    if(all.length>on.length)w.left=all.slice(on.length).map(s=>s.t);
    return w;
  }
  if(left?.length)w.left=left;
  const bl=cycle.blocks[b], x=bl.len>1?ph/(bl.len-1)*5:ph;
  w.block=bl.type;
  w.sessions=build({p,block:bl.type,x,vol,condAdj:cond,lift,focus:cycle.focus,areas:ease,pain,wk,count,base,lv});
  for(const s of w.sessions){
    if(!swaps.length||s.rest)continue;
    s.blocks=s.blocks.filter(k=>k.label!=='Mobility cool-down');
    for(const q of swaps)s.blocks.forEach((k,bi)=>(k.items||[]).forEach((i,ii)=>{if(i.id===q.from&&allowed(q.to,p,pain))swapIn(s,bi,ii,q.to,p,lift)}));
    lighten(s,p,pain);finalize(s,p);fit(s,pain);
  }
  return w;
}
// Where the next week falls. {cycleEnd:true} means a new cycle has to be written first.
function nextSlot(prev,cycle){
  if(prev.test)return {cycleEnd:true};
  if(prev.wk+1<cycle.blocks[prev.b].len)return {b:prev.b,wk:prev.wk+1};
  if(prev.b+1<cycle.blocks.length)return {b:prev.b+1,wk:0,newBlock:true};
  return cycle.test?{test:true,b:prev.b,wk:prev.wk+1}:{cycleEnd:true};
}
// The same, with real life in it: repeat a week that was not trained, wait with max-outs until
// the body is ready, and spread tests over more weeks. left: test sessions still open.
function slotFor(prev,cycle,{hold,ready=true,left=[]}={}){
  const last=cycle.blocks.length-1, again={b:last,wk:cycle.blocks[last].len-1,defer:true};
  if(left.length)return ready?{test:true,b:last,wk:cycle.blocks[last].len,left}:{...again,left};
  if(prev.test)return {cycleEnd:true};
  if(hold)return {b:prev.b,wk:Math.min(prev.wk,cycle.blocks[prev.b].len-1),hold:true};
  const s=nextSlot(prev,cycle);
  return s.test&&!ready?{b:prev.b,wk:prev.wk,defer:true}:s;
}
function advance({prev,cycle,adj,p,lv,ready=true,left=[],known,from,had}){
  const slot=slotFor(prev,cycle,{hold:adj.hold,ready,left});if(slot.cycleEnd)return null;
  const lift={...prev.lift};for(const k in adj.lift)lift[k]=+clamp((lift[k]||1)*(1+adj.lift[k]),.7,1.1).toFixed(3);
  const len=cycle.blocks[slot.b].len;
  let ph=slot.newBlock?Math.max(0,(adj.step-1)*.5):clamp(prev.ph+adj.step,0,len);
  if(slot.defer)ph=Math.min(prev.ph,Math.max(0,len-2));
  return makeWeek({p,cycle,n:prev.n+1,b:slot.b,wk:slot.wk,ph,vol:slot.defer?Math.min(0,adj.vol):adj.vol,lift,cond:adj.cond,count:adj.count,ease:adj.ease,swaps:adj.swaps,pain:adj.pain,lv,test:!!slot.test,left:slot.left||null,days:adj.days,from,known,had});
}
function rankGaps(p,past=[]){
  const recent=id=>{const k=[...past].reverse().findIndex(c=>c.focus.includes(id));return k===0?.45:k===1?.75:1};
  return S.map(s=>({id:s.id,ratio:ratio(s.id,p),est:!!(p.est&&p.est[s.id])})).map(g=>({...g,score:g.ratio==null?0:Math.max(0,1-g.ratio)*std[g.id].w*recent(g.id)})).sort((a,b)=>b.score-a.score);
}
function writeCycle({p,past=[],n,len=6,weeksSinceTest=0}){
  const g=rankGaps(p,past), last=past[past.length-1], why=[];
  const a=g.find(q=>HEAVY.includes(q.id)&&!(p.un?.[q.id]&&['pc','sn'].includes(q.id)));
  let b=g.find(q=>WORK.includes(q.id)&&!q.est);
  const cp=g.find(q=>q.id==='cp'), hadEngine=last&&last.blocks.some(k=>k.type==='engine');
  if(past.length&&!hadEngine&&!cp.est&&cp.ratio<.92)b=cp;
  b=b||g.find(q=>WORK.includes(q.id));
  const pc=q=>Math.round(q.ratio*100)+'%';
  if(a.est&&b.est&&!past.length){ // guesses are no weaknesses
    b=g.find(q=>q.id==='pu');
    return finishCycle({kind:'cycle',n,focus:[a.id,b.id],blocks:[{type:'build',len},{type:'peak',len}],why:[`You start with a balanced base: ${std[a.id].n.toLowerCase()} and pull-ups lead, and everything else is trained every week.`,'Add tested numbers under Standards whenever you have them. The next cycle then starts from your real gaps.']},weeksSinceTest);
  }
  why.push(`${std[a.id].n} is at ${pc(a)} of its goal and has the most carryover to your other lifts, so it leads this cycle.`);
  why.push(`${std[b.id].n} is at ${pc(b)}, so it is the endurance focus${b.id==='cp'?' and gets a full conditioning block':''}.`);
  const blocks=b.id==='cp'?[{type:'engine',len},{type:'peak',len}]:[{type:'build',len},{type:'peak',len}];
  return finishCycle({kind:'cycle',n,focus:[a.id,b.id],blocks,why},weeksSinceTest);
}
// Max-out weeks land only when 12 or more training weeks have passed: two to four a year.
function finishCycle(c,since){c.since=since;c.test=since+cycleLen(c)>=12;return c}
// Claude may pick the two focus standards among the three widest gaps of each group and shorten
// blocks. Block types and their order stay. open(cycle) writes the first week, to compare the work.
function clampCycle(a,rules,since,gaps,open){
  if(!a||typeof a!=='object')return rules;
  const o=clone(rules),top=set=>gaps.filter(g=>set.includes(g.id)).slice(0,3).map(g=>g.id);
  if(Array.isArray(a.focus)){
    const h=a.focus.find(k=>top(HEAVY).includes(k)),w=a.focus.find(k=>top(WORK).includes(k));
    o.focus=[h||rules.focus[0],w||rules.focus[1]];
  }
  if(Array.isArray(a.blocks)&&a.blocks.length===rules.blocks.length){
    const len=rules.blocks.map((b,i)=>Math.round(clamp(+a.blocks[i]?.len||b.len,4,b.len))),t=len.reduce((x,y)=>x+y,0);
    if(t>=8&&t<=12)o.blocks=rules.blocks.map((b,i)=>({type:b.type,len:len[i]}));
  }
  if(Array.isArray(a.why)){const w=a.why.filter(t=>typeof t==='string'&&t.trim()).slice(0,6).map(t=>t.slice(0,320));if(w.length)o.why=w}
  finishCycle(o,since);
  return noHarder(open(o),open(rules))?o:rules;
}
// How much a week asks: main lifts, total weight, unloaded reps and seconds, conditioning.
const work=w=>w.sessions.map(s=>{
  const o={name:s.name,main:{},lb:0,body:0,cond:0};
  for(const b of s.blocks){
    if(b.kind==='cond')o.cond+=b.rounds*b.work;
    for(const i of b.items||[]){
      const n=b.rounds*(X[i.id].side?2:1)*(i.sec||i.reps);
      if(i.load)o.lb+=n*i.load;else o.body+=n;
      if(i.main)o.main[X[i.id].ref]=[i.load,b.rounds,i.reps];
    }
  }
  return o;
});
const sum=(a,k)=>a.reduce((t,s)=>t+s[k],0);
function noHarder(a,b){
  const A=work(a),B=work(b),main=Object.assign({},...B.map(s=>s.main));
  if(A.length>B.length||['lb','body','cond'].some(k=>sum(A,k)>sum(B,k)))return false;
  return A.every(s=>{
    const o=B.find(x=>x.name===s.name);
    return (!o||s.lb<=o.lb)&&Object.entries(s.main).every(([k,v])=>main[k]&&v.every((n,j)=>n<=main[k][j]));
  });
}
// Hold a week to a limit week: same session, same block, never more rounds, reps, time or load.
function easeTo(w,limit,p,pain=[]){
  for(const s of w.sessions){
    const o=limit.sessions.find(x=>x.name===s.name);if(!o)continue;
    for(const b of s.blocks){
      const l=o.blocks.find(x=>x.label===b.label&&x.kind===b.kind);if(!l||['warm','test'].includes(b.kind))continue;
      b.rounds=Math.min(b.rounds,l.rounds);
      if(b.kind==='cond'){b.work=Math.min(b.work,l.work);continue}
      for(const i of b.items){const t=l.items.find(x=>x.id===i.id);if(!t)continue;for(const k of ['reps','sec','load'])if(i[k]&&t[k])i[k]=Math.min(i[k],t[k])}
    }
    s.blocks=s.blocks.filter(b=>b.label!=='Mobility cool-down');
    lighten(s,p,pain);finalize(s,p);fit(s,pain);
  }
  return w;
}
function safeTest(s,p,pain,known){
  const keep=s.blocks.filter(b=>!b.std||mayTest(b.std,p,known));
  if(keep.length===s.blocks.length&&!staleWarm(s,pain)&&!validate({sessions:[s]},p,pain).length)return {s,changed:false};
  const t={...clone(s),t:testNo(s),blocks:clone(keep)};
  if(pain.length)applyPain(t,pain,p,{}); // warm-up and drills as well
  if(!t.blocks.some(b=>b.std)){
    t.rest=true;
    t.blocks=[restBlock('Nothing here can be tested safely now: the lift has no tested number yet, or the area hurts.')];
  }
  t.min=sessionMin(t);
  return {s:t,changed:true,left:validate({sessions:[t]},p,pain)};
}
// A session read from storage or a file is not trusted to have the shape the rules expect. Only known
// kinds, exercises, amounts and tests go on; everything after this may rely on it.
const amount=(v,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=hi;
const OLY_TEXT={pc:/\b(tall|power|hang|squat|muscle|bar|barbell)\s+cleans?\b|\bcleans\b/i,sn:/\bsnatch(es)?\b/i};
function soundText(how,p){
  if(typeof how!=='string')return undefined;
  const t=p.un?.pc?how.replace(CLEANS,LIGHT):how;
  return Object.keys(OLY_TEXT).some(k=>p.un?.[k]&&OLY_TEXT[k].test(t))?'2 min easy bike, 10 hip hinges, '+LIGHT+', 5 pogo jumps.':t;
}
const whole=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi,span=(v,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=hi,words=(v,n)=>typeof v==='string'&&v.length<=n;
function soundItem(i){
  if(!i||typeof i!=='object'||!isExercise(i.id))return null;
  const q={...i};
  for(const [k,hi] of [['reps',500],['sec',3600],['load',1200],['pct',10]])if(q[k]!==undefined&&!amount(q[k],hi))delete q[k];
  if(X[q.id].t==='load'){delete q.sec;if(!q.load)return null}else delete q.load;
  return q.reps||q.sec?q:null;
}
function soundBlock(b,p,test){
  if(!b||typeof b!=='object'||!words(b.kind,20)||!words(b.label,200))return null;
  const q={...b},lift=LIFTS.has(b.kind);
  if(!whole(q.rounds,1,60))q.rounds=lift?3:1;
  if(q.min!==undefined&&!amount(q.min,120))delete q.min;
  if(q.how!==undefined&&!words(q.how,2000))delete q.how;
  if(b.kind==='test'){
    if(typeof b.std!=='string'||!Object.hasOwn(std,b.std))return null;
    q.min=Math.max(q.min||0,!test&&BASE_MIN[b.std]||TEST_MIN[b.std]);q.items=[];return q;
  }
  delete q.std;if(b.kind!=='warm')delete q.min;
  if(!lift){
    if(b.kind==='cond'&&!((b.mode===undefined||['run','bike','hill'].includes(b.mode))&&span(b.work,3600)&&span(b.off,3600)))return null;
    if(!['warm','cond'].includes(b.kind))return null;
    if(b.kind==='warm'&&q.min===undefined)q.min=5;
    q.items=[];if(q.how!==undefined)q.how=soundText(q.how,p);
    q.drills=(Array.isArray(q.drills)?q.drills:[]).filter(d=>M.some(m=>m.id===d?.track)&&whole(d.level,0,20));
    return q;
  }
  if(!span(q.rest,900))q.rest=60;
  if(q.ramp!==undefined&&!span(q.ramp,60))delete q.ramp;
  const all=Array.isArray(b.items)?b.items:[];q.items=all.map(soundItem).filter(Boolean);
  if(!q.items.length)return null;
  if(q.items.length<all.length){q.label=X[q.items[0].id].n;q.kind=q.items.length>1?'superset':'straight'}
  return q;
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function sound(s,p){
  const old=Array.isArray(s.blocks)?s.blocks:[],blocks=old.map(b=>{
    const q=soundBlock(b,p,s.test===true);if(!q)return null;
    for(const k of ['items','drills'])if(q[k]&&!q[k].length&&b[k]===undefined)delete q[k];
    return same(q,b)?b:q;
  }).filter(Boolean),t={...s};
  if(!words(t.name,200))t.name='Session';if(!span(t.min,300))t.min=0;
  for(const k of ['test','rest'])if(t[k]!==undefined&&t[k]!==true)delete t[k];
  return Array.isArray(s.blocks)&&blocks.length===old.length&&blocks.every((b,i)=>b===old[i])&&same(t,s)?s:clone({...t,blocks:blocks.map(b=>({...b,items:b.items||[]}))});
}
// Nothing is left to train, or it cannot be made safe: a day of rest, never a long cool-down.
const restDay=(s,how)=>({s:{...clone(s),rest:true,min:1,blocks:[restBlock(how)]},changed:true,left:[]});
function safeSession(s,p,pain=[],known={}){
  const q=sound(s,p);
  if(!q.rest&&!trains(q))return restDay(q,'There is nothing to train in this session.');
  const r=judge(q,p,pain,known);
  if(r.left?.length)return restDay(q,'This session does not fit your numbers or the safety rules, so rest today. The next week is written afresh.');
  return q===s?r:{...r,changed:true,left:[]};
}
// A stored session, brought inside today's rules: earlier versions, backups and corrected
// numbers can leave loads or exercises behind that would not be written now.
function judge(s,p,pain,known){
  if(s.test)return safeTest(s,p,pain,known);
  // Only a test session, with its rest days and its own checks, may ask for a maximum lift.
  const maximum=b=>b.kind==='test'&&std[b.std]?.kind==='load',odd=s.blocks.some(maximum);
  if(!odd&&!staleWarm(s,pain)&&!validate({sessions:[s]},p,pain).length)return {s,changed:false};
  const t=clone(s);
  if(odd){
    t.blocks=t.blocks.filter(b=>!maximum(b));
    if(!trains(t))return restDay(t,'A maximum lift belongs in a test session, so there is nothing to do here.');
  }
  if(pain.length)applyPain(t,pain,p,{});
  for(const b of t.blocks){
    if(!strength(b))continue;
    if(b.items.some(i=>OLYMPIC.includes(i.id)&&p.un?.[X[i.id].ref])){ // the block a new week would have here
      const use=[['kbswing',10],['goblet',6],['medball',5]].filter(([id])=>allowed(id,p,pain)).slice(0,2);
      Object.assign(b,{label:'Hinge power',kind:use.length>1?'superset':'straight',rounds:4,rest:60,items:use.map(([id,reps])=>X[id].ref?{id,reps,load:Math.min(r5((p.v[X[id].ref]||GUESS[X[id].ref]*p.bw)*X[id].k*.7),capLoad(id,reps,p))}:{id,reps})});
      delete b.ramp;continue;
    }
    b.items=b.items.flatMap(i=>{
      if(!isExercise(i.id))return [];
      if(allowed(i.id,p,pain))return [i];
      const to=swapOptions(i.id,p,pain)[0];
      if(b.kind==='complex')b.kind='superset';
      return to?[swapItem(i,to,p,{})]:[];
    });
  }
  t.blocks=t.blocks.filter(b=>['warm','cond','test'].includes(b.kind)||b.items.length);
  if(!t.rest&&!trains(t))return restDay(t,'Nothing in this session fits your numbers, so rest today.');
  lighten(t,p,pain);finalize(t,p);fit(t,pain);
  return {s:t,changed:true,left:validate({sessions:[t]},p,pain)};
}
/* ---------- a competition ahead ---------- */
// Cautious coaching defaults, not measured limits. Strictest first: no lifting on the day, the day
// before and the day after; easy movement only three and two days before; half the sets from ten
// days before; no maximal tests in the last two weeks.
const PHASES=['off','easy','half','calm'];
function nearEvent(day,events){
  let best=null;
  for(const date of events){
    const d=dayNo(date)-dayNo(day);if(d<-1||d>14)continue;
    const phase=d<=1?'off':d<=3?'easy':d<=10?'half':'calm';
    if(!best||PHASES.indexOf(phase)<PHASES.indexOf(best.phase))best={phase,d,date};
  }
  return best;
}
function taper(s,near,has={}){
  if(s.rest)return s;
  if(near.phase==='off')return restDay(s,near.d<0?'The day after a competition is for recovery.':'No lifting on the day of a competition or the day before.').s;
  if(near.phase==='easy')return restDay(s,'Easy technique and mobility only. The lifting is done, now arrive fresh.').s;
  const half=near.phase==='half',t=clone(s);
  t.blocks=t.blocks.filter(b=>!(b.kind==='test'&&has[b.std]==null)&&!(half&&b.kind==='cond'));
  if(!trains(t))return restDay(s,'Tests and hard finishers wait until after your competition.').s;
  if(half)for(const b of t.blocks)if(LIFTS.has(b.kind))b.rounds=Math.ceil(b.rounds/2);
  t.min=sessionMin(t);
  return t;
}
const steady=v=>JSON.stringify(v,(k,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:1)):o);
// Swaps made in a shortened session are kept beside it: [{at,b,in,i,from,item}],
// at: which swap of the log it was, b, in and i: the block, its name and the place, from: the exercise that stood there.
function swapped(s,sw,p,pain){
  if(!Array.isArray(sw)||!sw.length||s.rest)return s;
  const t=clone(s);
  for(const q of sw){
    const item=soundItem(q?.item);if(!item||!allowed(item.id,p,pain)||tooHeavy(item,p))continue;
    const has=b=>LIFTS.has(b.kind)&&b.items.some(i=>i.id===q.from),here=b=>!!b&&has(b)&&b.items[q.i]?.id===q.from&&b.label===q.in,own=Number.isInteger(q.b)?t.blocks[q.b]:null,b=here(own)?own:t.blocks.find(here)||t.blocks.find(has);if(!b)continue;
    b.items[b.items[q.i]?.id===q.from?q.i:b.items.findIndex(i=>i.id===q.from)]=clone(item);if(b.kind==='complex')b.kind='superset';
  }
  finalize(t,p);
  return t;
}
// The session for one day. It is always worked out from the whole session (full), so a date or a pain
// report that goes away gives the plan back, and nothing is halved twice. was: the pain the week was
// written with. The phase a session was fitted to stays with it, also while pain makes it a day of rest. has: test results that are there already, which stay.
function sessionFor(s,p,pain,known,near,was=pain,has={}){
  if(!near&&!s.full&&!s.test&&steady(pain)===steady(was))return safeSession(s,p,pain,known);
  const {full,near:_,sw,...bare}=s,base=whole0(s)===s?bare:clone(full);delete base.full;delete base.near;delete base.sw;
  const own=x=>swapped(x,sw,p,pain),plain=own(safeSession(base,p,was,known).s),r=steady(pain)===steady(was)?plain:own(safeSession(base,p,pain,known).s),t=near?taper(r,near,has):r;
  const stds=x=>x.blocks.filter(b=>b.std&&b.kind==='test').length,less=steady(t)!==steady(plain)||(base.test&&stds(t)<stds(base));
  const want=less?{...t,full:base,...(sw?{sw}:{}),...(near&&(steady(t)!==steady(r)||s.near===near.phase)?{near:near.phase}:{})}:plain;
  return {s:want,changed:steady(want)!==steady(s),left:[]};
}
globalThis.ENG={whole:whole0,nearEvent,sessionFor,kilos,mostLoad,testNo,mayTest,easeTo,safeSession,worked,parseNum,inRange,implausible,view,capLoad,banned,allowed,swapOptions,swapIn,validate,finalize,spacedDays,testWait,rxOf,rxSame,evidence,isDone,strength,liftWeeks,testReady,testsLeft,slotFor,noHarder,AREAS,AREA_N,BLOCK,C,CAP,FLOOR,HEAVY,WORK,e1,fromOne,goal,shown,ratio,blockMin,sessionMin,build,testWeek,itemKey,readLogs,autoAdjust,clampAdj,swapItem,cycleLen,makeWeek,nextSlot,advance,rankGaps,writeCycle,finishCycle,clampCycle,fit};
}
