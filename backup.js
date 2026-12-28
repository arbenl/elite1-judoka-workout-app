// Checks a backup file completely before anything is replaced. Returns {docs} or {error}.
{
const {X,std,M}=LIB,E=ENG;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,int=(v,a,b)=>Number.isInteger(v)&&num(v,a,b);
const text=(v,n)=>typeof v==='string'&&v.length<=n,date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v));
const need=(ok,msg)=>{if(!ok)throw new Error(msg)};
const KINDS=['warm','cond','test','complex','superset','giant','straight'],AREA=v=>E.AREAS.includes(v);
// A name is text. A list with one name in it would be found here, and be something else to the rules.
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const goodRx=r=>obj(r)&&has(X,r.id)&&int(r.rounds,1,20)&&(r.load==null||num(r.load,0,1200))&&(r.reps==null||num(r.reps,0,500))&&(r.sec==null||num(r.sec,0,3600));
const goodItem=i=>obj(i)&&has(X,i.id)&&(i.reps!=null||i.sec!=null)&&(i.reps==null||num(i.reps,1,500))&&(i.sec==null||num(i.sec,1,3600))&&(X[i.id].t==='load'?i.sec==null&&num(i.load,1,1200):i.load==null||i.load===0);
// The block as it was before a swap: Undo swap puts it into the plan again.
const goodOld=b=>obj(b)&&KINDS.includes(b.kind)&&!['warm','cond','test'].includes(b.kind)&&text(b.label,200)&&int(b.rounds,1,60)&&num(b.rest,0,900)&&(b.min===undefined||num(b.min,0,120))&&['how','drills','std','work','off'].every(k=>b[k]===undefined)&&Array.isArray(b.items)&&b.items.length>0&&b.items.every(goodItem);
const goodSets=a=>Array.isArray(a)&&a.length<=60&&a.every(s=>obj(s)&&['w','r'].every(k=>s[k]===undefined||s[k]===''||num(s[k],0,5000)));
function goodSession(s,id){
  need(s?.sw===undefined||(Array.isArray(s.sw)&&s.sw.length<=1000&&s.sw.every(q=>obj(q)&&has(X,q.from)&&(q.at===undefined||num(q.at,0,1e14))&&(q.b===undefined||int(q.b,0,50))&&(q.in===undefined||text(q.in,200))&&(q.i===undefined||int(q.i,0,50))&&goodItem(q.item))),id+' has a swap that is not valid');
  need(obj(s)&&text(s.name,200)&&num(s.min,0,300)&&Array.isArray(s.blocks)&&s.blocks.length<=20,id+' has a damaged session');
  for(const b of s.blocks){
    need(obj(b)&&KINDS.includes(b.kind)&&text(b.label,200)&&int(b.rounds,1,60)&&(b.how===undefined||text(b.how,2000)),id+' has a damaged block');
    need(b.min===undefined||num(b.min,0,120),id+' has a damaged block');
    need(b.kind!=='test'||has(std,b.std),id+' tests something unknown');
    need(b.kind!=='cond'||(num(b.work,0,3600)&&num(b.off,0,3600)),id+' has damaged conditioning');
    need((b.drills||[]).every(q=>M.some(m=>m.id===q.track)&&int(q.level,0,20)),id+' has an unknown drill');
    need((b.items||[]).every(goodItem),id+' has an exercise that is not valid');
    need(['warm','cond','test'].includes(b.kind)||(b.items?.length>0&&num(b.rest,0,900)),id+' has an empty block');
  }
}
const CHECK={
  profile(d){
    need(num(d.bw,60,560),'the bodyweight is out of range');need(obj(d.v),'the profile has no numbers');
    for(const k in d.v)need(has(std,k)&&num(d.v[k],0,6000),'a standard in the profile is not valid');
    for(const k of ['est','v0','ok','tested','trained'])need(d[k]===undefined||obj(d[k]),'the profile is damaged');
    need(d.unit===undefined||['lb','kg'].includes(d.unit),'the unit is unknown');
    need(d.events===undefined||(obj(d.events)&&Object.keys(d.events).length<=1000&&Object.keys(d.events).every(date)),'a competition date is not valid');
  },
  mob(d){
    need(obj(d.lv)&&obj(d.days),'the mobility log is damaged');
    for(const k in d.lv)need(M.some(m=>m.id===k)&&int(d.lv[k],0,20),'a mobility level is not valid');
    for(const k in d.days)need(date(k)&&obj(d.days[k]),'a mobility day is not valid');
  },
  cycle(d,id){
    need('cycle-'+d.n===id&&int(d.n,1,9999),id+' has the wrong number');
    need(Array.isArray(d.focus)&&d.focus.length>0&&d.focus.length<=2&&d.focus.every(f=>has(std,f)),id+' has no valid focus');
    need(Array.isArray(d.blocks)&&d.blocks.length>0&&d.blocks.length<4&&d.blocks.every(b=>has(E.BLOCK,b.type)&&int(b.len,1,12)),id+' has no valid blocks');
    need(Array.isArray(d.why)&&d.why.every(t=>text(t,2000)),id+' is damaged');
  },
  week(d,id,all){
    need('week-'+String(d.n).padStart(3,'0')===id&&int(d.n,1,99999),id+' has the wrong number');
    const c=all['cycle-'+d.cycle];need(c&&c.kind==='cycle',id+' belongs to a cycle that is not in the file');
    need(int(d.cycle,1,9999)&&int(d.b,0,c.blocks.length-1)&&int(d.wk,0,20)&&num(d.ph,0,20)&&date(d.start),id+' has no valid place in its cycle');
    need(d.test||has(E.BLOCK,d.block),id+' has no valid block');need(obj(d.lift),id+' is damaged');
    need(Array.isArray(d.sessions)&&d.sessions.length>0&&d.sessions.length<=4&&Array.isArray(d.days)&&d.days.length>=d.sessions.length&&d.days.every(n=>int(n,0,6)),id+' has no valid sessions');
    need(d.pain===undefined||(Array.isArray(d.pain)&&d.pain.every(AREA)),id+' is damaged');
    need(d.owed===undefined||(obj(d.owed)&&Array.isArray(d.owed.left)&&d.owed.left.every(n=>int(n,0,3))),id+' is damaged');
    need(d.resume===undefined||(obj(d.resume)&&int(d.resume.cycle,1,9999)&&has(all,'cycle-'+d.resume.cycle)&&int(d.resume.b,0,2)&&int(d.resume.wk,0,20)&&num(d.resume.ph,0,20)&&obj(d.resume.lift)),id+' is damaged');
    need(d.left===undefined||(Array.isArray(d.left)&&d.left.every(n=>int(n,0,3))),id+' is damaged');
    need(d.why===undefined||(Array.isArray(d.why)&&d.why.every(t=>text(t,2000))),id+' is damaged');
    for(const s of d.sessions){goodSession(s,id);if(s.full!==undefined)goodSession(s.full,id)}
    need(d.hurt===undefined||(obj(d.hurt)&&(d.hurt.was===undefined||(Array.isArray(d.hurt.was)&&d.hurt.was.every(AREA)))),id+' is damaged');
  },
  log(d,id,all){
    // The plan may be gone (undone on another device): then the log stands alone and is kept.
    const w=all['week-'+String(d.n).padStart(3,'0')],s=w?.kind==='week'&&!id.startsWith('log-old-')&&(d.born==null||w.born==null||d.born===w.born)?w.sessions[d.k]:null;
    need(int(d.n,1,99999)&&int(d.k,0,3)&&(id.startsWith('log-old-')||`log-${String(d.n).padStart(3,'0')}-${d.k}`===id),id+' has the wrong number');
    need(d.date===undefined||date(d.date),id+' has no valid date');
    const at=k=>/^\d{1,2}\.\d{1,2}$/.test(k)&&(!s||d.rx?.[k]||s.blocks[k.split('.')[0]]?.items?.[k.split('.')[1]]!==undefined);
    need(d.sets===undefined||obj(d.sets),id+' is damaged');
    for(const k in d.sets||{})need(at(k)&&goodSets(d.sets[k]),id+' has sets that fit no exercise');
    for(const k in d.rx||{})need(goodRx(d.rx[k]),id+' has a damaged prescription');
    need(d.replaced===undefined||(Array.isArray(d.replaced)&&d.replaced.every(q=>obj(q)&&goodSets(q.sets||[])&&(!q.rx||goodRx(q.rx))&&(!q.block||goodOld(q.block))&&(q.text===undefined||text(q.text,2000)))),id+' is damaged');
    for(const k in d.tests||{})need(has(std,k)&&num(d.tests[k],0,6000),id+' has a test result that is not valid');
    need((d.mins==null||num(d.mins,-1e7,1e7))&&(d.own==null||num(d.own,1,300)),id+' has a duration that is not valid');need(d.t1==null||num(d.t1,0,1e14),id+' has a time that is not valid');
    need(d.stopped===undefined||date(d.stopped),id+' has no valid date');need(d.hurt===undefined||(obj(d.hurt)&&Object.keys(d.hurt).every(k=>/^\d{1,15}$/.test(k)&&obj(d.hurt[k])&&Object.keys(d.hurt[k]).every(AREA))),id+' is damaged');
    const j=d.journal;need(j===undefined||(obj(j)&&(j.text===undefined||text(j.text,50000))&&(j.rpe==null||num(j.rpe,1,10))),id+' has a damaged journal');
  },
  std(d,id){need(has(std,d.id)&&num(d.raw,0,6000)&&num(d.one,0,6000)&&date(d.date),id+' is not valid')}
};
const ID={profile:/^profile$/,mob:/^mob$/,cycle:/^cycle-\d+$/,week:/^week-\d{3,}$/,log:/^log-(\d{3,}-\d|old-[\w-]+)$/,std:/^std-[\w-]+$/};
// The kind of a document follows from its name; one that says otherwise is not ours.
function kindOf(id,d){
  const own=['profile','mob'].includes(id)?id:null,kind=own||d?.kind;
  return obj(d)&&['string','undefined'].includes(typeof d.kind)&&(!own||d.kind===undefined||d.kind===own)&&has(CHECK,kind)&&ID[kind].test(id)?kind:null;
}
function checkDoc(id,d,all){const kind=kindOf(id,d);if(!kind)return false;try{CHECK[kind](d,id,all);return true}catch{return false}}
// Names that the app joins into paths, or that mean something to the language itself, never occur
// in a log. With them a file could be read one way here and another way later.
function plainNames(v){
  if(!v||typeof v!=='object')return true;
  if(Array.isArray(v))return v.every(plainNames);
  return Object.keys(v).every(k=>!/[\u0000-\u001f]/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&plainNames(v[k]));
}
// Recovered copies in a backup. One that cannot be checked completely is kept for reading only.
function checkCopies(f){
  need(f.recovered===undefined||(Array.isArray(f.recovered)&&f.recovered.length<=5000),'its recovered copies are damaged');
  return (f.recovered||[]).filter(r=>!obj(r)||r.data!==undefined).map(r=>{ // an empty copy holds nothing to bring back
    need(obj(r)&&text(r.of,80)&&text(r.why,300)&&num(r.at,0,1e14)&&obj(r.data),'a recovered copy is damaged');
    // Deleted is deleted: such an entry holds nothing else, and never stands for the numbers of the person.
    const good=(id,d,all)=>d?.kind==='gone'?!['profile','mob'].includes(id)&&Object.keys(d).length===1:checkDoc(id,d,all);
    const fine=r.of==='*'?obj(r.data.profile)&&Object.entries(r.data).every(([id,d])=>good(id,d,r.data)):r.data.kind!=='gone'&&good(r.of,r.data,r.data.kind==='log'?{}:f.docs);
    return {of:r.of,why:r.why,at:r.at,data:r.data,...(r.part===true?{part:true}:{}),...(fine&&r.raw!==true?{}:{raw:true})};
  });
}
function checkBackup(raw){
  try{
    need(raw.length<30e6,'the file is too large');
    let f;try{f=JSON.parse(raw)}catch{throw new Error('this is not a backup file')}
    need(obj(f)&&f.app==='judo-strength-log'&&obj(f.docs),'this is not a backup of this app');
    need(plainNames(f.docs)&&plainNames(f.recovered),'it holds names that do not belong in a log');need(f.format===1,'it was made by a newer version of the app');need(f.complete===true,'the file says it is incomplete');
    need(obj(f.docs.profile),'it has no profile');
    for(const id in f.docs){
      const d=f.docs[id],kind=kindOf(id,d);
      need(kind,`“${id.slice(0,40)}” is not part of this app`);
      CHECK[kind](d,id,f.docs);
    }
    return {docs:f.docs,copies:checkCopies(f)};
  }catch(e){return {error:e.message}}
}
globalThis.BACKUP={checkBackup,checkDoc};
}
