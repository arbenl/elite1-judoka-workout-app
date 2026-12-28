// Data only: standards, exercises, mobility paths. Loads are in pounds, jumps in cm, runs in metres.
{
const S = [
  // lo/hi are goals; bw:true multiplies by bodyweight. rm = the rep-max the goal is stated in.
  {id:'bs',n:'Back squat',kind:'load',rm:3,lo:2,hi:2.25,bw:true,w:1.3,grp:'Strength'},
  {id:'bn',n:'Bench press',kind:'load',rm:3,lo:1.5,hi:1.5,bw:true,w:1.1,grp:'Strength'},
  {id:'dl',n:'Deadlift',kind:'load',rm:3,lo:2,hi:2.25,bw:true,w:1.1,grp:'Strength'},
  {id:'fs',n:'Front squat',kind:'load',rm:1,lo:405,hi:405,w:1.1,grp:'Strength'},
  {id:'pc',n:'Power clean',kind:'load',rm:1,lo:1.3,hi:1.5,bw:true,w:1,grp:'Power'},
  {id:'sn',n:'Snatch',kind:'load',rm:1,lo:1,hi:1.2,bw:true,w:.7,grp:'Power'},
  {id:'vj',n:'Vertical jump',kind:'cm',lo:85,hi:90,w:.8,grp:'Power'},
  {id:'bj',n:'Broad jump',kind:'cm',lo:263,hi:263,w:.8,grp:'Power'},
  {id:'pu',n:'Strict pull-ups',kind:'reps',lo:20,hi:25,w:1.1,grp:'Endurance'},
  {id:'gi',n:'Judogi chin-ups',kind:'reps',lo:30,hi:30,w:1,grp:'Endurance'},
  {id:'ps',n:'Push-ups',kind:'reps',lo:60,hi:60,w:.9,grp:'Endurance'},
  {id:'pl',n:'Front plank',kind:'sec',lo:360,hi:360,w:.45,grp:'Endurance'},
  {id:'cp',n:'12-minute Cooper run',kind:'m',lo:3200,hi:3200,w:1.3,grp:'Endurance'}
];
// n name, c cue, t load|bw|sec|m, ref standard it scales from, k ratio to that max, s seconds per rep, a areas, alt swaps
const X = {
  bs:{n:'Back squat',t:'load',ref:'bs',k:1,s:4,a:['legs'],alt:['boxsq','fs','bss'],c:'Brace before you unlock. Hips and chest rise together.'},
  fs:{n:'Front squat',t:'load',ref:'fs',k:1,s:4,a:['legs'],alt:['bs','goblet','bss'],c:'Elbows high, sit straight down, drive the elbows up out of the hole.'},
  dl:{n:'Deadlift',t:'load',ref:'dl',k:1,s:4,a:['back','legs'],alt:['trap','rdl'],c:'Pull the slack out, push the floor away, bar stays on the legs.'},
  bn:{n:'Bench press',t:'load',ref:'bn',k:1,s:4,a:['push'],alt:['dbbench','floor'],c:'Shoulder blades pinned, feet driving, pause lightly on the chest.'},
  boxsq:{n:'Box squat',t:'load',ref:'bs',k:.85,s:4,a:['legs'],alt:['bs'],c:'Sit back to a parallel box, stay tight, stand hard.'},
  trap:{n:'Trap-bar deadlift',t:'load',ref:'dl',k:1.05,s:4,a:['back','legs'],alt:['dl'],c:'Stand it up with your legs. Easier on the low back than straight bar.'},
  dbbench:{n:'Dumbbell bench press',t:'load',ref:'bn',k:.4,s:4,a:['push'],alt:['bn'],per:'each hand',c:'Lower under control, elbows about 45 degrees.'},
  floor:{n:'Floor press',t:'load',ref:'bn',k:.9,s:4,a:['push'],alt:['bn'],c:'Triceps touch down, pause, press. Kinder to sore shoulders.'},
  goblet:{n:'Goblet squat',t:'load',ref:'fs',k:.28,s:4,a:['legs'],alt:['fs'],c:'Elbows inside the knees, tall chest.'},
  bss:{n:'Rear-foot-elevated split squat',t:'load',ref:'bs',k:.22,s:4,a:['legs'],alt:['revlunge'],side:1,per:'each hand',c:'Drop straight down, front heel stays planted.'},
  revlunge:{n:'Reverse lunge',t:'load',ref:'bs',k:.2,s:4,a:['legs'],alt:['bss','stepup'],side:1,per:'each hand',c:'Long step back, push through the front foot.'},
  stepup:{n:'Dumbbell step-up',t:'load',ref:'bs',k:.18,s:4,a:['legs'],alt:['revlunge'],side:1,per:'each hand',c:'No push from the bottom foot.'},
  rdl:{n:'Romanian deadlift',t:'load',ref:'dl',k:.75,s:4,a:['back','legs'],alt:['slrdl','backext'],c:'Hips back until the hamstrings stop you, then stand.'},
  slrdl:{n:'Single-leg Romanian deadlift',t:'load',ref:'dl',k:.18,s:4,a:['legs'],alt:['rdl'],side:1,per:'each hand',c:'Hips square to the floor. This is your uchi-mata balance.'},
  powerclean:{n:'Power clean',t:'load',ref:'pc',k:1,s:5,a:['back','legs'],alt:['hangclean','cleanpull'],c:'Patient off the floor, violent at the hip, fast elbows.'},
  hangclean:{n:'Hang power clean',t:'load',ref:'pc',k:.92,s:4,a:['back','legs'],alt:['cleanpull'],c:'Hinge to mid-thigh, jump, catch tall.'},
  cleanpull:{n:'Clean pull',t:'load',ref:'pc',k:1.1,s:4,a:['back','legs'],alt:['kbswing'],c:'Finish tall with a big shrug. No early arm bend.'},
  powersnatch:{n:'Power snatch',t:'load',ref:'sn',k:.9,s:5,a:['back','legs','push'],alt:['hangsnatch','kbswing'],c:'Keep it close and punch into a strong overhead.'},
  hangsnatch:{n:'Hang power snatch',t:'load',ref:'sn',k:.85,s:4,a:['back','legs','push'],alt:['kbswing'],c:'Shoulders over the bar, snap the hips, meet the bar.'},
  ohs:{n:'Overhead squat',t:'load',ref:'sn',k:.95,s:4,a:['legs','push'],alt:['fs'],c:'Push up into the bar the whole way down.'},
  pushpress:{n:'Push press',t:'load',ref:'bn',k:.65,s:3,a:['push'],alt:['dbpress'],c:'Short dip, drive through the heels, lock out.'},
  dbpress:{n:'Half-kneeling dumbbell press',t:'load',ref:'bn',k:.22,s:3,a:['push'],alt:['pushpress'],side:1,per:'one hand',c:'Squeeze the back glute, ribs down.'},
  kbswing:{n:'Kettlebell swing',t:'load',ref:'dl',k:.22,s:2,a:['back'],alt:['cleanpull'],c:'Hinge, snap, float. The arms are ropes.'},
  boxjump:{n:'Box jump',t:'bw',s:4,a:['legs'],alt:['cmj'],c:'Full intent every rep. Step down.'},
  cmj:{n:'Vertical jump',t:'bw',s:4,a:['legs'],alt:['boxjump'],c:'Fast dip, big arm swing, reach.'},
  broad:{n:'Broad jump',t:'bw',s:5,a:['legs'],alt:['boxjump'],c:'Throw the arms, push the ground back, stick the landing.'},
  depth:{n:'Depth jump to box',t:'bw',s:5,a:['legs'],alt:['boxjump'],c:'Step off a low box and get off the floor fast.'},
  medball:{n:'Rotational med-ball throw',t:'bw',s:3,a:['core'],alt:['landmine'],side:1,c:'Turn from the back hip, as if entering a throw.'},
  plyopush:{n:'Explosive push-up',t:'bw',s:3,a:['push'],alt:['pushup'],c:'Hands leave the floor. Stop when speed drops.'},
  pullup:{n:'Strict pull-up',t:'bw',std:'pu',s:3,a:['back','grip'],alt:['negpull','bandpull'],c:'Dead hang to chin over. No kick.'},
  negpull:{n:'Pull-up negative',t:'bw',s:6,a:['back','grip'],alt:['pullup'],c:'Jump to the top, five seconds down.'},
  bandpull:{n:'Band-assisted pull-up',t:'bw',s:3,a:['back'],alt:['pullup'],c:'Same strict line, more reps.'},
  gichin:{n:'Judogi chin-up',t:'bw',std:'gi',s:3,a:['back','grip'],alt:['towelhang','pullup'],c:'Gi over the bar, grip sleeve and lapel, thumbs up.'},
  towelhang:{n:'Judogi dead hang',t:'sec',s:1,a:['grip'],alt:['gichin'],c:'Shoulders packed. Crush the cloth.'},
  girow:{n:'Judogi inverted row',t:'bw',s:3,a:['back','grip'],alt:['dbrow'],c:'Pull the lapels to your ribs, body like a board.'},
  dbrow:{n:'Dumbbell row',t:'load',ref:'dl',k:.24,s:3,a:['back','grip'],alt:['girow'],side:1,per:'one hand',c:'Pull to the hip. This is your sleeve hand.'},
  pushup:{n:'Push-up',t:'bw',std:'ps',s:1.5,a:['push'],alt:['dips','plyopush'],c:'Chest to the floor, full lockout, ribs down.'},
  dips:{n:'Dip',t:'bw',s:3,a:['push'],alt:['pushup'],c:'Shoulders to elbow height, no deeper.'},
  facepull:{n:'Band pull-apart',t:'bw',s:2,a:[],alt:['girow'],c:'Thumbs back, squeeze between the shoulder blades.'},
  plank:{n:'Front plank',t:'sec',std:'pl',s:1,a:['core'],alt:['hollow'],c:'Squeeze glutes, pull elbows to toes, breathe behind the brace.'},
  hollow:{n:'Hollow hold',t:'sec',s:1,a:['core'],alt:['deadbug'],c:'Low back glued to the floor.'},
  deadbug:{n:'Dead bug',t:'bw',s:3,a:['core'],alt:['hollow'],side:1,c:'Exhale fully as the leg reaches.'},
  hollowrock:{n:'Hollow rock',t:'bw',s:1.5,a:['core'],alt:['hollow'],c:'Rock as one piece.'},
  kneeraise:{n:'Hanging knee raise',t:'bw',s:3,a:['core','grip'],alt:['vup'],c:'Curl the pelvis up. No swing.'},
  legraise:{n:'Hanging leg raise',t:'bw',s:3,a:['core','grip'],alt:['kneeraise','vup'],c:'Toes to the bar if you own it, to parallel if not.'},
  pallof:{n:'Pallof press',t:'bw',s:3,a:['core'],alt:['deadbug'],side:1,c:'Do not let the band turn you.'},
  landmine:{n:'Landmine rotation',t:'bw',s:3,a:['core'],alt:['russian','medball'],side:1,c:'Pivot the back foot, arms long.'},
  russian:{n:'Russian twist',t:'bw',s:1.2,a:['core'],alt:['landmine'],c:'Turn the ribs, not only the arms. Count both sides.'},
  abwheel:{n:'Ab wheel rollout',t:'bw',s:4,a:['core'],alt:['deadbug','plank'],c:'Tuck the tail first. Stop before the back sags.'},
  sideplank:{n:'Side plank',t:'sec',s:1,a:['core'],alt:['copen'],side:1,c:'Straight line from ear to ankle.'},
  copen:{n:'Copenhagen plank',t:'sec',s:1,a:['core','legs'],alt:['sideplank'],side:1,c:'Top knee on the bench to start. Protects the groin.'},
  vup:{n:'V-up',t:'bw',s:2,a:['core'],alt:['hollowrock'],c:'Hands and feet meet over the hips.'},
  carry:{n:'Suitcase carry',t:'load',ref:'dl',k:.22,s:.9,a:['core','grip'],alt:['sideplank'],unit:'m',side:1,per:'one hand',c:'Walk tall. Do not lean away from the weight.'},
  getup:{n:'Turkish get-up',t:'load',ref:'bn',k:.17,s:22,a:['core','push'],alt:['sideplank'],side:1,per:'one hand',c:'Eyes on the bell. Own each position.'},
  neck:{n:'Neck isometric, four ways',t:'sec',s:1,a:['core'],alt:['deadbug'],c:'Press into your hand front, back, left and right. Split the time evenly.'},
  backext:{n:'Back extension',t:'bw',s:3,a:['back'],alt:['rdl'],c:'Move at the hip, finish with the glutes.'}
};
// Each level: name, dose, how, pass (criterion to clear before moving on). Warm-up uses warm (short dose).
const M = [
  {id:'hip',n:'Hip rotation',why:'Lotus is mostly outer-hip rotation. If the hip will not turn, the knee pays for it.',lv:[
    {n:'Lying figure four',d:'2 × 60 s each side',c:'On your back, ankle on the opposite knee, pull the thigh in. Keep the top foot flexed.',p:'Shin sits level without pulling hard'},
    {n:'90/90 sit',d:'2 × 60 s each side',c:'Front and back knees both at 90 degrees. Sit tall over the front shin.',p:'Both sit bones close to the floor, hands free'},
    {n:'90/90 fold with contractions',d:'3 rounds each side: 30 s fold, 10 s press shin down, 10 s lift',c:'Fold with a long spine, press the shin into the floor, then try to lift it.',p:'Forearms reach the floor each side'},
    {n:'Elevated pigeon',d:'2 × 75 s each side',c:'Front shin flat on a bench or bed at hip height, fold over it.',p:'Shin flat and parallel to the edge, no knee sensation'},
    {n:'Fire log pose',d:'2 × 60 s each side',c:'Stack one shin on the other, ankle over knee. Put a block under a floating knee.',p:'Top knee rests on the bottom ankle'},
    {n:'Half lotus on a cushion',d:'3 × 45 s each side',c:'Sit on a cushion. Lift the shin with both hands and turn from the hip. Foot rests in the hip crease.',p:'Knee settles near the floor for 2 min, zero knee sensation'},
    {n:'Full lotus',d:'3 × 20 to 60 s, swap the top leg',c:'Half lotus first, then bring the second foot over. Leave the pose slowly, by hand.',p:'2 min each way, calm breathing'}]},
  {id:'groin',n:'Groin and adductors',why:'Lets the knees drop toward the floor, and helps wide seoi-nage and sumi-gaeshi entries.',lv:[
    {n:'Butterfly sit',d:'2 × 60 s',c:'Soles together, sit on a cushion, grow tall. Do not bounce the knees.',p:'Knees at or below hip height'},
    {n:'Butterfly contract and relax',d:'4 rounds: 10 s press knees up into hands, 20 s relax lower',c:'Press gently, breathe out, let the knees drop.',p:'Knees within two fists of the floor'},
    {n:'Frog stretch',d:'2 × 75 s',c:'On forearms, knees wide on a mat, rock the hips back slowly.',p:'Hips level with the knees, no pinching'},
    {n:'Cossack squat',d:'3 × 6 each side',c:'Sit into one hip, other leg long, chest up.',p:'Full depth with the heel down'},
    {n:'Loaded butterfly',d:'3 × 45 s with light plates on the thighs',c:'5 to 10 lb each side. Lift the knees slightly, then relax down.',p:'Knees within one fist of the floor'}]},
  {id:'knee',n:'Hip turn-in and knee flexion',why:'Balances the outward work and builds the deep knee bend lotus and ne-waza both need.',lv:[
    {n:'Windshield wipers',d:'2 × 10 each side',c:'Seated, feet wide, drop both knees side to side slowly.',p:'Knees touch the floor with hands behind you'},
    {n:'90/90 switches',d:'2 × 8 each side',c:'Turn from side to side with heels planted.',p:'Smooth switches without hands'},
    {n:'Seiza on a block',d:'2 × 60 s',c:'Kneel and sit on a block between the heels. Raise it if the knees complain.',p:'Sit on your heels for 2 min in comfort'},
    {n:'90/90 rear-leg lift-offs',d:'3 × 5 each side, 3 s holds',c:'Lift the back foot, then the back knee, while staying tall.',p:'Clean lift with no lean'},
    {n:'Hero pose',d:'2 × 60 s',c:'Hips between the heels, on a thin block first, feet straight back.',p:'Sit bones down for 2 min, zero knee pain'}]},
  {id:'ankle',n:'Ankles and spine',why:'Soft ankles let the foot rest in the hip crease. A tall spine is what makes lotus comfortable.',lv:[
    {n:'Knee-to-wall ankle rocks',d:'2 × 12 each side',c:'Heel down, knee travels over the little toe.',p:'Knee touches with the foot 10 cm away'},
    {n:'Deep squat hold',d:'2 × 60 s',c:'Elbows press the knees out. Hold a post if you need to.',p:'2 min with heels down, no support'},
    {n:'Kneeling ankle stretch',d:'2 × 45 s',c:'Tops of the feet flat, sit back, lift the knees slightly.',p:'Knees lift with no cramp'},
    {n:'Deep squat with rotation',d:'2 × 6 each side',c:'In the deep squat, one hand down, the other reaches to the ceiling.',p:'Chest turns to the side wall'},
    {n:'Tall cross-legged sit',d:'5 min, swap legs halfway',c:'Hips higher than knees. Breathe slowly through the nose.',p:'5 min without slumping'}]}
];
// A standard behaves as untested above this multiple of bodyweight until the person confirms it.
const PLAUSIBLE={bs:3.6,bn:2.6,dl:4.2,fs:3,pc:2.2,sn:1.8};
// Used only when a lift has no tested number, as a multiple of bodyweight.
const GUESS={bs:1.2,bn:.9,dl:1.5,fs:1,pc:.8,sn:.5};
const OLYMPIC=['powerclean','hangclean','cleanpull','powersnatch','hangsnatch','ohs'];
// The only substitutions Claude may make: each is an easier version of the first.
const EASIER={bs:['boxsq','goblet'],fs:['goblet'],dl:['rdl'],bn:['floor','dbbench'],boxsq:['goblet'],bss:['stepup'],revlunge:['stepup'],rdl:['backext'],powerclean:['kbswing'],hangclean:['kbswing'],cleanpull:['kbswing'],powersnatch:['kbswing'],hangsnatch:['kbswing'],ohs:['goblet'],pushpress:['dbpress'],depth:['boxjump'],pullup:['bandpull'],gichin:['bandpull','towelhang'],dbrow:['girow'],legraise:['kneeraise'],vup:['hollow'],abwheel:['deadbug'],copen:['sideplank'],hollow:['deadbug'],hollowrock:['hollow'],getup:['sideplank'],landmine:['pallof'],russian:['pallof']};
// Sharp pain: besides every exercise that trains the area (its a list), these load it too.
const PAIN={
  legs:['kbswing','carry','backext','medball','landmine','deadbug','pushpress','dbpress','getup','vup','legraise','kneeraise','sideplank'],
  back:['bs','fs','boxsq','goblet','bss','revlunge','stepup','slrdl','pushpress','carry','russian','landmine','medball','vup','legraise','kneeraise','hollowrock','hollow','abwheel','depth','broad','boxjump','cmj','getup','ohs','kbswing','dbrow','girow','plank','sideplank','copen'],
  push:['plank','abwheel','sideplank','copen','pullup','negpull','bandpull','gichin','towelhang','girow','dbrow','carry','facepull','kneeraise','legraise','bs','fs','boxsq','goblet','powerclean','hangclean','cleanpull','kbswing','medball','landmine','pallof'],
  core:['bs','fs','boxsq','goblet','dl','trap','rdl','slrdl','bss','revlunge','stepup','powerclean','hangclean','cleanpull','powersnatch','hangsnatch','kbswing','pushpress','backext','pullup','negpull','gichin','pushup','plyopush','dips','girow','boxjump','cmj','broad','depth'],
  grip:['dl','trap','rdl','slrdl','kbswing','powerclean','hangclean','cleanpull','powersnatch','hangsnatch','ohs','bss','revlunge','stepup','dbbench','dbpress','bandpull','getup','goblet','pushpress','landmine','medball','bn','floor','facepull','pallof','dips']
};
// What a sharp-pain area still allows for running, biking and mobility.
const PAIN_COND={legs:[],back:[],push:['run'],core:[],grip:['run']};
const PAIN_TRACK={legs:[],back:[],push:['hip','groin','knee'],core:['hip','groin','knee'],grip:['hip','groin','knee','ankle']};
const TEST_ITEM={bs:'bs',bn:'bn',dl:'dl',fs:'fs',pc:'powerclean',sn:'powersnatch',vj:'cmj',bj:'broad',pu:'pullup',gi:'gichin',ps:'pushup',pl:'plank'};
// One short cue for each phase of a movement, shown when the figure is stopped there.
const CUE_SQUAT={Down:'Brace, knees follow the toes',Hold:'The whole foot stays down',Up:'Hips and chest rise together'},CUE_PULLUP={Up:'Elbows drive towards the ribs',Hold:'Chin clears, neck stays long',Down:'Lower to long arms, slowly'},
CUE_BENCH={Down:'Shoulder blades pinned, lower slowly',Hold:'Touch lightly, never bounce',Up:'Press up and slightly back'},CUE_HINGE={Down:'Hips go back, spine stays long',Hold:'Weight close, hamstrings tight',Up:'Push the hips forward'},
CUE_CLEAN={Drive:'Hips and knees extend hard',Under:'Drop quickly beneath the bar',Catch:'Elbows high, knees soft',Stand:'Stand tall, elbows stay high',Lower:'Bring it down under control'},CUE_SNATCH={...CUE_CLEAN,Drive:'Extend hard, bar stays close',Under:'Pull yourself beneath the bar',Catch:'Arms locked, bar over midfoot',Stand:'Stand tall, bar stays balanced'},
CUE_JUMP={Load:'Quick dip, arms swing back',Drive:'Push the floor away',Fly:'Long body, eyes ahead',Land:'Land softly, knees over toes',Stand:'Stand up before the next'};
const CUES={bs:CUE_SQUAT,boxsq:{...CUE_SQUAT,Hold:'Sit, stay tight, never drop'},fs:{...CUE_SQUAT,Up:'Drive up, elbows stay high'},goblet:{...CUE_SQUAT,Hold:'Elbows inside the knees'},ohs:{Down:'Arms locked, bar over midfoot',Hold:'The whole foot stays down',Up:'Rise slowly, push the bar up'},
bss:{Down:'Drop straight, front foot flat',Hold:'Front knee follows the toes',Up:'Push through the front foot'},revlunge:{Down:'Step back softly, stay tall',Hold:'Back knee just above floor',Up:'Push through the front foot'},
dl:{Pull:'Push the floor away',Hold:'Stand tall, never lean back',Lower:'Hips back, bar stays close',Set:'Brace before every pull'},trap:{Up:'Push the floor away',Hold:'Stand tall, never lean back',Down:'Hips back, chest stays up'},rdl:CUE_HINGE,slrdl:{...CUE_HINGE,Down:'Hips level, reach back long'},
bn:CUE_BENCH,floor:{...CUE_BENCH,Hold:'Elbows rest, stay tight'},dbbench:CUE_BENCH,pushup:{Down:'One straight line, elbows close',Hold:'Chest just above the floor',Up:'Push the floor away'},
powerclean:{Pull:'Push the floor, bar close',...CUE_CLEAN},hangclean:{Hinge:'Shoulders over the bar',...CUE_CLEAN},powersnatch:{Pull:'Push the floor, bar close',...CUE_SNATCH},hangsnatch:{Hinge:'Shoulders over the bar',...CUE_SNATCH},
pushpress:{Dip:'Short dip, chest stays up',Drive:'Legs start the press',Press:'Head through, arms lock',Hold:'Bar over midfoot',Lower:'Knees soften as it lands'},
pullup:{Set:'Still body, shoulders engaged',Pull:'Elbows drive towards the ribs',Hold:'Chin clears, neck stays long',Lower:'Lower to long arms, slowly'},gichin:{...CUE_PULLUP,Up:'Grip the gi, elbows down'},bandpull:CUE_PULLUP,
kbswing:{Snap:'Hips snap, arms stay loose',Float:'Bell floats, body tall',Fall:'Wait, then let it fall',Hinge:'Hips back, spine long'},boxjump:{...CUE_JUMP,Land:'Whole foot on the box'},cmj:CUE_JUMP,broad:{...CUE_JUMP,Drive:'Push back and up'}};
globalThis.LIB = {CUES, PLAUSIBLE, GUESS, OLYMPIC, EASIER, PAIN, PAIN_COND, PAIN_TRACK, TEST_ITEM, S, X, M, std:Object.fromEntries(S.map(s=>[s.id,s]))};
}
