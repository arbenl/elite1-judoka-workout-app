// Small moving figures that show how each exercise is done. No video and no pictures: a stick
// figure in side or front view, drawn from a few key poses. Limb lengths stay constant.
{
const TORSO=24,ARM=12,LEG=17,FLOOR=90,rad=Math.PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Two equal limb parts between a and b; side says to which side the joint bends.
function joint(a,b,len,side){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||.01,k=Math.min(1,2*len/d),e=[a[0]+dx*k,a[1]+dy*k],half=Math.min(d,2*len)/2,h=Math.sqrt(Math.max(0,len*len-half*half));
  return [[a[0]+dx/d*half+side*dy/d*h,a[1]+dy/d*half-side*dx/d*h],e];
}
/* ---------- side view ----------
   A pose: h hip, t torso angle from upright (forward is positive), f and f2 near and far ankle,
   a and a2 near and far hand; r and r2 hands relative to the shoulder. */
const shoulder=p=>add(p.h,[TORSO*Math.sin(p.t*rad),-TORSO*Math.cos(p.t*rad)]);
function full(p){
  const s=shoulder(p),a=p.a||add(s,p.r||[1,23]);
  return {h:p.h,t:p.t,f:p.f||[50,88],f2:p.f2||p.f||[50,88],a,a2:p.a2||(p.r2?add(s,p.r2):a),n:p.n||0,x:p.x||[50,50]};
}
// Straight legs swing around the hip instead of shortening on the way.
function swing(a,b,k,h,t){
  const u=[a[k][0]-a.h[0],a[k][1]-a.h[1]],v=[b[k][0]-b.h[0],b[k][1]-b.h[1]],l=Math.hypot(...u)+(Math.hypot(...v)-Math.hypot(...u))*t;
  let x=Math.atan2(u[1],u[0]),y=Math.atan2(v[1],v[0]);if(y-x>Math.PI)y-=2*Math.PI;if(x-y>Math.PI)y+=2*Math.PI;
  const g=x+(y-x)*t;return [h[0]+l*Math.cos(g),h[1]+l*Math.sin(g)];
}
const blend=(a,b,t,arc='')=>({h:mix(a.h,b.h,t),t:a.t+(b.t-a.t)*t,f:arc.includes('n')?swing(a,b,'f',mix(a.h,b.h,t),t):mix(a.f,b.f,t),f2:/[nf]/.test(arc)?swing(a,b,'f2',mix(a.h,b.h,t),t):mix(a.f2,b.f2,t),a:mix(a.a,b.a,t),a2:mix(a.a2,b.a2,t),n:a.n+(b.n-a.n)*t,x:mix(a.x,b.x,t)});
// A straight body from the feet to the shoulders at height sy.
function line(fx,fy,sy,sag=0){const dy=fy-sy,dx=Math.sqrt(58*58-dy*dy),u=34/58;const h=[fx+dx*u,fy-dy*u+sag];return {h,t:Math.atan2(fx+dx-h[0],h[1]-sy)/rad}}
const st=(o={})=>({h:[50,54],t:0,f:[50,88],...o});
const sq=(o={})=>({h:[42,74],t:38,f:[50,88],...o});
const hinge={h:[38,65],t:62,a:[54,82],f:[50,88]},tall={h:[52,51],t:-4,a:[54,51],f:[51,86]},catchLow={h:[46,60],t:8,r:[7,-1],f:[50,88]};
const hang=(o={})=>({h:[50,57],t:0,a:[50,10],f:[45,89],...o});
const push=(sy,o={})=>{const l=line(10,86,sy);return {h:l.h,t:l.t,f:[10,86],a:[63.5,88],...o}};
const back=(o={})=>({h:[55,84],t:-90,f:[89,85],...o});
const box=(x,y,w,h)=>`<rect class="g" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`,rail=(x,y)=>`<circle class="g" cx="${x}" cy="${y}" r="2.6"/>`;
const bench=box(20,66,42,4)+box(26,70,3,20)+box(54,70,3,20);
// p poses, g fixed equipment, w what is held (bar, db, kb, ball, wheel), on where it sits, d seconds, k knee side, e elbow side
const SIDE={
  bs:{p:[st({t:4,r:[-5,3]}),sq({r:[-5,5]})],w:'bar',on:'s',e:1},
  boxsq:{p:[st({t:4,r:[-5,3]}),sq({h:[37,71],t:36,r:[-5,5]})],w:'bar',on:'s',g:box(20,73,22,17),e:1},
  fs:{p:[st({r:[6,-1]}),sq({h:[44,75],t:16,r:[6,-2]})],w:'bar',e:1},
  goblet:{p:[st({r:[9,8]}),sq({h:[44,75],t:18,r:[8,8]})],w:'kb',e:-1},
  ohs:{p:[st({r:[1,-23]}),sq({h:[43,75],t:22,r:[-7,-22]})],w:'bar'},
  dl:{p:[hinge,st({a:[53,56]})],w:'bar'},
  trap:{p:[{h:[42,67],t:42,a:[53,80],f:[50,88]},st({a:[51,56]})],w:'bar'},
  rdl:{p:[st({a:[53,56]}),{h:[40,57],t:72,a:[55,72],f:[50,88]}],w:'bar'},
  slrdl:{p:[st({r:[3,23]}),{h:[47,55],t:82,r:[-2,23],f:[50,88],f2:[14,50]}],w:'db',k2:-1,arc:'f'},
  backext:{p:[{h:[45,60],t:128,r:[8,8],f:[17.4,80.3]},{h:[45,60],t:55,r:[8,8],f:[17.4,80.3]}],g:box(38,64,14,5)+box(43,69,4,21)+box(10,84,12,3),e:-1},
  bn:{p:[{h:[58,62],t:-90,f:[74,88],a:[37,38]},{h:[58,62],t:-90,f:[74,88],a:[40,54]}],w:'bar',g:bench,k:1,e:-1},
  dbbench:{p:[{h:[58,62],t:-90,f:[74,88],a:[37,38]},{h:[58,62],t:-90,f:[74,88],a:[40,56]}],w:'db',g:bench,k:1,e:-1},
  floor:{p:[{h:[56,85],t:-90,f:[80,88],a:[34,61]},{h:[56,85],t:-90,f:[80,88],a:[42,75]}],w:'bar',e:-1},
  bss:{p:[{h:[50,56],t:6,f:[58,88],f2:[22,69],r:[1,23]},{h:[45,71],t:14,f:[58,88],f2:[22,69],r:[1,23]}],w:'db',g:box(12,71,20,4)+box(20,75,3,15),k2:1},
  revlunge:{p:[{h:[57,54],t:0,f:[58,88],r:[1,23]},{h:[43,70],t:6,f:[58,88],f2:[24,86],r:[1,23]}],w:'db'},
  stepup:{p:[{h:[45,55],t:10,f:[62,70],f2:[42,88],r:[1,23]},{h:[54,44],t:8,f:[62,70],f2:[44,74],r:[1,23]},{h:[62,37],t:0,f:[62,70],f2:[61,70],r:[1,23]}],w:'db',g:box(52,72,26,18)},
  powerclean:{p:[hinge,tall,catchLow],w:'bar',d:2.6,e:1},
  hangclean:{p:[{h:[41,57],t:46,a:[54,68],f:[50,88]},tall,catchLow],w:'bar',d:2.4,e:1},
  cleanpull:{p:[hinge,tall],w:'bar'},
  powersnatch:{p:[hinge,tall,{h:[46,60],t:10,r:[-2,-23],f:[50,88]}],w:'bar',d:2.6},
  hangsnatch:{p:[{h:[41,57],t:46,a:[54,68],f:[50,88]},tall,{h:[46,60],t:10,r:[-2,-23],f:[50,88]}],w:'bar',d:2.4},
  pushpress:{p:[st({r:[6,-1]}),{h:[47,59],t:2,r:[6,-1],f:[50,88]},st({r:[1,-23]})],w:'bar',d:2.2,e:1},
  dbpress:{p:[{h:[45,71],t:0,f:[60,88],f2:[27,87],r:[7,0],r2:[3,20]},{h:[45,71],t:0,f:[60,88],f2:[27,87],r:[1,-23],r2:[3,20]}],w:'db',e:1,k2:1},
  kbswing:{p:[{h:[38,60],t:58,a:[42,72],f:[50,88]},st({r:[23,3]})],w:'kb',d:1.7},
  boxjump:{p:[{h:[28,54],t:0,r:[1,23],f:[28,88]},{h:[22,66],t:40,r:[-16,14],f:[28,88]},{h:[48,38],t:10,r:[14,-14],f:[52,64]},{h:[62,52],t:26,r:[16,8],f:[70,68]}],g:box(56,70,30,20),d:2.8},
  cmj:{p:[st(),{h:[43,67],t:42,r:[-16,14],f:[50,88]},{h:[50,41],t:0,r:[2,-23],f:[50,75]}],d:2.2},
  broad:{p:[{h:[18,54],t:0,r:[1,23],f:[18,88]},{h:[12,67],t:44,r:[-16,12],f:[18,88]},{h:[48,50],t:28,r:[16,-14],f:[50,78]},{h:[72,68],t:34,r:[16,10],f:[80,88]}],d:2.8},
  depth:{p:[{h:[14,36],t:0,r:[1,23],f:[14,70]},{h:[34,66],t:36,r:[-14,14],f:[40,88]},{h:[56,40],t:8,r:[8,-22],f:[60,64]},{h:[72,48],t:20,r:[14,10],f:[78,66]}],g:box(4,72,20,18)+box(66,68,28,22),d:2.8},
  medball:{p:[{h:[42,58],t:-6,r:[-6,20],f:[52,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[20,2]}],w:'ball',d:1.8},
  pushup:{p:[push(65),push(82)],e:-1},
  plyopush:{p:[push(82),push(60,{a:[62,80]}),push(65)],e:-1,d:1.8},
  pullup:{p:[hang(),hang({h:[48,41],a:[50,10],f:[40,71]})],g:rail(50,8),k:1,e:1},
  negpull:{p:[hang({h:[48,41],a:[50,10],f:[40,71]}),hang()],g:rail(50,8),e:1,d:5,one:1},
  bandpull:{p:[hang({f:[50,88]}),hang({h:[49,41],a:[50,10],f:[50,73]})],g:rail(50,8),e:1,band:[50,8],bandTo:'f'},
  gichin:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({h:[48,48],a:[50,18],f:[40,78]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',e:1},
  towelhang:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({a:[50,18],h:[51,63],f:[44,87]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',d:3},
  girow:{p:[{...line(8,86,69),a:[62,46],f:[8,86]},{...line(8,86,55),a:[60,46],f:[8,86]}],g:rail(62,30)+'<path class="c" d="M62 30L61 50"/>',e:1},
  dbrow:{p:[{h:[38,58],t:72,r:[-2,23],r2:[8,19],f:[42,88],f2:[30,87]},{h:[38,58],t:72,r:[-15,9],r2:[8,19],f:[42,88],f2:[30,87]}],w:'db',g:box(60,70,28,4)+box(66,74,3,16)+box(80,74,3,16),e:-1},
  dips:{p:[{h:[50,51],t:4,a:[50,50],f:[38,76]},{h:[46,62],t:16,a:[50,50],f:[32,84]}],g:box(36,51,28,3)+box(38,54,3,36)+box(60,54,3,36),e:1},

  pallof:{p:[st({r:[7,9]}),st({r:[23,7]})],e:-1,band:[4,40]},

  plank:{p:[{...line(10,86,75),a:[78,87],f:[10,86]},{...line(10,86,74.4),a:[78,87],f:[10,86]}],e:-1,d:3},
  sideplank:{p:[{...line(12,86,66,5),a:[66,88],r2:[0,-23],f:[12,86]},{...line(12,86,65),a:[66,88],r2:[0,-23],f:[12,86]}],d:2.8},
  copen:{p:[{...line(16,66,76,6),a:[84,87],f:[16,66],f2:[20,84],r2:[-14,8]},{...line(16,66,75),a:[84,87],f:[16,66],f2:[20,76],r2:[-14,8]}],g:box(6,69,22,4)+box(14,73,3,17),e:-1,d:2.8},
  hollow:{p:[back({a:[9,86]}),{h:[55,85],t:-78,f:[88,76.5],a:[10,72]}],d:3,arc:'n'},
  hollowrock:{p:[{h:[54,84],t:-92,f:[86,72],a:[8,82]},{h:[54,84],t:-68,f:[88,84],a:[13,64]}],d:1.8,arc:'n'},
  deadbug:{p:[{h:[58,84],t:-90,f:[78,66],f2:[78,66],a:[34,61],a2:[34,61]},{h:[58,84],t:-90,f:[91,82],f2:[78,66],a:[34,61],a2:[12,80]}],k:1,k2:1,d:2.6},
  vup:{p:[back({a:[9,86]}),{h:[50,85],t:-32,f:[72,59],a:[58,61]}],d:2.2,arc:'n'},

  kneeraise:{p:[hang({f:[50,90]}),hang({h:[52,56],t:-8,f:[62,68]})],g:rail(50,8),d:2.2},
  legraise:{p:[hang({f:[50,90]}),hang({h:[52,55],t:-14,f:[84,44]})],g:rail(50,8),d:2.4,arc:'n'},
  abwheel:{p:[{h:[34,72],t:62,f:[13,87],a:[61,83]},{h:[45,80],t:84,f:[13,87],a:[91,83]}],w:'wheel',k:1,d:2.8},
  carry:{p:[{h:[50,54],t:0,f:[60,86],f2:[40,86],r:[1,23],r2:[7,14]},{h:[50,53],t:0,f:[50,88],f2:[46,80],r:[1,23],r2:[0,14]},{h:[50,54],t:0,f:[40,86],f2:[60,86],r:[1,23],r2:[-7,14]},{h:[50,53],t:0,f:[46,80],f2:[50,88],r:[1,23],r2:[0,14]}],w:'db',loop:1,d:1.8},
  getup:{p:[{h:[60,85],t:-90,f:[80,87],f2:[93,87],a:[37,62],a2:[30,87]},{h:[58,84],t:-24,f:[78,87],f2:[91,87],a:[48,39],a2:[34,86]},{h:[48,71],t:0,f:[63,88],f2:[30,87],a:[48,24],a2:[52,68]},{h:[52,54],t:0,f:[54,88],f2:[50,88],a:[52,7],a2:[54,53]}],w:'kb',d:5,k:1,k2:1},
  neck:{p:[{h:[42,66],t:0,f:[60,88],r:[9,-10],n:-10},{h:[42,66],t:0,f:[60,88],r:[12,-8],n:14}],g:box(30,69,20,21),e:-1,d:2.6},
  // running, cycling, sprinting
  run:{p:[{h:[50,52],t:10,f:[64,82],f2:[30,74],r:[-9,14],r2:[13,6]},{h:[50,54],t:10,f:[50,88],f2:[42,72],r:[2,16],r2:[4,16]},{h:[50,52],t:10,f:[30,74],f2:[64,82],r:[13,6],r2:[-9,14]},{h:[50,54],t:10,f:[42,72],f2:[50,88],r:[4,16],r2:[2,16]}],loop:1,d:.9},
  hill:{p:[{h:[48,50],t:26,f:[62,72],f2:[28,80],r:[-9,14],r2:[14,2]},{h:[48,52],t:26,f:[48,84],f2:[42,70],r:[2,16],r2:[4,14]},{h:[48,50],t:26,f:[28,80],f2:[62,72],r:[14,2],r2:[-9,14]},{h:[48,52],t:26,f:[42,70],f2:[48,84],r:[4,14],r2:[2,16]}],loop:1,d:.8,floor:'<path class="l" d="M4 98L96 68"/>'},
  bike:{p:[{h:[40,55],t:16,f:[58,76],f2:[50,86],a:[66,42],a2:[60,44]},{h:[40,55],t:16,f:[62,81],f2:[46,81],a:[64,43],a2:[62,43]},{h:[40,55],t:16,f:[58,86],f2:[50,76],a:[60,44],a2:[66,42]},{h:[40,55],t:16,f:[46,81],f2:[62,81],a:[62,43],a2:[64,43]}],loop:1,d:1,g:'<circle class="o" cx="78" cy="74" r="14"/><path class="l" d="M54 81L78 74M54 81L42 60M36 60H46M62 81L66 42M54 81L48 90M78 88V90"/>'}
};
/* ---------- front view ---------- one side given, the other mirrored unless written out */
// c head, n neck, s shoulders half width, b belly end (hips centre), q hips half width; k knees, f feet, e elbows, a hands as [left,right]
const m=(x,y)=>[[50-x,y],[50+x,y]];
const sit=(o={})=>({c:[50,30],n:[50,38],s:9,b:[50,72],q:5,k:m(24,76),f:m(6,82),e:m(14,54),a:m(18,70),...o});
const up=(o={})=>({c:[50,17],n:[50,25],s:9,b:[50,54],q:5,k:m(7,71),f:m(7,88),...o});
const FRONT={
  butterfly:{p:[sit({k:m(27,70),f:m(4,84),a:m(4,80),e:m(12,62)}),sit({k:m(29,77),f:m(4,84),a:m(4,80),e:m(12,63)})],d:3.2},
  butterflyPnf:{p:[sit({k:m(28,72),f:m(4,84),a:m(26,68),e:m(17,54)}),sit({k:m(30,80),f:m(4,84),a:m(28,76),e:m(18,58)})],d:3.2},
  butterflyLoad:{p:[sit({k:m(28,75),f:m(4,84),a:m(4,80),e:m(12,62)}),sit({k:m(30,81),f:m(4,84),a:m(4,80),e:m(12,63)})],g:'<rect class="g" x="25" y="67" width="12" height="5" rx="2"/><rect class="g" x="63" y="67" width="12" height="5" rx="2"/>',d:3.2},
  frog:{p:[{c:[50,40],n:[50,47],s:9,b:[50,58],q:6,k:m(28,80),f:m(32,64),e:m(13,76),a:m(8,86)},{c:[50,46],n:[50,53],s:9,b:[50,68],q:6,k:m(31,82),f:m(35,66),e:m(14,80),a:m(8,88)}],d:3.4},
  cossack:{p:[{c:[50,18],n:[50,26],s:9,b:[50,52],q:5,k:m(14,70),f:m(24,88),e:[[42,40],[58,40]],a:[[48,36],[52,36]]},{c:[32,38],n:[33,46],s:9,b:[32,70],q:5,k:[[18,64],[52,78]],f:[[26,88],[78,88]],e:[[26,58],[42,58]],a:[[34,54],[38,54]]}],d:2.8},
  wipers:{p:[sit({k:[[30,66],[60,66]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[14,82],[44,80]],f:[[30,88],[66,88]],a:m(20,86),e:m(16,64)}),sit({k:[[30,66],[60,66]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[56,80],[86,82]],f:[[34,88],[70,88]],a:m(20,86),e:m(16,64)})],loop:1,d:4},
  ninety:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,62)}),sit({c:[42,40],n:[43,48],k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:[[24,80],[48,82]],e:[[28,64],[54,66]]})],d:3.4},
  ninetySit:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,62)}),sit({c:[50,28],n:[50,36],k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(16,84),e:m(15,60)})],d:3.4},
  ninetySwitch:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(20,86),e:m(16,64)}),sit({k:[[34,64],[66,64]],f:[[30,88],[70,88]],a:m(20,86),e:m(16,64)}),sit({k:[[26,80],[76,82]],f:[[12,88],[50,88]],a:m(20,86),e:m(16,64)})],d:3.6},
  ninetyLift:{p:[sit({k:[[24,82],[74,80]],f:[[50,88],[88,88]],a:m(6,56),e:m(14,52)}),sit({k:[[24,82],[74,76]],f:[[50,88],[90,74]],a:m(6,56),e:m(14,52)})],d:2.8},
  fireLog:{p:[sit({k:[[24,76],[76,76]],f:[[70,76],[28,84]],a:m(22,70),e:m(16,54)}),sit({c:[50,38],n:[50,46],k:[[24,78],[76,78]],f:[[70,78],[28,86]],a:m(18,80),e:m(18,62)})],d:3.4},
  halfLotus:{p:[sit({k:m(25,78),f:[[60,86],[42,86]],a:m(24,74),e:m(16,56)}),sit({k:m(27,80),f:[[62,70],[42,87]],a:m(25,76),e:m(16,56)})],d:3.6},
  lotus:{p:[sit({k:m(26,78),f:[[62,70],[42,86]],a:m(24,74),e:m(16,56)}),sit({k:m(27,80),f:[[62,70],[38,71]],a:m(25,76),e:m(16,56)})],d:3.6},
  crossed:{p:[sit({k:m(25,78),f:[[58,86],[42,86]],a:m(23,74),e:m(16,56)}),sit({c:[50,28],n:[50,36.5],k:m(25,78),f:[[58,86],[42,86]],a:m(23,74),e:m(16,55)})],d:4},
  facepull:{p:[up({e:m(12,42),a:m(5,36)}),up({e:m(19,33),a:m(31,32)})],band:1,d:2.2},
  landmine:{p:[up({b:[47,54],f:m(12,88),k:m(9,72),e:[[32,44],[46,46]],a:[[30,54],[35,54]]}),up({f:m(12,88),k:m(9,72),e:[[41,26],[59,26]],a:[[48,20],[52,20]]}),up({b:[53,54],f:m(12,88),k:m(9,72),e:[[54,46],[68,44]],a:[[65,54],[70,54]]})],rod:[50,96],d:2.8},
  russian:{p:[sit({k:m(8,64),f:m(7,82),e:[[32,54],[44,58]],a:[[26,68],[31,68]]}),sit({k:m(8,64),f:m(7,82),e:[[56,58],[68,54]],a:[[69,68],[74,68]]})],ball:1,d:1.6},
  pigeon:{p:[{c:[50,14],n:[50,22],s:9,b:[50,56],q:5,k:[[28,64],[57,75]],f:[[66,64],[60,89]],e:m(16,42),a:m(20,60)},{c:[50,33],n:[50,41],s:10,b:[50,56],q:5,k:[[28,64],[57,75]],f:[[66,64],[60,89]],e:m(21,52),a:m(13,63)}],g0:box(18,66,62,5)+box(22,71,3,19)+box(74,71,3,19),d:3.6},
  squatTurn:{p:[{c:[50,40],n:[50,47],s:9,b:[50,74],q:5,k:m(21,64),f:m(16,88),e:m(12,64),a:m(8,84)},{c:[52,41],n:[51,48],s:9,b:[50,74],q:5,k:m(21,64),f:m(16,88),e:[[40,66],[70,34]],a:[[42,86],[76,18]]}],d:3}
};
/* mobility drills that read best from the side */
Object.assign(SIDE,{
  figure4:{p:[{h:[54,84],t:-90,f:[78,82],f2:[66,66],a:[58,66],k:1},{h:[54,84],t:-88,f:[70,62],f2:[60,58],a:[58,66]}],k:1,k2:1,e:-1,d:3.4},

  seiza:{p:[{h:[36,80],t:4,f:[34,88],r:[14,20],kx:1},{h:[36,80],t:0,f:[34,88],r:[14,20]}],kneel:1,g:box(26,82,14,7),d:3.6},
  hero:{p:[{h:[36,84],t:4,f:[30,89],r:[14,20]},{h:[36,84],t:0,f:[30,89],r:[14,20]}],kneel:1,d:3.6},
  ankleLift:{p:[{h:[34,79],t:0,f:[32,88],r:[14,18]},{h:[32,77],t:-10,f:[32,88],a:[24,88]}],kneel:1,lift:1,d:3},
  ankleWall:{p:[{h:[48,70],t:4,f:[62,88],f2:[31,87],a:[74,50]},{h:[57,71],t:2,f:[62,88],f2:[33,87],a:[77,52]}],g:'<path class="l" d="M79 18V90"/>',k2:1,d:2.6},
  deepSquat:{p:[{h:[42,77],t:26,f:[50,88],r:[17,12]},{h:[42,78],t:16,f:[50,88],r:[17,10]}],e:-1,d:3.6}
});
// The mobility ladders of library.js, in their order.
const DRILL={hip:['figure4','ninetySit','ninety','pigeon','fireLog','halfLotus','lotus'],groin:['butterfly','butterflyPnf','frog','cossack','butterflyLoad'],knee:['wipers','ninetySwitch','seiza','ninetyLift','hero'],ankle:['ankleWall','deepSquat','ankleLift','squatTurn','crossed']};

/* ---------- drawing ---------- */
const N=v=>v.map(q=>q.toFixed(1)).join(' '),ease=t=>t*t*(3-2*t);
// Frames through all poses: there and back, or round in a circle.
function frames(o){
  const P=o.p,seq=o.loop?[...P,P[0]]:o.one?P:[...P,...P.slice(0,-1).reverse()],out=[],per=Math.max(4,Math.ceil(24/(seq.length-1)));
  for(let i=0;i<seq.length-1;i++)for(let j=0;j<per;j++)out.push([seq[i],seq[i+1],o.loop?j/per:ease(j/per)]);
  const end=seq.length-1;out.push([seq[end-1],seq[end],1]);
  return out;
}
function sideFrame(o,p){
  const s=shoulder(p),k=o.k??1,k2=o.k2??k,e=o.e??-1,neck=[Math.sin((p.t+p.n)*rad),-Math.cos((p.t+p.n)*rad)];
  let kn,an,kn2,an2;
  if(o.kneel){ // knees on the floor in front, shins under the body
    const up=o.lift?Math.max(0,(p.t*-1)*.5):0;
    kn=kn2=[p.h[0]+15.5,FLOOR-2-up];an=an2=p.f;
  }else{[kn,an]=joint(p.h,p.f,LEG,k);[kn2,an2]=joint(p.h,p.f2,LEG,k2)}
  const [el,ha]=joint(s,p.a,ARM,e),[el2,ha2]=joint(s,p.a2,ARM,e);
  const toe=(a,b)=>{const flat=a[1]>84&&!o.kneel;const d=[a[0]-b[0],a[1]-b[1]],l=Math.hypot(...d)||1;return flat&&p.t>-60&&d[1]>4?[a[0]+5,Math.min(FLOOR,a[1]+1.5)]:[a[0]+(-d[1]/l*-4.5)*(Math.abs(d[1])>Math.abs(d[0])?1:0)+(Math.abs(d[0])>=Math.abs(d[1])?1:0),a[1]-(Math.abs(d[0])>=Math.abs(d[1])?4.5:0)]};
  return {head:add(s,[neck[0]*10,neck[1]*10]),body:[p.h,s,add(s,[neck[0]*4,neck[1]*4])],leg:o.kneel?[p.h,kn,an]:[p.h,kn,an,toe(an,kn)],leg2:o.kneel?[p.h,kn2,an2]:[p.h,kn2,an2,toe(an2,kn2)],arm:[s,el,ha],arm2:[s,el2,ha2],belt:[add(p.h,[-3.2*Math.cos(p.t*rad)+Math.sin(p.t*rad)*3,-3.2*Math.sin(p.t*rad)-Math.cos(p.t*rad)*3]),add(p.h,[3.2*Math.cos(p.t*rad)+Math.sin(p.t*rad)*3,3.2*Math.sin(p.t*rad)-Math.cos(p.t*rad)*3])],held:o.on==='s'?add(s,[-4*Math.cos(p.t*rad)+1,-1-3*Math.sin(p.t*rad)]):o.w==='ball'?add(ha,[p.x[0]===50?0:p.x[0],p.x[1]===50?0:p.x[1]]):ha,s,ha,ha2,f:an};
}
const val=(list,f)=>list.map(f).join(';');
let still=false; // a picture without movement, for lists
function anim(tag,cls,attr,list,f,dur,extra=''){
  const v=still?[f(list[still])]:list.map(f);
  return v.every(x=>x===v[0])?`<${tag} class="${cls}" ${attr}="${v[0]}" ${extra}/>`:`<${tag} class="${cls}" ${attr}="${v[0]}" ${extra}><animate attributeName="${attr}" values="${v.join(';')}" dur="${dur}s" repeatCount="indefinite"/></${tag}>`;
}
function dot(cls,r,list,f,dur){
  const l=still?[list[still]]:list,xs=l.map(x=>f(x)[0].toFixed(1)),ys=l.map(x=>f(x)[1].toFixed(1)),a=(n,v)=>v.every(x=>x===v[0])?'':`<animate attributeName="${n}" values="${v.join(';')}" dur="${dur}s" repeatCount="indefinite"/>`;
  return `<circle class="${cls}" r="${r}" cx="${xs[0]}" cy="${ys[0]}">${a('cx',xs)}${a('cy',ys)}</circle>`;
}
const pts=a=>a.map(N).join(' ');
// The square that holds the whole movement, so that small pictures use their space.
let view='';
function crop(points,r,g=''){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  for(const m of g.matchAll(/x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)){xs.push(+m[1],+m[1]+ +m[3]);ys.push(+m[2])}
  for(const m of g.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)){xs.push(+m[1]);ys.push(+m[2])}
  const x0=Math.min(...xs)-r,x1=Math.max(...xs)+r,y0=Math.min(...ys)-r,size=Math.max(70,x1-x0,95-y0);
  view=[(x0+x1)/2-size/2,95-size,size,size].map(n=>n.toFixed(1)).join(' ');
}
function side(o){
  const d=o.d||2.4,P=o.p.map(p=>full(p)),F=frames({...o,p:P}).map(([a,b,t])=>sideFrame(o,blend(a,b,t,o.arc))),L=(c,g)=>anim('polyline',c,'points',F,g,d);
  crop(F.flatMap(f=>[f.head,f.held,...f.body,...f.leg,...f.leg2,...f.arm,...f.arm2]),o.w==='bar'?9:7,o.g);
  const held={bar:()=>dot('w',8,F,f=>f.held,d)+dot('wi',1.8,F,f=>f.held,d),db:()=>dot('w',5.4,F,f=>f.held,d),kb:()=>dot('w',5.4,F,f=>add(f.held,[0,4]),d),ball:()=>dot('w',4.6,F,f=>f.held,d),wheel:()=>dot('o',5,F,f=>f.held,d)}[o.w];
  const band=o.band==='hands'?L('n',f=>pts([f.ha,f.ha2])):o.band?L('n',f=>pts([o.band,o.bandTo==='f'?f.f:f.ha])):'',rod=o.rod?L('r',f=>pts([o.rod,f.ha])):'';
  return (o.floor||`<path class="l" d="M4 ${FLOOR+1}H96"/>`)+(o.g||'')+L('b2',f=>pts(f.leg2))+L('b2',f=>pts(f.arm2))+band+rod+(o.on==='s'?held():'')+L('b',f=>pts(f.leg))+L('b t',f=>pts(f.body))+L('z',f=>pts(f.belt))+dot('h',5.6,F,f=>f.head,d)+(held&&o.on!=='s'?held():'')+L('b',f=>pts(f.arm));
}
function front(o){
  const d=o.d||3,F=frames(o).map(([a,b,t])=>{const M=(x,y)=>Array.isArray(x)?x.map((v,i)=>M(v,y[i])):x+(y-x)*t,p={};for(const k in a)p[k]=M(a[k],b[k]);return p}),L=(c,g)=>anim('polyline',c,'points',F,g,d);
  const S=(p,i)=>[p.n[0]+(i?1:-1)*p.s,p.n[1]+4],Q=(p,i)=>[p.b[0]+(i?1:-1)*p.q,p.b[1]];
  crop(F.flatMap(p=>[p.c,...p.k,...p.f,...p.e,...p.a]),7,(o.g||'')+(o.g0||''));
  const mid=p=>mix(p.a[0],p.a[1],.5),held=(o.band?L('n',p=>pts([p.a[0],p.a[1]])):'')+(o.rod?L('r',p=>pts([o.rod,mid(p)])):'')+(o.ball?dot('w',5,F,mid,d):'');
  return `<path class="l" d="M4 ${FLOOR+1}H96"/>`+(o.g0||'')+L('b2',p=>pts([Q(p,1),p.k[1],p.f[1]]))+L('b',p=>pts([Q(p,0),p.k[0],p.f[0]]))+L('y',p=>pts([S(p,0),S(p,1),Q(p,1),Q(p,0)]))+L('z',p=>pts([add(Q(p,0),[-1,-4]),add(Q(p,1),[1,-4])]))+(o.g||'')+dot('h',5.6,F,p=>p.c,d)+[0,1].map(i=>L('b',p=>pts([S(p,i),p.e[i],p.a[i]]))).join('')+held;
}
const MID={dl:3,powerclean:22,boxjump:12,hangsnatch:22,powersnatch:22};
const has=id=>Object.hasOwn(SIDE,id)||Object.hasOwn(FRONT,id);
function svg(id,name='',fixed=false){
  if(!has(id))return '';
  still=fixed?(MID[id]||8):false;
  const label=String(name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const body=Object.hasOwn(SIDE,id)?side(SIDE[id]):front(FRONT[id]);
  return `<svg class="mv" viewBox="${view}" ${name?`role="img" aria-label="${label}, moving picture"`:'aria-hidden="true"'}>${body}</svg>`;
}
globalThis.MOVES={svg,has,DRILL,ids:[...Object.keys(SIDE),...Object.keys(FRONT)]};
}
