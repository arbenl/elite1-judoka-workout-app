// Small moving figures that show how each exercise is done and which muscles work. No video and no
// pictures: a body in side or front view, drawn from a few key poses with one smooth curve through
// them. Limb lengths stay constant.
{
const TORSO=24,ARM=12,LEG=17,FLOOR=90,rad=Math.PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
// Two equal limb parts between a and b; side says to which side the joint bends.
function joint(a,b,len,side){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||.01,k=Math.min(1,2*len/d),e=[a[0]+dx*k,a[1]+dy*k],half=Math.min(d,2*len)/2,h=Math.sqrt(Math.max(0,len*len-half*half));
  return [[a[0]+dx/d*half+side*dy/d*h,a[1]+dy/d*half-side*dx/d*h],e];
}
/* ---------- side view ----------
   A pose: h hip, t torso angle from upright (forward is positive), f and f2 near and far ankle,
   a and a2 near and far hand; r and r2 hands relative to the shoulder. */
const shoulder=p=>add(p.h,[TORSO*Math.sin(p.t*rad),-TORSO*Math.cos(p.t*rad)]);
// A straight body from the feet to the shoulders at height sy.
function line(fx,fy,sy){const dy=fy-sy,dx=Math.sqrt(58*58-dy*dy),u=34/58,h=[fx+dx*u,fy-dy*u];return {h,t:Math.atan2(fx+dx-h[0],h[1]-sy)/rad,ln:[fx,fy,sy]}}
const st=(o={})=>({h:[50,54],t:0,f:[50,88],...o});
const sq=(o={})=>({h:[42,74],t:38,f:[50,88],...o});
const hang=(o={})=>({h:[50,57],t:0,a:[50,10],f:[45,89],...o});
const push=(sy,o={})=>{const l=line(10,86,sy);return {...l,f:[10,86],a:[63.5,88],...o}};
const back=(o={})=>({h:[55,84],t:-90,f:[89,85],...o});
const box=(x,y,w,h)=>`<rect class="g" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`,rail=(x,y)=>`<circle class="g" cx="${x}" cy="${y}" r="2.6"/>`;
const bench=box(20,66,42,4)+box(26,70,3,20)+box(54,70,3,20);
// Key times are percentages. A caption starts at its key and lasts to the next caption.
function timed(d,keys,opts={}){
  const marks=keys.filter(k=>k.length===3);
  return {...opts,d,p:keys.map(k=>k[1]),at:keys.map(k=>k[0]),
    parts:marks.map(([t,,name],i)=>({name,part:((marks[i+1]?.[0]??100)-t)/100}))};
}
const rack=[3.5,-5.2],press=st({r:rack}),dip=st({h:[48.5,58],r:rack}),
  pass=st({r:[8,-11.5]}),lock=st({r:[1,-24]});
const squat=(x,y,t)=>st({h:[x,y],t,n:-t*.32,r:[1-4*Math.cos(t*rad),-1-3*Math.sin(t*rad)]});
const ready=squat(50,54,11.5),half=squat(44.7,62,24),deep=squat(42,75,31.5);
// Hands below the shoulder follow a taut arm to the bar. In turnover use explicit targets.
const pull=(x,y,t,f=[50,88])=>({h:[x,y],t,f,a:[52.4,90]});
const floorPull=pull(36,68,64),knee=pull(37,58.5,64),pocket=pull(43,57,34),
  finish=pull(50,54,0),extend=pull(51,52,-3,[51,86]);
function olympic(hang,snatch){
  const start=hang?finish:floorPull,high=st({t:-4,a:[58,36]}),
    turn=st({t:-4,a:snatch?[57,19]:[56,29]}),
    meet=st({h:[48,57],t:4,n:-4,r:snatch?[2,-24]:rack}),
    catchPose=st({h:[45,63],t:10,n:-10,r:snatch?[3,-24]:rack}),stand=snatch?lock:press;
  return timed(3.8,[[0,start,hang?'Hinge':'Pull'],...(hang?[]:[[13,knee]]),[19,pocket,'Drive'],
    [27,extend,'Under'],[32,high],[37,turn],[42,meet,'Catch'],[47,catchPose],[50,catchPose,'Stand'],
    [60,stand],[65,stand,'Lower'],[73,turn],[79,high],[85,finish],
    ...(hang?[]:[[90,pocket],[94,knee]]),[100,start]],{w:'bar',pullBar:1});
}
const jumpPose=(x,y,t,r,fx,fy)=>({h:[x,y],t,n:-t*.35,r,f:[fx,fy]});
function jump(x,end,level,g='',drop=false){
  const vertical=x===end,rest=jumpPose(x,54,0,[1,23],x,88),
    load=jumpPose(x-6,67,40,[-15,16],x,88),land=jumpPose(end-6,level-19,32,[16,12],end,level),
    stood=jumpPose(end,level-34,0,[1,23],end,level),mid=(x+end)/2;
  const approach=drop?[[0,jumpPose(14,36,0,[1,23],14,70),'Step'],
    [5,{...jumpPose(17,37,3,[2,22],23,65),f2:[14,70]}],
    [10,{...jumpPose(21,39,5,[3,22],30,70),f2:[14,70]}],
    [15,{...jumpPose(31,43,10,[-2,23],38,76),f2:[29,66]}],
    [21,jumpPose(x-3,56,15,[-6,22],x,88),'Load']]:[[0,rest,'Load'],[10,rest]];
  return timed(drop?4:3.2,[...approach,[26,load,'Drive'],
    [38,jumpPose(x+(vertical?0:5),55,vertical?0:15,[18,9],x,88),'Fly'],
    [vertical?52:55,jumpPose(mid+(vertical?0:4),vertical?34:level-42,vertical?0:12,
      vertical?[2,-24]:[20,-8],mid,vertical?67:level-15)],
    [66,jumpPose(end-3,level-32,12,[16,4],end,level),'Land'],[73,land],
    [77,land,'Stand'],[92,stood],[100,stood]],{g,one:!vertical,level});
}
const dead=hang({h:[50,58],f:[45,88]}),set=hang({h:[50,56],f:[45,86],shrug:2}),
  draw=hang({h:[46,46],t:-8,n:8,f:[41,76],shrug:2}),
  chin=hang({h:[46,36],t:-7,n:7,f:[41,66],shrug:1});
const hike=st({h:[38,60],t:58,r:[-13,21],roll:36}),snap=st({r:[7,23],roll:12}),
  float=st({r:[24,2],roll:-74});
// The second half stride exchanges limbs exactly, including their tangents at the seam.
const stride=[
  [[56,88],[30,68],55.5,[-5,16],[14,5]],
  [[51,88],[33,63],57,[-4,15],[11,10]],
  [[46,88],[43,65],56.5,[5,16],[3,16]],
  [[40,88],[54,70],56,[13,9],[-3,16]],
  [[32,78],[60,80],53,[16,4],[-6,15]]
].map(([f,f2,y,r,r2])=>({h:[50,y],t:9,n:-9,f,f2,r,r2}));
// p poses, g fixed equipment, w what is held (bar, db, kb, ball, wheel), on where it sits, d seconds, k knee side, e elbow side
const SIDE={
  bs:timed(4,[[0,ready,'Down'],[21,half],[45,deep,'Hold'],[51,deep,'Up'],[64,half],[81,ready,''],[100,ready]],{w:'bar',on:'s',e:1}),
  boxsq:{p:[st({t:4,r:[-5,3]}),sq({h:[37,71],t:36,r:[-5,5]})],w:'bar',on:'s',g:box(20,73,22,17),e:1},
  fs:{p:[st({r:[3.4,-5.2]}),sq({h:[45,75],t:8,r:[4.2,-5.2]})],w:'bar',e:-1},
  goblet:{p:[st({r:[9,8]}),sq({h:[44,75],t:18,r:[8,8]})],w:'kb',e:-1},
  ohs:{p:[st({r:[1,-23.97]}),sq({h:[43,75],t:22,r:[-5,-23.47]})],w:'bar',swing:1},
  dl:timed(4,[[0,floorPull,'Pull'],[13,knee],[22,pocket],[31,finish,'Hold'],[43,finish,'Lower'],[59,pocket],[72,knee],[87,floorPull,'Set'],[100,floorPull]],{w:'bar',pullBar:1}),
  trap:{p:[{h:[42,67],t:42,a:[53,80],f:[50,88]},st({a:[51,56]})],w:'bar'},
  rdl:{p:[st({a:[53,56]}),{h:[40,57],t:72,a:[55,72],f:[50,88]}],w:'bar'},
  slrdl:{p:[st({r:[3,23]}),{h:[47,55],t:82,r:[-2,23],f:[50,88],f2:[14,50]}],w:'db',arc:'f'},
  backext:{p:[{h:[45,60],t:128,r:[8,8],f:[17.4,80.3]},{h:[45,60],t:55,r:[8,8],f:[17.4,80.3]}],g:box(38,64,14,5)+box(43,69,4,21)+box(10,84,12,3),e:-1},
  bn:{p:[{h:[58,62],t:-90,f:[74,88],a:[34,38]},{h:[58,62],t:-90,f:[74,88],a:[44,56]}],w:'bar',g:bench,k:1,e:-1},
  dbbench:{p:[{h:[58,62],t:-90,f:[74,88],a:[37,38]},{h:[58,62],t:-90,f:[74,88],a:[40,56]}],w:'db',g:bench,k:1,e:-1},
  floor:{p:[{h:[56,85],t:-90,f:[80,88],a:[34,61]},{h:[56,85],t:-90,f:[80,88],a:[42,75]}],w:'bar',e:-1},
  bss:{p:[{h:[50,56],t:6,f:[58,88],f2:[22,69],r:[1,23]},{h:[45,71],t:14,f:[58,88],f2:[22,69],r:[1,23]}],w:'db',g:box(12,71,20,4)+box(20,75,3,15),k2:1},
  revlunge:{p:[{h:[57,54],t:0,f:[58,88],r:[1,23]},{h:[43,70],t:6,f:[58,88],f2:[24,86],r:[1,23]}],w:'db'},
  stepup:{p:[{h:[45,55],t:10,f:[62,70],f2:[42,88],r:[1,23]},{h:[54,44],t:8,f:[62,70],f2:[44,74],r:[1,23]},{h:[62,37],t:0,f:[62,70],f2:[61,70],r:[1,23]}],w:'db',g:box(52,72,26,18)},
  powerclean:olympic(false,false),hangclean:olympic(true,false),
  powersnatch:olympic(false,true),hangsnatch:olympic(true,true),
  cleanpull:timed(3.5,[[0,floorPull,'Pull'],[15,knee],[25,pocket,'Drive'],[35,extend,'Lower'],
    [45,finish],[66,pocket],[77,knee],[92,floorPull,'Set'],[100,floorPull]],{w:'bar',pullBar:1}),
  pushpress:timed(3,[[0,press,'Dip'],[19,dip,'Drive'],[31,press,'Press'],[40,pass],[51,lock,'Hold'],
    [61,lock,'Lower'],[78,pass],[94,press],[100,press]],{w:'bar'}),
  dbpress:{p:[{h:[45,71],t:0,f:[27,87],f2:[60,88],r:[4,-4.6],r2:[3,20]},{h:[45,71],t:0,f:[27,87],f2:[60,88],r:[8,-11.5],r2:[3,20]},{h:[45,71],t:0,f:[27,87],f2:[60,88],r:[1,-23.97],r2:[3,20]}],w:'db',e:-1,k2:1},
  kbswing:timed(1.9,[[0,hike,'Snap'],[19,snap,'Float'],[38,float],[44,float,'Fall'],
    [69,{...snap,roll:-40},'Hinge'],[100,hike]],{w:'kb',swing:1}),
  boxjump:jump(28,70,68,box(56,70,30,20)),
  cmj:jump(50,50,88),
  broad:jump(18,80,88),
  depth:jump(43,78,66,box(4,72,20,18)+box(66,68,28,22),true),
  medball:{p:[{h:[42,58],t:-6,r:[-6,20],f:[52,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[20,2]}],w:'ball',d:2.4,one:1},
  pushup:{p:[push(64.2,{a:[61,88]}),push(80,{a:[61,88]})],toes:1,e:-1,d:2.6},
  plyopush:{p:[push(65),push(77),push(55,{a:[62,79]}),push(65)],e:-1,d:2.4,loop:1},
  pullup:timed(4,[[0,dead,'Set'],[9,set,'Pull'],[20,draw],[32,chin,'Hold'],[42,chin,'Lower'],
    [63,draw],[83,set],[92,dead],[100,dead]],{suspended:1,g:rail(50,8)}),
  negpull:{p:[hang({h:[48,41],a:[50,10],f:[40,71]}),hang()],g:rail(50,8),e:1,d:8.5,one:1},
  bandpull:{p:[hang({f:[50,88]}),hang({h:[49,41],a:[50,10],f:[50,73]})],g:rail(50,8),e:1,band:[50,8],bandTo:'f'},
  gichin:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({h:[48,48],a:[50,18],f:[40,78]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',e:1},
  towelhang:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({a:[50,18],h:[51,63],f:[44,87]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',d:3},
  girow:{p:[{...line(8,86,69),a:[62,46],f:[8,86]},{...line(8,86,55),a:[60,46],f:[8,86]}],g:rail(62,30)+'<path class="c" d="M62 30L61 50"/>',e:1},
  dbrow:{p:[{h:[38,58],t:72,r:[-2,23],r2:[8,19],f:[42,88],f2:[30,87]},{h:[38,58],t:72,r:[-15,9],r2:[8,19],f:[42,88],f2:[30,87]}],w:'db',g:box(60,70,28,4)+box(66,74,3,16)+box(80,74,3,16),e:-1},
  dips:{p:[{h:[50,51],t:4,a:[50,50],f:[38,76]},{h:[46,62],t:16,a:[50,50],f:[32,84]}],g:box(36,51,28,3)+box(38,54,3,36)+box(60,54,3,36),e:1,twin:1},


  plank:{p:[{...line(10,86,75),a:[78,87],f:[10,86]},{...line(10,86,74.4),a:[78,87],f:[10,86]}],e:-1,d:3},
  sideplank:{p:[{...line(12,86,75),a:[80,87],r2:[0,-23],f:[12,86]},{...line(12,86,74.2),a:[80,87],r2:[0,-23],f:[12,86]}],e:-1,d:3},
  copen:{p:[{h:[46,75],t:87,a:[82,87],f:[12.2,70],f2:[20,87],r2:[-14,8]},{h:[46,72.6],t:85,a:[82,87],f:[12.2,70],f2:[20,82],r2:[-14,8]}],g:box(6,74,27,4)+box(10,78,3,12),e:-1,d:3},
  hollow:{p:[back({a:[9,86]}),{h:[55,85],t:-78,f:[88,76.5],a:[10,72]}],d:3,arc:'n'},
  hollowrock:{p:[{h:[54,84],t:-92,f:[86,72],a:[8,82]},{h:[54,84],t:-68,f:[88,84],a:[13,64]}],d:1.8,arc:'n'},
  deadbug:{p:[{h:[58,84],t:-90,f:[78,66],f2:[78,66],a:[34,61],a2:[34,61]},{h:[58,84],t:-90,f:[91,82],f2:[78,66],a:[34,61],a2:[12,80]}],k:1,k2:1,d:2.6},
  vup:{p:[back({r:[-22,2]}),{h:[50,85],t:-32,f:[72,59],r:[20.7,-3.6]}],d:2.4,arc:'n',over:1},

  kneeraise:{p:[hang({f:[50,90]}),hang({h:[52,56],t:-8,f:[62,68]})],g:rail(50,8),d:2.2},
  legraise:{p:[hang({a:[50,6],h:[50,54],f:[50,88]}),hang({a:[50,6],h:[52,53],t:-10,f:[84.5,43]})],g:rail(50,6),d:2.4,arc:'n'},
  abwheel:{p:[{h:[34,72],t:62,f:[13,87],r:[8.6,22.3]},{h:[45,80],t:84,f:[13,87],r:[23.2,5.5]}],w:'wheel',k:1,d:2.8},
  carry:{p:[{h:[50,54],t:0,f:[60,86],f2:[40,86],r:[1,23],r2:[7,14]},{h:[50,53],t:0,f:[50,88],f2:[46,80],r:[1,23],r2:[0,14]},{h:[50,54],t:0,f:[40,86],f2:[60,86],r:[1,23],r2:[-7,14]},{h:[50,53],t:0,f:[46,80],f2:[50,88],r:[1,23],r2:[0,14]}],w:'db',loop:1,d:1.8},
  getup:{p:[{h:[60,85],t:-90,f:[80,87],f2:[93,87],r:[0,-23.9],a2:[30,88]},{h:[58,84],t:-52,f:[78,87],f2:[91,87],r:[0,-23.9],a2:[30,88]},{h:[52,76],t:-62,f:[76,88],f2:[84,86],r:[0,-23.9],a2:[27,88]},{h:[51,69],t:-40,f:[68,88],f2:[52,87],r:[0,-23.9],a2:[24,72]},{h:[48,71],t:0,f:[63,88],f2:[30,87],r:[0,-23.9],a2:[56,67]},{h:[52,54],t:0,f:[54,88],f2:[50,88],r:[0,-23.9],a2:[54,53]}],w:'kb',d:8,k:1,k2:1},
  neck:{p:[{h:[42,66],t:0,f:[60,88],r:[8,-9.5]},{h:[42,66],t:0,f:[60,88],r:[6.8,-10]}],g:box(30,69,20,21),e:-1,d:3},
  // running, cycling, sprinting
  run:{p:[...stride,...stride.map(({f,f2,r,r2,...p})=>({...p,f:f2,f2:f,r:r2,r2:r}))],loop:1,d:.82},
  hill:{p:[{h:[48,50],t:26,f:[62,72],f2:[28,80],r:[-9,14],r2:[14,2]},{h:[48,52],t:26,f:[48,84],f2:[42,70],r:[2,16],r2:[4,14]},{h:[48,50],t:26,f:[28,80],f2:[62,72],r:[14,2],r2:[-9,14]},{h:[48,52],t:26,f:[42,70],f2:[48,84],r:[4,14],r2:[2,16]}],loop:1,d:.8,floor:'<path class="l" d="M4 98L96 68"/>'},
  bike:{p:[{h:[40,55],t:16,f:[58,76],f2:[50,86],a:[66,42],a2:[60,44]},{h:[40,55],t:16,f:[62,81],f2:[46,81],a:[64,43],a2:[62,43]},{h:[40,55],t:16,f:[58,86],f2:[50,76],a:[60,44],a2:[66,42]},{h:[40,55],t:16,f:[46,81],f2:[62,81],a:[62,43],a2:[64,43]}],loop:1,d:1,g:'<circle class="o" cx="78" cy="74" r="14"/><path class="l" d="M54 81L78 74M54 81L42 60M36 60H46M62 81L66 42M54 81L48 90M78 88V90"/>'}
};
/* ---------- front view ---------- one side given, the other mirrored unless written out */
// c head, n neck, s shoulders half width, b belly end (hips centre), q hips half width; k knees, f feet, e elbows, a hands as [left,right]
const m=(x,y)=>[[50-x,y],[50+x,y]];
const sit=(o={})=>({c:[50,30],n:[50,38],s:9,b:[50,72],q:5,k:m(24,76),f:m(6,82),e:m(14,54),a:m(18,70),...o});
const up=(o={})=>({c:[50,17],n:[50,25],s:9,b:[50,54],q:5,k:m(7,71),f:m(7,88),...o});
const FRONT={
  butterfly:{p:[sit({k:m(27,70),f:m(4,84),a:m(4,80),e:m(12,62)}),sit({k:m(29,77),f:m(4,84),a:m(4,80),e:m(12,63)})],g0:box(33,78,34,11),d:3.2},
  butterflyPnf:{p:[sit({k:m(28,72),f:m(4,84),a:m(26,68),e:m(17,54)}),sit({k:m(30,80),f:m(4,84),a:m(28,76),e:m(18,58)})],d:3.2},
  butterflyLoad:{p:[sit({k:m(28,75),f:m(4,84),a:m(4,80),e:m(12,62)}),sit({k:m(30,81),f:m(4,84),a:m(4,80),e:m(12,63)})],g:'<rect class="g" x="25" y="67" width="12" height="5" rx="2"/><rect class="g" x="63" y="67" width="12" height="5" rx="2"/>',d:3.2},
  frog:{p:[{c:[50,45],n:[50,52],s:9,b:[50,64],q:6,k:m(29,87),f:m(37,79),e:m(12,82),a:m(6,89)},{c:[50,52],n:[50,59],s:9,b:[50,73],q:6,k:m(31,87),f:m(39,80),e:m(14,84),a:m(7,89)}],d:3.6},
  cossack:{p:[{c:[50,18],n:[50,26],s:9,b:[50,52],q:5,k:m(14,70),f:m(24,88),e:[[42,40],[58,40]],a:[[48,36],[52,36]]},{c:[32,38],n:[33,46],s:9,b:[32,70],q:5,k:[[18,64],[52,78]],f:[[26,88],[78,88]],e:[[26,58],[42,58]],a:[[34,54],[38,54]]}],d:2.8},
  wipers:{p:[sit({k:[[30,66],[60,66]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[14,82],[44,80]],f:[[30,88],[66,88]],a:m(20,86),e:m(16,64)}),sit({k:[[30,66],[60,66]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[56,80],[86,82]],f:[[34,88],[70,88]],a:m(20,86),e:m(16,64)})],loop:1,d:4},
  ninety:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,62)}),sit({c:[42,40],n:[43,48],k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:[[24,80],[48,82]],e:[[28,64],[54,66]]})],d:3.4},
  ninetySit:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,62)}),sit({c:[50,28],n:[50,36],k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,60)})],d:3.4},
  ninetySwitch:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(20,86),e:m(16,64)}),sit({k:[[34,64],[66,64]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[26,80],[76,82]],f:[[12,88],[50,88]],a:m(20,86),e:m(16,64)})],d:3.6},
  ninetyLift:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(6,56),e:m(14,52)}),sit({k:[[24,82],[74,76]],f:[[50,88],[90,74]],a:m(6,56),e:m(14,52)})],d:2.8},
  fireLog:{p:[sit({k:[[24,76],[76,76]],f:[[70,76],[28,84]],a:m(22,70),e:m(16,54)}),sit({c:[50,38],n:[50,46],k:[[24,78],[76,78]],f:[[70,78],[28,86]],a:m(18,80),e:m(18,62)})],d:3.4},
  halfLotus:{p:[sit({k:m(25,78),f:[[60,86],[42,86]],a:m(24,74),e:m(16,56)}),sit({k:m(27,80),f:[[62,70],[42,87]],a:m(25,76),e:m(16,56)})],g0:box(33,76,34,13),d:3.6},
  lotus:{p:[sit({k:m(26,78),f:[[62,70],[42,86]],a:m(24,74),e:m(16,56)}),sit({k:m(27,80),f:[[62,70],[38,71]],a:m(25,76),e:m(16,56)})],d:3.6},
  crossed:{p:[sit({k:m(25,78),f:[[58,86],[42,86]],a:m(23,74),e:m(16,56)}),sit({c:[50,28],n:[50,36.5],k:m(25,78),f:[[58,86],[42,86]],a:m(23,74),e:m(16,55)})],d:4},
  pallof:{p:[up({f:m(10,88),k:m(9,71),e:m(14,42),a:m(2,36)}),up({f:m(10,88),k:m(9,71),e:m(7,38),a:m(2,36)})],pull:[-4,36],g0:box(-7,16,3,74),fist:[3,6],d:3},
  facepull:{p:[up({e:m(12,42),a:m(5,36)}),up({e:m(19,33),a:m(31,32)})],band:1,d:2.2},
  landmine:{p:[up({b:[47,54],f:m(12,88),k:m(9,72),e:[[32,44],[46,46]],a:[[30,54],[35,54]]}),up({f:m(12,88),k:m(9,72),e:[[41,26],[59,26]],a:[[48,20],[52,20]]}),up({b:[53,54],f:m(12,88),k:m(9,72),e:[[54,46],[68,44]],a:[[65,54],[70,54]]})],rod:[50,96],d:2.8},
  russian:{p:[sit({k:m(8,64),f:m(7,82),e:[[32,54],[44,58]],a:[[26,68],[31,68]]}),sit({k:m(8,64),f:m(7,82),e:[[56,58],[68,54]],a:[[69,68],[74,68]]})],ball:1,d:1.6},
  pigeon:{p:[{c:[50,14],n:[50,22],s:9,b:[50,56],q:5,k:[[28,64],[57,75]],f:[[66,64],[60,89]],e:m(16,42),a:m(20,60)},{c:[50,33],n:[50,41],s:10,b:[50,56],q:5,k:[[28,64],[57,75]],f:[[66,64],[60,89]],e:m(21,52),a:m(13,63)}],g0:box(18,66,62,5)+box(22,71,3,19)+box(74,71,3,19),d:3.6},
  squatTurn:{p:[{c:[50,40],n:[50,47],s:9,b:[50,74],q:5,k:m(21,64),f:m(16,88),e:m(12,64),a:m(8,84)},{c:[52,41],n:[51,48],s:9,b:[50,74],q:5,k:m(21,64),f:m(16,88),e:[[40,66],[70,34]],a:[[42,86],[76,18]]}],d:3}
};
/* mobility drills that read best from the side */
Object.assign(SIDE,{
  figure4:{p:[{h:[54,84],t:-90,f:[78,82],f2:[66,66],a:[58,66]},{h:[54,84],t:-88,f:[70,62],f2:[60,58],a:[58,66]}],k:1,k2:1,e:-1,d:3.4},

  seiza:{p:[{h:[36,80],t:4,f:[34,88],r:[14,20]},{h:[36,80],t:0,f:[34,88],r:[14,20]}],kneel:1,g:box(26,82,14,7),d:3.6},
  hero:{p:[{h:[36,84],t:4,f:[30,89],r:[14,20]},{h:[36,84],t:0,f:[30,89],r:[14,20]}],kneel:1,d:3.6},
  ankleLift:{p:[{h:[34,79],t:0,f:[32,88],r:[14,18]},{h:[32,77],t:-10,f:[32,88],a:[24,88]}],kneel:1,lift:1,d:3},
  ankleWall:{p:[{h:[48,70],t:4,f:[62,88],f2:[31,87],a:[74,50]},{h:[57,71],t:2,f:[62,88],f2:[33,87],a:[77,52]}],g:'<path class="l" d="M79 18V90"/>',k2:1,d:2.6},
  deepSquat:{p:[{h:[42,77],t:26,f:[50,88],r:[17,12]},{h:[42,78],t:16,f:[50,88],r:[17,10]}],e:-1,d:3.6}
});
// The mobility ladders of library.js, in their order.
const DRILL={hip:['figure4','ninetySit','ninety','pigeon','fireLog','halfLotus','lotus'],groin:['butterfly','butterflyPnf','frog','cossack','butterflyLoad'],knee:['wipers','ninetySwitch','seiza','ninetyLift','hero'],ankle:['ankleWall','deepSquat','ankleLift','squatTurn','crossed']};

/* ---------- which muscles work ---------- */
const NAME={quad:'front thighs',ham:'back thighs',glute:'glutes',calf:'calves',groin:'inner thighs',chest:'chest',abs:'abs',side:'side trunk',lat:'upper back',low:'lower back',delt:'shoulders',bi:'biceps',tri:'triceps',fore:'grip and forearms',neck:'neck',hip:'hips'};
const WORK={bs:'quad glute low',boxsq:'quad glute ham',fs:'quad glute lat',goblet:'quad glute abs',ohs:'quad glute delt',dl:'ham glute low lat',trap:'quad glute ham',rdl:'ham glute low',slrdl:'ham glute',backext:'low glute ham',bn:'chest tri delt',dbbench:'chest tri delt',floor:'tri chest',bss:'quad glute',revlunge:'quad glute',stepup:'quad glute',powerclean:'glute ham lat calf',hangclean:'glute ham lat',cleanpull:'glute ham lat',powersnatch:'glute ham lat delt',hangsnatch:'glute ham lat delt',pushpress:'delt tri quad',dbpress:'delt tri abs',kbswing:'glute ham low',boxjump:'quad glute calf',cmj:'quad glute calf',broad:'glute quad calf',depth:'quad calf glute',medball:'side hip',pushup:'chest tri abs',plyopush:'chest tri delt',pullup:'lat bi',negpull:'lat bi',bandpull:'lat bi',gichin:'lat bi fore',towelhang:'fore lat',girow:'lat bi fore',dbrow:'lat bi',dips:'tri chest',facepull:'delt lat',pallof:'side abs',landmine:'side delt',plank:'abs',sideplank:'side',copen:'groin side',hollow:'abs quad',hollowrock:'abs quad',deadbug:'abs',vup:'abs quad',russian:'side abs',kneeraise:'abs fore',legraise:'abs fore',abwheel:'abs lat',carry:'fore side',getup:'delt abs glute',neck:'neck',run:'quad ham calf',hill:'glute quad calf',bike:'quad glute',
  figure4:'hip',ninetySit:'hip',ninety:'hip',pigeon:'hip',fireLog:'hip',halfLotus:'hip',lotus:'hip',butterfly:'groin',butterflyPnf:'groin',butterflyLoad:'groin',frog:'groin',cossack:'groin',wipers:'hip',ninetySwitch:'hip',ninetyLift:'hip',seiza:'quad',hero:'quad',ankleWall:'calf',deepSquat:'calf groin',ankleLift:'quad',squatTurn:'groin lat',crossed:'hip'};
const muscles=id=>(WORK[id]||'').split(' ').filter(Boolean).map(k=>NAME[k]);

/* ---------- movement ---------- */
// One curve through all values that never overshoots: speed changes gently, and it rests at the ends.
function curve(T,V,round,t){
  const n=T.length,slope=i=>(V[i+1]-V[i])/(T[i+1]-T[i]);
  let i=0;while(i<n-2&&t>T[i+1])i++;
  const tan=k=>{
    if(!round&&(k===0||k===n-1))return 0;
    const a=k===0?slope(n-2):slope(k-1),b=k===n-1?slope(0):slope(k);
    return a*b<=0?0:2*a*b/(a+b);
  };
  const w=T[i+1]-T[i],u=Math.min(1,Math.max(0,(t-T[i])/w)),u2=u*u,u3=u2*u;
  return (2*u3-3*u2+1)*V[i]+(u3-2*u2+u)*w*tan(i)+(3*u2-2*u3)*V[i+1]+(u3-u2)*w*tan(i+1);
}
// Applies the curve to every number inside a pose.
function compile(P,fn){
  if(typeof P[0]==='number')return fn(P);
  const array=Array.isArray(P[0]),keys=Object.keys(P[0]),read=keys.map(k=>compile(P.map(p=>p[k]),fn));
  return u=>{
    const out=array?[]:{};
    for(let i=0;i<keys.length;i++)out[keys[i]]=read[i](u);
    return out;
  };
}
// There and back, round in a circle, or once with a rest and a fade. A weight goes down slowly,
// rests, comes up with force and rests again; a stretch sinks in, is held, and lets go.
function beats(o,P){
  const n=P.length,down=loadY(o,o.p[0])<loadY(o,o.p[n-1])-.5;
  let [go,far,back,home]=down?[1.8,.4,1.2,.8]:[1.2,.6,1.8,.6];
  if(o.hold)[go,far,back,home]=[2,2.5,1.2,.3];
  const T=[0],S=[P[0]],put=(t,p)=>{T.push(T.at(-1)+t);S.push(p)};
  for(let i=1;i<n;i++)put(go/(n-1),P[i]);
  put(far,P[n-1]);for(let i=n-2;i>=0;i--)put(back/(n-1),P[i]);put(home,P[0]);
  const names=o.called||(o.hold?['Sink in','Hold','Ease out','']:down?['Down','Hold','Up','']:n>2&&o.w==='bar'?['Pull','Catch','Lower','']:['Up','Hold','Down','']),all=go+far+back+home;
  return {T,S,parts:names.length?[go,far,back,home].map((t,i)=>({name:names[i],part:t/all})):[]};
}
// Where up and down say nothing: what the parts are called, or none for a position that is held.
const back4=(...n)=>[...n,''],CALLED={vup:back4('Up','Hold','Down'),abwheel:back4('Roll out','Hold','Pull in'),deadbug:back4('Reach','Hold','Return'),pallof:back4('Press out','Hold','Return'),facepull:back4('Pull','Hold','Return'),
  plank:[],sideplank:[],copen:[],hollow:[],hollowrock:[],neck:[],towelhang:[],russian:[],landmine:[],getup:[]};
// The height that decides what is down and what is up: of the weight, or else of the body.
function loadY(o,p){
  if(p.c)return p.c[1];
  if(!o.w||o.on==='s')return p.ln?p.ln[2]:p.h[1];
  return p.a?p.a[1]:shoulder(p)[1]+(p.r?.[1]??23);
}
// The movement as a curve through its poses: moment(u) is the pose at u, from 0 to 1.
function score(o,P){
  let T=[],S=[],parts=[];const put=(t,p)=>{T.push(t);S.push(p)};
  if(o.loop||o.one)P.forEach((p,i)=>put(i,p));
  if(o.loop)put(P.length,P[0]);
  else if(o.at){T=o.at;S=P;parts=o.parts}
  else if(o.one)put(P.length-.3,P.at(-1));
  else ({T,S,parts}=beats(o,P));
  const end=T.at(-1);
  return {parts,moment:compile(S,V=>u=>curve(T,V,!!o.loop,end*u)),when:i=>Math.min(1,T[Math.min(i,T.length-1)]/end)};
}
const SHOTS=48,shots=f=>Array.from({length:SHOTS+1},(_,i)=>f(i/SHOTS));
// The values that move: hands given from the shoulder stay with it, legs that swing do so around the hip.
function channels(o){
  const all=(k)=>o.p.every(p=>p[k]),near=o.p.every(p=>!p.a),far=o.p.every(p=>p.r2),flat=all('ln'),last={};
  const swing=(key,h,f)=>{const v=[f[0]-h[0],f[1]-h[1]];let g=Math.atan2(v[1],v[0]);if(last[key]!==undefined){while(g-last[key]>Math.PI)g-=2*Math.PI;while(last[key]-g>Math.PI)g+=2*Math.PI}last[key]=g;return [Math.hypot(...v),g]};
  // Arms swing in an arc past the front of the body, never behind it or through the shoulder.
  // A weight travels in a straight line.
  const reach=v=>{if(o.w&&o.w!=='wheel'&&!o.swing)return v;const g=Math.atan2(v[1],v[0]);return [Math.hypot(...v),o.over?(g>0?g-2*Math.PI:g):g<-2.4?g+2*Math.PI:g]};
  const reachY=(s,x)=>s[1]+Math.sqrt(Math.max(0,4*ARM*ARM-(x-s[0])**2));
  const P=o.p.map(p=>{
    const f=p.f||[50,88],f2=p.f2||f,s=shoulder(p),hand=p.a||add(s,p.r||[1,23]),c={n:p.n||0,x:p.x||[0,0],a:near?reach(p.r||[1,23]):hand};
    if(o.pullBar)c.a=[hand[0],Math.max(0,reachY(s,hand[0])-hand[1])];
    if(o.at){c.shrug=p.shrug||0;c.roll=p.roll||0}
    if(flat)c.ln=p.ln;else{c.h=p.h;c.t=p.t}
    c.a2=far?reach(p.r2):p.a2||(p.r2?add(s,p.r2):hand);
    c.f=o.arc==='n'?swing('f',p.h,f):f;c.f2=o.arc?swing('f2',p.h,f2):f2;
    return c;
  });
  const own=o.p.some(p=>p.a2||p.r2),turn=(h,v)=>[h[0]+v[0]*Math.cos(v[1]),h[1]+v[0]*Math.sin(v[1])];
  return {P,back(c){
    const q={...c,...(flat?line(...c.ln):{})},s=shoulder(q);
    const arm=o.w&&o.w!=='wheel'&&!o.swing?add:turn;q.a=near?arm(s,c.a):c.a;q.a2=!own?q.a:far?arm(s,c.a2):c.a2;
    if(o.pullBar)q.a=q.a2=[c.a[0],reachY(s,c.a[0])-c.a[1]];
    if(o.arc==='n')q.f=turn(q.h,c.f);if(o.arc)q.f2=turn(q.h,c.f2);
    return q;
  }};
}

/* ---------- drawing ---------- */
const ease=t=>t*t*(3-2*t),N=v=>v.map(q=>+q.toFixed(2)).join(' ');
const between=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
// A stretch of the limb a-b, moved sideways by off; side is where its joint points.
function strip(a,b,u,v,off,side){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,o=[side*dy/l*off,-side*dx/l*off];return [add(between(a,b,u),o),add(between(a,b,v),o)]}
function sideFrame(o,p){
  const s=shoulder(p),k=o.k??1,k2=o.k2??k,e=o.e??-1,dir=g=>[Math.sin(g*rad),-Math.cos(g*rad)],neck=dir(p.t+p.n);
  let kn,an,kn2,an2;
  if(o.kneel){ // knees on the floor in front, shins under the body
    const up=o.lift?Math.max(0,(p.t*-1)*.5):0;
    kn=kn2=[p.h[0]+15.5,FLOOR-2-up];an=an2=p.f;
  }else{[kn,an]=joint(p.h,p.f,LEG,k);[kn2,an2]=joint(p.h,p.f2,LEG,k2)}
  if(p.shrug)s[1]=Math.min(34,s[1]+p.shrug);
  const [el,ha]=joint(s,p.a,ARM,e),[el2,ha2]=joint(s,p.a2,ARM,e);
  // The foot points to the front of the shin, and turns flat as it comes down to the floor.
  const toe=(a,b,side)=>{
    const dx=a[0]-b[0],dy=a[1]-b[1],l=Math.hypot(dx,dy)||1;
    if(o.toes)return add(a,[1.6,4]);
    if(o.pullBar)return [54.8,89.44]; // pivot on the ball of the foot
    const floor=o.level??88,w=ease(clamp((a[1]-floor+12)/10))*(o.level?1:ease(clamp((dy/l-.3)/.45)));
    return [a[0]+4.8*(side*dy/l*(1-w)+w),Math.min(FLOOR,a[1]+4.8*(-side*dx/l*(1-w)+.3*w))];
  };
  const up=dir(p.t),fr=[Math.cos(p.t*rad),Math.sin(p.t*rad)],at=(u,v)=>[p.h[0]+up[0]*u+fr[0]*v,p.h[1]+up[1]*u+fr[1]*v];
  const M={quad:strip(p.h,kn,.18,.86,1.5,k),ham:strip(p.h,kn,.22,.86,-1.7,k),groin:strip(p.h,kn,.12,.88,0,k),hip:[at(-.5,-2.2),at(2,-1.6)],glute:[at(-.8,-2.6),at(3,-2.4)],calf:strip(kn,an,.12,.52,-1.2,k),chest:[at(15.5,3.2),at(20,2.9)],abs:[at(4.5,2.6),at(12.5,2.9)],side:[at(5,.4),at(14,.4)],lat:[at(11.5,-2.8),at(20,-2.8)],low:[at(4,-2.6),at(10,-2.6)],delt:strip(s,el,0,.22,.4,e),bi:strip(s,el,.32,.88,-1,e),tri:strip(s,el,.3,.88,1,e),fore:strip(el,ha,.08,.78,0,e),neck:[add(s,[neck[0]*2.5,neck[1]*2.5]),add(s,[neck[0]*5,neck[1]*5])]};
  return {M,head:add(s,[neck[0]*10.6,neck[1]*10.6]),neck:[s,add(s,[neck[0]*6,neck[1]*6])],trunk:[at(-1,-3),at(9,-2.4),at(20,-3.6),at(24.5,-1.4),at(24.5,1.6),at(19,4),at(9,2.9),at(-1,2.6)],thigh:[p.h,kn],shin:[kn,an],foot:o.kneel?[an,add(an,[-3,.6])]:[an,toe(an,kn,k)],thigh2:[p.h,kn2],shin2:[kn2,an2],foot2:o.kneel?[an2,add(an2,[-3,.6])]:[an2,toe(an2,kn2,k2)],arm:[s,el],hand:[el,ha],arm2:[s,el2],hand2:[el2,ha2],belt:[at(3,-3.8),at(3,3.7)],held:o.on==='s'?add(s,[-4*Math.cos(p.t*rad)+1,-1-3*Math.sin(p.t*rad)]):o.w==='ball'?add(ha,p.x):ha,s,ha,ha2,f:an};
}
const r1=v=>Math.round(v*100)/100,N1=p=>r1(p[0])+' '+r1(p[1]),pts=a=>a.map(N1).join(' '),same=v=>v.every(x=>x===v[0]);
// While a figure is built, everything that moves notes here how its attribute follows from the pose.
// The page then only sets those attributes, once for every picture the screen shows.
let live=[];
function follow(list,todo){
  const now=[],marks=[];
  for(const [name,f] of todo){
    const v=list.map((p,i)=>f(p,i/Math.max(1,list.length-1)));now.push(`${name}="${v[0]}"`);
    if(!same(v)){marks.push(live.length);live.push([name,f])}
  }
  return now.join(' ')+(marks.length?` data-u="${marks.join(' ')}"`:'');
}
const anim=(tag,cls,list,f)=>`<${tag} class="${cls}" ${follow(list,[['points',p=>pts(f(p))]])}/>`;
// A soft closed outline: the points pull the curve, and it runs through the middles between them.
function soft(p){
  let a=p.at(-1),d='M'+r1((a[0]+p[0][0])/2)+' '+r1((a[1]+p[0][1])/2);
  for(let i=0;i<p.length;i++){
    a=p[i];const b=p[(i+1)%p.length];
    d+='Q'+N1(a)+' '+r1((a[0]+b[0])/2)+' '+r1((a[1]+b[1])/2);
  }
  return d+'Z';
}
const flow=(cls,list,f)=>`<path class="${cls}" ${follow(list,[['d',p=>soft(f(p))]])}/>`;
const bend=(cls,list,f)=>`<path class="${cls}" ${follow(list,[['d',p=>{const [a,c,b]=f(p);return `M${N1(a)}Q${N1(c)} ${N1(b)}`}]])}/>`;
// Something rigid that travels.
const carried=(list,f,x)=>`<g ${follow(list,[['transform',p=>`translate(${N1(f(p))})`]])}>${x}</g>`;
const seconds=o=>{
  if(o.at)return o.d;
  if(o.hold)return 6;
  if(!o.d)return o.loop||o.one?2.4:4.2;
  return +(o.d*(o.loop||o.one?1:1.3)).toFixed(2);
};
/* ---------- the camera ---------- three quarters from the front, or from behind when the back does the work */
const YAW=30*rad,PITCH=10*rad,CY=Math.cos(YAW),SY=Math.sin(YAW),CP=Math.cos(PITCH),SP=Math.sin(PITCH);
// x forward, y down, z towards the viewer's side of the body
const eye=dir=>(p,z=0)=>[50+(p[0]-50)*CY-dir*z*SY,FLOOR+(p[1]-FLOOR)*CP+(dir*(p[0]-50)*SY+z*CY)*SP];
const BACK=['lat','low','glute','ham'];
function facing(work){
  const n=work.reduce((t,k,i)=>t+(BACK.includes(k)?1:-1)*(i?1:2),0);
  return n>0?-1:1;
}
/* ---------- body parts ---------- */
const over=s=>`<!--o-->${s}<!--/o-->`;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function sculpt(a,b,prof,side=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=side*dy/l,ny=-side*dx/l;
  const pt=(u,w)=>[a[0]+dx*u+nx*w,a[1]+dy*u+ny*w];
  return [pt(-.04,0),...prof.map(([u,f])=>pt(u,f)),pt(1.04,0),...prof.slice().reverse().map(([u,,k])=>pt(u,-k))];
}
function cuff(a,b,u1,wf0,wb0,wf1,wb1,side=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=side*dy/l,ny=-side*dx/l;
  const pt=(u,w)=>[a[0]+dx*u+nx*w,a[1]+dy*u+ny*w];
  return [pt(-.02,wf0),pt(u1*.5,(wf0+wf1)*.52),pt(u1,wf1),pt(u1*.99,0),pt(u1,-wb1),pt(u1*.5,-(wb0+wb1)*.52),pt(-.02,-wb0)];
}
function openSoft(p){
  let d='M'+N1(p[0]);
  for(let i=1;i<p.length-1;i++)d+='Q'+N1(p[i])+' '+N1(i<p.length-2?between(p[i],p[i+1],.5):p[i+1]);
  return d;
}
const lineB=(cls,list,f)=>`<path class="${cls}" ${follow(list,[['d',p=>openSoft(f(p))]])}/>`;
function footShape(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dy/l,uy=-dx/l,sc=clamp(l/3.8,.72,1.05);
  const pt=(u,v)=>[a[0]+dx*u+ux*v*sc,a[1]+dy*u+uy*v*sc];
  return [pt(-.28,1.35),pt(-.52,-.35),pt(-.38,-1.75),pt(.42,-1.15),pt(1.06,-.45),pt(1.22,.45),pt(.48,1.45)];
}
function footSole(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dy/l,uy=-dx/l,sc=clamp(l/3.8,.72,1.05);
  const pt=(u,v)=>[a[0]+dx*u+ux*v*sc,a[1]+dy*u+uy*v*sc];
  return [pt(-.36,-1.45),pt(.42,-.92),pt(1.06,-.28)];
}
function forearmHand(a,b,side,clench){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=side*dy/l,ny=-side*dx/l,tx=dx/l,ty=dy/l,s=Math.min(1,l/7);
  const pt=(u,w)=>[a[0]+dx*u+nx*w,a[1]+dy*u+ny*w],hp=(o,w)=>[b[0]+tx*o*s+nx*w,b[1]+ty*o*s+ny*w];
  const h=clench
    ?[hp(-.6,1.6),hp(.8,1.7),hp(1.7,.6),hp(1.6,-1.1),hp(.2,-1.55),hp(-1.1,-1.1)]
    :[hp(-.7,1.85),hp(.2,2.1),hp(.9,1.25),hp(2.5,1.05),hp(3.2,.1),hp(2.3,-1.05),hp(.4,-1.25),hp(-1.1,-1.05)];
  return [pt(-.04,0),pt(.05,1.85),pt(.25,2.35),pt(.68,1.15),...h,pt(.68,-1.1),pt(.25,-2.05),pt(.05,-1.75)];
}
function headShape(s,h,see){
  const dx=h[0]-s[0],dy=h[1]-s[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,fx=-uy,fy=ux;
  const pt=(u,f)=>see([h[0]+ux*u+fx*f,h[1]+uy*u+fy*f]);
  return [pt(5,-.2),pt(3.4,3.4),pt(-.2,3.9),pt(-4.1,3),pt(-4.7,.2),pt(-3.5,-2.7),pt(.5,-3.9),pt(3.8,-3.1)];
}
function frontHead(n,c){
  const dx=c[0]-n[0],dy=c[1]-n[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,rx=-uy,ry=ux;
  const pt=(u,r)=>[c[0]+ux*u+rx*r,c[1]+uy*u+ry*r];
  return [pt(4.8,0),pt(3.4,3.5),pt(.2,3.9),pt(-2.8,2.9),pt(-4.7,0),pt(-2.8,-2.9),pt(.2,-3.9),pt(3.4,-3.5)];
}
function frontFoot(k,f,i){
  const dx=f[0]-k[0],dy=f[1]-k[1],l=Math.hypot(dx,dy)||1,sx=dx/l,sy=dy/l,out=i?1:-1;
  const w=ease(clamp((sy-.55)/.25)),tx=sx*(1-w)+out*.88*w,ty=sy*(1-w)+.48*w,tl=Math.hypot(tx,ty)||1;
  const ux=tx/tl,uy=ty/tl,nx=-uy*out,ny=ux*out,pt=(a,b)=>[f[0]+ux*a+nx*b,f[1]+uy*a+ny*b];
  return [pt(-1.3,1),pt(-1.6,-.6),pt(.6,-1.2),pt(2.8,-.7),pt(3.3,.4),pt(1.5,1.2)];
}
function jointArc(a,j,b,side,r=2){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,tx=dx/l,ty=dy/l,nx=side*dy/l,ny=-side*dx/l;
  return [[j[0]-tx*1.8+nx*r*.55,j[1]-ty*1.8+ny*r*.55],[j[0]+nx*r*1.05,j[1]+ny*r*1.05],[j[0]+tx*1.8+nx*r*.55,j[1]+ty*1.8+ny*r*.55]];
}
const spindle=(a,b,r,peak=.32)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
  const pt=(u,w)=>[a[0]+dx*u+nx*w,a[1]+dy*u+ny*w],p2=Math.min(.78,peak+.34);
  return [a,pt(peak,r*1.18),pt(p2,r*.88),b,pt(p2,-r*.88),pt(peak,-r*1.18)];
};
// A body of dark glass with a lit edge. Shapes of one depth share one outline: drawn wide in the light of
// the edge, less wide in its afterglow, and as they are in the dark of the glass.
function layer(x,cls=''){
  const top=[],base=x.replace(/<!--o-->([\s\S]*?)<!--\/o-->/g,(_,s)=>(top.push(s),'')),d=cls==='dim';
  return `<g class="${cls}"><g class="rim" style="--p:url(#${d?'rd':'r'}§)">${base}</g><g class="mid">${base}</g>${d?'':`<g class="deep">${base}</g>`}<g class="in" style="--p:url(#${d?'gd':'g'}§)">${base}</g>${top.length?`<g class="ov">${top.join('')}</g>`:''}</g>`;
}
function paints(y0,y1){
  const L3=(id,x1,x2,a,b,c)=>`<linearGradient id="${id}§" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${r1(y0)}" x2="${x2}" y2="${r1(y1)}"><stop offset="0" class="${a}"/><stop offset=".52" class="${b}"/><stop offset="1" class="${c}"/></linearGradient>`;
  const L2=(id,x1,x2,a,b)=>`<linearGradient id="${id}§" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${r1(y0)}" x2="${x2}" y2="${r1(y1)}"><stop offset="0" class="${a}"/><stop offset="1" class="${b}"/></linearGradient>`;
  const pl=`<linearGradient id="pl§" x1=".15" y1=".1" x2=".85" y2=".92"><stop offset="0" class="sp1"/><stop offset=".55" class="sp2"/><stop offset="1" class="sp3"/></linearGradient>`;
  const sh=`<radialGradient id="sh§"><stop offset="0" class="sh1"/><stop offset=".58" class="sh2"/><stop offset="1" class="sh3"/></radialGradient>`;
  return `<defs>${L3('g',24,74,'s1','s1m','s2')}${L2('gd',24,74,'sd1','sd2')}${L3('r',22,74,'s3','s3m','s4')}${L2('rd',22,74,'sr1','sr2')}${L3('m',26,72,'s5','s5m','s6')}${L2('shrt',26,72,'sq1','sq2')}${L3('gi',26,70,'gi1','gi2','gi3')}${L3('belt',28,72,'zb1','zb2','zb3')}${pl}${sh}</defs>`;
}
// How hard the muscle works in each picture: with the weight on its way up, or deep in a stretch.
function effort(o,F,at){
  if(o.loop)return F.map(()=>1);
  const y=F.map(at);
  if(o.hold){const far=F.map((_,i)=>Math.hypot(...y[i].map((v,k)=>v-y[0][k]))),top=Math.max(...far)||1;return far.map(v=>.6+.4*v/top)}
  const up=y.map((v,i)=>Math.max(0,(y[Math.max(0,i-1)][1]-y[Math.min(y.length-1,i+1)][1]))),top=Math.max(...up);
  if(top<.15)return F.map(()=>1);
  const raw=up.map(v=>v/top);
  return raw.map((_,i)=>{
    let sum=0;for(let k=-2;k<=2;k++)sum+=raw[clamp(i+k,0,raw.length-1)];
    const brake=o.level?clamp((F[i].h[1]-F[i].f[1]+32)/13):0;
    return .76+.24*Math.max(brake,Math.min(1,sum/4));
  });
}
function glow(x,F,e){
  if(!x)return '';
  const at=u=>{const q=u*(e.length-1),i=Math.min(e.length-2,Math.floor(q));return e.length<2?1:+((e[i]+(e[i+1]-e[i])*(q-i))).toFixed(3)};
  return `<g class="gl" fill="url(#m§)" stroke="url(#m§)" ${F.length<2?'':follow(F,[['opacity',(_,u)=>at(u)]])}>${x}</g>`;
}
/* ---------- equipment ---------- */
const disc=(r,off,dir)=>Array.from({length:20},(_,i)=>{const g=i*Math.PI/10,x=r*Math.cos(g),y=r*Math.sin(g);return [off[0]+x*CY,off[1]+y*CP+dir*x*SY*SP]});
const poly=(c,p)=>`<polygon class="${c}" points="${pts(p)}"/>`;
const away=(z,dir)=>[-dir*z*SY,z*CY*SP];
// A round weight on the bar with its thickness, seen from outside.
const plate=(r,z,w,dir)=>poly('p1',disc(r,away(z,dir),dir))+poly('p2',disc(r-.25,away(z+w,dir),dir)).replace('<polygon ','<polygon style="fill:url(#pl§)" ')+(r>4?poly('pring',disc(r*.64,away(z+w,dir),dir)):'')+poly('hub',disc(r>4?1.65:1.15,away(z+w,dir),dir))+(r>4?poly('bore',disc(.65,away(z+w,dir),dir)):'');
const shaft=(z,dir)=>{const a=away(-z,dir),b=away(z,dir);return `<path class="vbar" d="M${N1(a)}L${N1(b)}"/>`};
const bell=dir=>shaft(3.4,dir)+plate(2.7,-4.3,1.7,dir)+plate(2.7,2.5,1.7,dir);
function solid(x,y,w,h,dir,see,twin){
  const thin=w<=4,z=thin?1.1:h>10?10:7.5,at=[];
  if(thin)at.push(-6.5,6.5);else if(twin)at.push(-9.5,9.5);else at.push(0);
  const half=twin&&!thin?1.2:z,side=dir>0?x+w:x;
  return at.map(c=>poly('face',[see([x,y],c+half),see([x+w,y],c+half),see([x+w,y+h],c+half),see([x,y+h],c+half)])+poly('face',[see([side,y],c+half),see([side,y],c-half),see([side,y+h],c-half),see([side,y+h],c+half)])+(thin?'':poly('top',[see([x,y],c+half),see([x+w,y],c+half),see([x+w,y],c-half),see([x,y],c-half)]))).join('');
}
// Equipment is written down flat, as seen from the side, and gets its depth here.
function furniture(g,dir,see,seen,twin){
  const keep=(...p)=>{seen.push(...p);return p};
  return g.replace(/<rect class="g" x="(-?[\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*>/g,(_,...v)=>{const [x,y,w,h]=v.slice(0,4).map(Number);keep(see([x,y],8),see([x+w,y],-8),see([x+w,y+h],8),see([x,y+h],8));return solid(x,y,w,h,dir,see,twin)})
    .replace(/<circle class="g" cx="([\d.]+)" cy="([\d.]+)"[^>]*>/g,(_,x,y)=>{const [a,b]=keep(see([+x,+y],-17),see([+x,+y],17));return `<path class="rod" d="M${N1(a)}L${N1(b)}"/>`})
    .replace(/<circle class="o" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g,(_,x,y,r)=>{const c=see([+x,+y]);keep([c[0]+ +r,c[1]]);return poly('o',disc(+r,c,dir))})
    .replace(/<path class="([lc])" d="([^"]+)"\/>/g,(_,c,d)=>{
      const runs=[];let p=[0,0];
      for(const [,k,rest] of d.matchAll(/([MLHV])([^MLHV]*)/g)){const v=rest.trim().split(/[ ,]+/).map(Number);if(k==='H')p=[v[0],p[1]];else if(k==='V')p=[p[0],v[0]];else p=v;if(k==='M')runs.push([]);runs.at(-1).push(p)}
      return (c==='c'?[-6,6]:[0]).map(z=>runs.map(q=>`<polyline class="${c}" points="${pts(q.map(v=>see(v,z)))}"/>`).join('')).join('');
    });
}
// The frame that holds the whole movement, no larger than it has to be: the picture fills its place.
let view='';
function crop(points,r){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs)-r,x1=Math.max(...xs)+r,y0=Math.min(...ys)-r,y1=Math.max(...ys)+7,w=Math.max(46,x1-x0),h=Math.max(54,y1-y0);
  view=[(x0+x1)/2-w/2,y1-h,w,h].map(r1).join(' ');
  return [y0,y1];
}
// The way of the weight, or of what moves most: a fine line for the whole way, a bright tail for now.
function trail(o,F,spot){
  if(F.length<2)return '';
  const way=F.map(spot),n=way.length-1,at=u=>{const q=Math.min(1,Math.max(0,u))*n,i=Math.min(n-1,Math.floor(q));return between(way[i],way[i+1],q-i)};
  if(Math.max(...way.map(p=>Math.hypot(p[0]-way[0][0],p[1]-way[0][1])))<5)return '';
  const long=o.loop||o.one?.14:.13,tail=k=>[['points',(_,u)=>pts(Array.from({length:7},(_,i)=>at(o.loop?((u-long*k*(6-i)/6)%1+1)%1:u-long*k*(6-i)/6)))]];
  return `<polyline class="way" points="${pts(way)}"/><polyline class="tail1" ${follow(F,tail(1))}/><polyline class="tail2" ${follow(F,tail(.5))}/>`;
}
const fade=(o,F,x)=>o.one&&F.length>1?`<g ${follow(F,[['opacity',(_,u)=>+Math.min(1,u*20,(1-u)*20).toFixed(2)]]).replace('opacity="0"','opacity="1"')}>${x}</g>`:x;
// The shadow stays on the floor under the body, and shrinks when it leaves the ground.
const shadow=(F,f)=>`<ellipse class="shade" fill="url(#sh§)" ${follow(F,['cx','cy','rx','ry'].map((n,k)=>[n,p=>r1(f(p)[k])]))}/>`;
/* ---------- side view ---------- */
const Z={hip:4.4,knee:5.4,ankle:5,toe:6,sh:8.4,el:9.4};
function side(o,work,one){
  const {P,back}=channels(o),{moment,when,parts}=score(o,P);
  const pose=u=>{
    const q=back(moment(u)),f=sideFrame(o,q);
    if(q.shrug)f.head[1]-=q.shrug;
    return {...f,t:q.t,h:q.h,roll:q.roll,breath:.45*Math.sin(Math.PI*u)**2};
  };
  const F=one===undefined?shots(pose):[pose(when(one))];
  const dir=facing(work),see=eye(dir),grip={bar:9.5,kb:2,ball:2.5,wheel:3}[o.w]??(o.twin?9.5:7.5),seen=[],B=(c,g)=>flow(c,F,g),L=(c,g)=>anim('polyline',c,F,g);
  const at=(f,u,v,z)=>{
    const a=f.t*rad,b=f.breath*clamp((u-10)/10);
    return see([f.h[0]+Math.sin(a)*u+Math.cos(a)*(v+b),f.h[1]-Math.cos(a)*u+Math.sin(a)*(v+b)],z*(1+b/10));
  };
  const leg=(k,s)=>{
    const ks=k?(o.k2??o.k??1):(o.k??1);
    const th=B('vb vth',f=>sculpt(see(f['thigh'+k][0],s*Z.hip),see(f['thigh'+k][1],s*Z.knee),[[.02,4.2,4.8],[.34,4.8,4.4],[.72,3.5,3.1],[.96,2.5,2.2]],ks));
    const sh=B('vb vsh',f=>sculpt(see(f['shin'+k][0],s*Z.knee),see(f['shin'+k][1],s*Z.ankle),[[.04,2.3,2.1],[.28,2.1,3.9],[.62,1.6,2.4],[.95,1.4,1.4]],ks));
    const ft=B('vb vft',f=>footShape(see(f['foot'+k][0],s*Z.ankle),see(f['foot'+k][1],s*Z.toe)));
    const shrt=B('dt shrt',f=>cuff(see(f['thigh'+k][0],s*Z.hip),see(f['thigh'+k][1],s*Z.knee),.46,4.3,4.9,4.45,4.05,ks)).replace('<path ','<path fill="url(#shrt§)" ');
    const acc=k?'':lineB('dt jnt',F,f=>jointArc(see(f.thigh[0],s*Z.hip),see(f.thigh[1],s*Z.knee),see(f.shin[1],s*Z.ankle),ks,2.1))+lineB('dt sole',F,f=>footSole(see(f.foot[0],s*Z.ankle),see(f.foot[1],s*Z.toe)));
    return th+sh+ft+over(shrt+acc);
  };
  const arm=(k,s)=>{
    const bend1=o.e??-1,es=bend1*-1,clench=!!((o.w&&o.w!=='ball')||o.twin||o.g?.includes('<circle'));
    const ar=B('vb var',f=>sculpt(see(f['arm'+k][0],s*Z.sh),see(f['arm'+k][1],s*Z.el),[[.04,3.2,3.3],[.24,2.7,2.9],[.56,2.9,2.8],[.94,1.9,1.8]],es));
    const ha=B('vb vha',f=>forearmHand(see(f['hand'+k][0],s*Z.el),see(f['hand'+k][1],s*grip),es,clench));
    const acc=k?'':over(lineB('dt jnt',F,f=>jointArc(see(f.arm[0],s*Z.sh),see(f.arm[1],s*Z.el),see(f.hand[1],s*grip),-es,1.7)));
    return ar+ha+acc;
  };
  // muscles: on the limbs near and far, on the trunk where they can be seen
  const on=k=>work.includes(k),e=effort(o,F,f=>o.hold?[...f.h,...f.s,...f.thigh[1],...f.thigh2[1],f.t/3]:o.w&&o.on!=='s'?f.held:o.fixed==='feet'?f.s:f.h),pick=[];
  const limbs=(k,s)=>{
    const ks=k?(o.k2??o.k??1):(o.k??1);
    return ['quad','ham','groin','calf'].filter(on).map(n=>B('m m-'+n,f=>{
      const calf=n==='calf',q=f[(calf?'shin':'thigh')+k];
      const [u,v,off,r,pk]={quad:[.14,.86,1.7,1.65,.36],ham:[.16,.84,-1.6,1.45,.34],groin:[.14,.84,0,1.45,.32],calf:[.08,.62,-1.25,1.25,.26]}[n];
      const p=strip(q[0],q[1],u,v,off,ks);
      return spindle(see(p[0],s*(calf?Z.knee:Z.hip+.4)),see(p[1],s*(calf?Z.ankle:Z.knee)),r,pk);
    })).join('');
  };
  const arms=(k,s)=>['delt','bi','tri','fore'].filter(on).map(n=>B('m m-'+n,f=>{
    const low=n==='fore',q=f[(low?'hand':'arm')+k];
    const [u,v,off,r,pk]={delt:[-.05,.34,0,1.75,.3],bi:[.26,.86,-1.05,1.05,.42],tri:[.22,.86,1.05,1.05,.36],fore:[.08,.66,0,.95,.28]}[n];
    const p=strip(q[0],q[1],u,v,off,o.e??-1);
    return spindle(see(p[0],s*(low?Z.el:Z.sh+.3)),see(p[1],s*(low?grip:Z.el)),r,pk);
  })).join('');
  const PATCH={
    chest:[1,3.3,[[21.8,1.1],[22.2,5.6],[19.6,7.1],[16.6,6.1],[15.8,2.1],[18.6,.9]]],
    abs:[1,3.3,[[14.2,.7],[14,2.8],[9.6,2.8],[4.5,2.2],[4.6,.7]]],
    hip:[1,2.9,[[2.5,1.8],[2.2,5.3],[-.8,5.4],[-2.3,4.2],[-1.7,2.1]]],
    lat:[-1,3,[[21.5,1.2],[21.8,6.5],[17.4,7],[12.8,5],[9.8,1.7],[15.6,1]]],
    low:[-1,2.9,[[10.2,.8],[10,2.9],[6.4,3],[3.6,2.3],[3.7,.8]]],
    glute:[-1,3.2,[[2.6,.9],[2.4,5.1],[-.5,5.4],[-2.6,3.8],[-2.3,1.1]]],
    side:[0,0,[[14.6,1.7],[13.8,-1.6],[9.5,-2],[4.6,-1.7],[4.6,1.8],[9.5,2]]]
  };
  for(const n of Object.keys(PATCH).filter(n=>on(n)&&(PATCH[n][0]*dir>=0||n==='glute'))){
    const [sign,v,q]=PATCH[n];
    if(n==='side')pick.push(B('m m-side',f=>q.map(([u,w])=>at(f,u,w,5.4))));
    else for(const s of sign===dir?[1,-1]:[1])pick.push(B('m m-'+n,f=>q.map(([u,w])=>at(f,u,sign*v,s*w))));
  }
  if(on('neck'))pick.push(L('m',f=>[see(add(f.s,between(f.neck[0],f.neck[1],.2).map((x,i)=>x-f.s[i]))),see(between(f.neck[0],f.neck[1],.95))]));
  const trunk=B('vb vtr',f=>[
    at(f,25.2,-.3,dir*2.8),at(f,23.2,-1.6,dir*8.8),at(f,16.5,-3.4,dir*7.2),at(f,8.2,-2.9,dir*5.3),
    at(f,.6,-3.8,dir*5.8),at(f,-2.6,-2.2,dir*4.6),at(f,-3,.5,0),at(f,-2,2.7,-dir*4.6),
    at(f,1.2,3.4,-dir*5.1),at(f,8.8,3.3,-dir*4.7),at(f,17.4,4.5,-dir*5.2),at(f,22.8,1.5,-dir*8.7),at(f,25.2,-.3,-dir*2.8)
  ])+B('vb vnk',f=>sculpt(see(f.s),see(between(f.s,f.head,.68)),[[.05,2.2,2.5],[.55,1.9,2.1],[.98,2.1,2.1]],1))
    +B('vb vh',f=>headShape(f.s,f.head,see))
    +over(B('dt gi',f=>[
      at(f,24.6,-.3,dir*3.4),at(f,22.9,-1.5,dir*8.3),at(f,16.5,-3.2,dir*6.9),at(f,8.2,-2.7,dir*5.1),at(f,1.6,-3.5,dir*5.4),at(f,.2,0,dir*1),
      at(f,1.4,3.1,-dir*4.8),at(f,8.8,3.1,-dir*4.5),at(f,17.4,4.2,-dir*5),at(f,22.5,1.4,-dir*8.2),at(f,24.6,-.3,-dir*3.4)
    ]).replace('<path ','<path fill="url(#gi§)" ')+B('dt shrt',f=>[
      at(f,3.6,-2.9,dir*5.3),at(f,.4,-3.9,dir*5.8),at(f,-2.7,-2.2,dir*4.6),at(f,-3.1,.5,0),
      at(f,-2.1,2.7,-dir*4.6),at(f,1.2,3.5,-dir*5.2),at(f,3.6,2.8,-dir*4.9),at(f,2.9,dir*3.5,0)
    ]).replace('<path ','<path fill="url(#shrt§)" ')
    +(dir>0
      ?lineB('dt ln',F,f=>[at(f,17.8,2.2,6.4),at(f,15.5,4.1,1.6),at(f,16.6,3.8,-2.8)])
       +lineB('dt hi',F,f=>[at(f,22.2,-1,7.2),at(f,16.5,-2.6,6),at(f,9.5,-2.2,4.4)])
      :lineB('dt ln',F,f=>[at(f,22.5,-3.3,0),at(f,13.5,-3.5,0),at(f,4.5,-2.9,0)])
       +lineB('dt hi',F,f=>[at(f,21,-3.2,-6.4),at(f,18.2,-3.5,-1.2),at(f,20.2,-3,5.2)])));
  const belt=bend('z',F,f=>[...(dir>0?[at(f,3.7,-2.2,5.4),at(f,2.7,5.6,1.2),at(f,3.5,3.2,-3)]:[at(f,3.7,-1.2,-6),at(f,2.7,-5.2,0),at(f,3.6,1.6,5.8)])]).replace('<path ','<path style="stroke:url(#belt§)" ');
  // what is carried
  const c0=f=>see(f.held),far=[],mid=[],near=[],ride=x=>carried(F,c0,x);
  if(o.w==='bar'){far.push(ride(plate(7.6,-18.4,2.2,dir)));((o.on==='s')===(dir>0)?far:mid).push(ride(shaft(20,dir)));near.push(`<g class="near">${ride(plate(7.6,15.6,2.2,dir))}</g>`)}
  if(o.w==='db'){near.push(carried(F,f=>see(f.ha,grip),bell(dir)));if(!o.p.some(p=>p.a2||p.r2)||o.both)far.push(carried(F,f=>see(f.ha2,-grip),bell(dir)))}
  const front=dir>0?mid:far;
  if(o.w==='kb'){
    const bell='<path class="vbar" d="M-2.4 3L-1.8 0H1.8L2.4 3"/><circle class="p2" cy="5" r="4.2"/>';
    (o.swing?mid:front).push(ride(o.swing?`<g ${follow(F,[['transform',f=>`rotate(${r1(f.roll)})`]])}>${bell}</g>`:bell));
  }
  if(o.w==='ball')front.push(ride('<circle class="p2" r="5"/><path class="vbar" d="M-3.4 -2.4Q0 0 3.4 -2.4" stroke-width="1"/>'));
  if(o.w==='wheel')front.push(ride(shaft(6,dir)+plate(5,-1.4,2.8,dir)));
  if(o.band)far.push(L('n',f=>[see(o.band),see(o.bandTo==='f'?f.f:f.ha)]));
  seen.push(...F.flatMap(f=>[see(f.head),...['thigh','shin','foot','thigh2','shin2','foot2','arm','hand','arm2','hand2'].flatMap(k=>f[k].map(p=>see(p,k.endsWith('2')?-6:6)))]));
  if(o.w==='bar')seen.push(...F.flatMap(f=>[see(f.held,18),see(f.held,-18)]).flatMap(p=>[[p[0]-3,p[1]-2],[p[0]+3,p[1]+3]]));
  if(o.w==='kb'&&o.swing)seen.push(...F.map(f=>add(c0(f),[-5*Math.sin(f.roll*rad),5*Math.cos(f.roll*rad)])));
  const things=furniture((o.floor||'')+(o.g||''),dir,see,seen,o.twin),low=f=>Math.max(...[f.foot,f.foot2,f.shin].flat().map(p=>p[1]),f.h[1]+3,f.s[1]+3);
  const [y0,y1]=crop(seen,o.w==='bar'?7.4:7.2);
  const shade=o.floor?'':shadow(F,f=>{const xs=[f.foot[0][0],f.foot2[0][0],f.h[0]],x=(Math.min(...xs)+Math.max(...xs))/2,lift=Math.max(.45,1-Math.max(0,FLOOR-low(f))/45),w=(12+(Math.max(...xs)-Math.min(...xs))*.35)*lift,p=see([x,FLOOR+.5]);return [p[0],p[1],w,w*.24]});
  const reach=k=>Math.max(...F.map(f=>Math.hypot(k(f)[0]-k(F[0])[0],k(f)[1]-k(F[0])[1]))),lead=o.w?f=>f.held:o.level||o.suspended?f=>f.h:[f=>f.foot[0],f=>f.head].reduce((a,b)=>reach(b)>reach(a)+1?b:a,f=>f.ha),side0=o.w==='bar'?17.8:o.w?grip:6;
  const path=trail(o,F,f=>see(lead(f),side0)),bar=o.w==='bar';
  return {pose,parts,rest:when(o.best??1),svg:paints(y0,y1)+shade+things+(bar?'':path)+fade(o,F,far.join('')+layer(leg('2',-1)+arm('2',-1),'dim')+glow(limbs('2',-1),F,e.map(v=>v*.6))
    +layer(leg('',1)+trunk)+glow(pick.join('')+limbs('',1),F,e)+belt+mid.join('')+layer(arm('',1))+glow(arms('',1),F,e)+(bar?path:'')+near.join(''))};
}
/* ---------- front view ---------- */
// Hands that come towards the viewer grow.
function fist(o,F,mid){
  const from=o.p[0].e[0][0],way=(o.p[1].e[0][0]-from)||1,[x,y]=mid(F[0]);
  return `<circle class="p2" cx="${x}" cy="${y}" ${follow(F,[['r',p=>r1(o.fist[0]+(o.fist[1]-o.fist[0])*(p.e[0][0]-from)/way)]])}/>`;
}
function front(o,work,one){
  const {moment:pose,when,parts}=score(o,o.p),F=one===undefined?shots(pose):[o.p[Math.min(one,o.p.length-1)]],B=(c,g)=>flow(c,F,g),L=(c,g)=>anim('polyline',c,F,g),seen=F.flatMap(p=>[p.c,...p.k,...p.f,...p.e,...p.a]).concat(o.pull?[o.pull]:[]);
  const S=(p,i)=>[p.n[0]+(i?1:-1)*(p.s-1),p.n[1]+4],Q=(p,i)=>[p.b[0]+(i?1:-1)*(p.q-.6),p.b[1]-1],C=(p,u,x)=>{const n=[p.n[0],p.n[1]+3];return [n[0]+(p.b[0]-n[0])*u+x,n[1]+(p.b[1]-n[1])*u]};
  const flat=p=>p,things=furniture((o.g0||''),1,flat,seen),[y0,y1]=crop(seen,6.5),mid=p=>between(p.a[0],p.a[1],.5),on=(k,x)=>work.includes(k)?x():'';
  const e=effort(o,F,p=>o.hold?[...p.c,...p.k.flat(),...p.f.flat()]:p.a[0]),two=f=>f(0)+f(1);
  const leg=i=>{
    const lat=i?1:-1;
    const th=B('vb vth',p=>sculpt(Q(p,i),p.k[i],[[.04,4.5,4.2],[.35,4.6,3.8],[.74,3.2,2.8],[.96,2.4,2.3]],lat));
    const sh=B('vb vsh',p=>sculpt(p.k[i],p.f[i],[[.04,2.3,2.2],[.3,2.8,3],[.65,1.7,1.7],[.96,1.3,1.3]],lat));
    const ft=B('vb vft',p=>frontFoot(p.k[i],p.f[i],i));
    const shrt=B('dt shrt',p=>cuff(Q(p,i),p.k[i],.44,4.6,4.3,4.35,3.65,lat)).replace('<path ','<path fill="url(#shrt§)" ');
    const kn=lineB('dt jnt',F,p=>jointArc(Q(p,i),p.k[i],p.f[i],lat,1.9));
    return th+sh+ft+over(shrt+kn);
  };
  const hot=i=>{
    const med=i?-1:1;
    return (work.includes('groin')?B('m m-groin',p=>spindle(...strip(Q(p,i),p.k[i],.12,.84,1.35,med),1.5,.3)):work.includes('quad')?B('m m-quad',p=>spindle(...strip(Q(p,i),p.k[i],.12,.86,-.7,med),1.65,.34)):'')
      +on('hip',()=>B('m m-hip',p=>spindle(...strip(Q(p,i),p.k[i],-.04,.46,-1,med),1.7,.32)))
      +on('calf',()=>B('m m-calf',p=>spindle(...strip(p.k[i],p.f[i],.08,.62,0,1),1.15,.28)));
  };
  const patch=(k,q)=>{
    const FP={abs:[[.4,.7],[.39,2.8],[.58,2.7],[.81,2.2],[.82,.7]],lat:[[.14,2.8],[.18,7.6],[.38,6.8],[.58,3.6],[.42,2]],side:[[.36,4.6],[.38,6.6],[.64,5.7],[.82,6.2],[.82,4.4]]};
    return on(k,()=>two(i=>B('m m-'+k,p=>(FP[k]||q).map(([u,x])=>C(p,u,(i?1:-1)*x)))));
  };
  const held=(o.band?L('n',p=>[p.a[0],p.a[1]]):'')+(o.pull?L('n',p=>[o.pull,mid(p)]):'')+(o.fist?fist(o,F,mid):'')+(o.rod?L('rod',p=>[o.rod,mid(p)]):'')+(o.ball?carried(F,mid,'<circle class="p2" r="5"/>'):'');
  const trunk=B('vb vtr',p=>[
    [p.n[0]-3.4,p.n[1]+.6],[p.n[0]-p.s-2.2,p.n[1]+3.4],C(p,.22,-(p.s+1.4)),C(p,.42,-(p.q+3.4)),
    C(p,.68,-(p.q+1.4)),C(p,.92,-(p.q+3.1)),[p.b[0],p.b[1]+3.2],C(p,.92,p.q+3.1),
    C(p,.68,p.q+1.4),C(p,.42,p.q+3.4),C(p,.22,p.s+1.4),[p.n[0]+p.s+2.2,p.n[1]+3.4],[p.n[0]+3.4,p.n[1]+.6]
  ])+B('vb vnk',p=>sculpt(p.n,between(p.n,p.c,.74),[[0,2.4,2.4],[.5,2.05,2.05],[1,2.1,2.1]]))
    +B('vb vh',p=>frontHead(p.n,p.c))
    +over(B('dt gi',p=>[
      [p.n[0]-3,p.n[1]+1.1],[p.n[0]-p.s-1.8,p.n[1]+3.8],C(p,.22,-(p.s+1.1)),C(p,.42,-(p.q+3.1)),C(p,.68,-(p.q+1.2)),C(p,.94,-(p.q+2.8)),
      C(p,.94,p.q+2.8),C(p,.68,p.q+1.2),C(p,.42,p.q+3.1),C(p,.22,p.s+1.1),[p.n[0]+p.s+1.8,p.n[1]+3.8],[p.n[0]+3,p.n[1]+1.1]
    ]).replace('<path ','<path fill="url(#gi§)" ')+B('dt shrt',p=>[
      [Q(p,0)[0]-2.7,Q(p,0)[1]-2.4],[Q(p,1)[0]+2.7,Q(p,1)[1]-2.4],C(p,.93,p.q+3.2),[p.b[0],p.b[1]+3.3],C(p,.93,-(p.q+3.2))
    ]).replace('<path ','<path fill="url(#shrt§)" ')
    +lineB('dt ln',F,p=>[C(p,.26,-(p.s-1.2)),C(p,.35,-p.s*.42),C(p,.31,0),C(p,.35,p.s*.42),C(p,.26,p.s-1.2)])
    +lineB('dt hi',F,p=>[[p.n[0]-p.s-.6,p.n[1]+4.2],C(p,.28,-(p.s-.5)),C(p,.56,-(p.q+1.6))]));
  const ground=shadow(F,p=>{const xs=[...p.k,...p.f].map(q=>q[0]);return [(Math.min(...xs)+Math.max(...xs))/2,FLOOR+.5,(Math.max(...xs)-Math.min(...xs))/2+5,3.2]});
  return {pose,parts,rest:when(1),svg:paints(y0,y1)+(o.floor?'':ground)+(o.g0?things:'')+layer(trunk)+glow(patch('abs',[[.42,.7],[.42,3],[.82,2.6],[.82,.7]])+patch('lat',[[.12,2],[.12,7],[.42,6],[.6,2]])+patch('side',[[.4,4],[.4,6],[.84,5],[.84,3.4]]),F,e)
    +layer(leg(1))+glow(hot(1),F,e)+layer(leg(0))+glow(hot(0),F,e)+L('z',p=>[add(Q(p,0),[-2.8,-2.6]),add(Q(p,1),[2.8,-2.6])])+furniture(o.g||'',1,flat,seen)
    +layer(two(i=>{
      const lat=i?1:-1,clench=!!(o.band||o.pull||o.rod);
      return B('vb var',p=>sculpt(S(p,i),p.e[i],[[.04,3.1,2.9],[.26,2.6,2.6],[.56,2.7,2.6],[.94,1.85,1.8]],lat))
        +B('vb vha',p=>forearmHand(p.e[i],p.a[i],lat,clench))
        +over(lineB('dt jnt',F,p=>jointArc(S(p,i),p.e[i],p.a[i],lat,1.8)));
    }))+glow(on('delt',()=>two(i=>B('m m-delt',p=>spindle(...strip(S(p,i),p.e[i],-.06,.34,0,1),1.7)))),F,e)+held};
}
// The pose that tells the most, for lists.
const BEST={bs:2,dl:0,trap:0,cleanpull:3,powerclean:7,hangclean:6,powersnatch:7,hangsnatch:6,pushpress:3,pullup:3,boxjump:4,cmj:4,broad:4,depth:7,kbswing:2,negpull:0,getup:4,run:4,hill:0};
const drills=new Set(Object.values(DRILL).flat());
const has=id=>Object.hasOwn(SIDE,id)||Object.hasOwn(FRONT,id),made=new Map();
let serial=0;
function svg(id,name='',fixed=false){
  if(!has(id))return '';
  const key=id+(fixed?'!':'');
  if(!made.has(key)){
    const work=(WORK[id]||'').split(' '),plane=Object.hasOwn(SIDE,id),o={...(plane?SIDE:FRONT)[id],hold:drills.has(id),best:BEST[id],called:CALLED[id]};
    live=[];const got=(plane?side:front)(o,work,fixed?BEST[id]??1:undefined);made.set(key,{...got,view,live,time:seconds(o)*1000,from:o.one?.05:0});
  }
  const it=made.get(key),label=String(name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const kind=fixed?'picture':'moving picture',moves=fixed?'':'data-mv="'+id+'"',says=name?'role="img" aria-label="'+label+', '+kind+'"':'aria-hidden="true"';
  const n=String(++serial),body=it.svg.replaceAll('§',n);
  // The floor mirrors the figure, faintly. Only large pictures show it.
  return `<svg class="mv" viewBox="${it.view}" ${moves} ${says}><use class="refl" href="#fg${n}" transform="matrix(1 0 0 -1 0 ${2*FLOOR+2})"/><g id="fg${n}">${body}</g></svg>`;
}
/* ---------- playing ---------- one clock for all figures on screen, in step with the display */
const listeners=new WeakMap(),playing=new Map(),parts=new WeakMap();
function show(el,u){
  const it=made.get(el.dataset.mv);if(!it)return;
  if(!parts.has(el))parts.set(el,[...el.querySelectorAll('[data-u]')].map(n=>[n,n.dataset.u.split(' ').map(Number)]));
  const pose=it.pose(u),value=it.live.map(([,f])=>f(pose,u));
  for(const [n,list] of parts.get(el))for(const k of list)n.setAttribute(it.live[k][0],value[k]);
}
let ticking=false; // one clock, however often figures start and stop
function tick(){if(!ticking&&playing.size){ticking=true;requestAnimationFrame(turn)}}
function turn(now){
  ticking=false;
  for(const [el,t] of playing){
    if(!el.isConnected){playing.delete(el);continue}
    t.at??=now-t.u*t.time;t.u=((now-t.at)/t.time)%1;show(el,t.u);listeners.get(el)?.(t.u);
  }
  tick();
}
function play(el){
  const it=made.get(el?.dataset.mv);if(!it||playing.has(el))return;
  playing.set(el,{u:+(el.dataset.at||it.from),time:it.time*(el.dataset.slow?2:1)});tick();
}
// Stopped at one moment of the movement, to look at it.
function hold(el,u){stop(el);if(made.has(el?.dataset.mv)){el.dataset.at=u;show(el,u);listeners.get(el)?.(u)}}
function slow(el,on){const was=playing.has(el);stop(el);if(on)el.dataset.slow=1;else delete el.dataset.slow;if(was)play(el)}
function stop(el){const t=playing.get(el);if(t){el.dataset.at=t.u;playing.delete(el)}}
// For people who prefer less motion: the pose that tells the most.
function still(el){stop(el);const it=made.get(el.dataset.mv);if(it){show(el,it.rest);listeners.get(el)?.(it.rest)}}
// The skeleton through one round of the movement, for tests: joints in the plane of the movement.
function film(id,n=SHOTS){svg(id);const it=made.get(id);return Array.from({length:n+1},(_,i)=>it.pose(i/n))}
globalThis.MOVES={svg,has,muscles,film,play,stop,hold,slow,still,show,parts:id=>{svg(id);return made.get(id)?.parts||[]},listen:(el,fn)=>listeners.set(el,fn),playing:el=>playing.has(el),DRILL,ids:[...Object.keys(SIDE),...Object.keys(FRONT)]};
}
