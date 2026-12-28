// Storage: a local copy first, then the person's private documents in the account.
//
// Every edit is kept as a set of changed fields {path: {was, now, at}} until the account
// holds it. Before the main document is written, the same changes go into this device's
// own checkpoint for that document. Checkpoints are never pruned, so an edit that a
// late or older writer overwrites can be recognised and put back.
//
// Keys: 'judo:<identity>' has the same shape as in version 1, so version 1 can read it.
//       'judo2:<identity>:*' belongs to version 2 only, and version 1 never touches it.
{
const SEP='\u001f';
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const canon=v=>JSON.stringify(v,(k,o)=>isObj(o)?Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:1)):o);
const clone=v=>JSON.parse(JSON.stringify(v));
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(36)};
const hashOf=s=>s==null?'-':hash(s)+s.length.toString(36);

/* ---------- documents as independent fields ---------- */
// A logged set belongs to the exercise and prescription it was done under, so its path
// carries a fingerprint of that prescription: sets of different exercises never mix.
function flatten(doc){
  const out={};
  const walk=(v,p)=>{
    if(isObj(v)&&Object.keys(v).length)for(const k in v){if(v[k]!==undefined)walk(v[k],p.concat(k))}
    else out[p.join(SEP)]=canon(v);
  };
  if(!doc)return out;
  if(doc.kind!=='log'){walk(doc,[]);return out}
  const {sets,rx,...rest}=doc;
  walk(rest,[]);
  for(const k in rx||{})out['rx'+SEP+k]=canon(rx[k]); // one prescription is one field
  for(const k in sets||{}){
    const tag=doc.rx?.[k]?hash(canon(doc.rx[k])):'0';
    (sets[k]||[]).forEach((s,i)=>{if(s&&Object.keys(s).length)out[['sets',k,tag,i].join(SEP)]=canon(s)});
  }
  return out;
}
function unflatten(flat){
  const doc={},keys=Object.keys(flat);
  if(!keys.length)return null;
  const put=(p,v)=>{let o=doc;p.slice(0,-1).forEach(k=>{if(!isObj(o[k]))o[k]={};o=o[k]});o[p.at(-1)]=v};
  const isLog=flat.kind==='"log"',sets=[];
  for(const key of keys.sort((a,b)=>a.length-b.length||(a<b?-1:1))){
    const p=key.split(SEP),v=JSON.parse(flat[key]);
    if(isLog&&p[0]==='sets'){sets.push([p,v]);continue}
    if(isObj(v)&&!Object.keys(v).length&&keys.some(k=>k.startsWith(key+SEP)))continue;
    put(p,v);
  }
  if(isLog){
    doc.sets={};
    for(const [p,v] of sets){
      const tag=doc.rx?.[p[1]]?hash(canon(doc.rx[p[1]])):'0';
      if(p[2]!==tag)continue;
      const a=doc.sets[p[1]]=doc.sets[p[1]]||[];
      while(a.length<+p[3])a.push({});
      a[+p[3]]=v;
    }
  }
  return doc;
}
// Fields that differ between two flat documents.
function changes(a,b,at){
  const c={};
  for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(a[k]!==b[k])c[k]={was:a[k]??null,now:b[k]??null,at};
  return c;
}
const fault=code=>Object.assign(new Error(code),{code});
const NOISE=new Set(['t0','t1','mins','date']); // when a session was opened is not worth a conflict
const setField=(flat,k,v)=>{if(v==null)delete flat[k];else flat[k]=v};
const same=(flat,k,v)=>(flat[k]??null)===(v??null);

/* ---------- reading without silent gaps ---------- */
const PAGE=1000,DAY0=Date.UTC(2000,0,1);
const dayText=n=>new Date(DAY0+n*864e5).toISOString().slice(0,10);
// Reads one kind in ranges; a full page is split and read again, never trusted.
async function readRange(col,kind,field,lo,hi,key){
  const q=await col.where('kind','==',kind).where(field,'>=',key(lo)).where(field,'<',key(hi)).limit(PAGE).get();
  if(q.metadata?.fromCache)return {docs:[],complete:false};
  if(q.docs.length<PAGE)return {docs:q.docs,complete:true};
  if(hi-lo<=1)return {docs:q.docs,complete:false};
  const mid=Math.floor((lo+hi)/2),a=await readRange(col,kind,field,lo,mid,key),b=await readRange(col,kind,field,mid,hi,key);
  return {docs:a.docs.concat(b.docs),complete:a.complete&&b.complete};
}
const RANGES=[['cycle','n',0,100000,n=>n],['week','n',0,100000,n=>n],['log','n',0,100000,n=>n],['std','date',0,40000,dayText]];
async function readAll(col){
  const out={};let complete=true;
  for(const r of RANGES){
    const q=await readRange(col,...r);
    complete=complete&&q.complete;
    for(const d of q.docs)out[d.id]=d.data();
  }
  for(const id of ['profile','mob']){
    const d=await col.doc(id).get();
    if(d.metadata?.fromCache)complete=false;
    if(d.exists)out[id]=d.data();
  }
  return {docs:clone(out),complete};
}

/* ---------- the store ---------- */
// o: {ls, now, later, device, onChange, onNote}
function createStore(o){
  const now=o.now||Date.now,later=o.later||((f,ms)=>setTimeout(f,ms));
  const S={id:null,docs:{},gen:0,status:'wait',localOk:true,recovered:[],ready:false,stuck:false,halted:false};
  let open={},marks={},remote={},col=null,cps=null,live=false,stops=[],raw={};
  let busy=new Set,queued=new Set,loaded=new Set,suspects={},seenCps={},held={};
  const K=()=>({env:'judo:'+S.id,open:`judo2:${S.id}:open`,cp:`judo2:${S.id}:cp`,rec:`judo2:${S.id}:rec`,stage:`judo2:${S.id}:stage`});
  const read=k=>{try{const s=o.ls.getItem(k);raw[k]=s;return s?JSON.parse(s):null}catch{return null}};
  const write=(k,v)=>{const s=JSON.stringify(v);if(raw[k]===s)return true;try{o.ls.setItem(k,s);if(o.ls.getItem(k)!==s)return false;raw[k]=s;return true}catch{return false}};
  const hasOpen=id=>!!open[id]&&Object.keys(open[id]).length>0;
  const dirtyMap=()=>Object.fromEntries(Object.keys(open).filter(hasOpen).map(i=>[i,1]));
  const changed=()=>o.onChange?.();

  function persist(){
    if(S.id==null)return false;
    const k=K();
    S.localOk=[write(k.open,open),write(k.cp,marks),write(k.rec,S.recovered),write(k.env,{docs:S.docs,dirty:S.id==='local'?{}:dirtyMap()})].every(Boolean);
    return S.localOk;
  }
  // Another tab of this browser may have written since: start from what is stored.
  function refresh(){
    if(S.id==null)return;
    const k=K();let same=true;
    try{same=[k.env,k.open,k.cp,k.rec].every(x=>o.ls.getItem(x)===(raw[x]??null))}catch{return}
    if(same||!S.localOk)return;
    load();
  }
  function load(){
    const k=K(),env=read(k.env);
    S.docs=env?.docs||{};open=read(k.open)||{};marks=read(k.cp)||{};S.recovered=read(k.rec)||[];
    return env;
  }
  function identity(id){
    stops.forEach(f=>f());stops=[];
    S.id=id;S.gen++;S.halted=S.stuck=false;col=cps=null;live=false;remote={};busy=new Set;queued=new Set;loaded=new Set;suspects={};seenCps={};held={};raw={};
    const env=load();S.ready=true;
    // Unsent work left by version 1: it has no field history, so it is compared on arrival.
    S.legacy=id==='local'?[]:Object.keys(env?.dirty||{}).filter(i=>!hasOpen(i)&&S.docs[i]);
    const st=read(K().stage);
    if(st&&!applyStage(st))S.halted=true; // nothing may be edited until the restore is whole
  }
  function note(entry){
    const key=hash(canon([entry.of,entry.why,entry.data]));
    if(S.recovered.some(r=>r.key===key))return null; // this copy exists already
    S.recovered.push({key,at:now(),...entry});
    return key;
  }
  // The copy must be on the device before the value it saves is given up anywhere else.
  function noteFirst(entries){
    const had=S.recovered.length;
    for(const e of entries)note(e);
    if(S.recovered.length===had||write(K().rec,S.recovered)){S.stuck=false;return}
    S.recovered.length=had;S.stuck=true;S.localOk=false;
    throw Object.assign(new Error('no room for a recovered copy'),{code:'norecovery'});
  }

  /* ---- editing ---- */
  function save(id,data){
    if(S.halted)throw new Error('A restore has to finish first.');
    refresh();
    const before=flatten(S.docs[id]),after=flatten(data),c=changes(before,after,now());
    if(!Object.keys(c).length)return;
    // Kept in the form it comes back in from the account (no empty groups), so the echo of our own
    // write is not taken for a change.
    S.docs[id]=unflatten(after);
    if(S.id!=='local'){
      const op=open[id]=open[id]||{};
      for(const k in c){
        const seen=marks[id]?.[k]?.at||0,at=Math.max(c[k].at,seen+1,(op[k]?.at||0)+1);
        op[k]={was:op[k]?op[k].was:c[k].was,now:c[k].now,at,old:[...(op[k]?.old||[]),hashOf(c[k].was)].slice(-40)};
        const p=k.split(SEP);
        if(p[0]==='sets'&&data?.rx?.[p[1]])op[k].rx=clone(data.rx[p[1]]);
      }
    }
    persist();
    if(S.id!=='local')schedule(id,700);
    changed();
  }
  const update=(id,fn)=>{refresh();const d=clone(S.docs[id]??null),r=fn(d);save(id,r===undefined?d:r)};
  const remove=id=>save(id,{kind:'gone'});

  /* ---- sending ---- */
  const wait={},tries={};
  const again=id=>{tries[id]=(tries[id]||0)+1;schedule(id,Math.min(300000,7500*2**tries[id]))}; // 15 s, then longer each time
  function schedule(id,ms){
    if(!col||!live)return;
    const gen=S.gen;
    clearTimeout(wait[id]);wait[id]=later(()=>{if(gen===S.gen)void push(id)},ms);
  }
  // The checkpoint this device keeps for one document: latest value and earlier known values per field.
  function mark(id,ops){
    const m=marks[id]=marks[id]||{};
    for(const k in ops){
      const e=ops[k],prev=m[k];
      if(prev&&prev.at>e.at)continue;
      const old=new Set([...(prev?.old||[]),...(prev?[hashOf(prev.now)]:[]),...(e.old||[]),hashOf(e.was)]);
      old.delete(hashOf(e.now));
      m[k]={now:e.now,at:e.at,old:[...old].slice(-60)};
      if(e.rx)m[k].rx=e.rx;
      if(e.aside)m[k].aside=1;
    }
    return m;
  }
  const bucket=id=>Number.parseInt(hash(id),36)%1000;
  const cpId=(id,dev)=>`cp-${id}-${dev}`;
  const packed=m=>Object.entries(m).map(([p,e])=>({p,...e}));
  const checkpoint=(id,m)=>clone({kind:'cp',of:id,dev:o.device,s:bucket(id),e:packed(m)});
  async function push(id){
    if(!col||!live||!hasOpen(id))return;
    if(busy.has(id)){queued.add(id);return}
    // A week needs its cycle: send the cycle first.
    const need=S.docs[id]?.kind==='week'?'cycle-'+S.docs[id].cycle:null;
    if(need&&(hasOpen(need)||busy.has(need))){if(!busy.has(need))await push(need);if(hasOpen(need)||busy.has(need)){schedule(id,1000);return}}
    busy.add(id);
    const gen=S.gen,main=col,side=cps,sent=clone(open[id]),alive=()=>gen===S.gen;
    try{
      // What other devices confirmed so far. This push comes after all of it.
      const others=await side.where('of','==',id).limit(PAGE).get();
      if(!alive())return;
      for(const d of others.docs)take(d,true);
      const before=known(Object.values(seenCps[id]||{})),numbered={};
      for(const k in sent)numbered[k]={...sent[k],at:Math.max(sent[k].at,(before[k]?.at||0)+1)};
      // A confirmed value that this device's edit never saw, and that the account lost meanwhile,
      // gets its copy before any checkpoint moves on.
      const first=await main.doc(id).get();
      if(!alive())return;
      const now0=flatten(first.exists?first.data():null),unseen=k=>before[k]&&before[k].now!==null&&!NOISE.has(k)&&before[k].now!==sent[k].now&&!same(now0,k,before[k].now)&&before[k].now!==sent[k].was&&!(sent[k].old||[]).includes(hashOf(before[k].now));
      const risk=Object.keys(sent).filter(unseen);
      const spare=[];
      if(risk.length){const kept={...now0};for(const k of risk)setField(kept,k,before[k].now);spare.push({of:id,why:'Replaced by another device or an earlier app version',data:unflatten(kept)})}
      for(const k in sent)for(const v of before[k]?.rivals||[]){const kept={...now0};setField(kept,k,v.now);spare.push({of:id,why:'Changed on two devices at the same time',data:unflatten(kept)})}
      if(spare.length)noteFirst(spare);
      const m=mark(id,numbered);
      await side.doc(cpId(id,o.device)).set(checkpoint(id,m));
      if(!alive())return;
      (seenCps[id]=seenCps[id]||{})[o.device]=packed(m);persist();
      let ok=false;
      for(let i=0;i<3&&!ok;i++){
        const snap=await main.doc(id).get();
        if(!alive())return;
        const theirs=snap.exists?clone(snap.data()):null,flat=flatten(theirs),was=canon(flat);
        noteFirst(applyOps(id,flat,sent,theirs));
        const next=unflatten(flat);
        if(canon(flat)!==was||!theirs)await main.doc(id).set(next);
        if(!alive())return;
        const back=await main.doc(id).get();
        if(!alive())return;
        const got=flatten(back.exists?back.data():null);
        noteFirst(applyOps(id,{...got},sent,clone(back.exists?back.data():null),true)); // sets that lost their place meanwhile
        ok=Object.keys(sent).every(k=>same(got,k,sent[k].now)||orphan(k,got));
        remote[id]=back.exists?clone(back.data()):null;
      }
      if(!ok)throw fault('unavailable');
      refresh();
      // Only what was sent is confirmed. Anything typed since stays open.
      for(const k in sent)if(open[id]?.[k]?.at===sent[k].at)delete open[id][k];
      if(open[id]&&!Object.keys(open[id]).length)delete open[id];
      settle(id);
      delete tries[id];
      S.status='ok';
    }catch(e){
      if(!alive())return;
      if(e?.code==='invalid_argument'){readOnly();return}
      S.status='fail';
      if(e?.code==='norecovery'){again(id);return}
      if(['not_granted','revoked','quota_exceeded'].includes(e?.code))o.onNote?.('Could not save to your account. It is kept on this device.');
      else again(id);
    }finally{
      if(alive()){
        busy.delete(id);
        if(queued.delete(id)||(S.status==='ok'&&hasOpen(id)))schedule(id,200);
        if(id.startsWith('cycle-')&&!hasOpen(id))for(const w in open)if(S.docs[w]?.kind==='week'&&'cycle-'+S.docs[w].cycle===id)schedule(w,0);
        persist();changed();
      }
    }
  }
  // A set whose exercise is no longer the one at that position cannot be stored there.
  const orphan=(k,flat)=>{
    const p=k.split(SEP);
    if(p[0]!=='sets'||p.length!==4)return false;
    const rx=flat['rx'+SEP+p[1]];
    return (rx?hash(rx):'0')!==p[2];
  };
  // Put local changes onto the account's version. If both changed one field, the local
  // value is used and the account's whole version is kept as a recovered copy.
  function applyOps(id,flat,ops,theirs,asideOnly){
    let clash=false;const copies=[],aside=[];
    for(const k in ops){
      const cur=flat[k]??null,e=ops[k];
      if(cur===e.now)continue;
      const known=cur===null||cur===e.was||(e.old||[]).includes(hashOf(cur));
      if(!known&&!NOISE.has(k))clash=true;
      setField(flat,k,e.now);
    }
    // Sets recorded under another prescription than the one that won.
    for(const k of Object.keys(flat))if(orphan(k,flat)){
      if(!(k in ops))clash=true;
      else if(ops[k].now!==null&&!archived(flat,k,ops[k].now))aside.push([k,ops[k]]);
      delete flat[k];
    }
    if(clash&&theirs&&!asideOnly)copies.push({of:id,why:'Changed on another device at the same time',data:theirs});
    if(aside.length)copies.push({of:id,part:true,why:'Sets logged for an exercise that was swapped elsewhere',data:setAsideLog(theirs,aside)});
    return copies;
  }
  function readOnly(){ // may read but not write: a visitor. Everything stays on this device.
    stops.forEach(f=>f());stops=[];
    col=cps=null;live=false;S.status='local';busy.clear();
    persist();changed();
  }

  /* ---- receiving ---- */
  // The visible document is the account's version with this device's unsent changes on top.
  function settle(id){
    const theirs=remote[id];
    if(theirs===undefined)return;
    const flat=flatten(theirs);
    if(hasOpen(id))applyOps(id,flat,open[id],theirs); // copies are made when it is sent
    const next=unflatten(flat);
    if(next)S.docs[id]=next;
  }
  // The listener can be slower than our own sending: it then still brings the version from before
  // an edit the account has already confirmed. True only if every difference is such an older value.
  function behind(id,data){
    if(!live||!remote[id])return false;
    const flat=flatten(data),cur=flatten(remote[id]),diff=Object.keys(changes(cur,flat));
    if(!diff.length)return false;
    const k=known(Object.values(seenCps[id]||{}));
    return diff.every(p=>k[p]&&same(cur,p,k[p].now)&&k[p].old.includes(hashOf(flat[p]??null)));
  }
  function arrive(id,data){
    if(behind(id,data)){held[id]=clone(data);suspect(id,true);return} // not shown before the account was read again
    delete held[id];
    remote[id]=clone(data);
    if(S.legacy?.includes(id)){
      S.legacy=S.legacy.filter(x=>x!==id);
      const mine=S.docs[id],c=changes(flatten(data),flatten(mine),now());
      for(const k in c)if(c[k].now===null)delete c[k]; // absent in the old copy is not a deletion
      if(Object.keys(c).length){
        try{noteFirst([{of:id,why:'Changed on this device with the earlier app version',data:clone(data)}])}catch{S.legacy.push(id);return}
        open[id]=Object.fromEntries(Object.entries(c).map(([k,e])=>[k,{...e,old:[hashOf(e.was)]}]));
        schedule(id,500);
      }
    }
    settle(id);suspect(id);
  }
  // Everything any device has confirmed for a document, one entry per field. Each push numbers
  // its fields above everything it has seen, so clocks do not decide. Two values that did not
  // know of each other are rivals: one is shown, the other must be kept as a copy.
  function known(list){
    const all={};
    for(const m of list)for(const {p,...e} of m){
      const a=all[p];
      if(!a){all[p]={...e,old:[...e.old],rivals:[]};continue}
      const ha=hashOf(a.now),he=hashOf(e.now),newer=e.at>a.at||(e.at===a.at&&he>ha),[n,l]=newer?[e,a]:[a,e];
      const rivals=[...a.rivals];
      if(ha!==he&&!n.old.includes(hashOf(l.now)))rivals.push({now:l.now,rx:l.rx});
      const old=[...new Set([...n.old,...l.old,...(ha===he?[]:[hashOf(l.now)])])].filter(h=>h!==hashOf(n.now));
      all[p]={now:n.now,at:n.at,rx:n.rx||l.rx,aside:n.aside||(l.now===n.now&&l.aside),old,rivals:rivals.filter(v=>!n.old.includes(hashOf(v.now))&&v.now!==n.now&&v.now!==null)};
    }
    return all;
  }
  function suspect(id,sure){
    if(!cps||!live||hasOpen(id))return;
    const flat=flatten(remote[id]||null),k=known(Object.values(seenCps[id]||{}));
    if(!sure&&!Object.keys(k).some(p=>k[p].rivals.length||(!same(flat,p,k[p].now)&&!settledOrphan(id,p,flat,k[p]))))return;
    if(suspects[id])return;
    const gen=S.gen;
    suspects[id]=true;later(()=>{delete suspects[id];if(gen===S.gen)void repair(id)},400);
  }
  // A set of an exercise that is no longer at that position is settled once a copy of it exists.
  const settledOrphan=(id,p,flat,e)=>orphan(p,flat)&&(e.now===null||e.aside||archived(flat,p,e.now));
  const archived=(flat,p,v)=>{ // already kept inside the log by the swap itself
    const [,key,tag,round]=p.split(SEP); // the same round, so two equal sets are not taken for one
    return JSON.parse(flat.replaced||'[]').some(q=>q.key===key&&q.rx&&hash(canon(q.rx))===tag&&q.sets?.[+round]&&canon(q.sets[+round])===v);
  };
  // Sets that lost their place, as a small log of their own.
  function setAsideLog(theirs,list){
    const d={kind:'log',n:theirs?.n,k:theirs?.k,rx:{},sets:{}};
    for(const [p,e] of list){ // each set keeps its round
      const [,key,,round]=p.split(SEP),a=d.sets[key]=d.sets[key]||[];
      if(e.rx)d.rx[key]=e.rx;
      while(a.length<=+round)a.push({});
      a[+round]=JSON.parse(e.now);
    }
    return d;
  }
  // The prescription itself is about to be restored, so its sets have a place again.
  const willReturn=(p,k,flat)=>{const q='rx'+SEP+p.split(SEP)[1];return !!k[q]&&k[q].now!==null&&!same(flat,q,k[q].now)&&k[q].old.includes(hashOf(flat[q]??null))&&hash(k[q].now)===p.split(SEP)[2]};
  // A confirmed edit is missing from the account's version. Read both again, then restore
  // it if the present value is an older known one, or keep both if it is something new.
  async function repair(id){
    if(!col||!live||hasOpen(id)||busy.has(id))return;
    const gen=S.gen;
    try{
      const [d,q]=await Promise.all([col.doc(id).get(),cps.where('of','==',id).limit(PAGE).get()]);
      if(gen!==S.gen||hasOpen(id))return;
      delete held[id];
      remote[id]=d.exists?clone(d.data()):null;
      const flat=flatten(remote[id]),lists=q.docs.map(x=>clone(x.data().e)),k=known(lists),fix={},lost={},aside=[],copies=[];
      const moved=p=>{const [t,key]=p.split(SEP),x=['rx',key].join(SEP);return (t==='rx'||t==='sets')&&!!k[x]&&!same(flat,x,k[x].now)&&!k[x].old.includes(hashOf(flat[x]??null))};
      for(const p in k){
        for(const v of k[p].rivals){const d={...flat};setField(d,p,v.now);copies.push({of:id,why:'Changed on two devices at the same time',data:unflatten(d)})}
        if(same(flat,p,k[p].now))continue;
        const cur=flat[p]??null;
        if(orphan(p,flat)&&!willReturn(p,k,flat)){if(!settledOrphan(id,p,flat,k[p]))aside.push([p,k[p]]);continue}
        if(k[p].old.includes(hashOf(cur))&&!moved(p))fix[p]={was:cur,now:k[p].now};
        else lost[p]={cur,...k[p]};
      }
      if(aside.length)copies.push({of:id,part:true,why:'Sets logged for an exercise that was swapped elsewhere',data:setAsideLog(remote[id],aside)});
      if(Object.keys(lost).length){
        const kept={...flat};for(const p in lost)setField(kept,p,lost[p].now);
        copies.push({of:id,why:'Replaced by another device or an earlier app version',data:unflatten(kept)});
      }
      if(copies.length)noteFirst(copies);
      const done={},top=p=>k[p].at+1;
      for(const p in lost)done[p]={was:lost[p].now,now:lost[p].cur,at:top(p),old:lost[p].old};
      for(const p in k)if(k[p].rivals.length&&!done[p])done[p]={was:k[p].now,now:k[p].now,at:top(p),old:[...k[p].old,...k[p].rivals.map(v=>hashOf(v.now))],rx:k[p].rx};
      for(const [p,e] of aside)done[p]={was:e.now,now:e.now,at:top(p),old:e.old,rx:e.rx,aside:1};
      if(Object.keys(done).length){
        const m=mark(id,done);
        await cps.doc(cpId(id,o.device)).set(checkpoint(id,m));
        (seenCps[id]=seenCps[id]||{})[o.device]=packed(m);
        if(gen!==S.gen)return;
      }
      if(Object.keys(fix).length){
        const next={...flat};for(const p in fix)setField(next,p,fix[p].now);
        S.docs[id]=unflatten(flat)||undefined;if(!S.docs[id])delete S.docs[id];
        save(id,unflatten(next));
        schedule(id,0);
      }else settle(id);
      persist();changed();
    }catch(e){if(gen===S.gen){if(held[id]&&!hasOpen(id)){remote[id]=held[id];delete held[id];settle(id)}again(id);wait['r'+id]=later(()=>{if(gen===S.gen)void repair(id)},60000);changed()}}
  }

  /* ---- connecting ---- */
  function connect(main,side){
    col=main;cps=side;live=false;
    const gen=S.gen,alive=()=>gen===S.gen&&col===main;
    const want=new Set(['profile','mob','cycle','week','std','log','gone','cp']);
    const fail=()=>{if(alive()){S.status='fail';persist();changed()}};
    const got=name=>{
      if(!want.has(name)||live)return;
      loaded.add(name);
      if(loaded.size<want.size)return;
      live=true;S.status='ok';
      for(const id in remote){settle(id);suspect(id)}
      for(const id in seenCps)if(!(id in remote))suspect(id); // created, but cut off before it arrived
      for(const id of S.legacy.splice(0)){ // the account does not have these yet
        const c=changes({},flatten(S.docs[id]),now());
        open[id]=Object.fromEntries(Object.entries(c).map(([k,e])=>[k,{...e,old:['-']}]));
      }
      heal();
      Object.keys(open).forEach(id=>schedule(id,0));
      persist();changed();
    };
    const doc=id=>main.doc(id).onSnapshot(d=>{
      if(!alive()||d.metadata?.fromCache)return;
      if(d.exists)arrive(id,d.data());
      got(id);persist();changed();
    },fail);
    const kind=(name,field)=>main.where('kind','==',name).orderBy(field,'desc').limit(PAGE).onSnapshot(q=>{
      if(!alive()||q.metadata?.fromCache)return;
      for(const d of q.docs)if(remote[d.id]===undefined||canon(remote[d.id])!==canon(d.data()))arrive(d.id,d.data());else delete held[d.id];
      if(q.docs.length>=PAGE)void older();
      got(name);persist();changed();
    },fail);
    let olderRun=false;
    const older=async()=>{ // more than one page of a kind: read the rest once
      if(olderRun)return;olderRun=true;
      try{const r=await readAll(main);if(alive()){for(const id in r.docs)if(remote[id]===undefined)arrive(id,r.docs[id]);persist();changed()}}catch{olderRun=false /* read again with the next change */}
    };
    stops=[doc('profile'),doc('mob'),kind('cycle','n'),kind('week','n'),kind('std','date'),kind('log','n'),kind('gone','kind'),
      side.where('kind','==','cp').limit(PAGE).onSnapshot(q=>{
        if(!alive()||q.metadata?.fromCache)return;
        for(const d of q.docs)take(d);
        if(q.docs.length>=PAGE)void readRange(side,'cp','s',0,1000,n=>n).then(r=>{if(alive()){r.docs.forEach(take)}}).catch(()=>{});
        got('cp');
      },fail)];
  }
  const topAt=e=>e.reduce((t,x)=>Math.max(t,x.at),0);
  function take(d,quiet){
    const v=d.data(),c=seenCps[v.of]=seenCps[v.of]||{};
    if(c[v.dev]&&topAt(c[v.dev])>topAt(v.e))return; // an older copy of one we have
    c[v.dev]=clone(v.e);
    if(!quiet&&(live||remote[v.of]!==undefined))suspect(v.of);
  }
  // This device's checkpoints must be in the account too. One lost on the way is sent again.
  function heal(){
    for(const id in marks){
      const there=Object.fromEntries((seenCps[id]?.[o.device]||[]).map(e=>[e.p,e.at]));
      if(Object.keys(marks[id]).some(p=>!(there[p]>=marks[id][p].at)))void cps.doc(cpId(id,o.device)).set(checkpoint(id,marks[id])).catch(()=>{});
    }
  }

  /* ---- backup and restore ---- */
  async function exportAll(){
    let complete=true,out=clone(S.docs);
    if(S.id!=='local'&&S.status!=='local'){
      complete=false;
      if(col&&live)try{const r=await readAll(col);complete=r.complete&&!Object.keys(seenCps).some(i=>!r.docs[i]&&S.docs[i]?.kind!=='gone'&&known(Object.values(seenCps[i])).kind?.now!=='"gone"'&&!hasOpen(i));out={...r.docs,...Object.fromEntries(Object.entries(S.docs).filter(([i])=>hasOpen(i)||!r.docs[i]))}}catch{}
    }
    for(const i in out)if(out[i]?.kind==='gone')delete out[i];
    return {app:'judo-strength-log',format:1,made:new Date(now()).toISOString(),complete,docs:clone(out),recovered:clone(S.recovered.filter(r=>r.data&&typeof r.data==='object'))};
  }
  // Replace everything with the backup. What is here now is kept first as one recovered copy.
  async function restore(newDocs,copies=[]){
    const gen=S.gen,present=await exportAll();
    if(gen!==S.gen)throw fault('moved');
    if(!present.complete)throw fault('incomplete');
    const added=note({of:'*',why:'Everything as it was before a restore',data:present.docs}),had=S.recovered.length-(added?1:0),undoCopy=()=>{S.recovered.length=had};
    S.recovered.push(...fresh(copies)); // the copies the backup brings along
    if(!write(K().rec,S.recovered)){undoCopy();throw fault('full')}
    const st={docs:clone(newDocs),gone:Object.keys(present.docs).filter(i=>!newDocs[i])},was=clone([S.docs,open]);
    if(!write(K().stage,st)){undoCopy();persist();throw fault('full')}
    if(applyStage(st))return;
    [S.docs,open]=was; // no room for the result: everything stays as it was
    dropStage();undoCopy();persist();changed();
    throw fault('full');
  }
  // Copies from elsewhere, with their dates, that are not here yet.
  const fresh=list=>{const have=new Set(S.recovered.map(r=>r.key));return clone(list||[]).map(r=>({...r,key:hash(canon([r.of,r.why,r.data]))})).filter(r=>!have.has(r.key)&&have.add(r.key))};
  const dropStage=()=>{try{o.ls.removeItem(K().stage)}catch{}delete raw[K().stage]};
  // Safe to repeat: a crash in between starts it again on the next load. Returns whether it is stored.
  function applyStage(st){
    for(const i in st.docs)save(i,st.docs[i]);
    for(const i of st.gone)save(i,{kind:'gone'});
    if(!persist())return false;
    dropStage();S.gen++;
    if(col){const c=col,x=cps;stops.forEach(f=>f());loaded=new Set;busy=new Set;connect(c,x)}
    return true;
  }
  function forget(key){refresh();S.recovered=S.recovered.filter(r=>r.key!==key);persist();changed()}

  return Object.assign(S,{
    save,update,remove,identity,connect,refresh,exportAll,restore,forget,note:e=>{noteFirst([e]);persist();changed()},
    pending:()=>Object.keys(open).filter(hasOpen).length,
    peek:id=>{try{return JSON.parse(o.ls.getItem('judo:'+id))?.docs||null}catch{return null}},
    // Recovered copies of another log on this device, with their dates. False when they do not fit.
    bringCopies(id,list){
      if(!list)try{list=JSON.parse(o.ls.getItem(`judo2:${id}:rec`))||[]}catch{return false}
      const more=fresh(list);if(!more.length)return true;
      const all=[...S.recovered,...more];if(!write(K().rec,all))return false;
      S.recovered=all;changed();return true;
    },
    clearLocal:id=>{try{for(const k of ['judo:'+id,...['open','cp','rec','stage'].map(x=>`judo2:${id}:${x}`)])o.ls.removeItem(k)}catch{}},
    retry:()=>Object.keys(open).forEach(id=>schedule(id,0)),
    label(){
      if(S.id===null||S.status==='wait')return 'Connecting…';
      if(S.halted||S.stuck)return 'Not saved';
      if(S.status==='ok'&&!this.pending())return 'Saved';
      if(!S.localOk)return 'Not saved';
      if(S.id==='local'||S.status==='local')return 'Saved on this device';
      return S.status==='ok'?'Saving…':'Waiting to sync';
    }
  });
}
globalThis.STORE={createStore,flatten,unflatten,changes,canon,readAll,readRange,hash};
}
