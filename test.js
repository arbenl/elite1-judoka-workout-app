// node test.js
const test=require('node:test'),A=require('node:assert');require('./library.js');require('./engine.js');
const E=ENG,X=LIB.X;
// Made-up sample athlete, not a real person.
const P=()=>({bw:200,v:{bs:330,bn:240,fs:320,dl:385,pc:205,sn:145,vj:65,bj:210,pu:7,gi:5,ps:35,pl:90,cp:2300},est:{bj:1,gi:1,cp:1}});
const cyc=(o={})=>({n:1,focus:['bs','pu'],blocks:[{type:'build',len:6},{type:'peak',len:6}],test:true,...o});
const wk=(o={})=>E.makeWeek({p:P(),cycle:cyc(),n:1,b:0,wk:0,ph:0,...o});
const logs=(w,f)=>w.sessions.map(s=>{const sets={};s.blocks.forEach((b,bi)=>(b.items||[]).forEach((i,ii)=>sets[bi+'.'+ii]=Array.from({length:b.rounds},()=>f(i))));return{done:true,sets,journal:{rpe:7}}});
const asIs=i=>({w:i.load,r:i.reps||i.sec,d:1});
const squat=w=>w.sessions[0].blocks.find(b=>b.items.some(i=>i.main));

test('library ids and swaps resolve',()=>{for(const k in X){const x=X[k];if(x.t==='load')A.ok(LIB.std[x.ref]&&x.k,k);for(const a of x.alt)A.ok(X[a],k+'->'+a)}});
test('every session in every state is 45-60 min and well formed',()=>{let lo=99,hi=0,n=0;
 for(const type of['build','peak','engine'])for(const len of[4,5,6])for(let ph=0;ph<=len;ph+=.5)for(const vol of[-2,-1,0,1,2])for(const cond of[-2,-1,0])for(const count of[2,3,4])for(const focus of[['bs','pu'],['bn','cp'],['dl','ps'],['fs','gi'],['sn','pl'],['pc','pu']])for(const ease of[[],['legs'],['back','grip']])for(const base of ph?[[]]:[[],['bj','gi','cp']]){
  const w=E.makeWeek({p:P(),cycle:cyc({focus,blocks:[{type,len}]}),n:1,b:0,wk:Math.floor(ph)%len,ph,vol,cond,count,ease,base});
  A.equal(w.sessions.length,count);
  for(const s of w.sessions){n++;const t=s.blocks.reduce((a,b)=>a+E.blockMin(b),0);lo=Math.min(lo,t);hi=Math.max(hi,t);
   A.ok(t<=60.01&&t>=44.9,`${type} ${s.name} ${t} v${vol} c${count} ${focus}`);
   if(!s.blocks.some(b=>b.kind==='giant'))A.fail('no core');
   for(const b of s.blocks)for(const i of b.items){A.ok(X[i.id]);A.ok((i.reps||i.sec)>0,i.id);if(X[i.id].t==='load')A.ok(i.load>=5&&i.load<=460,i.id+i.load)}}}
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
test('coach reply is clamped and junk is ignored',()=>{const r=E.autoAdjust({feel:'ok',sore:2,days:[1,2,3,4]},wk(),[]);
 const a=E.clampAdj({step:9,vol:-50,count:9,lift:{bs:-3,evil:1,bn:.5},swaps:[{from:'bs',to:'boxsq'},{from:'constructor',to:'bs'}],ease:['legs','x'],why:['ok',4]},r);
 A.equal(a.step,2);A.equal(a.vol,-2);A.equal(a.count,4);A.deepEqual(a.lift,{bs:-.15,bn:.05});A.equal(a.swaps.length,1);A.deepEqual(a.ease,['legs']);A.deepEqual(a.why,['ok']);
 A.deepEqual({...E.clampAdj('nope',r),source:'rules'},r)});
test('swaps apply and stay inside the hour',()=>{for(const k in X)for(const to of X[k].alt){const w=wk({swaps:[{from:k,to}]});w.sessions.forEach(s=>{A.ok(s.min<=60&&s.min>=45,k+to+s.min);A.ok(!s.blocks.some(b=>b.items.some(i=>i.id===k)))})}});
test('a full year: 8-12 week cycles, 2-4 test weeks, rotating focus',()=>{for(const len of[4,5,6]){
 let p=P();const past=[];let n=1,since=0,tests=0,c=E.writeCycle({p,past,n:1,len,weeksSinceTest:0}),w=E.makeWeek({p,cycle:c,n,b:0,wk:0,ph:0});
 A.deepEqual(c.focus,['bs','pu']);p.est={};
 while(n<52){const a=E.autoAdjust({feel:['ok','easy','hard'][n%3],sore:2,days:[1,2,3,4]},w,logs(w,asIs));let q=E.advance({prev:w,cycle:c,adj:a,p});
  since=w.test?0:since+1;
  if(!q){const L=E.cycleLen(c);A.ok(L>=8&&L<=12);past.push(c);c=E.writeCycle({p,past,n:past.length+1,len,weeksSinceTest:since});A.notDeepEqual(c.focus,past.at(-1).focus);q=E.makeWeek({p,cycle:c,n:n+1,b:0,wk:0,ph:0})}
  w=q;n=w.n;if(w.test)tests++}
 console.log('len',len,'tests',tests,past.concat(c).map(c=>c.focus+':'+c.blocks.map(b=>b.type)).join(' | '));
 A.ok(tests>=2&&tests<=4,len+' '+tests)}});
test('goals use bodyweight and the stated rep max',()=>{const p=P();A.deepEqual(E.goal('bs',200),[400,450]);A.equal(Math.round(E.shown('bs',p)),300);A.equal(E.shown('fs',p),320)});
if(process.argv[2]==='show'){const w=wk({base:['bj','gi','cp']});for(const s of w.sessions){console.log('\n'+s.name,s.min);for(const b of s.blocks)console.log(' ',b.label,b.rounds+'x',E.blockMin(b).toFixed(1),b.items.map(i=>X[i.id].n+' '+(i.reps||i.sec+'s')+(i.load?'@'+i.load:'')).join(' + ')||b.how)}}
