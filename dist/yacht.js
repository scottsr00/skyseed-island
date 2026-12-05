// Whispering Island's south pier and sheltered cruise circuit.
const YACHT_DOCK={x:160,y:671};
const YACHT_FARE=500, SLIDE_TIME=10000, JUMP_WINDOW=360, AIR_TIME=3100, YACHT_SPLASH_TIME=1450;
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
toast('Swim north toward Whispering Island.');
}else{player.x=YACHT_DOCK.x;player.y=YACHT_DOCK.y;}
save();updateWaterControls();canvas.focus();
}
function yachtAction(key){
const s=yachtSession;if(!s||s.phase==='splash')return;
if(key==='x'||key==='escape'||(key==='enter'&&s.phase==='score')){leaveYacht(s.phase==='score');return;}
if(key==='w'&&s.phase==='cruise'){
if(!hasSwimPower()){$('#yachtHint').textContent='Waterslides need energy. Return to the dock and solve a discovery to recharge.';return;}
s.phase='slide';s.elapsed=0;
}else if(key===' '&&s.phase==='slide'&&!s.jumpAttempted){
s.jumpAttempted=true;s.jumped=s.elapsed>=SLIDE_TIME-JUMP_WINDOW&&s.elapsed<SLIDE_TIME;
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
e.preventDefault();if(!e.repeat)yachtAction(k);return true;
}
function advanceYacht(dt){
const s=yachtSession;
if(s.phase==='score')return;
s.clock+=dt;
if(s.phase==='air'){
// Keep the whole combo visible, including a trick entered just before landing.
const remaining=AIR_TIME-s.elapsed;
const playback=Math.max(remaining,(s.rotations.at(-1)?.end||0)-s.airClock);
s.elapsed+=dt*remaining/playback;s.airClock+=dt;
}else s.elapsed+=dt;
const pose=yachtPose(s.clock);player.x=pose.x;player.y=pose.y;
if(s.phase==='slide'&&s.elapsed>=SLIDE_TIME){s.phase='air';s.elapsed=0;s.airClock=0;s.rotations=[];showYachtControls();}
else if(s.phase==='slide'&&s.elapsed>=SLIDE_TIME-JUMP_WINDOW&&!s.lip){s.lip=true;showYachtControls();}
else if(s.phase==='slide'&&s.elapsed>=SLIDE_TIME-1400&&!s.approach){s.approach=true;showYachtControls();}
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
$('#yachtKicker').textContent=cruise?'CARNIVAL YACHT  /  LIDO DECK':score?'WATERSLIDES  /  JUDGES’ SCORE':'CARNIVAL YACHT  /  WATERSLIDES';
$('#yachtTitle').textContent=cruise?'South Shore Cruise':score?s.score+' / 10   ·   +'+s.reward+' crystals':air?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||(s.jumped?'Over the lip!':'Missed the jump!')):s.jumped?'Clean takeoff!':s.jumpAttempted?'Too early!':s.lip?'Jump now!':s.approach?'Ramp ahead · get ready':'Down the flume';
$('#yachtHint').textContent=cruise?'The captain has the helm. Pick a deck activity.':score?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||(s.jumped?'Splash landing':'Bellyflop')):air?(s.jumped?'Chain up to three arrows before splashdown.':'Arms out! Brace for a bellyflop.'):'Wait for “Jump now!” and tap Space once.';
$('#yachtStart').hidden=!cruise;$('#yachtJump').hidden=s.phase!=='slide'||s.jumpAttempted;
document.querySelectorAll('[data-yacht-arrow]').forEach(b=>b.hidden=!air||!s.jumped);
$('#yachtExit').hidden=false;$('#yachtExit').textContent=score?'Swim ashore · X':'Return to dock · X';
}
function initYacht(){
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
ctx.globalAlpha=(1-u)*.48;
characterEllipse(0,0,8+u*12,4+u*10,'#4da8a9');
characterEllipse(1,Math.sin(pulse)*3,6+u*7,3+u*6,'#b7e9de');
ctx.globalAlpha=(1-u)*.9;
for(let j=0;j<4;j++){
const eddy=pulse*1.74+j*2.4+side;
const spread=3+u*12;
characterEllipse(Math.cos(eddy)*spread,Math.sin(eddy*.7)*spread,2.8+Math.sin(eddy),1.4+Math.cos(eddy)*.6,'#f0ffef');
}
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
drawYachtHull(p);
}
function drawYachtHull(p,build){
const part=name=>boatBuildPart(build,name);
ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.heading);
if(part('hull')===1){
yachtLine([[-68,0],[75,0]],'#a0774a',3);
for(let x=-60;x<=60;x+=12){const width=x>40?16:28;yachtLine([[x-4,-width],[x,0],[x-4,width]],'#d3ab78',2);}
ctx.restore();return;
}
polygon(YACHT_HULL,'#356975',4);polygon(YACHT_HULL,'#d24c41',2);polygon(YACHT_HULL,boatBuildColor(build,'#faf4df'));
if(part('deck')){
polygon([[-64,-24],[24,-29],[49,-21],[66,0],[48,20],[23,29],[-64,24]],'#d9b381');
if(part('deck')===2)for(const side of [-1,1]){
for(let x=-59;x<33;x+=9){rect(x,side*27-2,6,4,'#eb7945');rect(x,side*27-2,6,1,'#fff1b9');}
}
}
if(part('bridge')){
polygon([[-54,-18],[36,-21],[52,-12],[54,10],[38,20],[-54,18]],'#a2bec1',3);
polygon([[-54,-18],[36,-21],[52,-12],[54,10],[38,20],[-54,18]],'#fffdf2');
if(part('bridge')===2){
rect(-48,-13,78,24,'#d5e1da');rect(-42,-10,68,18,'#f6f1de');
polygon([[32,-16],[43,-13],[49,-8],[49,7],[43,12],[32,15]],'#376477');
for(let i=-48;i<32;i+=7){rect(i,15,4,2,'#355a70');rect(i,-17,4,2,'#355a70');}
}}
if(part('flume')){
ellipse(-39,0,9,8,'#fffbed');ellipse(-39,0,7,6,'#45c8c8');
// Looping aqua flume and crimson split exhaust funnel.
const tube=Array.from({length:39},(_,i)=>[-56+i*.86,-4+Math.sin(i*.23)*7]);
if(part('flume')===2){yachtLine(tube,'#438fa4',3.8);yachtLine(tube,'#a4f8ed',1.8);}
}
if(part('funnel'))polygon([[-9,8],[4,7],[6,1],[13,-12],[11,-17],[-1,-11],[-14,-18],[-18,-14],[-10,-3]],'#cb4344');
if(part('funnel')===2)polygon([[-18,-14],[-14,-18],[-1,-11],[11,-17],[13,-12],[-1,-6]],'#24475c');
if(!build&&yachtSession?.phase==='cruise')character(20,1,false);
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
polygon(hull,'#234651',3);polygon(hull,'#d98a42');
ctx.save();ctx.translate(stern[0],stern[1]);
rect(3,2,rail[0]-stern[0]-4,17,'#ac946e');
for(let x=7;x<109;x+=9)rect(x,3,1,15,'#97805d');
for(let x=8;x<116;x+=24)ellipse(x,21,4,2.5,'#364a50');
polygon([[112,5],[118,6],[123,11],[112,15]],'#e9e5c9');
rect(113,7,4,6,'#496e77');
yachtLine([[4,15],[4,-18],[20,-30],[8,-20],[4,1]],'#edb753',2);
yachtLine([[20,-30],[20,-17],[22,-15],[24,-17]],'#475a59',1);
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
function slideView(w,h,elapsed){
// The eye trails the heels by their viewing distance, including at the lip.
const pos=elapsed*.013-7.2,end=SLIDE_TIME*.013,f=h*.83;
const bend=z=>8*Math.sin(z*.094)+3*Math.sin(z*.16);
const slope=.752*Math.cos(pos*.094)+.48*Math.cos(pos*.16);
const base=bend(pos),horizon=h*.34;
// Follow the rider up the rising floor. Pitching the camera along the
// local incline keeps the approaching lip visible throughout the climb.
const rampStart=end-22;
const rise=z=>9*(Math.max(0,z-rampStart)/22)**2;
const rampSlope=18*Math.max(0,pos-rampStart)/(22*22);
function floorPoint(d,side){
const z=pos+d,scale=f/d;
const center=(bend(z)-base-d*slope)*.76;
const lift=rise(z)-rise(pos)-d*rampSlope;
const flare=1+.28*Math.max(0,z-rampStart)/22;
const bottom=Math.sqrt(Math.max(0,1-side*side));
return [w*.5+(center+side*3.55*flare)*scale,horizon+(1+bottom*2.65+d*.075-lift+side*Math.sin(z*.09)*.48)*scale];
}
const curvature=-.071*Math.sin(pos*.094)-.077*Math.sin(pos*.16);
return {pos,end,floorPoint,bank:curvature/.148};
}
function drawFlume(view,elapsed){
const {pos,end,floorPoint}=view;
function ring(z){return Array.from({length:25},(_,i)=>floorPoint(z-pos,Math.sin((i/24-.5)*Math.PI)));}
// Gloss along the sunlit rim, reflected sky on the shaded wall, and a
// translucent channel with twin foam lines at the water's edge.
const finish=[[0,'#ffedbb'],[.015,'#d7f7eb'],[.05,'#88d6ce'],[.12,'#4ab5b3'],[.19,'#91e1d4'],[.24,'#c5f4dd'],[.29,'#66c8bc'],[.35,'#249d9d'],[.41,'#257d87'],[.425,'#b9f2dd'],[.445,'#55bdc6'],[.50,'#479faf'],[.55,'#89d6d8'],[.575,'#d1f3dd'],[.59,'#418d92'],[.69,'#318e92'],[.79,'#429fa1'],[.88,'#65bbc0'],[.94,'#97d4cd'],[.98,'#d3e7cd'],[1,'#fff1d0']];
const far=Math.min(end,pos+42);
if(far<=pos+.5)return;
let previous=ring(far);
if(far===end)yachtLine(previous,'#ed8651',Math.min(14,80/(end-pos)));
for(let z=Math.floor(far*1.5)/1.5;z>pos-.2;z-=2/3){
const next=ring(Math.max(pos+.42,z));
const left=(previous[0][0]+next[0][0])/2,right=(previous[24][0]+next[24][0])/2;
const sheen=ctx.createLinearGradient(left,0,right,0);
for(const [at,color] of finish)sheen.addColorStop(at,color);
polygon([...previous,...next.slice().reverse()],sheen);
if(Math.round(z*1.5)%6===0)yachtLine(next,'#e8fff56b',Math.min(2,7/Math.max(1,z-pos)));
for(const i of [0,24])yachtLine([previous[i],next[i]],'#fff0c3',Math.min(7,21/Math.max(1,z-pos)));
for(const i of [9,11,14]){
if(Math.sin(z*2+i+elapsed*.002)>.2)yachtLine([previous[i],next[i]],'#c4fff2aa',Math.min(3,6/Math.max(1,z-pos)));
}
previous=next;
}
}
function drawSlideLegs(w,h,elapsed,view){
const width=Math.min(h/300,w/245);
for(const side of [-1,1]){
// Pin hips and heels to two cross-sections of the very same wet surface
// used to draw the flume. Both endpoints follow its curvature and ramp.
const lane=side*.155-view.bank*.48;
const [hipX,hipY]=view.floorPoint(4.25,lane);
const [heelX,heelY]=view.floorPoint(7.2,lane);
ctx.save();
ctx.transform(side*width,0,(hipX-heelX)/70,(hipY-heelY)/70,hipX,hipY);
characterEllipse(0,-69,8,6,'#28757880');
// One silhouette runs from thigh to knee, through the calf and narrow ankle
// to the instep. Feet are farther from the camera than the bent knees.
const skin=ctx.createLinearGradient(-13,0,13,0);
for(const [at,color] of [[0,'#975e4b'],[.22,'#c98665'],[.52,'#e8af83'],[.76,'#e0a17b'],[1,'#ac7059']])skin.addColorStop(at,color);
ctx.fillStyle=skin;ctx.beginPath();ctx.moveTo(-17,5);
ctx.bezierCurveTo(-16,-8,-12,-23,-12,-31);
ctx.bezierCurveTo(-12,-38,-9,-48,-7,-56);
ctx.quadraticCurveTo(-4,-67,-5,-75);
ctx.quadraticCurveTo(-6,-85,-2,-89);
ctx.quadraticCurveTo(6,-90,8,-83);
ctx.bezierCurveTo(8,-77,4,-71,5,-61);
ctx.bezierCurveTo(6,-53,11,-47,10,-37);
ctx.quadraticCurveTo(10,-30,13,-22);ctx.lineTo(20,5);ctx.closePath();ctx.fill();
for(let i=0;i<5;i++){
const r=2.2-i*.23,x=-4.9+i*2.55,y=-89+i*.45+i*i*.19;
characterEllipse(x,y,r,r*.84,'#d99a75');
characterEllipse(x-.25,y-r*.27,r*.69,r*.39,'#f2c6a5');
}
for(const toe of [-3,1,4])characterLimb([[toe,-85],[toe*.55,-78],[0,-71]],'#ffe4bd77',.72);
characterLimb([[-3,-68],[-2,-62],[-4,-53]],'#ffe1ba70',1.2);
characterEllipse(-1,-30,6.7,4.6,'#efb98b77');
characterLimb([[-6,-25],[-1,-23],[4,-24]],'#a4675255',.85);
polygon([[-24,45],[-15,-9],[15,-12],[29,45]],'#385569');
yachtLine([[-15,-9],[0,-10],[15,-12]],characterColors().accent,1.8);
drawSlideContactWater(elapsed,side,view.bank);
ctx.restore();
}
}

// The heel parts the stream. A shallow sheet overlaps the submerged ankle
// and splits into two curling wakes running back along the calf.
function drawSlideContactWater(elapsed,side,bank){
const clock=elapsed*.001,load=.65-side*bank*.35;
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
const spread=7+16*t*t+Math.sin(t*14+i)*2.1;
const x=edge*spread,y=-76+61*t;
ctx.globalAlpha=(1-t)*.86;
yachtLine([[x,y],[x+edge*1.3,y+2.7+t*3]],'#effff5',1.1);
}
ctx.globalAlpha=1;
for(let i=0;i<10;i++){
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

function drawYachtTrickRider(w,h,s,u,immersion=0){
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
const flop=s.jumped?0:Math.min(1,u*1.55);
const flail=s.jumped?0:Math.sin(u*Math.PI*10)*Math.sin(u*Math.PI);
pitch+=flop*1.43;yaw+=flop*.85;
const arc=4*u*(1-u),ground=h*(.74+.06*u+.09*arc);
const scale=Math.min(h/130,w/110)*(1-.17*u);
ctx.save();
characterEllipse(w*.5,ground,scale*(9-4*arc),scale*(2.4-arc),'#246f7955');
const lift=h*((s.jumped?.54:.47)*arc+.10*(1-u));
ctx.translate(w*.5,ground-(15-13*flop)*scale-lift+immersion*scale);ctx.scale(scale,scale);
const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
function project(x,y,z){
const py=y*cp-z*sp,pz=y*sp+z*cp;
const depth=pz*cy-x*sy;
return {x:x*cy+pz*sy,y:py+depth*.16,z:depth};
}
const pieces=[],colors=characterColors(),skin='#dfaa83';
function limb(a,b,width,color){
pieces.push({z:(a.z+b.z)/2,draw(){characterLimb([[a.x,a.y],[b.x,b.y]],color,width);}});
}
const hip=project(0,3,0),chest=project(0,-4,0);
limb(hip,chest,8,colors.shirt);
for(const side of [-1,1]){
const shoulder=project(side*3.2,-5,0),elbow=project(side*(8-tuck*3),-2+side*flail*6,-.5+flail*3),hand=project(side*(12-tuck*7),-3+tuck*4+side*flail*11,-2-tuck*3-side*flail*7);
limb(shoulder,elbow,2.8,colors.shirt);limb(elbow,hand,2,skin);
const thigh=project(side*2.5,3,0),knee=project(side*3.6,9-tuck*8,-3-tuck*4),ankle=project(side*(4+3*flop),14-tuck*8+side*flail*3,1+side*flail*6);
limb(thigh,knee,3.7,'#385569');limb(knee,ankle,2.5,skin);limb(ankle,project(side*4.2,15-tuck*8,-1.4),2,skin);
}
const head=project(0,-10,0),top=project(0,-12,0);
pieces.push({z:head.z,draw(){
ctx.save();ctx.translate(head.x,head.y);
ctx.rotate(Math.atan2(top.x-head.x,head.y-top.y));
const face=cp*cy>.45?'up':cp*cy<-.45?'down':sy>0?'left':'right';
characterHead(0,0,colors.hair,skin,face,currentProfile().character==='girl');ctx.restore();
}});
// Far limbs pass behind the torso. Turning through 180 degrees exposes
// the explorer's face to the stationary chase camera.
pieces.sort((a,b)=>a.z-b.z).forEach(piece=>piece.draw());ctx.restore();
}

function drawYachtLanding(w,h,s){
const t=s.phase==='score'?1:Math.min(1,s.elapsed/YACHT_SPLASH_TIME);
const water=h*.80,size=Math.min(h/130,w/110)*.83;
if(!s.jumped&&t<.4){
ctx.save();ctx.beginPath();ctx.rect(0,0,w,water);ctx.clip();drawYachtTrickRider(w,h,s,1,Math.min(1,t/.2)*26);ctx.restore();
}
ctx.save();ctx.translate(w*.5,water);ctx.scale(size,size);
// The feet contact the surface first. The waterline occludes the body as
// momentum takes it underwater, then the explorer bobs back to the surface.
const plunge=Math.min(1,t/.21),resurface=Math.min(1,Math.max(0,(t-.40)/.43));
const immersion=35*(1-(1-plunge)**2)-15*resurface*resurface*(3-2*resurface);
if(s.jumped||t>=.4){
ctx.save();ctx.beginPath();ctx.rect(-24,-50,48,50);ctx.clip();
ctx.translate(0,immersion-15);
characterLimb([[0,-4],[0,3]],characterColors().shirt,8);
for(const side of [-1,1]){
characterLimb([[side*3,-5],[side*8,-2],[side*12,-3]],'#dfaa83',2.2);
characterLimb([[side*2.5,3],[side*3.6,9]],'#385569',3.7);
characterLimb([[side*3.6,9],[side*4,15]],'#dfaa83',2.5);
}
characterHead(0,-10,characterColors().hair,'#dfaa83','up',currentProfile().character==='girl');
ctx.restore();
}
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
if(slide){const view=slideView(w,h,s.elapsed);drawFlume(view,s.elapsed);drawSlideLegs(w,h,s.elapsed,view);}
if(air)drawYachtTrickRider(w,h,s,u);
if(s.phase==='splash'||s.phase==='score')drawYachtLanding(w,h,s);
ctx.restore();
}
