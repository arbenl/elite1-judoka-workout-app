// A stand-in for the artifact database: same calls, last writer wins, live listeners.
// hold(): writes started while held are applied only when released, to replay slow networks.
// slowWrite, slowEcho: milliseconds until a write lands, and until listeners hear of it.
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
class FakeDb{
  constructor(){this.cols={};this.subs=[];this.held=null;this.fail=null;this.log=[];this.slowWrite=this.slowEcho=0}
  coll(name){return this.cols[name]=this.cols[name]||{}}
  hold(){this.held=[]}
  async release(){const h=this.held||[];this.held=null;for(const f of h)f();await tick()}
  emit(){for(const s of [...this.subs])s()}
  // One client's view. A client can be read-only, or offline (listeners silent).
  client({readOnly=false,name='c'}={}){
    const db=this,self={offline:false};
    const err=code=>Object.assign(new Error(code),{code});
    const snapDoc=(c,id)=>{const d=db.coll(c)[id];return {id,exists:d!==undefined,data:()=>clone(d),metadata:{fromCache:false}}};
    const guard=()=>{if(self.offline)throw err('unavailable');if(db.fail)throw err(db.fail)};
    const query=(c,f=[],ord=null,lim=1000)=>{
      const run=()=>{
        let ids=Object.keys(db.coll(c)).sort();
        const V=(id,k)=>db.coll(c)[id][k];
        for(const [k,op,v] of f)ids=ids.filter(id=>{const x=V(id,k);if(x===undefined)return false;return op==='=='?x===v:op==='>='?x>=v:op==='<'?x<v:(()=>{throw err('invalid_argument')})()});
        if(ord)ids.sort((a,b)=>{const x=V(a,ord[0]),y=V(b,ord[0]),d=x<y?-1:x>y?1:0;return ord[1]==='desc'?-d:d});
        return {docs:ids.slice(0,Math.min(lim,1000)).map(id=>snapDoc(c,id)),metadata:{fromCache:false}};
      };
      return {
        where:(k,op,v)=>query(c,f.concat([[k,op,v]]),ord,lim),orderBy:(k,d)=>query(c,f,[k,d],lim),limit:n=>query(c,f,ord,n),
        async get(){await tick();guard();return run()},
        onSnapshot(cb){return listen(()=>run(),cb)}
      };
    };
    const listen=(run,cb)=>{let last=null;const s=()=>{if(self.offline)return;const q=run(),k=JSON.stringify(q.docs?q.docs.map(d=>[d.id,d.data()]):[q.exists,q.data()]);if(k===last)return;last=k;after(db.slowEcho,()=>cb(q))};db.subs.push(s);s();return ()=>{db.subs=db.subs.filter(x=>x!==s)}};
    self.collection=c=>({...query(c),doc:id=>({id,
      async get(){await tick();guard();return snapDoc(c,id)},
      set(v){guard0();const val=clone(v);return new Promise((ok,no)=>{const f=()=>{try{guard();if(readOnly)throw err('invalid_argument');db.coll(c)[id]=val;db.log.push([name,c,id]);db.emit();ok()}catch(e){no(e)}};if(db.held&&!readOnly)db.held.push(f);else after(db.slowWrite,f)})},
      async delete(){await tick();guard();delete db.coll(c)[id];db.emit()},
      onSnapshot(cb){return listen(()=>snapDoc(c,id),cb)}
    })});
    const guard0=()=>{};
    self.back=()=>{self.offline=false;db.emit()};
    return self;
  }
}
const after=(ms,f)=>ms?setTimeout(f,ms):setImmediate(f);
const tick=()=>new Promise(r=>setImmediate(r));
const settle=async(ms=60)=>{await new Promise(r=>setTimeout(r,ms))};
class FakeLs{
  constructor(quota=Infinity){this.m={};this.quota=quota}
  getItem(k){return k in this.m?this.m[k]:null}
  setItem(k,v){v=String(v);const n=Object.entries(this.m).reduce((t,[a,b])=>t+(a===k?0:b.length),0)+v.length;if(n>this.quota)throw new Error('QuotaExceededError');this.m[k]=v}
  removeItem(k){delete this.m[k]}
}
module.exports={FakeDb,FakeLs,settle,tick,clone};
