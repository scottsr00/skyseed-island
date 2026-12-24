// Whispering Island's south pier and sheltered cruise circuit.
const YACHT_DOCK={x:160,y:671};
const YACHT_FARE=500, SLIDE_TIME=20000, JUMP_WINDOW=360, AIR_TIME=3100, YACHT_SPLASH_TIME=1450;
const YACHT_TRICKS={arrowleft:'Left spin',arrowright:'Right spin',arrowup:'Front flip',arrowdown:'Back flip'};
let yachtSession=null,yachtSwim=false;

function nearYachtDock(){
return !yachtSession&&!rocketSession&&!boating&&!swimming&&!fishingActive&&!voyage&&!dragonFlight&&!surfSession&&!windsurfSession&&!wakeboardRide&&!wakeboardCrash&&!shoreRecovery&&!shoreClimb&&!beachTransfer&&!walkingHop&&!volleyball&&!frisbeeGame&&Math.hypot(player.x-YACHT_DOCK.x,player.y-YACHT_DOCK.y)<31;
}
function yachtPose(clock){
const t=clock/15000;
return {x:160+136*Math.sin(t),y:717+54*(1-Math.cos(t)),heading:Math.atan2(54*Math.sin(t),136*Math.cos(t))};
}
function boardYacht(){
if(!nearYachtDock()||document.querySelector('dialog[open]'))return;
if(boatUnavailable('yacht')){toast('The yacht is being rebuilt at the south pier.');return;}
if(!currentProfile().yachtPass){
if(state.crystals<YACHT_FARE){toast('A permanent Carnival Yacht pass costs 500 crystals. You need '+(YACHT_FARE-state.crystals)+' more.');return;}
state.crystals-=YACHT_FARE;currentProfile().yachtPass=true;
}
closeMapPanel();closeSubmenu();keys.clear();yachtSwim=false;
yachtSession={phase:'cruise',clock:0,elapsed:0,jumped:false,tricks:[]};
const berth=yachtPose(0);player.x=berth.x;player.y=berth.y;
$('.map-stage').setAttribute('data-yacht-view','aboard');update();showYachtControls();canvas.focus();
}
function resetYacht(){
yachtSession=null;yachtSwim=false;$('#yachtControls').hidden=true;$('.map-stage').setAttribute('data-yacht-view','');
}
function leaveYacht(swim){
if(!yachtSession)return;
const pose=yachtPose(yachtSession.clock);
resetYacht();keys.clear();
if(swim&&hasSwimPower()){
player.x=pose.x;player.y=pose.y+43;swimming=true;yachtSwim=true;resetSwimMotion();
waterEntrySplash={x:player.x,y:player.y,elapsed:0,owner:profileId,level:ageLevel,scale:1.5};
}else{player.x=YACHT_DOCK.x;player.y=YACHT_DOCK.y;}
save();updateWaterControls();canvas.focus();
}
function yachtAction(key){
const s=yachtSession;if(!s||s.phase==='splash')return;
if(s.sling&&(key==='x'||key==='escape')){
delete s.sling;s.phase='cruise';s.elapsed=0;keys.clear();showYachtControls();canvas.focus();return;
}
if((s.phase==='cruise'&&key==='g')||(s.phase==='slingScore'&&key==='enter')){
if(!requireActivityPower()){$('#yachtHint').textContent='Return to the dock and solve a discovery to recharge.';return;}
startSlingshot(s);return;
}
if(s.phase==='slingshot'&&key===' '){launchBalloon(s.sling);return;}
if(key==='x'||key==='escape'||(key==='enter'&&s.phase==='score')){leaveYacht(s.phase==='score');return;}
if(key==='w'&&s.phase==='cruise'){
if(!hasSwimPower()){$('#yachtHint').textContent='Waterslides need energy. Return to the dock and solve a discovery to recharge.';return;}
s.phase='slide';s.elapsed=0;s.progress=0;s.lane=0;s.speed=1;
}else if(key===' '&&s.phase==='slide'&&!s.jumpAttempted){
s.jumpAttempted=true;s.jumped=s.lip===true;
}else if(YACHT_TRICKS[key]&&s.jumped&&s.phase==='air'&&s.tricks.length<3&&s.tricks.at(-1)!==key){
const start=Math.max(s.airClock,s.rotations.at(-1)?.end||0);
s.rotations.push({key,start,end:start+460});s.tricks.push(key);
}else return;
showYachtControls();
}
function yachtKey(e){
if(!yachtSession||document.querySelector('dialog[open]')||e.target?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return false;
const k=e.key.toLowerCase();
if(e.target?.tagName==='BUTTON'&&k==='enter')return false;
e.preventDefault();if(yachtSession.phase==='slide'&&['arrowleft','arrowright','a','d'].includes(k))keys.add(k);
if(yachtSession.phase==='slingshot'&&YACHT_TRICKS[k])keys.add(k);
if(!e.repeat)yachtAction(k);return true;
}
function advanceYacht(dt){
const s=yachtSession;
// Let the last feathers settle even when the scorecard freezes the flock.
if(s.sling?.featherBursts.length){
for(const burst of s.sling.featherBursts)burst.age+=dt;
s.sling.featherBursts=s.sling.featherBursts.filter(b=>b.age<FEATHER_DURATION);
}
if(s.phase==='score'||s.phase==='slingScore')return;
s.clock+=dt;
if(s.phase==='air'){
// Keep the whole combo visible, including a trick entered just before landing.
const remaining=AIR_TIME-s.elapsed;
const playback=Math.max(remaining,(s.rotations.at(-1)?.end||0)-s.airClock);
s.elapsed+=dt*remaining/playback;s.airClock+=dt;
}else s.elapsed+=dt;
const pose=yachtPose(s.clock);player.x=pose.x;player.y=pose.y;
if(s.sling){advanceSlingshot(s,dt);return;}
if(s.phase==='slide'){
const steer=Number(keys.has('right')||keys.has('arrowright')||keys.has('d'))-Number(keys.has('left')||keys.has('arrowleft')||keys.has('a'));
s.lane+=(steer*.80-s.lane)*(1-Math.exp(-dt/225));
const outside=-slideBank(s.progress*.013)*s.lane;
s.speed=Math.max(1,Math.min(1.65,s.speed+dt*(Math.max(0,outside-.18)*.00065-.000035)));
s.progress+=dt*s.speed;
}
const remainingSlide=(SLIDE_TIME-s.progress)/s.speed;
if(s.phase==='slide'&&remainingSlide<=0){s.phase='air';s.elapsed=0;s.airClock=0;s.rotations=[];showYachtControls();}
else if(s.phase==='slide'&&remainingSlide<=JUMP_WINDOW&&!s.lip){s.lip=true;showYachtControls();}
else if(s.phase==='slide'&&remainingSlide<=1400&&!s.approach){s.approach=true;showYachtControls();}
else if(s.phase==='air'&&s.elapsed>=AIR_TIME){
s.phase='splash';s.elapsed=0;
s.score=2+Number(s.jumped)*2+s.tricks.length+new Set(s.tricks).size;
s.reward=s.score*2;state.crystals+=s.reward;state.earnedCrystals+=s.reward;update();showYachtControls();
}else if(s.phase==='splash'&&s.elapsed>=YACHT_SPLASH_TIME){
s.phase='score';s.elapsed=0;showYachtControls();
}
}
function showYachtControls(){
const s=yachtSession,cruise=s.phase==='cruise',score=s.phase==='score',air=s.phase==='air';
$('#yachtControls').hidden=s.phase==='splash';if(s.phase==='splash')return;
$('#yachtControls').setAttribute('data-phase',s.phase);
$('#yachtSling').hidden=!cruise&&s.phase!=='slingScore';
$('#yachtSling').textContent=cruise?'G · Seagull Slingshot':'Play again · Enter';
$('#yachtStart').hidden=!cruise;$('#yachtJump').hidden=s.phase!=='slide'||s.jumpAttempted;
document.querySelectorAll('[data-yacht-arrow]').forEach(b=>b.hidden=!air||!s.jumped);
document.querySelectorAll('[data-yacht-steer]').forEach(b=>b.hidden=s.phase!=='slide');
$('#yachtExit').textContent=s.sling?'Back to yacht · X':score?'Swim ashore · X':'Return to dock · X';
if(s.sling){
const {left,hits}=s.sling,done=s.phase==='slingScore';
$('#yachtKicker').textContent='SEAGULL SLINGSHOT';
$('#yachtTitle').textContent=done?hits+' / '+SLING_SHOTS+' hits  ·  +'+hits*GULL_REWARD+' crystals':left+' left  ·  '+hits+(hits===1?' hit':' hits');
$('#yachtHint').textContent=done?'All out of water balloons!':'Drag down and release · Or use arrows + Space';
return;
}
$('#yachtKicker').textContent=cruise?'CARNIVAL YACHT  /  LIDO DECK':score?'WATERSLIDES  /  JUDGES’ SCORE':'CARNIVAL YACHT  /  WATERSLIDES';
$('#yachtTitle').textContent=cruise?'South Shore Cruise':score?s.score+' / 10   ·   +'+s.reward+' crystals':air?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||(s.jumped?'Over the lip!':'Missed the jump!')):s.jumped?'Clean takeoff!':s.jumpAttempted?'Too early!':s.lip?'Jump now!':s.approach?'Ramp ahead · get ready':'Down the flume';
$('#yachtHint').textContent=cruise?'The captain has the helm. Pick a deck activity.':score?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||(s.jumped?'Splash landing':'Bellyflop')):air?(s.jumped?'Chain up to three arrows before splashdown.':'Arms out! Brace for a bellyflop.'):'Hold ← or → to bank high outside each turn. Tap Space at “Jump now!”';
}
function initYacht(){
initSlingshotInput();
$('#yachtSling').onclick=()=>yachtAction(yachtSession?.phase==='cruise'?'g':'enter');
document.querySelectorAll('[data-yacht-steer]').forEach(b=>{
const key=b.dataset.yachtSteer;
b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);};
b.onlostpointercapture=()=>keys.delete(key);
});
$('#yachtStart').onclick=()=>yachtAction('w');$('#yachtExit').onclick=()=>yachtAction('x');$('#yachtJump').onclick=()=>yachtAction(' ');
document.querySelectorAll('[data-yacht-arrow]').forEach(b=>b.onclick=()=>yachtAction(b.dataset.yachtArrow));
}

const YACHT_HULL=[[-69,-27],[-36,-33],[26,-33],[51,-23],[75,0],[51,23],[26,33],[-36,33],[-69,27]];
function yachtObstacle(p=yachtPose(yachtSession?.clock||0)){
const c=Math.cos(p.heading),s=Math.sin(p.heading);
return YACHT_HULL.map(([x,y])=>[p.x+x*c-y*s,p.y+x*s+y*c]);
}
function yachtLine(points,color,width){
ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
}
function drawYachtJetWash(clock){
// Sample stern positions along the actual turn. The jet cores spread into a
// broken, aerated trail as their exhaust mixes with the surrounding water.
ctx.save();
for(let i=71;i>=0;i--){
const age=(i*43+clock%43),u=age/3100;
if(age>clock)continue;
const pose=yachtPose(clock-age),c=Math.cos(pose.heading),s=Math.sin(pose.heading);
const pulse=(Math.floor(clock/43)-i)*.84;
for(const side of [-1,1]){
const along=-65-95*u,across=side*(12+9*u)+Math.sin(pulse*.8+side)*u*7;
const x=pose.x+along*c-across*s,y=pose.y+along*s+across*c;
ctx.save();ctx.translate(x,y);ctx.rotate(pose.heading);
drawJetWashFoam(u,pulse,side);
ctx.restore();
}
}
ctx.restore();
}
function drawCarnivalYacht(){
if(boatUnderConstruction('yacht'))return;
const p=boatExplosions.get('yacht')||yachtPose(yachtSession?.clock||0);
if(p.x<camera.x-180||p.x>camera.x+WORLD.viewWidth+180||p.y<camera.y-110||p.y>camera.y+WORLD.viewHeight+110)return;
if(yachtSession)drawYachtJetWash(yachtSession.clock);
else if(!boatExplosions.has('yacht'))drawIdleBoatRipples(p.x,p.y,p.heading,75,-69,33,1);
drawYachtHull(p);
}
function drawYachtDeck(step){
const deck=[[-64,-23],[-35,-29],[24,-29],[49,-21],[66,0],[49,21],[24,29],[-35,29],[-64,23]];
polygon(deck,'#ac7649');
for(let x=-60;x<64;x+=4){
const w=boatSprayHullWidth(deck.slice(4),x)-.8;
characterRect(x-1.6,-w,3.45,w*2,'#e7b779');
}
if(step!==2)return;
characterLimb([...deck,deck[0]],'#fffae0',1.2);
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
// Covered lifeboats hanging from pairs of davits.
for(let x=-50;x<=22;x+=14){
const y=x<-35?25:27;
for(const dx of [-3,3])characterLimb([[x+dx,y-4],[x+dx,y+3]],'#819ca1',1.4);
characterLimb([[x-3,y],[x+3,y]],'#ac432c',5.8);
characterLimb([[x-3,y-.4],[x+3,y-.4]],'#ff8041',5);
rect(x-3,y-2,6,3,'#fff1b9');rect(x-2,y-1,4,1,'#487887');
}
characterLimb([[33,26],[50,19],[66,0]],'#fffbe5',1.4);
for(const a of [39,43,47])rect(a,20,1,3,'#d0e4d9');
ctx.restore();
}
for(const x of [-60,58]){
rect(x-2,-5,4,10,'#875937');
for(const y of [-3,3]){
ellipse(x,y,2.3,2.3,'#284e5f');ellipse(x,y,1.4,1.4,'#c9dcd6');
}
}
}
function drawYachtBridge(){
polygon([[-51,-13],[31,-15],[31,14],[-51,13]],'#b6d2cc');
rect(-49,-11,78,22,'#fce5b9');
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
for(let x=-48;x<30;x+=6){
rect(x,14,4,3,'#204763');rect(x,14,3,1,'#79c7ce');
}
for(const x of [15,21]){
rect(x,4,4,7,'#c88d5a');rect(x,3,4,7,'#fff9e3');rect(x,5,4,4,'#47b9c3');
}
ctx.restore();
}
// Faceted bridge glazing with swept reflections and a pair of radar domes.
polygon([[31,-16],[43,-13],[50,-8],[50,8],[43,13],[31,16]],'#20445c');
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
polygon([[36,1],[48,1],[48,7],[36,9]],'#4189a3');
polygon([[36,2],[46,2],[41,6],[36,7]],'#a1e6df');
polygon([[36,10],[48,8],[42,12],[34,14]],'#81cfdb');
characterLimb([[35,0],[34,10],[31,16]],'#f9fff2',2);
ellipse(30,8,3,3,'#689399');ellipse(30,7,2.6,2.6,'#ffffff');
ctx.restore();
}
drawBoatRunningLights(38,17);
}
function drawYachtPool(step){
ellipse(-36,0,12,10,'#388099');ellipse(-36,0,11,9,'#ffffef');
ellipse(-36,0,9,7,'#1faab8');ellipse(-36,1,8,5,'#61e3d8');
for(const y of [-2,1,4])characterLimb([[-40,y],[-38,y-.7],[-36,y]],'#cbfff1',.9);
if(step!==2)return;
const tube=Array.from({length:40},(_,i)=>[-18-i*.73,-4+Math.sin(i*.22)*7]);
characterLimb(tube.map(([x,y])=>[x,y+2]),'#3750675c',5);
characterLimb(tube,'#27587a',5);characterLimb(tube,'#40c7df',3.7);
characterLimb(tube.map(([x,y])=>[x,y-.7]),'#b7ffff',1.2);
for(const i of [4,15,28,38])characterLimb([tube[i],tube[i+1]],'#fff6c7',4.3);
}
function drawYachtHull(p,build){
const part=name=>boatBuildPart(build,name);
ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.heading);
if(part('hull')===1){
yachtLine([[-68,0],[75,0]],'#a0774a',3);
for(let x=-60;x<=60;x+=12){const width=x>40?16:28;yachtLine([[x-4,-width],[x,0],[x-4,width]],'#d3ab78',2);}
ctx.restore();return;
}
// Lift each tier vertically on screen as the yacht changes course.
const lift=(height)=>ctx.translate(-Math.sin(p.heading)*height,-Math.cos(p.heading)*height);
lift(-5);polygon(YACHT_HULL,boatBuildColor(build,'#214760'));
lift(2);polygon(YACHT_HULL,boatBuildColor(build,'#e7553f'));
lift(2);polygon(YACHT_HULL,boatBuildColor(build,'#315d73'));
lift(2);polygon(YACHT_HULL,boatBuildColor(build,'#faf4df'));
if(part('deck'))drawYachtDeck(part('deck'));
if(part('bridge')){
const bridge=[[-54,-18],[36,-21],[52,-12],[54,10],[38,20],[-54,18]];
polygon(bridge,'#31677e');lift(2);polygon(bridge,'#9cc5c9');
lift(3);polygon(bridge,'#fffdf2');
if(part('bridge')===2)drawYachtBridge();
}
if(part('flume'))drawYachtPool(part('flume'));
if(part('funnel')){
const stack=[[-9,8],[4,7],[6,1],[13,-12],[11,-17],[-1,-11],[-14,-18],[-18,-14],[-10,-3]];
polygon(stack,'#922d34');lift(3);polygon(stack,'#f15d45');
if(part('funnel')===2){
polygon([[-18,-14],[-14,-18],[-1,-11],[11,-17],[13,-12],[-1,-6]],'#24475c');
for(const side of [-1,1]){
for(let a=4;a<=12;a+=3)characterLimb([[-1+side*a,-7-a*.5],[-1+side*(a-1),-10-a*.5]],'#69969d',1);
}
characterLimb([[-11,-4],[-1,1],[7,-4]],'#fff5d8',2);
characterLimb([[-7,4],[2,4]],'#b33036',1.2);
}
lift(-3);
}
if(!build&&yachtSession?.phase==='cruise'){
ctx.translate(20,1);ctx.rotate(-p.heading);character(0,0,false);
}
ctx.restore();
}
// A broad work deck sits along the south side of the yacht.
function yachtWorkStation(index){
const berth=yachtPose(0);
return {x:berth.x+(index-3)*16,y:berth.y+43+index%2*5};
}
function yachtWorkboatHull(repair){
const berth=yachtPose(0),lastJump=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING.yacht+(boatRepairCrewSize('yacht')-1)*BOAT_REPAIR_TIMING.crewSpacing+BOAT_REPAIR_TIMING.jump;
const travel=Math.max(0,(repair.elapsed-lastJump)/(BOAT_REPAIR_TIMING.departure-BOAT_REPAIR_TIMING.jump));
const x=berth.x+travel*travel*360,y=berth.y+47;
return [[-63,-11],[48,-11],[65,-3],[68,1],[48,12],[-63,12]].map(([dx,dy])=>[x+dx,y+dy]);
}
function drawYachtWorkboat(repair){
const hull=yachtWorkboatHull(repair),[stern,rail]=hull;
polygon(hull,'#234651',4);polygon(hull,'#ab4b2e',2);polygon(hull,'#f39539');
ctx.save();ctx.translate(stern[0],stern[1]);
rect(3,2,rail[0]-stern[0]-4,17,'#926644');
for(let x=4;x<108;x+=8){
rect(x,3,7,15,'#d3a56e');rect(x,3,1,15,'#efc28b');
for(const y of [4,17])characterEllipse(x+3,y,.6,.6,'#806045');
}
for(let x=8;x<110;x+=24)drawWorkboatFender(x,22);
for(const x of [24,56,88]){
rect(x,7,11,7,'#74543d');rect(x,6,11,7,'#4b646b');
for(let i=1;i<10;i+=2)rect(x+i,7,1,5,'#81999a');
}
// Forward wheelhouse and the stern derrick with a reeved hook.
rect(116,-5,10,20,'#244557');rect(117,-4,8,16,'#fff0bd');
rect(118,-2,6,8,'#28576e');rect(119,-1,2,6,'#86d7d9');rect(122,-1,1,6,'#57a7b3');
rect(114,-7,14,4,'#d34e2d');rect(115,-7,12,1,'#ffbb67');
rect(119,-10,4,3,'#ffe379');
rect(1,5,8,12,'#384e57');
const boom=[[5,12],[5,-17],[21,-29]];
characterLimb(boom,'#314853',5);characterLimb(boom,'#ffab28',3);
characterLimb([[5,-4],[10,-18],[20,-28]],'#d1892a',1.6);
characterLimb([[21,-29],[21,-16],[23,-14],[25,-16]],'#354b55',1.2);
for(const [x,y] of boom){
ellipse(x,y,2.6,2.6,'#334753');ellipse(x,y,1.35,1.35,'#ffdb6b');
}
ctx.restore();
}
function yachtGradient(y1,y2,stops){
const g=ctx.createLinearGradient(0,y1,0,y2);
for(const [at,color] of stops)g.addColorStop(at,color);
return g;
}
function slideLandscape(w,h,horizon,clock,pan){
const sky=yachtGradient(0,horizon,[[0,'#377eb3'],[.68,'#97dce3'],[1,'#ffe9c2']]);
ctx.fillStyle=sky;ctx.fillRect(-w,-h,3*w,h+horizon);
ellipse(w*.72+pan,horizon-h*.26,h*.055,h*.055,'#fff3ca');
ctx.fillStyle=yachtGradient(horizon,h,[[0,'#75bac5'],[.14,'#60c4bf'],[.54,'#2fa6ab'],[1,'#167892']]);
ctx.fillRect(-w,horizon,3*w,2*h);
const glow=ctx.createRadialGradient(w*.72+pan,horizon-h*.26,1,w*.72+pan,horizon-h*.26,h*.22);
glow.addColorStop(0,'#fff9dcbb');glow.addColorStop(.4,'#fff2c838');glow.addColorStop(1,'#fff8d000');ctx.fillStyle=glow;ctx.fillRect(0,-h,w,h+horizon);
const ridge=[[-w,horizon+2]];
for(let i=-100;i<=210;i++){
const x=i*w/90+pan,peak=7+6*Math.sin(i*.084)+3*Math.sin(i*.36)+1.5*Math.sin(i*1.35);
ridge.push([x,horizon-peak]);
}
ridge.push([2.5*w,horizon+2]);polygon(ridge,'#82a4a3');
polygon(ridge.map(([x,y])=>[x-w*.07,horizon+(y-horizon)*.52]),'#638d87');
for(let i=0;i<120;i++){
const depth=((i*.618+clock*.000043)%1)**2;
const x=((i*97)%997)/997*w*2-w*.5+pan;
ellipse(x,horizon+4+depth*h*.9,1+depth*w*.038,.3+depth*.8,i%3?'#cbf2df99':'#eef6cd');
}
}
// Perspective projection of a banked half-pipe. The camera follows the local
// tangent so the bend ahead sweeps into view before the rider turns.
function slideBank(z){return (-.070688*Math.sin(z*.094)-.0768*Math.sin(z*.16))/.148;}
function slideView(w,h,elapsed,lane=0){
// Aim from behind the seated rider toward their line around the bend.
const heelDepth=13,seatDepth=10;
const pos=elapsed*.013-heelDepth,end=SLIDE_TIME*.013,f=h*.72;
const bend=z=>8*Math.sin(z*.094)+3*Math.sin(z*.16);
const slope=(bend(pos+seatDepth)-bend(pos))/seatDepth;
const base=bend(pos),horizon=h*.34;
const eyeRise=2.65*(1-Math.sqrt(1-lane*lane));
// Follow the rider up the rising floor. Pitching the camera along the
// local incline keeps the approaching lip visible throughout the climb.
const rampStart=end-22;
const rise=z=>9*(Math.max(0,z-rampStart)/22)**2;
const rampSlope=18*Math.max(0,pos-rampStart)/(22*22);
function surface(d,side){
const z=pos+d;
const center=(bend(z)-base-d*slope)*.76;
const lift=rise(z)-rise(pos)-d*rampSlope;
const flare=1+.28*Math.max(0,z-rampStart)/22;
const bottom=Math.sqrt(Math.max(0,1-side*side));
return [center+side*3.55*flare-lane*2.7,2.7+eyeRise+bottom*2.65+d*.075-lift+side*Math.sin(z*.09)*.48,d];
}
function project([x,y,d]){
return [w*.5+x*f/d,horizon+y*f/d];
}
function floorPoint(d,side){
return project(surface(d,side));
}
return {pos,end,floorPoint,surface,project,f,heelDepth,bank:slideBank(pos+heelDepth)};
}
function drawFlume(view,s){
const elapsed=s.progress;
const {pos,end,floorPoint}=view;
function ring(z){return Array.from({length:25},(_,i)=>floorPoint(z-pos,Math.sin((i/24-.5)*Math.PI)));}
// Gloss along the sunlit rim, reflected sky on the shaded wall, and a
// translucent channel with twin foam lines at the water's edge.
const finish=[[0,'#ffedbb'],[.015,'#d7f7eb'],[.05,'#88d6ce'],[.12,'#4ab5b3'],[.19,'#91e1d4'],[.24,'#c5f4dd'],[.29,'#66c8bc'],[.35,'#249d9d'],[.41,'#257d87'],[.425,'#b9f2dd'],[.445,'#55bdc6'],[.50,'#479faf'],[.55,'#89d6d8'],[.575,'#d1f3dd'],[.59,'#418d92'],[.69,'#318e92'],[.79,'#429fa1'],[.88,'#65bbc0'],[.94,'#97d4cd'],[.98,'#d3e7cd'],[1,'#fff1d0']];
const far=Math.min(end,pos+42);
if(far<=pos+.5)return;
// Paint the seated rider between the distant channel and the nearer walls.
const riderZ=pos+view.heelDepth-1.4;
let previous=ring(far),previousZ=far;
if(far===end)yachtLine(previous,'#ed8651',Math.min(14,80/(end-pos)));
for(let z=Math.floor(far*1.5)/1.5;z>pos-.2;z-=2/3){
const next=ring(Math.max(pos+.42,z));
const left=(previous[0][0]+next[0][0])/2,right=(previous[24][0]+next[24][0])/2;
const sheen=ctx.createLinearGradient(left,0,right,0);
for(const [at,color] of finish)sheen.addColorStop(at,color);
if(previousZ>=riderZ&&z<riderZ){
const seatRing=ring(riderZ);
polygon([...previous,...seatRing.slice().reverse()],sheen);
for(const i of [0,24])yachtLine([previous[i],seatRing[i]],'#fff0c3',Math.min(7,21/(riderZ-pos)));
drawSlideRider(view,s);
previous=seatRing;
}
polygon([...previous,...next.slice().reverse()],sheen);
if(Math.round(z*1.5)%6===0)yachtLine(next,'#e8fff56b',Math.min(2,7/Math.max(1,z-pos)));
for(const i of [0,24])yachtLine([previous[i],next[i]],'#fff0c3',Math.min(7,21/Math.max(1,z-pos)));
for(const i of [9,11,14]){
if(Math.sin(z*2+i+elapsed*.002)>.2)yachtLine([previous[i],next[i]],'#c4fff2aa',Math.min(3,6/Math.max(1,z-pos)));
}
previous=next;previousZ=z;
}
}
function drawSlideRider(view,s){
const {surface,project,heelDepth}=view,colors=characterColors(),skin='#dfaa83';
// Build a seated skeleton in the plane of the water. The whole body follows
// the flume's heading, pitch and roll before any joint is projected to screen.
const heel=surface(heelDepth,s.lane);
const unit=v=>v.map(n=>n/Math.hypot(...v));
const direction=(a,b)=>unit(a.map((n,i)=>n-b[i]));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const forward=direction(heel,surface(heelDepth-1.5,s.lane));
const across=direction(surface(heelDepth,s.lane+.01),heel);
const up=unit(cross(across,forward)),right=cross(forward,up);
const bone=.078,size=view.f*bone/(heelDepth-1.5);
function joint(x,height,z){
return project(heel.map((v,i)=>v+bone*(x*right[i]+height*up[i]+z*forward[i])));
}
function limb(points,color,width){characterLimb(points,color,width*size);}
const brace=-s.lane*view.bank;
const kneeAngle=.38+.09*brace;
// Femur and shin meet at a raised knee. Both ankles stay beside the
// heel contact patch while the pelvis moves with the amount of knee flexion.
const hipZ=-19*Math.cos(kneeAngle),kneeHeight=1.3+9.5*Math.sin(kneeAngle);
for(const side of [-1,1]){
const x=side*3,hip=joint(x,1.3,hipZ),knee=joint(x,kneeHeight,hipZ/2);
const ankle=joint(x,1.3,0),toe=joint(x,1.9,2.7);
limb([ankle,toe],skin,2.5);
limb([knee,ankle],skin,2.3);
limb([hip,knee],'#385569',3.8);
ctx.save();ctx.translate(...joint(x,.3,0));ctx.scale(side*size*.22,size*.22);ctx.translate(0,73);
drawSlideContactWater(s.progress,side,view.bank,s.speed);
ctx.restore();
}
// Recline from the hips and counterlean slightly from the waist. The arms
// share the shoulder frame, with elbows low and hands reaching forward.
const lean=s.lane*.18,recline=.32+.05*brace;
function back(x,height,z=0){
const chestHeight=height*Math.cos(recline);
return joint(x*Math.cos(lean)+chestHeight*Math.sin(lean),
  2.2+chestHeight*Math.cos(lean)-x*Math.sin(lean),hipZ-height*Math.sin(recline)+z);
}
limb([joint(-2.8,1.5,hipZ),joint(2.8,1.5,hipZ)],'#385569',3.7);
for(const side of [-1,1]){
const shoulder=back(side*3.6,8),elbow=back(side*6,4,1),hand=back(side*6.6,3.8,5.4);
limb([elbow,hand],skin,2.2);limb([shoulder,elbow],colors.shirt,3);
}
polygon([back(-4.3,8),back(0,9),back(4.3,8),back(3.5,0),back(-3.5,0)],colors.shirt);
limb([back(-3.3,.7),back(3.3,.7)],colors.accent,1);
const neck=back(0,9),head=back(0,13);
ctx.save();ctx.translate(...head);ctx.rotate(Math.atan2(head[0]-neck[0],neck[1]-head[1])*.75);
ctx.scale(size,size);characterHead(0,0,colors.hair,skin,'up',currentProfile().character==='girl');
ctx.restore();
}

// The heel parts the stream. A shallow sheet overlaps the submerged ankle
// and splits into two curling wakes running back along the calf.
function drawSlideContactWater(elapsed,side,bank,speed){
const clock=elapsed*.001,boost=speed-1,load=(.65-side*bank*.35)*(1+boost*3);
const wash=Math.sin(clock*10+side)*1.4;
ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
for(const edge of [-1,1]){
ctx.beginPath();ctx.moveTo(0,-77+wash);
ctx.bezierCurveTo(edge*9,-81+wash,edge*9,-62,edge*8,-58);
ctx.bezierCurveTo(edge*12,-50,edge*15,-27,edge*20,-12);
ctx.quadraticCurveTo(edge*(28+load*5),-24,edge*18,-48);
ctx.bezierCurveTo(edge*13,-64,edge*15,-78,edge*6,-78+wash);
ctx.closePath();ctx.fillStyle='#85dbd1aa';ctx.fill();
for(let i=0;i<12;i++){
const t=(clock*1.7+i*.618)%1;
const spread=7+(16+boost*30)*t*t+Math.sin(t*14+i)*2.1;
const x=edge*spread,y=-76+61*t;
ctx.globalAlpha=(1-t)*.86;
yachtLine([[x,y],[x+edge*1.3,y+2.7+t*3]],'#effff5',1.1);
}
ctx.globalAlpha=1;
for(let i=0;i<10+boost*24;i++){
const t=(clock*(1.9+(i%3)*.16)+i*.413)%1;
const x=edge*(5+t*(7+(i%4)*2)*load);
const y=-73+t*(10+i%5)-4*t*(1-t)*(5+i%7)*load;
ctx.globalAlpha=Math.sin(t*Math.PI)*.85;
characterEllipse(x,y,.8+i%3*.3,1.05+i%2*.5,'#eafff7');
}
ctx.globalAlpha=1;
}
ctx.beginPath();ctx.moveTo(-6,-72+wash);ctx.quadraticCurveTo(0,-68+wash,6,-72+wash);
ctx.strokeStyle='#c6f5eaea';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
}

function drawYachtTrickRider(w,h,s,u,immersion=0,recovery=0){
let pitch=0,yaw=0,tuck=0;
for(const motion of s.rotations){
const t=Math.max(0,Math.min(1,(s.airClock-motion.start)/(motion.end-motion.start)));
const angle=t*t*(3-2*t)*Math.PI*2;
if(motion.key==='arrowup')pitch+=angle;
if(motion.key==='arrowdown')pitch-=angle;
if(motion.key==='arrowleft')yaw-=angle;
if(motion.key==='arrowright')yaw+=angle;
tuck+=Math.sin(t*Math.PI);
}
const smooth=t=>t*t*(3-2*t);
const release=smooth(Math.min(1,u/.36)),seated=1-release;
const flop=s.jumped?0:smooth(Math.min(1,u/.76))*(1-recovery);
// The hips leave the lip first. Unfold the seated legs and carry the bank
// into the flight, then rotate the entire skeleton around the pelvis.
pitch+=flop*Math.PI/2-seated*.32;
yaw+=flop*.80;
const roll=s.lane*seated*.48;
const arc=4*u*(1-u),ground=h*(.74+.06*u+.09*arc);
const scale=Math.min(h/130,w/110)*(1-.17*u);
const lift=h*(((s.jumped?.46:.37)+(s.speed-1)*.23)*arc+.10*(1-u));
ctx.save();
if(immersion===0)characterEllipse(w*.5,ground,scale*(9-4*arc),scale*(2.4-arc),'#246f7955');
const entry=slideView(w,h,SLIDE_TIME,s.lane);
const [entryX,entryY]=entry.floorPoint(entry.heelDepth-1.4,s.lane);
const hipX=w*.5+(entryX-w*.5)*seated;
const standingHeight=16*(1-flop)+1.5*flop;
const hipY=ground-standingHeight*scale-lift+immersion*scale;
ctx.translate(hipX,hipY+seated*(entryY-h*.64+16*scale));ctx.scale(scale,scale);
const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
function project([x,y,z]){
const py=y*cp-z*sp,pz=y*sp+z*cp;
const depth=pz*cy-x*sy,px=x*cy+pz*sy;
return {x:px*Math.cos(roll)-py*Math.sin(roll),y:py*Math.cos(roll)+px*Math.sin(roll)+depth*.38,z:depth};
}
const pieces=[],colors=characterColors(),skin='#dfaa83';
function limb(start,end,width,color){
const a=project(start),b=project(end);
pieces.push({z:(a.z+b.z)/2,draw(){characterLimb([[a.x,a.y],[b.x,b.y]],color,width);}});
}
// Angles are relative to the parent segment. Positive hip flexion brings
// the knee forward and knee flexion folds the heel back toward the seat.
function legEnd([x,y,z],length,angle,splay){
return [x+length*Math.cos(angle)*Math.sin(splay),y+length*Math.cos(angle)*Math.cos(splay),z-length*Math.sin(angle)];
}
limb([0,-1,0],[0,-8,0],8,colors.shirt);
limb([-2.6,0,0],[2.6,0,0],3.6,'#385569');
for(const side of [-1,1]){
const hip=[side*2.6,0,0],flex=seated*1.63+tuck*1.70+.10;
const shinAngle=flex-(.20+seated*.74+tuck*1.92+flop*.50);
const spread=side*(.06+.19*flop);
const knee=legEnd(hip,7.4,flex,spread),ankle=legEnd(knee,7.2,shinAngle,spread);
const toe=legEnd(ankle,2.7,shinAngle+1.18,spread);
limb(hip,knee,3.8,'#385569');limb(knee,ankle,2.45,skin);limb(ankle,toe,2.1,skin);
// Lift the upper arms from the shoulders and bend the forearms forward.
const reach=.52+flop*.89-tuck*.28,elbowBend=.52+seated*.58+tuck*.95;
const shoulder=[side*3.6,-8,0];
const elbow=[shoulder[0]+side*4.8*Math.sin(reach),shoulder[1]+4.8*Math.cos(reach),0];
const hand=[elbow[0]+side*4.5*Math.sin(reach)*Math.cos(elbowBend),elbow[1]+4.5*Math.cos(reach)*Math.cos(elbowBend),-4.5*Math.sin(elbowBend)];
limb(shoulder,elbow,3,colors.shirt);limb(elbow,hand,2.1,skin);
}
const head=project([0,-13,0]),neck=project([0,-9,0]);
pieces.push({z:head.z,draw(){
ctx.save();ctx.translate(head.x,head.y);
ctx.rotate(Math.atan2(head.x-neck.x,neck.y-head.y));
const facing=cp*cy+.38*sp;
const face=facing>.35?'up':facing<-.35?'down':sy>0?'left':'right';
characterHead(0,0,colors.hair,skin,face,currentProfile().character==='girl');ctx.restore();
}});
// Far limbs pass behind the torso. Turning through 180 degrees exposes
// the explorer's face to the stationary chase camera.
pieces.sort((a,b)=>a.z-b.z).forEach(piece=>piece.draw());ctx.restore();
}

function drawYachtLanding(w,h,s){
const t=s.phase==='score'?1:Math.min(1,s.elapsed/YACHT_SPLASH_TIME);
const water=h*.80,size=Math.min(h/130,w/110)*.83;
// Use the final flight pose through impact. Straighten underwater before
// the head breaks the surface, so neither landing swaps to a different body.
const plunge=Math.min(1,t/.21),rise=Math.min(1,Math.max(0,(t-.40)/.43));
const recovery=Math.min(1,Math.max(0,(t-.21)/.19));
const immersion=39*(1-(1-plunge)**2)-18*rise*rise*(3-2*rise);
ctx.save();ctx.beginPath();ctx.rect(0,0,w,water);ctx.clip();
drawYachtTrickRider(w,h,s,1,immersion,recovery*recovery*(3-2*recovery));
ctx.restore();
ctx.save();ctx.translate(w*.5,water);ctx.scale(size,size);
if(t<1){
if(!s.jumped)ctx.scale(1.55,.85);
drawWaterSplash(0,0,t*.7,2.9);
// Sheets break into outward-flying spray, then the falling drops feed
// the pressure rings beneath them.
for(let i=0;i<40;i++){
const angle=i*2.39996,flight=.36+(i%7)*.064,age=t/flight;
if(age>=1)continue;
const reach=(12+(i*17%28))*age;
const y=Math.sin(angle)*reach*.26-4*(9+(i*13%18))*age*(1-age);
ctx.globalAlpha=Math.min(1,age*10)*(1-age*.8);
characterEllipse(Math.cos(angle)*reach,y,1.2+(i%3)*.33,.9+2*Math.abs(1-2*age),'#ecfff9');
}
}
ctx.restore();
}

function drawYachtSlide(){
const s=yachtSession,w=WORLD.viewWidth,h=WORLD.viewHeight;
const air=s.phase==='air',slide=s.phase==='slide',u=air?Math.min(1,s.elapsed/AIR_TIME):0;
ctx.save();slideLandscape(w,h,h*(slide?.34:.32+.09*4*u*(1-u)),s.clock,slide?Math.sin(s.elapsed*.0012)*w*.08:0);
if(slide){const view=slideView(w,h,s.progress,s.lane);drawFlume(view,s);}
if(air)drawYachtTrickRider(w,h,s,u);
if(s.phase==='splash'||s.phase==='score')drawYachtLanding(w,h,s);
ctx.restore();
}

// Seagull Slingshot uses viewport fractions so a resize preserves aim and flight.
const SLING_SHOTS=10,GULL_REWARD=2,BALLOON_FLIGHT=320;
const FEATHER_DURATION=1750;
const SLING_DRAW=180,SLING_REACH=65,SLING_SNAP=75,BALLOON_GRAVITY=.00032,BALLOON_WATER=416,SPLASH_DURATION=480;
function startSlingshot(s){
keys.clear();s.phase='slingshot';s.elapsed=0;
s.sling={left:SLING_SHOTS,hits:0,aim:{x:.5,y:.4},drag:null,shot:null,misses:[],featherBursts:[],
gulls:[.2,.68,.87,.4].map((x,i)=>({x,lane:.28+i*.081,speed:[.105,-.13,.15,-.101][i],size:[.83,1,.91,1.12][i],phase:Math.random()*6,escape:0}))};
showYachtControls();canvas.focus();
}
function slingAim(x,y){
return {x:Math.max(.02,Math.min(.98,x)),y:Math.max(.17,Math.min(.63,y))};
}
function launchBalloon(game,pulled=false){
if(game.drag||game.shot||!game.left)return;
game.left--;
// A pointer has already pulled the pouch. Space plays the same draw before release.
game.shot={...game.aim,age:pulled?0:-SLING_DRAW,hit:false};
showYachtControls();
}
function initSlingshotInput(){
function ready(){
if(yachtSession?.phase==='slingshot'&&!document.querySelector('dialog[open]'))return yachtSession.sling;
}
function pull(e){
const game=ready(),drag=game?.drag;
if(!drag||drag.id!==e.pointerId)return;
const dx=(drag.x-e.clientX)/drag.width,dy=(e.clientY-drag.y)/drag.height;
drag.pulled=dy>.015;
game.aim=slingAim(.5+dx*2.5,.65-dy*2.6);
return game;
}
canvas.addEventListener('pointerdown',e=>{
const game=ready();
if(!game||game.shot||game.drag||!game.left||e.button!==0)return;
e.preventDefault();canvas.focus();canvas.setPointerCapture(e.pointerId);
const {width,height}=canvas.getBoundingClientRect();
game.drag={id:e.pointerId,x:e.clientX,y:e.clientY,width,height};
pull(e);
});
canvas.addEventListener('pointermove',pull);
canvas.addEventListener('pointerup',e=>{
const game=pull(e);if(!game)return;
const fire=game.drag.pulled;game.drag=null;
if(fire)launchBalloon(game,true);
});
function cancel(e){
const game=yachtSession?.sling;
if(game?.drag&&(e.type==='blur'||game.drag.id===e.pointerId))game.drag=null;
}
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,cancel);
window.addEventListener('blur',cancel);
}
function gullHeight(gull,t){
return gull.lane+.031*Math.sin(t*.002+gull.phase)+.006*Math.sin(t*.008+gull.phase)-gull.escape*.00072;
}
function gullScale(gull,w){
return gull.size*Math.min(1.15,w/460);
}
function moveSlingGulls(gulls,dt){
for(const gull of gulls){
gull.x+=gull.speed*dt/1000*(gull.escape?2:1);
if(gull.escape)gull.escape+=dt;
if(gull.x>1.15||gull.x<-.15||gull.escape>950){
gull.x=gull.speed>0?-.14:1.14;gull.escape=0;gull.phase=Math.random()*6;
}
}
}
// The balloon is still rising at the flock. Continue until the waterline,
// with the apex 100 ms past the reticle. Coordinates use a 600-unit viewport.
function balloonWaterTime(y){
return 100+Math.sqrt(10000+(BALLOON_WATER-y*600)/BALLOON_GRAVITY);
}
function balloonPosition(aim,w,age){
const tx=aim.x*w,ty=aim.y*600,t=age-BALLOON_FLIGHT;
const drift=(aim.x-.5)*Math.min(.08,Math.min(aim.x,1-aim.x)*1.6)*w;
if(t>=0){
const u=Math.min(1,t/balloonWaterTime(aim.y));
return {x:tx+drift*u*(2-u),y:Math.min(BALLOON_WATER,ty+BALLOON_GRAVITY*t*(t-200)),r:8-3*u};
}
// Match both components of velocity through the reticle.
const duration=BALLOON_FLIGHT-SLING_SNAP,v=-t/duration;
const dx=drift*2*duration/balloonWaterTime(aim.y),dy=BALLOON_GRAVITY*200*duration;
const start=slingForkPose(aim,w,SLING_SNAP);
return {x:tx+(start.x-tx+dx)*v*v-dx*v,y:ty+(start.y+5*start.scale-ty-dy)*v*v+dy*v,r:8+(20*start.scale-8)*v};
}
function advanceSlingshot(s,dt){
const game=s.sling,shot=game.shot;
if(!game.drag){
const dx=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'));
const dy=Number(keys.has('arrowdown'))-Number(keys.has('arrowup'));
game.aim=slingAim(game.aim.x+dx*dt*.00052,game.aim.y+dy*dt*.00042);
}
// Misses keep falling independently while the next balloon loads.
for(const miss of game.misses)miss.age+=dt;
// Resolve at the instant the balloon reaches the flock, even across a long frame.
if(shot&&shot.age<BALLOON_FLIGHT&&shot.age+dt>=BALLOON_FLIGHT){
const until=BALLOON_FLIGHT-shot.age,w=WORLD.viewWidth/WORLD.viewHeight*600;
moveSlingGulls(game.gulls,until);
for(const gull of game.gulls){
if(gull.escape)continue;
const dx=(gull.x-shot.x)*w;
const y=gullHeight(gull,s.elapsed-dt+until),dy=(y-shot.y)*600;
const scale=gullScale(gull,w);
if((dx/(36*scale+8))**2+(dy/(22*scale+8))**2>1)continue;
game.featherBursts.push({x:gull.x,y,age:dt-until,direction:Math.sign(gull.speed),phase:gull.phase});
gull.escape=1;shot.hit=true;game.hits++;
state.crystals+=GULL_REWARD;state.earnedCrystals+=GULL_REWARD;update();showYachtControls();break;
}
moveSlingGulls(game.gulls,dt-until);
if(!shot.hit)game.misses.push({x:shot.x,y:shot.y,age:dt-until,waterTime:balloonWaterTime(shot.y)});
}else moveSlingGulls(game.gulls,dt);
if(game.misses.length)game.misses=game.misses.filter(m=>m.age<m.waterTime+SPLASH_DURATION);
if(shot){
shot.age+=dt;
if(shot.age>=BALLOON_FLIGHT+(game.left?280:750))game.shot=null;
}
if(!game.left&&!game.shot&&!game.misses.length){s.phase='slingScore';keys.clear();showYachtControls();}
}

function drawSlingCoast(w,time){
const pan=Math.sin(time*.00018)*w*.04,horizon=383+3*Math.sin(time*.0018);
slideLandscape(w,600,horizon,time,pan);
ctx.save();
for(let i=0;i<6;i++){
const x=((time*.006+i*347)%(w+260))-130,y=80+(i*119)%225;
ctx.globalAlpha=.32;ctx.fillStyle='#fff9ea';ctx.beginPath();
for(const [dx,dy,r] of [[-42,0,24],[-9,-6,30],[24,0,19],[53,5,12]]){
ctx.moveTo(x+dx+r*1.55,y+dy);ctx.ellipse(x+dx,y+dy,r*1.55,r*.56,0,0,Math.PI*2);
}
ctx.fill();
}
ctx.globalAlpha=1;
ctx.translate(w*.13+pan,horizon+9);
ellipse(0,2,94,5,'#cbf4dd');ellipse(0,0,89,5,'#f6d897');
for(const side of [-1,1]){
drawPalmSprite(side*41,-20);drawPalmSprite(side*59,-16);
ellipse(34*side,-4,24,6,'#4b8861');
}
polygon([[-12,-3],[-7,-46],[7,-46],[12,-3]],'#fff6df');
for(const y of [-18,-36])polygon([[-10,y],[10,y],[9,y-8],[-9,y-8]],'#da5844');
polygon([[1,-4],[2,-46],[7,-46],[12,-4]],'#384f673b');
rect(-8,-56,16,11,'#345865');rect(-5,-54,8,7,'#ffde7d');rect(-11,-46,22,3,'#294558');
polygon([[-12,-56],[0,-65],[12,-56]],'#c74e36');
ctx.restore();
ctx.save();ctx.translate(w*.84+pan,horizon+22);
polygon([[-23,-5],[22,-5],[14,2],[-16,2]],'#365267');
rect(-2,-44,2,39,'#537780');
polygon([[-4,-40],[-4,-8],[-21,-8]],'#fff9e6');
polygon([[1,-50],[1,-8],[21,-8]],'#fc865a');
ellipse(-2,3,26,1,'#e7f8de');ctx.restore();
}

function drawSlingBow(w){
// Keep the water impact and expanding ring visible above the near rail.
ctx.save();ctx.translate(w/2,90);ctx.scale(w/960,.85);
const rim=[[-540,618],[-310,525],[-137,471],[-43,451],[43,451],[137,471],[310,525],[540,618]];
ctx.lineJoin='round';
polygon(rim,yachtGradient(451,600,[[0,'#f2cb8a'],[1,'#ae663d']]));
ctx.save();ctx.clip();
for(let i=-17;i<=17;i++){
yachtLine([[i*4,439],[i*34,604]],'#87482780',1.6);
yachtLine([[i*4+1,439],[i*34+2,604]],'#ffdf9b77',1.2);
}
for(const y of [467,506,572])yachtLine([[-500,y],[500,y]],'#87482780',1);
ctx.restore();
yachtLine(rim,'#805640',27);yachtLine(rim,'#cbdbd8',23);yachtLine(rim,'#fff9e9',17);
for(const [x,y] of rim){
const top=y-49-Math.abs(x)*.085;
ellipse(x,y,10,3,'#4a6372');
yachtLine([[x,y],[x,top]],'#486376',6);yachtLine([[x-1,y],[x-1,top]],'#edf5eb',3);
}
for(const level of [.5,1]){
const rail=rim.map(([x,y])=>[x,y-level*(49+Math.abs(x)*.085)]);
yachtLine(rail,'#385761',level*7+1);yachtLine(rail.map(([x,y])=>[x,y-1]),'#fffef2',level*4);
}
ctx.restore();
}

function drawSlingGull(gull,t,w){
ctx.save();ctx.translate(gull.x*w,gullHeight(gull,t)*600);
const scale=gullScale(gull,w);
ctx.scale(Math.sign(gull.speed)*scale,scale);ctx.rotate(gull.escape?-.68:.06*Math.cos(t*.003+gull.phase));
const beat=Math.sin(t*(gull.escape?.023:.011)+gull.phase);
function wing(near){
const lift=beat*(near?1:.76),tip=lift*29-6,elbow=lift*13-7;
ctx.save();if(!near){ctx.translate(3,-3);ctx.scale(-.68,.94);}
polygon([[-9,1],[-26,elbow+6],[-44,tip+3],[-27,elbow-5],[5,-5]],near?'#516c83':'#627c92');
polygon([[-9,0],[-26,elbow+4],[-36,tip+3],[-26,elbow-4],[4,-5]],near?'#e8f3fb':'#a2bacc');
polygon([[-9,0],[-26,elbow+4],[-36,tip+3],[-26,elbow],[4,-5]],near?'#aec5d7':'#90acbc');
polygon([[-32,elbow+1],[-45,tip+4],[-38,tip+4],[-41,tip+7],[-29,elbow+4]],'#29445a');
ctx.restore();
}
wing(false);
polygon([[-9,2],[-32,-4],[-28,5],[-13,7]],'#f0f6f6');
ellipse(0,1,20,10,'#6688a0');ellipse(0,0,20,9,'#c7dce7');ellipse(3,-2,18,7,'#fffdf2');
ellipse(16,-6,10,10,'#fffdf2');
polygon([[23,-7],[33,-4],[34,0],[23,-1]],'#e58429');polygon([[23,-7],[33,-4],[23,-3]],'#ffcd48');
ellipse(19,-8,2.8,3,'#162e42');ellipse(20,-9,.9,1,'white');
wing(true);
ctx.restore();
}

function drawGullFeathers(burst,w){
const t=burst.age/1000,spread=1-Math.exp(-t*6),scale=Math.min(1,w/390);
for(let i=0;i<6;i++){
const phase=burst.phase+i*2.4,sway=phase+t*(5+i*.45);
// Carry some of the gull's motion, then flutter sideways as the initial lift fades.
const x=burst.x*w+scale*spread*((i-2.5)*23+burst.direction*15+14*Math.sin(sway));
const y=burst.y*600+(85+12*(i%4))*t-spread*(12+17*(i%3)+8*Math.cos(sway));
if(y>=BALLOON_WATER)continue;
ctx.save();ctx.translate(x,y);
ctx.globalAlpha=Math.min(1,(FEATHER_DURATION-burst.age)/400,(BALLOON_WATER-y)/18);
ctx.rotate(Math.sin(sway)*1.15+Math.cos(phase)*.6);
const size=scale*(.8+.12*(i%3));
ctx.scale(size*(.78+.22*Math.cos(2*sway)),size);
ctx.beginPath();ctx.moveTo(0,7);
ctx.quadraticCurveTo(-8,2,-3,-6);ctx.quadraticCurveTo(0,-10,6,-11);
ctx.quadraticCurveTo(7,-6,5,-2);ctx.lineTo(2,0);ctx.lineTo(5,-1);
ctx.quadraticCurveTo(5,5,0,7);
ctx.fillStyle=i%3?'#fffef4':'#d4e5f2';ctx.fill();
ctx.strokeStyle='#526f87';ctx.lineWidth=1;ctx.stroke();
ctx.beginPath();ctx.moveTo(-2,11);ctx.quadraticCurveTo(0,2,3,-6);ctx.stroke();
ctx.restore();
}
}

function drawWaterBalloon(x,y,r){
ctx.save();ctx.translate(x,y);ctx.scale(r/20,r/20);
polygon([[-3,16],[3,16],[6,24],[-5,24]],'#077cba');
const gloss=ctx.createRadialGradient(-8,-11,1,0,0,22);
gloss.addColorStop(0,'#d9fffd');gloss.addColorStop(.32,'#46eeff');gloss.addColorStop(.8,'#089fe6');gloss.addColorStop(1,'#155398');
ellipse(0,0,20,21,gloss);ellipse(-7,-10,5,3,'#ffffffcb');ctx.restore();
}

function slingForkPose(aim,w,age){
const recoil=age>0?Math.sin(Math.min(1,age/180)*Math.PI):0;
return {x:w*.5+(aim.x-.5)*w*.14,y:449+(aim.y-.4)*32-9*recoil,scale:Math.min(1,w/390)};
}

function drawSlingPouch(x,y,tension){
ctx.save();ctx.translate(x,y);ctx.scale(1+tension*.18,1+tension*.18);
ctx.lineJoin='round';ctx.lineCap='round';
// Curved leather cup, stitched edge, and the pull tab facing the player.
const edge=[[-23,0],[-14,4],[0,6],[14,4],[23,0]];
yachtLine(edge,'#4c2822',18);yachtLine(edge,'#975032',14);
yachtLine(edge.map(([x,y])=>[x,y-6]),'#dc9355',2);
for(const side of [-1,1]){
ellipse(side*22,0,3.3,3.3,'#55281e');ellipse(side*22,0,2,2,'#ffce75');
for(let i=0;i<3;i++)yachtLine([[side*(6+i*4),11-i],[side*(8+i*4),10-i]],'#ffd994',1.2);
}
yachtLine([[0,6],[5,19]],'#572b21',13);yachtLine([[0,5],[5,18]],'#b9673c',9);
ctx.restore();
}

// The index finger passes behind the tab. The thumb closes over it from
// the near side, then peels away as the wrist withdraws.
function drawSlingHand(x,y,age,pouchX,pouchY,tension){
// Ease into the pinch during the keyboard draw and out after release.
const approach=Math.max(0,1-(age+SLING_DRAW)/SLING_REACH);
const travel=approach+Math.max(0,age/300);
const open=Math.sin(Math.min(1,travel*3)*Math.PI/2);
const lift=open*15,reach=open*12;
function wrist(){
ctx.save();
ctx.translate(x+5+travel*54+travel*travel*80,y+19+travel*travel*174);
ctx.rotate(-.18+.24*travel);ctx.scale(.91,.91);
ctx.lineCap='round';ctx.lineJoin='round';
ctx.strokeStyle='#ac603d';ctx.lineWidth=1.7;
}
wrist();
// A continuous contour from the forearm through the knuckles to the fingertip.
ctx.beginPath();
ctx.moveTo(51,96);
ctx.bezierCurveTo(39,76,14,63,7,37);
ctx.bezierCurveTo(5,26,12,18,16,11);
ctx.quadraticCurveTo(23,0,15,-4-lift*.38);
ctx.quadraticCurveTo(10,-6-lift*.59,5-reach,2-lift);
ctx.bezierCurveTo(-2-reach,10-lift,-12-reach,2-lift,-6-reach,-7-lift);
ctx.bezierCurveTo(1-reach,-17-lift,11,-24-lift*.6,21,-20-lift*.44);
ctx.quadraticCurveTo(29,-17-lift*.32,34,-12-lift*.23);
ctx.quadraticCurveTo(44,-13-lift*.2,49,-3);
ctx.quadraticCurveTo(59,-2,62,9);
ctx.bezierCurveTo(72,13,68,22,70,32);
ctx.quadraticCurveTo(71,43,94,61);
ctx.closePath();
ctx.fillStyle='#f4c28b';ctx.fill();ctx.stroke();
ctx.save();ctx.clip();
ctx.beginPath();ctx.moveTo(-20,0);
ctx.quadraticCurveTo(12,-22-lift*.7,30,-5-lift*.35);
ctx.bezierCurveTo(43,9,26,30,55,54);
ctx.lineTo(32,90);ctx.lineTo(-20,42);ctx.closePath();
ctx.fillStyle='#dc8b55';ctx.fill();
ctx.beginPath();ctx.moveTo(4,20);
ctx.bezierCurveTo(24,15,35,38,49,47);
ctx.quadraticCurveTo(59,53,84,55);ctx.lineTo(31,97);ctx.closePath();
ctx.fillStyle='#edaa71';ctx.fill();
ctx.restore();
// Foreshortened middle, ring and little fingers overlap across the back.
ctx.beginPath();
ctx.moveTo(34,-12-lift*.23);ctx.quadraticCurveTo(39,-7-lift*.2,39,3);
ctx.moveTo(49,-3);ctx.quadraticCurveTo(53,1,52,11);
ctx.moveTo(62,9);ctx.quadraticCurveTo(64,14,63,20);
ctx.strokeStyle='#c4784b';ctx.lineWidth=1.5;ctx.stroke();
ctx.beginPath();ctx.moveTo(0,-9-lift);
ctx.quadraticCurveTo(12,-23-lift*.49,23,-16-lift*.4);
ctx.moveTo(35,-8-lift*.2);ctx.quadraticCurveTo(40,-10-lift*.2,44,-5);
ctx.moveTo(52,1);ctx.quadraticCurveTo(56,2,58,6);
ctx.strokeStyle='#ffdb9e';ctx.lineWidth=3;ctx.stroke();
polygon([[39,91],[86,50],[255,250],[170,308]],'#147781');
yachtLine([[39,91],[86,50]],'#ffe990',9);
ctx.restore();
drawSlingPouch(pouchX,pouchY,tension);
wrist();
// Rotate around the thumb joint, keeping the pad on the tab until release.
ctx.translate(23,34);ctx.rotate(-open*.42);ctx.translate(-23,-34);
ctx.beginPath();ctx.moveTo(13,48);
ctx.bezierCurveTo(6,42,3,31,1,22);
ctx.bezierCurveTo(0,16,-6,10,-7,5);
ctx.bezierCurveTo(-10,-6,-1,-10,7,-4);
ctx.quadraticCurveTo(15,1,19,12);
ctx.bezierCurveTo(23,20,31,21,33,34);
ctx.stroke();
ctx.quadraticCurveTo(36,56,48,62);ctx.quadraticCurveTo(25,63,13,48);
ctx.fillStyle=yachtGradient(9,52,[[0,'#ffcf96'],[1,'#edaa71']]);ctx.fill();
ctx.beginPath();ctx.moveTo(-5,3);
ctx.quadraticCurveTo(-5,-4,2,-3);ctx.quadraticCurveTo(8,-2,9,6);
ctx.quadraticCurveTo(7,11,1,11);ctx.quadraticCurveTo(-3,9,-5,3);
ctx.fillStyle='#ffe6bb';ctx.fill();
ctx.beginPath();ctx.moveTo(8,18);ctx.quadraticCurveTo(12,18,14,15);
ctx.lineWidth=1.2;ctx.strokeStyle='#db945e';ctx.stroke();
ctx.restore();
}

function drawSlingFork(game,w){
const {shot,drag}=game,age=shot?.age;
const aim=shot&&age<300?shot:game.aim;
const {x,y,scale}=slingForkPose(aim,w,age);
const drawProgress=Math.max(-1,Math.min(0,(age??0)/(SLING_DRAW-SLING_REACH)));
const pull=shot ? .5+.5*Math.cos(Math.PI*drawProgress) : Number(!!drag?.pulled);
const tension=pull*(age>0?Math.max(0,1-(age/SLING_SNAP)**2):1);
const offsetX=(.5-aim.x)*85,offsetY=9+(.65-aim.y)*100;
const bounce=age>SLING_SNAP?Math.sin((age-SLING_SNAP)*.042)*Math.exp(-(age-SLING_SNAP)/70)*12:0;
const pouchX=tension*offsetX,pouchY=5+tension*offsetY-bounce;
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
ctx.lineCap='round';ctx.lineJoin='round';
for(const side of [-1,1]){
const fork=[[0,127],[0,71],[side*36,39],[side*46,0]];
yachtLine(fork,'#643b2b',23);yachtLine(fork,'#b56a35',18);
yachtLine(fork.map(([x,y])=>[x-3,y]),'#efac5d',7);
for(let i=0;i<4;i++)yachtLine([[side*46-11,i*4],[side*46+11,i*4]],i%2?'#b33233':'#fc6e4b',5);
const end=pouchX+side*22*(1+tension*.18);
yachtLine([[side*46,6],[end,pouchY+2]],'#513639',8);
yachtLine([[side*46,4],[end,pouchY]],'#ffc253',4);
}
// Explorer's grip, cuff and sleeve.
yachtLine([[-121,211],[-25,125]],'#ae6342',50);
yachtLine([[-121,207],[-25,121]],'#f2c992',44);
yachtLine([[-121,209],[-74,164]],'#157881',57);
yachtLine([[-85,139],[-50,176]],'#ffe990',9);
ellipse(-18,111,24,30,'#de935e');
for(let i=0;i<4;i++){
const y=91+i*12;
yachtLine([[-4,y],[14-i*2,y+1]],'#a35739',15);yachtLine([[-4,y-1],[14-i*2,y]],'#f7c18d',12);
}
yachtLine([[-31,108],[-24,89],[-9,85]],'#bb7045',20);
yachtLine([[-31,106],[-24,87],[-9,83]],'#ffcf97',16);
if((!shot&&game.left)||(shot&&age<SLING_SNAP))drawWaterBalloon(pouchX,pouchY,20+4*tension);
if(shot&&age>=SLING_SNAP&&age<BALLOON_FLIGHT){
const ball=balloonPosition(shot,w,age);
drawWaterBalloon((ball.x-x)/scale,(ball.y-y)/scale,ball.r/scale);
}
if(drag||(shot&&age<300))drawSlingHand(pull*offsetX,5+pull*offsetY,age??0,pouchX,pouchY,tension);
else drawSlingPouch(pouchX,pouchY,tension);
ctx.restore();
}

function drawBalloonMiss(miss,w){
const ball=balloonPosition(miss,w,BALLOON_FLIGHT+miss.age);
if(miss.age<miss.waterTime){drawWaterBalloon(ball.x,ball.y,ball.r);return;}
const u=(miss.age-miss.waterTime)/SPLASH_DURATION;
ctx.save();ctx.translate(ball.x,BALLOON_WATER);
ctx.globalAlpha=1-u*u;ctx.strokeStyle='#ecfff6';ctx.lineWidth=2;
ctx.beginPath();ctx.ellipse(0,0,5+u*28,1+u*5,0,0,2*Math.PI);ctx.stroke();
ellipse(0,0,12*(1-u),3*(1-u),'#c5ffff');
for(let i=0;i<13;i++){
const t=u*(1.2+i%4*.18);
if(t>=1)continue;
const x=(i-6)*(1+t*3),y=-4*t*(1-t)*(10+(i*7)%15);
ellipse(x,y,1.7,3-t,i%2?'#86edff':'#fffdf3');
}
ctx.restore();
}

function drawSlingshot(s){
const game=s.sling,{aim,shot,drag}=game,h=WORLD.viewHeight,w=WORLD.viewWidth/h*600;
ctx.save();ctx.scale(h/600,h/600);
drawSlingCoast(w,s.clock);
for(const burst of game.featherBursts)drawGullFeathers(burst,w);
for(const gull of game.gulls)drawSlingGull(gull,s.elapsed,w);
for(const miss of game.misses)drawBalloonMiss(miss,w);
drawSlingBow(w);
drawSlingFork(game,w);
if(!shot&&game.left){
const tx=aim.x*w,ty=aim.y*600;
if(drag?.pulled){
for(let i=1;i<12;i++){
const ball=balloonPosition(aim,w,SLING_SNAP+(BALLOON_FLIGHT-SLING_SNAP)*i/12);
ellipse(ball.x,ball.y,2,2,'#fffce4');
}
}
for(const [color,width] of [['#183d56',4],['#fffce8',2]]){
ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(tx,ty,15,0,Math.PI*2);ctx.stroke();
for(const side of [-1,1]){
yachtLine([[tx+side*10,ty],[tx+side*20,ty]],color,width);
yachtLine([[tx,ty+side*10],[tx,ty+side*20]],color,width);
}
}
ellipse(tx,ty,2,2,'#f85233');
}
if(shot?.hit){
const tx=shot.x*w,ty=shot.y*600,age=shot.age-BALLOON_FLIGHT;
ctx.globalAlpha=Math.max(0,1-age/550);
for(let i=0;i<20;i++){
const a=i*2.4,r=(.4+(i%5)/7)*(16+age*.22);
ellipse(tx+Math.cos(a)*r,ty+Math.sin(a)*r+age*age*.00042,3,5,i%2?'#fff':'#1dcffa');
}
ctx.textAlign='center';ctx.font='700 23px "Barlow Condensed",sans-serif';ctx.strokeStyle='#174365';ctx.lineWidth=4;
ctx.strokeText('+'+GULL_REWARD,tx,ty-age*.09);ctx.fillStyle='#ffed8c';ctx.fillText('+'+GULL_REWARD,tx,ty-age*.09);
}
ctx.restore();
}
