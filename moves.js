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
const hinge={h:[38,65],t:62,a:[54,82],f:[50,88]},tall={h:[52,51],t:-4,a:[54,51],f:[51,86]},catchLow={h:[46,60],t:8,r:[7,-1],f:[50,88]};
const hang=(o={})=>({h:[50,57],t:0,a:[50,10],f:[45,89],...o});
const push=(sy,o={})=>{const l=line(10,86,sy);return {...l,f:[10,86],a:[63.5,88],...o}};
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
  slrdl:{p:[st({r:[3,23]}),{h:[47,55],t:82,r:[-2,23],f:[50,88],f2:[14,50]}],w:'db',arc:'f'},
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
  powersnatch:{p:[hinge,tall,{h:[50,53],t:2,a:[62,26],f:[50,88]},{h:[46,60],t:10,r:[-2,-23],f:[50,88]}],w:'bar',d:2.6},
  hangsnatch:{p:[{h:[41,57],t:46,a:[54,68],f:[50,88]},tall,{h:[50,53],t:2,a:[62,26],f:[50,88]},{h:[46,60],t:10,r:[-2,-23],f:[50,88]}],w:'bar',d:2.4},
  pushpress:{p:[st({r:[6,-1]}),{h:[47,59],t:2,r:[6,-1],f:[50,88]},st({r:[1,-23]})],w:'bar',d:2.2,e:1},
  dbpress:{p:[{h:[45,71],t:0,f:[27,87],f2:[60,88],r:[7,0],r2:[3,20]},{h:[45,71],t:0,f:[27,87],f2:[60,88],r:[1,-23],r2:[3,20]}],w:'db',e:1,k2:1},
  kbswing:{p:[{h:[38,60],t:58,a:[42,72],f:[50,88]},st({r:[23,3]})],w:'kb',d:1.7},
  boxjump:{p:[{h:[28,54],t:0,r:[1,23],f:[28,88]},{h:[22,66],t:40,r:[-16,14],f:[28,88]},{h:[46,38],t:10,r:[14,-14],f:[50,62]},{h:[63,52],t:26,r:[16,8],f:[70,68]},{h:[70,34],t:0,r:[1,23],f:[70,68]}],g:box(56,70,30,20),d:4,one:1},
  cmj:{p:[st(),{h:[43,67],t:42,r:[-13,18],f:[50,88]},{h:[50,41],t:0,r:[2,-23],f:[50,75]}],d:2.9},
  broad:{p:[{h:[18,54],t:0,r:[1,23],f:[18,88]},{h:[12,67],t:44,r:[-16,12],f:[18,88]},{h:[48,50],t:28,r:[16,-14],f:[50,78]},{h:[73,68],t:34,r:[16,10],f:[80,88]},{h:[80,54],t:0,r:[1,23],f:[80,88]}],d:4,one:1},
  depth:{p:[{h:[14,36],t:0,r:[1,23],f:[14,70]},{h:[20,37],t:4,r:[3,22],f:[29,70],f2:[14,70]},{h:[29,44],t:12,r:[-6,21],f:[38,78],f2:[30,72]},{h:[36,67],t:38,r:[-14,14],f:[43,88]},{h:[37,69],t:40,r:[-13,15],f:[43,88]},{h:[56,40],t:8,r:[16,-13],f:[60,64]},{h:[72,48],t:20,r:[14,10],f:[78,66]},{h:[78,32],t:0,r:[1,23],f:[78,66]}],g:box(4,72,20,18)+box(66,68,28,22),d:6.4,one:1},
  medball:{p:[{h:[42,58],t:-6,r:[-6,20],f:[52,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[0,0]},{h:[48,56],t:10,r:[22,4],f:[56,88],f2:[34,88],x:[20,2]}],w:'ball',d:2.4,one:1},
  pushup:{p:[push(65),push(77)],e:-1,d:2.6},
  plyopush:{p:[push(65),push(77),push(55,{a:[62,79]}),push(65)],e:-1,d:2.4,loop:1},
  pullup:{p:[hang(),hang({h:[48,41],a:[50,10],f:[40,71]})],g:rail(50,8),k:1,e:1},
  negpull:{p:[hang({h:[48,41],a:[50,10],f:[40,71]}),hang()],g:rail(50,8),e:1,d:8.5,one:1},
  bandpull:{p:[hang({f:[50,88]}),hang({h:[49,41],a:[50,10],f:[50,73]})],g:rail(50,8),e:1,band:[50,8],bandTo:'f'},
  gichin:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({h:[48,48],a:[50,18],f:[40,78]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',e:1},
  towelhang:{p:[hang({a:[50,18],h:[50,63],f:[41,86]}),hang({a:[50,18],h:[51,63],f:[44,87]})],g:rail(50,6)+'<path class="c" d="M50 6V24"/>',d:3},
  girow:{p:[{...line(8,86,69),a:[62,46],f:[8,86]},{...line(8,86,55),a:[60,46],f:[8,86]}],g:rail(62,30)+'<path class="c" d="M62 30L61 50"/>',e:1},
  dbrow:{p:[{h:[38,58],t:72,r:[-2,23],r2:[8,19],f:[42,88],f2:[30,87]},{h:[38,58],t:72,r:[-15,9],r2:[8,19],f:[42,88],f2:[30,87]}],w:'db',g:box(60,70,28,4)+box(66,74,3,16)+box(80,74,3,16),e:-1},
  dips:{p:[{h:[50,51],t:4,a:[50,50],f:[38,76]},{h:[46,62],t:16,a:[50,50],f:[32,84]}],g:box(36,51,28,3)+box(38,54,3,36)+box(60,54,3,36),e:1},


  plank:{p:[{...line(10,86,75),a:[78,87],f:[10,86]},{...line(10,86,74.4),a:[78,87],f:[10,86]}],e:-1,d:3},
  sideplank:{p:[{...line(12,86,75),a:[80,87],r2:[0,-23],f:[12,86]},{...line(12,86,74.2),a:[80,87],r2:[0,-23],f:[12,86]}],e:-1,d:3},
  copen:{p:[{h:[46,75],t:87,a:[82,87],f:[12.2,70],f2:[20,87],r2:[-14,8]},{h:[46,72.6],t:85,a:[82,87],f:[12.2,70],f2:[20,82],r2:[-14,8]}],g:box(6,74,27,4)+box(10,78,3,12),e:-1,d:3},
  hollow:{p:[back({a:[9,86]}),{h:[55,85],t:-78,f:[88,76.5],a:[10,72]}],d:3,arc:'n'},
  hollowrock:{p:[{h:[54,84],t:-92,f:[86,72],a:[8,82]},{h:[54,84],t:-68,f:[88,84],a:[13,64]}],d:1.8,arc:'n'},
  deadbug:{p:[{h:[58,84],t:-90,f:[78,66],f2:[78,66],a:[34,61],a2:[34,61]},{h:[58,84],t:-90,f:[91,82],f2:[78,66],a:[34,61],a2:[12,80]}],k:1,k2:1,d:2.6},
  vup:{p:[back({r:[-22,2]}),{h:[50,85],t:-32,f:[72,59],r:[20.7,-3.6]}],d:2.4,arc:'n',over:1},

  kneeraise:{p:[hang({f:[50,90]}),hang({h:[52,56],t:-8,f:[62,68]})],g:rail(50,8),d:2.2},
  legraise:{p:[hang({f:[50,90]}),hang({h:[52,55],t:-14,f:[84,44]})],g:rail(50,8),d:2.4,arc:'n'},
  abwheel:{p:[{h:[34,72],t:62,f:[13,87],r:[8.6,22.3]},{h:[45,80],t:84,f:[13,87],r:[23.2,5.5]}],w:'wheel',k:1,d:2.8},
  carry:{p:[{h:[50,54],t:0,f:[60,86],f2:[40,86],r:[1,23],r2:[7,14]},{h:[50,53],t:0,f:[50,88],f2:[46,80],r:[1,23],r2:[0,14]},{h:[50,54],t:0,f:[40,86],f2:[60,86],r:[1,23],r2:[-7,14]},{h:[50,53],t:0,f:[46,80],f2:[50,88],r:[1,23],r2:[0,14]}],w:'db',loop:1,d:1.8},
  getup:{p:[{h:[60,85],t:-90,f:[80,87],f2:[93,87],r:[0,-23.9],a2:[30,88]},{h:[58,84],t:-52,f:[78,87],f2:[91,87],r:[0,-23.9],a2:[30,88]},{h:[52,76],t:-62,f:[76,88],f2:[84,86],r:[0,-23.9],a2:[27,88]},{h:[51,69],t:-40,f:[68,88],f2:[52,87],r:[0,-23.9],a2:[24,72]},{h:[48,71],t:0,f:[63,88],f2:[30,87],r:[0,-23.9],a2:[56,67]},{h:[52,54],t:0,f:[54,88],f2:[50,88],r:[0,-23.9],a2:[54,53]}],w:'kb',d:8,k:1,k2:1},
  neck:{p:[{h:[42,66],t:0,f:[60,88],r:[8,-9.5]},{h:[42,66],t:0,f:[60,88],r:[6.8,-10]}],g:box(30,69,20,21),e:-1,d:3},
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
const inside=(P,fn)=>typeof P[0]==='number'?fn(P):Array.isArray(P[0])?P[0].map((_,i)=>inside(P.map(p=>p[i]),fn)):Object.fromEntries(Object.keys(P[0]).map(k=>[k,inside(P.map(p=>p[k]),fn)]));
// There and back with a short rest at both ends, round in a circle, or once with a rest and a fade.
function frames(o,P,d){
  const T=[],S=[],put=(t,p)=>{T.push(t);S.push(p)};
  P.forEach((p,i)=>put(i,p));let t=P.length-1;
  if(o.loop)put(t+1,P[0]);
  else if(o.one)put(t+.7,P.at(-1));
  else{put(t+=.2,P.at(-1));for(let i=P.length-2;i>=0;i--)put(++t,P[i]);put(t+.2,P[0])}
  const end=T.at(-1),n=Math.min(o.one?120:d>5?72:96,Math.round(d*24));
  return Array.from({length:n+1},(_,i)=>inside(S,V=>curve(T,V,!!o.loop,end*i/n)));
}
// The values that move: hands given from the shoulder stay with it, legs that swing do so around the hip.
function channels(o){
  const all=(k)=>o.p.every(p=>p[k]),near=o.p.every(p=>!p.a),far=o.p.every(p=>p.r2),flat=all('ln'),last={};
  const swing=(key,h,f)=>{const v=[f[0]-h[0],f[1]-h[1]];let g=Math.atan2(v[1],v[0]);if(last[key]!==undefined){while(g-last[key]>Math.PI)g-=2*Math.PI;while(last[key]-g>Math.PI)g+=2*Math.PI}last[key]=g;return [Math.hypot(...v),g]};
  // Arms swing in an arc past the front of the body, never behind it or through the shoulder.
  // A weight travels in a straight line.
  const reach=v=>{if(o.w&&o.w!=='wheel')return v;const g=Math.atan2(v[1],v[0]);return [Math.hypot(...v),o.over?(g>0?g-2*Math.PI:g):g<-2.4?g+2*Math.PI:g]};
  const P=o.p.map(p=>{
    const f=p.f||[50,88],f2=p.f2||f,s=shoulder(p),hand=p.a||add(s,p.r||[1,23]),c={n:p.n||0,x:p.x||[0,0],a:near?reach(p.r||[1,23]):hand};
    if(flat)c.ln=p.ln;else{c.h=p.h;c.t=p.t}
    c.a2=far?reach(p.r2):p.a2||(p.r2?add(s,p.r2):hand);
    c.f=o.arc==='n'?swing('f',p.h,f):f;c.f2=o.arc?swing('f2',p.h,f2):f2;
    return c;
  });
  const own=o.p.some(p=>p.a2||p.r2),turn=(h,v)=>[h[0]+v[0]*Math.cos(v[1]),h[1]+v[0]*Math.sin(v[1])];
  return {P,back(c){
    const q={...c,...(flat?line(...c.ln):{})},s=shoulder(q);
    const arm=o.w&&o.w!=='wheel'?add:turn;q.a=near?arm(s,c.a):c.a;q.a2=!own?q.a:far?arm(s,c.a2):c.a2;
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
  const [el,ha]=joint(s,p.a,ARM,e),[el2,ha2]=joint(s,p.a2,ARM,e);
  // The foot points to the front of the shin, and turns flat as it comes down to the floor.
  const part=v=>Math.min(1,Math.max(0,v)),toe=(a,b,side)=>{const dx=a[0]-b[0],dy=a[1]-b[1],l=Math.hypot(dx,dy)||1,w=ease(part((a[1]-76)/10))*ease(part((dy/l-.3)/.45));return [a[0]+4.8*(side*dy/l*(1-w)+w),Math.min(FLOOR,a[1]+4.8*(-side*dx/l*(1-w)+.3*w))]};
  const up=dir(p.t),fr=[Math.cos(p.t*rad),Math.sin(p.t*rad)],at=(u,v)=>[p.h[0]+up[0]*u+fr[0]*v,p.h[1]+up[1]*u+fr[1]*v];
  const M={quad:strip(p.h,kn,.18,.86,1.5,k),ham:strip(p.h,kn,.22,.86,-1.7,k),groin:strip(p.h,kn,.12,.88,0,k),hip:[at(-.5,-2.2),at(2,-1.6)],glute:[at(-.8,-2.6),at(3,-2.4)],calf:strip(kn,an,.12,.52,-1.2,k),chest:[at(15.5,3.2),at(20,2.9)],abs:[at(4.5,2.6),at(12.5,2.9)],side:[at(5,.4),at(14,.4)],lat:[at(11.5,-2.8),at(20,-2.8)],low:[at(4,-2.6),at(10,-2.6)],delt:strip(s,el,0,.22,.4,e),bi:strip(s,el,.32,.88,-1,e),tri:strip(s,el,.3,.88,1,e),fore:strip(el,ha,.08,.78,0,e),neck:[add(s,[neck[0]*2.5,neck[1]*2.5]),add(s,[neck[0]*5,neck[1]*5])]};
  return {M,head:add(s,[neck[0]*10.6,neck[1]*10.6]),neck:[s,add(s,[neck[0]*6,neck[1]*6])],trunk:[at(-1,-3),at(9,-2.4),at(20,-3.6),at(24.5,-1.4),at(24.5,1.6),at(19,4),at(9,2.9),at(-1,2.6)],thigh:[p.h,kn],shin:[kn,an],foot:o.kneel?[an,add(an,[-3,.6])]:[an,toe(an,kn,k)],thigh2:[p.h,kn2],shin2:[kn2,an2],foot2:o.kneel?[an2,add(an2,[-3,.6])]:[an2,toe(an2,kn2,k2)],arm:[s,el],hand:[el,ha],arm2:[s,el2],hand2:[el2,ha2],belt:[at(3,-3.8),at(3,3.7)],held:o.on==='s'?add(s,[-4*Math.cos(p.t*rad)+1,-1-3*Math.sin(p.t*rad)]):o.w==='ball'?add(ha,p.x):ha,s,ha,ha2,f:an};
}
function anim(tag,cls,attr,list,f,dur,extra=''){
  const v=list.map(f);
  return v.every(x=>x===v[0])?`<${tag} class="${cls}" ${attr}="${v[0]}" ${extra}/>`:`<${tag} class="${cls}" ${attr}="${v[0]}" ${extra}><animate attributeName="${attr}" values="${v.join(';')}" dur="${dur}s" repeatCount="indefinite"/></${tag}>`;
}
function dot(cls,r,list,f,dur){
  const xs=list.map(x=>+f(x)[0].toFixed(2)),ys=list.map(x=>+f(x)[1].toFixed(2)),a=(n,v)=>v.every(x=>x===v[0])?'':`<animate attributeName="${n}" values="${v.join(';')}" dur="${dur}s" repeatCount="indefinite"/>`;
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
const fade=(o,d,one,x)=>o.one&&!one?`<g>${x}<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.95;1" dur="${d}s" repeatCount="indefinite"/></g>`:x;
const ground=`<path class="l" d="M-30 ${FLOOR+1}H130"/>`;
function side(o,work,one){
  const d=+((o.d||2.4)*(o.loop||o.one?1:1.3)).toFixed(2),{P,back}=channels(o),F=(one===undefined?frames(o,P,d):[P[Math.min(one,P.length-1)]]).map(p=>sideFrame(o,back(p))),L=(c,g)=>anim('polyline',c,'points',F,f=>pts(g(f)),d),A=(c,g)=>anim('polygon',c,'points',F,f=>pts(g(f)),d);
  crop(F.flatMap(f=>[f.head,f.held,...f.thigh,...f.shin,...f.foot,...f.thigh2,...f.shin2,...f.foot2,...f.arm,...f.hand,...f.arm2,...f.hand2]),o.w==='bar'?9:7,o.g);
  const held={bar:()=>dot('w',8,F,f=>f.held,d)+dot('wi',1.8,F,f=>f.held,d),db:()=>dot('w',5,F,f=>f.held,d),kb:()=>dot('w',5.2,F,f=>add(f.held,[0,4]),d),ball:()=>dot('w',4.8,F,f=>f.held,d),wheel:()=>dot('o',5,F,f=>f.held,d)}[o.w];
  const band=o.band?L('n',f=>[o.band,o.bandTo==='f'?f.f:f.ha]):'',on=(...k)=>k.filter(x=>work.includes(x)).map(k=>L('m m-'+k,f=>f.M[k])).join('');
  return (o.floor||ground)+(o.g||'')+fade(o,d,one!==undefined,L('b2 th',f=>f.thigh2)+L('b2 sh',f=>f.shin2)+L('b2 ft',f=>f.foot2)+L('b2 ar',f=>f.arm2)+L('b2 ha',f=>f.hand2)+band+(o.on==='s'?held():'')
    +L('b nk',f=>f.neck)+A('b tr',f=>f.trunk)+on('neck','chest','abs','side','lat','low')+L('b th',f=>f.thigh)+L('b sh',f=>f.shin)+L('b ft',f=>f.foot)+on('quad','ham','groin','calf','glute','hip')+L('z',f=>f.belt)+dot('h',5.4,F,f=>f.head,d)+(held&&o.on!=='s'?held():'')+L('b ar',f=>f.arm)+L('b ha',f=>f.hand)+on('delt','bi','tri','fore'));
}
// Hands that come towards the viewer grow.
function fist(o,F,mid,d){
  const w=F.map(p=>(p.e[0][0]-F[0].e[0][0])/((o.p[1].e[0][0]-o.p[0].e[0][0])||1)),r=F.length>1?w.map(u=>(o.fist[0]+(o.fist[1]-o.fist[0])*u).toFixed(2)):[o.fist[1]],[x,y]=mid(F[0]);
  return `<circle class="k" cx="${x}" cy="${y}" r="${r[0]}">${r.length>1?`<animate attributeName="r" values="${r.join(';')}" dur="${d}s" repeatCount="indefinite"/>`:''}</circle>`;
}
function front(o,work,one){
  const d=+((o.d||3)*(o.loop?1:1.25)).toFixed(2),F=one===undefined?frames(o,o.p,d):[o.p[Math.min(one,o.p.length-1)]],L=(c,g)=>anim('polyline',c,'points',F,p=>pts(g(p)),d),A=(c,g)=>anim('polygon',c,'points',F,p=>pts(g(p)),d);
  const S=(p,i)=>[p.n[0]+(i?1:-1)*p.s,p.n[1]+4],Q=(p,i)=>[p.b[0]+(i?1:-1)*p.q,p.b[1]],C=(p,u,x)=>{const n=[p.n[0],p.n[1]+3];return [n[0]+(p.b[0]-n[0])*u+x,n[1]+(p.b[1]-n[1])*u]};
  crop(F.flatMap(p=>[p.c,...p.k,...p.f,...p.e,...p.a]).concat(o.pull?[o.pull]:[]),7,(o.g||'')+(o.g0||''));
  const mid=p=>between(p.a[0],p.a[1],.5),held=(o.band?L('n',p=>[p.a[0],p.a[1]]):'')+(o.pull?L('n',p=>[o.pull,mid(p)]):'')+(o.fist?fist(o,F,mid,d):'')+(o.rod?L('r',p=>[o.rod,mid(p)]):'')+(o.ball?dot('w',5,F,mid,d):''),two=f=>[0,1].map(f).join(''),on=(k,f)=>work.includes(k)?f():'';
  const leg=i=>L('fb th',p=>[Q(p,i),p.k[i]])+L('fb sh',p=>[p.k[i],p.f[i]])+L('fb ft',p=>[p.f[i],p.f[i]])+(work.some(k=>['groin','quad'].includes(k))?L('m m-groin',p=>strip(Q(p,i),p.k[i],.1,.88,0,1)):'')+on('hip',()=>L('m m-hip',p=>strip(Q(p,i),p.k[i],0,.34,0,1)))+on('calf',()=>L('m m-calf',p=>strip(p.k[i],p.f[i],.1,.55,0,1)));
  return ground+(o.g0||'')+L('fb nk',p=>[p.n,p.c])+A('fb tr',p=>[S(p,0),S(p,1),Q(p,1),Q(p,0)])+on('side',()=>two(i=>L('m m-side',p=>[C(p,.42,i?5:-5),C(p,.82,i?4:-4)])))+on('abs',()=>L('m m-abs',p=>[C(p,.45,0),C(p,.8,0)]))+on('lat',()=>two(i=>L('m m-lat',p=>[C(p,.2,i?6:-6),C(p,.5,i?5:-5)])))+leg(1)+leg(0)+L('z',p=>[add(Q(p,0),[-3,-3]),add(Q(p,1),[3,-3])])+(o.g||'')+dot('h',5.4,F,p=>p.c,d)+two(i=>L('fb ar',p=>[S(p,i),p.e[i]])+L('fb ha',p=>[p.e[i],p.a[i]])+on('delt',()=>L('m m-delt',p=>strip(S(p,i),p.e[i],0,.25,0,1))))+held;
}
// The pose that tells the most, for lists.
const BEST={dl:0,trap:0,cleanpull:0,powerclean:2,hangclean:2,powersnatch:3,hangsnatch:3,pushpress:2,boxjump:2,cmj:2,broad:2,depth:4,kbswing:0,negpull:0,getup:4,run:0,hill:0};
const has=id=>Object.hasOwn(SIDE,id)||Object.hasOwn(FRONT,id),made=new Map();
function svg(id,name='',fixed=false){
  if(!has(id))return '';
  const key=id+(fixed?'!':'');
  if(!made.has(key)){const one=fixed?BEST[id]??1:undefined,work=(WORK[id]||'').split(' '),body=Object.hasOwn(SIDE,id)?side(SIDE[id],work,one):front(FRONT[id],work,one);made.set(key,[view,body])}
  const [box,body]=made.get(key),label=String(name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  return `<svg class="mv" viewBox="${box}" ${name?`role="img" aria-label="${label}, moving picture"`:'aria-hidden="true"'}>${body}</svg>`;
}
globalThis.MOVES={svg,has,muscles,DRILL,ids:[...Object.keys(SIDE),...Object.keys(FRONT)]};
}
