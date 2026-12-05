// Whispering Island's south pier and sheltered cruise circuit.
const YACHT_DOCK={x:160,y:671};
const YACHT_FARE=500, SLIDE_TIME=10000, AIR_TIME=1900;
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
const s=yachtSession;if(!s)return;
if(key==='x'||key==='escape'||(key==='enter'&&s.phase==='score')){leaveYacht(s.phase==='score');return;}
if(key==='w'&&s.phase==='cruise'){
if(!hasSwimPower()){$('#yachtHint').textContent='Waterslides need energy. Return to the dock and solve a discovery to recharge.';return;}
s.phase='slide';s.elapsed=0;
}else if(key===' '&&((s.phase==='slide'&&s.elapsed>=SLIDE_TIME-1250)||(s.phase==='air'&&s.elapsed<450))){
s.jumped=true;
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
else if(s.phase==='slide'&&s.elapsed>=SLIDE_TIME-1250&&!s.lip){s.lip=true;showYachtControls();}
else if(s.phase==='air'&&s.elapsed>=AIR_TIME){
s.phase='score';s.elapsed=0;
s.score=2+Number(s.jumped)*2+s.tricks.length+new Set(s.tricks).size;
s.reward=s.score*2;state.crystals+=s.reward;state.earnedCrystals+=s.reward;update();showYachtControls();
}
}
function showYachtControls(){
const s=yachtSession,cruise=s.phase==='cruise',score=s.phase==='score',air=s.phase==='air';
$('#yachtControls').hidden=false;$('#yachtControls').setAttribute('data-phase',s.phase);
$('#yachtKicker').textContent=cruise?'CARNIVAL YACHT  /  LIDO DECK':score?'WATERSLIDES  /  JUDGES’ SCORE':'CARNIVAL YACHT  /  WATERSLIDES';
$('#yachtTitle').textContent=cruise?'South Shore Cruise':score?s.score+' / 10   ·   +'+s.reward+' crystals':air?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||'Over the lip!'):s.lip?'Jump now!':'Down the flume';
$('#yachtHint').textContent=cruise?'The captain has the helm. Pick a deck activity.':score?(s.tricks.map(k=>YACHT_TRICKS[k]).join(' + ')||'Splash landing'):air?(s.jumped?'Chain up to three arrows before splashdown.':'Tap Space at takeoff to unlock a trick.'):'Press Space at the lip, then use ← → to spin and ↑ ↓ to flip.';
$('#yachtStart').hidden=!cruise;$('#yachtJump').hidden=cruise||score;
document.querySelectorAll('[data-yacht-arrow]').forEach(b=>b.hidden=!air);
$('#yachtExit').hidden=false;$('#yachtExit').textContent=score?'Swim ashore · X':'Return to dock · X';
}
function initYacht(){
$('#yachtStart').onclick=()=>yachtAction('w');$('#yachtExit').onclick=()=>yachtAction('x');$('#yachtJump').onclick=()=>yachtAction(' ');
document.querySelectorAll('[data-yacht-arrow]').forEach(b=>b.onclick=()=>yachtAction(b.dataset.yachtArrow));
}

const YACHT_HULL=[[-69,-27],[-36,-33],[26,-33],[51,-23],[75,0],[51,23],[26,33],[-36,33],[-69,27]];
function yachtObstacle(){
const p=yachtPose(yachtSession?.clock||0),c=Math.cos(p.heading),s=Math.sin(p.heading);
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
const p=yachtPose(yachtSession?.clock||0);
if(p.x<camera.x-180||p.x>camera.x+WORLD.viewWidth+180||p.y<camera.y-110||p.y>camera.y+WORLD.viewHeight+110)return;
if(yachtSession)drawYachtJetWash(yachtSession.clock);
ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.heading);
polygon(YACHT_HULL,'#356975',4);polygon(YACHT_HULL,'#d24c41',2);polygon(YACHT_HULL,'#faf4df');
polygon([[-64,-24],[24,-29],[49,-21],[66,0],[48,20],[23,29],[-64,24]],'#d9b381');
for(const side of [-1,1]){
for(let x=-59;x<33;x+=9){rect(x,side*27-2,6,4,'#eb7945');rect(x,side*27-2,6,1,'#fff1b9');}
}
polygon([[-54,-18],[36,-21],[52,-12],[54,10],[38,20],[-54,18]],'#a2bec1',3);
polygon([[-54,-18],[36,-21],[52,-12],[54,10],[38,20],[-54,18]],'#fffdf2');
rect(-48,-13,78,24,'#d5e1da');rect(-42,-10,68,18,'#f6f1de');
polygon([[32,-16],[43,-13],[49,-8],[49,7],[43,12],[32,15]],'#376477');
for(let i=-48;i<32;i+=7){rect(i,15,4,2,'#355a70');rect(i,-17,4,2,'#355a70');}
ellipse(-39,0,9,8,'#fffbed');ellipse(-39,0,7,6,'#45c8c8');
// Looping aqua flume and crimson split exhaust funnel.
const tube=Array.from({length:39},(_,i)=>[-56+i*.86,-4+Math.sin(i*.23)*7]);
yachtLine(tube,'#438fa4',3.8);yachtLine(tube,'#a4f8ed',1.8);
polygon([[-9,8],[4,7],[6,1],[13,-12],[11,-17],[-1,-11],[-14,-18],[-18,-14],[-10,-3]],'#cb4344');
polygon([[-18,-14],[-14,-18],[-1,-11],[11,-17],[13,-12],[-1,-6]],'#24475c');
if(yachtSession?.phase==='cruise')character(20,1,false);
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
function drawFlume(w,h,elapsed){
const pos=elapsed*.013,end=SLIDE_TIME*.013,f=h*.83;
const bend=z=>8*Math.sin(z*.094)+3*Math.sin(z*.16);
const slope=.752*Math.cos(pos*.094)+.48*Math.cos(pos*.16);
const base=bend(pos),horizon=h*.34;
// Follow the rider up the rising floor. Pitching the camera along the
// local incline keeps the approaching lip visible throughout the climb.
const rampStart=end-22;
const rise=z=>9*(Math.max(0,z-rampStart)/22)**2;
const rampSlope=18*Math.max(0,pos-rampStart)/(22*22);
function ring(z){
const d=z-pos,scale=f/d;
const center=(bend(z)-base-d*slope)*.76;
const lift=rise(z)-rise(pos)-d*rampSlope*.8;
const flare=1+.28*Math.max(0,z-rampStart)/22;
return Array.from({length:25},(_,i)=>{
const a=(i/24-.5)*Math.PI,side=Math.sin(a),bottom=Math.cos(a);
return [w*.5+(center+side*3.55*flare)*scale,horizon+(1+bottom*2.65+d*.075-lift+side*Math.sin(z*.09)*.48)*scale];
});
}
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
function drawSlideLegs(w,h,elapsed){
const scale=Math.min(h/300,w/245),bank=Math.sin(elapsed*.00122);
ctx.save();ctx.translate(w/2,h);ctx.scale(scale,scale);
for(const side of [-1,1]){
ctx.save();ctx.translate(side*28+bank*2,Math.sin(elapsed*.0033+side)*1.2);ctx.scale(side,1);ctx.rotate(.08+side*bank*.04);
// One silhouette runs from thigh to knee, through the calf and narrow ankle
// to the instep. Feet are farther from the camera than the bent knees.
const skin=ctx.createLinearGradient(-13,0,13,0);
for(const [at,color] of [[0,'#975e4b'],[.22,'#c98665'],[.52,'#e8af83'],[.76,'#e0a17b'],[1,'#ac7059']])skin.addColorStop(at,color);
ctx.fillStyle=skin;ctx.beginPath();ctx.moveTo(-17,5);
ctx.bezierCurveTo(-16,-8,-12,-23,-12,-31);
ctx.bezierCurveTo(-12,-38,-9,-48,-7,-56);
ctx.quadraticCurveTo(-5,-64,-7,-72);
ctx.quadraticCurveTo(-8,-82,-3,-82);
ctx.quadraticCurveTo(5,-86,7,-78);
ctx.bezierCurveTo(8,-73,4,-66,5,-61);
ctx.bezierCurveTo(6,-53,11,-47,10,-37);
ctx.quadraticCurveTo(10,-30,13,-22);ctx.lineTo(20,5);ctx.closePath();ctx.fill();
for(let i=0;i<5;i++){
const r=2.2-i*.23,x=-4.9+i*2.55,y=-80-i*.05+i*i*.23;
characterEllipse(x,y,r,r*1.45,'#d99a75');
characterEllipse(x-.25,y-r*.65,r*.58,r*.46,'#f2c6a5');
}
characterLimb([[-3,-68],[-2,-62],[-4,-53]],'#ffe1ba70',1.2);
characterEllipse(-1,-30,6.7,4.6,'#efb98b77');
characterLimb([[-6,-25],[-1,-23],[4,-24]],'#a4675255',.85);
polygon([[-18,4],[-15,-9],[15,-12],[21,5]],'#385569');
yachtLine([[-15,-9],[0,-10],[15,-12]],characterColors().accent,1.8);
ctx.restore();
}
ctx.restore();
}

function drawYachtTrickRider(w,h,s,u){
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
const arc=4*u*(1-u),ground=h*(.70+.10*u);
const scale=Math.min(h/130,w/110)*(1-.17*u);
ctx.save();
characterEllipse(w*.5,ground,scale*(9-4*arc),scale*(2.4-arc),'#246f7955');
ctx.translate(w*.5,ground-h*(.13+.33*arc));ctx.scale(scale,scale);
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
const shoulder=project(side*3.2,-5,0),elbow=project(side*(8-tuck*3),-2,-.5),hand=project(side*(12-tuck*7),-3+tuck*4,-2-tuck*3);
limb(shoulder,elbow,2.8,colors.shirt);limb(elbow,hand,2,skin);
const thigh=project(side*2.5,3,0),knee=project(side*3.6,9-tuck*8,-3-tuck*4),ankle=project(side*4,14-tuck*8,1);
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

function drawYachtSlide(){
const s=yachtSession,w=WORLD.viewWidth,h=WORLD.viewHeight;
const air=s.phase==='air',slide=s.phase==='slide',u=air?Math.min(1,s.elapsed/AIR_TIME):0;
ctx.save();slideLandscape(w,h,h*(slide?.34:.32),s.clock,slide?Math.sin(s.elapsed*.0012)*w*.08:0);
if(slide){drawFlume(w,h,s.elapsed);drawSlideLegs(w,h,s.elapsed);}
if(air){
drawYachtTrickRider(w,h,s,u);
if(u>.89){const splash=(u-.89)/.11;for(let i=0;i<44;i++){
const a=i*2.4,d=(.02+(i%7)*.009)*splash;
ellipse(w*.5+h*Math.cos(a)*d,h*(.78-splash*(.02+(i%9)*.008))+h*Math.sin(a)*d*.32,1+i%3,1+i%4,'#e3fff5bd');
}}
}
ctx.restore();
}
