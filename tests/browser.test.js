// node --test tests/browser.test.js   (needs Playwright; every number here is made up)
const test=require('node:test'),A=require('node:assert'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const pw=(()=>{try{return require('playwright')}catch{return require('playwright-core')}})();
const ROOT=path.join(__dirname,'..'),fake=fs.readFileSync(path.join(__dirname,'fakedb.js'),'utf8').replace(/module\.exports=.*$/m,'window.FakeDb=FakeDb;');
const V={bs:330,bn:240,fs:320,dl:385,pc:205,sn:145,vj:65,bj:210,pu:7,gi:5,ps:35,pl:90,cp:2300},PROFILE={bw:200,v:V,v0:V,est:{bj:1,gi:1,cp:1}};
let srv,browser,base;
test.before(async()=>{
  srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=path.join(ROOT,u.startsWith('/v1/')?'tests'+u:u)+(u.endsWith('/')?'index.html':'');fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;r.end();return}r.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(f)]||'text/plain');r.end(b)})});
  await new Promise(r=>srv.listen(0,r));base=`http://localhost:${srv.address().port}`;
  browser=await pw.chromium.launch(process.env.PW_CHANNEL?{channel:process.env.PW_CHANNEL}:{});
});
test.after(async()=>{await browser?.close();srv?.close()});

// mode: plain (no Claude), signedout, outsider (may not write), blocked (no storage), account
async function open(mode='account',{seed,start=true,url='/',size,scheme,coach}={}){
  const c=await browser.newContext({viewport:size||{width:390,height:844},hasTouch:true,colorScheme:scheme||'light'}),p=await c.newPage(),errors=[];
  await c.route(/fonts\.googleapis/,r=>r.fulfill({body:'',contentType:'text/css'}));
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/404|ERR_|Failed to load/.test(m.text()))errors.push(m.text())});
  await c.addInitScript(fake);
  if(process.env.SHIFT)await c.addInitScript(n=>{const D=Date,off=n*864e5;window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}}},+process.env.SHIFT); // the tests hold on every weekday
  await c.addInitScript(({mode,seed,coach})=>{
    window.setImmediate=window.setImmediate||((f)=>setTimeout(f,0));
    window.toasts=[];document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{const t=document.querySelector('#toast').textContent;if(t)window.toasts.push(t)}).observe(document.querySelector('#toast'),{childList:true}));
    if(mode==='blocked')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}});
    if(mode==='plain'||mode==='blocked')return;
    if(mode==='signedout'){window.claude={use:()=>new Promise(r=>setTimeout(()=>r(null),60000))};return}
    const db=window.db=new FakeDb,id='tester',main='data/users/'+id,keep=JSON.parse(localStorage.getItem('fakecloud')||'null');
    db.cols=keep||{[main]:seed||{}};db.subs.push(()=>localStorage.setItem('fakecloud',JSON.stringify(db.cols)));
    const cl=window.cloudClient=db.client({readOnly:mode==='outsider'});window.mainDocs=()=>db.coll(main);window.prompts=[];
    window.claude={use:async n=>{
      if(n==='user'){if(window.lateBy)await new Promise(r=>setTimeout(r,window.lateBy));return {id:async()=>id}}
      if(n==='db')return {collection:x=>cl.collection(x),doc:()=>{throw new Error('unused')}};
      if(n==='sample')return coach?{json:q=>{window.prompts.push(q);return new Promise((ok,no)=>{window.reply=v=>v&&v.code?no(v):ok(v)})}}:null;
      return null}};
  },{mode,seed,coach});
  await p.goto(base+url);
  if(start&&seed){await p.click('text=Write week 1');await p.waitForSelector('.hero');await p.waitForFunction(()=>window.mainDocs()['week-001']&&document.querySelector('#saved')?.textContent==='Saved')}
  const go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(80)},main=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.mainDocs())));
  const settle=(ms=1100)=>p.waitForTimeout(ms),toasts=()=>p.evaluate(()=>window.toasts);
  return {c,p,errors,go,main,settle,toasts};
}
const tickAll=p=>p.evaluate(()=>new Promise(done=>{let n=0;const step=()=>{const b=document.querySelector('.tick[data-a=set][aria-pressed=false]')||document.querySelector('.rec.next');if(!b||n++>400){done(n);return}b.click();setTimeout(step,0)};step()}));
async function checkIn(p,{feel='Challenging',sore='A little',pain,...o}={}){
  await p.click(`#fc >> text="${feel}"`);await p.click(`#fc >> text="${sore}"`);await p.click(`label:has(#hurt-${pain?'yes':'no'})`);
  if(pain)await p.click(`label:has(#pain-${pain})`);
  if(o.before)await o.before();
  await p.click('text=Write next week');
}
// What the account holds in the end, however long the sending takes on a busy machine.
const arrives=(p,f,arg)=>p.waitForFunction(f,arg,{timeout:12000}).catch(async e=>{ // say what the page held instead
  const now=await p.evaluate(()=>JSON.stringify({toasts:window.toasts,at:location.hash,log:window.mainDocs()['log-001-0'],here:JSON.parse(localStorage['judo:tester']||'{}').docs?.['log-001-0'],copies:(localStorage['judo2:tester:rec']||'').slice(0,600),text:document.querySelector('main').innerText.slice(0,300)}));throw new Error(e.message+' '+now)});
// The weekday of the page's clock, for tests that shift it.
const WD=()=>(new Date(Date.now()+(+process.env.SHIFT||0)*864e5).getDay()+6)%7;
const opt={concurrency:true,timeout:55000};

test('browser',{concurrency:6,timeout:240000},async t=>{
const jobs=[],only=process.env.ONLY&&new RegExp(process.env.ONLY),T=(n,f)=>{if(!only||only.test(n))jobs.push(t.test(n,opt,f))};

for(const mode of ['plain','signedout','outsider','blocked'])T(`visitor, ${mode}: sets up, trains, checks in`,async()=>{
  const {c,p,errors,go,settle,toasts}=await open(mode,{start:false});
  if(mode==='signedout'){await p.waitForSelector('text=Continue without an account',{timeout:5000});await p.click('text=Continue without an account')}
  await p.waitForSelector('#fp');A.equal(await p.locator('#p-coach').count(),0);
  await p.fill('#p-bw','73');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});await p.fill('#p-bs','82,5');await p.fill('#p-pl','1:15');await p.click('#fp .go');await p.waitForSelector('.hero');
  await go('profile');A.equal(await p.isChecked('#p-coach'),false);
  for(let k=0;k<3;k++){await go('session-'+k);A.equal(await p.locator('text=/power snatch|power clean/i').count(),0);await tickAll(p);await p.fill('#jt','ok day');await p.click('[data-a=finish]');await p.waitForTimeout(60)}
  A.match(await p.textContent('#board .b'),/3\/3/);A.match(await p.textContent('#saved'),mode==='blocked'?/Not saved/:/Saved on this device/);
  if(mode!=='blocked'){await settle(300);await p.reload();if(mode==='signedout')await p.click('text=Continue without an account',{timeout:6000});await p.waitForSelector('#board .big');A.match(await p.textContent('#board .b'),/3\/3/)}
  await go('check-in');await checkIn(p,{feel:'Easy',sore:'Fresh'});await p.waitForSelector('h1:has-text("Week 2")');A.match(await p.textContent('.note:has-text("Why this week")'),/two steps/);
  const x=(await toasts()).filter(q=>/Could not save/.test(q));A.deepEqual(x,[]);A.deepEqual(errors,[]);await c.close();
});

T('an account that answers late: its log is shown, the local one is offered',async()=>{
  const s=await open('account',{seed:{profile:PROFILE},start:false});const {c,p,errors}=s;
  const q=await c.newPage();await q.addInitScript(()=>{window.lateBy=5000});
  await p.close();await q.goto(base);await q.click('text=Continue without an account',{timeout:5000});await q.fill('#p-bw','60');await q.click('#fp .go');
  await q.waitForSelector('text=Signed in',{timeout:9000});await q.waitForTimeout(400);
  A.equal(await q.evaluate(()=>window.mainDocs().profile.bw),200);await q.click('text=Write week 1');await q.waitForSelector('text=There is a log on this device');
  await q.click('text=Keep it as a separate copy');await q.evaluate(()=>{location.hash='profile'});await q.waitForSelector('text=Recovered copies');A.deepEqual(errors,[]);await c.close();
});

T('version 1, version 2, version 1, version 2 on the same data, writing in each',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},start:false,url:'/v1/'});
  await p.click('text=Write week 1');await p.waitForTimeout(150);await go('session-0');
  await p.click('[aria-label="Back squat set 1 done"]');await p.fill('#jt','written in v1');await p.click('[data-a=finish]');await settle(400);
  await p.goto(base+'/');await p.waitForSelector('.hero');await go('log');A.match(await p.textContent('#ll'),/written in v1/);
  A.match(await p.textContent('#ll'),/not confirmed/);await p.click('text=/Back squat, as planned/');await p.waitForTimeout(100);A.doesNotMatch(await p.textContent('#ll'),/not confirmed/);
  await go('session-1');await p.click('[data-a=swap] >> nth=0');await p.click('#dlg [data-a=swapTo] >> nth=0');await tickAll(p);await p.fill('#jt','written in v2');await p.click('[data-a=finish]');
  await go('session-2');await tickAll(p);await p.click('[data-a=finish]');
  await go('profile');await p.click('label:has(#unit-kg)');await p.click('#fp .go');await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle();
  const mid=await main();A.equal(mid.profile.v.bs,330);A.ok(mid['week-002']);
  await p.goto(base+'/v1/');await p.waitForTimeout(400);A.match(await p.textContent('#board'),/0\/4/);await go('log');A.match(await p.textContent('#ll'),/written in v1/);A.match(await p.textContent('#ll'),/written in v2/);
  for(const h of ['plan','standards','mobility','profile','today'])await go(h);
  await go('session-0');await p.click('[data-a=set] >> nth=0');await p.fill('#jt','back in v1');await p.click('[data-a=finish]');await settle(400);
  await p.goto(base+'/');await p.waitForSelector('.hero');await settle();const end=await main();
  A.equal(end['log-001-0'].journal.text,'written in v1');A.equal(end['log-001-1'].journal.text,'written in v2');A.equal(end['log-002-0'].journal.text,'back in v1');A.ok(end['log-001-1'].rx);
  await go('log');A.match(await p.textContent('#ll'),/back in v1/);A.deepEqual(errors,[]);await c.close();
});

T('version 1 swaps an exercise that version 2 had logged: nothing is counted by mistake',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await go('session-0');const bi=await p.evaluate(()=>window.mainDocs()['week-001']?.sessions[0].blocks.findIndex(b=>b.items.some(i=>i.main)));
  await p.waitForTimeout(900);const i=bi>=0?bi:(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  await p.click(`#b${i} .tick >> nth=0`);await settle();
  await p.goto(base+'/v1/');await p.waitForTimeout(300);await go('session-0');await p.click(`[data-a=swap][data-b="${i}"][data-i="0"]`);await p.click('[data-a=swapTo][data-id=fs]');await p.click(`[data-a=set][data-s="${i}.0"] >> nth=0`);await settle(400);
  await p.goto(base+'/');await p.waitForSelector('.hero');await settle();await go('session-0');A.match(await p.textContent('#b'+i),/Which exercise were these sets/);
  await go('standards');A.match(await p.textContent('.focus'),/300 lb/);A.deepEqual(errors,[]);await c.close();
});

T('leaving practice while Claude answers changes nothing, in practice or for real',async()=>{
  const {c,p,errors,go,main,settle,toasts}=await open('account',{seed:{profile:PROFILE},coach:true});await settle(900);const before=await main();
  await go('profile');await p.click('[data-a=sandOn]');await p.selectOption('#fillsel','ok');await p.click('text=Write next week');await p.waitForSelector('text=Writing your week');
  await p.click('[data-a=sandOff]');await p.evaluate(()=>window.reply({step:1,why:['late']}));await settle(500);
  const after=await main();A.deepEqual(Object.keys(after).sort(),Object.keys(before).sort());A.deepEqual(after,before);
  await go('profile');await p.click('[data-a=sandOn]');A.match(await p.textContent('#board .b'),/0\/4/);await p.evaluate(()=>window.reply({}));await p.click('[data-a=sandOff]');
  A.ok(!(await toasts()).some(x=>/ready/.test(x)));A.deepEqual(errors,[]);await c.close();
});

T('a week written by another device in the meantime cancels a late answer',async()=>{
  const {c,p,errors,go,main,settle,toasts}=await open('account',{seed:{profile:PROFILE},coach:true});await settle(900);
  await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week');
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.n=2;w.wk=1;m['week-002']=w;window.db.emit()});await p.waitForTimeout(200);
  await p.evaluate(()=>window.reply({step:0,why:['late']}));await settle(700);const m=await main();A.ok(!m['week-003']);A.equal(m['week-002'].why[0],m['week-001'].why[0]);
  A.ok((await toasts()).some(x=>/Something changed/.test(x)));A.deepEqual(errors,[]);await c.close();
});

T('Claude can ease a week, its words are shown as text, and the rules can be restored',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE},coach:true});
  for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);if(k===0)await p.fill('#jt','My knees felt off');await p.click('[data-a=finish]');await p.waitForTimeout(50)}
  await go('check-in');await checkIn(p,{feel:'Easy'});await p.waitForSelector('text=Writing your week');A.match(await p.evaluate(()=>window.prompts[0]),/My knees felt off/);
  await p.evaluate(()=>window.reply({step:2,vol:9,swaps:[{from:'bs',to:'boxsq'},{from:'plank',to:'dl'}],why:['You wrote <img src=x onerror=alert(1)> knees.']}));await p.waitForSelector('h1:has-text("Week 2")');
  A.match(await p.textContent('.note'),/<img src=x/);A.equal(await p.locator('.note img').count(),0);A.match(await p.textContent('main'),/Box squat/);
  await p.click('text=Use the standard rules instead');await p.waitForTimeout(100);A.doesNotMatch(await p.textContent('main'),/Box squat/);A.match(await p.textContent('h1'),/Week 2/);
  await p.click('text=Undo the last check-in');await p.waitForSelector('text=Check-in for week 2');A.equal(await p.isChecked('#feel-easy'),true);await settle(300);A.deepEqual(errors,[]);await c.close();
});

T('logging: change numbers in kilos, reject nonsense, swap and undo',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,unit:'kg'}}});await settle(900);
  await go('session-0');const w=(await main())['week-001'],bi=w.sessions[0].blocks.findIndex(b=>b.items.some(i=>i.main));
  A.match(await p.textContent(`#b${bi}`),/102.5 kg/);await p.click(`#b${bi} .tgt >> nth=0`);await p.fill(`#s-${bi}-0-0-w`,'1o5');await p.click(`#b${bi} .tick >> nth=0`);A.equal(await p.getAttribute(`#b${bi} .tick >> nth=0`,'aria-pressed'),'false');
  await p.fill(`#s-${bi}-0-0-w`,'105,5');await p.click(`#b${bi} .tick >> nth=0`);await p.click(`#b${bi} .tick >> nth=1`);await p.waitForSelector('#timer:not([hidden])');await settle();
  let l=(await main())['log-001-0'];A.ok(Math.abs(l.sets[bi+'.0'][0].w-105.5*2.20462)<.02);A.equal(l.rx[bi+'.0'].id,'bs');A.match(await p.textContent(`#b${bi}`),/Round 1: A1 105.5 kg × 6/);
  await p.click(`[data-a=swap][data-b="${bi}"][data-i="0"]`);await p.click('#dlg [data-id=boxsq]');A.match(await p.textContent(`#b${bi}`),/Box squat/);await p.click(`#b${bi} [data-a=unswap]`);A.match(await p.textContent(`#b${bi}`),/Round 1: A1 105.5 kg × 6/);
  await settle();l=(await main())['log-001-0'];A.equal(l.sets[bi+'.0'].length,1);A.equal((await main())['week-001'].sessions[0].blocks[bi].items[0].id,'bs');A.equal(await p.evaluate(()=>location.hash),'#session-0');A.deepEqual(errors,[]);await c.close();
});

T('an empty session is saved but does not move the plan on',async()=>{
  const {c,p,errors,go,toasts}=await open('account',{seed:{profile:PROFILE}});
  for(let k=0;k<4;k++){await go('session-'+k);await p.click('[data-a=finish]');await p.waitForTimeout(50)}A.ok((await toasts()).some(x=>/Less than half/.test(x)));
  await go('check-in');A.match(await p.textContent('main'),/0 of 4/);await checkIn(p,{feel:'Easy'});await p.waitForSelector('h1:has-text("Week 2")');A.match(await p.textContent('.note'),/repeats that week/);A.match(await p.textContent('#board .w'),/1\/13/);A.deepEqual(errors,[]);await c.close();
});

T('sharp pain takes the area out of the week, the swaps and the mobility page',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await p.click('#fc >> text="Challenging"');await p.click('#fc >> text="Fresh"');await p.click('text=Write next week');A.match(await p.textContent('#ce'),/hurts/);A.equal(await p.isVisible('#painf'),false);
  await checkIn(p,{pain:'legs'});await p.waitForSelector('h1:has-text("Week 2")');A.match(await p.textContent('.note'),/checked/);await settle();const w=(await main())['week-002'];A.ok(!/"(bs|fs|dl|boxjump|bss)"/.test(JSON.stringify(w.sessions)));A.ok(!w.sessions.some(s=>s.blocks.some(b=>b.kind==='cond')));
  await go('mobility');A.match(await p.textContent('main'),/Rest today/);for(const h of ['session-0','session-1','today','standards'])await go(h);A.deepEqual(errors,[]);await c.close();
});

T('max-out sessions keep their rest day, by every route',async()=>{
  const {c,p,errors,go}=await open('plain',{start:false});await p.fill('#p-bw','90');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});for(const [k,v] of Object.entries({bs:150,bn:110,dl:180,fs:130,pc:95,sn:65}))await p.fill('#p-'+k,String(v));await p.click('#fp .go');await go('profile');await p.click('[data-a=sandOn]');
  await p.selectOption('#fillsel','ok');await checkIn(p);
  for(let i=0;i<14;i++){await go('plan');if(/Max-out week/.test(await p.textContent('h1')))break;await p.selectOption('#fillsel','ok');await p.click('text=Write next week');await p.waitForTimeout(60)}
  A.match(await p.textContent('h1'),/Max-out week/);await go('session-0');const id=await p.getAttribute('[data-a=test] >> nth=0','data-id');await p.fill('#t-'+id,'70');await p.click('[data-a=test] >> nth=0');await p.waitForTimeout(80);
  await go('session-1');A.match(await p.textContent('main'),/opens in 2 days/);A.equal(await p.locator('[data-a=test]').count(),0);await go('session-0');A.ok(await p.locator('[data-a=test]').count()>0);A.deepEqual(errors,[]);await c.close();
});

T('a backup cannot bring text where an exercise has a number',async()=>{
  const {c,p,errors}=await open('account',{seed:{profile:PROFILE}});
  const say=await p.evaluate(()=>{const docs=JSON.parse(JSON.stringify(window.mainDocs())),file=()=>JSON.stringify({app:'judo-strength-log',format:1,complete:true,docs}),out=[BACKUP.checkBackup(file()).error??null],it=docs['week-001'].sessions[0].blocks.find(b=>b.items?.length).items[0],was={...it};
    for(const bad of [{sec:'<img src=x>',reps:5},{sec:30,reps:'<b>'},{sec:undefined,reps:undefined},{load:'<b>'}]){Object.assign(it,was,bad);out.push(BACKUP.checkBackup(file()).error??null)}
    Object.assign(it,was);const w=docs['week-001'],b=w.sessions[0].blocks.find(b=>b.items?.some(i=>i.load)),old=JSON.parse(JSON.stringify(b));docs['log-001-0']={kind:'log',n:1,k:0,born:w.born,date:w.start,sets:{},replaced:[{bi:1,key:'1.0',sets:[],block:old}]};
    window.fine=BACKUP.checkBackup(file()).error??null;old.items.find(i=>i.load).sec=20;window.old=[BACKUP.checkBackup(file()).error??null];delete old.items.find(i=>i.load).sec;for(const [k,v] of [['min','<img src=x>'],['rest','<b>'],['kind','warm'],['drills',[{track:'<b>'}]]]){const was=old[k];old[k]=v;window.old.push(BACKUP.checkBackup(file()).error??null);if(was===undefined)delete old[k];else old[k]=was}return out});
  A.equal(await p.evaluate(()=>window.fine),null);const old=await p.evaluate(()=>window.old);A.equal(old.length,5);for(const e of old)A.match(String(e),/damaged/);
  A.equal(say[0],null);for(const e of say.slice(1))A.match(String(e),/exercise that is not valid/);A.deepEqual(errors,[]);await c.close();
});

T('backup and restore, and bad files change nothing',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await tickAll(p);await p.fill('#jt','keep me');await p.click('[data-a=finish]');await settle();
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');const t=await p.inputValue('#bt');A.equal(JSON.parse(t).complete,true);await p.click('#dlg [data-a=close]');const before=await main();
  const bad=f=>{const o=JSON.parse(t);f(o);return JSON.stringify(o)};
  for(const x of ['hello','{}',bad(o=>{o.complete=false}),bad(o=>{delete o.docs['cycle-1']}),bad(o=>{o.docs['log-001-0'].n=7}),bad(o=>{o.docs['log-001-0'].rx={'2.0':{id:'nope',rounds:1}}}),bad(o=>{o.docs['week-001'].sessions[0].blocks[2].items[0].id='constructor'}),bad(o=>{o.docs.profile.v.bs='330'}),bad(o=>{o.docs['log-001-0'].sets['99.0']=[{r:5}]}),bad(o=>{o.format=2})]){
    await p.click('[data-a=pasteOpen]');await p.fill('#rt',x);await p.click('[data-a=checkRestore]');await p.waitForFunction(()=>document.querySelector('#rerr')?.textContent);A.match(await p.textContent('#rerr'),/Nothing was changed/);await p.click('#dlg [data-a=close]')}
  A.deepEqual(await main(),before);
  await go('session-1');await p.fill('#jt','after the backup');await p.click('[data-a=finish]');await settle();await go('profile');await p.click('[data-a=pasteOpen]');await p.fill('#rt',t);await p.click('[data-a=checkRestore]');await p.click('text=Replace my log');await settle(1800);
  const m=await main();A.equal(m['log-001-0'].journal.text,'keep me');A.equal(m['log-001-1'].kind,'gone');await go('profile');await p.waitForSelector('text=Whole log');A.deepEqual(errors,[]);await c.close();
});

T('sets without a prescription stay unconfirmed through swap, undo and Claude',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},start:false,url:'/v1/',coach:true});
  await p.click('text=Write week 1');await p.waitForTimeout(100);await go('session-0');const w=(await main())['week-001'],i=w.sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  for(const j of [0,1]){await p.fill(`#s-${i}-0-${j}-w`,'200');await p.fill(`#s-${i}-0-${j}-r`,'5');await p.click(`[aria-label="Back squat set ${j+1} done"]`)}await settle(900);
  await p.goto(base+'/');await p.waitForSelector('.hero');await settle(400);await go('session-0');A.match(await p.textContent('#b'+i),/Which exercise/);
  await p.click(`[data-a=swap][data-b="${i}"][data-i="0"]`);await p.click('#dlg [data-id=fs]');await p.click(`#b${i} [data-a=unswap]`);A.match(await p.textContent('#b'+i),/Which exercise/);await settle();
  A.ok(!(await main())['log-001-0'].rx?.[i+'.0']);await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week');A.match(await p.evaluate(()=>window.prompts[0]),/bs: planned 4x6 @\d+; did sets that are not confirmed/);A.deepEqual(errors,[]);await c.close();
});

T('a pending answer dies when practice, the log, the numbers or the consent change',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});
  for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}
  const ask=async()=>{await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week')},none=async x=>{await settle(300);A.ok(!(await main())['week-002'],x)};
  await ask();await go('profile');await p.click('[data-a=sandOn]');await p.click('[data-a=sandOff]');await p.evaluate(()=>window.reply({step:1}));await none('practice');
  await ask();await go('session-0');await p.click('[data-a=reopen]');await p.evaluate(()=>window.reply({step:1}));await none('reopened');await go('session-0');await p.click('[data-a=finish]');
  await ask();await go('profile');await p.fill('#p-bs','220');await p.click('label:has(#p-coach)');await p.click('#fp .go');await p.evaluate(()=>window.reply({code:'rate_limited'}));await none('numbers');await settle();
  const m=await main();A.equal(m.profile.v.bs,220);A.equal(m.profile.coach,false);
  await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle();const w=(await main())['week-002'];A.ok(w.sessions[0].blocks.flatMap(b=>b.items||[]).find(i=>i.id==='bs').load<=175);A.deepEqual(errors,[]);await c.close();
});

T('an unsafe week written by version 1 is never shown as it was',async()=>{
  const v={...V,bs:825};const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,v,v0:v,est:{pc:1,sn:1}}},start:false,url:'/v1/'});
  await p.click('text=Write week 1');await settle(400);A.match(await p.textContent('main')+JSON.stringify((await main())['week-001']),/"load":5[5-8]\d/);await settle(300);
  await p.goto(base+'/');await p.waitForSelector('.hero');for(const h of ['today','plan','session-0','session-2']){await go(h);const t=await p.textContent('main');A.doesNotMatch(t,/5[5-8]\d lb/);A.doesNotMatch(t,/Hang power|Power snatch|Clean complex|Snatch complex/)}
  await go('standards');A.match(await p.textContent('main'),/1RM of 825 lb right/);await settle();const bs=(await main())['week-001'].sessions[0].blocks.flatMap(b=>b.items||[]).find(i=>i.id==='bs');A.ok(bs.load<=145);A.deepEqual(errors,[]);await c.close();
});

T('a set of zero reps cannot be ticked',async()=>{
  const {c,p,errors,go,toasts}=await open('plain',{start:false});await p.fill('#p-bw','90');await p.click('#fp .go');await p.waitForSelector('.hero');await go('session-0');
  await p.click('.tgt >> nth=0');const id=await p.getAttribute('.set.ed input >> nth=-1','id');await p.fill('#'+id,'0');await p.click('.set.ed .tick');A.equal(await p.getAttribute('.set .tick >> nth=0','aria-pressed'),'false');A.ok((await toasts()).some(x=>/Zero/.test(x)));A.deepEqual(errors,[]);await c.close();
});

T('tests that version 1 dropped are all offered again, and the cycle goes on afterwards',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});
  // Fast forward to the last peak week, fully logged, by writing the documents directly.
  await settle(900);await p.evaluate(()=>{
    const m=window.mainDocs(),cy=m['cycle-1'],pf=ENG.view(m.profile);
    for(let n=1;n<=12;n++){const b=n>6?1:0,wk=(n-1)%6,w=ENG.makeWeek({p:pf,cycle:cy,n,b,wk,ph:wk});const s=new Date(2026,0,5+7*(n-1));w.start=`${s.getFullYear()}-${String(s.getMonth()+1).padStart(2,'0')}-${String(s.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];w.why=[];const id=String(n).padStart(3,'0');m['week-'+id]=w;
      w.sessions.forEach((q,k)=>{const l={kind:'log',n,k,date:w.start,done:true,sets:{},rx:{},journal:{rpe:7}};q.blocks.forEach((x,bi)=>(x.items||[]).forEach((i,ii)=>{l.rx[bi+'.'+ii]=ENG.rxOf(x,ii);l.sets[bi+'.'+ii]=Array.from({length:x.rounds},()=>({w:i.load,r:i.reps||i.sec,d:1}))}));m[`log-${id}-${k}`]=l})}
    window.db.emit()});await settle(500);
  await go('check-in');await p.click('label:has(#days-1)');await p.click('label:has(#days-3)');await p.click('label:has(#days-5)');for(const d of [2,4])await p.click(`label:has(#days-${d})`);await checkIn(p);await p.waitForSelector('h1:has-text("Max-out week")');await settle();
  let m=await main();A.equal(m['week-013'].sessions.length,3);A.deepEqual(m['week-013'].left,[3]);
  await p.goto(base+'/v1/');await p.waitForTimeout(400);await go('check-in');await p.click('text=Challenging');await p.click('text=A little');await p.click('text=Write next week');await settle(700);m=await main();A.equal(m['week-014'].cycle,2);
  await p.goto(base+'/');await p.waitForSelector('text=4 test sessions are still open');await p.click('text=Do them after this week');
  const train=async()=>{const n=await p.evaluate(()=>+Object.keys(window.mainDocs()).filter(k=>/^week-/.test(k)).sort().at(-1).slice(5)),q=(await main())['week-'+String(n).padStart(3,'0')];for(let k=0;k<q.sessions.length;k++){await go('session-'+k);if(q.test){await p.evaluate(([n,k])=>{const m=window.mainDocs(),id='log-'+String(n).padStart(3,'0')+'-'+k,t={};m['week-'+String(n).padStart(3,'0')].sessions[k].blocks.forEach(b=>{if(b.std)t[b.std]=1});m[id]={kind:'log',n,k,date:'2026-01-0'+(1+k*2),tdate:'2026-01-0'+(1+k*2),done:true,sets:{},tests:t};window.db.emit()},[n,k]);await p.waitForTimeout(150)}else{await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}}await settle(700)};
  await train();await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Max-out week")');await settle(900);m=await main();const w=m['week-015'];A.ok(w.test);A.equal(w.cycle,2);A.equal(w.of,13);A.equal(w.resume.cycle,2);A.deepEqual([...w.sessions.map(s=>s.t),...(w.left||[])],[0,1,2,3]);
  await train();for(let g=0;g<3;g++){await go('check-in');await checkIn(p);await p.waitForTimeout(200);await settle(900);m=await main();const n=Object.keys(m).filter(k=>/^week-/.test(k)).sort().at(-1),x=m[n];if(!x.test){A.equal(x.cycle,2);A.equal(x.b,0);A.equal(x.wk,1);A.ok(!m['cycle-3']);A.deepEqual(errors,[]);await c.close();return}await train()}
  A.fail('never went back to training');
});

T('after practice the account is still followed, consent included, and saves finish',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});await go('session-0');await p.fill('#jt','before practice');await go('profile');await p.click('[data-a=sandOn]');await p.click('[data-a=sandOff]');await settle(1300);
  A.equal((await main())['log-001-0'].journal.text,'before practice');A.match(await p.textContent('#saved'),/^Saved$/);
  await p.evaluate(()=>{const m=window.mainDocs();m.profile={...m.profile,coach:false};window.db.emit()});await p.waitForTimeout(200);
  await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');A.equal(await p.evaluate(()=>window.prompts.length),0);A.deepEqual(errors,[]);await c.close();
});

T('undoing a swap after the maximum was corrected gives the present load',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  await p.click(`[data-a=swap][data-b="${i}"][data-i="0"]`);await p.click('#dlg [data-id=fs]');await go('profile');await p.fill('#p-bs','220');await p.click('#fp .go');await go('session-0');A.match(await p.textContent('main'),/brought up to date/);await p.click('[data-a=makeSafe]');
  await p.click(`#b${i} [data-a=unswap]`);await p.waitForTimeout(100);await settle();const x=(await main())['week-001'].sessions[0].blocks.flatMap(b=>b.items||[]).find(q=>q.id==='bs');A.ok(x.load<=175,x.load);A.doesNotMatch(await p.textContent('main'),/230 lb/);A.deepEqual(errors,[]);await c.close();
});

T('a finished session does not bring old loads back',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:PROFILE}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  await p.click(`[data-a=swap][data-b="${i}"][data-i="0"]`);await p.click('#dlg [data-id=fs]');await tickAll(p);await p.click('[data-a=finish]');await go('profile');await p.fill('#p-bs','220');await p.click('#fp .go');
  await go('session-0');A.match(await p.textContent('main'),/This session is finished/);A.equal(await p.locator('[data-a=unswap],[data-a=set]').count(),0);A.match(await p.textContent('main'),/Front squat/);A.deepEqual(errors,[]);await c.close();
});

T('undoing a check-in keeps numbers corrected afterwards; practice respects a withdrawn consent',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});await go('profile');await p.click('[data-a=sandOn]');
  await p.evaluate(()=>{const m=window.mainDocs();m.profile={...m.profile,coach:false};window.db.emit()});await p.waitForTimeout(150);await p.selectOption('#fillsel','ok');await p.click('text=Write next week');await p.waitForSelector('h1:has-text("Week 2")');A.equal(await p.evaluate(()=>window.prompts.length),0);
  await p.click('[data-a=sandOff]');await go('session-1');await tickAll(p);await p.click('[data-a=finish]');await go('check-in');await p.fill('#bw','95');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');
  await go('profile');await p.fill('#p-bs','220');await p.fill('#p-sn','');await p.click('#fp .go');await go('plan');await p.click('text=Undo the last check-in');await p.waitForSelector('text=Check-in for week 2');await settle(1500);
  const m=(await main()).profile;A.equal(m.v.bs,220);A.equal(m.est.sn,1);A.equal(m.bw,200);A.equal(m.v.bn,240);A.deepEqual(errors,[]);await c.close();
});

T('when only an unreasonable test is left, training goes on without an empty week',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});
  for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}await settle(900);
  await p.evaluate(()=>{const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.left=[];w.sessions=[w.sessions[1]];w.days=[2];w.start='2026-03-30';w.why=[];m['week-013']=w;m['log-013-0']={kind:'log',n:13,k:0,date:'2026-04-01',tdate:'2026-04-01',done:true,sets:{},tests:{fs:320,ps:40}};window.db.emit()});await p.waitForTimeout(200);
  await go('profile');await p.fill('#p-sn','');await p.click('#fp .go');await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 14")');await settle(1500);const m=await main();A.ok(!m['week-014'].test);A.ok(m['week-014'].sessions.length>1);A.ok(m['cycle-2']);A.deepEqual(errors,[]);await c.close();
});

T('corrections from another device win over a page that was open',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});const remote=f=>p.evaluate(f=>{const m=window.mainDocs();m.profile=JSON.parse(JSON.stringify(m.profile));new Function('p',f)(m.profile);window.db.emit()},f);
  await go('session-0');await tickAll(p);await p.click('[data-a=finish]');await go('session-0');await p.focus('#jt');await remote('p.v.bs=220;p.v0.bs=220');await p.waitForTimeout(150);
  await p.waitForTimeout(100);A.match(await p.textContent('main'),/This session is finished/);A.equal(await p.locator('.tgt').count(),0);
  await go('session-1');await p.focus('#jt');await remote('p.v.bn=100;p.v0.bn=100');await p.waitForTimeout(100);await p.evaluate(()=>document.activeElement.blur());await p.waitForTimeout(150);A.match(await p.textContent('main'),/brought up to date/);
  await go('profile');await p.focus('#p-dl');await remote('p.coach=false;p.bw=190;p.unit="kg"');await p.waitForTimeout(150);await p.fill('#p-dl','390');await p.click('#fp .go');await settle(1500);
  const m=(await main()).profile;A.equal(m.coach,false);A.equal(m.bw,190);A.equal(m.unit,'kg');A.equal(m.v.bs,220);A.deepEqual(errors,[]);await c.close();
});

T('going back to the rules keeps a corrected bodyweight',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}
  await go('check-in');await p.fill('#bw','90');await checkIn(p);await p.waitForSelector('text=Writing your week');await p.evaluate(()=>window.reply({vol:-1,why:['ok']}));await p.waitForSelector('h1:has-text("Week 2")');
  await go('profile');await p.fill('#p-bw','70');await p.click('#fp .go');await go('plan');await p.click('text=Use the standard rules instead');await settle(1500);A.ok(Math.abs((await main()).profile.bw-70*2.20462)<.01);A.deepEqual(errors,[]);await c.close();
});

T('a session logged for a week that was undone elsewhere stays visible and in the backup',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await go('session-0');await tickAll(p);await p.fill('#jt','logged offline');await p.click('[data-a=finish]');await settle(1500);
  await p.evaluate(()=>{const m=window.mainDocs();m['week-002']={kind:'gone'};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(d.of==='week-002')d.e=[];window.db.emit()});await p.reload();await p.waitForSelector('#board .big');await settle(800);
  await go('log');if(!/Week 2|week 2/.test(await p.textContent('main')))A.fail(await p.textContent('main'));A.match(await p.textContent('main'),/logged offline/);await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');const t=await p.inputValue('#bt');A.match(t,/logged offline/);A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error,t),undefined);A.deepEqual(errors,[]);await c.close();
});

T('typing into a week that was undone elsewhere never reaches an earlier journal',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await tickAll(p);await p.fill('#jt','week one words');await p.click('[data-a=finish]');await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1500);
  await go('session-0');await p.focus('#jt');await p.evaluate(()=>{const m=window.mainDocs();m['week-002']={kind:'gone'};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(d.of==='week-002')d.e=[];window.db.emit()});await p.waitForTimeout(100);await p.keyboard.type('X');await p.waitForTimeout(500);await settle(900);
  A.equal((await main())['log-001-0'].journal.text,'week one words');A.deepEqual(errors,[]);await c.close();
});

T('typing on does not hide a correction that arrived; a partly done test never shows an unreasonable maximum',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});await go('session-0');await p.focus('#jt');await p.keyboard.type('first words');
  await p.evaluate(()=>{const m=window.mainDocs();m.profile=JSON.parse(JSON.stringify(m.profile));m.profile.v.bs=220;m.profile.v0.bs=220;window.db.emit()});await p.waitForTimeout(80);await p.keyboard.type('b').catch(()=>{});await p.waitForTimeout(500);A.match(await p.textContent('main'),/brought up to date/);A.doesNotMatch(await p.textContent('main'),/230 lb/);await p.click('[data-a=makeSafe]');A.match(await p.inputValue('#jt'),/^first words/);
  await p.evaluate(()=>{const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view({...m.profile}),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.sessions=[w.sessions[1]];w.left=[];const d=new Date();w.days=[(d.getDay()+6)%7];const q=new Date(d);q.setDate(d.getDate()-w.days[0]);w.start=`${q.getFullYear()}-${String(q.getMonth()+1).padStart(2,'0')}-${String(q.getDate()).padStart(2,'0')}`;w.why=[];m['week-013']=w;m['log-013-0']={kind:'log',n:13,k:0,date:w.start,tdate:'2026-01-01',done:true,sets:{},tests:{fs:320,ps:40}};window.db.emit()});await p.waitForTimeout(200);
  await go('today');A.match(await p.textContent('main'),/Snatch/);await go('profile');await p.fill('#p-sn','');await p.click('#fp .go');await go('today');A.doesNotMatch(await p.textContent('.hero'),/Snatch 1|attempts/);A.doesNotMatch(await p.textContent('main'),/Two misses/);A.deepEqual(errors,[]);await c.close();
});

T('checking in again after an undo does not adopt the undone week’s sessions',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await go('session-0');await tickAll(p);await p.fill('#jt','from the undone week');await p.click('[data-a=finish]');await settle(1500);
  await p.evaluate(()=>{const m=window.mainDocs();m['week-002']={kind:'gone'};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(d.of==='week-002')d.e=[];window.db.emit()});await p.waitForTimeout(300);
  await go('check-in');await checkIn(p,{feel:'Too hard'});await p.waitForSelector('h1:has-text("Week 2")');A.match(await p.textContent('#board .b'),/0\/4/);await go('log');A.match(await p.textContent('main'),/Sessions without a plan[\s\S]*from the undone week/);
  await settle(1500);const m=await main();A.equal(m['log-002-0'].kind,'gone');A.ok(Object.keys(m).some(k=>/^log-old/.test(k)));await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error,await p.inputValue('#bt')),undefined);A.deepEqual(errors,[]);await c.close();
});

T('a page that is behind another device never writes: units, journal, undo, max-outs',async()=>{
  const {c,p,errors,go,main,settle,toasts}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});const ev=f=>p.evaluate(f=>{const m=window.mainDocs();for(const k in m)m[k]=JSON.parse(JSON.stringify(m[k]));new Function('m',f)(m);window.db.emit()},f),raw=q=>p.evaluate(q=>document.querySelector(q).click(),q);
  // a unit change while a result dialog is open
  await go('standards');await p.click('[aria-label="Log a result: Front squat"]');await p.fill('#rv','200');await ev('m.profile.unit="kg"');await p.waitForTimeout(100);await p.click('#fr .go');await p.waitForTimeout(100);await settle(900);A.equal((await main()).profile.v.fs,320);A.ok((await toasts()).some(x=>/Nothing was written/.test(x)));await ev('m.profile.unit="lb"');
  // a journal from elsewhere, then Finish from an older page
  await go('session-1');await tickAll(p);await settle(1200);const cond=await p.getAttribute('[data-c]','id');await p.focus('#'+cond);await ev('m["log-001-1"].journal={text:"written on B"}');await p.waitForTimeout(100);await raw('[data-a=finish]');await p.waitForTimeout(150);A.equal(await p.inputValue('#jt'),'written on B');await p.click('[data-a=finish]');await settle(1200);A.equal((await main())['log-001-1'].journal.text,'written on B');
  // both write: the other text becomes a copy
  await go('session-1');await p.focus('#jt');await ev('m["log-001-1"].journal={...m["log-001-1"].journal,text:"second from B"}');await p.waitForTimeout(80);await p.keyboard.type(' and A');await p.waitForTimeout(700);await settle(900);await go('profile');A.match(await p.textContent('main'),/second from B/);
  // undo from an old plan page
  await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await go('session-0');await tickAll(p);await p.click('[data-a=finish]');await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 3")');await settle(1800);await p.click('summary >> nth=0');await p.focus('#day0');
  await p.evaluate(()=>{const m=window.mainDocs();m['week-003']={kind:'gone'};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(d.of==='week-003')d.e=[];window.db.emit()});await p.waitForTimeout(100);await raw('[data-a=undoWeek]');await p.waitForTimeout(150);await settle(900);A.equal((await main())['week-002'].kind,'week');A.deepEqual(errors,[]);await c.close();
});

T('an open max-out session drops a maximum that became unreasonable',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.start='2026-03-30';w.why=[];m['week-013']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-1');A.match(await p.textContent('main'),/Two misses/);await p.focus('#jt');await p.evaluate(()=>{const m=window.mainDocs();m.profile=JSON.parse(JSON.stringify(m.profile));m.profile.est={sn:1};window.db.emit()});await p.waitForTimeout(200);
  A.doesNotMatch(await p.textContent('main'),/Two misses/);A.match(await p.textContent('main'),/brought up to date/);A.deepEqual(errors,[]);await c.close();
});

T('kilos and pounds change with one tap on every page and never change what is stored',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});const before=(await main()).profile;
  for(const h of ['today','plan','log','standards','mobility','check-in','profile','session-0']){await go(h);if(h==='plan')await p.click('main summary >> nth=0');A.equal(await p.locator('.unit:visible').count(),1,h);A.match(await p.textContent('.unit:visible .on'),/^lb$/);await p.click('.unit:visible');A.match(await p.textContent('.unit:visible .on'),/^kg$/,h);if(['plan','standards','session-0'].includes(h)){const t=await p.locator('main').innerText();A.match(t,/\d kg/,h);A.doesNotMatch(t,/\d lb/,h)}await p.click('.unit:visible');A.equal(await p.evaluate(()=>location.hash),'#'+h)}
  const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`#b${i} .tick >> nth=0`);await p.click('.unit:visible');A.match(await p.textContent('#b'+i),/104.3 kg/);
  await p.click(`#b${i} .tgt >> nth=0`);A.equal(await p.inputValue(`#s-${i}-0-0-w`),'104.3');await p.fill(`#s-${i}-0-0-w`,'110');await p.click('.unit:visible');A.equal(await p.inputValue(`#s-${i}-0-0-w`),'242.5');
  await settle(1200);const m=await main();A.ok(Math.abs(m['log-001-0'].sets[i+'.0'][0].w-242.51)<.02);A.deepEqual(m.profile.v,before.v);A.equal(m.profile.unit,'lb');
  await go('profile');await p.fill('#p-bs','340');await p.click('.unit:visible');A.equal(await p.inputValue('#p-bs'),'154.2');A.equal(await p.isChecked('#unit-kg'),true);await p.click('label:has(#unit-lb)');A.match(await p.textContent('.unit:visible .on'),/^lb$/);await p.waitForTimeout(100);A.ok(Math.abs(+await p.inputValue('#p-bs')-340)<.2);
  await p.click('.unit:visible');await p.reload();await p.waitForSelector('.unit');await go('today');A.match(await p.textContent('.unit:visible .on'),/^kg$/);A.deepEqual(errors,[]);await c.close();
});

T('an open session: unit change, corrected set and a new rest day from another device',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});const ev=f=>p.evaluate(f=>{const m=window.mainDocs();for(const k in m)m[k]=JSON.parse(JSON.stringify(m[k]));new Function('m',f)(m);window.db.emit()},f);
  await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`#b${i} .tick >> nth=0`);await settle(1200);
  await p.click(`#b${i} .tgt >> nth=0`);await ev('m.profile.unit="kg"');await p.waitForTimeout(80);await p.fill(`#s-${i}-0-0-w`,'200');await p.waitForTimeout(600);await settle(1200);A.equal((await main())['log-001-0'].sets[i+'.0'][0].w,200);
  await go('today');await go('session-0');await ev('m.profile.unit="lb"');await p.waitForTimeout(150);await go('today');await go('session-0');await p.click(`#b${i} .tgt >> nth=0`);await p.focus(`#s-${i}-0-0-r`);await ev(`m["log-001-0"].sets["${i}.0"][0].r=3`);await p.waitForTimeout(80);await p.fill(`#s-${i}-0-0-r`,'7');await p.waitForTimeout(600);await settle(1200);
  A.equal((await main())['log-001-0'].sets[i+'.0'][0].r,7);await go('profile');A.match(await p.textContent('main'),/Set corrected on another device/);
  await p.evaluate(()=>{const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.start='2026-03-30';w.why=[];m['week-013']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-1');A.match(await p.textContent('main'),/Two misses/);await p.focus('#jt');await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-1);const y=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;window.mainDocs()['log-013-0']={kind:'log',n:13,k:0,date:y,tdate:y,done:true,sets:{},tests:{vj:66}};window.db.emit()});await p.waitForTimeout(250);
  A.match(await p.textContent('main'),/Rest first/);A.equal(await p.locator('[data-a=test]').count(),0);A.deepEqual(errors,[]);await c.close();
});

T('check-in answers are not carried into a week that arrived meanwhile',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await p.focus('#cn');await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.n=2;w.wk=1;w.born=5;m['week-002']=w;window.db.emit()});await p.waitForTimeout(100);await p.keyboard.type('x');await p.waitForTimeout(200);
  A.match(await p.textContent('h1'),/week 3/);A.equal(await p.evaluate(()=>localStorage.getItem('judo2:draft:tester:2')),null);A.deepEqual(errors,[]);await c.close();
});

T('set-up: numbers typed before changing the unit keep their weight',async()=>{
  const {c,p,errors,settle}=await open('plain',{start:false});await p.fill('#p-bw','90');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});await p.click('label:has(#unit-lb)');await p.fill('#p-bs','200');await p.fill('#p-vj','60');await p.click('label:has(#unit-kg)');A.equal(await p.inputValue('#p-bs'),'90.7');A.equal(await p.inputValue('#p-vj'),'60');await p.fill('#p-bn','70');await p.click('label:has(#unit-kg)');A.equal(await p.inputValue('#p-bs'),'90.7');
  await p.click('#fp .go');await settle(200);const v=await p.evaluate(()=>JSON.parse(localStorage.getItem('judo:local')).docs.profile);A.ok(Math.abs(v.v.bs-200)<.2,v.v.bs);A.ok(Math.abs(v.v.bn-154.3)<.2);A.equal(v.unit,'kg');A.deepEqual(errors,[]);await c.close();
});

T('switching the unit never puts older words back, and keeps unsaved results and cycle choices',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});const ev=f=>p.evaluate(f=>{const m=window.mainDocs();for(const k in m)m[k]=JSON.parse(JSON.stringify(m[k]));new Function('m',f)(m);window.db.emit()},f);
  await go('session-0');await p.focus('#jt');await p.keyboard.type('mine');await settle(1500);await ev('m["log-001-0"].journal={text:"corrected on B"}');await p.waitForTimeout(100);await p.click('.unit:visible');await p.waitForTimeout(100);A.equal(await p.inputValue('#jt'),'corrected on B');await p.focus('#jt');await p.keyboard.press('End');await p.keyboard.type(' ok');await settle(1500);A.match((await main())['log-001-0'].journal.text,/corrected on B/);
  await go('plan');await p.click('text=Change this cycle');await p.selectOption('#ef0','dl');await p.click('.unit:visible');A.equal(await p.inputValue('#ef0'),'dl');
  await p.evaluate(()=>{const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.start='2026-03-30';w.why=[];m['week-013']=w;window.db.emit()});await p.waitForTimeout(200);await go('session-0');await p.fill('#t-bs','300');const kgNow=/kg/.test(await p.textContent('.unit:visible .on'));await p.click('.unit:visible');A.equal(await p.inputValue('#t-bs'),kgNow?'661.4':'136.1');A.deepEqual(errors,[]);await c.close();
});

T('a set editor never writes into an exercise that was swapped elsewhere',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`#b${i} .tick >> nth=0`);await settle(1500);await p.click(`#b${i} .tgt >> nth=0`);
  await p.evaluate(i=>{const m=window.mainDocs();for(const k in m)m[k]=JSON.parse(JSON.stringify(m[k]));const b=m['week-001'].sessions[0].blocks[i];b.items[0]={id:'fs',reps:5,load:200,pct:.6,main:1};const l=m['log-001-0'];l.rx={[i+'.0']:ENG.rxOf(b,0)};l.sets={[i+'.0']:[{w:200,r:5,d:1}]};window.db.emit()},i);await p.waitForTimeout(80);
  await p.evaluate(s=>{const e=document.querySelector(s);if(e){e.value='300';e.dispatchEvent(new Event('input',{bubbles:true}))}},`#s-${i}-0-0-w`);await settle(1500);A.equal((await main())['log-001-0'].sets[i+'.0'][0].w,200);A.match(await p.textContent('#b'+i),/Front squat/);A.deepEqual(errors,[]);await c.close();
});

for(const order of ['log first','plan first'])T(`a number waiting to be saved never lands on another exercise, ${order}`,async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`#b${i} .tick >> nth=0`);await settle(1500);await p.click(`#b${i} .tgt >> nth=0`);
  await p.evaluate(async([i,order])=>{
    const e=document.querySelector(`#s-${i}-0-0-w`);e.value='300';e.dispatchEvent(new Event('input',{bubbles:true}));
    const m=window.mainDocs(),wk=JSON.parse(JSON.stringify(m['week-001'])),l=JSON.parse(JSON.stringify(m['log-001-0'])),b=wk.sessions[0].blocks[i];b.items[0]={id:'fs',reps:5,load:175,pct:.55,main:1};l.rx={[i+'.0']:ENG.rxOf(b,0)};l.sets={[i+'.0']:[{w:175,r:5,d:1}]};
    const steps=[()=>{m['log-001-0']=l},()=>{m['week-001']=wk}];if(order==='plan first')steps.reverse();for(const f of steps){f();window.db.emit();await new Promise(r=>setTimeout(r,60))}
  },[i,order]);await settle(1800);
  const l=(await main())['log-001-0'];A.equal(l.rx[i+'.0'].id,'fs');A.equal(l.sets[i+'.0'][0].w,175);await go('profile');A.match(await p.textContent('main'),/just as this exercise was changed|for an exercise that was swapped elsewhere|at the same time/);A.deepEqual(errors,[]);await c.close();
});

T('a correction typed just before the next week arrives is saved in its own week',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}},coach:true});for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}
  await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week');await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`#b${i} .rec >> nth=0`);await p.click(`#b${i} .tgt >> nth=0`);
  await p.evaluate(i=>{const f=(q,v)=>{const e=document.querySelector(q);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};f(`#s-${i}-0-0-w`,'200');f('#jt','typed at the last moment');const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.n=2;w.wk=1;w.born=7;m['week-002']=w;window.db.emit()},i);await settle(1800);
  const m=await main();A.equal(m['log-001-0'].sets[i+'.0'][0].w,200);A.equal(m['log-001-0'].journal.text,'typed at the last moment');A.ok(!m['log-002-0']);A.deepEqual(errors,[]);await c.close();
});

T('numbers without a tick never become the target of a swapped exercise',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  await p.click(`#b${i} .tgt >> nth=0`);await p.fill(`#s-${i}-0-0-w`,'225');await settle(1500);await p.evaluate(i=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.sessions[0].blocks[i].items[0]={id:'fs',reps:5,load:150,pct:.5,main:1};m['week-001']=w;window.db.emit()},i);await p.waitForTimeout(600);
  const t=await p.textContent('#b'+i);A.match(t,/Front squat/);A.doesNotMatch(t,/225/);A.match(t,/150 lb/);await p.click(`#b${i} .tick >> nth=0`);await settle(1500);const l=(await main())['log-001-0'];A.equal(l.rx[i+'.0'].id,'fs');A.equal(l.sets[i+'.0'][0].w,150);A.equal(l.replaced[0].sets[0].w,225);A.deepEqual(errors,[]);await c.close();
});

T('confirming ticked sets does not bring back an unticked, now unsafe number',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));
  await p.evaluate(i=>{const m=window.mainDocs();for(const k in m)m[k]=JSON.parse(JSON.stringify(m[k]));const w=m['week-001'],b=w.sessions[0].blocks[i],old=ENG.rxOf(b,0);m.profile.v.bs=198;m.profile.v0.bs=198;w.sessions=w.sessions.map(s=>ENG.safeSession(s,ENG.view(m.profile),[]).s);m['log-001-0']={kind:'log',n:1,k:0,date:w.start,sets:{[i+'.0']:[{w:135,r:6,d:1},{w:230,r:5}]},rx:{[i+'.0']:old}};window.db.emit()},i);await p.waitForTimeout(700);await go('today');await go('session-0');
  A.match(await p.textContent('#b'+i),/Which exercise/);await p.click(`#b${i} [data-a=confirm]`);await p.waitForTimeout(150);const t=await p.textContent('#b'+i);A.match(t,/135 lb/);A.doesNotMatch(t,/230 lb/);await settle(1500);const l=(await main())['log-001-0'];A.equal(l.sets[i+'.0'][0].w,135);A.equal(l.replaced[0].sets[1].w,230);A.deepEqual(errors,[]);await c.close();
});

T('a remote plan change closes the swap dialog; a unit switched during a pending answer stays',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}},coach:true});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.click(`[data-a=swap][data-b="${i}"][data-i="0"]`);
  await p.evaluate(i=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.sessions[0].blocks[i].items[0]={id:'fs',reps:5,load:175,pct:.55,main:1};m['week-001']=w;window.db.emit()},i);await p.waitForTimeout(200);A.equal(await p.evaluate(()=>document.querySelector('#dlg').open),false);
  await settle(900); // a form is not sent while news is still coming in
  await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week');await p.click('.unit:visible');await p.evaluate(()=>window.reply({code:'rate_limited'}));await settle(1800);const m=await main();A.ok(m['week-002']);A.equal(m.profile.unit,'kg');A.deepEqual(errors,[]);await c.close();
});

T('Today shows no maximum attempts on a required rest day',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});
  await p.evaluate(()=>{const f=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,d=new Date(),wd=(d.getDay()+6)%7,mon=new Date(d);mon.setDate(d.getDate()-wd);const y=new Date(d);y.setDate(d.getDate()-1);const m=window.mainDocs(),w=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:13,b:1,wk:6,ph:0,test:true,days:[0,2,4]});w.start=f(mon);w.why=[];w.days=[wd,wd,wd];m['week-013']=w;m['log-013-0']={kind:'log',n:13,k:0,date:f(y),tdate:f(y),done:true,sets:{},tests:{vj:66,bj:220,bs:310,pu:8}};window.db.emit()});await p.waitForTimeout(200);
  await go('today');const t=await p.textContent('main');A.match(t,/Rest first/);A.match(t,/opens in 1 day/);A.doesNotMatch(t,/attempts|Two misses/);for(const k of [1,2])A.equal(await p.locator(`[data-go=session-${k}]`).count(),0);A.match(t,/After a rest day/);A.deepEqual(errors,[]);await c.close();
});

T('the reasons for an easier week stay open on Today, ordinary ones fold away',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:PROFILE}});
  const put=o=>p.evaluate(o=>{const w=window.mainDocs()['week-001'];Object.assign(w,{held:undefined,pain:undefined,survey:undefined,source:'rules'},o);window.db.emit()},o),day=WD();
  const off=[0,1,2,3,4,5,6].filter(d=>d!==day).slice(0,4),on=[day,...off.slice(0,3)].sort((a,b)=>a-b);
  // each case has a text of its own, so the wait below can only end on the redrawn page
  let n=0;const shown=(t,open)=>p.waitForFunction(([t,open])=>{const d=document.querySelectorAll('details.why'),q=d.length===1&&[...d[0].querySelectorAll('p')].find(e=>e.textContent===t);return q&&d[0].open===open&&q.checkVisibility({contentVisibilityAuto:true})===open},[t,open],{timeout:8000});
  for(const days of [on,off]){
    let t='Ordinary '+ ++n;await put({days,why:['Ordinary one.',t]});await shown(t,false);
    for(const o of [{held:true},{pain:['legs']},{survey:{feel:'ok',sore:4}},{survey:{feel:'hard',sore:1}},{survey:{feel:'ok',sore:3,areas:['back']}},{source:'coach'}]){t='Lighter '+ ++n;await put({days,why:['New cycle written.',t],...o});await shown(t,true)}
  }
  // a real check-in after a week that was hardly trained: it repeats, and says so openly
  await put({days:on,start:await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7-7);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`})});
  await go('check-in');await checkIn(p,{sore:'Fresh'});await p.waitForFunction(()=>window.mainDocs()['week-002']);const w2=(await main())['week-002'];A.equal(w2.held,true);A.equal(w2.pain,undefined);
  await go('today');await shown(w2.why[0],true);
  A.deepEqual(errors,[]);await c.close();
});

T('history: calendar, streaks, weeks, minutes and calories',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await tickAll(p);await p.fill('#mins','48');await p.fill('#jt','calendar day');await p.click('[data-a=finish]');await settle(1200);let l=(await main())['log-001-0'];A.equal(l.own,48);A.ok(l.t1>0);
  await p.evaluate(()=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-0'])),put=(k,d,mins)=>{m['log-001-'+k]={...JSON.parse(JSON.stringify(l)),k,date:d,mins,own:undefined,t1:undefined,sets:{},rx:{},cond:{},warm:{},tests:{pu:5},journal:{text:'day '+d,rpe:6}}};put(1,'2026-03-03',30);put(2,'2026-03-04',null);put(3,'2026-03-20',0);m.mob={kind:'mob',lv:{},days:{'2026-03-10':{hip:0},'2026-03-20':{hip:0}}};window.db.emit()});await p.waitForTimeout(200);
  await go('log');const t=await p.textContent('#ll');A.match(t,/48 min/);A.doesNotMatch(t,/kcal/);A.match(t,/Mar 2 – Mar 8[\s\S]*2 workouts[\s\S]*30 min/);A.doesNotMatch(t,/ 0 min|null|NaN|undefined/);A.equal(await p.locator('.grid .now').count(),1);A.equal(await p.locator('[data-a=calMove][data-d="1"]').isDisabled(),true);
  for(let i=0;i<40&&!/March 2026/.test(await p.textContent('.cal h2'));i++)await p.click('[data-a=calMove][data-d="-1"]');
  A.deepEqual(await p.locator('.grid button').evaluateAll(b=>b.map(x=>[x.textContent,x.className])),[['3','on jr'],['4','on jl'],['20','on mo']]);A.deepEqual(await p.locator('.grid .mo').allTextContents(),['10','20']);A.equal(await p.locator('.grid i').count(),6);
  await p.click('.grid button >> nth=2');await p.waitForTimeout(100);A.equal(await p.locator('details[data-date="2026-03-20"]').getAttribute('open'),'');await p.fill('#q','calendar day');A.equal(await p.locator('#ll details:visible').count(),1);A.equal(await p.locator('.wk:visible').count(),1);await p.fill('#q','');
  // a day found while a search hides it; an empty session is no workout
  await p.fill('#q','zzz');A.equal(await p.locator('#nofind').isVisible(),true);await p.click('[data-a=findEnd]');await p.click('.grid button >> nth=2');A.equal(await p.locator('details[data-date="2026-03-20"]').isVisible(),true);
  await p.evaluate(()=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-3']));l.tests={};m['log-001-3']=l;window.db.emit()});await p.waitForTimeout(500);await go('today');await go('log');A.equal(await p.locator('.grid button').count(),2);
  // minutes: half a number is never saved, a wrong one stops Finish, another device's number is kept
  await go('session-0');await p.focus('#mins');await p.keyboard.press('End');await p.keyboard.type('1');await p.waitForTimeout(500);A.equal((await main())['log-001-0'].own,48);await p.click('[data-a=finish]');A.match(await p.textContent('#minse'),/1 to 300/);
  await p.fill('#mins','');await p.click('[data-a=finish]');await settle(1200);A.equal((await main())['log-001-0'].own,undefined);
  await go('session-0');await p.focus('#mins');await p.evaluate(()=>{const m=window.mainDocs();m['log-001-0']={...JSON.parse(JSON.stringify(m['log-001-0'])),own:55};window.db.emit()});await p.waitForTimeout(200);await p.keyboard.type('45');await p.click('[data-a=finish]');await settle(1500);
  A.equal((await main())['log-001-0'].own,45);A.ok(await p.evaluate(()=>Object.keys(localStorage).some(k=>/:rec$|recovered/.test(k)&&/"own":55/.test(localStorage[k]))||Object.values(localStorage).some(v=>/"own":55/.test(v)&&/Minutes changed/.test(v))));A.deepEqual(errors,[]);await c.close();
});

T('a training best raises the number and keeps the lift tested',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{}}}});for(let k=0;k<4;k++){await go('session-'+k);await tickAll(p);await p.click('[data-a=finish]');await p.waitForTimeout(40)}await settle(900);
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.b=1;w.wk=5;m['week-001']=w;m['cycle-1']={...m['cycle-1'],test:false};const l=JSON.parse(JSON.stringify(m['log-001-0'])),k=Object.keys(l.rx).find(x=>l.rx[x].id==='bs');l.sets[k][0]={w:320,r:5,d:1};m['log-001-0']=l;window.db.emit()});await p.waitForTimeout(200);
  await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1500);const q=(await main()).profile;A.ok(q.v.bs>370,q.v.bs);A.equal(q.tested.bs,1);A.equal(await p.evaluate(q=>!!ENG.view(q).un.bs,q),false);A.deepEqual(errors,[]);await c.close();
});

T('minutes: another tab, an undone week and a wrong last digit never lose a number',async()=>{
  const {c,p,errors,go}=await open('plain',{start:false});await p.fill('#p-bw','80');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});for(const [k,v] of Object.entries({bs:120,bn:90,dl:150,fs:100,pc:80,sn:55}))await p.fill('#p-'+k,String(v));await p.click('#fp .go');await p.waitForSelector('.hero');
  const read=()=>p.evaluate(()=>JSON.parse(localStorage['judo:local']).docs['log-001-0']?.own),kept=n=>p.evaluate(n=>Object.values(localStorage).some(v=>v.includes('"own":'+n)&&v.includes('"why"')),n);
  await go('session-0');await p.fill('#mins','40');await p.focus('#jt');A.equal(await read(),40);
  // the other tab writes without its event having reached this page
  await p.focus('#mins');await p.keyboard.press('End');await p.fill('#mins','45');await p.evaluate(()=>{const s=localStorage['judo:local'];localStorage['judo:local']=s.replace('"own":40','"own":55')});await p.focus('#jt');A.equal(await read(),45);A.equal(await kept(55),true);
  // half a number was saved when the app was left; the wrong whole one brings the old number back
  await p.focus('#mins');await p.fill('#mins','30');await p.evaluate(()=>dispatchEvent(new Event('pagehide')));A.equal(await read(),30);await p.keyboard.press('End');await p.keyboard.type('1');await p.focus('#jt');A.equal(await read(),45);
  A.deepEqual(errors,[]);await c.close();
});

T('a swap in another tab is seen before a single digit is saved',async()=>{
  const {c,p,errors,go}=await open('plain',{start:false});await p.fill('#p-bw','80');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});for(const [k,v] of Object.entries({bs:120,bn:90,dl:150,fs:100,pc:80,sn:55}))await p.fill('#p-'+k,String(v));await p.click('#fp .go');await p.waitForSelector('.hero');
  await go('session-0');await p.locator('.tgt',{hasText:/(kg|lb) ×/}).first().click();const el=p.locator('input[data-p=w]:visible').first();const at=await el.evaluate(x=>x.dataset.s);await el.focus();
  const other=await p.evaluate(at=>{const [b,i]=at.split('.').map(Number),e=JSON.parse(localStorage['judo:local']),w=e.docs['week-001'],it=w.sessions[0].blocks[b].items[i],id=ENG.swapOptions(it.id,ENG.view(e.docs.profile),w.pain)[0];ENG.swapIn(w.sessions[0],b,i,id,ENG.view(e.docs.profile),w.lift);localStorage['judo:local']=JSON.stringify(e);return LIB.X[id].n},at);
  await p.keyboard.type('225');await p.waitForTimeout(600);A.match(await p.textContent('main'),new RegExp(other));A.deepEqual(await p.evaluate(at=>JSON.parse(localStorage['judo:local']).docs['log-001-0']?.sets?.[at]||null,at),null);A.deepEqual(errors,[]);await c.close();
});

T('minutes in a recovered part are put back',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.focus('#mins');await p.keyboard.type('45');
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.born=(w.born||1)+1;m['week-001']=w;window.db.emit()});await settle(1500);
  await go('profile');A.match(await p.textContent('main'),/undone on another device/);await p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});await p.locator('details',{hasText:'"own": 45'}).locator('[data-a=putBack]').click();await settle(1500);const all=await main(),old=Object.entries(all).filter(([k,l])=>k.startsWith('log-old-')&&l.own===45);A.equal(old.length,1);A.ok(old[0][1].born!==all['week-001'].born);A.equal(all['log-001-0']?.own,undefined);await go('log');A.match(await p.textContent('main'),/45 min/);A.deepEqual(errors,[]);await c.close();
});

T('minutes for a week without a mark stay apart also when its replacement is older than the copy',async()=>{
  // a week that version 1 wrote: it never had a mark, so nothing puts one back
  const first=await open('account',{seed:{profile:PROFILE}}),docs=await first.main();await first.c.close();delete docs['week-001'].born;
  const {c,p,errors,go,main,settle}=await open('account',{seed:docs,start:false});await p.waitForSelector('.hero');await go('session-0');await p.focus('#mins');await p.keyboard.type('45');
  // written on another device a minute ago, and arriving only now
  await p.evaluate(()=>{const m=window.mainDocs(),born=Date.now()-60000;m['week-001']={...JSON.parse(JSON.stringify(m['week-001'])),born};m['log-001-0']={kind:'log',n:1,k:0,born,date:m['week-001'].start,own:45,sets:{}};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(/^(week|log)-001/.test(d.of))d.e=[];window.db.emit()});await settle(1500);
  await go('profile');await p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});A.ok(await p.evaluate(()=>Object.entries(localStorage).some(([k,v])=>/rec$/.test(k)&&JSON.parse(v).some(r=>r.part&&r.data.own===45&&!r.data.born))),'the copy has no mark');const mine=p.locator('details',{hasText:'"own": 45'}).locator('[data-a=putBack]');A.ok(await mine.count()>0);await mine.first().click();await settle(1500);
  const all=await main();A.equal(Object.entries(all).filter(([k,l])=>k.startsWith('log-old-')&&l.own===45).length,1);A.equal(all['log-001-0'].own,45);A.deepEqual(errors,[]);await c.close();
});

T('a recovered part put back before its replacement arrives stays apart',async()=>{
  const first=await open('account',{seed:{profile:PROFILE}}),docs=await first.main();await first.c.close();delete docs['week-001'].born;
  const {c,p,errors,go,main,settle}=await open('account',{seed:docs,start:false}),clear=()=>p.evaluate(()=>{for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(/^(week|log)-001/.test(d.of))d.e=[]});
  await p.waitForSelector('.hero');await go('session-0');await p.focus('#mins');await p.keyboard.type('45');
  await p.evaluate(()=>{const m=window.mainDocs();window.keep=JSON.parse(JSON.stringify(m['week-001']));m['week-001']={kind:'gone'}});await clear();await p.evaluate(()=>window.db.emit());await settle(1500);
  await go('profile');await p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});await p.locator('details',{hasText:'"own": 45'}).locator('[data-a=putBack]').first().click();await settle(1200);
  await p.evaluate(()=>{const m=window.mainDocs(),born=Date.now();m['week-001']={...window.keep,born};m['log-001-0']={kind:'log',n:1,k:0,born,date:window.keep.start,own:45,sets:{}};window.db.emit()});await settle(1500);
  const all=await main();A.equal(Object.entries(all).filter(([k,l])=>k.startsWith('log-old-')&&l.own===45).length,1);A.equal(all['log-001-0'].own,45);A.deepEqual(errors,[]);await c.close();
});

T('a whole session is logged from the bar, one tap a round, with undo and typed numbers kept',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}}),bar=p.locator('#now .go');await go('session-0');let taps=1; // the way from Today is counted in "three taps"
  await p.waitForSelector('#now:not([hidden])');A.equal(await p.locator('#now').getAttribute('aria-label'),'Next in this session');
  // skip or do everything up to the first round
  while(await bar.getAttribute('data-a')!=='round'){await p.click(await bar.textContent()==='Enter'?'#now .skip':'#now .go');taps++}
  const at=[await bar.getAttribute('data-b'),await bar.getAttribute('data-j')];await bar.click();
  const done=()=>p.evaluate(()=>Object.values(window.mainDocs()['log-001-0']?.sets||{}).flat().filter(q=>q?.d).length);await settle(900);const one=await done();A.ok(one>0);
  await p.click('#timer >> text=Undo');await settle(900);A.equal(await done(),0);A.deepEqual([await bar.getAttribute('data-b'),await bar.getAttribute('data-j')],at);
  await p.locator('#b'+at[0]+' .tgt').first().click();await p.locator('#b'+at[0]+' .ed input[data-p=r]').first().fill('3');await bar.click();taps++;await settle(900);
  A.equal(await done(),one);A.equal(Object.values((await main())['log-001-0'].sets).flat().filter(q=>q?.r===3).length,1);
  for(let i=0;i<40&&await bar.getAttribute('data-a')!=='finish';i++){await p.click(await bar.textContent()==='Enter'?'#now .skip':'#now .go');taps++}
  const want=(await p.textContent('#count')).match(/(\d+)\/(\d+)/);A.equal(want[1],want[2]);A.ok(+want[2]>=20);
  await bar.click();taps++;await settle(900);A.equal((await main())['log-001-0'].done,true);A.match(await p.textContent('#board .b'),/1\/4/);
  A.ok(taps<=22,`${taps} taps for ${want[2]} sets`);A.deepEqual(errors,[]);await c.close();
});

T('the bar shows what it logs, skips only in its own session, and Undo never takes back another tab’s work',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}}),bar=p.locator('#now .go');await go('session-0');
  while(await bar.getAttribute('data-a')!=='round')await p.click('#now .skip');
  const bi=await bar.getAttribute('data-b');
  // a number being typed is on the bar at once
  await p.locator(`#b${bi} .tgt`).first().click();await p.locator(`#b${bi} .ed input[data-p=r]`).first().fill('3');A.match(await p.textContent('#now .at small'),/(× 3|: 3) ?/);
  // of a half-ticked round only the rest is offered
  if(await p.locator(`#b${bi} .rnd .tick`).count()>1){const was=await p.textContent('#now .at b');await p.locator(`#b${bi} .rnd .tick`).first().click();const now=await p.textContent('#now .at b');A.ok(now.length<was.length&&was.endsWith(now),was+' / '+now)}
  await bar.click();await settle(900);
  // another tab changes the round that Undo would take back
  await p.evaluate(bi=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-0'])),key=Object.keys(l.sets).filter(k=>k.startsWith(bi+'.')).at(-1);l.sets[key][0].r=9;m['log-001-0']=l;window.db.emit()},bi);await settle(900);
  if(await p.locator('#timer >> text=Undo').isVisible())await p.click('#timer >> text=Undo');await settle(900);
  A.ok(Object.values((await main())['log-001-0'].sets).flat().some(q=>q?.r===9&&q.d));
  // leaving ends Undo, and what was skipped here is asked for in the next session
  await go('today');await go('session-0');A.equal(await p.locator('#timer >> text=Undo').isVisible(),false);await go('session-1');A.equal(await bar.getAttribute('data-a'),'warm');A.deepEqual(errors,[]);await c.close();
});

T('undoing a swap keeps numbers without a tick, and a wrong weight never gets into the log or the backup',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  const box=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first(),id=await box.evaluate(e=>e.closest('[id^=b]').id),blk=p.locator('#'+id);
  await blk.locator('.tgt:has-text(" lb ")').first().click();const w=blk.locator('.ed input[data-p=w]').first(),r=blk.locator('.ed input[data-p=r]').first();
  await w.fill('5500');A.equal(await w.getAttribute('aria-invalid'),'true');await r.fill('5');await settle(900);
  let l=(await main())['log-001-0'];A.ok(Object.values(l.sets).flat().every(q=>!(q?.w>1200)));
  await w.fill('175');await r.fill('');A.doesNotMatch(await p.textContent('#now .at small'),/×\s*($|\+)|undefined|NaN/);await settle(500);
  await blk.locator('[data-a=swap]').first().click();await p.click('#dlg [data-a=swapTo] >> nth=0');await settle(500);
  await blk.locator('.tgt').first().click();await blk.locator('.ed input[data-p=r]').first().fill('4');await settle(900);
  await blk.locator('[data-a=unswap]').click();
  await arrives(p,()=>(window.mainDocs()['log-001-0'].replaced||[]).some(q=>q.sets.some(z=>z?.r===4&&!z.d)));
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);A.deepEqual(errors,[]);await c.close();
});

T('opening a session just as a sending ends is not news from another device',async()=>{
  const {c,p,errors}=await open('account',{seed:{profile:PROFILE}});await p.waitForTimeout(300);
  await p.evaluate(()=>{location.hash='session-0';dispatchEvent(new Event('storage'))});await p.waitForSelector('#live',{state:'attached'});
  A.deepEqual(await p.evaluate(()=>window.toasts),[]);A.deepEqual(errors,[]);await c.close();
});
T('days that became rest do not hold the athlete back at the check-in',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),warm=w.sessions[0].blocks[0],max=std=>({name:'Max',tag:'Lower',min:25,blocks:[warm,{label:'Max',kind:'test',rounds:1,items:[],std,min:18,how:''}]});
    w.sessions=[{name:'Ride',tag:'Engine',min:45,blocks:[warm,{label:'Assault bike',kind:'cond',mode:'bike',rounds:30,work:40,off:35,items:[],how:''}]},max('bs'),max('dl')];w.days=[0,2,4];m['week-001']=w;window.db.emit()});
  await p.waitForTimeout(150);await go('session-0');await p.click('[data-a=warm]');await p.click('#b1 [data-a=cond]');await p.click('section [data-a=finish]');await go('today');A.match(await p.textContent('#board'),/1\/1/);
  await go('check-in');A.match(await p.textContent('main'),/enough work in 1 of 1 sessions/);await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle();
  const m=await main();A.equal(m['week-002'].held,undefined);A.doesNotMatch(m['week-002'].why.join(' '),/repeats/);A.equal(m['week-002'].wk,1);A.deepEqual(m['week-001'].sessions.map(s=>!!s.rest),[false,true,true]);A.deepEqual(errors,[]);await c.close();
});
T('in kilos, a session done as shown is not taken for missed reps',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,unit:'kg',v:{...V,bn:85,bs:85,fs:85,dl:85},v0:{...V,bn:85,bs:85,fs:85,dl:85}}}});
  for(const k of [0,1,2,3]){ // the unit may change between ticking, taking back and ticking again
    await go('session-'+k);await p.locator('.tick').first().click();await p.click('.unit:visible');await p.locator('.tick[aria-pressed=true]').first().click();await p.click('.unit:visible');await tickAll(p);await p.click('section [data-a=finish]');
  }
  await settle();const m=await main(),shown=new Set(Object.values(m['week-001'].sessions).flatMap(s=>s.blocks.flatMap(b=>(b.items||[]).filter(i=>i.main).map(i=>i.load))));A.deepEqual([...shown],[55]);
  A.deepEqual(await p.evaluate(()=>{const m=window.mainDocs(),w=m['week-001'];return Object.values(ENG.readLogs(w,w.sessions.map((_,k)=>m['log-001-'+k])).lifts).filter(x=>x)}),[]);
  await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle();const w=(await main())['week-002'];
  A.deepEqual(Object.values(w.lift||{}).filter(x=>x!==1),[]);A.doesNotMatch(w.why.join(' '),/missed reps|beat the target/);
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);A.deepEqual(errors,[]);await c.close();
});
T('three answers give the first session; nothing has to be tested',async()=>{
  const {c,p,errors,go,settle}=await open('account',{start:false});await p.waitForSelector('#fp');A.equal(await p.locator('#fp input:visible:not([name=d])').count(),2);
  await p.click('#fp .go');A.match(await p.textContent('#pe'),/bodyweight/);await p.fill('#p-bw','80');const day=n=>p.evaluate(n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},n);
  await p.fill('#p-ev',await day(60));await p.click('#fp .go');await p.waitForSelector('.hero .go');A.match(await p.textContent('main'),/Competition in 60 days/);await settle();
  const m=await p.evaluate(()=>JSON.parse(JSON.stringify(window.mainDocs()))),w=m['week-001'];A.equal(w.sessions.length,3);A.ok(!w.sessions.some(s=>s.blocks.some(b=>b.kind==='test')));A.ok(!w.sessions.flatMap(s=>s.blocks.flatMap(b=>b.items||[])).some(i=>/clean|snatch|ohs/.test(i.id)));A.equal(m.profile.coach,false);
  A.doesNotMatch(m['cycle-1'].why.join(' '),/\d+%/);A.deepEqual(errors,[]);await c.close();
});
T('pain stops the session, keeps the sets and protects the rest of the week',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-1');await p.locator('.tick').nth(0).click();await p.locator('.tick').nth(1).click();const before=(await main())['week-001'];
  await p.click('[data-a=pain]');await p.click('#fh .go');A.match(await p.textContent('#he'),/Pick a place/);await p.click('#fh >> text=Legs');await p.click('#fh .go');await p.waitForSelector('text=Protecting your legs');await settle(1500);
  let m=await main(),l=m['log-001-1'];A.equal(l.done,true);A.deepEqual(Object.values(l.hurt),[{legs:1}]);A.equal(Object.values(l.sets).flat().filter(q=>q.d).length,2);A.deepEqual(m['week-001'].pain,['legs']);
  A.deepEqual(await p.evaluate(()=>{const m=window.mainDocs();return ENG.validate({sessions:m['week-001'].sessions.filter((_,k)=>k!==1)},ENG.view(m.profile),['legs'])}),[]);
  A.deepEqual((await p.evaluate(()=>window.toasts)).filter(t=>/another device/.test(t)),[]);await go('check-in');A.equal(await p.isChecked('#hurt-yes'),true);A.equal(await p.isChecked('#pain-legs'),true);A.equal(await p.isVisible('#painf'),true);
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);await p.click('#dlg [data-a=close]');
  await go('today');await p.click('[data-a=painUndo]');await settle(1500);m=await main();A.equal(m['week-001'].pain,undefined);A.deepEqual(m['week-001'].sessions,before.sessions);A.equal(m['log-001-1'].done,false);A.equal(m['log-001-1'].hurt,undefined);A.deepEqual(errors,[]);await c.close();
});
T('a competition date leads the plan, and taking it away gives it back',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const whole=(await main())['week-001'],day=n=>p.evaluate(n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},n);
  await p.click('[data-a=event]');await p.fill('#evd',await day(8));await p.click('#fv .go');A.match(await p.textContent('main'),/Competition in 8 days.*Half the sets/s);await settle(900);A.equal(Object.keys((await main()).profile.events).length,1);
  await go('session-0');await p.waitForSelector('#live',{state:'attached'});await settle(900);let s=(await main())['week-001'].sessions[0];A.equal(s.near,'half');A.ok(!s.blocks.some(b=>b.kind==='cond'));A.deepEqual(s.full,whole.sessions[0]);
  await p.locator('.tick').first().click();await settle(900);
  await go('today');await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await p.click('[data-a=event]');await p.fill('#evd',await day(1));await p.click('#fv .go');A.match(await p.textContent('main'),/No lifting today/);
  await go('session-0');A.match(await p.textContent('main'),/Stop here: competition tomorrow/);await p.click('[data-a=closeNow]');await settle(900);A.ok(Object.values((await main())['log-001-0'].sets).flat().some(q=>q.d));await go('session-1');await settle(900);A.equal((await main())['week-001'].sessions[1].rest,true);
  await go('today');await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await go('session-1');await settle(1200);const m=await main();A.deepEqual(m['week-001'].sessions[1],whole.sessions[1]);A.equal(m.profile.events,undefined);
  A.deepEqual((await p.evaluate(()=>window.toasts)).filter(t=>/another device/.test(t)),[]);await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);A.deepEqual(errors,[]);await c.close();
});
const DAY=(p,n)=>p.evaluate(n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},n);
const hurts=async(p,go,k,...at)=>{await go('session-'+k);await p.click('[data-a=pain]');for(const a of at)await p.click(`#fh >> text="${a}"`);await p.click('#fh .go');await p.waitForTimeout(150)};
const event=async(p,n)=>{await p.click('[data-a=event]');await p.fill('#evd',await DAY(p,n));await p.click('#fv .go');await p.waitForTimeout(100)};
const broken=(p,pain)=>p.evaluate(pain=>{const m=window.mainDocs(),w=m['week-001'];return w.sessions.flatMap((s,k)=>m['log-001-'+k]?.done?[]:ENG.validate({sessions:[s]},ENG.view(m.profile),pain))},pain);
T('two pain reports: taking back the last keeps the first; the check-in hears both, also past an old answer',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await p.click('#fc >> text="Challenging"');await p.click('label:has(#hurt-no)');await p.waitForTimeout(100);
  await hurts(p,go,0,'Legs');await hurts(p,go,1,'Chest and shoulders');await settle(1500);A.deepEqual(await broken(p,['legs','push']),[]);
  await go('check-in');for(const i of ['hurt-yes','pain-legs','pain-push','feel-ok'])A.equal(await p.isChecked('#'+i),true,i);
  await go('today');await p.click('[data-a=painUndo]');await settle(1500);const m=await main();A.deepEqual(m['week-001'].pain,['legs']);A.deepEqual(await broken(p,['legs']),[]);A.match(await p.textContent('main'),/Protecting your legs/);A.deepEqual(errors,[]);await c.close();
});
T('pain reported on two devices protects both areas',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await hurts(p,go,0,'Legs');await settle(1200);
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.pain=['push'];w.sessions=w.sessions.map(s=>s.full||s);m['week-001']=w;m['log-001-1']={kind:'log',n:1,k:1,born:w.born,date:w.start,t1:Date.now(),done:true,stopped:w.start,hurt:{[Date.now()]:{push:1}},sets:{}};window.db.emit()});await p.waitForTimeout(900);
  await go('today');A.match(await p.textContent('main'),/Protecting your legs, chest and shoulders/);for(const k of [2,3]){await go('session-'+k);await settle(900)}A.deepEqual(await broken(p,['legs','push']),[]);A.deepEqual(errors,[]);await c.close();
});
T('a warm-up alone does not hold a competition off',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.click('[data-a=warm]');await go('today');await event(p,1);await go('session-0');A.equal(await p.locator('.tick,#now .go:visible').count(),0);A.match(await p.textContent('main'),/No lifting on the day/);A.deepEqual(errors,[]);await c.close();
});
T('a session moved to another day follows the competition on that day at once',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}}),start=(await main())['week-001'].start,day=await p.evaluate(s=>Math.round((new Date(s+'T12:00')-new Date(new Date().setHours(12,0,0,0)))/864e5),start);
  await event(p,Math.max(0,day+7));await go('plan');for(const to of [6,0,3]){
    await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));await p.selectOption('#day2',String(to));await settle(900);
    const m=await main(),w=m['week-001'],want=await p.evaluate(()=>{const m=window.mainDocs(),w=m['week-001'],d=new Date(w.start+'T12:00');d.setDate(d.getDate()+w.days[2]);const t=new Date();t.setHours(12,0,0,0);const q=d<t?t:d,day=`${q.getFullYear()}-${String(q.getMonth()+1).padStart(2,'0')}-${String(q.getDate()).padStart(2,'0')}`;return ENG.nearEvent(day,Object.keys(m.profile.events))?.phase||null});
    A.equal(w.days[2],to);A.equal(w.sessions[2].near??null,want);A.equal(await p.locator('.prow:has(#day2) [data-go=session-2]').count(),w.sessions[2].rest?0:1)}
  A.deepEqual(errors,[]);await c.close();
});
T('a competition taken away elsewhere leaves no false day of rest behind',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const whole=(await main())['week-001'].sessions;
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));for(const k of [1,2,3])w.sessions[k]=JSON.parse(JSON.stringify(ENG.sessionFor(w.sessions[k],ENG.view(m.profile),[],{},{phase:'off',d:0,date:w.start}).s));m['week-001']=w;window.db.emit()});await p.waitForTimeout(150);
  await go('session-0');await tickAll(p);await p.click('section [data-a=finish]');await go('check-in');A.match(await p.textContent('main'),/1 of 4 sessions/);await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);const m=await main();
  A.deepEqual(m['week-001'].sessions.slice(1),whole.slice(1));A.equal(m['week-002'].held,true);A.deepEqual(errors,[]);await c.close();
});
T('results of conditioning and tests stay what they were when pain rewrites the session',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const bi=(await main())['week-001'].sessions[3].blocks.findIndex(b=>b.kind==='cond'),name=(await main())['week-001'].sessions[3].blocks[bi].label;
  await go('session-3');await p.locator(`#b${bi} input`).first().fill('125 kcal');await settle(1000);await hurts(p,go,0,'Grip and forearms');await settle(1200);await go('log');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));
  const t=await p.textContent('main');A.ok(t.includes(name+': 125 kcal'),t.slice(0,900));A.doesNotMatch(t,/Easy run: 125/);
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);A.deepEqual(errors,[]);await c.close();
});
T('twenty dates at most, so that every backup can be restored',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});for(let i=0;i<20;i++)await event(p,30+i);await p.click('[data-a=event]');await p.fill('#evd',await DAY(p,90));await p.click('#fv .go');A.match(await p.textContent('#eve'),/Twenty/);await p.click('#dlg >> text=Close');
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);A.deepEqual(errors,[]);await c.close();
});
T('a competition in a max-out week: tests wait, are owed for every version, and come back',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.test=true;w.sessions=ENG.testWeek(ENG.view(m.profile));w.days=[0,2,4,6];m['week-001']=w;window.db.emit()});await p.waitForTimeout(150);
  const all=(await main())['week-001'].sessions;await go('today');await event(p,7);await settle(1200);let w=(await main())['week-001'];A.ok(w.sessions.every(s=>s.rest||!s.blocks.some(b=>b.std)));A.deepEqual([...w.left].sort(),[0,1,2,3]);
  await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await settle(1200);w=(await main())['week-001'];A.deepEqual(w.sessions,all);A.equal(w.left,undefined);
  await go('session-0');const id=await p.getAttribute('[data-a=test] >> nth=0','data-id');await p.fill('#t-'+id,'70');await p.click('[data-a=test] >> nth=0');await p.click('section [data-a=finish]');await go('session-0');A.equal(await p.locator('[data-a=pain]').count(),1,'open tests keep the Pain button');
  await go('today');await event(p,1);await go('session-0');A.match(await p.textContent('main'),/Maximal tests wait/);A.equal(await p.locator('[data-a=test]').count(),0);A.deepEqual(errors,[]);await c.close();
});
T('pain in the same place again is asked about again; two devices in one session add up',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await hurts(p,go,0,'Legs');await settle(1200);await go('check-in');await p.click('label:has(#hurt-no)');await p.waitForTimeout(100);await go('today');await go('check-in');A.equal(await p.isChecked('#hurt-no'),true,'an answer stays');
  await hurts(p,go,1,'Legs');await go('check-in');A.equal(await p.isChecked('#hurt-yes'),true);A.equal(await p.isChecked('#pain-legs'),true);await settle(1200);
  await p.evaluate(()=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-1']));l.hurt[Date.now()+5]={legs:1,push:1};m['log-001-1']=l;window.db.emit()});await p.waitForTimeout(700);await go('today');A.match(await p.textContent('main'),/legs, chest and shoulders/);for(const k of [2,3]){await go('session-'+k);await settle(800)}A.deepEqual(await broken(p,['legs','push']),[]);await go('today');await p.click('[data-a=painUndo]');await settle(1200);const m=await main();A.deepEqual(m['week-001'].pain,['legs']);A.deepEqual(Object.values(m['log-001-1'].hurt),[{legs:1}],'the earlier report of the same place stays');A.ok(m['log-001-1'].stopped);A.deepEqual(errors,[]);await c.close();
});
T('missed sessions stay missed, rest in front of a competition does not count as missed',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();d.setHours(12,0,0,0);const iso=n=>{const x=new Date(d);x.setDate(x.getDate()+n);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};w.start=iso(-6);w.days=[0,1,3,5];m['week-001']=w;m.profile={...m.profile,events:{[iso(-1)]:1}};window.db.emit()});await p.waitForTimeout(200);
  await go('check-in');A.match(await p.textContent('main'),/0 of 2 sessions/);await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);const m=await main();A.deepEqual(m['week-001'].sessions.map(s=>!!s.rest),[false,false,true,true]);A.deepEqual(errors,[]);await c.close();
});
T('a max-out session with one result: nothing more is offered before a competition, and it opens again',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.test=true;w.sessions=ENG.testWeek(ENG.view(m.profile));w.days=[0,2,4,6];m['week-001']=w;window.db.emit()});await p.waitForTimeout(150);const all=(await main())['week-001'].sessions;
  await hurts(p,go,3,'Grip and forearms');await go('session-1');await p.click('section [data-a=finish]');await go('session-0');const id=await p.getAttribute('[data-a=test] >> nth=0','data-id');await p.fill('#t-'+id,'70');await p.click('[data-a=test] >> nth=0');await go('today');await event(p,7);await settle(1200);
  let w=(await main())['week-001'];A.ok(!w.sessions[0].blocks.some(b=>b.std&&b.std!==id));A.deepEqual(w.left,[0,1,2,3]);A.equal(await p.locator('.hero [data-go=session-0]').count(),0);
  await p.click('[data-a=painUndo]');await settle(1200);w=(await main())['week-001'];A.deepEqual(w.left,[0,1,2,3]);A.equal(w.pain,undefined);
  await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await settle(1200);w=(await main())['week-001'];A.deepEqual(w.sessions,all);A.equal(w.left,undefined);await go('session-1');A.match(await p.textContent('main'),/Rest first/,'a session closed without a result is open again, after its rest day');A.doesNotMatch(await p.textContent('main'),/This session is finished/);A.deepEqual(errors,[]);await c.close();
});
T('tests that were all done are not owed because the warm-up changed',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:{...PROFILE,est:{pc:1,sn:1}}}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.test=true;w.sessions=ENG.testWeek(ENG.view(m.profile));w.days=[0,2,4,6];m['week-001']=w;window.db.emit()});await p.waitForTimeout(150);
  await hurts(p,go,0,'Legs');await settle(1200);const s=(await main())['week-001'].sessions[2],ids=s.blocks.filter(b=>b.std).map(b=>b.std);A.deepEqual(ids,['bn','gi']);await p.evaluate(ids=>{const m=window.mainDocs(),w=m['week-001'];m['log-001-2']={kind:'log',n:1,k:2,born:w.born,date:w.start,done:true,sets:{},tests:Object.fromEntries(ids.map(i=>[i,10]))};window.db.emit()},ids);await p.waitForTimeout(200);
  const left=await p.evaluate(()=>{const m=window.mainDocs(),w=m['week-001'];return ENG.testsLeft(w,w.sessions.map((_,k)=>m['log-001-'+k]))});A.ok(!left.includes(2),left);A.deepEqual(errors,[]);await c.close();
});
T('a conditioning result keeps the name of its work on every device',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const bi=(await main())['week-001'].sessions[3].blocks.findIndex(b=>b.kind==='cond');
  await p.evaluate(bi=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),n=w.sessions[3].blocks[bi].label;w.pain=['grip'];w.hurt={was:[]};w.sessions[3]=JSON.parse(JSON.stringify(ENG.sessionFor(w.sessions[3],ENG.view(m.profile),['grip'],{},null,[]).s));m['week-001']=w;m['log-001-3']={kind:'log',n:1,k:3,born:w.born,date:w.start,sets:{},cond:{[bi]:{t:'125 kcal',tn:[n,'125 kcal'],d:1,dn:'Easy run'}}};window.db.emit()},bi);await p.waitForTimeout(200);
  await go('log');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));A.match(await p.textContent('main'),/Match-length bike rounds: 125 kcal/);
  await go('session-3');A.equal(await p.inputValue(`#c-${bi}`),'');await p.fill(`#c-${bi}`,'1 km');await settle(1200);await go('log');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));const t=await p.textContent('main');A.match(t,/Easy run: 1 km/);A.match(t,/Match-length bike rounds: 125 kcal/);A.deepEqual(errors,[]);await c.close();
});
T('a new week, an undone check-in and a swap follow the competition too',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const near=w=>p.evaluate(w=>{const m=window.mainDocs(),ev=Object.keys(m.profile.events),iso=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`,t=new Date();t.setHours(12,0,0,0);return m[w].sessions.map((s,k)=>{const d=new Date(m[w].start+'T12:00');d.setDate(d.getDate()+m[w].days[k]);return [s.near||null,ENG.nearEvent(iso(d<t?t:d),ev)?.phase||null]})},w);
  await event(p,8);await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1500);for(const [a,b] of await near('week-002'))A.equal(a,b);
  await go('today');await event(p,1);await go('plan');await p.click('text=Undo the last check-in');await settle(1500);for(const [a,b] of await near('week-001'))A.equal(a,b);
  await go('today');for(let i=0;i<2;i++){await p.click('[data-a=event]');await p.click('[data-a=eventDrop] >> nth=0')}await event(p,8);await go('session-0');
  const sw=p.locator('[data-a=swap]').nth(2),b=await sw.getAttribute('data-b'),i=await sw.getAttribute('data-i');await sw.click();const id=await p.getAttribute('#dlg [data-a=swapTo] >> nth=0','data-id');await p.click('#dlg [data-a=swapTo] >> nth=0');await settle(1200);await go('today');await go('session-0');await settle(1200);
  const s=(await main())['week-001'].sessions[0];A.equal(s.blocks[b].items[i].id,id);A.equal(s.sw.length,1);A.deepEqual(errors,[]);await c.close();
});
T('a late pain report does not excuse sessions missed before it; a stopped one stays closed',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();d.setDate(d.getDate()-5);w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];m['week-001']=w;window.db.emit()});await p.waitForTimeout(200);
  await hurts(p,go,3,'Back');await go('session-3');A.match(await p.textContent('main'),/You stopped this session/);A.equal(await p.locator('.tick,#now .go:visible,[data-a=reopen]').count(),0);await go('check-in');A.match(await p.textContent('main'),/0 of 3 sessions/);
  await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);A.deepEqual((await main())['week-001'].sessions.slice(0,3).map(s=>!!s.rest),[false,false,false]);A.deepEqual(errors,[]);await c.close();
});
T('Today offers nothing that may not be done today, and a changed cycle stays fitted',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-3');await p.click('[data-a=warm]');await go('today');await event(p,1);A.doesNotMatch(await p.textContent('.hero'),/Continue session|Start session/);A.equal(await p.locator('.hero [data-go]').count(),0);
  await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await event(p,6);const was=(await main())['week-001'];await c.close();A.ok(was);A.deepEqual(errors,[]);
  const x=await open('account',{seed:{profile:PROFILE}});await event(x.p,6);await x.go('plan');await x.p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));await x.p.selectOption('#el','5');await x.p.click('#fe .go');await x.settle(1200);const w=(await x.main())['week-001'];A.ok(w.sessions.every(s=>s.near||s.rest||s.full),JSON.stringify(w.sessions.map(s=>s.near)));A.deepEqual(x.errors,[]);await x.c.close();
});
T('an abandoned session counts as missed after a late report, and undo gives its work back',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();d.setDate(d.getDate()-5);w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];m['week-001']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-0');await p.locator('.tick').first().click();await settle(900);const was=await main();await hurts(p,go,3,'Other or not sure');await settle(1200);A.equal((await main())['week-001'].sessions[0].rest,true);await go('check-in');A.match(await p.textContent('main'),/0 of 3 sessions/);
  await go('today');await p.click('[data-a=painUndo]');await settle(1500);let m=await main();A.deepEqual(m['week-001'].sessions,was['week-001'].sessions);A.deepEqual(m['log-001-0'].sets,was['log-001-0'].sets);A.deepEqual(m['log-001-0'].rx,was['log-001-0'].rx);
  await hurts(p,go,3,'Other or not sure');await go('check-in');await checkIn(p);await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);m=await main();A.deepEqual(m['week-001'].sessions.slice(0,3).map(s=>!!s.rest),[false,false,false]);A.deepEqual(errors,[]);await c.close();
});
T('nothing is written because a page is drawn; a session ahead of its day asks first',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];m['week-001']=w;window.db.emit()});await p.waitForTimeout(150);
  await go('today');await event(p,12);await settle(1200);const was=(await main())['week-001'].sessions;A.equal(was[3].near,'half');const n=()=>p.evaluate(()=>window.db.log.filter(q=>q[2]==='week-001').length),writes=await n();
  await go('session-3');A.match(await p.textContent('main'),/different session today/);A.equal(await p.textContent('#count'),'','no count of the other session');A.equal(await p.locator('.tick').count(),0);for(const h of ['plan','today','log','session-3','today'])await go(h);
  const day=await DAY(p,1);await p.evaluate(d=>{const m=window.mainDocs();m.profile={...m.profile,events:{...m.profile.events,[d]:1}};window.db.emit()},day);await p.waitForTimeout(300);for(const h of ['plan','today'])await go(h);A.match(await p.textContent('main'),/No lifting today/);await settle(1200);A.equal(await n(),writes);
  await p.click('[data-a=event]');await p.click('[data-a=eventDrop] >> nth=0');await go('session-3');await p.click('[data-a=doToday]');await p.waitForSelector('.tick');await settle(1200);const w=(await main())['week-001'];A.equal(w.days[3],0);A.notEqual(w.sessions[3].near,'half');A.deepEqual(errors,[]);await c.close();
});
T('undo after a report gives a started session back, also under a competition',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.locator(`#b${i} .tick`).first().click();await settle(900);const was=await main();
  await go('today');await event(p,7);await hurts(p,go,1,'Legs');await settle(1200);await go('today');await p.click('[data-a=painUndo]');await settle(1500);const m=await main();A.deepEqual(m['week-001'].sessions[0],was['week-001'].sessions[0]);A.deepEqual(m['log-001-0'].sets,was['log-001-0'].sets);A.deepEqual(errors,[]);await c.close();
});
T('the second of two equal exercises is swapped, and stays the second',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await hurts(p,go,1,'Chest and shoulders');await settle(1200);const s=(await main())['week-001'].sessions[0],all=s.blocks.flatMap((b,bi)=>(b.items||[]).map((x,i)=>({id:x.id,bi,i}))),two=all.filter((q,j)=>all.findIndex(x=>x.id===q.id)<j)[0];A.ok(two,'the week has an exercise twice');
  await go('session-0');await p.click(`[data-a=swap][data-b="${two.bi}"][data-i="${two.i}"]`);const id=await p.getAttribute('#dlg [data-a=swapTo] >> nth=0','data-id');await p.click('#dlg [data-a=swapTo] >> nth=0');await settle(1200);await go('today');await go('session-0');await settle(900);
  A.equal(await p.locator('text=brought up to date').count(),0);const n=(await main())['week-001'].sessions[0];A.equal(n.blocks[two.bi].items[two.i].id,id);const first=all.find(x=>x.id===two.id);A.equal(n.blocks[first.bi].items[first.i].id,two.id);
  await p.click(`[data-a=swap][data-b="${first.bi}"][data-i="${first.i}"]`);await p.click(`#dlg [data-a=swapTo][data-id="${id}"]`);await p.click(`#b${two.bi} [data-a=unswap]`);await settle(1200);await go('today');await go('session-0');const z=(await main())['week-001'].sessions[0];A.equal(z.blocks[two.bi].items[two.i].id,two.id);A.equal(z.blocks[first.bi].items[first.i].id,id);A.deepEqual(errors,[]);await c.close();
});
T('an earlier version may change a result; its name follows the text',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const bi=(await main())['week-001'].sessions[3].blocks.findIndex(b=>b.kind==='cond');await go('session-3');await p.fill(`#c-${bi}`,'125 kcal');await settle(1100);await hurts(p,go,0,'Grip and forearms');await settle(1200);
  await p.evaluate(bi=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-3']));l.cond[bi].t='1 km';m['log-001-3']=l;window.db.emit()},bi);await p.waitForTimeout(900);await go('log');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));A.match(await p.textContent('main'),/Easy run: 1 km/);await go('today');await p.click('[data-a=painUndo]');await settle(1200);await go('log');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}));A.match(await p.textContent('main'),/125 kcal/);A.match(await p.textContent('main'),/1 km/);A.deepEqual(errors,[]);await c.close();
});
T('swaps after a pain report stay, and can be undone',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await hurts(p,go,0,'Grip and forearms');await settle(1200);await go('session-1');const before=(await main())['week-001'].sessions[1];
  const n=await p.locator('[data-a=swap]').count();let at=-1;for(let i=0;i<n;i++){await p.locator('[data-a=swap]').nth(i).click();if(await p.locator('#dlg [data-a=swapTo]').count()){at=i;break}await p.click('#dlg [data-a=close]')}A.ok(at>=0);
  const sw=p.locator('[data-a=swap]').nth(at),b=await sw.getAttribute('data-b'),i=await sw.getAttribute('data-i'),id=await p.getAttribute('#dlg [data-a=swapTo] >> nth=0','data-id');await p.click('#dlg [data-a=swapTo] >> nth=0');await settle(1200);await go('today');await go('session-1');await settle(900);
  A.equal(await p.locator('text=brought up to date').count(),0);A.equal((await main())['week-001'].sessions[1].blocks[b].items[i].id,id);await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,await p.inputValue('#bt')),null);await p.click('#dlg [data-a=close]');
  await go('session-1');await p.click('[data-a=unswap]');await settle(1200);A.deepEqual((await main())['week-001'].sessions[1],before);await go('today');await go('session-1');A.equal(await p.locator('text=brought up to date').count(),0);A.deepEqual(errors,[]);await c.close();
});
T('a baseline test in a started first week waits for the competition',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),n=ENG.makeWeek({p:ENG.view(m.profile),cycle:m['cycle-1'],n:1,b:0,wk:0,ph:0,count:4,base:['bj','gi','cp']});m['week-001']={...w,sessions:n.sessions};window.db.emit()});await p.waitForTimeout(150);
  await go('session-3');A.equal(await p.locator('[data-a=test]').count(),1);await p.locator('.tick').first().click();await go('today');await event(p,7);await go('session-3');A.equal(await p.locator('[data-a=test]').count(),0);A.match(await p.textContent('main'),/Waits until after your competition/);A.ok(await p.locator('.tick').count()>0);A.deepEqual(errors,[]);await c.close();
});
T('a new block does not start in front of a competition',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),c=m['cycle-1'],n=ENG.makeWeek({p:ENG.view(m.profile),cycle:c,n:1,b:0,wk:c.blocks[0].len-1,ph:3,count:4});m['week-001']={...w,...n};window.db.emit()});await p.waitForTimeout(150);
  for(const k of [0,1,2,3]){await go('session-'+k);await tickAll(p);await p.click('section [data-a=finish]')}
  await go('today');await event(p,14); // after the training: ahead of their day such sessions stay closed
  await go('check-in');await checkIn(p,{feel:'Easy'});await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);const m=await main(),load=w=>{const o={};for(const s of w.sessions)for(const b of (s.full||s).blocks)for(const i of b.items||[])if(i.load)o[i.id]=Math.max(o[i.id]||0,i.load);return o},a=load(m['week-001']),b=load(m['week-002']);
  A.equal(m['week-002'].b,0);for(const k in b)A.ok(!a[k]||b[k]<=a[k],`${k} ${a[k]} ${b[k]}`);A.deepEqual(errors,[]);await c.close();
});
T('no max-outs and no heavier week in front of a competition',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  for(const k of [0,1,2,3]){await go('session-'+k);await tickAll(p);await p.click('section [data-a=finish]')}
  await go('today');await event(p,16);
  const top=w=>Math.max(...w.sessions.flatMap(s=>(s.full||s).blocks.flatMap(b=>(b.items||[]).filter(i=>i.main&&i.id==='bs').map(i=>i.load))));
  await go('check-in');await checkIn(p,{feel:'Easy'});await p.waitForSelector('h1:has-text("Week 2")');await settle(1200);const m=await main();A.ok(top(m['week-002'])<=top(m['week-001']));A.match(m['week-002'].why.join(' '),/loads hold/);A.deepEqual(errors,[]);await c.close();
});
// Slow sending, and the news of our own write reaches the page just while a field is open.
for(const [write,echo] of [[0,0],[250,250],[100,1500]])T(`our own changes never count as another device: writes ${write} ms, echo ${echo} ms`,async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.evaluate(([w,e])=>{window.db.slowWrite=w;window.db.slowEcho=e},[write,echo]);
  const id=await p.locator('.blk:has(.set .tgt:has-text(" lb "))').first().evaluate(e=>e.closest('[id^=b]').id),blk=p.locator('#'+id);
  await blk.locator('.tgt').first().click();await blk.locator('.ed input[data-p=w]').first().fill('175');
  await blk.locator('[data-a=swap]').first().click();await p.click('#dlg [data-a=swapTo] >> nth=0');
  await blk.locator('.tgt').first().click();await arrives(p,()=>(window.mainDocs()['log-001-0']?.replaced||[]).length===1);await p.waitForTimeout(echo+500); // the field stays open all the while
  await blk.locator('.ed input[data-p=r]').first().fill('4');await p.waitForTimeout(900+write*4);
  await blk.locator('[data-a=unswap]').click();
  await arrives(p,()=>(window.mainDocs()['log-001-0'].replaced||[]).some(q=>q.sets.some(z=>z?.r===4&&!z.d)));
  A.deepEqual((await p.evaluate(()=>window.toasts)).filter(t=>/another device/.test(t)),[]);A.deepEqual(errors,[]);await c.close();
});
T('a page that is really behind another device still writes nothing',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  await p.locator('.set .tgt').first().click();await p.locator('.ed input[data-p=r]').first().fill('4');await settle(1200);
  await p.evaluate(()=>{const m=window.mainDocs(),l=m['log-001-0'];m['log-001-0']={...l,journal:{text:'from the other phone'}};window.db.emit()});await p.waitForTimeout(150);
  const before=JSON.stringify((await main())['log-001-0'].warm||null);await p.evaluate(()=>document.querySelector('[data-a=warm]').click());await settle();
  A.match((await p.evaluate(()=>window.toasts)).join(),/Nothing was written/);const l=(await main())['log-001-0'];A.equal(JSON.stringify(l.warm||null),before);A.equal(l.journal.text,'from the other phone');A.deepEqual(errors,[]);await c.close();
});

T('figures share one clock, however often they start and stop',async()=>{
  const {c,p}=await open('account',{seed:{profile:PROFILE}});
  const n=await p.evaluate(async()=>{const g=document.querySelector('.hero svg[data-mv]');let asked=0;const raf=requestAnimationFrame;window.requestAnimationFrame=f=>{asked++;return raf(f)};for(let i=0;i<20;i++){MOVES.stop(g);MOVES.play(g)}asked=0;await new Promise(r=>setTimeout(r,500));window.requestAnimationFrame=raf;return asked});
  A.ok(n<=70,n+' pictures asked for in half a second');await c.close();
});

T('updating a session keeps numbers without a tick; skipping everything is not called logged; a wrong number stops Finish',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  while(!/skipped|logged/.test(await p.textContent('#now small')))await p.click('#now .skip');A.match(await p.textContent('#now small'),/The rest is skipped/);
  await go('today');await go('session-0');const blk=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first();await blk.locator('.tgt:has-text(" lb ")').first().click();const w=blk.locator('.ed input[data-p=w]').first();
  await w.fill('5500');await p.click('[data-a=finish] >> nth=0');await settle(400);A.ok(!(await main())['log-001-0']?.done);await w.fill('123');await settle(900);
  await p.evaluate(()=>{const m=window.mainDocs(),q=JSON.parse(JSON.stringify(m.profile));for(const k of ['bs','fs','dl','pc','sn','bn'])q.v[k]=Math.round(q.v[k]*.6);m.profile=q;window.db.emit()});await settle(600);await go('today');await go('session-0');
  await p.click('[data-a=makeSafe]');await settle(300);await arrives(p,()=>{const l=window.mainDocs()['log-001-0'];return [...Object.values(l.sets),...(l.replaced||[]).map(q=>q.sets)].flat().some(q=>q?.w===123)});A.deepEqual(errors,[]);await c.close();
});

T('recovered copies of the local log come along when it is kept after signing in',async()=>{
  const {c,p,errors,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const docs={profile:{...JSON.parse(JSON.stringify(window.mainDocs().profile)),kind:'profile'}};localStorage['judo:local']=JSON.stringify({docs});localStorage['judo2:local:rec']=JSON.stringify([{key:'k1',at:5,of:'log-001-0',why:'before a restore',data:{kind:'log',n:1,k:0,sets:{},journal:{text:'newer words'}}}])});
  await p.reload();await p.waitForSelector('[data-a=keepLocal]');await p.click('[data-a=keepLocal]');await settle(600);
  const got=await p.evaluate(()=>({mine:localStorage['judo2:tester:rec']||'',old:localStorage['judo2:local:rec']??null}));A.match(got.mine,/newer words/);A.match(got.mine,/before you signed in/);A.equal(got.old,null);A.deepEqual(errors,[]);await c.close();
});

T('the large figure names the parts of a repetition and follows them',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.locator('.ex .fig[data-id=bs]').first().click();await p.waitForSelector('#dlg .beat');
  A.deepEqual((await p.locator('#dlg .beat>*').allTextContents()).map(t=>t.trim()),['Down','Hold','Up','']);const on=()=>p.evaluate(()=>[...document.querySelectorAll('#dlg .beat>*')].findIndex(e=>e.classList.contains('on')));
  const seen=new Set;for(let i=0;i<24;i++){seen.add(await on());await p.waitForTimeout(200)}A.ok([0,1,2].every(i=>seen.has(i)),[...seen].join());A.ok((await p.locator('.ex .fig svg').first().boundingBox()).height>110);A.deepEqual(errors,[]);await c.close();
});

T('a tap on a phase stops the figure there with one cue; play, pause and half speed',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.locator('.ex .fig[data-id=bs]').first().click();await p.waitForSelector('#dlg .beat');
  const pose=()=>p.evaluate(()=>document.querySelector('#dlg .big svg').innerHTML);
  await p.click('#dlg .beat >> text=Down');const down=await pose();A.match(await p.textContent('#cue'),/^Down\. Brace, knees follow the toes\.$/);await p.waitForTimeout(400);A.equal(await pose(),down);A.equal(await p.textContent('[data-a=figPlay]'),'Play');
  await p.click('#dlg .beat >> text=Up');A.notEqual(await pose(),down);A.equal(await p.locator('.beat [aria-pressed=true]').count(),1);
  await p.click('[data-a=figSlow]');await p.waitForTimeout(150);await p.click('[data-a=figPlay]');await p.waitForTimeout(300);const a=await pose();await p.waitForTimeout(200);A.notEqual(await pose(),a);A.equal(await p.locator('.beat [aria-pressed=true]').count(),0);
  await p.click('[data-a=figPlay]');const b=await pose();await p.waitForTimeout(300);A.equal(await pose(),b);A.deepEqual(errors,[]);
  const small=await p.evaluate(()=>[...document.querySelectorAll('#dlg button')].filter(e=>e.getBoundingClientRect().height<43.5||e.getBoundingClientRect().width<43.5).map(e=>e.outerHTML));A.deepEqual(small,[]);await c.close();
});

const openAll=p=>p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});
T('a backup brings recovered copies along; one that cannot be checked is for reading only',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE}});
  const out=await p.evaluate(async()=>{const docs=JSON.parse(JSON.stringify(window.mainDocs())),born=docs['week-001'].born,file={app:'judo-strength-log',format:1,complete:true,docs,recovered:[{key:'"><img src=x onerror=1>',at:7,of:'log-001-0',why:'<b>why</b>',data:{kind:'log',n:1,k:0,born,sets:{},journal:{text:'newer words'}}},{key:'k2',at:8,of:'log-001-1',why:'bad',data:{kind:'log',n:1,k:1,sets:{'1.0':[{w:'<img src=x>',r:5}]}}}]};const r=BACKUP.checkBackup(JSON.stringify(file));return {error:r.error??null,raw:r.copies?.map(q=>!!q.raw),text:JSON.stringify(file)}});
  A.equal(out.error,null);A.deepEqual(out.raw,[false,true]);
  await go('profile');await p.click('[data-a=pasteOpen]');await p.fill('#rt',out.text);await p.click('[data-a=checkRestore]');await p.click('[data-a=doRestore]');await settle(1500);await go('profile');await openAll(p);
  A.match(await p.textContent('main'),/newer words/);A.equal(await p.locator('main img').count(),0);A.equal(await p.locator('details',{hasText:'"r": 5'}).locator('[data-a=putBack]').count(),0);
  await p.click('[data-a=backup]');await p.waitForSelector('#bt');A.match(await p.inputValue('#bt'),/newer words/);A.deepEqual(errors,[]);await c.close();
});

T('a copy in a backup cannot pass as deleted, or as another kind, to skip the check',async()=>{
  const {c,p,errors}=await open('account',{seed:{profile:PROFILE}});
  const raw=await p.evaluate(()=>{const docs=JSON.parse(JSON.stringify(window.mainDocs())),x='<img src=x>',all=more=>({at:1,of:'*',why:'w',data:{...docs,...more}}),one=(of,data)=>({at:1,of,why:'w',data}),list=[all({}),all({'log-001-0':{kind:'gone'}}),all({'log-001-0':{kind:'gone',sets:{'1.0':[{r:x}]}}}),all({profile:{...docs.profile,kind:'gone'}}),all({profile:{...docs.profile,kind:'log',n:x}}),one('mob',{kind:'log',n:x,k:0,lv:{},days:{},sets:{}}),one('log-001-0',{kind:'gone',sets:{'1.0':[{r:x}]}})];
    const got=BACKUP.checkBackup(JSON.stringify({app:'judo-strength-log',format:1,complete:true,docs,recovered:list}));const bad=BACKUP.checkBackup(JSON.stringify({app:'judo-strength-log',format:1,complete:true,docs:{...docs,mob:{kind:'log',n:x,lv:{},days:{}}}}));return [got.error??null,got.copies?.map(q=>!!q.raw),!!bad.error]});
  A.equal(raw[0],null);A.deepEqual(raw[1],[false,false,true,true,true,true,true]);A.equal(raw[2],true);A.deepEqual(errors,[]);await c.close();
});

T('a backup holds answers of an open check-in, and a log that found no room anywhere',async()=>{
  const {c,p,go}=await open('account',{seed:{profile:PROFILE}});await go('check-in');await p.fill('#fc [name=note]','sore elbow note');await p.waitForTimeout(200);
  await go('profile');await p.click('[data-a=backup]');await p.waitForSelector('#bt');let t=await p.inputValue('#bt');A.match(t,/sore elbow note/);A.equal(await p.evaluate(t=>BACKUP.checkBackup(t).error??null,t),null);await c.close();
  // the device is full from the journal on, for every key
  const x=await open('account',{seed:{profile:PROFILE},start:false}),q=x.p;await x.c.addInitScript(()=>{window.lateBy=9000});await q.evaluate(()=>localStorage.clear());await q.reload();
  await q.click('text=Continue without an account',{timeout:6000});await q.waitForSelector('#fp');await q.fill('#p-bw','73');await q.click('#fp .go');await q.waitForSelector('.hero');
  await q.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(v.includes('no room at all'))throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)}});
  await x.go('session-0');await q.fill('#jt','no room at all');await q.waitForTimeout(600);await q.locator('#jt').blur();await q.waitForFunction(()=>window.toasts.some(t=>/Signed in/.test(t)),null,{timeout:14000});
  await x.go('today');await q.click('text=Write week 1');await q.click('[data-a=keepLocal]',{timeout:5000});await q.waitForTimeout(500);await x.go('profile');await q.click('[data-a=backup]');await q.waitForSelector('#bt');A.match(await q.inputValue('#bt'),/no room at all/);await x.c.close();
});

T('adding the local log to the account loses neither an answer that did not fit nor work over a deleted session',async()=>{
  const {c,p,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=JSON.parse(JSON.stringify(window.mainDocs()));localStorage.clear();localStorage['judo:local']=JSON.stringify({docs:{...m,'log-001-0':{kind:'gone',sets:{'1.0':[{d:1,w:200,r:5}]},journal:{text:'after the rollback'}}}});localStorage['judo2:draft:local:1']=JSON.stringify({note:'elbow'});localStorage.fakecloud=JSON.stringify({'data/users/tester':{}})});
  await c.addInitScript(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('judo2:draft:tester'))throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)}});
  await p.reload();await p.click('[data-a=adopt]',{timeout:9000});await settle(500);
  await arrives(p,()=>window.mainDocs()['log-001-0']?.kind==='log'&&/after the rollback/.test(window.mainDocs()['log-001-0'].journal?.text));
  A.match(await p.evaluate(()=>(localStorage['judo2:draft:local:1']||'')+(localStorage['judo2:tester:rec']||'')),/elbow/);await c.close();
});

T('an answer from Claude is not used when another tab changed the check-in meanwhile',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE},coach:true});await go('profile');if(!await p.isChecked('#p-coach')){await p.click('label:has(#p-coach)');await p.click('#fp .go')}
  await go('check-in');await checkIn(p);await p.waitForSelector('text=Writing your week');await p.evaluate(()=>{const k='judo2:draft:tester:1',d=JSON.parse(localStorage[k]);localStorage[k]=JSON.stringify({...d,note:'my knee since this morning'})});
  await p.evaluate(()=>window.reply({why:['fine']}));await settle(900);A.ok(!(await main())['week-002']);A.match(await p.evaluate(()=>localStorage['judo2:draft:tester:1']),/my knee since this morning/);A.deepEqual(errors,[]);await c.close();
});

T('a session that cannot be done is a day of rest on every page, and a damaged one breaks none',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}}),day=WD(),days=[day,...[0,1,2,3,4,5,6].filter(d=>d!==day)].slice(0,4);
  const put=f=>p.evaluate(([f,days])=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.days=days;w.sessions[0]=(0,eval)('('+f+')')(w.sessions[0]);m['week-001']=w;window.db.emit()},[f.toString(),days]);
  for(const f of [s=>({...s,blocks:[{label:'Snatch',kind:'test',rounds:1,items:[],std:'sn',min:10,how:'max'}]}),s=>({...s,blocks:[{label:'S',kind:'straight',rounds:3,rest:60,items:[{id:['powerclean'],reps:2,load:45}]}]})]){
    await put(f);await p.waitForTimeout(500);await go('plan');A.match(await p.locator('.prow:has(#day0) .sum').textContent(),/Rest/);
    await go('today');A.doesNotMatch(await p.textContent('.hero'),/Snatch|Today, session/);A.match(await p.textContent('#board .b'),/0\/3/);A.doesNotMatch(await p.textContent('main'),/could not be shown/);
    await go('session-0');A.doesNotMatch(await p.textContent('main'),/could not be shown|45 lb|Snatch/);
  }
  A.deepEqual(errors,[]);await c.close();
});

T('a wrong number in an untouched session writes nothing, and names in a backup are text',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  const b=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first();await b.locator('.tgt:has-text(" lb ")').first().click();await b.locator('.ed input[data-p=w]').first().fill('5500');await settle(900);A.equal((await main())['log-001-0'],undefined);A.equal(await p.evaluate(()=>JSON.parse(localStorage['judo:tester']).docs['log-001-0']??null),null);
  const bad=await p.evaluate(()=>{const file=f=>{const docs=JSON.parse(JSON.stringify(window.mainDocs()));f(docs);return BACKUP.checkBackup(JSON.stringify({app:'judo-strength-log',format:1,complete:true,docs})).error??null},w=d=>d['week-001'],it=d=>w(d).sessions.flatMap(s=>s.blocks).find(b=>b.items?.some(i=>i.load)).items.find(i=>i.load);return [file(()=>{}),file(d=>{it(d).id=['powerclean']}),file(d=>{w(d).block=[w(d).block]}),file(d=>{w(d).cycle=[1]})]});
  A.equal(bad[0],null);for(const e of bad.slice(1))A.ok(e,'accepted');A.deepEqual(errors,[]);await c.close();
});

T('a wrong number never takes back what another tab corrected',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  const b=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first();await b.locator('.tgt:has-text(" lb ")').first().click();const w=b.locator('.ed input[data-p=w]').first();await w.fill('225');await p.locator('#jt').focus();await w.focus();
  await w.evaluate(el=>{const k='judo:tester',env=JSON.parse(localStorage[k]);env.docs['log-001-0'].sets[el.dataset.s][+el.dataset.j].w=175;localStorage[k]=JSON.stringify(env);el.value='5500';el.dispatchEvent(new Event('input',{bubbles:true}))});await settle(400);
  A.ok(await p.evaluate(()=>Object.values(JSON.parse(localStorage['judo:tester']).docs['log-001-0'].sets).flat().some(q=>q?.w===175)));A.deepEqual(errors,[]);await c.close();
});

T('a backup with names that would be read differently later is refused',async()=>{
  const {c,p,errors}=await open('account',{seed:{profile:PROFILE}});
  const out=await p.evaluate(()=>{const docs=JSON.stringify(window.mainDocs()),file=(d,r='[]')=>BACKUP.checkBackup(`{"app":"judo-strength-log","format":1,"complete":true,"docs":${d},"recovered":${r}}`).error??null,add=x=>docs.replace('"profile":{','"profile":{'+x+',');return [file(docs),file(add('"v\\u001fbs":"<img>"')),file(add('"__proto__":{"x":1}')),file(docs,'[{"at":1,"of":"log-001-0","why":"w","data":{"kind":"log","n":1,"k":0,"sets":{},"tests\\u001fbj":"<img>"}}]')]});
  A.equal(out[0],null);for(const e of out.slice(1))A.match(String(e),/names that do not belong/);A.deepEqual(errors,[]);await c.close();
});

T('signing in takes check-in answers along and leaves none behind for the next person',async()=>{
  const {c,p,errors,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs();localStorage['judo:local']=JSON.stringify({docs:JSON.parse(JSON.stringify({profile:m.profile,'cycle-1':m['cycle-1'],'week-001':m['week-001']}))});localStorage['judo2:draft:local:1']=JSON.stringify({note:'private knee note'})});
  await p.reload();await p.waitForSelector('[data-a=keepLocal]');await p.click('[data-a=keepLocal]');await settle(600);
  const s=await p.evaluate(()=>[localStorage['judo2:draft:local:1']??null,localStorage['judo2:tester:rec']||'']);A.equal(s[0],null);A.match(s[1],/private knee note/);A.deepEqual(errors,[]);await c.close();
});

T('two tabs on one check-in keep each other’s answers, and nothing is sent unseen',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('check-in');
  await p.evaluate(()=>{localStorage['judo2:draft:tester:1']=JSON.stringify({note:'typed in the other tab'})});
  await p.click('#fc >> text="A little"');const d=await p.evaluate(()=>JSON.parse(localStorage['judo2:draft:tester:1']));A.equal(d.note,'typed in the other tab');A.equal(d.sore,2);
  await p.click('#fc >> text="Challenging"');await p.click('label:has(#hurt-no)');await p.click('text=Write next week');await settle(500);A.ok(!(await main())['week-002']);A.equal(await p.inputValue('#fc [name=note]'),'typed in the other tab');
  await p.click('text=Write next week');await settle(1200);A.ok((await main())['week-002']);A.deepEqual(errors,[]);await c.close();
});

T('zero without a tick is kept by a swap, a partial wrong number is not, and an emptied field does not break the session',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  const blk=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first(),at=await blk.evaluate(e=>e.parentElement.id),b=p.locator('#'+at);
  await b.locator('.tgt:has-text(" lb ")').first().click();const w=b.locator('.ed input[data-p=w]').first();
  await w.fill('');await settle(700);await p.reload();await p.waitForSelector('#now .go');A.doesNotMatch(await p.textContent('main'),/could not be shown/);
  await b.locator('.tgt:has-text(" lb ")').first().click();await w.fill('');await w.pressSequentially('225');await settle(500);await b.locator('.ed input[data-p=r]').first().focus();await w.focus();await w.fill('');await w.pressSequentially('5500');
  // what the account holds in the end, however long the sending takes
  await p.waitForFunction(()=>Object.values(window.mainDocs()['log-001-0']?.sets||{}).flat().some(q=>q?.w===225),null,{timeout:8000});await settle(700);
  let all=Object.values((await main())['log-001-0'].sets).flat();A.ok(all.some(q=>q?.w===225)&&!all.some(q=>q?.w===550),JSON.stringify(all));await w.fill('225');
  await b.locator('[data-a=swap]').first().click();await p.click('#dlg [data-a=swapTo] >> nth=0');await settle(400);await b.locator('.tgt').first().click();await b.locator('.ed input[data-p=r]').first().fill('0');await settle(500);await b.locator('[data-a=unswap]').click();
  await arrives(p,()=>(window.mainDocs()['log-001-0'].replaced||[]).some(q=>q.sets.some(z=>z?.r===0)));A.deepEqual(errors,[]);await c.close();
});

T('a number typed into a page that is behind is kept with the exercise it was typed for',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE}});await go('session-0');
  const b=p.locator('.blk:has(.set .tgt:has-text(" lb "))').first();await b.locator('.tgt:has-text(" lb ")').first().click();const i=b.locator('.ed input[data-p=w]').first();await i.focus();
  await i.evaluate(el=>{const k='judo:tester',env=JSON.parse(localStorage[k]),[bi,ii]=el.dataset.s.split('.');env.docs['week-001'].sessions[0].blocks[bi].items[ii].load-=20;localStorage[k]=JSON.stringify(env);el.value='175';el.dispatchEvent(new Event('input',{bubbles:true}))});await settle(700);
  A.match(await p.evaluate(()=>localStorage['judo2:tester:rec']||''),/"w":175/);A.deepEqual(errors,[]);await c.close();
});

T('work that version 1 wrote into a deleted session is work again',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{localStorage['judo:local']=JSON.stringify({docs:{...JSON.parse(JSON.stringify(window.mainDocs())),'log-001-0':{kind:'gone',sets:{'1.0':[{d:1,w:200,r:5}]},journal:{text:'after the rollback'}},'log-001-1':{kind:'gone'}}});window.claude=undefined});
  const q=await c.newPage();await q.addInitScript(()=>{Object.defineProperty(window,'claude',{get:()=>undefined,set(){}})});await q.goto(p.url().split('#')[0]);await q.waitForSelector('.hero',{timeout:9000});await q.waitForTimeout(500);
  const l=await q.evaluate(()=>JSON.parse(localStorage['judo:local']).docs);A.equal(l['log-001-0'].kind,'log');A.equal(l['log-001-0'].n,1);A.equal(l['log-001-1'].kind,'gone');await q.evaluate(()=>{location.hash='log'});await q.waitForTimeout(300);A.match(await q.textContent('main'),/after the rollback/);A.deepEqual(errors,[]);await c.close();
});

T('a log that did not fit on the device survives a late sign-in',async()=>{
  const {c,p,go}=await open('account',{seed:{profile:PROFILE},start:false});await c.addInitScript(()=>{window.lateBy=9000});await p.evaluate(()=>localStorage.clear());await p.reload();
  await p.click('text=Continue without an account',{timeout:6000});await p.waitForSelector('#fp');await p.fill('#p-bw','73');await p.click('#fp .go');await p.waitForSelector('.hero');
  await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='judo:local'&&v.includes('long words'))throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)}});
  await go('session-0');await p.fill('#jt','long words that do not fit');await p.waitForTimeout(600);A.doesNotMatch(await p.evaluate(()=>localStorage['judo:local']),/long words/);await p.locator('#jt').blur();
  await p.waitForFunction(()=>window.toasts.some(t=>/Signed in/.test(t)),null,{timeout:12000});await go('today');await p.click('text=Write week 1');await p.click('[data-a=keepLocal]',{timeout:5000});await p.waitForTimeout(700);
  A.match(await p.evaluate(()=>(localStorage['judo2:tester:rec']||'')+JSON.stringify(window.mainDocs())),/long words that do not fit/);await c.close();
});

// Apple: 44 x 44 points; Android: three to five places in the bar; WCAG 2.2: nothing focused is hidden, no dragging needed.
for(const width of [320,390])T(`mobile standards at ${width} px: reach, size, text, no sideways scroll`,async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE},size:{width,height:width===320?568:844}});
  // what moves by itself while the page loads; later changes of page are asked for
  await p.reload();await p.waitForSelector('.hero');await p.waitForTimeout(500);
  const shift=await p.evaluate(()=>new Promise(r=>{let n=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)n+=e.value}).observe({type:'layout-shift',buffered:true});setTimeout(()=>r(n),200)}));A.ok(shift<=.1,'layout shift '+shift);
  A.ok(await p.locator('#tabs a').count()<=5);
  for(const h of ['today','session-0','plan','log','standards','mobility','check-in','profile']){
    await go(h);
    const bad=await p.evaluate(()=>{
      const shown=[...document.querySelectorAll('button,a,summary,select,input:not([type=radio]):not([type=checkbox]),textarea,.chips span')].filter(e=>e.checkVisibility()),name=e=>e.outerHTML.slice(0,90),out=[];
      for(const e of shown){const r=e.getBoundingClientRect();if(r.width<43.5||r.height<43.5)out.push(`small ${Math.round(r.width)}x${Math.round(r.height)} ${name(e)}`);if(/INPUT|TEXTAREA|SELECT/.test(e.tagName)&&parseFloat(getComputedStyle(e).fontSize)<16)out.push('zooms '+name(e))}
      if(document.documentElement.scrollWidth>innerWidth)out.push('scrolls sideways');
      for(const e of [...document.querySelectorAll('main button,main input,main summary')].filter(e=>e.checkVisibility()).filter((_,i)=>i%5===0)){
        e.focus();const r=e.getBoundingClientRect(),el=document.elementFromPoint(Math.min(innerWidth-2,Math.max(1,r.left+r.width/2)),r.top+r.height/2);
        if(!el||!(e.contains(el)||el.contains(e)||el.closest('label')))out.push('focus hidden '+name(e));
      }
      return out});
    A.deepEqual(bad,[],h);
  }
  A.deepEqual(errors,[]);await c.close();
});

// The owner's rule: nothing takes more than three taps, what is often used at most two, from Today and from inside
// a session. Every press counts, also into a field and on a choice; typing and scrolling do not. A choice from a
// list of the system is the opening and the choosing. Each line: what, taps from Today, taps from a session, how, what is seen.
// A log with a session last year, one today and a competition ahead; the same for every line, fresh each time.
let threeSeed;const seedOf=()=>threeSeed=threeSeed||(async()=>{
  const {c,p,main,settle}=await open('account',{seed:{profile:PROFILE}});await settle(900);const m=await main();
  const s=await p.evaluate(m=>{
    const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},d=(new Date().getDay()+6)%7,w=m['week-001'],old=iso(-420-d);
    const bi=w.sessions[0].blocks.findIndex(b=>b.items?.some(i=>i.main)),x=w.sessions[0].blocks[bi],ii=x.items.findIndex(i=>i.main),key=bi+'.'+ii;delete w.undo;
    return {profile:{...m.profile,events:{[iso(40)]:1}},'cycle-1':m['cycle-1'],'week-001':{...w,start:old,days:[0,1,3,5]},'week-002':{...w,n:2,born:w.born+1,start:iso(-413-d),days:[0,1,3,5]},'week-003':{...w,n:3,wk:1,born:w.born+2,start:iso(-d),days:[d,...[0,1,2,3,4,5,6].filter(x=>x!==d)].slice(0,4)},
      ...Object.fromEntries([1,2].map(n=>[`log-00${n}-0`,{kind:'log',n,k:0,born:w.born+n-1,date:n===1?old:iso(-413-d),done:true,rx:{[key]:ENG.rxOf(x,ii)},sets:{[key]:Array.from({length:x.rounds},()=>({w:x.items[ii].load,r:x.items[ii].reps,d:1}))},journal:{text:n===1?'uchi mata felt sharp':'heavy legs'}}]))};
  },m);await c.close();return s;
})();
for(const [width,height] of [[320,568],[390,844]])for(const from of ['today','session-0'])T(`three taps at ${width} px, from ${from}: everything within reach`,async()=>{
  const seed=await seedOf();
  const tab=h=>`#tabs a[href="#${h}"]`,start='.hero .go',lift='#found [data-id=neck]';
  const wants=[ // what, from Today, from a session, the way from Today, the way from a session, seen at the end
    ['the session of today',1,0,[start],[],'#now .go'],
    ['log the next round',2,1,[start,'#now .go'],['#now .go'],'#timer:not([hidden]),.card .pill.d'],
    ['how an exercise is done, and the last time',2,1,[start,'.ex .fig'],['.ex .fig'],'#dlg .last'],
    ['progress of a lift',2,2,[tab('log'),'.lifts button'],[tab('log'),'.lifts button'],'#dlg svg.hist'],
    ['an exercise that is not in the plan',3,3,[tab('log'),'#q',lift],[tab('log'),'#q',lift],'#dlg .big'],
    ['words of the journal',2,2,[tab('log'),'#q','=uchi mata'],[tab('log'),'#q','=uchi mata'],'#ll details:visible'],
    ['a session of last year',3,3,[tab('log'),'.month','.index button >> nth=-1'],[tab('log'),'.month','.index button >> nth=-1'],'#ll details[open]:has-text("uchi mata")'],
    ['the plan of this week',1,1,[tab('plan')],[tab('plan')],'.prow'],
    ['what is in a session of the week',2,2,[tab('plan'),'.prow summary'],[tab('plan'),'.prow summary'],'.prow .plan'],
    ['why the week looks so',1,1,[tab('plan')],[tab('plan')],'.note:has-text("Why this week")'],
    ['another day for a session',3,3,[tab('plan'),'select:.prow select'],[tab('plan'),'select:.prow select'],'.prow'],
    ['the next competition',0,1,[],[tab('today')],'.evb:has-text("in 40 days")'],
    ['what a competition changes',1,2,['.evb'],[tab('today'),'.evb'],'#dlg:has-text("What changes")'],
    ['standards and test results',1,1,[tab('standards')],[tab('standards')],'.std'],
    ['enter a result',3,3,[tab('standards'),'.std [data-id=bs]','=300','#fr .go'],[tab('standards'),'.std [data-id=bs]','=300','#fr .go'],'.std:has-text("300 lb")'],
    ['how a mobility drill is done',2,2,[tab('mobility'),'.track .fig'],[tab('mobility'),'.track .fig'],'#dlg .big'],
    ['stop for pain',3,3,['[data-a=painHere]','#fh label:has(#at-legs)','#fh .go'],['.ouch','#fh label:has(#at-legs)','#fh .go'],'.note:has-text("Protecting your legs")'],
    ['swap an exercise',3,2,[start,'.ex [data-a=swap]','#dlg [data-a=swapTo]'],['.ex [data-a=swap]','#dlg [data-a=swapTo]'],'[data-a=unswap]'],
    ['kilos or pounds',1,1,['#board .unit'],['.cock .unit'],'.unit:visible'],
    ['settings and bodyweight',1,2,['.set1'],[tab('today'),'.set1'],'#p-bw'],
    ['a backup',2,3,['.set1','[data-a=backup]'],[tab('today'),'.set1','[data-a=backup]'],'#bt'],
    ['the check-in before the week is over',2,2,[tab('plan'),'[data-go=check-in]'],[tab('plan'),'[data-go=check-in]'],'#fc'],
  ];
  // What writes gets a log of its own; the others share one page.
  const writes=/log the next round|another day|enter a result|stop for pain|swap an/;let shared=null;
  for(const [name,a,b,fromToday,fromSession,seen] of wants){
    const own=writes.test(name),{c,p,errors,go}=!own&&shared||await open('account',{seed,start:false,size:{width,height}}),[max,way]=from==='today'?[a,fromToday]:[b,fromSession];let taps=0;
    if(own||!shared)await p.waitForSelector('.hero .acts');if(!own)shared={c,p,errors,go};
    await p.evaluate(()=>document.querySelector('#dlg').close());await go('today');await go(from);
    for(const step of way){
      if(step.startsWith('='))await p.keyboard.type(step.slice(1));
      else if(step.startsWith('select:')){await p.selectOption(step.slice(7)+' >> nth=0','6');taps+=2}
      else{await p.locator(step).first().click({timeout:9000}).catch(e=>{throw new Error(`${name}: ${e.message.slice(0,500)}`)});taps++}
    }
    await p.locator(seen).first().waitFor({state:'visible',timeout:9000}).catch(()=>{throw new Error(`${name}: not seen`)});
    A.ok(max<=3&&taps===max,`${name}: ${taps} taps, the rule says ${max}`);A.ok(await p.locator('#tabs a:visible').count()<=5);A.deepEqual(errors,[]);if(own)await c.close();
  }
  await shared.c.close();
});

// Review 45
T('pain and its undo leave a started session as its competition had made it',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await event(p,7);await go('session-0');const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await p.locator(`#b${i} .tick`).first().click();await settle(900);const was=await main();A.equal(was['week-001'].sessions[0].near,'half');
  await hurts(p,go,1,'Other or not sure');await go('today');await p.click('[data-a=painUndo]');await settle(1300);const m=await main();A.deepEqual(m['week-001'].sessions[0],was['week-001'].sessions[0]);A.deepEqual(m['log-001-0'].sets,was['log-001-0'].sets);A.deepEqual(errors,[]);await c.close();
});
T('a session closed empty ahead of its day offers no lifting before a competition',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];m['week-001']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-3');await p.click('section [data-a=finish]');await event(p,0);await go('session-3');A.equal(await p.locator('.tick').count(),0);A.match(await p.textContent('main'),/rules out lifting today/);await go('today');await p.click('[data-a=event] >> nth=0');await p.click('[data-a=eventDrop]');await event(p,4);await go('session-3');await p.click('[data-a=doToday]');await p.waitForSelector('.tick');A.equal(await p.locator('#now .go').isVisible(),true,'closed empty, opened again');A.deepEqual(errors,[]);await c.close();
});
T('Pain on Today asks for the session of the card, writes nothing when cancelled, and goes with its page',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:await seedOf(),start:false});await p.waitForSelector('.hero .acts');await settle(900);
  await p.evaluate(()=>{const m=window.mainDocs();m.profile={...m.profile,v:{...m.profile.v,bs:200,fs:180,dl:220}};window.db.emit()});await settle(500);const was=await main();
  await p.click('[data-a=painHere]');await p.click('#fh [data-a=close]');await settle(900);A.deepEqual(await main(),was);
  await go('session-1');await go('today');const now=await main();await p.click('[data-a=painHere]');await go('session-1');A.equal(await p.evaluate(()=>document.querySelector('#dlg').open),false);await go('session-0');while(await p.getAttribute('#now .go','data-a')!=='round')await p.click('#now .go');await p.click('#now .go');await p.waitForSelector('#timer:not([hidden])');await go('today');await p.click('[data-a=painHere]');await p.click('#fh .go');A.equal(await p.textContent('#he'),'Pick a place.');await p.click('#fh >> text="Legs"');await p.click('#fh .go');await settle(900);A.equal(await p.locator('#timer').isVisible(),false,'no Go after a stop');
  const m=await main();A.ok(m['log-003-0'].stopped);A.equal(m['log-003-1']?.stopped,undefined);A.ok(now);A.deepEqual(errors,[]);await c.close();
});
T('Pain on Today works for a warmed-up session that a competition moved',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,1,3,5];m['week-001']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-3');await p.click('[data-a=warm]');await go('today');await event(p,12);await p.click('[data-a=painHere]');await p.click('#fh >> text="Legs"');await p.click('#fh .go');await p.waitForSelector('.note:has-text("Protecting your legs")');A.deepEqual(errors,[]);await c.close();
});
T('last time and progress follow the day of training, not the place in the plan',async()=>{
  const seed=JSON.parse(JSON.stringify(await seedOf())),a=seed['log-001-0'],b=seed['log-002-0'],key=Object.keys(a.sets)[0];[a.date,b.date]=[b.date,a.date];a.sets[key].forEach(q=>{q.w=300});b.sets[key].forEach(q=>{q.w=200});
  const {c,p,errors,go}=await open('account',{seed,start:false});await p.waitForSelector('.hero');await go('log');A.match(await p.textContent('.lifts'),/300 lb/);await p.click('.lifts button');A.match(await p.textContent('#dlg .last'),/300 lb/);
  const [,from,to]=/from (\d+) to (\d+)/.exec(await p.getAttribute('#dlg svg.hist','aria-label'));A.ok(+from<+to,from+' '+to);A.deepEqual(errors,[]);await c.close();
});
T('the sheet of an exercise knows sets from before a swap, and gives no second dose in a warm-up',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await go('session-0');await p.click('.card .fig');A.doesNotMatch(await p.textContent('#dlg'),/2 × 60 s/);await p.click('#dlg [data-a=close]');
  const i=await p.evaluate(()=>window.mainDocs()['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main)));await p.locator(`#b${i} .tick`).first().click();await p.click(`#b${i} [data-a=swap]`);await p.click('#dlg [data-id=boxsq]');await p.click('section [data-a=finish]');
  await go('log');await p.click('#q');await p.click('#found [data-id=bs]');A.match(await p.textContent('#dlg .last'),/\d+ lb × \d/);A.deepEqual(errors,[]);await c.close();
});
T('the sheet warns about pain, keeps sets of an undone swap, and takes no failed attempt for a lift',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}}),sheet=async id=>{await go('today');await go('log');await p.click('#q');await p.click(`#found [data-id=${id}]`);const t=await p.textContent('#dlg');await p.click('#dlg [data-a=close]');return t};
  const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await go('session-0');await p.click(`#b${i} [data-a=swap]`);await p.click('#dlg [data-id=boxsq]');await p.locator(`#b${i} .tick`).first().click();await p.click(`#b${i} [data-a=unswap]`);
  A.match(await sheet('boxsq'),/Last time.*lb × \d/);await go('session-0');await p.locator(`#b${i} .tick`).first().click();await settle(900);A.match(await sheet('bs'),/Last time/);
  await p.evaluate(()=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-001-0']));for(const a of Object.values(l.sets))for(const q of a)if(q.d)q.r=0;m['log-001-0']=l;window.db.emit()});await p.waitForTimeout(300);A.match(await sheet('bs'),/No sets yet/);
  A.match(await sheet('butterflyLoad'),/3 × 45 s/);await hurts(p,go,1,'Legs');const t=await sheet('butterflyLoad');A.match(t,/Not now: pain in legs/);A.doesNotMatch(t,/3 × 45 s|10 lb/);A.match(await sheet('powerclean'),/Not now/);A.doesNotMatch(await sheet('powerclean'),/Drive|Tap a phase/);await go('log');await p.click('#q');await p.click('#found [data-id=powerclean]');await p.waitForTimeout(400);A.equal(await p.evaluate(()=>{const g=document.querySelector('#dlg .big svg');return !!g&&!MOVES.playing(g)&&!/moving/.test(g.getAttribute('aria-label'))}),true,'a still figure');await p.click('#dlg [data-a=close]');A.match(await sheet('bs'),/Not now/);A.doesNotMatch(await sheet('pushup'),/Not now/);A.deepEqual(errors,[]);await c.close();
});
T('the sheet opened in a finished session knows the sets of that session',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:PROFILE}});const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await go('session-0');await p.click(`#b${i} .fig`);A.match(await p.textContent('#dlg'),/No sets before this session/);await p.click('#dlg [data-a=close]');
  await tickAll(p);await p.click('section [data-a=finish]');await go('session-0');await p.click(`#b${i} .fig`);const t=await p.textContent('#dlg');A.match(t,/No sets before this session/,'the same as the row');A.match(t,/Estimated 1RM \d+ lb/,'its own sets are in the progress');await p.click('#dlg [data-a=close]');await go('today');await go('log');await p.click('#q');await p.locator('#found [data-id=pullup]').click();A.match(await p.textContent('#dlg'),/Best set \d+ reps/);A.deepEqual(errors,[]);await c.close();
});
T('last time in an older session is what came before it, never a later one',async()=>{
  const seed=JSON.parse(JSON.stringify(await seedOf())),old=seed['log-002-0'],w=seed['week-003'],key=Object.keys(old.sets)[0],one=(k,date,load)=>({...old,n:3,k,born:w.born,date,sets:{[key]:old.sets[key].map(q=>({...q,w:load}))}});
  w.sessions[1]=JSON.parse(JSON.stringify(w.sessions[0]));seed['log-003-0']=one(0,w.start,222);const d=new Date(w.start+'T12:00');d.setDate(d.getDate()+2);seed['log-003-1']=one(1,d.toISOString().slice(0,10),333);
  const {c,p,errors,go}=await open('account',{seed,start:false}),i=key.split('.')[0];await p.waitForSelector('.hero');const load=old.sets[key][0].w;
  await go('session-0');await p.click(`#b${i} .fig`);A.match(await p.textContent('#dlg .last'),new RegExp(load+' lb'));await p.click('#dlg [data-a=close]');A.match(await p.textContent(`#b${i} .ex p`),new RegExp('Last time '+load));
  await go('session-1');await p.click(`#b${i} .fig`);A.match(await p.textContent('#dlg .last'),/222 lb/);await p.click('#dlg [data-a=close]');
  // begun early by a swap, not trained yet: what was done since counts
  await p.evaluate(()=>{const m=window.mainDocs(),l=JSON.parse(JSON.stringify(m['log-003-1']));l.date=m['week-003'].start;l.t0=1;l.sets={};l.rx={};delete l.done;m['log-003-1']=l;const q=JSON.parse(JSON.stringify(m['log-003-0']));q.t1=5;m['log-003-0']=q;window.db.emit()});await p.waitForTimeout(400);await go('today');await go('session-1');await p.click(`#b${i} .fig`);A.match(await p.textContent('#dlg .last'),/222 lb/);A.deepEqual(errors,[]);await c.close();
});
T('a session prepared by a swap is dated by its first set, and more repetitions win at the same weight',async()=>{
  const seed=JSON.parse(JSON.stringify(await seedOf())),old=seed['log-002-0'],w=seed['week-003'],key=Object.keys(old.sets)[0],bi=key.split('.')[0],y=new Date();y.setDate(y.getDate()-(process.env.SHIFT?-process.env.SHIFT:0)-3);
  const date=y.toISOString().slice(0,10);old.sets[key]=[{w:100,r:12,d:1},{w:100,r:20,d:1}];seed['log-003-0']={kind:'log',n:3,k:0,born:w.born,date,t0:1,sets:{},replaced:[{bi:0,key:'9.0',rx:null,sets:[],at:1}]};
  const {c,p,errors,go,main,settle}=await open('account',{seed,start:false});await p.waitForSelector('.hero');await go('session-0');A.match(await p.textContent(`#b${bi} .ex p`),/Last time 100 × 20/);
  await p.click(`#b${bi} .tgt`);await p.fill(`#b${bi} .ed input[data-p=w]`,'60');await settle(900);A.equal((await main())['log-003-0'].date,date,'a number without a tick is no training');
  await p.click('[data-a=warm]');await settle(900);const t0=(await main())['log-003-0'].t0;A.ok(t0>1);await p.locator(`#b${bi} .tick`).first().click();await settle(900);const l=(await main())['log-003-0'];A.equal(l.t0,t0,'the minutes run from the warm-up');await p.evaluate(()=>document.querySelector('[data-a=warm]').click());await p.waitForTimeout(100);await p.click(`#b${bi} [data-a=swap]`);await p.click('#dlg [data-a=swapTo]');await p.locator(`#b${bi} .tick`).first().click();await settle(900);A.equal((await main())['log-003-0'].t0,t0,'also over a swap');A.equal(l.date,await p.evaluate(()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}));A.ok(l.t0>1);A.deepEqual(errors,[]);await c.close();
});
T('a weight prepared without a tick does not keep a session whole before a competition',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main)),n=(await main())['week-001'].sessions[0].blocks[i].rounds;
  await go('session-0');await p.click(`#b${i} .tgt`);await p.fill(`#b${i} .ed input[data-p=w]`,'111');await settle(900);await go('today');await event(p,7);await settle(900);
  const m=await main(),s=m['week-001'].sessions[0];A.equal(s.near,'half');A.equal(s.blocks.find(b=>b.items.some(x=>x.main)).rounds,Math.ceil(n/2));A.ok(m['log-001-0'].sets[i+'.0'].some(q=>q.w===111),'the number stays where it was typed');await go('session-0');await p.locator(`#b${i} .tick`).first().click();await settle(900);const q=(await main())['log-001-0'].sets[i+'.0'].filter(q=>q.d);A.deepEqual(q.map(x=>x.w),[111],'and is what gets logged');A.deepEqual(errors,[]);await c.close();
});
T('prepared weights come back after a day of rest, and to rounds that come back',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}}),i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main)),n=(await main())['week-001'].sessions[0].blocks[i].rounds;await go('session-0');
  for(const j of [0,n-1]){if(j)await p.locator(`#b${i} [data-a=open][data-j="${j}"]`).click();await p.locator(`#b${i} .tgt[data-j="${j}"]`).first().click();await p.fill(`#s-${i}-0-${j}-w`,String(111+j))}
  const w=async()=>{await settle(900);const m=await main();return m['log-001-0'].sets[i+'.0']?.map(q=>q.w??null)},drop=async()=>{await p.click('[data-a=event] >> nth=0');await p.click('[data-a=eventDrop]')},rounds=async()=>(await main())['week-001'].sessions[0].blocks[i]?.rounds;
  await go('today');await event(p,1);A.equal(await w(),undefined);await drop();await event(p,7);A.equal((await w())[0],111);A.equal(await rounds(),Math.ceil(n/2));A.equal((await w()).length,Math.ceil(n/2)>=n?n:1);
  await drop();const all=await w();A.equal(all[0],111);A.equal(all[n-1],110+n);A.equal(await rounds(),n);A.deepEqual(errors,[]);await c.close();
});
T('a competition does not hide sets from before a swap',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:PROFILE}});const i=(await main())['week-001'].sessions[0].blocks.findIndex(b=>b.items.some(x=>x.main));await go('session-0');await p.locator(`#b${i} .tick`).first().click();await p.click(`#b${i} [data-a=swap]`);await p.click('#dlg [data-id=boxsq]');
  await go('today');await event(p,7);await go('log');await p.click('#q');await p.click('#found [data-id=bs]');A.match(await p.textContent('#dlg'),/Last time/);A.deepEqual(errors,[]);await c.close();
});
T('before an Olympic lift is tested, pain still rules it out',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:{...PROFILE,est:{pc:1,sn:1}}}});await hurts(p,go,0,'Legs');await go('log');await p.click('#q');await p.click('#found [data-id=powerclean]');A.match(await p.textContent('#dlg'),/Not now: pain in legs/);A.deepEqual(errors,[]);await c.close();
});
T('before the week starts Today offers no session that a competition keeps closed',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=new Date();d.setDate(d.getDate()+3);w.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;w.days=[0,2,4,6];m['week-001']=w;window.db.emit()});await p.waitForTimeout(300);await go('plan');await go('today');
  const offer=p.locator('.hero [data-go]');A.equal(await offer.count(),1,'without a competition it may be done earlier');await event(p,12);A.equal(await offer.count(),0);
  await p.click('[data-a=event]');await p.click('[data-a=eventDrop]');await go('session-0');await p.click('[data-a=warm]');await go('today');A.equal(await offer.count(),1);await event(p,12);A.equal(await offer.count(),0,'also after a warm-up');A.deepEqual(errors,[]);await c.close();
});
T('a test result typed but not saved waits while something is looked up, in either unit',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));w.test=true;w.sessions=ENG.testWeek(ENG.view(m.profile));w.days=[0,2,4,6];m['week-001']=w;window.db.emit()});await p.waitForTimeout(200);
  await go('session-0');await p.fill('#t-vj','75');await p.fill('#t-bs','300');await go('log');await go('session-0');A.equal(await p.inputValue('#t-vj'),'75');A.equal(await p.inputValue('#t-bs'),'300');
  await p.click('.unit:visible');A.ok(Math.abs(await p.inputValue('#t-bs')-136.1)<.2);A.equal(await p.inputValue('#t-vj'),'75');await go('log');await go('session-0');A.ok(Math.abs(await p.inputValue('#t-bs')-136.1)<.2);
  await p.click('[data-a=test][data-id=vj]');await settle(900);A.equal((await main())['log-001-0'].tests.vj,75);
  const b=p.locator('[data-a=test][data-id=vj]');A.match(await b.textContent(),/^Saved/);await p.fill('#t-vj','80');A.equal(await b.textContent(),'Save result');await go('log');await go('session-0');A.equal(await p.inputValue('#t-vj'),'80');A.equal(await b.textContent(),'Save result','what is not saved does not say so');
  A.deepEqual(errors,[]);await c.close();
});

T('a session whose only sets were done before a swap counts as a workout',async()=>{
  const {c,p,errors,go,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=m['week-001'],log=(k,sets)=>({kind:'log',n:1,k,born:w.born,date:w.start,done:1,own:30,sets:{},replaced:[{key:'1.0',rx:{id:'bs',rounds:4,reps:5,load:200},sets,at:1}]});m['log-001-0']=log(0,[{d:1,w:200,r:5}]);m['log-001-1']=log(1,[{d:0,w:200,r:5},{d:1,w:0,r:5}]);window.db.emit()});await settle(400);
  await go('log');const t=await p.textContent('#ll');A.match(t,/1 workout(?!s)/);A.match(t,/30 min/);A.doesNotMatch(t,/60 min/);A.deepEqual(errors,[]);await c.close();
});

T('minutes of a week from version 1 never merge into the week that replaced it',async()=>{
  const {c,p,errors,go,main,settle}=await open('account',{seed:{profile:PROFILE}});
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001']));delete w.born;m['week-001']=w;window.db.emit()});await p.waitForTimeout(500);await go('plan');await go('session-0');await p.focus('#mins');await p.keyboard.type('45');
  await p.evaluate(()=>{const m=window.mainDocs();window.keep=JSON.parse(JSON.stringify(m['week-001']));m['week-001']={kind:'gone'};for(const d of Object.values(window.db.coll('data/users/tester/lists/rev')))if(d.of==='week-001')d.e=[];window.db.emit()});await settle(1500);
  await p.evaluate(()=>{const m=window.mainDocs(),born=Date.now()+5;m['week-001']={...window.keep,born};m['log-001-0']={kind:'log',n:1,k:0,born,date:window.keep.start,own:45,sets:{}};window.db.emit()});await settle(1200);
  await go('profile');await p.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true});const mine=p.locator('details',{hasText:'"own": 45'}).locator('[data-a=putBack]');A.ok(await mine.count()>0);await mine.first().click();await settle(1500);
  A.equal(Object.entries(await main()).filter(([k,l])=>k.startsWith('log-old-')&&l.own===45).length,1);A.deepEqual(errors,[]);await c.close();
});

T('pain that rules out every drill leaves nothing to start on Today',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});
  await p.waitForTimeout(1500);A.equal(await p.locator('.why[open]').count(),0);
  await p.evaluate(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=(new Date().getDay()+6)%7;w.pain=['back'];w.why=['New cycle written.','Sharp pain in: back.'];w.days=[0,1,2,3].map(i=>(d+1+i)%7);m['week-001']=w;window.db.emit()});await p.waitForTimeout(300);await go('plan');await go('today');
  A.equal(await p.locator('[data-a=mobStart]').count(),0);A.equal(await p.locator('.hero svg.mv').count(),0);A.match(await p.textContent('.hero h1'),/^Rest day$/);A.match(await p.textContent('main'),/Rest today/);A.match(await p.textContent('.why[open]'),/Sharp pain in: back/);A.deepEqual(errors,[]);await c.close();
});

T('figures move in the session, open large with a tap, and rest off screen',async()=>{
  const {c,p,errors,go}=await open('plain',{start:false});await p.fill('#p-bw','80');await p.evaluate(()=>{const d=document.querySelector('#nums');if(d)d.open=true});for(const [k,v] of Object.entries({bs:120,bn:90,dl:150,fs:100,pc:80,sn:55}))await p.fill('#p-'+k,String(v));await p.click('#fp .go');await p.waitForSelector('.hero');
  for(let k=0;k<3;k++){await go('session-'+k);const n=await p.evaluate(()=>[document.querySelectorAll('.ex').length,document.querySelectorAll('.ex .fig svg').length]);A.ok(n[0]>0);A.equal(n[0],n[1])}
  await go('session-0');await p.waitForTimeout(250);const st=await p.evaluate(()=>[...document.querySelectorAll('svg.mv')].map(s=>[s.getBoundingClientRect().top<innerHeight&&s.getBoundingClientRect().bottom>0,!MOVES.playing(s)]));A.ok(st.some(x=>x[0]&&!x[1]));A.ok(st.filter(x=>!x[0]).every(x=>x[1]));
  await p.click('.ex .fig >> nth=0');A.equal(await p.locator('#dlg .big svg[role=img]').count(),1);await p.click('#dlg [data-a=close]');A.equal(await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('judo:local')).docs).some(k=>k.startsWith('log'))),false);
  await go('mobility');A.equal(await p.locator('.track .fig').count(),4);await p.emulateMedia({reducedMotion:'reduce'});await p.reload();await p.waitForSelector('.track');A.ok((await p.evaluate(()=>[...document.querySelectorAll('svg.mv')].every(s=>!MOVES.playing(s)))));A.deepEqual(errors,[]);await c.close();
});

T('today: the week, the session card, the other sessions and mobility',async()=>{
  const {c,p,errors,go,main}=await open('account',{seed:{profile:PROFILE}});
  const set=fn=>p.evaluate(`(()=>{const m=window.mainDocs(),w=JSON.parse(JSON.stringify(m['week-001'])),d=(new Date().getDay()+6)%7;(${fn})(w,d);m['week-001']=w;window.db.emit()})()`).then(()=>p.waitForTimeout(250));
  await set('(w,d)=>{const z=new Date();z.setDate(z.getDate()-d);w.start=`${z.getFullYear()}-${String(z.getMonth()+1).padStart(2,"0")}-${String(z.getDate()).padStart(2,"0")}`;w.days=[0,1,2,3].map(i=>(d+i)%7)}');await go('plan');await go('today');
  A.equal(await p.locator('.days button').count(),4);A.equal(await p.locator('.days .now').count(),1);A.match(await p.textContent('.hero'),/Today, session 1 of 4/);A.match(await p.textContent('.hero'),/\d × \d/);A.ok(await p.locator('.hero .who svg [data-u]').count()>0);A.equal(await p.locator('.next1 [data-u],.rail [data-u]').count(),0);
  A.equal(await p.locator('.rail button').count(),3);A.match(await p.textContent('.next1'),/Lying figure four/);await p.click('.next1 .tick');A.doesNotMatch(await p.textContent('.next1'),/Lying figure four/);
  await p.click('.hero .go');await p.waitForSelector('#live',{state:'attached'});await tickAll(p);await go('today');A.match(await p.textContent('.hero .go'),/Continue, (\d+) of \1 sets/);
  await go('session-0');await p.click('[data-a=finish]');await p.waitForTimeout(100);A.equal(await p.locator('.days .on').count(),1);A.match(await p.textContent('.days .on.now'),/\d/);A.match(await p.textContent('.hero h1'),/Off day/);A.match(await p.textContent('.rail'),/Done/);
  await p.click('.days .on');A.equal(await p.evaluate(()=>location.hash),'#session-0');A.deepEqual(errors,[]);await c.close();
});

T('weeks in a row: an unfinished current week never breaks it, a gap does',async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE}});
  const shown=async gap=>{await p.evaluate(gap=>{const m=window.mainDocs(),w0=JSON.parse(JSON.stringify(m['week-001'])),day=n=>{const z=new Date();z.setDate(z.getDate()-(z.getDay()+6)%7+n);return `${z.getFullYear()}-${String(z.getMonth()+1).padStart(2,'0')}-${String(z.getDate()).padStart(2,'0')}`};
    [1,2,3].forEach(n=>{const w={...w0,n,start:day((n-3)*7-(gap&&n<3?7:0))};m['week-00'+n]=w;if(n<3)w.sessions.forEach((s,k)=>{const l={kind:'log',n,k,born:w.born,date:w.start,done:true,sets:{},rx:{}};s.blocks.forEach((x,bi)=>(x.items||[]).forEach((it,ii)=>{l.rx[bi+'.'+ii]=ENG.rxOf(x,ii);l.sets[bi+'.'+ii]=Array.from({length:x.rounds},()=>({w:it.load||undefined,r:it.reps||it.sec,d:1}))}));m['log-00'+n+'-'+k]=JSON.parse(JSON.stringify(l))})});window.db.emit()},gap);await p.waitForTimeout(400);await go('plan');await go('today');return p.textContent('.week')};
  A.match(await shown(false),/2 full weeks in a row/);A.doesNotMatch(await shown(true),/in a row/);A.deepEqual(errors,[]);await c.close();
});

for(const [name,size,scheme] of [['320 px light',{width:320,height:640},'light'],['390 px dark',{width:390,height:844},'dark'],['430 px light',{width:430,height:932},'light'],['desktop dark',{width:1200,height:800},'dark']])T(`layout, ${name}`,async()=>{
  const {c,p,errors,go}=await open('account',{seed:{profile:PROFILE},size,scheme}),bad=[];
  for(const big of [false,true]){
    if(big)await p.addStyleTag({content:'html{font-size:125%}#board *{letter-spacing:.1em}'});
    for(const h of ['today','plan','log','standards','mobility','check-in','profile','session-0']){
      await go(h);if(h==='session-0'){await p.click('.tgt >> nth=0')}
      bad.push(...await p.evaluate(([h,big])=>{
        const out=[],W=innerWidth,vis=e=>{const b=e.getBoundingClientRect();return b.width&&b.height};
        const u=document.querySelector('#board .unit')?.getBoundingClientRect();for(const e of document.querySelectorAll('#board small,#board .big,#board .set1')){const b=e.getBoundingClientRect();if(u&&vis(e)&&b.left<u.right-1&&b.right>u.left+1&&b.top<u.bottom-6&&b.bottom>u.top+6)out.push(h+' unit button covers '+e.textContent)}
        if(document.documentElement.scrollWidth>W)out.push(h+' wider than the screen '+document.documentElement.scrollWidth+(big?' big':''));
        for(const e of document.querySelectorAll('main button,main select,main summary,#tabs a,#board a,#board button,.chips span')){const b=e.getBoundingClientRect();if(vis(e)&&b.height<43.5)out.push(h+' small target '+e.textContent.slice(0,30)+' '+b.height)}
        for(const e of document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]),main textarea,main select'))if(vis(e)&&parseFloat(getComputedStyle(e).fontSize)<16)out.push(h+' small text in '+e.id);
        for(const e of document.querySelectorAll('main input:not([type=file]),main textarea,main select'))if(!e.labels?.length&&!e.ariaLabel)out.push(h+' no label '+e.id);
        for(const e of document.querySelectorAll('main button'))if(!e.textContent.trim()&&!e.ariaLabel)out.push(h+' unnamed button');
        const lum=s=>{const v=s.match(/[\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
        const bg=e=>{while(e){const s=getComputedStyle(e).backgroundColor;if(!/, 0\)$|transparent/.test(s))return s;e=e.parentElement}return 'rgb(255,255,255)'};
        for(const e of document.querySelectorAll('main *,#board *,#tabs a')){if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!vis(e)||e.closest('svg')||e.disabled||e.tagName==='OPTION')continue;const a=lum(getComputedStyle(e).color),b=lum(bg(e)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(r<4.5)out.push(h+' low contrast '+r.toFixed(1)+' '+e.textContent.trim().slice(0,25))}
        return out},[h,big]));
    }
  }
  A.deepEqual([...new Set(bad)],[]);
  await go('plan');await p.keyboard.press('Tab');A.notEqual(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');A.deepEqual(errors,[]);await c.close();
});
await Promise.all(jobs);
});
