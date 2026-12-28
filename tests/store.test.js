const test=require('node:test'),A=require('node:assert');
require('../store.js');
const {FakeDb,FakeLs,settle}=require('./fakedb.js'),{createStore,flatten,unflatten,readAll}=STORE;
let n=0;
// Delays are shortened a hundredfold so the real scheduling code runs.
function device(db,{ls=new FakeLs,name='d'+(++n),readOnly=false,id='me',connect=true,clock}={}){
  const c=db.client({readOnly,name}),notes=[];
  const s=createStore({ls,device:name,now:clock||Date.now,later:(f,ms)=>setTimeout(f,ms/100).unref(),onNote:t=>notes.push(t)});
  s.identity(id);
  if(connect)s.connect(c.collection('main'),c.collection('rev'));
  return {s,c,ls,name,notes};
}
// After every test the devices must go quiet: no endless repairing of each other's writes.
const dbs=[];const Fake=class extends FakeDb{constructor(){super();dbs.push(this)}};
test.afterEach(async()=>{const db=dbs.at(-1);if(!db)return;await settle(250);const a=db.log.length;await settle(350);A.equal(db.log.length,a,'still writing: '+db.log.slice(-4).join(' | '))});
const log=(o={})=>({kind:'log',n:1,k:0,date:'2026-01-01',sets:{},...o});
const rx=(id,load=200,reps=5)=>({id,load,reps,rounds:4,main:1});
const main=db=>db.coll('main');

test('documents survive being split into fields and joined again',()=>{
  for(const d of [log({rx:{'2.0':rx('bs')},sets:{'2.0':[{w:1,r:2,d:1},{},{r:3}]},journal:{text:'a',rpe:7},tests:{bj:200}}),{bw:1,v:{bs:1},est:{},v0:{}},{kind:'mob',lv:{},days:{}},{kind:'week',sessions:[{a:[1]}],lift:{}}])A.deepEqual(unflatten(flatten(d)),d);
});
test('a save reaches the account and is only then called saved',async()=>{
  const db=new Fake,{s}=device(db);await settle();
  s.save('log-1',log({journal:{text:'hi'}}));A.equal(s.label(),'Saving…');
  await settle(120);A.equal(s.label(),'Saved');A.equal(main(db)['log-1'].journal.text,'hi');
});
test('the echo of our own write is no change, not even for empty groups',async()=>{
  const db=new Fake,{s}=device(db);await settle();
  s.save('log-1',log({rx:{},sets:{'2.0':[]},replaced:[]}));const mine=STORE.canon(s.docs['log-1']);
  await settle(150);A.equal(s.label(),'Saved');A.equal(STORE.canon(s.docs['log-1']),mine);
});
test('what another device takes back is shown at once, also when its checkpoint is late',async()=>{
  const db=new Fake,b=device(db),c=db.client(),ls=new FakeLs,s=createStore({ls,device:'late',later:(f,ms)=>setTimeout(f,ms/10).unref()});
  const rev=c.collection('rev'),late=q=>({...q,where:(...x)=>late(q.where(...x)),limit:n=>late(q.limit(n)),onSnapshot:(f,e)=>q.onSnapshot(v=>setTimeout(()=>f(v),slow),e)});let slow=0;
  s.identity('me');s.connect(c.collection('main'),{...late(rev),doc:rev.doc});await settle();
  s.save('profile',{bw:1,v:{},coach:false});await settle(250);s.update('profile',p=>{p.coach=true});await settle(250);A.equal(b.s.docs.profile.coach,true);
  slow=200;b.s.update('profile',p=>{p.coach=false});for(let i=0;i<50&&main(db).profile.coach;i++)await settle(3);await settle(4);
  A.equal(s.docs.profile.coach,false);await settle(400);A.equal(s.docs.profile.coach,false);A.equal(main(db).profile.coach,false);
});
test('another device that takes a tick back is still heard, also when all news is late',async()=>{
  const db=new Fake,a=device(db),b=device(db);await settle();
  a.s.save('log-1',log({rx:{'2.0':rx('bs')},sets:{'2.0':[{w:200,r:5}]}}));await settle(150);
  a.s.update('log-1',d=>{d.sets['2.0'][0].d=1});await settle(150);A.equal(b.s.docs['log-1'].sets['2.0'][0].d,1);
  db.slowEcho=60;b.s.update('log-1',d=>{delete d.sets['2.0'][0].d});await settle(500);
  for(const x of [a,b]){A.equal(x.s.docs['log-1'].sets['2.0'][0].d,undefined);A.equal(x.s.recovered.length,0)}
  A.equal(main(db)['log-1'].sets['2.0'][0].d,undefined);
});
test('two devices editing different parts of one session both survive',async()=>{
  const db=new Fake;main(db)['log-1']=log();
  const a=device(db),b=device(db);await settle();
  db.hold();a.s.update('log-1',d=>{d.journal={text:'from A'}});
  b.s.update('log-1',d=>{d.rx={'2.0':rx('bs')};d.sets['2.0']=[{w:200,r:5,d:1}]});
  for(let i=0;i<12;i++){await settle(30);await db.release();db.hold()}
  await db.release();await settle(200);
  const d=main(db)['log-1'];A.equal(d.journal?.text,'from A');A.deepEqual(d.sets['2.0'],[{w:200,r:5,d:1}]);
  A.deepEqual(a.s.docs['log-1'],b.s.docs['log-1']);A.equal(a.s.label(),'Saved');A.equal(b.s.label(),'Saved');
});
test('the same field changed twice keeps the other version as a recovered copy',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'old'}});
  const a=device(db),b=device(db);await settle();
  b.c.offline=true;a.s.update('log-1',d=>{d.journal.text='A'});await settle(120);
  b.s.update('log-1',d=>{d.journal.text='B'});await settle(20);b.c.back();b.s.retry();await settle(400);
  A.equal(main(db)['log-1'].journal.text,'B');A.ok(b.s.recovered.some(r=>r.data.journal.text==='A'));
});
test('a write that lands late does not remove a confirmed edit',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'x'}});
  const b=device(db);await settle();
  const stale=JSON.parse(JSON.stringify(main(db)['log-1']));
  b.s.update('log-1',d=>{d.sets={};d.journal.text='B edit'});await settle(150);A.equal(b.s.label(),'Saved');
  main(db)['log-1']={...stale,date:'2026-01-02'};db.emit();await settle(300);
  A.equal(main(db)['log-1'].journal.text,'B edit');A.equal(main(db)['log-1'].date,'2026-01-02');
});
test('a fresh device repairs a confirmed edit that version 1 overwrote long after',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'x'}});
  const a=device(db);await settle();a.s.update('log-1',d=>{d.journal.text='confirmed'});await settle(150);
  a.s.identity('other'); // that device is gone
  main(db)['log-1']=log({journal:{text:'x'}});db.emit();
  const fresh=device(db);await settle(300);
  A.equal(fresh.s.docs['log-1'].journal.text,'confirmed');A.equal(main(db)['log-1'].journal.text,'confirmed');
});
test('an unknown newer value stays, and the confirmed one is kept beside it, once',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'x'}});
  const a=device(db);await settle();a.s.update('log-1',d=>{d.journal.text='confirmed'});await settle(150);
  main(db)['log-1'].journal.text='typed in version 1';db.emit();await settle(300);
  A.equal(main(db)['log-1'].journal.text,'typed in version 1');
  A.equal(a.s.recovered.filter(r=>r.data.journal.text==='confirmed').length,1);
  const f=device(db);await settle(300);A.equal(f.s.recovered.length,0);A.equal(f.s.docs['log-1'].journal.text,'typed in version 1');
});
test('an interrupted checkpoint write is sent again by the device that made it',async()=>{
  const db=new Fake,a=device(db);await settle();a.s.save('mob',{kind:'mob',lv:{hip:1},days:{}});await settle(150);
  for(const k in db.coll('rev'))delete db.coll('rev')[k];
  const again=device(db,{ls:a.ls,name:a.name});await settle(200);A.equal(Object.keys(db.coll('rev')).length,1);A.equal(again.s.label(),'Saved');
});
test('two devices writing checkpoints together lose neither',async()=>{
  const db=new Fake;main(db).profile={bw:200,v:{bs:300,bn:200},est:{}};
  const a=device(db),b=device(db);await settle();
  a.s.update('profile',d=>{d.v.bs=310});b.s.update('profile',d=>{d.v.bn=210});await settle(400);
  A.deepEqual(main(db).profile.v,{bs:310,bn:210});
  main(db).profile={bw:200,v:{bs:300,bn:200},est:{}};
  const f=device(db);await settle(300);A.deepEqual(f.s.docs.profile.v,{bs:310,bn:210});
});
test('swap on one device, sets logged for the old exercise on another: never mixed',async()=>{
  const db=new Fake;main(db)['log-1']=log();
  const a=device(db),b=device(db);await settle();
  b.c.offline=true;
  a.s.update('log-1',d=>{d.rx={'2.0':rx('fs',150)};d.sets['2.0']=[{w:150,r:5,d:1}]});await settle(150);
  b.s.update('log-1',d=>{d.rx={'2.0':rx('bs',200)};d.sets['2.0']=[{w:200,r:5,d:1},{w:200,r:5,d:1}]});await settle(20);
  b.c.back();b.s.retry();await settle(500);
  const d=main(db)['log-1'];A.equal(d.rx['2.0'].id,'bs');A.deepEqual(d.sets['2.0'].map(q=>q.w),[200,200]);
  A.ok(b.s.recovered.some(r=>r.data.rx?.['2.0'].id==='fs'&&r.data.sets['2.0'][0].w===150));
});
test('typing during a slow save stays unsaved until it is sent too',async()=>{
  const db=new Fake,{s}=device(db);await settle();
  s.save('log-1',log({journal:{text:'a'}}));await settle(15);db.hold();await settle(15);
  s.update('log-1',d=>{d.journal.text='ab'});await db.release();A.notEqual(s.label(),'Saved');
  await settle(250);A.equal(main(db)['log-1'].journal.text,'ab');A.equal(s.label(),'Saved');
});
test('full or blocked storage is never reported as saved',()=>{
  const db=new Fake,{s}=device(db,{ls:new FakeLs(150),id:'local',connect:false});s.status='local';
  s.save('mob',{kind:'mob',lv:{},days:{},x:'y'.repeat(500)});A.equal(s.label(),'Not saved');A.equal(s.localOk,false);
});
test('offline edits survive a reload and are sent later',async()=>{
  const db=new Fake;main(db).mob={kind:'mob',lv:{hip:0},days:{}};
  const a=device(db);await settle();a.c.offline=true;a.s.update('mob',d=>{d.lv.hip=3});await settle(30);
  const again=device(db,{ls:a.ls,name:a.name});A.equal(again.s.docs.mob.lv.hip,3);await settle(200);A.equal(main(db).mob.lv.hip,3);
});
test('a visitor who may not write keeps the log on the device, quietly',async()=>{
  const db=new Fake,v=device(db,{readOnly:true});await settle();v.s.save('mob',{kind:'mob',lv:{hip:1},days:{}});await settle(150);
  A.equal(v.s.label(),'Saved on this device');A.equal(v.notes.length,0);
  const again=device(db,{ls:v.ls,name:v.name,readOnly:true});A.equal(again.s.docs.mob.lv.hip,1);
});
test('accounts on one browser never see each other',()=>{
  const db=new Fake,ls=new FakeLs,a=device(db,{ls,id:'anna',connect:false});a.s.save('log-1',log({journal:{text:'private'}}));
  const b=device(db,{ls,id:'local',connect:false});A.deepEqual(b.s.docs,{});b.s.identity('ben');A.deepEqual(b.s.docs,{});
});
test('a document missing from a snapshot is not a deletion',async()=>{
  const db=new Fake;main(db)['week-1']={kind:'week',n:1,cycle:1};const a=device(db);await settle();
  delete main(db)['week-1'];db.emit();await settle();A.ok(a.s.docs['week-1']);
});
test('a week is sent only after its cycle',async()=>{
  const db=new Fake,{s}=device(db);await settle();
  s.save('week-002',{kind:'week',n:2,cycle:1});s.save('cycle-1',{kind:'cycle',n:1});await settle(200);
  const order=db.log.filter(x=>x[1]==='main').map(x=>x[2]);A.ok(order.indexOf('cycle-1')<order.indexOf('week-002'));
});
test('unsent work left by version 1 is kept, and a clash is recoverable',async()=>{
  const db=new Fake,ls=new FakeLs;main(db)['log-1']=log({journal:{text:'cloud'},tests:{bj:200}});
  ls.setItem('judo:me',JSON.stringify({docs:{'log-1':log({journal:{text:'offline v1'}}),'log-2':log({k:1})},dirty:{'log-1':1,'log-2':1}}));
  const a=device(db,{ls});await settle(300);
  A.equal(main(db)['log-1'].journal.text,'offline v1');A.equal(main(db)['log-1'].tests.bj,200);A.ok(main(db)['log-2']);
  A.ok(a.s.recovered.some(r=>r.data.journal.text==='cloud'));
});
test('export reads every record past the 1,000 limit, or says it is incomplete',async()=>{
  const db=new Fake;for(let i=1;i<=520;i++)for(let k=0;k<4;k++)main(db)[`log-${i}-${k}`]=log({n:i,k});
  for(let i=0;i<1200;i++)main(db)['std-'+i]={kind:'std',id:'bs',date:i<600?'2026-01-01':'2026-05-0'+(1+i%9)};
  const a=device(db);await settle(400);const x=await a.s.exportAll();A.equal(x.complete,true);A.equal(Object.keys(x.docs).length,2080+1200);
  A.equal(Object.keys(a.s.docs).length,3280);
  for(let i=0;i<1000;i++)main(db)['z'+i]={kind:'std',id:'bs',date:'2026-01-01'};
  A.equal((await a.s.exportAll()).complete,false);await A.rejects(a.s.restore({profile:{bw:1}}),{code:'incomplete'});
});
test('restore replaces everything, keeps a copy, and can be put back',async()=>{
  const db=new Fake;Object.assign(main(db),{profile:{bw:200,v:{},est:{}},'log-1':log({journal:{text:'now'}})});
  const a=device(db),b=device(db);await settle();
  await a.s.restore({profile:{bw:180,v:{},est:{}},'log-9':log({n:9})});await settle(400);
  A.equal(main(db).profile.bw,180);A.equal(main(db)['log-1'].kind,'gone');A.equal(b.s.docs['log-1'].kind,'gone');A.ok(b.s.docs['log-9']);
  const old=a.s.recovered.find(r=>r.of==='*').data;A.equal(old['log-1'].journal.text,'now');
  await a.s.restore(old);await settle(400);A.equal(main(db)['log-1'].journal.text,'now');A.equal(main(db)['log-9'].kind,'gone');
});
test('a restore cut off half way finishes on the next start',()=>{
  const db=new Fake,ls=new FakeLs,a=device(db,{ls,id:'local',connect:false});a.s.save('log-1',log());a.s.save('mob',{kind:'mob',lv:{},days:{}});
  ls.setItem('judo2:local:stage',JSON.stringify({docs:{mob:{kind:'mob',lv:{hip:2},days:{}}},gone:['log-1']}));
  const b=device(db,{ls,id:'local',connect:false});A.equal(b.s.docs.mob.lv.hip,2);A.equal(b.s.docs['log-1'].kind,'gone');A.equal(ls.getItem('judo2:local:stage'),null);
});
test('restore is refused, and nothing changes, when the safety copy does not fit',async()=>{
  const db=new Fake,ls=new FakeLs(4000),a=device(db,{ls,id:'local',connect:false});a.s.status='local';a.s.save('log-1',log({journal:{text:'z'.repeat(2200)}}));
  await A.rejects(a.s.restore({mob:{kind:'mob',lv:{},days:{}}}),{code:'full'});A.equal(a.s.docs['log-1'].journal.text.length,2200);A.equal(a.s.docs.mob,undefined);
});
test('two tabs of one browser do not overwrite each other',()=>{
  const db=new Fake,ls=new FakeLs,a=device(db,{ls,id:'local',connect:false}),b=device(db,{ls,id:'local',connect:false});
  a.s.save('mob',{kind:'mob',lv:{hip:1},days:{}});b.s.save('log-1',log());a.s.update('mob',d=>{d.lv.hip=2});
  const c=device(db,{ls,id:'local',connect:false});A.equal(c.s.docs.mob.lv.hip,2);A.ok(c.s.docs['log-1']);
});

/* ---------- cases from the final review ---------- */
test('a device whose clock is behind keeps its later edit',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'x'}});const a=device(db),b=device(db,{clock:()=>Date.now()-2000});await settle();
  a.s.update('log-1',d=>{d.journal.text='A first'});await settle(200);A.equal(b.s.docs['log-1'].journal.text,'A first');
  b.s.update('log-1',d=>{d.journal.text='B later'});await settle(500);A.equal(main(db)['log-1'].journal.text,'B later');A.equal(a.s.docs['log-1'].journal.text,'B later');
  a.s.update('log-1',d=>{d.journal.text='A first'});await settle(300);b.s.update('log-1',d=>{d.journal.text='B later'});await settle(500);A.equal(main(db)['log-1'].journal.text,'B later');
});
test('truly simultaneous edits of one field: both devices agree and the other value is kept',async()=>{
  const db=new Fake;main(db)['log-1']=log({journal:{text:'x'}});const a=device(db),b=device(db);await settle();
  a.s.update('log-1',d=>{d.journal.text='from A'});b.s.update('log-1',d=>{d.journal.text='from B'});await settle(900);
  const v=main(db)['log-1'].journal.text,other=v==='from A'?'from B':'from A';A.equal(a.s.docs['log-1'].journal.text,v);A.equal(b.s.docs['log-1'].journal.text,v);
  A.ok([...a.s.recovered,...b.s.recovered].some(r=>r.data.journal.text===other));
});
test('a set logged offline for an exercise swapped elsewhere is kept with its prescription',async()=>{
  const db=new Fake,one=log({rx:{'2.0':rx('bs')},sets:{'2.0':[{w:200,r:5,d:1}]}});const a=device(db);await settle();a.s.save('log-1',one);const b=device(db);await settle(200);
  b.c.offline=true;
  a.s.update('log-1',d=>{d.replaced=[{key:'2.0',rx:d.rx['2.0'],sets:d.sets['2.0']}];delete d.sets['2.0'];delete d.rx['2.0']});await settle(200);
  b.s.update('log-1',d=>{d.sets['2.0'].push({w:205,r:5,d:1})});await settle(20);b.c.back();b.s.retry();await settle(600);
  const all=[...a.s.recovered,...b.s.recovered].map(r=>r.data),hit=all.find(d=>JSON.stringify(d.sets).includes('205'));
  A.ok(hit||JSON.stringify(main(db)['log-1']).includes('205'));if(hit)A.equal(hit.rx['2.0'].id,'bs');A.equal(main(db)['log-1'].replaced[0].sets[0].w,200);
});
test('a confirmed value is not given up while its copy cannot be stored',async()=>{
  const db=new Fake,ls=new FakeLs;main(db)['log-1']=log({journal:{text:'x'}});const a=device(db,{ls});await settle();
  a.s.update('log-1',d=>{d.journal.text='confirmed'});await settle(200);
  ls.quota=Object.values(ls.m).reduce((t,v)=>t+v.length,0)+40;
  main(db)['log-1']=log({journal:{text:'v1 text '+'z'.repeat(300)}});db.emit();await settle(300);A.equal(a.s.label(),'Not saved');
  A.ok(JSON.stringify(db.coll('rev')).includes('confirmed'));
  const f=device(db);await settle(400);A.ok(f.s.recovered.some(r=>r.data.journal.text==='confirmed'));
});
test('a document cut off after its checkpoint is created by any other device',async()=>{
  const db=new Fake,a=device(db);await settle();a.s.save('cycle-1',{kind:'cycle',n:1,focus:['bs']});await settle(200);
  delete main(db)['cycle-1'];a.s.identity('gone');const f=device(db);await settle(400);A.deepEqual(f.s.docs['cycle-1'],{kind:'cycle',n:1,focus:['bs']});A.ok(main(db)['cycle-1']);A.equal((await f.s.exportAll()).complete,true);
});
test('a week waits also while its cycle is already on the way',async()=>{
  const db=new Fake,{s}=device(db);await settle();db.hold();s.save('cycle-1',{kind:'cycle',n:1});await settle(20);s.save('week-002',{kind:'week',n:2,cycle:1});await settle(40);A.ok(!main(db)['week-002']);
  for(let i=0;i<12;i++){await db.release();db.hold();await settle(20);A.ok(!main(db)['week-002']||main(db)['cycle-1'])}await db.release();await settle(200);A.ok(main(db)['week-002']);
});
test('a restore without room changes nothing and never comes back later',async()=>{
  const db=new Fake,ls=new FakeLs,a=device(db,{ls,id:'local',connect:false});a.s.status='local';a.s.save('log-1',log({journal:{text:'mine'}}));
  const big={mob:{kind:'mob',lv:{},days:{},t:'q'.repeat(3000)}},used=()=>Object.values(ls.m).reduce((t,v)=>t+v.length,0);
  for(const room of [300,1500,3300,4200,5000,6100]){ls.quota=used()+room;await A.rejects(a.s.restore(big),{code:'full'});A.equal(ls.getItem('judo2:local:stage'),null);A.equal(a.s.docs['log-1'].journal.text,'mine')}
  ls.quota=Infinity;a.s.update('log-1',d=>{d.journal.text='newer'});A.equal(a.s.label(),'Saved on this device');
  const b=device(db,{ls,id:'local',connect:false});A.equal(b.s.docs['log-1'].journal.text,'newer');A.equal(b.s.docs.mob,undefined);A.equal(b.s.recovered.length,0);
});

/* ---------- cases from the second review ---------- */
test('an identical second set is not taken for the archived first one',async()=>{
  const db=new Fake,one=log({rx:{'2.0':rx('bs')},sets:{'2.0':[{w:200,r:5,d:1}]}});const a=device(db);await settle();a.s.save('log-1',one);const b=device(db);await settle(200);b.c.offline=true;
  a.s.update('log-1',d=>{d.replaced=[{key:'2.0',rx:d.rx['2.0'],sets:d.sets['2.0']}];delete d.sets['2.0'];delete d.rx['2.0']});await settle(200);
  b.s.update('log-1',d=>{d.sets['2.0'].push({w:200,r:5,d:1})});await settle(20);b.c.back();b.s.retry();await settle(600);
  const hit=[...a.s.recovered,...b.s.recovered].filter(r=>r.part);A.ok(hit.length);A.deepEqual(hit[0].data.sets['2.0'],[{},{w:200,r:5,d:1}]);A.equal(hit[0].data.rx['2.0'].id,'bs');
});
test('editing while a recovery is stuck does not destroy the confirmed value',async()=>{
  const db=new Fake,ls=new FakeLs;main(db)['log-1']=log({journal:{text:'x'}});const a=device(db,{ls});await settle();
  a.s.update('log-1',d=>{d.journal.text='confirmed'});await settle(200);const used=()=>Object.values(ls.m).reduce((n,v)=>n+v.length,0);
  main(db)['log-1']=log({journal:{text:'v1 text '+'z'.repeat(300)}});ls.quota=used()+60;db.emit();await settle(200);
  a.s.update('log-1',d=>{d.journal.text='edited on top'});await settle(300);A.ok(JSON.stringify(db.coll('rev')).includes('confirmed'));A.notEqual(a.s.label(),'Saved');
  ls.quota=Infinity;a.s.retry();await settle(700);A.equal(main(db)['log-1'].journal.text,'edited on top');A.ok(a.s.recovered.some(r=>r.data.journal.text==='confirmed'));
});
test('a failed restore removes only its own safety copy',async()=>{
  const db=new Fake,ls=new FakeLs,a=device(db,{ls,id:'local',connect:false});a.s.status='local';const A1={mob:{kind:'mob',lv:{hip:1},days:{}}},B1={mob:{kind:'mob',lv:{hip:2},days:{}}};
  a.s.save('mob',A1.mob);await a.s.restore(B1);await a.s.restore(A1);const keys=a.s.recovered.map(r=>r.key).join();A.equal(a.s.recovered.length,2);
  ls.quota=Object.values(ls.m).reduce((n,v)=>n+v.length,0)+200;await A.rejects(a.s.restore({mob:{kind:'mob',lv:{},days:{},t:'q'.repeat(3000)}}),{code:'full'});A.equal(a.s.recovered.map(r=>r.key).join(),keys);
});
test('a rival value survives an edit made while recovery is stuck',async()=>{
  const db=new Fake,ls=new FakeLs;main(db)['log-1']=log({journal:{text:'x'}});const a=device(db,{ls}),b=device(db);await settle();
  const used=()=>Object.values(ls.m).reduce((n,v)=>n+v.length,0);a.s.update('log-1',d=>{d.journal.text='AAA'});b.s.update('log-1',d=>{d.journal.text='BBB'});await settle(20);ls.quota=used()+500;await settle(200);
  a.s.update('log-1',d=>{d.journal.text='third'});await settle(200);ls.quota=Infinity;a.s.retry();await settle(700);
  const kept=JSON.stringify([a.s.recovered,b.s.recovered,db.coll('rev'),main(db)]);A.ok(kept.includes('AAA')&&kept.includes('BBB'));
});
