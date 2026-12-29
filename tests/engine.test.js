// node test.js
const test=require('node:test'),A=require('node:assert');require('../library.js');require('../engine.js');
const E=ENG,X=LIB.X;
// Made-up sample athlete, not a real person.
const P=()=>({bw:200,v:{bs:330,bn:240,fs:320,dl:385,pc:205,sn:145,vj:65,bj:210,pu:7,gi:5,ps:35,pl:90,cp:2300},est:{bj:1,gi:1,cp:1}});
const cyc=(o={})=>({n:1,focus:['bs','pu'],blocks:[{type:'build',len:6},{type:'peak',len:6}],test:true,...o});
const wk=(o={})=>E.makeWeek({p:P(),cycle:cyc(),n:1,b:0,wk:0,ph:0,...o});
const logs=(w,f)=>w.sessions.map(s=>{const sets={},rx={},tests={};s.blocks.forEach((b,bi)=>{if(s.test&&b.std)tests[b.std]=1;(b.items||[]).forEach((i,ii)=>{rx[bi+'.'+ii]=E.rxOf(b,ii);sets[bi+'.'+ii]=Array.from({length:b.rounds},()=>f(i))})});return{done:true,sets,rx,tests,journal:{rpe:7}}});
const asIs=i=>({w:i.load,r:i.reps||i.sec,d:1});
const D4=[0,1,3,5],sv=(o={})=>({feel:'ok',sore:2,areas:[],pain:[],days:D4,mat:2,...o});
const items=w=>w.sessions.flatMap(s=>s.blocks.flatMap(b=>b.items||[])),clean=(w,p=P())=>A.deepEqual(E.validate(w,p),[]);
const squat=w=>w.sessions[0].blocks.find(b=>b.items.some(i=>i.main));

test('library ids and swaps resolve',()=>{for(const k in X){const x=X[k];if(x.t==='load')A.ok(LIB.std[x.ref]&&x.k,k);for(const a of x.alt)A.ok(X[a],k+'->'+a)}});
test('every session in every state is 45-60 min and well formed',()=>{let lo=99,hi=0,n=0;
 for(const type of['build','peak','engine'])for(const len of[4,5,6])for(let ph=0;ph<=len;ph+=.5)for(const vol of[-2,-1,0,1,2])for(const cond of[-2,-1,0])for(const count of[2,3,4])for(const focus of[['bs','pu'],['bn','cp'],['dl','ps'],['fs','gi'],['sn','pl'],['pc','pu']])for(const ease of[[],['legs'],['back','grip']])for(const base of ph?[[]]:[[],['bj','gi','cp']]){
  const w=E.makeWeek({p:P(),cycle:cyc({focus,blocks:[{type,len}]}),n:1,b:0,wk:Math.floor(ph)%len,ph,vol,cond,count,ease,base});
  A.equal(w.sessions.length,count);const bad=E.validate(w,P());if(bad.length)A.fail(bad.join('; ')+' '+type+ph+focus);
  for(const s of w.sessions){n++;const t=s.blocks.reduce((a,b)=>a+E.blockMin(b),0);lo=Math.min(lo,t);hi=Math.max(hi,t);
   A.ok(t<=60.01&&t>=44.9,`${type} ${s.name} ${t} v${vol} c${count} ${focus}`);
   if(!s.blocks.some(b=>b.kind==='giant'))A.fail('no core');
   for(const b of s.blocks)for(const i of b.items){A.ok(X[i.id]);A.ok((i.reps||i.sec)>0,i.id);if(X[i.id].t==='load')A.ok(i.load>=5&&i.load<=420,i.id+i.load)}}}
 console.log('sessions checked',n,'range',lo.toFixed(1),hi.toFixed(1))});
test('test week covers all 13 standards in 45-60 min',()=>{const t=E.testWeek(P());A.deepEqual(t.flatMap(s=>s.blocks.filter(b=>b.std).map(b=>b.std)).sort(),LIB.S.map(s=>s.id).sort());t.forEach(s=>A.ok(s.min>=45&&s.min<=60,s.name+s.min))});
test('baselines land once, for 3 and 4 day weeks',()=>{for(const count of[3,4]){const w=wk({count,base:['bj','gi','cp']});A.equal(w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='test').length,3)}});
test('easy doubles the step and adds work, hard holds load and cuts work',()=>{
 const w=wk({ph:1,wk:1}),l=logs(w,asIs),go=f=>E.advance({prev:w,cycle:cyc(),p:P(),adj:E.autoAdjust({feel:f,sore:2,days:[0,1,3,5]},w,l)});
 const [e,o,h]=['easy','ok','hard'].map(go);
 A.equal(e.ph-w.ph,2*(o.ph-w.ph));A.equal(h.ph,w.ph);
 const m=q=>squat(q).items[0].load;A.ok(m(e)>m(o)&&m(o)>m(h));A.equal(m(h),m(w));A.ok(squat(e).rounds>squat(o).rounds&&squat(h).rounds<squat(w).rounds)});
test('hard plus very sore reduces frequency',()=>{const w=wk(),a=E.autoAdjust({feel:'hard',sore:5,days:[0,1,3,5]},w,logs(w,asIs));A.equal(a.count,3);A.equal(a.vol,-2)});
test('easy with high effort or missed sessions does not jump',()=>{const w=wk(),l=logs(w,asIs);l.forEach(q=>q.journal.rpe=9);A.equal(E.autoAdjust({feel:'easy',sore:1,days:[1,2,3,4]},w,l).step,1);A.equal(E.autoAdjust({feel:'easy',sore:1,days:[1,2,3,4]},w,[l[0]]).step,0);A.equal(E.autoAdjust({feel:'easy',sore:4,days:[1,2,3,4]},w,l).why.filter(t=>/two steps instead/.test(t)).length,0)});
test('missed reps lower that lift only',()=>{const w=wk(),l=logs(w,i=>i.id==='bs'?{w:i.load,r:i.reps-2,d:1}:asIs(i)),a=E.autoAdjust({feel:'ok',sore:2,days:[1,2,3,4]},w,l);A.deepEqual(a.lift,{bs:-.05})});
test('coach can only make a week easier than the rules',()=>{
 const rules=E.autoAdjust(sv({feel:'hard',sore:5,areas:['legs','core']}),wk(),[]);
 const a=E.clampAdj({step:2,vol:2,cond:1,count:4,ease:[],lift:{bs:.05},swaps:[{from:'plank',to:'dl'},{from:'pushup',to:'plyopush'},{from:'bn',to:'floor'},{from:'constructor',to:'bs'}],why:['x']},rules);
 A.equal(a.step,0);A.equal(a.vol,-2);A.equal(a.cond,rules.cond);A.equal(a.count,rules.count);A.deepEqual(a.ease,['legs','core']);A.equal(a.lift.bs,0);A.deepEqual(a.swaps,[{from:'bn',to:'floor'}]);
 A.deepEqual({...E.clampAdj('nope',rules),source:'rules'},rules)});
test('swaps apply and stay inside the hour',()=>{for(const k in X)for(const to of X[k].alt){const w=wk({swaps:[{from:k,to}]});w.sessions.forEach(s=>{A.ok(s.min<=60&&s.min>=45,k+to+s.min);A.ok(!s.blocks.some(b=>b.items.some(i=>i.id===k)))})}});
test('a full year: 8-12 week cycles, 2-4 max-out rounds, rotating focus',()=>{for(const len of[4,5,6]){
 const p=P(),past=[];let n=1,since=0,tests=0,c=E.writeCycle({p,past,n:1,len,weeksSinceTest:0}),w=E.makeWeek({p,cycle:c,n,b:0,wk:0,ph:0});
 A.deepEqual(c.focus,['bs','pu']);p.est={};
 while(n<52){const l=logs(w,asIs),a=E.autoAdjust(sv({feel:['ok','easy','hard'][n%3]}),w,l),left=E.testsLeft(w,l);let q=E.advance({prev:w,cycle:c,adj:{...a,days:D4},p,left});
  since=w.test?0:since+1;
  if(!q){const L=E.cycleLen(c);A.ok(L>=8&&L<=12);past.push(c);c=E.writeCycle({p,past,n:past.length+1,len,weeksSinceTest:since});A.notDeepEqual(c.focus,past.at(-1).focus);q=E.makeWeek({p,cycle:c,n:n+1,b:0,wk:0,ph:0})}
  clean(q,p);if(q.test&&!w.test)tests++;w=q;n=w.n}
 console.log('len',len,'max-out rounds',tests);A.ok(tests>=2&&tests<=4,len+' '+tests)}});
test('goals use bodyweight and the stated rep max',()=>{const p=P();A.deepEqual(E.goal('bs',p),[400,450]);A.equal(E.goal('fs',p)[0],405);A.equal(E.goal('fs',{...p,made:2})[0],380);A.equal(Math.round(E.shown('bs',p)),300);A.equal(E.shown('fs',p),320)});

/* ---------- cases from the independent review ---------- */
test('no load ever passes what the stored maximum allows, however easy it gets',()=>{
 const p=P(),c=cyc();let w=E.makeWeek({p,cycle:c,n:1,b:0,wk:0,ph:0});
 for(let i=0;i<11;i++){const l=logs(w,x=>x.main?{w:x.load*1.05,r:x.reps+2,d:1}:asIs(x));w=E.advance({prev:w,cycle:c,adj:{...E.autoAdjust(sv({feel:'easy'}),w,l),days:D4},p});clean(w,p);
  for(const x of items(w))if(x.main){const max=p.v[X[x.id].ref];A.ok(x.load<=.97*max/(1+x.reps/30)+.01);A.equal(x.pct,+(x.load/max).toFixed(3))}}});
test('82,5 is eighty-two and a half, and thousands only where they make sense',()=>{
 A.equal(E.parseNum('82,5'),82.5);A.equal(E.parseNum(' 102.5 '),102.5);A.equal(E.parseNum('3,200',true),3200);A.equal(E.parseNum('3.200',true),3200);A.equal(E.parseNum('3,200'),3.2);
 for(const t of['','abc','1e5','-5','1,2,3','12kg'])A.ok(Number.isNaN(E.parseNum(t)),t);A.ok(!E.inRange('bs',5000)&&!E.inRange('cp',3.2)&&E.inRange('cp',3200))});
test('an implausible stored maximum is not used until confirmed',()=>{
 const p={...P(),v0:P().v};p.v={...p.v,bs:825};p.v0={...p.v};const q=E.view(p);A.equal(q.un.bs,1);A.equal(q.v.bs,240);
 A.ok(items(E.makeWeek({p:q,cycle:cyc(),n:1,b:0,wk:0,ph:0})).find(i=>i.id==='bs').load<=145);A.ok(!E.view({...p,ok:{bs:825}}).un.bs);A.ok(E.view({...p,ok:{bs:800}}).un.bs)});
test('training bests do not make a lift tested; a logged test does',()=>{
 const p={...P(),v0:P().v,est:{bs:1}};A.ok(E.view(p).un.bs);const q={...p,est:{},v:{...p.v,bs:350}};A.ok(E.view(q).un.bs);A.ok(E.view(q,[{id:'bs',src:'training'}]).un.bs);A.ok(!E.view(q,[{id:'bs',src:'test'}]).un.bs)});
test('someone with no tested lifts gets no Olympic lifts, light loads and no maximal tests',()=>{
 const p=E.view({bw:176,made:2,v:{pu:1,gi:1,ps:10,pl:3,vj:40,bj:180,cp:1800},est:{}});
 for(const type of['build','peak','engine'])for(const count of[2,3,4])for(let ph=0;ph<=6;ph++){const w=E.makeWeek({p,cycle:cyc({blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph,count});clean(w,p);
  for(const i of items(w)){A.ok(!LIB.OLYMPIC.includes(i.id),i.id);if(i.main)A.ok(i.load<=.6*p.v[X[i.id].ref]);A.ok(!i.sec||i.id!=='plank',i.sec);if(i.id==='pullup')A.equal(i.reps,1)}
  A.ok(!JSON.stringify(w).includes('tall cleans'))}
 A.deepEqual(E.swapOptions('goblet',p),['fs']);A.ok(!E.swapOptions('kbswing',p).includes('cleanpull'));
 const t=E.testWeek(p,{}).flatMap(s=>s.blocks.map(b=>b.std)).filter(Boolean);A.ok(!t.some(id=>['bs','bn','dl','fs','pc','sn'].includes(id)));
 A.ok(E.testWeek(p,{},{known:{bs:4,pc:9}}).some(s=>s.blocks.some(b=>b.std==='bs')))});
test('plank and pull-up work never exceeds the best effort',()=>{const p=P();p.v.pl=12;p.v.pu=1;for(const i of items(E.makeWeek({p,cycle:cyc({focus:['bs','pl']}),n:1,b:0,wk:0,ph:6}))){if(i.id==='plank')A.ok(i.sec<=9.6);if(i.id==='pullup')A.equal(i.reps,1)}});
test('a week that was not trained is repeated, and never leads to max-outs',()=>{
 const p=P(),c=cyc(),pairs=[];let w=wk();for(let i=0;i<14;i++){pairs.push([w,[]]);const s=sv({feel:'hard',days:[0,2]});const r=E.testReady(pairs,s);w=E.advance({prev:w,cycle:c,adj:{...E.autoAdjust(s,w,[]),days:s.days},p,ready:r.ok});A.equal(w.wk,0);A.equal(w.b,0);A.ok(!w.test)}});
test('finishing an empty session proves nothing',()=>{
 const w=wk(),empty=w.sessions.map(()=>({done:true,sets:{},cond:{6:{d:1}},journal:{rpe:5}}));A.equal(E.readLogs(w,empty).done,0);A.equal(E.autoAdjust(sv({feel:'easy'}),w,empty).step,0);
 const half=logs(w,asIs);A.equal(E.readLogs(w,half).done,4)});
test('max-outs wait for training done, recovery, no pain and consent',()=>{
 const w=wk(),good=[[w,logs(w,asIs)],[w,logs(w,asIs)]];A.ok(E.testReady(good,sv()).ok);
 for(const o of[{feel:'hard'},{sore:4},{pain:['legs']},{postpone:true}])A.ok(!E.testReady(good,sv(o)).ok);A.ok(!E.testReady([[w,[]],[w,[]],good[0]],sv()).ok);
 const last=wk({b:1,wk:5,ph:5}),n=E.advance({prev:last,cycle:cyc(),adj:{...E.autoAdjust(sv(),last,logs(last,asIs)),days:D4},p:P(),ready:false});A.ok(!n.test);A.equal(n.wk,5);A.ok(E.slotFor(n,cyc()).test)});
test('test sessions keep a rest day, also over the week end, and spill into later weeks',()=>{
 A.deepEqual(E.spacedDays([0,1,3,5]),[0,3,5]);A.deepEqual(E.spacedDays([0,1]),[0]);A.deepEqual(E.spacedDays([0,2,4],1),[2,4]);
 const seen=[];let left=null,prev=wk({b:1,wk:5,ph:5}),g=0;
 do{const w=E.advance({prev,cycle:cyc(),adj:{...E.autoAdjust(sv({days:[0,1]}),prev,logs(prev,asIs)),days:[0,1]},p:P(),left:left||[]});A.ok(w.test);A.equal(w.sessions.length,1);seen.push(w.sessions[0].t);left=E.testsLeft(w,logs(w,asIs));prev=w}while(left.length&&++g<9);
 A.deepEqual(seen,[0,1,2,3]);A.ok(E.slotFor(prev,cyc(),{left:[]}).cycleEnd);
 A.equal(E.testWait('2026-03-03',['2026-03-02']),1);A.equal(E.testWait('2026-03-03',['2026-03-03']),2);A.equal(E.testWait('2026-03-03',['2026-03-01']),null);A.equal(E.testWait('2026-03-29',['2026-03-28']),1)});
test('a missed test session is offered again',()=>{const t=E.makeWeek({p:P(),cycle:cyc(),n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});A.deepEqual(t.left,[3]);const l=logs(t,asIs);l[1]=undefined;A.deepEqual(E.testsLeft(t,l),[1,3])});
test('one rep short on every set counts as missed',()=>{const w=wk({b:1,ph:5,wk:5}),l=logs(w,i=>i.id==='bs'?{w:i.load,r:i.reps-1,d:1}:asIs(i));A.equal(E.readLogs(w,l).lifts.bs,-1)});
test('sets without a matching prescription decide nothing',()=>{
 const p=P(),w=wk(),l=logs(w,asIs),k=Object.keys(l[0].rx).find(x=>l[0].rx[x].id==='bs');
 for(const f of[x=>{delete x.rx},x=>{x.rx[k].id='fs'},x=>{x.rx[k].load=200},x=>{x.rx[k].reps=3}]){const m=JSON.parse(JSON.stringify(l));f(m[0]);const r=E.readLogs(w,m);A.equal(r.lifts.bs,undefined);A.equal(r.best.bs,undefined);A.equal(r.best.fs>0&&r.best.fs>p.v.fs,false);A.ok(r.unsure>0)}});
test('a changed complex becomes separate sets with their own safe loads',()=>{
 for(const areas of[[],['legs'],['back'],['grip']]){const p=P();p.v.sn=147;const w=E.makeWeek({p,cycle:cyc(),n:1,b:0,wk:0,ph:2,ease:areas});clean(w,p);const s=w.sessions[0],bi=s.blocks.findIndex(b=>b.kind==='complex');
  for(const[ii,it]of s.blocks[bi].items.entries())for(const to of E.swapOptions(it.id,p,[])){const t=JSON.parse(JSON.stringify(s));E.swapIn(t,bi,ii,to,p,{});A.notEqual(t.blocks[bi].kind,'complex');clean({sessions:[t]},p)}}});
test('pain removes everything that loads the area, everywhere',()=>{
 for(const area of E.AREAS)for(const type of['build','peak','engine'])for(const count of[2,3,4])for(const ph of[0,3,6])for(const base of[[],['bj','gi','cp']]){const w=E.makeWeek({p:P(),cycle:cyc({blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph,count,pain:[area],base,swaps:[{from:'bn',to:'floor'},{from:'ohs',to:'goblet'}]});clean(w);
  for(const s of w.sessions){A.ok(s.min<=60);A.ok(s.rest||s.blocks.length>1);for(const b of s.blocks)for(const i of b.items||[]){A.ok(!X[i.id].a.includes(area));for(const o of E.swapOptions(i.id,P(),[area]))A.ok(!E.banned(o,[area]))}}}
 const all=E.makeWeek({p:P(),cycle:cyc(),n:1,b:0,wk:0,ph:0,pain:E.AREAS});A.ok(all.sessions.every(s=>s.rest&&!s.blocks[0].drills.length));
 const a=E.autoAdjust(sv({feel:'easy',pain:['legs']}),wk(),logs(wk(),asIs));A.equal(a.step,0);A.ok(a.why[0].includes('checked'))});
test('core soreness eases core work',()=>{const r=w=>w.sessions[0].blocks.find(b=>b.kind==='giant').rounds;A.ok(r(wk({ease:['core']}))<r(wk()))});
test('two-day weeks train the focus lift',()=>{for(const f of['bs','bn','dl','fs'])for(const second of['pu','ps','gi','cp'])for(const type of['build','peak','engine'])for(const wkn of[0,1]){const w=E.makeWeek({p:P(),cycle:cyc({focus:[f,second],blocks:[{type,len:6}]}),n:1,b:0,wk:wkn,ph:0,count:2});A.ok(items(w).some(i=>i.main&&X[i.id].ref===f),f+type)}});
test('Claude cannot open a harder cycle than the rules',()=>{
 const p=P();p.est={};const rules=E.writeCycle({p,past:[cyc()],n:2,len:6}),gaps=E.rankGaps(p,[cyc()]),open=c=>E.makeWeek({p,cycle:c,n:13,b:0,wk:0,ph:0});
 for(const a of[{blocks:[{type:'peak',len:6},{type:'build',len:6}]},{blocks:[{type:'build',len:6},{type:'peak',len:6}]},{focus:['sn','cp']},{focus:['bs','pu']},{focus:['vj','bj'],blocks:[{len:1},{len:99}]},'x',null]){const c=E.clampCycle(a,rules,0,gaps,open);A.deepEqual(c.blocks.map(b=>b.type),rules.blocks.map(b=>b.type));A.ok(E.noHarder(open(c),open(rules)),JSON.stringify(a));A.ok(E.cycleLen(c)>=8&&E.cycleLen(c)<=12)}});

/* ---------- cases from the final review ---------- */
// Written by hand, not taken from the library: what must never appear with sharp pain in an area.
const NEVER={legs:['bs','fs','dl','boxsq','trap','goblet','bss','revlunge','stepup','rdl','slrdl','powerclean','hangclean','cleanpull','powersnatch','hangsnatch','ohs','kbswing','pushpress','boxjump','cmj','broad','depth','copen','carry','getup','landmine','medball'],
 back:['bs','fs','dl','boxsq','trap','rdl','slrdl','powerclean','hangclean','cleanpull','powersnatch','hangsnatch','ohs','kbswing','pushpress','backext','carry','landmine','russian','abwheel','boxjump','broad','depth','getup'],
 push:['bn','dbbench','floor','pushpress','dbpress','pushup','plyopush','dips','ohs','powersnatch','hangsnatch','getup','plank','abwheel','pullup','gichin'],
 core:['plank','hollow','legraise','kneeraise','vup','abwheel','russian','landmine','pallof','bs','fs','dl','powerclean','powersnatch','kbswing'],
 grip:['pullup','gichin','towelhang','dbrow','girow','dl','carry','powerclean','hangclean','powersnatch','kbswing','kneeraise','legraise','slrdl']};
test('painful areas, checked against a list written by hand',()=>{for(const area in NEVER)for(const type of['build','peak','engine'])for(let ph=0;ph<=6;ph++)for(const focus of[['bs','pu'],['sn','gi'],['pc','ps'],['bn','cp']]){const w=E.makeWeek({p:P(),cycle:cyc({focus,blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph,pain:[area]});for(const i of items(w))A.ok(!NEVER[area].includes(i.id),area+' '+i.id);for(const id of NEVER[area])A.ok(E.banned(id,[area]),area+' '+id)}});
test('Olympic doubles obey the rep limit as well',()=>{const p=P();p.v.pc=202;A.equal(E.capLoad('powerclean',2,p),180);A.equal(E.capLoad('powerclean',1,p),185)});
test('a cleared number is not used as the estimate; proven training sets are',()=>{const p={...P(),v0:P().v,est:{bs:1}};p.v={...p.v,bs:600};A.equal(E.view(p).v.bs,240);A.equal(E.view({...p,v:{...p.v,bs:300},trained:{bs:300}}).v.bs,300);A.equal(E.view({...p,v:{...p.v,bs:300}}).v.bs,240)});
test('an eased week never asks more than the rules, in any measure, and is rarely thrown away',()=>{
 const p=P();let n=0,thrown=0,s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
 for(const type of['build','peak','engine'])for(let ph=0;ph<6;ph++)for(const feel of['easy','ok','hard'])for(let q=0;q<14;q++){
  const c=cyc({blocks:[{type,len:6},{type:'peak',len:6}]}),prev=E.makeWeek({p,cycle:c,n:1,b:0,wk:Math.min(ph,4),ph}),rules=E.autoAdjust(sv({feel}),prev,logs(prev,asIs)),go=a=>E.advance({prev,cycle:c,adj:{...a,days:D4},p}),base=go(rules);
  const sw=Object.entries(LIB.EASIER),pick=sw[Math.floor(rnd()*sw.length)],w=E.easeTo(go(E.clampAdj(q?{step:rnd()*2,vol:Math.floor(rnd()*5)-2,cond:-Math.floor(rnd()*3),count:rnd()<.3?3:4,lift:{bs:-rnd()*.1},swaps:rnd()<.5?[{from:pick[0],to:pick[1][0]}]:[]}:{step:0},rules)),base,p);
  n++;clean(w,p);if(!E.noHarder(w,base)){thrown++;continue}
  const main=x=>Object.fromEntries(items(x).filter(i=>i.main).map(i=>[i.id,i]));for(const[id,i]of Object.entries(main(w))){const b=main(base)[id];A.ok(i.load<=b.load&&i.reps<=b.reps)}}
 console.log('eased weeks',n,'fell back to the rules',thrown);A.ok(thrown<n*.35,thrown+'/'+n)});
test('zero reps, or a weight of zero, is not work',()=>{const w=wk(),z=logs(w,i=>({w:i.load,r:0,d:1}));A.equal(E.readLogs(w,z).done,0);A.deepEqual(E.readLogs(w,z).lifted,{});A.ok(!E.testReady([[w,z]],sv()).ok);A.equal(E.readLogs(w,logs(w,i=>({w:0,r:5,d:1}))).lifted.bs,undefined)});
test('a stored session from before is brought inside the present rules',()=>{
 const V=require('node:vm'),fs=require('node:fs'),box=V.createContext({});for(const f of['library.js','engine.js'])V.runInContext(fs.readFileSync(__dirname+'/v1/'+f,'utf8'),box);
 const old=o=>JSON.parse(V.runInContext(`JSON.stringify(ENG.makeWeek(${JSON.stringify(o)}))`,box));
 const raw={...P(),est:{pc:1,sn:1},ok:{}};raw.v={...raw.v,bs:825};raw.v0={...raw.v};const p=E.view(raw);
 for(const type of['build','peak','engine'])for(const ph of[0,2,5]){const w=old({p:raw,cycle:cyc({blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph,count:4});let changed=0;
  for(const s of w.sessions){A.ok(E.validate({sessions:[s]},p).length>=0);const r=E.safeSession(s,p,[]);if(r.changed){changed++;A.deepEqual(r.left,[])}for(const i of items({sessions:[r.s]})){A.ok(!LIB.OLYMPIC.includes(i.id));if(i.id==='bs')A.ok(i.load<=145)}}A.ok(changed)}
 const w=wk();for(const s of w.sessions)A.equal(E.safeSession(s,P(),[]).changed,false);for(const s of w.sessions){const r=E.safeSession(s,P(),['legs']);if(r.changed)A.deepEqual(r.left,[]);A.deepEqual(E.validate({sessions:[r.s]},P(),['legs']),[])}});
test('a plank swap respects a very short best hold',()=>{const p=P();p.v.pl=1;A.equal(E.swapItem({id:'abwheel',reps:8},'plank',p).sec,1)});
test('stored max-out sessions obey the present eligibility',()=>{
 const p=P();p.un={sn:1,pc:1};const w=E.testWeek(P());for(const s of w){const r=E.safeSession(s,p,[]);A.ok(!r.s.blocks.some(b=>['sn','pc'].includes(b.std)));A.equal(r.changed,s.blocks.some(b=>['sn','pc'].includes(b.std)))}
 const only={name:'x',test:true,min:20,blocks:[{label:'Snatch',kind:'test',rounds:1,items:[],std:'sn',min:17,how:''}]};A.ok(E.safeSession(only,p,[]).s.rest);A.ok(!E.safeSession(w[0],{...p,un:{bs:1}},[],{bs:4}).changed);for(const a of E.AREAS)for(const s of w){const r=E.safeSession(s,P(),[a]);A.deepEqual(E.validate({sessions:[r.s]},P(),[a]),[])}A.ok(E.validate({sessions:[]},P()).length)});
test('a max-out week written by version 1 can be picked up again, and half-done sessions stay open',()=>{
 const w={test:true,sessions:E.testWeek(P()).map(({t,...s})=>s)};A.deepEqual(E.testsLeft(w,[]),[0,1,2,3]);A.ok(!E.isDone(w.sessions[0],{done:true,tests:{vj:1}}));A.deepEqual(E.testsLeft(w,[{tests:{vj:1}},{tests:{sn:1,fs:1,ps:1}}]),[0,2,3]);
 const again=E.testWeek(P(),{},{which:[0],had:['vj']});A.deepEqual(again[0].blocks.filter(b=>b.std).map(b=>b.std),['bj','bs','pu'])});
test('every exercise, drill, test and conditioning block has a moving figure',()=>{
 require('../moves.js');const need=[...Object.keys(X),...Object.values(LIB.TEST_ITEM),'run','bike','hill',...LIB.M.flatMap(m=>{A.equal(MOVES.DRILL[m.id].length,m.lv.length);return MOVES.DRILL[m.id]})];
 for(const id of need){A.ok(MOVES.has(id),id);const v=MOVES.svg(id,'a<b');A.ok(v.includes('data-u='),id+' does not move');A.doesNotMatch(v,/NaN|undefined|Infinity|§/);A.ok(v.includes('a&lt;b'));A.ok(v.length<24000,id+v.length);/* eight at once hold 60 pictures a second on a phone four times slower */ const q=MOVES.svg(id,'',true);A.ok(!/data-(u|mv)=/.test(q)&&!/NaN|undefined/.test(q),id)}
 const ids=v=>[...v.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]),two=[...ids(MOVES.svg('bs')),...ids(MOVES.svg('bs'))];A.equal(new Set(two).size,two.length); // two pictures on a page never share a colour
 A.equal(MOVES.svg('constructor'),'')});
test('squat and deadlift keep both feet planted and the load over mid-foot',()=>{
 for(const id of ['bs','dl','pushpress']){
  const film=MOVES.film(id,400);
  for(const f of film){
   for(const foot of [f.foot,f.foot2])for(const [i,[x,y]] of foot.entries())
    A.ok(Math.hypot(x-[50,54.8][i],y-[88,89.44][i])<.001,id);
   if(id!=='pushpress')A.ok(Math.abs(f.held[0]-52.4)<.8,id);
   if(id==='dl'&&f.held[1]>72)A.ok(Math.abs(f.t-64)<1);
  }
 }
 const s=MOVES.film('bs',100);
 A.ok(s[20].h[0]<47&&s[20].shin[0][0]>55&&s[45].h[1]>s[45].shin[0][1]);
});
test('extension precedes turnover, the dip drives the rack, and the hang starts straight',()=>{
 const reach=f=>Math.hypot(f.ha[0]-f.s[0],f.ha[1]-f.s[1]);
 for(const id of ['powerclean','hangclean','powersnatch','hangsnatch','cleanpull']){
  const film=MOVES.film(id,200),i=film.findIndex(f=>f.f[1]<86.01),top=film[i];
  A.ok(i>0&&top.h[1]<53&&Math.abs(top.t)<5,id);
  A.ok(film.slice(0,i+1).every(f=>reach(f)>23.99),id);
  A.ok(film.every(f=>Math.abs(f.foot[1][0]-54.8)<.001),id);
  if(id!=='cleanpull')A.ok(film.slice(i,i+45).some(f=>f.h[1]>61&&f.held[1]<35),id);
 }
 const p=MOVES.film('pushpress',100),h=MOVES.film('pullup',100);
 A.ok(p[19].h[1]>57&&p.slice(0,32).every(f=>reach(f)<7)&&reach(p[51])>23.99);
 A.ok(h[9].h[1]<h[0].h[1]-1&&h.slice(0,10).every(f=>reach(f)>23.99));
 A.ok(h.every(f=>Math.hypot(f.ha[0]-50,f.ha[1]-10)<.001));
});
test('jumps fly, absorb and stand on the same spot. Strides exchange legs in flight',()=>{
 for(const [id,x,y] of [['boxjump',70,68],['depth',78,66],['broad',80,88],['cmj',50,88]]){
  const f=MOVES.film(id,100);
  for(const k of ['foot','foot2']){
   A.ok(f.slice(26,39).every(p=>Math.hypot(p[k][0][0]-f[26][k][0][0],p[k][0][1]-88)<.001),id);
   A.ok(f.slice(51,56).every(p=>p[k][1][1]<y-6),id);
   A.ok(f.slice(66).every(p=>Math.hypot(p[k][0][0]-x,p[k][0][1]-y)<.001),id);
  }
  A.ok(f[73].h[1]>f[66].h[1]+9&&f[92].h[1]<f[73].h[1]-10,id);
 }
 const r=MOVES.film('run',200);
 for(let i=0;i<=100;i++)for(const k of ['foot','arm','shin'])
  r[i][k].forEach(([x,y],j)=>A.ok(Math.hypot(x-r[i+100][k+'2'][j][0],y-r[i+100][k+'2'][j][1])<.001));
 for(const i of [80,180])A.ok(r[i].foot[1][1]<85&&r[i].foot2[1][1]<85);
});
test('support points stay put, and the bell trails the handle',()=>{
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 for(const id of ['pushup','legraise']){
  const f=MOVES.film(id,120);
  for(const p of f){
   A.ok(dist(p.ha,f[0].ha)<.001&&dist(p.ha2,f[0].ha2)<.001,id);
   if(id==='pushup')A.ok(dist(p.foot[1],f[0].foot[1])<.001);
   else A.ok(dist(p.h,p.f)>33.99);
  }
 }
 const b=MOVES.film('bn',100),k=MOVES.film('kbswing',100);
 A.ok(Math.abs(b[0].held[0]-b[0].s[0])<.01&&Math.abs(b[45].held[0]-b[45].arm[1][0])<1);
 A.ok(k[19].roll>0&&k[69].roll<0&&dist(k[19].held,k[69].held)<.01);
 A.deepEqual(MOVES.parts('plank'),[]);A.deepEqual(MOVES.parts('pushpress').map(p=>p.name),['Dip','Drive','Press','Hold','Lower']);
});
test('a corrected number changes the warm-up too, and a name is text',()=>{
 const p=P(),s=wk().sessions.find(s=>s.blocks[0].how?.includes('tall cleans'));A.ok(s);const un={...p,un:{...p.un,pc:1}},r=E.safeSession(s,un);
 A.equal(r.changed,true);A.ok(!JSON.stringify(r.s).includes('tall cleans'));A.match(r.s.blocks[0].how,/kettlebell deadlifts/);A.equal(E.safeSession(r.s,un).changed,false);
 const own=wk().sessions[0],bad=JSON.parse(JSON.stringify(own)),b=bad.blocks.find(b=>b.items?.length);b.items[0].id=['powerclean'];A.ok(E.validate({sessions:[bad]},un,[]).includes('unknown exercise'));A.ok(!JSON.stringify(E.safeSession(bad,un).s).includes('powerclean'))});
// Every session the app may ever read, however it was damaged or forged, comes out safe or as a day of rest.
test('no damaged or forged session gets past the safety rules',()=>{
 let seed=20261228;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32},pick=a=>a[Math.floor(rnd()*a.length)],copy=x=>JSON.parse(JSON.stringify(x));
 const strange=[null,0,-1,1e9,'','powerclean',['powerclean'],['pc'],'pc','sn',{},[],true,'<img src=x>','5 tall cleans with an empty bar','3 snatches','warm','test','straight','rest'],OLY=LIB.OLYMPIC;
 const full={...P(),un:{}},none={...full,un:{pc:1,sn:1}},people=[full,none,{...none,un:Object.fromEntries(['bs','bn','fs','dl','pc','sn'].map(k=>[k,1]))}];
 const sessions=[...wk().sessions,...E.testWeek(full)];
 const spots=o=>{const out=[];const walk=v=>{if(v&&typeof v==='object')for(const k of Object.keys(v)){out.push([v,k]);walk(v[k])}};walk(o.blocks);return out};
 const damage=s=>{const c=copy(s);for(let n=1+Math.floor(rnd()*4);n--;){const kind=rnd();
   if(kind<.6){const q=spots(c);if(q.length){const [o,k]=pick(q);if(rnd()<.2)delete o[k];else o[k]=copy(pick(strange))}}
   else if(kind<.8)c.blocks.splice(Math.floor(rnd()*c.blocks.length),0,copy(pick([{kind:'warm',label:'W',rounds:1,items:[{id:'powerclean',reps:2,load:45}],how:'5 hang cleans'},{kind:'test',label:'T',std:'pc',rounds:1,items:[]},{kind:'test',label:'T',std:['pc'],rounds:1,items:[]},{kind:'straight',label:'S',rounds:3,rest:60,items:[{id:['powersnatch'],reps:2,load:45}]},{kind:'straight',label:'S',rounds:60,rest:60,min:1,items:[{id:'bn',reps:5,load:45}]},{kind:'superset',label:'S',rounds:2,rest:60,items:[{id:'plank',sec:1800},{id:'pushup',reps:10}]},{kind:'cond',mode:'bike',label:'C',rounds:60,work:3600,off:0,min:1},{kind:'cond',mode:'row',label:'C',rounds:4,work:60,off:30}])));
   else if(kind<.9)c.blocks.splice(Math.floor(rnd()*c.blocks.length),1);else c.blocks=c.blocks.filter(b=>b?.kind==='warm')}return c};
 let rests=0;const N=6000;
 for(let i=0;i<N;i++){const p=pick(people),pain=pick([[],[],['legs'],['back','grip']]),raw=damage(pick(sessions)),before=JSON.stringify(raw);let r;
  try{r=E.safeSession(raw,p,pain)}catch(e){A.fail(`${e.message} for ${before.slice(0,600)}`)}
  const out=JSON.stringify(r.s),say=before.slice(0,900)+' => '+out.slice(0,500);
  A.equal(JSON.stringify(raw),before,'the stored session itself is not touched');A.ok(r.s.blocks.length,say);if(r.s.rest)rests++;
  A.deepEqual(E.validate({sessions:[r.s]},p,pain),[],say);
  for(const b of r.s.blocks){A.equal(typeof b.kind,'string');for(const q of b.items||[]){A.equal(typeof q.id,'string',say);A.ok(!(p.un.pc&&OLY.includes(q.id)),say)}if(b.kind==='test'){A.equal(typeof b.std,'string');A.ok(!(p.un.pc&&['pc','sn'].includes(b.std)),say)}}
  if(p.un.pc)A.doesNotMatch(r.s.blocks.filter(b=>b.kind==='warm').map(b=>b.how).join(' '),/tall clean|cleans|snatch/i,say);
  const again=E.safeSession(r.s,p,pain);A.equal(JSON.stringify(again.s),out,'a second look changes nothing: '+say);
 }
 A.ok(rests>10&&rests<N*.6,rests+' days of rest')});
test('ordinary sessions of version 1 keep all they hold',()=>{
 const V=require('node:vm'),fs=require('node:fs'),box=V.createContext({});for(const f of['library.js','engine.js'])V.runInContext(fs.readFileSync(__dirname+'/v1/'+f,'utf8'),box);
 const raw={...P(),est:{}};raw.v0={...raw.v};const p=E.view(raw);let n=0,conds=0;
 for(const type of['build','peak','engine'])for(const ph of[0,2,5]){const w=JSON.parse(V.runInContext(`JSON.stringify(ENG.makeWeek(${JSON.stringify({p:raw,cycle:cyc({blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph,count:4})}))`,box));
  for(const s of w.sessions){const was=E.validate({sessions:[s]},p),r=E.safeSession(s,p);n++;if(!was.length)A.equal(r.changed,false,s.name);const c=x=>x.blocks.filter(b=>b.kind==='cond').length;conds+=c(s);A.equal(c(r.s),c(s),s.name);A.equal(r.s.rest,s.rest)}}
 A.ok(n>30&&conds>5)});
test('sessions the app writes itself pass untouched, and an impossible number is no tested number',()=>{
 for(const pain of [[],['legs'],['grip']])for(const un of [{},{pc:1,sn:1}]){const p={...P(),un:{...P().un,...un}},cy=E.writeCycle({p,past:[],n:1,len:6});for(let b=0;b<cy.blocks.length;b++)for(let k=0;k<6;k++)for(const s of E.makeWeek({p,cycle:cy,n:1,b,wk:k,ph:k,pain,lv:{},count:4}).sessions)A.equal(E.safeSession(s,p,pain).changed,false,s.name)}
 const p=P(),raw={bw:p.bw,v:{...p.v,pc:0,sn:5},v0:{...p.v,pc:0,sn:5},est:{}},v=E.view(raw);A.ok(v.un.pc&&v.un.sn);A.ok(v.v.pc>0);A.equal(E.mayTest('pc',v,{pc:9}),false)});
test('a low number holds the loads down: less strength never means more weight',()=>{
 const load=(id,v)=>{const p=P(),raw={...p,v:{...p.v,[id]:v},est:{}};raw.v0={...raw.v};const q=E.view(raw),w=E.makeWeek({p:q,cycle:cyc({focus:[id,'pu']}),n:1,b:0,wk:0,ph:0});clean(w,q);return Math.max(0,...items(w).filter(i=>i.load&&X[i.id].ref===id).map(i=>i.load))};
 for(const id of ['bn','bs','dl','fs'])for(const v of [1,5,12,15,19,19.99])A.ok(load(id,v)<=v,`${id} ${v}: ${load(id,v)}`);
 A.ok(load('bn',19)<=load('bn',20));
 for(const bn of [2,8,19,20,14*2.20462,14.5*2.20462,40,50])for(const est of [{},{bn:1}])for(const type of ['build','peak','engine'])for(const count of [2,3,4]){const p=P(),raw={...p,bw:176,v:{...p.v,bn},est};raw.v0={...raw.v};const q=E.view(raw),w=E.makeWeek({p:q,cycle:cyc({focus:['bn','pu'],blocks:[{type,len:6}]}),n:1,b:0,wk:0,ph:0,count});clean(w,q);
  for(const i of items(w))if(X[i.id].ref==='bn'){const most=E.mostLoad(i.id,i.reps,q),kg=2.20462,shown=Math.max(2.5,Math.floor(i.load/kg/2.5+1e-6)*2.5)*kg;A.ok(i.load<=most&&shown<=most,`${bn} ${i.id} ${i.load} lb, ${shown} in kilos, at most ${most}`)}for(const s of w.sessions){A.ok(s.min>=44);A.equal(E.safeSession(s,q).changed,false,s.name)}}
 const p=P(),raw={...p,v:{...p.v,bn:19},v0:{...p.v,bn:20},tested:{bn:1},est:{}},v=E.view(raw);A.equal(v.v.bn,19);A.ok(v.un.bn)});
test('counted time cannot be talked down, and an hour that cannot be kept is a day of rest',()=>{
 const p=P(),bench={kind:'straight',label:'Bench press',rounds:60,rest:60,min:1,items:[{id:'bn',reps:5,load:100}]},warm={label:'W',kind:'warm',min:7,rounds:1,items:[],drills:[]},s=(...blocks)=>({name:'S',tag:'Upper',min:20,blocks});
 A.ok(E.blockMin(bench)>80);A.ok(E.validate({sessions:[s(bench)]},p,[]).length);
 const long={kind:'superset',label:'L',rounds:2,rest:60,items:[{id:'plank',sec:1800},{id:'pushup',reps:10}]},row={kind:'cond',mode:'row',label:'R',rounds:4,work:60,off:30,items:[]},ride={kind:'cond',mode:'bike',label:'B',rounds:60,work:3600,off:0,min:1,items:[]},short={kind:'test',label:'T',std:'cp',rounds:1,min:1,items:[]};
 for(const x of [s(bench),s(long,row),s(warm,long),s(warm,ride),s(long)]){const r=E.safeSession(x,p);A.equal(r.changed,true);A.equal(r.s.rest,true,JSON.stringify(r.s));A.ok(r.s.min<=1&&r.s.blocks.length===1);A.equal(E.safeSession(r.s,p).changed,false)}
 A.equal(E.safeSession({...s(warm,{...short,std:'bs',min:18},{...short,std:'fs',min:18},short),test:true},p).s.rest,true);
 A.ok(E.safeSession(s(warm,short,...wk().sessions[0].blocks.slice(1)),p).s.blocks.find(b=>b.std==='cp').min>=14)});
test('an exercise put into a warm-up of an old week earns no maximum attempt',()=>{
 const it={id:'bn',reps:5,load:45,main:1},b={kind:'warm',label:'W',min:7,rounds:1,items:[it],drills:[]},real={kind:'straight',label:'Bench',rounds:1,rest:60,items:[it]},l={done:true,rx:{'0.0':E.rxOf(b,0)},sets:{'0.0':[{w:45,r:5,d:1}]}},four=b=>Array.from({length:4},()=>[{sessions:[{name:'S',blocks:[b]}]},[l]]);
 A.deepEqual(E.liftWeeks(four(b)),{});A.deepEqual(E.liftWeeks(four(real)),{bn:4})});
test('doing exactly what the screen says is neither a miss nor a gain, in both units',()=>{
 const kg=2.20462,read=(load,set)=>{const it={id:'bn',load,reps:5,main:1},b={kind:'straight',label:'x',rounds:3,rest:60,items:[it]};return E.readLogs({sessions:[{name:'s',blocks:[b]}]},[{done:true,rx:{'0.0':E.rxOf(b,0)},sets:{'0.0':[1,2,3].map(()=>({r:5,d:1,...set}))}}]).lifts.bn};
 for(let lb=5;lb<=600;lb+=5){const s=+(+E.kilos(lb).toFixed(1)*kg).toFixed(2);A.equal(read(lb,{w:s}),0,lb+' lb in kilos');A.equal(read(lb,{w:lb}),0,lb+' lb');
  for(const w of [s,lb]){A.equal(read(lb,{w,r:3}),-1);A.equal(read(lb,{w,r:7}),1)}
  A.equal(read(lb,{w:lb*1.03+.6}),1,lb+' and more');A.equal(read(lb,{w:Math.min(s,lb)*.9}),-1,lb+' and less')}
 A.equal(read(55,{w:50}),-1);A.equal(read(55,{w:44.09}),-1);A.equal(read(55,{w:55.12}),0);A.equal(read(50,{w:46,s:45}),-1)});
test('a competition date protects the days before and after it, strictest first',()=>{
 const at=(d,...e)=>{const n=E.nearEvent(d,e);return n?.phase||''};const day=n=>new Date(Date.UTC(2027,1,20)-n*864e5).toISOString().slice(0,10),e='2027-02-20';
 A.deepEqual([15,14,11,10,5,4,3,2,1,0,-1,-2].map(n=>at(day(n),e)),['','calm','calm','half','half','half','easy','easy','off','off','off','']);
 A.equal(at('2027-02-21',e,'2027-03-03'),'off');A.equal(at('2027-02-23',e,'2027-03-03'),'half')});
test('a session before a competition is always worked out from the whole one',()=>{
 const p=P(),lifts=s=>s.blocks.filter(b=>E.strength(b)),near=(phase,d)=>({phase,d,date:'2027-02-20'});
 for(const pain of [[],['legs']])for(const type of ['build','peak','engine'])for(const s of wk({pain,cycle:cyc({blocks:[{type,len:6}]})}).sessions){
  const half=E.sessionFor(s,p,pain,{},near('half',7)),stored=JSON.parse(JSON.stringify(half.s));if(s.rest){A.equal(half.changed,false);continue}
  A.ok(half.changed);A.deepEqual(stored.full,JSON.parse(JSON.stringify(s)));A.deepEqual(E.validate({sessions:[stored]},p,pain),[]);
  if(!stored.rest){A.deepEqual(lifts(stored).map(b=>b.rounds),lifts(s).map(b=>Math.ceil(b.rounds/2)));A.deepEqual(lifts(stored).flatMap(b=>b.items.map(i=>i.load)),lifts(s).flatMap(b=>b.items.map(i=>i.load)));A.ok(!stored.blocks.some(b=>['cond','test'].includes(b.kind)));A.ok(stored.min<s.min)}
  A.equal(E.sessionFor(stored,p,pain,{},near('half',6)).changed,false,'not halved twice');
  const easy=E.sessionFor(stored,p,pain,{},near('easy',3)).s;A.equal(easy.rest,true);A.deepEqual(easy.full,stored.full);
  const back=E.sessionFor(JSON.parse(JSON.stringify(easy)),p,pain,{},null);A.ok(back.changed);A.deepEqual(back.s,s)}
 const t=E.testWeek(p)[0],calm=E.sessionFor(t,p,[],{},near('calm',12)).s;A.equal(calm.rest,true);A.deepEqual(E.testsLeft({test:true,sessions:[calm]},[]),[0]);
 const hurt=E.sessionFor({...E.sessionFor(wk().sessions[0],p,[],{},near('half',7)).s},p,['legs'],{},near('half',7)).s;A.deepEqual(E.validate({sessions:[hurt]},p,['legs']),[]);A.ok(!items({sessions:[hurt]}).some(i=>E.banned(i.id,['legs'])))});
test('tests taken out for pain are still owed, and come back with the area',()=>{
 const p=P(),all=E.testWeek(p),cut=all.map(s=>JSON.parse(JSON.stringify(E.sessionFor(s,p,E.AREAS,{},null).s)));A.ok(cut.every(s=>s.rest&&s.full));
 A.deepEqual(E.testsLeft({test:true,sessions:cut},[]),[0,1,2,3]);cut.forEach((s,i)=>{A.equal(E.sessionFor(s,p,E.AREAS,{},null).changed,false);const back=E.sessionFor(s,p,[],{},null);A.ok(back.changed);A.deepEqual(back.s,all[i])})});
test('a damaged swap, phase or whole session is passed over, never a crash',()=>{
 const p=P(),s=wk().sessions[0],id=s.blocks.find(b=>b.items.length).items[0].id,item={id:'goblet',reps:8,load:40},bad=[null,'length','at','constructor',-1,1.5,1e9,{},[],true,'x'];
 for(const n of bad)for(const pain of [[],['grip']])for(const near of [null,{phase:'half',d:7,date:'2027-02-20'}]){const r=E.sessionFor({...s,full:s,near:n,sw:[{at:n,b:n,in:n,i:n,from:id,item}]},p,pain,{},near,[]).s;A.deepEqual(E.validate({sessions:[r]},p,pain),[])}
 for(const sw of [...bad,...bad.map(x=>[x]),[{from:id,item:'x'}],[{from:{},item}],[{from:id,item:{id:['bs'],reps:1}}]])A.ok(E.sessionFor({...s,full:s,sw},p,['legs'],{},null,[]).s.blocks.length);
 for(const full of bad)A.ok(E.sessionFor({...s,full},p,['legs'],{},null,[]).s.blocks.length);for(const x of bad)A.ok(E.sessionFor({...s,full:{blocks:[x,x]}},p,[],{},null).s.blocks.length)});
test('pain reported during the week changes the warm-up too, once',()=>{
 for(const s of wk().sessions)for(const area of E.AREAS){const r=E.safeSession(s,P(),[area]);A.equal(r.changed,true);A.doesNotMatch(r.s.blocks[0].how,/squats|push-ups|jumps/);A.equal(E.safeSession(r.s,P(),[area]).changed,false)}});
test('a maximum lift is offered in a test session only',()=>{
 const p=P(),s=wk().sessions[0],own=E.safeSession(s,p).s,odd={...own,blocks:[own.blocks[0],{label:'Snatch',kind:'test',rounds:1,items:[],std:'sn',min:10,how:''},...own.blocks.slice(1)]};
 const r=E.safeSession(odd,p);A.equal(r.changed,true);A.ok(!r.s.blocks.some(b=>b.std==='sn'));A.ok(r.s.blocks.length);
 const alone=E.safeSession({...own,blocks:[odd.blocks[1]]},p);A.ok(alone.s.blocks.length===1&&!alone.s.blocks.some(b=>b.std));A.equal(alone.s.rest,true);A.ok(alone.s.min<=1);
 const base={...own,blocks:[...own.blocks,{label:'Baseline: Broad jump',kind:'test',rounds:1,items:[],std:'bj',min:1,how:''}]};A.ok(E.safeSession(base,p).s.blocks.some(b=>b.std==='bj'))});
test('the names under the figure say what it does',()=>{
 for(const id of [...Object.keys(X),'boxjump']){
  const parts=MOVES.parts(id),f=MOVES.film(id,200);if(!f[0].h||!parts.length)continue;
  const y=q=>X[id]&&q.held&&/^(dl|trap|rdl|slrdl|cleanpull|bn|dbbench|floor|dbrow|dbpress|pushpress|powerclean|hangclean|powersnatch|hangsnatch)$/.test(id)?q.held[1]:q.s[1];let at=0;
  for(const {name,part} of parts){const from=y(f[Math.round(at*200)]),to=y(f[Math.round((at+part)*200)]);at+=part;if(['Down','Lower','Sink in'].includes(name)&&name!=='Sink in')A.ok(to>from+.5,`${id} ${name} ${from} ${to}`);if(['Up','Stand','Press'].includes(name))A.ok(to<from-.5,`${id} ${name} ${from} ${to}`)}}
});
test('every cue belongs to a phase its figure has, and is short',()=>{
 for(const id in LIB.CUES){const names=MOVES.parts(id).map(p=>p.name).filter(Boolean);A.deepEqual(Object.keys(LIB.CUES[id]).sort(),[...names].sort(),id);for(const t of Object.values(LIB.CUES[id]))A.ok(t.split(' ').length<=6,t)}
 for(const id of Object.keys(X).filter(k=>X[k].t==='load'&&['bs','bn','dl','fs','pc','sn'].includes(X[k].ref)&&X[k].k>=.5))A.ok(LIB.CUES[id]||id==='cleanpull',id)});
const PARTS=['thigh','shin','arm','hand','thigh2','shin2','arm2','hand2'];
test('limbs keep their length through every movement',()=>{
 for(const id of Object.keys(X)){const f=MOVES.film(id);if(!f[0].thigh)continue;for(const k of PARTS){const l=f.map(p=>Math.hypot(p[k][0][0]-p[k][1][0],p[k][0][1]-p[k][1][1]));A.ok(Math.max(...l)-Math.min(...l)<.1,id+' '+k)}}});
const spots=p=>p.thigh?[...PARTS.flatMap(k=>p[k]),p.head]:[p.c,p.n,p.b,...p.k,...p.f,...p.e,...p.a];
test('movement is smooth: no jumps between pictures, and it ends where it starts or fades',()=>{
 for(const id of MOVES.ids){const f=MOVES.film(id,240).map(spots),once=['boxjump','broad','depth','medball','negpull'].includes(id),far=(a,b)=>Math.max(...a.map((q,j)=>Math.hypot(q[0]-b[j][0],q[1]-b[j][1])));for(let i=1;i<f.length;i++)A.ok(far(f[i],f[i-1])<5,`${id} jumps ${far(f[i],f[i-1])}`);if(!once)A.ok(far(f[0],f.at(-1))<.1,id)}});
test('jumps never go backwards off a box, the neck hold keeps the head still, every exercise names its muscles',()=>{
 for(const id of ['boxjump','depth','broad']){const x=MOVES.film(id).map(p=>p.shin[1][0]);x.forEach((v,i)=>A.ok(!i||v>=x[i-1]-.1,id))}
 const h=MOVES.film('neck').map(p=>p.head);for(const q of h)A.ok(Math.hypot(q[0]-h[0][0],q[1]-h[0][1])<.01);for(const id of MOVES.ids)A.ok(MOVES.muscles(id).length&&!MOVES.muscles(id).includes(undefined),id)});
test('the figures teach safe technique: free face, straight arms overhead, high elbows in the rack',()=>{
 const inHead=f=>{const n=[f.head[0]-f.s[0],f.head[1]-f.s[1]],l=Math.hypot(...n),d=[f.held[0]-f.head[0],f.held[1]-f.head[1]],u=(d[0]*n[0]+d[1]*n[1])/l,v=(d[0]*n[1]-d[1]*n[0])/l;return Math.hypot(u/5.9,v/5)};
 for(const id of ['fs','ohs','dl','trap','rdl','powerclean','hangclean','cleanpull','powersnatch','hangsnatch','pushpress','dbpress'])MOVES.film(id,120).forEach((f,i)=>A.ok(inHead(f)>1,`${id} ${i}: the weight passes through the head`));
 for(const id of ['ohs','powersnatch','hangsnatch','pushpress','dbpress']){const f=MOVES.film(id,200).reduce((a,b)=>a.held[1]-a.s[1]<b.held[1]-b.s[1]?a:b);A.ok(Math.hypot(f.ha[0]-f.s[0],f.ha[1]-f.s[1])>23.9,id+' does not lock out')}
 for(const f of MOVES.film('ohs',60))A.ok(Math.hypot(f.ha[0]-f.s[0],f.ha[1]-f.s[1])>23.9,'the arms bend in the overhead squat');
 for(const id of ['fs','powerclean','hangclean','pushpress']){const f=MOVES.film(id,200).filter(f=>Math.hypot(f.ha[0]-f.s[0],f.ha[1]-f.s[1])<7);A.ok(f.length>10,id);for(const p of f.filter(p=>p.ha[1]-p.s[1]<-4.8)){const [x,y]=[p.arm[1][0]-p.s[0],p.arm[1][1]-p.s[1]];A.ok(x>10.5&&y<5.5,`${id} elbow ${x} ${y}`)}}});
test('a weight goes down slower than it comes up, and a stretch is held',()=>{
 for(const id of ['bs','bn','dl','pullup']){const y=MOVES.film(id,200).map(p=>id==='pullup'?p.h[1]:p.held[1]),down=y.filter((v,i)=>i&&v>y[i-1]+.02).length,up=y.filter((v,i)=>i&&v<y[i-1]-.02).length;A.ok(down>up,`${id} ${down} ${up}`)}
 const k=MOVES.film('butterfly',200).map(p=>p.k[0][1]),top=Math.max(...k);A.ok(k.filter(v=>v>top-.2).length>70)});
test('a tested lift stays tested when training raised its number',()=>{const v=P().v,p={...P(),v:{...v,bs:350},v0:v,est:{}};A.ok(E.view(p).un.bs);A.ok(!E.view({...p,tested:{bs:1}}).un.bs);A.equal(E.view({...p,tested:{bs:1}}).v.bs,350)});
if(process.argv[2]==='show'){const w=wk({base:['bj','gi','cp']});for(const s of w.sessions){console.log('\n'+s.name,s.min);for(const b of s.blocks)console.log(' ',b.label,b.rounds+'x',E.blockMin(b).toFixed(1),b.items.map(i=>X[i.id].n+' '+(i.reps||i.sec+'s')+(i.load?'@'+i.load:'')).join(' + ')||b.how)}}
test('a backup keeps swaps written before they carried their place',()=>{
  const w=E.makeWeek({p:E.view(P()),cycle:E.writeCycle({p:E.view(P()),past:[],n:1,len:6}),n:1,b:0,wk:0,ph:0,count:4});
  const it=w.sessions[0].blocks.flatMap(b=>b.items||[]).find(i=>i.load);w.sessions[0].sw=[{from:it.id,item:it}];Object.assign(w,{kind:'week',start:'2026-12-28',days:[0,1,3,5]});
  require('../backup.js');A.equal(BACKUP.checkDoc('week-001',w,{'cycle-1':{kind:'cycle',blocks:[1,2]}}),true);
});
