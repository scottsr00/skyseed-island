'use strict';
// Original canvas art and physics; control inspiration: Atari's California Games Lynx manual.
// https://atariage.com/manual_html_page.php?SoftwareID=2413
const SURF_RENTAL_COST=20,SURF_SHACK={x:1120,y:1762},SURF_HEAT_TIME=90000,SURF_WIPEOUT_TIME=3600,SURF_TUBE_WIPEOUT_TIME=5800,SURF_CURL_SPEED=.34,SURF_PADDLE_SPEED=.105;
// About a board and a half from the beach, measured along the paddle-out lane.
const SURF_SHALLOWS=55;
let surfSession=null,surfClock=0,floatingSurfboard=null;
function nearSurfShack(){return !frisbeeGame&&!volleyball&&!boating&&!swimming&&!dragonFlight&&!wakeboardRide&&!beachTransfer&&!surfSession&&onMainlandBeach()&&Math.hypot(player.x-SURF_SHACK.x,player.y-SURF_SHACK.y)<72;}
function surfCommandLabel(){return state.surfRental?'Go surfing':`Go surfing · ${SURF_RENTAL_COST} ◆`;}
function openSurfShack(){
if(!nearSurfShack()){toast('Visit the surf rental shack on Mainland Beach.');return;}
if(!requireActivityPower())return;
if(!state.surfRental)rentSurfboard();
if(state.surfRental)startSurfing();
}
function rentSurfboard(){
if(!nearSurfShack()||state.surfRental)return;
if(state.crystals<SURF_RENTAL_COST){toast('A surfboard rental costs 20 crystals. Solve more problems to earn the rest.');return;}
state.crystals-=SURF_RENTAL_COST;state.surfRental=true;surfClock=0;update();updateSurfUI();
toast('Surfboard rented!');
}
function startSurfing(){
if(!requireActivityPower())return;
if(!nearSurfShack()||!state.surfRental)return;
stopFishing();closeMapPanel();keys.clear();
floatingSurfboard=null;
surfSession={safe:{x:player.x,y:player.y},remaining:SURF_HEAT_TIME,score:0,wipeouts:0,paused:false,tricks:[],lastTrick:null};
prepareSurfPaddleOut();updateSurfUI();save();canvas.focus({preventScroll:true});
}
const SURF_OUTER_BREAK=560;
const SURF_SWELL_START=SURF_OUTER_BREAK+55;
const SURF_SWELL_TRAVEL=SURF_SWELL_START-11;
function surfWaveSize(distance){return .32+.68*Math.max(0,Math.min(1,distance/SURF_OUTER_BREAK));}
function surfRideScale(s=surfSession){return s?.waveSize??1;}
function surfTakeoffDemand(s=surfSession){
const size=Math.max(0,Math.min(1.45,surfRideScale(s))-.32);
return {effort:.45+size*1.55,strokes:Math.round(4+size*12)};
}
const SURF_SWELL_PERIOD=324/.026;
function coastalWavePhase(index,time){return time/SURF_SWELL_PERIOD+index/3;}
function surfWaveDistance(index,time=surfClock){return SURF_SWELL_START-(coastalWavePhase(index,time)%1)*SURF_SWELL_TRAVEL;}
function coastalWaveSize(index,distance,time=surfClock){
const phase=coastalWavePhase(index,time);
// Every sixth incoming crest grows in the outer break, then eases back to normal before the middle break.
const bigSet=index===2&&Math.floor(phase)%2===1;
const offshore=Math.max(0,Math.min(1,(Math.min(distance,surfWaveDistance(index,time))-SURF_OUTER_BREAK*.85)/(SURF_OUTER_BREAK*.15)));
return surfWaveSize(distance)*(1+(bigSet?.45*offshore:0));
}
function surfWaveY(x,index,time=surfClock){return beachShoreY(x)-surfWaveDistance(index,time)+Math.sin(x*.018+time*.0014)*3;}
function prepareSurfPaddleOut(retry=false){
const s=surfSession;if(!s)return;
Object.assign(s,{phase:'paddling',x:.43,y:.48,angle:Math.PI-.12,speed:.4,vx:0,vy:0,
paddleTime:retry?500:0,paddleSpeed:0,paddleEffort:0,paddlePhase:0,paddleHeading:-Math.PI/2,waveSize:1,
scroll:0,wake:[],hullWake:{wake:[],bowWake:[]},wakePoint:null,wakeClock:0,lipSpray:[],lipSprayClock:0,crestApproach:1,carveLean:0,carveStrength:0,armTurn:0,landingSpray:0,airHeight:0,airV:0,airGrab:0,airSpin:0,airTurns:0,airSpinPeak:0,airLipMultiplier:1,tubeTrickActive:false,
pumpDirection:0,pumpDistance:0,airRequest:0,turn:0,turnCooldown:0,turnInput:0,turnHold:0,wipeoutStart:null,spaceHold:0,snapCandidate:0,snap:null,snapUsed:false,
message:'Paddle out with arrows / WASD. Turn toward the beach near a curling lip, then press Space to catch the wave.'});
player.x=SURF_SHACK.x;player.y=beachShoreY(player.x)-(retry?105:SURF_SHALLOWS+4);keys.clear();
}
function catchSurfWave(){
const s=surfSession;if(!s||s.phase!=='paddling'||s.paused||document.querySelector('dialog[open]'))return false;
const distance=beachShoreY(player.x)-player.y;
if(distance<65||distance>SURF_OUTER_BREAK+20||s.paddleTime<400){s.message='Paddle farther out: reach the rolling crests beyond the shore break.';updateSurfUI();return false;}
const caught=[0,1,2].find(i=>{
const front=beachWaveProfile(player.x,i,surfClock,true).front;
const lipX=front+Math.round((player.x-front)/600)*600;
return islandSwellStrength(player.x,player.y)>.35&&islandSwellStrength(lipX,beachWaveSurfaceY(lipX,i,surfClock))>.35&&Math.hypot(player.x-lipX,player.y-beachWaveSurfaceY(lipX,i,surfClock))<30;
});
if(caught===undefined){s.message='Paddle close to the curling lip, then press Space to catch the wave.';updateSurfUI();return false;}
if(Math.sin(s.paddleHeading??-Math.PI/2)<Math.SQRT1_2-1e-9){s.message='Turn the board back toward the beach (Down / S), then press Space to catch the wave.';updateSurfUI();return false;}
prepareSurfTakeoff(coastalWaveSize(caught,distance));updateSurfUI();return true;
}
// Catching a coastal lip starts the close-up takeoff on that same wave size.
function prepareSurfTakeoff(waveSize=surfRideScale()){
const s=surfSession;if(!s)return;
Object.assign(s,{phase:'takeoff',x:.50,y:.025,angle:Math.PI/2,speed:.18,waveSize,scroll:0,
paddleTime:0,paddlePower:.24,paddleProgress:0,paddleAge:0,strokeAge:1000,strokeSide:1,paddleStrokes:0,
popTime:0,popStartX:.50,wake:[],hullWake:{wake:[],bowWake:[]},wakePoint:null,wakeClock:0,lipSpray:[],lipSprayClock:0,crestApproach:1,carveLean:0,carveStrength:0,armTurn:0,landingSpray:0,airHeight:0,airSpin:0,airV:0,airGrab:0,airTurns:0,airLipMultiplier:1,
pumpDirection:0,pumpDistance:0,airRequest:0,turn:0,turnCooldown:0,turnInput:0,turnHold:0,wipeoutStart:null,spaceHold:0,snapCandidate:0,snap:null,snapUsed:false,
message:'Tap Space repeatedly to paddle toward you and catch the wave!'});
keys.clear();
}
function paddleSurfStroke(){
const s=surfSession;if(!s||s.phase!=='takeoff'||s.paused||document.querySelector('dialog[open]')||s.strokeAge<120)return false;
s.strokeSide*=-1;s.strokeAge=0;s.paddleAge=0;s.paddleStrokes++;
s.paddlePower=Math.min(1,s.paddlePower+.19);s.message='Keep tapping Space — build momentum before the lip passes!';
updateSurfUI();return true;
}
function surfWipeout(reason){
const s=surfSession;if(!s||!['takeoff','popup','riding','airborne'].includes(s.phase))return;
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX);
const barrel=surfBarrelState(s),inTube=s.phase==='riding'&&(barrel.coverage>=.25||barrel.hidden||barrel.lipContact||barrel.lowContact);
s.wipeoutStart={inTube,x:riderX,y:crest+s.y*(279-crest)-(s.airHeight||0)*85*surfRideScale(s),fromAir:s.phase==='airborne',angle:s.phase==='airborne'?surfAirHeading(s):s.angle};
s.snap=null;s.airGrab=0;s.phase='wipeout';s.wipeoutTime=0;s.wipeouts++;s.message=reason;keys.clear();updateSurfUI();
}
function finishSurfHeat(){
const s=surfSession;if(!s)return;
s.phase='results';s.score=Math.floor(s.score);state.surfBest=Math.max(state.surfBest||0,s.score);player.x=s.safe.x;player.y=s.safe.y;keys.clear();save();updateSurfUI();
}
function stopSurfing(returnBoard=false,persist=true){
if(surfSession){const safe=surfSession.safe;player.x=safe.x;player.y=safe.y;state.surfBest=Math.max(state.surfBest||0,Math.floor(surfSession.score));}
surfSession=null;keys.clear();if(returnBoard)state.surfRental=false;
updateSurfUI();if(persist){save();canvas.focus({preventScroll:true});}
}
function exitSurfing(){
if(surfSession?.phase!=='paddling'){stopSurfing();return;}
const position={x:player.x,y:player.y},heading=surfSession.paddleHeading;
floatingSurfboard={...position,session:surfSession};
stopSurfing(false,false);player.x=position.x;player.y=position.y;swimming=true;resetSwimMotion();
swimMotion.heading=swimMotion.targetHeading=heading;save();updateWaterControls();canvas.focus({preventScroll:true});
}
function nearFloatingSurfboard(){
return !!floatingSurfboard&&state.surfRental&&swimming&&!sharkRide&&!diveAnimation&&!shoreClimb&&!windsurfSession&&!wakeboardCrash&&Math.hypot(player.x-floatingSurfboard.x,player.y-floatingSurfboard.y)<=32;
}
function remountSurfboard(){
if(!nearFloatingSurfboard()||!requireActivityPower())return;
const board=floatingSurfboard;floatingSurfboard=null;surfSession=board.session;
player.x=board.x;player.y=board.y;swimming=false;resetSwimMotion();keys.clear();
Object.assign(surfSession,{vx:0,vy:0,paddleSpeed:0,paddleEffort:0,paddleHeading:-Math.PI/2});
updateWaterControls();updateSurfUI();save();canvas.focus({preventScroll:true});
}
function resetSurfing(){floatingSurfboard=null;stopSurfing(false,false);}
function returnSurfboard(){if(!nearSurfShack())return;floatingSurfboard=null;state.surfRental=false;updateSurfUI();save();toast('Surfboard returned. The surf settles back down.');}
// The rental surf clock drives the beach waves for every activity, so it ticks
// before advanceSwimming() hands control to the plane, yacht or rocket.
function advanceSurfClock(dt){
if(dt<=0||document.querySelector('dialog[open]')||surfSession?.paused)return;
if(state.surfRental)surfClock+=dt;
}
function advanceSurfing(dt,tickClock=true){
if(tickClock)advanceSurfClock(dt);
if(dt<=0||document.querySelector('dialog[open]')||surfSession?.paused)return;
const s=surfSession;if(!s){$('#mapSurfShack').hidden=!nearSurfShack();$('#returnSurfboard').hidden=!nearSurfShack()||!state.surfRental;return;}if(s.phase==='results')return;
let remaining=dt;
while(remaining>0&&surfSession&&s.phase!=='results'){
const ms=Math.min(16,remaining),seconds=ms/1000;remaining-=ms;
if(s.phase==='paddling'){
s.remaining=Math.max(0,s.remaining-ms);if(!s.remaining){finishSurfHeat();break;}
const dx=(keys.has('right')||keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('left')||keys.has('a')||keys.has('arrowleft')?1:0);
const dy=(keys.has('down')||keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('up')||keys.has('w')||keys.has('arrowup')?1:0);
const length=Math.hypot(dx,dy)||1,blend=1-Math.exp(-ms/130);
s.vx+=(dx/length*SURF_PADDLE_SPEED-s.vx)*blend;s.vy+=(dy/length*SURF_PADDLE_SPEED-s.vy)*blend;
const x=Math.max(SURF_SHACK.x-250,Math.min(SURF_SHACK.x+250,player.x+s.vx*ms));
const shore=beachShoreY(x),y=Math.max(shore-SURF_OUTER_BREAK-20,player.y+s.vy*ms);
if(y>shore-SURF_SHALLOWS&&sharkWater(x,y)){
player.x=x;player.y=shore-SURF_SHALLOWS;
const held=[...keys];exitSurfing();for(const key of held)keys.add(key);
floatingSurfboard.y-=8;
toast('Shallow water! Swim beside your board and press E to get back on.');
return;
}
const fromX=player.x,fromY=player.y;
if(sharkWater(x,y)){player.x=x;player.y=y;}
s.paddleSpeed=Math.hypot(player.x-fromX,player.y-fromY)/ms;
const effort=dx||dy?1:0;
s.paddleEffort+=(effort-s.paddleEffort)*(1-Math.exp(-ms/160));
s.paddlePhase+=seconds*Math.PI*2*(.18+.92*s.paddleEffort);
if(Math.hypot(s.vx,s.vy)>.005)s.paddleHeading=Math.atan2(s.vy,s.vx);
if(dx||dy)s.paddleTime+=ms;
continue;
}
if(s.phase==='takeoff'){
s.remaining=Math.max(0,s.remaining-ms);if(!s.remaining){finishSurfHeat();break;}
s.paddleTime+=ms;s.paddleAge+=ms;s.strokeAge+=ms;
s.paddlePower=Math.max(0,s.paddlePower-seconds*.29);
const demand=surfTakeoffDemand(s);
s.paddleProgress=Math.min(1,s.paddleProgress+seconds*Math.max(0,s.paddlePower-.22)*.66/demand.effort);
s.speed=.16+s.paddlePower*.34;s.scroll+=seconds*s.speed*45;
s.y=.018+Math.sin(s.paddleTime*.004)*.002;
s.x=.50+Math.min(1,s.paddleTime/9500)*.31;
advanceSurfTakeoffWake(s,ms);
if(s.paddleProgress>=1&&s.paddleStrokes>=demand.strokes){
s.phase='popup';s.popTime=0;s.popStartY=s.y;s.popStartX=s.x;s.message='Wave caught! Push up, bring your feet through, and drop in.';keys.clear();
}else if(s.paddleAge>(s.paddleStrokes?1550:3550)||s.paddleTime>9500){surfWipeout('The wave slipped away! Keep tapping Space to paddle with the next lip.');}
continue;
}
if(s.phase==='popup'){
s.remaining=Math.max(0,s.remaining-ms);if(!s.remaining){finishSurfHeat();break;}
s.popTime+=ms;const t=Math.min(1,s.popTime/1150),ease=t*t*(3-2*t);
s.y=s.popStartY+ease*.34;s.x=(s.popStartX??.50)-ease*.08;s.angle=Math.PI/2+ease*(Math.PI-.48-Math.PI/2);
s.speed=.5+ease*.14;s.scroll+=seconds*s.speed*100;
advanceSurfTakeoffWake(s,ms);
if(t===1){const bonus=surfWaveBonus(s);s.score+=bonus;s.phase='riding';s.landingSpray=280;s.message=`Wave caught! +${bonus} for wave size. Link carves for speed and land harder tricks for bigger points.`;}
continue;
}
advanceSurfWake(s,ms);
s.remaining=Math.max(0,s.remaining-ms);if(s.remaining===0){finishSurfHeat();break;}
if(s.phase==='wipeout'){
s.wipeoutTime+=ms;
if(s.wipeoutTime>=surfWipeoutDuration(s)){if(s.wipeouts>=3){finishSurfHeat();break;}prepareSurfPaddleOut(true);}
continue;
}
const previousAngle=s.angle;
if(s.phase==='riding'){s.spaceHold=keys.has(' ')?(s.spaceHold||0)+ms:0;s.snapCandidate=Math.max(0,(s.snapCandidate||0)-ms);if(!keys.has(' ')){s.snapUsed=false;s.snapCandidate=0;}}
const steer=(keys.has('right')||keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('left')||keys.has('a')||keys.has('arrowleft')?1:0);
const sharp=keys.has('carve');
const vertical=(keys.has('down')||keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('up')||keys.has('w')||keys.has('arrowup')?1:0);
const rotation=steer*6.5*seconds;
if(s.phase==='riding'){
if(s.snap){
s.snap.age+=ms;const t=Math.min(1,s.snap.age/620),ease=t*t*(3-2*t);s.angle=s.snap.startAngle+s.snap.delta*ease;
if(t===1){
const {quality,lipMultiplier}=s.snap,trick=surfSnapTrick(quality),bonus=Math.round(surfSnapBonus(quality)*(lipMultiplier??1));
const bigSnap=quality>=.8;
s.speed=bigSnap?Math.min(1.02,s.speed+.06+.16*quality):Math.min(.85,s.speed+.06);
s.snap=null;s.landingSpray=300;s.score+=bonus;recordSurfTrick(s,trick,bonus);
s.message=bigSnap?`${trick} · +${bonus} · SPEED BOOST DOWN THE FACE`:`${trick} · +${bonus} · NOSE ENGAGED`;
}
}else advanceSurfTurn(s,seconds,steer,vertical,sharp);
const rate=Math.atan2(Math.sin(s.angle-previousAngle),Math.cos(s.angle-previousAngle))/seconds;
if(keys.has(' ')&&surfTurningDown(s.angle,rate)&&surfNoseOverLip(s))s.snapCandidate=220;
if(!s.snap&&!s.snapUsed&&s.spaceHold>=160&&s.snapCandidate>0&&s.y<.12)startSurfSnap(s,rate||-Math.cos(s.angle));
}
// Cutbacks can reverse surface travel; aerial spins never reverse the ocean camera.
const travel=s.phase==='airborne'?Math.max(.08,-Math.cos(s.angle)*s.speed):-Math.cos(s.angle)*s.speed;
s.scroll=(s.scroll||0)+travel*seconds*170;
if(s.phase==='airborne'){
s.airGrab=(s.airGrab||0)+((keys.has(' ')?1:0)-(s.airGrab||0))*(1-Math.exp(-ms/90));
s.airSpin+=rotation*(1+s.airGrab*.6);
if(vertical&&!steer){
const target=Math.PI-vertical*.72,heading=Math.PI+s.airSpin;
const delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
s.airSpin+=delta*(1-Math.exp(-seconds*5.5));
}
if(Math.abs(s.airSpin)>(s.airTurns||0)){s.airTurns=Math.abs(s.airSpin);s.airSpinPeak=s.airSpin;}s.airHeight+=s.airV*seconds;s.airV-=2.6*seconds;
// The curl keeps peeling forward while the rider is detached from the wave.
s.x=Math.max(.12,s.x+Math.max(.06,SURF_CURL_SPEED-.07-s.speed*.2)*seconds);
if(surfBarrelState(s).overrun){surfWipeout('The lip overran your air! Pump for more speed before taking off.');continue;}
if(s.airHeight<=0&&s.airV<0){
if(keys.has(' ')){surfWipeout('Wipeout! Release Space to let go of the board before landing.');continue;}
// Judge the nose direction actually drawn on screen, not the hidden riding angle.
const landing=surfAirHeading(s);
if(Math.sin(landing)<=1e-7){surfWipeout('Wipeout! Land with the nose pointing down the face, toward either side.');continue;}
const spins=Math.floor(((s.airTurns||0)+.05)/(Math.PI*2)),bonus=Math.round((300+spins*600+spins*(spins-1)*150)*(s.airLipMultiplier??1));
s.score+=bonus;s.airGrab=0;s.phase='riding';s.landingSpray=400;s.y=.08;s.airHeight=0;s.angle=landing;s.speed=Math.min(.85,s.speed+.12+Math.sin(landing)*.04);s.pumpDirection=0;s.pumpDistance=0;s.turnInput=0;s.turnHold=0;
const trick=surfAerialTrick(spins,s.airSpinPeak||s.airSpin);recordSurfTrick(s,trick,bonus);s.message=`${trick} · +${bonus} · SPEED BOOST`;
}
s.wakePoint=surfWakePosition(s);
continue;
}
const oldY=s.y,heading=Math.sin(s.angle);
s.y+=heading*s.speed*1.25*seconds*(s.snap?.age<300?.3:1);
const moved=s.y-oldY,direction=Math.abs(moved)>.00001?Math.sign(moved):0;
// Rail engagement rewards actual travel across the face, not tapping alternating keys.
const pumping=vertical!==0&&direction===vertical&&Math.abs(moved)>0;
// Engaged rails carry momentum through the arc; only coasting takes full drag.
const carving=direction!==0&&Math.abs(s.angle-previousAngle)>.00001;
const lineDrive=(.5-Math.max(0,Math.min(1,s.y)))*.16;
const balance=-.045+lineDrive;
const drag=Math.min(0,balance)*(carving?.2:1);
const drive=Math.max(0,balance)+(pumping?.17:0);
// Carry excess snap speed down the face, shedding it faster when turning back uphill.
const speedLimit=Math.max(.85,s.speed-(heading>0?.14:.32)*seconds);
s.speed=Math.max(.12,Math.min(speedLimit,s.speed+(drag+drive)*seconds));
if(direction){
if(direction!==s.pumpDirection){
if(s.pumpDirection&&s.pumpDistance>=.12&&pumping){s.speed=Math.min(speedLimit,s.speed+.075);s.score+=50;recordSurfTrick(s,'Linked Carve',50);s.message='LINKED CARVE · SPEED BOOST +50';}
s.pumpDirection=direction;s.pumpDistance=0;
}
s.pumpDistance=(s.pumpDistance||0)+Math.abs(moved);
}
s.x=Math.max(.12,s.x+(SURF_CURL_SPEED+(s.y-.5)*.24+Math.cos(s.angle)*s.speed*.65)*seconds);
advanceSurfRidingArt(s,ms,previousAngle);
const turned=Math.atan2(Math.sin(s.angle-previousAngle),Math.cos(s.angle-previousAngle));
if(turned*s.turn<0)s.turn=0;
s.turn+=turned;s.turnCooldown=Math.max(0,s.turnCooldown-ms);
if(Math.abs(s.turn)>=Math.PI&&s.speed>.25&&s.turnCooldown===0){const bonus=Math.round(200+s.speed*300);s.score+=bonus;recordSurfTrick(s,'Cutback',bonus);s.turn=0;s.turnCooldown=800;s.message=`CUTBACK · +${bonus}`;}
const barrel=surfBarrelState(s),base=2+s.speed*4;
if(barrel.lipOutOfView){surfWipeout('Too deep in the tube! Keep the lip in sight.');continue;}
s.score+=seconds*base*barrel.lineMultiplier;
if(barrel.coverage>=.25&&!s.tubeTrickActive){recordSurfTrick(s,'Tube Ride!');s.tubeTrickActive=true;}
if(barrel.coverage<.1)s.tubeTrickActive=false;
if(barrel.lineMultiplier>1)s.message=`Tube Ride! · ${barrel.lineMultiplier}× LINE POINTS · ${barrel.hidden?'Stay between the tube roof and trough.':'Go deeper for bigger points!'}`;
if(barrel.lipContact){surfWipeout('The tube roof caught you! Stay below the top of the lip.');continue;}
if(barrel.lowContact){surfWipeout('Too low in the tube! Carve up before hitting the trough.');continue;}
if(s.y>1.03){surfWipeout('Too low on the wave! Carve back up before reaching the trough.');continue;}
if((s.airRequest||0)>0&&!s.snap){
const turningDown=surfTurningDown(s.angle,Math.atan2(Math.sin(s.angle-previousAngle),Math.cos(s.angle-previousAngle))/seconds);
if(s.y<=.075&&heading<-.2&&s.speed>=.48&&!(keys.has(' ')&&turningDown)){
emitSurfLipSpray(s,1+s.speed/.85,'air');
s.airLipMultiplier=surfTrickLipMultiplier(s);s.phase='airborne';s.turnInput=0;s.turnHold=0;s.y=.012;s.airHeight=.01;s.airGrab=0;s.airV=surfAirLaunchVelocity(s.speed);s.airSpin=0;s.airTurns=0;s.airSpinPeak=0;s.airRequest=0;
s.message='AIR! Left / right spin. Hold Space to grab and spin faster; release before landing nose-down.';
}else if(!(keys.has(' ')&&turningDown&&surfNoseOverLip(s)))s.airRequest=Math.max(0,s.airRequest-ms);
}
if(s.phase==='riding'&&!s.snap&&heading<=0&&surfTailClearOfLip(s)){surfWipeout('Over the back! Turn down the face or jump before the tail clears the lip.');continue;}
}
updateSurfUI();
}
function surfTurningDown(angle,rate){return Math.sin(angle)<.3&&Math.cos(angle)*rate>.12;}
function surfNoseOverLip(s=surfSession){
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX),noseX=riderX+Math.cos(s.angle)*21;
return crest+s.y*(279-crest)+Math.sin(s.angle)*21<surfRideCrest(noseX)+2;
}
function startSurfSnap(s,rate){
const heading=Math.atan2(Math.sin(s.angle),Math.cos(s.angle));
const target=Math.cos(s.angle)<0?Math.PI*.72:Math.PI*.28;
let delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
if(delta*rate<0)delta+=Math.sign(rate)*Math.PI*2;
const quality=Math.max(0,Math.min(1,(.08-Math.min(s.y,s.crestApproach??1))/.10))*Math.min(1,s.speed/.65);
s.snap={age:0,startAngle:s.angle,delta,quality,lipMultiplier:surfTrickLipMultiplier(s)};s.snapUsed=true;s.snapCandidate=0;s.airRequest=0;
emitSurfLipSpray(s,2+s.speed,'snap');
s.message='SNAP! Lean back, release the tail, and drive the nose down.';
}
function surfSnapPose(s=surfSession){
const t=s?.snap?Math.min(1,s.snap.age/620):0,weight=s?.snap&&t<1?Math.sin(Math.PI*t):0;
const release=Math.max(0,Math.min(1,((s?.snap?.quality||0)-.4)/.6));
return {t,weight,tailLift:weight*19,leanBack:weight*9,tailSlide:release*weight};
}
function surfBoardFrame(rotation,s=surfSession){
const snap=surfSnapPose(s),pitch=Math.asin(snap.tailLift/39),base=-rotation+pitch;
// A precise late snap releases the tail just left of the planted nose at its peak.
const target=Math.acos(-.18),delta=Math.atan2(Math.sin(target-base),Math.cos(target-base));
const angle=base+delta*snap.tailSlide;
const cos=Math.cos(angle),sin=Math.sin(angle);
// Rigidly pivot around the nose: no shear or stretch of the deck outline.
return {cos,sin,x:21*(Math.cos(rotation)-cos),y:21*(-Math.sin(rotation)-sin)};
}
function surfTailClearOfLip(s=surfSession){
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX);
// The visible board's squash tail is 18 pixels behind its nose direction.
const tailX=riderX-Math.cos(s.angle)*18;
const tailY=crest+s.y*(279-crest)-Math.sin(s.angle)*18;
return tailY<surfRideCrest(tailX)-1;
}
// A short vertical press sets a line; sustained rail pressure tightens into an arc.
function advanceSurfTurn(s,seconds,steer,vertical,sharp){
const input=steer?steer*2:-vertical;
if(input!==s.turnInput){s.turnInput=input;s.turnHold=0;}
s.turnHold=input?(s.turnHold||0)+seconds:0;
if(!input)return;
const pressure=Math.min(1,Math.max(0,(s.turnHold-.28)/.65));
const rate=(sharp?5.4:4.6)*(.65+Math.min(1,s.speed/.65)*.35);
const turnStep=seconds*(keys.has(' ')?1.65:1);
if(steer)s.angle+=steer*(1.7+(rate-1.7)*pressure)*turnStep;
else{
const target=Math.PI-vertical*.72;
const delta=Math.atan2(Math.sin(target-s.angle),Math.cos(target-s.angle));
s.angle+=delta*(1-Math.exp(-turnStep*5.5))*(1-pressure)-vertical*rate*pressure*turnStep;
}
}
function surfBoardRotation(s=surfSession){return s.phase==='airborne'?s.airSpin:s.angle-Math.PI;}
function surfAirHeading(s=surfSession){
const heading=Math.PI+s.airSpin;
return ((heading%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
}
function surfAirLaunchVelocity(speed){
const clamped=Math.max(0,Math.min(.85,speed)),topBand=Math.max(0,Math.min(1,(clamped/.85-.9)/.1));
return 1.4+clamped*.65+topBand*.85;
}
function surfAirCameraOffset(s=surfSession){
if(!s)return 0;
if(s.phase==='wipeout'&&s.wipeoutStart?.fromAir)return Math.max(0,42-surfWipeoutPose().y);
if(s.phase!=='airborne')return 0;
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX);
return Math.max(0,42-(crest+s.y*(279-crest)-s.airHeight*85*surfRideScale(s)));
}
function requestSurfAir(){
const s=surfSession;if(!s||s.paused||s.phase!=='riding')return;
s.airRequest=250;
s.message=s.speed<.48?'Pump linked turns for more speed before an air.':'Press Space at the crest while carving up to launch an air.';
}
// Bank the wave bonus once the pop-up succeeds; failed takeoffs earn nothing.
function surfWaveBonus(s=surfSession){return Math.round((300+900*Math.max(0,Math.min(1,(surfRideScale(s)-.32)/.68)))/50)*50;}
// Measure along the face toward the curling section, in wave-view units.
// Capture at trick initiation so drifting during the move cannot change its reward.
function surfTrickLipMultiplier(s=surfSession){
const wave=surfRideView(s),distance=Math.abs(surfLipCrown(wave)-wave.riderX);
return 1+Math.max(0,1-distance/180);
}
function surfSnapBonus(quality){return quality>=.8?500:quality>=.4?300:150;}
function surfSnapTrick(quality){return quality>=.8?'Layback Snap':quality>=.4?'Slash':'Hack';}
function surfAerialTrick(spins,direction){
if(!spins)return 'Air';
const count=['','Single','Double','Triple','Quad'][spins]||`${spins}×`;
// Nose-down rotation toward the rider's forward (left) direction is an alley-oop.
return `${count} ${direction<0?'Alleyoop':'Backflip'}`;
}
function recordSurfTrick(s,name,bonus=0){
s.tricks??=[];s.lastTrick={name,bonus};s.tricks.push(s.lastTrick);if(s.tricks.length>12)s.tricks.shift();
}
function handleSurfKey(k,e){
if(k==='x'){e.preventDefault();if(!e.repeat)exitSurfing();return;}
if(k==='p'||k==='escape'){e.preventDefault();if(surfSession.phase==='paddling')return;if(!e.repeat){surfSession.paused=!surfSession.paused;keys.clear();updateSurfUI();}return;}
if(surfSession.paused)return;
if(k==='enter'&&surfSession.phase==='results'){e.preventDefault();if(!e.repeat){stopSurfing();startSurfing();}return;}
if(k===' '||k==='enter'){e.preventDefault();if(surfSession.phase==='paddling'){if(!e.repeat)catchSurfWave();}else if(surfSession.phase==='takeoff'){if(!e.repeat)paddleSurfStroke();}else if(!e.repeat){if(k===' ')keys.add(' ');requestSurfAir();}return;}
if(['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s'].includes(k)){e.preventDefault();keys.add(k);}
}
function updateSurfUI(){
const s=surfSession,phase=s?.phase||'map';$('.map-stage').setAttribute('data-surf-view',s?(phase==='paddling'?'paddling':'riding'):'map');
$('#surfOverlay').hidden=!s;
$('#mapSurfShack').hidden=!nearSurfShack();$('#mapSurfShack .suggestion-label').textContent=surfCommandLabel();
$('#returnSurfboard').hidden=!nearSurfShack()||!state.surfRental;
if(!s)return;
const barrel=surfBarrelState(s);
$('#surfScore').textContent=Math.floor(s.score).toLocaleString('en-US');$('#surfSpeed').textContent=`${Math.round((phase==='paddling'?(s.paddleSpeed||0)/SURF_PADDLE_SPEED:s.speed/.85)*100)}%`;$('#surfLine').textContent=phase==='paddling'?`WAVE ${Math.round(surfWaveSize(beachShoreY(player.x)-player.y)*100)}% · PADDLE OUT FOR BIGGER`:phase==='takeoff'?`CATCH ${Math.round((s.paddleProgress||0)*100)}% · PADDLE ${Math.round((s.paddlePower||0)*100)}%`:barrel.lineMultiplier>1?`Tube Ride! · ${barrel.lineMultiplier}×${barrel.hidden?' · HOLD YOUR LINE':''}`:`WAVE ${Math.round(surfRideScale(s)*100)}% · LINK YOUR CARVES`;const heatSeconds=Math.ceil(s.remaining/1000);$('#surfTime').textContent=`${Math.floor(heatSeconds/60)}:${String(heatSeconds%60).padStart(2,'0')}`;$('#surfLives').textContent=`${Math.max(0,3-s.wipeouts)} wipeouts left`;
$('#surfTrick').textContent=s.lastTrick?.name||'Catch a wave';$('#surfTrickBonus').textContent=s.lastTrick?.bonus?`+${s.lastTrick.bonus} POINTS`:s.lastTrick?'KEEP YOUR LINE':'MAKE IT COUNT';$('#surfTrickHistory').textContent=(s.tricks||[]).slice(-4,-1).reverse().map(trick=>trick.name).join(' · ');
$('#surfMessage').textContent=s.paused?'Paused — press P to continue.':s.message;
$('#surfPhase').textContent=s.paused?'PAUSED':phase==='paddling'?'PADDLE OUT':phase==='takeoff'?'PADDLE TO CATCH':phase==='popup'?'POP UP':phase==='airborne'?'CATCHING AIR':phase==='results'?'HEAT COMPLETE':phase==='wipeout'?'WIPEOUT':'RIDE THE WAVE';
$('#surfAction').textContent=phase==='paddling'?'Catch wave · Space':phase==='takeoff'?'Paddle · tap Space':phase==='airborne'?'Grab - Hold Space, Release to Land':'Air - Tap Space, Snap - Hold Space';$('#surfAction').disabled=['results','wipeout','popup'].includes(phase)||s.paused;
$('#surfLeft').hidden=$('#surfRight').hidden=['takeoff','popup','wipeout','results'].includes(phase);
$('#surfQuit').textContent='Jump off · X';$('#surfQuit').hidden=true;$('#surfPause').hidden=true;
$('#surfRetry').hidden=phase!=='results';$('#surfPause').textContent=s.paused?'Resume · P':'Pause · P';$('#surfUp').hidden=['takeoff','popup','wipeout','results'].includes(phase);$('#surfDown').hidden=['takeoff','popup','wipeout','results'].includes(phase);$('#surfUp').setAttribute('aria-label',phase==='paddling'?'Paddle up':'Climb the wave · Up / W');$('#surfDown').setAttribute('aria-label',phase==='paddling'?'Paddle down':'Descend the wave · Down / S');
}
function initSurfing(){
window.addEventListener('keydown',e=>{if(!surfSession||document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;e.stopImmediatePropagation();handleSurfKey(e.key.toLowerCase(),e);},{capture:true});
$('#returnSurfboard').onclick=returnSurfboard;$('#mapSurfShack').onclick=openSurfShack;
$('#surfQuit').onclick=exitSurfing;$('#surfRetry').onclick=()=>{stopSurfing();startSurfing();};$('#surfPause').onclick=()=>{if(surfSession){surfSession.paused=!surfSession.paused;keys.clear();updateSurfUI();canvas.focus({preventScroll:true});}};
for(const [id,key] of [['surfLeft','left'],['surfRight','right'],['surfUp','up'],['surfDown','down'],['surfAction',' ']]){
const b=$('#'+id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);if(!surfSession||surfSession.paused)return;if(key===' '&&surfSession.phase==='paddling')catchSurfWave();else if(key===' '&&surfSession.phase==='takeoff')paddleSurfStroke();else{keys.add(key);if(key===' ')requestSurfAir();}};b.onpointerup=b.onpointercancel=()=>keys.delete(key);
}
updateSurfUI();
}
function drawSurfShack(){
if(!islandInView(mainlandBeach)||SURF_SHACK.x<camera.x-90||SURF_SHACK.x>camera.x+WORLD.viewWidth+90)return;
const {x,y}=SURF_SHACK;
ellipse(x+2,y+2,36,5,'#8e5b3550');
rect(x-31,y-28,62,31,'#905433');rect(x-28,y-26,56,26,'#e2b477');
for(let i=0;i<7;i++){
rect(x-27+i*8,y-25,1,24,'#b77c4c');rect(x-26+i*8,y-25,1,24,'#ffda92');
}
rect(x-17,y-22,34,16,'#264452');rect(x-16,y-18,32,12,'#346568');
drawHipRoof(x,y-29,37,'#38747d');
drawStripedAwning(x,y-28,7,'#e77552');
ellipse(x,y-15,3.5,3.5,'#dc905d');rect(x-4,y-18,8,2,'#733c2c');rect(x-3,y-20,6,2,'#f4bb48');
for(const dx of [-2,1])rect(x+dx,y-15,1,1,'#483236');
rect(x-4,y-11,8,4,'#e96f42');
rect(x-20,y-7,40,4,'#85482f');rect(x-20,y-7,40,1,'#ffda87');
rect(x-25,y-43,50,10,'#224958');
ctx.font='700 6px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0c5';ctx.fillText('SURF RENTALS',x,y-35);
ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.fillStyle='#48615a';ctx.fillText(state.surfRental?'YOUR BOARD IS READY':'20 ◆ · RENT A BOARD',x,y+10);
for(let i=0;i<3;i++){ctx.save();ctx.translate(x+39+i*7,y-11);ctx.rotate(.12+i*.05);ellipse(0,0,3,15,['#df9b78','#8cb3b9','#e9ce8c'][i]);rect(-.5,-11,1,22,'#f7ebc7');ctx.restore();}
}
// Quantized contours keep the water in the same pixel scale as the island art.
function surfContour(points,color){
ctx.fillStyle=color;ctx.beginPath();
points.forEach(([x,y],i)=>{
const previous=points[(i+points.length-1)%points.length];
if(!i)ctx.moveTo(Math.round(previous[0]/2)*2,Math.round(previous[1]/2)*2);
const steps=Math.max(1,Math.ceil(Math.hypot(x-previous[0],y-previous[1])/2));
for(let j=1;j<=steps;j++){const f=j/steps;ctx.lineTo(Math.round((previous[0]+(x-previous[0])*f)/2)*2,Math.round((previous[1]+(y-previous[1])*f)/2)*2);}
});
ctx.closePath();ctx.fill();
}
function surfFoamNoise(i){const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);}
function beachWaveProfile(x,index,time,rental=false){
const y=surfWaveY(x,index,time);
// The breaking section peels right to left along each coastal swell.
const front=820+((-time*.055+index*197)%600+600)%600;
// Measure from the nearest repeating mouth, including across a section seam.
const delta=x-front-600*Math.round((x-front)/600),breaking=Math.exp(-Math.pow(delta/43,2));
return {y,front,breaking,height:((rental?9:6)+breaking*(rental?18:12))*coastalWaveSize(index,surfWaveDistance(index,time),time),foam:Math.max(0,1-Math.abs(delta-48)/100)};
}
function beachWaveFaceHeight(peel,waveSize,collapse,recovery){
return recovery*(3+peel*15)*.8*waveSize*(1-collapse*.92);
}
// Water height in screen pixels at a world point, matching the faces drawn by
// drawBeachWaves(). Each swell rises from a long, gentle back to its crest line,
// then drops down a short shoreward face that is steepest beside the peeling lip.
// A larger frontScale rounds the face for objects that ride it.
function coastalWaveHeight(x,y,time=state.surfRental?surfClock:frame*16.667,frontScale=1){
const shore=beachShoreY(x);
if(y<shore-SURF_SWELL_START-60||y>shore-8)return 0;
const recovery=islandSwellStrength(x,y);if(!recovery)return 0;
const local=820+((x-820)%600+600)%600;let height=0;
for(let i=0;i<3;i++){
const distance=surfWaveDistance(i,time),fade=Math.min(1,(SURF_SWELL_START-distance)/30);
if(fade<=0)continue;
const peel=beachWaveProfile(local,i,time,state.surfRental).breaking,collapse=Math.max(0,1-distance/45);
const face=beachWaveFaceHeight(peel,coastalWaveSize(i,distance,time),collapse,recovery)*fade;
const offset=y-beachWaveSurfaceY(x,i,time),front=(5+9*(1-peel))*frontScale,back=38;
const t=offset>=0?1-offset/front:1+offset/back;
if(t>0)height=Math.max(height,face*t*t*(3-2*t));
}
return height;
}
function beachWaveSurfaceY(x,index,time){
const distance=surfWaveDistance(index,time),collapse=Math.max(0,1-distance/45);
const shoreDistance=distance<60?Math.max(0,(distance-11)*60/49):distance;
return beachShoreY(x)-shoreDistance+Math.sin(x*.018+time*.0014)*3*(1-collapse);
}
function beachWaveWhitewaterProfile(x,index,time){
const distance=surfWaveDistance(index,time),collapse=Math.max(0,1-distance/45);
const height=43.2*coastalWaveSize(index,distance,time)*(1-collapse*.92),scale=height/50;
if(height<5||collapse>.8||distance>SURF_SWELL_START-10)return null;
const front=beachWaveProfile(1100,index,time,state.surfRental).front;
const section=Math.floor((x-front)/600),lipX=front+section*600,offset=x-lipX;
// The unbroken face ahead of the mouth never covers a water occupant.
if(offset<8*scale)return null;
const progress=Math.max(0,(offset-25*scale)/(600-25*scale));
if(progress>.85)return null;
const taper=Math.pow(1-progress,.7),radius=1.3+Math.pow(1-progress,1.1)*12;
const y=beachWaveSurfaceY(lipX,index,time)+beachShoreY(x)-beachShoreY(lipX);
if(islandSwellStrength(x,y)<.35)return null;
return {lipX,section,height,y,top:-14*scale*taper,bottom:(16*(1-progress)+5*progress+radius*.85)*scale};
}
function beachWaveSubmersion(x,y,time=state.surfRental?surfClock:frame*16.667,resurfaceExtension=0){
if(y<beachShoreY(x)-SURF_SWELL_START-35||y>beachShoreY(x)-15)return null;
for(let i=0;i<3;i++){
const foam=beachWaveWhitewaterProfile(x,i,time);if(!foam)continue;
// Only the breaking crest and its dense foam hide a paddler. The long,
// thinning trail also crosses small unbroken swells and must not trigger a dive.
const crestFoam=Math.max(0,1-Math.abs(x-foam.lipX-48)/100);
if(resurfaceExtension>0&&crestFoam<=.1)continue;
const offset=y-foam.y;
if(offset<=foam.top-resurfaceExtension*(foam.bottom-foam.top)||offset>=foam.bottom)continue;
const progress=(foam.bottom-offset)/(foam.bottom-foam.top);
// Sweep from nose (+X) to tail (-X) on both entry and resurfacing.
if(progress<.35)return {stage:'entering',edge:24-48*progress/.35};
if(progress<=.65)return {stage:'under',edge:-24};
const resurfacing=(progress-.65)/(.35+resurfaceExtension);
return {stage:'emerging',edge:24-48*resurfacing};
}
return null;
}
function clipBeachWaveOccupant(x,y){
// Paddle-out resurfacing spans three times the usual reveal distance.
const dive=beachWaveSubmersion(x,y,state.surfRental?surfClock:frame*16.667,surfSession?.phase==='paddling'?.7:0);if(!dive)return;
ctx.beginPath();
if(dive.stage==='entering')ctx.rect(-48,-40,dive.edge+48,80);
else if(dive.stage==='emerging')ctx.rect(dive.edge,-40,48-dive.edge,80);
else ctx.rect(0,0,0,0);
ctx.clip();
}
function clipBeachWaveWater(){
// The even-odd holes exclude every island, including inaccessible islands and mainland.
ctx.beginPath();ctx.rect(WORLD.left,0,WORLD.width,WORLD.height);
for(const poly of islandPolys){
ctx.moveTo(poly[0][0],poly[0][1]);
for(let i=1;i<poly.length;i++)ctx.lineTo(poly[i][0],poly[i][1]);
ctx.closePath();
}
ctx.clip('evenodd');
}
// Cache island crossings along the southbound swell in two-pixel strips.
const islandSwellColumns=new Map();
function islandSwellCrossings(x){
const column=Math.floor(x/2)*2;
if(islandSwellColumns.has(column))return islandSwellColumns.get(column);
const sample=column+1,source=beachShoreY(sample)-SURF_SWELL_START;
const crossings=[];
for(let i=0;i<islandPolys.length;i++){
if(allIslands[i].mainland)continue;
const poly=islandPolys[i];
let north=Infinity,south=-Infinity;
for(let j=0;j<poly.length;j++){
const a=poly[j],b=poly[(j+1)%poly.length];
if((a[0]>sample)===(b[0]>sample))continue;
const y=a[1]+(sample-a[0])*(b[1]-a[1])/(b[0]-a[0]);
north=Math.min(north,y);south=Math.max(south,y);
}
if(south>=source)crossings.push({north,south});
}
islandSwellColumns.set(column,crossings);
return crossings;
}
function islandSwellStrength(x,y){
let strength=1;
for(const {north,south} of islandSwellCrossings(x)){
if(y<north)continue;
if(y<=south)return 0;
// Short crossings at the flanks refill first. Even in the deepest shelter,
// the crest has space to reform before the last few pixels of beach wash.
const reach=Math.max(1,Math.min((south-north)*.55,beachShoreY(x)-south-8));
const t=Math.min(1,(y-south)/reach);
strength=Math.min(strength,t*t*(3-2*t));
}
return strength;
}
function drawIslandShoreBreak(){
const time=state.surfRental?surfClock:frame*16.667;
const start=Math.floor(camera.x/2)*2,end=camera.x+WORLD.viewWidth;
ctx.save();
for(let x=start;x<end;x+=2){
for(const {north:shore} of islandSwellCrossings(x)){
if(shore<camera.y-16||shore>camera.y+WORLD.viewHeight+16)continue;
for(let i=0;i<3;i++){
const gap=shore-beachWaveSurfaceY(x,i,time);
if(gap>16||gap< -36)continue;
const impact=gap>0?1-gap/16:1+gap/36;
const grain=surfFoamNoise(x+i*313),edge=shore-Math.max(0,gap)+impact*4;
ctx.globalAlpha=impact*.65;
rect(x,edge-3-impact*5,2,3+impact*5,'#a4dcd3');
ctx.globalAlpha=impact*(.62+.38*grain);
rect(x,edge-grain*3,2,1+impact*2,'#f0fff0');
if(grain>.55)rect(x,edge-5-grain*5,2,1,'#d9f5e8');
}
}
}
ctx.restore();
}
function drawCoastalCrumble(time){
ctx.save();clipBeachWaveWater();
for(let island=0;island<islandPolys.length;island++){
const poly=islandPolys[island];
if(!islandInView(allIslands[island]))continue;
for(let edge=0;edge<poly.length;edge++){
const a=poly[edge],b=poly[(edge+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
if(!length)continue;
let nx=dy/length,ny=-dx/length;
const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
if(inside(mx+nx*2,my+ny*2,poly)){nx=-nx;ny=-ny;}
for(let along=0;along<length;along+=4){
const x=a[0]+dx*along/length,y=a[1]+dy*along/length;
if(x<camera.x-14||x>camera.x+WORLD.viewWidth+14||y<camera.y-14||y>camera.y+WORLD.viewHeight+14)continue;
const grain=surfFoamNoise(edge*71+along+island*397);
// Match the right-to-left travel of the approaching lip.
const pulse=(Math.sin(x*.035+y*.018+time*.0018)+1)/2;
const wash=pulse*pulse,spread=3+wash*6;
ctx.globalAlpha=.22+wash*.58;
rect(x+nx*spread-2,y+ny*spread-1,4,2,'#dff7e9');
if(grain<wash*.8){
ctx.globalAlpha=(1-wash*.5)*.55;
rect(x+nx*(spread+3+grain*4),y+ny*(spread+3+grain*4),2,1,'#bce7dc');
}
}
}
}
ctx.restore();
}
function drawBeachWaveLip(x,y,height,collapse,time,seed){
if(height<5||collapse>.8)return;
// The rotated profile spans about 50 pixels; scale both axes to the local peak.
const h=20,scale=height/50,points=coords=>{
const curve=[];
for(let i=0;i<coords.length;i++){
const a=coords[(i+coords.length-1)%coords.length],b=coords[i],c=coords[(i+1)%coords.length],d=coords[(i+2)%coords.length];
for(let step=0;step<5;step++){
const t=step/5,t2=t*t,t3=t2*t;
const value=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);
// Turn the original curl through 270 degrees, with its spray following the lip.
curve.push([x-value(1)*h*scale,y+value(0)*.62*scale]);
}
}
return curve;
};
// Keep the rounded hollow, trimming its bottom at 15 degrees near the wave's base.
const lipAlpha=ctx.globalAlpha;
ctx.globalAlpha*=islandSwellStrength(x,y);
const shadowSlope=Math.tan(Math.PI/12);
ctx.save();ctx.beginPath();
[[-30,-40],[35,-40],[35,5/scale+35*shadowSlope],[-30,5/scale-30*shadowSlope]].forEach(([dx,dy],i)=>{
if(i)ctx.lineTo(x+dx*scale,y+dy*scale);else ctx.moveTo(x+dx*scale,y+dy*scale);
});
ctx.closePath();ctx.clip();
surfContour(points([[-31,-.48],[-20,-.84],[0,-.93],[23,-.66],[31,-.19],[18,.08],[-8,.13],[-24,-.09]]),'#2c8293');
surfContour(points([[-23,-.46],[-12,-.65],[3,-.66],[17,-.43],[19,-.12],[6,.04],[-13,-.03]]),'#4da8ad');
ctx.restore();
surfContour(points([[42,-.59],[23,-.9],[3,-1.05],[-16,-.98],[-30,-.73],[-37,-.36],[-33,.02],[-21,.24],[-8,.21],[-17,.04],[-23,-.15],[-23,-.41],[-15,-.64],[0,-.77],[19,-.69],[40,-.44]]),'#b5e8dc');
surfContour(points([[32,-.84],[13,-1.02],[-7,-1.04],[-23,-.9],[-33,-.62],[-37,-.29],[-31,.04],[-22,.15],[-23,-.09],[-28,-.34],[-23,-.63],[-10,-.83],[9,-.88],[29,-.73]]),'#ecfcf0');
ctx.globalAlpha=lipAlpha;
drawBeachWaveWhitewater(x,y,height,time,seed);
}
function drawBeachWaveWhitewater(x,y,height,time,seed){
const scale=height/50;
const trailStart=x+25*scale,trailEnd=Math.min(x+600,WORLD.right),trailLength=Math.max(1,trailEnd-trailStart);
// Foam ribbons span the trailing wave, narrowing and fading toward its far end.
ctx.save();
const streakAlpha=ctx.globalAlpha;
for(let i=0;i<Math.ceil(trailLength/8);i++){
const grain=surfFoamNoise(seed*97+i+2100),age=(time*.0004+grain)%1;
const anchor=trailStart+i*8,shoreOffset=beachShoreY(anchor)-beachShoreY(x);
if(anchor<camera.x-16||anchor>camera.x+WORLD.viewWidth+16)continue;
const taper=Math.pow(1-i*8/trailLength,.7);
const from=age*.7,to=Math.min(1,from+.22+grain*.12),left=[],right=[];
for(let j=0;j<=12;j++){
const progress=from+(to-from)*j/12;
const px=anchor-Math.sin(progress*Math.PI)*4*scale;
const py=y+shoreOffset+(-13+progress*19)*scale*taper;
const width=(.35+Math.sin(j/12*Math.PI)*.55)*scale*taper;
left.push([px-width,py]);right.unshift([px+width,py]);
}
ctx.globalAlpha=islandSwellStrength(anchor,y+shoreOffset)*streakAlpha*Math.sin(age*Math.PI)*.65*taper;
surfContour([...left,...right],i%3?'#effff3':'#cdeee4');
}
ctx.restore();
// A rounded impact burst leaves progressively smaller, fainter foam behind the break.
ctx.save();
const impactX=x+25*scale,impactY=y+16*scale,foamAlpha=ctx.globalAlpha;
// Foam starts at the mouth's 12 o'clock edge and thickens toward the impact burst.
const mouth=[[8,-14],[13,-9],[16,0],[15,12],[18,16],[25,16]];
for(let i=0;i<=40;i++){
const progress=i/40,segment=Math.min(mouth.length-2,Math.floor(progress*(mouth.length-1)));
const blend=progress*(mouth.length-1)-segment,a=mouth[segment],b=mouth[segment+1];
const grain=surfFoamNoise(seed*137+i+1700),pulse=Math.sin(time*.006+i*1.7+seed);
const px=x+(a[0]+(b[0]-a[0])*blend)*scale,py=y+(a[1]+(b[1]-a[1])*blend)*scale;
const radius=(1.8+grain*1.8+progress*1.6+pulse*.35)*scale,puff=[];
for(let j=0;j<10;j++){
const angle=j*Math.PI/5,r=radius*(.85+surfFoamNoise(i*11+j+seed*29)*.3);
puff.push([px+Math.cos(angle)*r,py+Math.sin(angle)*r]);
}
ctx.globalAlpha=islandSwellStrength(px,py)*foamAlpha*(.65+grain*.3);
surfContour(puff,i%3?'#e8fff0':'#bfe9de');
const age=(time*.001+grain)%1;
ctx.globalAlpha=islandSwellStrength(px,py)*foamAlpha*(1-age)*.6;
rect(px+(2+age*6)*scale,py-Math.sin(age*Math.PI)*4*scale,Math.max(1,scale),Math.max(1,scale),'#f4fff3');
}
const puffCount=Math.ceil(trailLength/4);
for(let i=puffCount;i>=0;i--){
const progress=i/puffCount,strength=Math.pow(1-progress,1.1);
const radius=(1.3+strength*12)*scale,puffX=impactX+progress*trailLength;
if(puffX+radius<camera.x||puffX-radius>camera.x+WORLD.viewWidth)continue;
const shoreOffset=beachShoreY(puffX)-beachShoreY(impactX);
const recovery=islandSwellStrength(puffX,y+shoreOffset);
const puffY=y+shoreOffset+(16*(1-progress)+progress*5)*scale+Math.sin(time*.005+i*2+seed)*strength*scale;
ctx.globalAlpha=recovery*foamAlpha*(1-progress)*.8;
const puff=[];
for(let j=0;j<16;j++){
const angle=j*Math.PI/8,r=radius*(.88+surfFoamNoise(i*17+j+seed*101)*.24);
puff.push([puffX+Math.cos(angle)*r,puffY+Math.sin(angle)*r*.85]);
}
surfContour(puff,i%3?'#d8f3e7':'#effff3');
ctx.globalAlpha=recovery*foamAlpha*(1-progress)*.65;
rect(puffX-radius*.4,puffY-radius*.5,Math.max(1,radius*.7),Math.max(1,scale),'#f5fff4');
}
for(let i=0;i<Math.max(36,Math.ceil(trailLength/6));i++){
const grain=surfFoamNoise(seed*53+i+800),age=(time*.0008+grain)%1;
const spread=surfFoamNoise(i+seed*37+900)-.5;
const px=impactX+age*trailLength;
if(px<camera.x-4||px>camera.x+WORLD.viewWidth+4)continue;
const shoreOffset=beachShoreY(px)-beachShoreY(impactX);
const py=y+shoreOffset+(16*(1-age)+age*5)*scale+spread*(1-age)*26*scale-Math.sin(age*Math.PI)*8*scale;
ctx.globalAlpha=islandSwellStrength(px,y+shoreOffset)*foamAlpha*Math.pow(1-age,1.5)*.8;
const size=Math.max(1,(1-age)*3.4*scale);
rect(px,py,size,size,'#effff3');
}
ctx.restore();
// Launch three drifting spray lines from the lip/curl junction, fanning left.
for(let i=0;i<36;i++){
const grain=surfFoamNoise(i+seed*53),age=(time*.00065+grain)%1;
const leftOffset=Math.floor(i/12)*3;
const dx=-14-age*(10+grain*18),dy=-Math.sin(age*Math.PI)*(4+grain*7)+age*age*9;
ctx.globalAlpha=islandSwellStrength(x,y)*(1-age)*.65;
rect(x-(dy+leftOffset)*scale,y+dx*scale,1,grain>.7?2:1,'#eafff1');
}
}
function drawBeachWaves(){
const rental=state.surfRental,time=rental?surfClock:frame*16.667;
ctx.save();clipBeachWaveWater();
if(camera.y+WORLD.viewHeight>=1615-SURF_SWELL_START){
const start=Math.max(WORLD.left,Math.floor(camera.x/3)*3),end=Math.min(WORLD.right,camera.x+WORLD.viewWidth+3);
for(let i=0;i<3;i++){
const distance=surfWaveDistance(i,time),fade=Math.min(1,(SURF_SWELL_START-distance)/30);
if(fade<=0)continue;
const waveSize=coastalWaveSize(i,distance,time);
const shallows=Math.max(0,1-distance/110),collapse=Math.max(0,1-distance/45);
const waveY=x=>beachWaveSurfaceY(x,i,time);
for(let x=start;x<=end;x+=3){
const local=820+((x-820)%600+600)%600,w=beachWaveProfile(local,i,time,rental);
const y=waveY(x),grain=surfFoamNoise(x+i*313),peel=w.breaking;
const recovery=islandSwellStrength(x,y);
if(!recovery)continue;
const h=beachWaveFaceHeight(peel,waveSize,collapse,recovery);
// The face has a soft water-colored back and a narrow, irregular crest.
ctx.globalAlpha=recovery*fade*(.22+peel*.24+shallows*.12)*(1-collapse*.4);
rect(x,y-h,3,h+5,'#4caaaf');
rect(x,y-h+2,3,Math.max(1,h*.3),'#75c9c5');
ctx.globalAlpha=recovery*fade*(.3+peel*.4)*(1-collapse*.4);
rect(x,y-h,3,1+peel,'#c3ece0');
// Broken water widens behind (right of) the lip and spreads across the shallows.
const whitewater=w.foam*(.25+shallows*.4);
if(whitewater>.1){
const drift=(time*.00035+grain)%1;
ctx.globalAlpha=recovery*fade*whitewater*(1-drift*.6);
rect(x-drift*11,y+3+grain*9,2+grain*4,1+grain*2,'#d8f3e7');
if(grain>.6)rect(x-drift*9,y+7+grain*13,3,1,'#b2e0d5');
}
const crumble=shallows*(.35+peel*.65);
if(crumble>.12){
ctx.globalAlpha=recovery*fade*crumble*(1-collapse*.4);
if(grain>.2)rect(x,y-h+grain*3,3,1,'#e9faed');
if(grain>.45)rect(x-2,y+grain*(3+collapse*10),3,2,'#d5f2e6');
}
}
// Repeat a small rounded curl along the coast; each stays inside the water mask.
const front=beachWaveProfile(1100,i,time,rental).front;
for(let section=Math.floor((start-front)/600);section<=Math.ceil((end-front)/600);section++){
const x=front+section*600;if(x+600<start||x>end+65)continue;
ctx.globalAlpha=fade*(.7+shallows*.2)*(1-collapse*.65);
const peakHeight=18*.8*waveSize*(1-collapse*.92);
const height=peakHeight*3;
drawBeachWaveLip(x,waveY(x),height,collapse,time,i+section*3);
}
}
}
ctx.restore();
}
function beachWaveWashProfile(distance){
// Continue the spent crest through its offshore wrap so the wash can recede.
const progress=distance<=60?(60-distance)/49:distance>=SURF_SWELL_START-35?1+(SURF_SWELL_START-distance)/35:null;
if(progress===null)return null;
const retreat=Math.max(0,progress-1);
const edge=progress<=1?-60+78*Math.sin(progress*Math.PI/2):18-24*(1-Math.cos(retreat*Math.PI/2));
return {edge,alpha:Math.min(1,progress*5)*(1-retreat),wet:progress<=1?Math.max(0,edge)+5:23};
}
function drawBeachShoreWash(){
const time=state.surfRental?surfClock:frame*16.667;
const start=Math.max(WORLD.left,Math.floor(camera.x/4)*4),end=Math.min(WORLD.right,camera.x+WORLD.viewWidth+4);
ctx.save();
for(let i=0;i<3;i++){
const wash=beachWaveWashProfile(surfWaveDistance(i,time));if(!wash||wash.alpha<=0)continue;
for(let x=start;x<end;x+=4){
const shore=beachShoreY(x),grain=surfFoamNoise(Math.floor(x/4)+i*313);
const ripple=Math.sin(x*.025+time*.0014)*2+grain*1.5;
const edge=shore+wash.edge+ripple;
// Damp sand remains visible through the thin sheet of water.
ctx.globalAlpha=wash.alpha*.25;
rect(x,shore,4,wash.wet,'#a59e76');
const depth=Math.max(0,edge-(shore-61));
for(let band=0;band<8;band++){
ctx.globalAlpha=wash.alpha*.45*(band+1)/8;
rect(x,shore-61+depth*band/8,4,depth/8,'#91c9bd');
}
// A broken foam fringe advances onto the sand, then thins on the backwash.
ctx.globalAlpha=wash.alpha*(.55+grain*.35);
rect(x,edge,4,1+grain*2,'#effff0');
if(grain>.45){
ctx.globalAlpha=wash.alpha*.4;
rect(x-1,edge-3-grain*5,2+grain*2,1,'#d8f3e7');
}
}
}
ctx.restore();
}
function drawSurfOcean(){
if(!state.surfRental||camera.y+WORLD.viewHeight<1330||camera.x>1420||camera.x+WORLD.viewWidth<820)return;
for(const x of [850,1390]){const y=beachShoreY(x)-200;ellipse(x,y+2,5,2,'#dff4e688');rect(x-2,y-5,4,7,'#dc9b69');rect(x-1,y-8,2,4,'#f5e3b4');}
}
function surfBaseCrest(x){return 94+Math.sin((x-(surfSession?.scroll||0)*.35)*.019)*3;}
function surfFaceCrest(x,wave){
const base=surfBaseCrest(x);if(!wave)return base;
// The unbroken shoulder loses height smoothly ahead (left) of the curl.
const crown=surfLipCrown(wave),distance=Math.max(0,crown-x);
const shoulder=base+55*(1-Math.exp(-distance/190));
const t=Math.max(0,Math.min(1,(x-(crown-30))/30));
const lift=t*t*(3-2*t);
return shoulder+(76-shoulder)*lift;
}
function surfRideCrest(x){return 279-(279-surfFaceCrest(x,surfSession?surfRideView():null))*surfRideScale();}
function surfRideView(s=surfSession){
const takeoff=s.phase==='takeoff'?1:s.phase==='popup'?1-Math.min(1,s.popTime/1150):0;
const riderX=224+takeoff*84+Math.max(-10,Math.min(10,(.43-s.x)*28));
return {riderX,breakX:riderX+(.86-s.x)*440,scroll:s.scroll||0};
}
function surfLipCrown(wave){return wave.breakX-22+Math.sin(94*.13+surfClock*.005)*3;}
function surfBreakEdge(y,wave){
// The round roof meets a forward-falling wall; it never doubles back into an S-shaped fold.
const u=Math.max(0,Math.min(1,(y-94)/72));
const shoulder=y>=94&&y<166?18*Math.pow(1-u,1.3):0;
return wave.breakX-22+(y-94)*.36+shoulder+Math.sin(y*.13+surfClock*.005)*3;
}
function surfLipContour(wave){
const crown=surfLipCrown(wave),points=[];
// Clockwise upper arc: off the back, forward over an open hollow, then downward.
for(let i=0;i<=32;i++){const angle=Math.PI+i/32*Math.PI;points.push([crown+18*Math.cos(angle),94+18*Math.sin(angle)]);}
for(let y=96;y<=281;y+=2)points.push([surfBreakEdge(y,wave),y]);
return points;
}
function surfLipShape(wave){
const time=surfClock*.001;
const contour=surfLipContour(wave),lit=[],back=[],underside=[];
for(let i=0;i<contour.length;i++){
const [x,y]=contour[i],before=contour[Math.max(0,i-1)],after=contour[Math.min(contour.length-1,i+1)];
const dx=after[0]-before[0],dy=after[1]-before[1],length=Math.hypot(dx,dy)||1;
const nx=-dy/length,ny=dx/length,fall=Math.max(0,Math.min(1,(y-94)/187));
const rough=Math.max(0,Math.min(1,(y-106)/35))*(Math.sin(y*.25-time*6)*1.4+Math.sin(y*.47-time*4)*.6);
lit.push([x+nx*3+rough,y+ny*3]);
back.unshift([x-nx*(9+fall*10)+rough*.5,y-ny*(9+fall*10)]);
underside.push([x+nx*17,y+ny*17]);
}
return {contour,lit,back,underside};
}
function surfBarrelState(s=surfSession){
const wave=surfRideView(s),crest=surfFaceCrest(wave.riderX,wave),y=crest+Math.max(0,Math.min(1,s.y))*(279-crest);
const edge=surfBreakEdge(y,wave),mouth=edge-32;
const coverage=s.y>.12&&s.y<.85?Math.max(0,Math.min(1,(wave.riderX+15-mouth)/30)):0;
const distance=wave.riderX-edge,limit=55;
const hidden=s.y>.12&&s.y<.9&&distance>=15,overrun=distance>limit;
// Curtain contact begins 47 units ahead of the edge; rewards cap at 50x.
const depth=Math.max(0,Math.min(1,(distance+47)/(limit-10+47)));
const lipContact=distance>=15&&s.y<=.12,lowContact=distance>=15&&s.y>=.9;
// Once the break passes the left edge, the sloping curtain can still be visible.
const lipOutOfView=hidden&&wave.breakX<0&&surfLipShape(wave).back.every(([x])=>x<=0);
const lineMultiplier=(coverage>0||hidden)?Math.round(10+40*depth):1;
return {coverage,half:coverage>=.25&&coverage<=.75,hidden,overrun,lipOutOfView,lipContact,lowContact,distance,limit,edge,mouth,depth,lineMultiplier};
}
function surfTubeOpening(screenY,wave){
const y=279-(279-screenY)/surfRideScale();
return surfBreakEdge(y,wave)-9;
}
function drawSurfTubeOccupant(draw,curtain=false,faint=false){
const s=surfSession;
if(!curtain&&(s.phase!=='riding'||s.y<=.12||s.y>=.9)){draw();return;}
const wave=surfRideView();
// Keep only a very faint rider silhouette behind the opaque falling water.
if(faint&&surfBarrelState(s).coverage>0){ctx.save();ctx.globalAlpha*=.08;draw();ctx.restore();}
ctx.save();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(surfTubeOpening(0,wave),0);
for(let y=4;y<=280;y+=4)ctx.lineTo(surfTubeOpening(y,wave),y);
ctx.lineTo(0,280);ctx.closePath();ctx.clip();draw();ctx.restore();
}
function advanceSurfWake(s,ms){
s.wake=(s.wake||[]).filter(mark=>(mark.age+=ms)<1300);
s.landingSpray=Math.max(0,(s.landingSpray||0)-ms);
s.lipSpray=(s.lipSpray||[]).filter(mark=>(mark.age+=ms)<900);
s.lipSprayClock=Math.max(0,(s.lipSprayClock||0)-ms);
if(s.hullWake)ageBoatWake(s.hullWake,ms);
}
function surfWakePosition(s){
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX);
return {x:riderX-(s.scroll||0),y:crest+s.y*(279-crest)};
}
function recordSurfHullWake(s,ms){
const to=surfWakePosition(s),from=s.wakePoint||to;
s.hullWake??={wake:[],bowWake:[]};
s.hullWake.velocity=s.speed*170;s.hullWake.steering=0;
const takeoff=s.phase==='takeoff'||s.phase==='popup';
const heading=takeoff?Math.PI/2+surfTakeoffPose(s).plant*(s.angle-Math.PI/2):s.angle;
// Use the same hull contact, distance sampling, foam arms, and spray as a wakeboarder.
// These coordinates belong to the wave camera; its water surface is clipped when drawn.
recordHullWake(s.hullWake,from,to,heading,'board',0,0,.55*surfRideScale(s),()=>true);
s.wakePoint=to;
}
function advanceSurfTakeoffWake(s,ms){
advanceSurfWake(s,ms);recordSurfHullWake(s,ms);
}
function drawSurfHullWake(){
const s=surfSession;if(!s?.hullWake)return;
ctx.save();ctx.beginPath();
ctx.moveTo(0,surfRideCrest(0));
for(let x=4;x<=480;x+=4)ctx.lineTo(x,surfRideCrest(x));
ctx.lineTo(480,280);ctx.lineTo(0,280);ctx.closePath();ctx.clip();
ctx.translate(s.scroll||0,0);drawBoatWake(s.hullWake);ctx.restore();
}
function advanceSurfRidingArt(s,ms,previousAngle){
recordSurfHullWake(s,ms);
const rate=Math.atan2(Math.sin(s.angle-previousAngle),Math.cos(s.angle-previousAngle))/(ms/1000);
s.crestApproach=s.y>.25?1:Math.min(s.crestApproach??1,s.y);
if(s.y<.17&&Math.abs(rate)>.45&&!s.lipSprayClock){
const late=Math.max(0,Math.min(1.3,(.17-s.crestApproach)/.19));
emitSurfLipSpray(s,(.25+late*1.25)*Math.min(1,s.speed/.65)*Math.min(1.2,Math.abs(rate)/3),'carve');s.lipSprayClock=80;
}
const blend=1-Math.exp(-ms/150),target=Math.max(-1,Math.min(1,rate/3));
s.carveLean=(s.carveLean||0)+(target-(s.carveLean||0))*blend;
// Shoulders initiate the turn before the slower weight shift reaches the rails.
s.armTurn=(s.armTurn||0)+(target-(s.armTurn||0))*(1-Math.exp(-ms/65));
const strength=Math.min(1,Math.max(Math.abs(rate)/3,Math.abs(Math.sin(s.angle))*.3));
s.carveStrength=(s.carveStrength||0)+(strength-(s.carveStrength||0))*blend;
s.wakeClock=(s.wakeClock||0)+ms;
while(s.wakeClock>=32){
s.wakeClock-=32;
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX),y=crest+s.y*(279-crest);
s.wake.push({x:riderX-(s.scroll||0),y,speed:s.speed,turnRate:rate,deck:surfBoardPerspective(s).deck,angle:s.angle,age:s.wakeClock,seed:Math.floor((s.scroll||0)*7),landing:(s.landingSpray||0)/400});
}
}
function emitSurfLipSpray(s,power,kind){
if(power<.08)return;
const {riderX}=surfRideView(s),contactX=riderX-Math.cos(s.angle)*12;
s.lipSpray??=[];
s.lipSpray.push({x:contactX-(s.scroll||0),y:surfRideCrest(contactX)+1,power,side:-Math.sign(Math.cos(s.angle)||-1),age:0,seed:Math.floor(s.scroll||0)+s.lipSpray.length*71,kind});
if(s.lipSpray.length>16)s.lipSpray.shift();
}
function surfBoardLipDisplacement(x,wave){
let offset=0;
for(const mark of surfSession?.lipSpray||[]){
if(mark.age>=650)continue;
const width=8+mark.power*7,delta=x-(mark.x+wave.scroll);
if(Math.abs(delta)>width*3)continue;
const decay=Math.pow(1-mark.age/650,2),u=delta/width;
// The rail scoops a notch while water piles up on either side and rebounds.
offset+=mark.power*decay*(7*Math.exp(-u*u*2)-3*Math.exp(-Math.pow(u-1.2,2)*3)-3*Math.exp(-Math.pow(u+1.2,2)*3));
}
return 10*Math.tanh(offset/10);
}
function surfRenderedCrest(x,wave){return surfFaceCrest(x,wave)+surfBoardLipDisplacement(x,wave);}
function drawSurfLipSpray(){
const s=surfSession;if(!s)return;
ctx.save();
for(const mark of s.lipSpray||[]){
const t=mark.age/900,power=mark.power,scale=surfRideScale(s),count=Math.ceil(16+power*35);
// Brief translucent sheets connect the displaced lip to the denser spray fan.
if(t<.6){
const origin=mark.x+(s.scroll||0),lift=Math.sin(t/.6*Math.PI)*(9+power*36)*scale;
for(let sheet=0;sheet<3;sheet++){
const reach=mark.side*(8+t*(24+power*45)+sheet*5)*scale;
ctx.globalAlpha=(1-t/.6)*(.12+power*.04);ctx.fillStyle=sheet%2?'#c4f5eb':'#effff5';ctx.beginPath();
ctx.moveTo(origin-3,mark.y);ctx.quadraticCurveTo(origin+reach*.45,mark.y-lift,origin+reach,mark.y-lift*(.45+sheet*.15));
ctx.quadraticCurveTo(origin+reach*.4,mark.y-lift*.45,origin+4,mark.y+2);ctx.closePath();ctx.fill();
}
}
for(let i=0;i<count;i++){
const grain=surfFoamNoise(mark.seed+i*17),fan=surfFoamNoise(mark.seed+i*31+91);
const x=mark.x+(s.scroll||0)+mark.side*t*(10+power*(32+fan*70))*scale;
const y=mark.y-t*(14+power*(34+grain*82))*scale+t*t*83*scale;
ctx.globalAlpha=(1-t)*(.35+grain*.5);
// Short teardrops and a fine mist form a fan above the rail's crest contact.
surfWaterDrop(x,y,.4+grain*1.1,.65+grain*(.7+power*.7),i%3?'#effff5':'#b8e9e0');
if(i%4===0){ctx.globalAlpha=(1-t)*.12;surfWaterDrop(x+1,y+1,1.5+power,1+grain,'#dcfff2');}
}
}
ctx.restore();
}
function drawSurfBoardWake(){
const s=surfSession;if(!s)return;
drawSurfHullWake();
const marks=s.wake||[];
ctx.save();
for(const mark of marks){
if(mark.age>=700)continue;
const t=mark.age/700,impact=mark.landing||0;
// Lean saturates on ordinary turns. The actual heading change distinguishes a hard carve
// from a snap, and gives new water the correct side immediately on a reversal.
const speed=mark.speed/.85,load=Math.min(1,Math.abs(mark.turnRate)/9);
const carvePower=Math.sqrt(load)*(.35+.65*speed);
const carveCount=Math.ceil(carvePower*(10+load*30)),impactCount=Math.ceil(impact*12);
const dx=Math.cos(mark.angle),dy=Math.sin(mark.angle);
for(let i=0;i<carveCount+impactCount;i++){
const grain=surfFoamNoise(mark.seed+i*17),fan=surfFoamNoise(mark.seed+i*31+91);
const landing=i>=carveCount,power=landing?impact*.65:carvePower;
const side=landing?(i%2?1:-1):Math.sign(mark.turnRate);
const nx=dy*side,ny=-dx*side,tail=8+grain*9;
const railWidth=(6.4-tail*.12)*mark.deck;
const x=mark.x+(s.scroll||0)-dx*tail+nx*railWidth;
const y=mark.y-dy*tail+ny*railWidth;
const spread=(10+power*94)*(.4+fan*.85),trail=(9+speed*30)*(1.2-fan*.6);
const lift=(8+power*46)*(.45+grain*.75);
const vx=nx*spread-dx*trail,vy=ny*spread*.85-dy*trail-lift;
const px=x+vx*t,py=y+vy*t+35*t*t;
if(i%9===0&&t<.48&&power>.25){
const width=(2+power*4)*(1-t/.48);
ctx.globalAlpha=(1-t/.48)*power*.42;
ctx.fillStyle='#dafaf3';ctx.beginPath();ctx.moveTo(x+dx*width,y+dy*width);
ctx.quadraticCurveTo(x+vx*t*.45+dx*width,y+vy*t*.45+dy*width,px,py);
ctx.quadraticCurveTo(x+vx*t*.5-dx*width,y+vy*t*.5-dy*width,x-dx*width,y-dy*width);
ctx.closePath();ctx.fill();
}
ctx.globalAlpha=(1-t)*(1-t)*(.35+power*.6);
ctx.beginPath();ctx.strokeStyle=grain>.4?'#f0fff1':'#b5e7db';ctx.lineWidth=.55+grain*.65;ctx.lineCap='round';
ctx.moveTo(px-vx*.036,py-(vy+70*t)*.036);ctx.lineTo(px,py);ctx.stroke();
}
}
ctx.restore();
}
function surfBoardPerspective(s=surfSession){
// Show the deck along the steep face; rolling onto the rail closes that view.
const heading=s?.angle??Math.PI,alongFace=Math.abs(Math.sin(heading));
const lowerFace=Math.max(0,Math.min(1,((s?.y??.5)-.2)/.65));
const lean=Math.max(-1,Math.min(1,s?.carveLean||0));
// Positive bank presses the rider’s right rail. A left carve rolls through level
// before engaging the opposite edge, and a committed turn takes the full load.
const trim=s?.phase==='riding'?.62*(1-Math.abs(lean)):0;
const bank=trim+lean*(.78+lowerFace*.62);
const baseDeck=s?.phase==='airborne' ? .65 : (.68+alongFace*.3)*Math.cos(bank);
const snap=surfSnapPose(s).weight,deck=baseDeck+(1-baseDeck)*snap;
// Near the trough, a faceward bank rolls the rockered nose into view first.
const faceward=-Math.cos(heading)*(lean+trim*.35);
const noseReveal=s?.phase==='riding'?Math.max(0,faceward)*lowerFace*lowerFace*(1-snap):0;
return {deck:Math.max(.16,deck),bank,trim,noseReveal};
}
function surfRiderPose(s=surfSession){
const strength=Math.max(s?.carveStrength||0,surfSnapPose(s).weight),lean=s?.carveLean||0,speed=(s?.speed||0)/.85;
const air=s?.phase==='airborne',fall=s?.phase==='wipeout',impact=(s?.landingSpray||0)/400;
const grab=air?Math.max(0,Math.min(1,s?.airGrab||0)):0;
const armLead=air||fall?0:(s?.armTurn||0)*.8;
const heading=s?.angle??Math.PI,armHeading=air||fall?0:Math.PI-heading-armLead;
// Lean along the inside normal of the board's actual turn, projected into the camera.
const perspective=surfBoardPerspective(s);
// The ankles carry most of the steady rail pressure. The torso follows a carve.
const ridingWeight=s?.phase==='riding'?1-surfSnapPose(s).weight:0;
const bank=(lean+perspective.trim*.24)*ridingWeight;
const intoFace=Math.max(0,-Math.cos(heading)*bank),sideLean=Math.sin(heading)*bank*7;
const faceLeanOffset=intoFace*6;
const torsoHeight=8*(1-intoFace*.65)*(1-grab*.35),armDepth=.55*(1-intoFace*.35);
// Settle over the tail under rail pressure, then drive forward as the shoulders unwind.
const railLoad=Math.abs(bank)*(.45+.55*speed);
const release=Math.max(0,Math.abs(lean)*ridingWeight-Math.abs(armLead/.8));
const tailWeight=railLoad*3.4-release*5;
return {railLoad,tailWeight,grab,grabRail:perspective.deck*6.4,intoFace,faceLeanOffset,torsoHeight,armDepth,armLead,armHeading,lean:sideLean,crouch:fall?6:air?5+grab*7:1+strength*5+speed*1.3+impact*4,reach:fall?13:air?8:4+strength*6,speed,strength};
}
function surfRiderArms(pose,shoulderX,shoulderY){
// Project the shoulder turn and bank together; the arms remain attached as the chest foreshortens.
const dx=Math.cos(pose.armHeading),dy=Math.sin(pose.armHeading)*(pose.armDepth??.55);
return [-1,1].map(side=>{
const reach=side>0?15+pose.reach*.25:13+pose.reach*.2;
const shoulder=[shoulderX+side*dx*3.8,shoulderY+side*dy*3.8+1];
const elbow=[shoulderX+side*dx*9,shoulderY+side*dy*9+3-pose.strength];
const hand=[shoulderX+side*dx*reach,shoulderY+side*dy*reach+1-pose.strength*2];
// The leading hand guides the rail low while the trailing elbow opens for balance.
elbow[1]+=side*pose.railLoad*2;
hand[1]+=side*pose.railLoad*5;
const grab=pose.grab||0;
elbow[0]+=(side*6-elbow[0])*grab;
// Both hands close onto opposite rails in the board's shared aerial frame.
const targetElbowY=side<0?-3:0;
elbow[1]+=(targetElbowY-elbow[1])*grab;
hand[0]+=(side*1.5-hand[0])*grab;hand[1]+=(side*pose.grabRail-hand[1])*grab;
return {shoulder,elbow,hand,far:grab>.5?side<0:side*dy<0};
});
}
function surfBarrelDepth(y){const u=Math.max(0,Math.min(1,(y-94)/188));return 14+66*Math.pow(Math.sin(u*Math.PI),.65)+24*Math.exp(-Math.pow((y-150)/45,2));}
// The surfing water uses subpixel paths; island sprites retain their pixel contours.
function surfWaterShape(points,color){
ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
}
function surfWaterDrop(x,y,rx,ry,color){
ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}
function surfWaterGradient(top,bottom,stops,fallback){
const gradient=ctx.createLinearGradient(0,top,0,bottom);
if(!gradient?.addColorStop)return fallback;
for(const [position,color] of stops)gradient.addColorStop(position,color);
return gradient;
}
function surfFaceFlowPoint(anchor,rise,wave,top=surfFaceCrest(anchor,wave)+2){
const distance=Math.max(0,surfLipCrown(wave)-anchor),shoulder=distance/(distance+140);
const tilt=65+180*shoulder,bowl=45+80*shoulder,angle=rise*Math.PI/2;
// A left-leaning oval stands up toward the break. Its lower arc is shallow,
// but the upper face keeps its camera-space slant instead of aiming vertically.
return {x:anchor+tilt*(1-rise)+bowl*(1-Math.sin(angle)),y:279-(279-top)*(1-Math.cos(angle))};
}
function surfFrothFlowPoint(anchor,progress,wave){
return surfFaceFlowPoint(anchor,Math.max(0,Math.min(1,progress)),wave);
}
function surfBarrelFrothFlowPoint(anchor,progress,wave){
const crown=surfLipCrown(wave),radius=Math.max(10,Math.min(14,crown-anchor));
const p=Math.max(0,Math.min(1,progress)),rise=p/.76;
if(rise<=1)return surfFaceFlowPoint(crown-radius,rise,wave,94);
// Shear the roof oval to match the slanted rising wall, retaining its bend
// through the highest point and into the forward-folding water.
const shoulder=radius/(radius+140),shear=(65+180*shoulder)*2/Math.PI/185;
const angle=Math.PI+(p-.76)/.24*Math.PI,y=94+radius*Math.sin(angle);
return {x:crown+radius*Math.cos(angle)+shear*(y-94),y};
}
// Keep the pattern attached to the water parcel while its head or tail crosses the crest.
function drawSurfFoamPatch(anchor,head,length,wave,grain,index){
const width=1.6+grain*4.8,phase=index*2.4;
const top=surfFaceCrest(anchor,wave)+2;
const left=[],right=[],fork=[],glint=[],flecks=[];
const tail=head-length,start=Math.max(0,-tail/length),end=Math.min(1,(1-tail)/length);
if(end<=start)return;
for(let j=Math.floor(start*16);j<=Math.ceil(end*16);j++){
const u=Math.max(start,Math.min(end,j/16)),t=tail+u*length,point=surfFaceFlowPoint(anchor,t,wave,top);
const next=surfFaceFlowPoint(anchor,t+.001,wave,top);
const dx=next.x-point.x,dy=next.y-point.y,distance=Math.hypot(dx,dy);
const nx=-dy/distance,ny=dx/distance;
const taper=Math.sin(Math.PI*u),lobe=Math.sin(phase+u*11);
const drift=taper*width*(.32*lobe+.18*Math.sin(phase+u*19));
const breadth=width*taper*(.66+.26*Math.sin(u*9-phase)+.1*Math.sin(u*24+phase));
const offset=n=>[point.x+nx*(drift+n),point.y+ny*(drift+n)];
left.push(offset(-breadth));right.push(offset(breadth));
// Detached flecks cluster along the fraying edge and travel with the main film.
if(j%3===index%3&&u>.24&&u<.85){
const fleck=surfFoamNoise(index*29+j);
const [x,y]=offset(breadth+1.3+fleck*2.8);
flecks.push([x,y,.55+fleck*1.35,.3+fleck*.5,Math.atan2(dy,dx)]);
}
if(u>=3/16&&u<=12/16){
const split=Math.sin(Math.PI*(u*16-3)/9);
fork.push([offset(-breadth*.22),offset(breadth*(-.22+split*.97))]);
}
if(u>=.5&&u<=15/16)glint.push([offset(-breadth),offset(-breadth*(1-.5*Math.sin(Math.PI*(u*16-8)/7)))]);
}
if(left.length<2)return;
ctx.globalAlpha=.22+grain*.17;
ctx.fillStyle=index%3?'#91e3d9':'#54c9c8';
const contour=points=>{
ctx.moveTo(...points[0]);for(let k=1;k<points.length;k++)ctx.lineTo(...points[k]);ctx.closePath();
};
ctx.beginPath();contour(left.concat(right.reverse()));
if(index%3&&fork.length>1)contour(fork.map(pair=>pair[0]).concat(fork.reverse().map(pair=>pair[1])));
ctx.fill('evenodd');
ctx.beginPath();
for(const [x,y,rx,ry,angle] of flecks){
ctx.moveTo(x+rx*Math.cos(angle),y+rx*Math.sin(angle));ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
}
ctx.fill();
if(glint.length>1){
ctx.globalAlpha=.26+grain*.18;
surfWaterShape(glint.map(pair=>pair[0]).concat(glint.reverse().map(pair=>pair[1])),'#c5f6e8');
}
}
function drawSurfRoofRibbon(anchor,from,to,wave,alpha,width){
ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.beginPath();let open=false;
for(let step=0;step<=24;step++){
const progress=from+(to-from)*step/24,point=surfBarrelFrothFlowPoint(anchor,progress,wave);
const edge=point.y<94?surfLipCrown(wave)+Math.sqrt(Math.max(0,18*18-Math.pow(point.y-94,2))):surfBreakEdge(point.y,wave);
if(point.x>edge+3){open=false;continue;}
if(!open){ctx.moveTo(point.x,point.y);open=true;}else ctx.lineTo(point.x,point.y);
}
ctx.stroke();
}
function surfFrothRibbonSpan(phase,length,start=0,end=1){
// A whole ribbon must pass the crest before its cycle restarts at the trough.
// Once its head rolls out of sight, its tail keeps travelling up to the lip.
const head=start+phase*(end-start+length);
return {from:Math.max(start,head-length),to:Math.min(end,head)};
}
function drawSurfFaceFroth(wave){
const time=surfClock*.001,scroll=wave.scroll,crown=surfLipCrown(wave);
ctx.save();ctx.lineCap='round';ctx.setLineDash([]);ctx.strokeStyle='#effff5';
// Start far enough left for foam at the shallow end of the arc to enter from offscreen.
ctx.save();ctx.beginPath();ctx.moveTo(-4,65);ctx.lineTo(crown,65);
for(let y=94;y<=286;y+=3)ctx.lineTo(surfBreakEdge(y,wave)+2,y);
ctx.lineTo(-4,286);ctx.closePath();ctx.clip();
for(let i=0;i<64;i++){
const grain=surfFoamNoise(i+4100),phase=(time*(.26+grain*.09)+surfFoamNoise(i+4200))%1;
const length=.12+grain*.21,anchor=((i*47.71+scroll*.86)%920+920)%920-370;
drawSurfFoamPatch(anchor,phase*(1+length),length,wave,grain,i);
}
ctx.restore();
// Only curved roof fragments use this pass. Fixed rising lanes beside the
// lip look like vertical jets and duplicate the moving face ribbons.
ctx.strokeStyle='#e7fff1';
for(let i=0;i<3;i++){
const grain=surfFoamNoise(i+4400),phase=(time*.38+grain)%1;
const anchor=crown-10-i*2;
const span=surfFrothRibbonSpan(phase,.055+grain*.025,.76,1);
drawSurfRoofRibbon(anchor,span.from,span.to,wave,.18+grain*.16,.45+grain*.35);
}
ctx.restore();
}
function surfBrokenCrestY(x,sprayPeak){
const distance=Math.max(0,x-sprayPeak.x);
return sprayPeak.y+40*(1-Math.exp(-distance/170))+Math.sin(distance*.035)*Math.min(1,distance/24)*.8;
}
function drawSurfPostLipFroth(wave,sprayPeak){
const time=surfClock*.001;ctx.save();ctx.lineCap='round';ctx.strokeStyle='#f0fff4';
for(let i=0;i<50;i++){
const grain=surfFoamNoise(i+8100),phase=(time*(.4+grain*.16)+surfFoamNoise(i+8200))%1;
const x=((i*29.71+wave.scroll*1.04)%550+550)%550-20;
const crest=surfBrokenCrestY(x,sprayPeak),y=crest+5+phase*(276-crest);
if(x<surfBreakEdge(y,wave)+18||x<sprayPeak.x)continue;
const endY=Math.min(282,y+11+grain*14),sweep=2+grain*4;
ctx.globalAlpha=.18+grain*.26;ctx.lineWidth=.4+grain*.4;
ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+1,y+4,x+sweep*.5,endY-4,x+sweep,endY);ctx.stroke();
surfWaterDrop(x+sweep*.6,endY-2,.35+grain*.3,.3,'#edfff2');
}
ctx.restore();
}
function drawSurfWaveFace(){
const s=surfSession,wave=surfRideView(s),scroll=wave.scroll,size=surfRideScale(s);
ctx.save();ctx.translate(0,279*(1-size));ctx.scale(1,size);
// Continuous depth and transmitted light make the face read as a curved sheet of water.
const crest=[];for(let x=0;x<=480;x+=1.5)crest.push([x,surfRenderedCrest(x,wave)]);
const faceLight=surfWaterGradient(92,285,[[0,'#47acb9'],[.13,'#297e9e'],[.48,'#1f648c'],[.78,'#297c9e'],[1,'#58bfc1']],'#287f9c');
surfWaterShape([...crest,[480,285],[0,285]],faceLight);
// Keep face texture and barrel shading on the tapered water silhouette.
ctx.save();ctx.beginPath();crest.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
ctx.lineTo(480,285);ctx.lineTo(0,285);ctx.closePath();ctx.clip();
// Fine specular glints slide right with the surface current.
for(let i=0;i<165;i++){
const grain=surfFoamNoise(i+17),x=((i*67+scroll)%540+540)%540-30,y=104+grain*168;
if(x>surfBreakEdge(y,wave)-35)continue;
ctx.globalAlpha=.07+Math.abs(grain-.5)*.25;
rect(x,y,1+grain*2,.5,i%4?'#77cbc5':'#a6e1d3');
}
ctx.globalAlpha=1;
const front=[],wetBack=[];
for(let y=94;y<=286;y+=3){const edge=surfBreakEdge(y,wave);front.push([edge,y]);wetBack.push([edge+27+Math.sin(y*.12+surfClock*.002)*4,y]);}
// A soft shadow extends into the face beneath the overhang instead of outlining a tube.
for(let layer=15;layer>=0;layer--){
const shade=front.map(([x,y])=>[x-12-surfBarrelDepth(y)*(layer+1)/15,y]);
ctx.globalAlpha=.035+(15-layer)*.0045;
surfWaterShape([...shade,...front.slice().reverse()],'#082139');
}
// A wider, dark inner wall gives the falling sheet a visibly hollow barrel behind it.
const hollow=front.map(([x,y])=>[x-surfBarrelDepth(y)*.73,y]);
ctx.globalAlpha=.84;
const barrelShade=surfWaterGradient(78,284,[[0,'#030f20'],[.45,'#071a2b'],[.8,'#0c2d40'],[1,'#1d5e6b']],'#071a2b');
surfWaterShape([...hollow,...front.slice().reverse()],barrelShade);
// Carry the same dark interior beneath the rounded roof, up to the underside of the lip.
const crown=surfLipCrown(wave),roofShadow=[];
for(let i=0;i<=24;i++){const angle=Math.PI+i/24*Math.PI;roofShadow.push([crown+15*Math.cos(angle),94+15*Math.sin(angle)]);}
const upperWall=surfBreakEdge(112,wave);
surfWaterShape([...roofShadow,[upperWall,112],[upperWall-surfBarrelDepth(112)*.73,112]],barrelShade);
// Refracted light returns along the curved lower wall, separating it from the dark roof.
ctx.strokeStyle='#3b8997';ctx.lineWidth=.6;
for(let band=0;band<3;band++){
ctx.globalAlpha=.055-band*.012;ctx.beginPath();
for(let y=181;y<=274;y+=3){const x=surfBreakEdge(y,wave)-surfBarrelDepth(y)*(.85-band*.09);if(y===181)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
}
ctx.globalAlpha=1;
drawSurfFaceFroth(wave);
ctx.restore();
// The spent wave starts at the spray peak, then settles lower the farther it trails behind.
const sprayPeak=surfLipSprayPeak(wave),brokenCrest=[];
for(let x=sprayPeak.x;x<=514;x+=3){
const y=surfBrokenCrestY(x,sprayPeak);
brokenCrest.push([x,y]);
}
const topBack=brokenCrest.slice().reverse();
surfWaterShape([[sprayPeak.x,sprayPeak.y],...front,[514,286],...topBack],surfWaterGradient(sprayPeak.y,286,[[0,'#31afc0'],[.45,'#49c4cb'],[1,'#a7e9db']],'#49bfc7'));
surfWaterShape([[sprayPeak.x+17,surfBrokenCrestY(sprayPeak.x+17,sprayPeak)],...wetBack,[514,286],...topBack.filter(([x])=>x>=sprayPeak.x+17)],surfWaterGradient(sprayPeak.y,286,[[0,'#53c6cf'],[.48,'#71d6d3'],[1,'#d1f5e9']],'#71d6d3'));
// Foam follows the same descending crest across the older broken water.
for(const [x,y] of brokenCrest){
const grain=surfFoamNoise(Math.floor((x-scroll)/3)+7400),strength=.22+.5*Math.exp(-(x-sprayPeak.x)/110);
ctx.globalAlpha=strength;surfWaterDrop(x,y,.65+grain*.7,.3+grain*.45,'#eafff1');
if(grain>.5)surfWaterDrop(x+1,y+2+grain*3,.45+grain*.5,.3,'#cff5e7');
}
ctx.globalAlpha=1;
// Low-contrast currents remain visible beneath the aerated surface.
for(let i=0;i<44;i++){
const grain=surfFoamNoise(i+3300),x=((i*47.3+scroll*1.12)%550+550)%550-20,y=112+grain*168;
if(x<surfBreakEdge(y,wave)+24)continue;
ctx.globalAlpha=.045+grain*.065;ctx.strokeStyle=i%3?'#e8fff0':'#258ba5';ctx.lineWidth=.8+grain*2;
ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+7,y-4,x+15,y+5,x+20+grain*13,y+1);ctx.stroke();
}
// Fine connected flecks collect in irregular eddies rather than a field of large bubbles.
for(let i=0;i<720;i++){
const grain=surfFoamNoise(i+200),y=sprayPeak.y+4+surfFoamNoise(i+400)*(281-sprayPeak.y);
const x=((i*61.73+scroll*1.18)%550+550)%550-20,edge=surfBreakEdge(y,wave);
if(x<edge+12||y<surfBrokenCrestY(x,sprayPeak)+3)continue;
const u=(y-sprayPeak.y)/(285-sprayPeak.y),count=3+Math.floor(grain*6+u*3);
ctx.globalAlpha=.25+grain*.3+u*.22;
for(let fleck=0;fleck<count;fleck++){
const f=surfFoamNoise(i*19+fleck+2300),a=f*Math.PI*2;
const px=x+Math.cos(a)*(1+grain*3),py=y+Math.sin(a)*(1+grain*2);
surfWaterDrop(px,py,.28+f*.65,.22+grain*.4,grain>.2?'#f1fff3':'#2f9fb6');
}
if(grain>.65){ctx.strokeStyle='#e5fff0';ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(x-2,y);ctx.quadraticCurveTo(x,y-2,x+3+grain*3,y+1);ctx.stroke();}
}
ctx.globalAlpha=1;
drawSurfPostLipFroth(wave,sprayPeak);
ctx.restore();return wave;
}
function surfFoamTrailProfile(x,impact){
const strength=.16+.84*Math.exp(-Math.max(0,x-impact)/135);
return {strength,height:4+strength*23,alpha:.28+strength*.4};
}
function drawSurfFoamTrail(impact,wave,time){
const top=[],bottom=[];
for(let x=impact-4;x<=514;x+=4){
const profile=surfFoamTrailProfile(x,impact),grain=surfFoamNoise(Math.floor((x-wave.scroll*1.12)/7)+6200);
const rise=profile.height*(.48+grain*.35)+Math.sin(x*.17+time*4)*profile.strength*1.4;
top.push([x,280-rise]);bottom.unshift([x,290]);
}
ctx.globalAlpha=.64;
surfWaterShape([...top,...bottom],surfWaterGradient(262,290,[[0,'#e9fff0'],[.6,'#d6f5e6'],[1,'#a8e0d3']],'#dcf8e9'));
// Older foam rides right with the current: lower and thinner, but continuous to the screen edge.
for(let x=impact-4;x<513;x+=5){
const profile=surfFoamTrailProfile(x,impact),grain=surfFoamNoise(Math.floor((x-wave.scroll*1.12)/5)+6400);
const phase=(time*.85+grain)%1,y=279-profile.height*(.25+Math.sin(phase*Math.PI)*.35);
ctx.globalAlpha=profile.alpha;
surfWaterDrop(x,y,3+grain*4,1.5+profile.strength*(2+grain*2),'#effff3');
ctx.globalAlpha=profile.alpha*.55;
for(let i=0;i<3;i++){
const f=surfFoamNoise(Math.floor(x*7)+i+6600);
surfWaterDrop(x+f*5,279-profile.height*f,.3+f*.6,.25+grain*.4,i%2?'#76c9bf':'#f3fff4');
}
}
}
function surfLipSprayPoint(grain,age,crown){
// Positive screen X carries spray forward; positive screen Y acceleration makes the arc clockwise.
return {x:crown-36+grain*32+age*(28+grain*24),y:94-(70+grain*50)*age+(110+grain*45)*age*age};
}
function surfLipSprayPeak(wave){
// The strongest droplets have the highest apex; reuse their actual ballistic path.
return surfLipSprayPoint(1,120/(2*155),surfLipCrown(wave));
}
function surfCrestFrothProfile(x,wave){
const build=Math.pow(Math.exp(-Math.max(0,surfLipCrown(wave)-x)/150),1.2);
return {build,width:1+18*build,density:1+12*build,alpha:.28+.55*build};
}
function drawSurfWaveLip(wave){
const size=surfRideScale(),time=surfClock*.001;
ctx.save();ctx.translate(0,279*(1-size));ctx.scale(1,size);
// A fine shoulder crest gradually becomes a broad, broken foam edge at the curl.
const crown=surfLipCrown(wave);
ctx.strokeStyle='#d5f8ed';ctx.lineWidth=.65;ctx.globalAlpha=.5;ctx.beginPath();
for(let x=0;x<crown;x+=1.5){const y=surfRenderedCrest(x,wave);if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
// A translucent fringe and a denser uneven core blend into the curling sheet.
for(let layer=0;layer<2;layer++){
const crestTop=[],crestBottom=[],spread=layer? .55:1;
for(let x=0;x<=crown;x+=1.5){
const {width}=surfCrestFrothProfile(x,wave),grain=surfFoamNoise(Math.floor((x-wave.scroll)/3)+6800),y=surfRenderedCrest(x,wave);
crestTop.push([x,y-spread*(.3+width*(.25+grain*.2))]);
crestBottom.unshift([x,y+spread*(.4+width*(.4+grain*.35))]);
}
if(crestTop.length){ctx.globalAlpha=layer?.48:.17;surfWaterShape([...crestTop,...crestBottom],layer?'#eafff1':'#c6f7e7');}
}
for(let x=0;x<crown;x+=2){
const {build,width,density,alpha}=surfCrestFrothProfile(x,wave),grain=surfFoamNoise(Math.floor((x-wave.scroll)/2)+6900);
ctx.globalAlpha=alpha;
for(let i=0;i<Math.ceil(density);i++){
const f=surfFoamNoise(Math.floor(x-wave.scroll)+i*37+7000),phase=(time*.7+f)%1;
const px=x+f*2,y=surfRenderedCrest(px,wave)+(f-.4)*width+Math.sin(phase*Math.PI*2)*(.2+build*.8);
surfWaterDrop(px,y,.3+f*(.35+build*1.6),.2+build*(.35+f*1.1),'#f0fff3');
// Fine spray starts along the thickening crest, before the main curl plume.
if(i===0&&grain>.5){
const drift=(phase-.5)*build*5;
ctx.globalAlpha=alpha*.5;
surfWaterDrop(px+drift,surfRenderedCrest(px+drift,wave)-1-build*(2+grain*9),.25+build*grain*.5,.3+build*.5,'#eafff0');
ctx.globalAlpha=alpha;
}
}
}
ctx.globalAlpha=1;
// One rounded contour connects the roof directly to the falling sheet, without a folded hook.
const {contour,lit,back,underside}=surfLipShape(wave);
ctx.save();ctx.globalAlpha=.2;
surfWaterShape([...underside,...lit.slice().reverse()],'#76d8d4');ctx.restore();
ctx.save();ctx.globalAlpha=.73;surfWaterShape([...lit,...back],surfWaterGradient(72,281,[[0,'#8ee5df'],[.4,'#76dcd9'],[1,'#c6f8e7']],'#76dcd9'));ctx.restore();
// A soft highlight follows the same clockwise arc and the forward-falling wall.
ctx.save();ctx.lineCap='round';ctx.lineWidth=.75;ctx.strokeStyle='#d6fff0';ctx.globalAlpha=.27;ctx.beginPath();
contour.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.restore();
// Fine strands stretch under gravity, then separate into droplets.
for(let i=0;i<420;i++){
const grain=surfFoamNoise(i+500),phase=(time*(.65+grain*.5)+surfFoamNoise(i+700))%1;
const y=94+surfFoamNoise(i+900)*181+phase*17;if(y>280)continue;
const edge=surfBreakEdge(y,wave),x=edge-4+surfFoamNoise(i+1100)*24+phase*5;
ctx.globalAlpha=.32+(1-phase)*.4;ctx.strokeStyle=grain>.22?'#f1fff3':'#b9f3e3';ctx.lineWidth=.35+grain*.65;
ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+1.5,y+3,x+2+grain*2,y+2+grain*3);ctx.stroke();
surfWaterDrop(x,y,.25+grain*.4,.3+grain*.5,'#eafff0');
if(grain>.6){ctx.globalAlpha=.75;for(let f=0;f<3;f++)surfWaterDrop(x-2+f*1.4,y+f*1.8,.4,.55,'#f5fff5');}
}
// Wind tears a high plume from the crest where the wave first pitches forward.
for(let i=0;i<250;i++){
const grain=surfFoamNoise(i+1400),age=(time*(.5+grain*.5)+surfFoamNoise(i+1500))%1;
const {x,y}=surfLipSprayPoint(grain,age,crown);
ctx.globalAlpha=(1-age)*(.65+grain*.35);
surfWaterDrop(x,y,.35+grain*1.05,.45+grain*1.35,grain>.3?'#f4fff4':'#a5eee3');
if(grain>.7&&age>.06){
const prior=surfLipSprayPoint(grain,age-.045,crown);
ctx.strokeStyle='#eafff4';ctx.lineWidth=.3+grain*.3;ctx.globalAlpha=(1-age)*.4;
ctx.beginPath();ctx.moveTo(prior.x,prior.y);ctx.lineTo(x,y);ctx.stroke();
}
if(grain>.5){ctx.globalAlpha=(1-age)*.11;surfWaterDrop(x+1,y+2,3+grain*2,2+grain,'#d7fff1');}
}
// The plunge at the trough boils into a wider, dense, low cloud of whitewater.
const impact=surfBreakEdge(274,wave);
drawSurfFoamTrail(impact,wave,time);
// A broad, tall boiling core carries the force of the impact beneath the flying spray.
for(let i=0;i<46;i++){
const grain=surfFoamNoise(i+4700),phase=(time*(.65+grain*.4)+surfFoamNoise(i+4800))%1;
const x=impact-20+grain*76+Math.sin(phase*Math.PI*2)*6;
const y=275-Math.abs(Math.sin(phase*Math.PI*2))*(8+grain*18);
ctx.globalAlpha=.4+grain*.35;
surfWaterDrop(x,y,7+grain*11,4+grain*7,i%4?'#effff3':'#b7eddf');
}
// Tiny blue-green pores keep the dense foam core textured rather than a solid white oval.
for(let i=0;i<88;i++){
const grain=surfFoamNoise(i+4900),phase=(time*.7+grain)%1;
const x=impact-19+surfFoamNoise(i+5000)*77,y=247+surfFoamNoise(i+5100)*35;
if(Math.pow((x-impact-19)/46,2)+Math.pow((y-272)/23,2)>1)continue;
ctx.globalAlpha=.13+grain*.1;
surfWaterDrop(x+Math.sin(phase*Math.PI*2)*2,y,.35+grain*.6,.25+grain*.4,'#65bfb9');
}
for(let i=0;i<320;i++){
const grain=surfFoamNoise(i+800),age=(time*(.65+grain*.35)+surfFoamNoise(i+1700))%1;
const side=i%4===0?-1:1,x=impact+grain*19+side*age*(30+grain*82);
const y=278-Math.sin(age*Math.PI)*(10+grain*40)+age*age*8;
ctx.globalAlpha=(1-age)*(.6+grain*.35);
surfWaterDrop(x,y,.5+grain*1.5,.35+grain*.9,i%3?'#effcf0':'#bce8d9');
if(grain>.6){ctx.globalAlpha=(1-age)*.18;surfWaterDrop(x+2,y+1,3+grain*3,1.5+grain,'#e3fff0');}
}
for(let i=0;i<34;i++){
const grain=surfFoamNoise(i+1300),age=(time*.45+grain)%1;
ctx.globalAlpha=(1-age)*.7;
surfWaterDrop(impact-12+age*(31+grain*53),280+grain*8,1.5+grain*4.5,.4+grain*.6,i%3?'#d6f1e2':'#96d4c9');
}
ctx.restore();
}
function drawSurfShortboard(paddling,deck=.48,shadow=true,noseReveal=0,board=null){
const width=paddling?1:deck;
// Screen-down in the board's local frame keeps the rail below the deck through cutbacks.
const downX=board?.sin??0,downY=board?.cos??1;
const lift=4.8*noseReveal,tipX=21-downX*lift,tipY=-downY*lift;
// The lifted forebody presents more of its curved bottom than the immersed tail.
const belly=4.5*noseReveal*downY;
function outline(){
ctx.beginPath();ctx.moveTo(tipX,tipY);
ctx.bezierCurveTo(12-downX*lift*.2,-7*width-downY*lift*.2+Math.min(0,belly),-3,-8*width,-17,-4*width);
ctx.lineTo(-18,-2.5*width);ctx.lineTo(-18,2.5*width);ctx.lineTo(-17,4*width);
ctx.bezierCurveTo(-3,8*width,12-downX*lift*.2,7*width-downY*lift*.2+Math.max(0,belly),tipX,tipY);ctx.closePath();
}
ctx.save();
if(shadow)ellipse(-1,4*width,19,6*width,'#3c7e8055');
const thickness=.55+1.5*(1-width);
ctx.save();ctx.translate(downX*thickness,downY*thickness);outline();
ctx.fillStyle='#75a7a8';ctx.fill();ctx.strokeStyle='#285e6b';ctx.lineWidth=.8;ctx.stroke();ctx.restore();
outline();ctx.fillStyle='#f5f8df';ctx.fill();ctx.strokeStyle='#216376';ctx.lineWidth=.8;ctx.stroke();
ctx.clip();
ctx.save();ctx.scale(1,width);
polygon([[-16,-3.5],[-5,-5.5],[15,-1],[-3,-1]],'#22c4c5');
polygon([[-13,4],[-3,.5],[13,1],[-3,5.5]],'#fa694e');
polygon([[0,-4],[7,-1],[2,0],[10,3],[-2,0],[3,-1]],'#f5d34f');
polygon([[-16,-2.6],[-9,-3.5],[-8,3],[-16,2.6]],'#304e5b');
ctx.strokeStyle='#b1c6bd';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(18,0);ctx.stroke();
ctx.restore();
if(noseReveal>0){
// The bottom wraps into view from the tip. The water still hides it under the stance.
const start=21-18*noseReveal,side=Math.sign(downY);
const startY=side*3.8*width*noseReveal,controlX=(start+tipX)*.5,controlY=tipY*.65;
ctx.beginPath();ctx.moveTo(start,startY);
ctx.quadraticCurveTo(controlX,controlY,tipX,tipY);
ctx.lineTo(tipX+4,tipY+side*6);ctx.lineTo(start,side*8);ctx.closePath();
ctx.fillStyle='#acd8cf';ctx.fill();
ctx.strokeStyle='#579799';ctx.lineWidth=.65;
ctx.beginPath();ctx.moveTo(start,startY);
ctx.quadraticCurveTo(controlX,controlY,tipX,tipY);ctx.stroke();
}
ctx.restore();
}
function surfTakeoffPose(s=surfSession){
const t=s.phase==='popup'?Math.min(1,s.popTime/1150):0;
const push=Math.min(1,t/.38),plant=Math.max(0,Math.min(1,(t-.28)/.4));
const dip=Math.min(1,t/.38),pitch=dip*dip*(3-2*dip);
return {t,push,plant,pitch,depth:.32+pitch*.68,rise:Math.max(0,(t-.55)/.45),stroke:Math.min(1,(s.strokeAge||0)/520)};
}
function drawSurfTakeoffRider(x,y){
const s=surfSession,c=characterColors(),p=surfTakeoffPose(s);
if(p.t>=.86){drawSurfRider(x,y,s.angle-Math.PI);return;}
ctx.save();ctx.translate(x,y);ctx.scale(1,p.depth);ctx.globalAlpha=1;
// Foreshortening keeps the prone board flat across the crest until the catch.
// The nose points at the camera, then rolls onto its rail as the feet plant.
ctx.save();ctx.rotate(Math.PI/2+p.plant*(s.angle-Math.PI/2));ctx.scale(1.14,1-p.plant*.52);drawSurfShortboard(true);ctx.restore();
ellipse(1,6,9,15,'#124e6855');
ctx.globalAlpha=1;
const chestY=-2-p.push*7-p.rise*7,hipY=-11+p.plant*5-p.rise*7;
const limb=(points,color,width)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.stroke();};
// Rear legs slide forward beneath the torso during the pop-up.
for(const side of [-1,1]){
const footX=side*(2+p.plant*5),footY=-17*(1-p.plant)-1;
limb([[side*2,hipY],[side*(3+p.plant*3),(hipY+footY)/2-p.plant*3],[footX,footY]],'#254b60',3.5);
ellipse(footX,footY,2.3,1.4,'#efbd86');
}
polygon([[-4,hipY],[4,hipY],[5,chestY],[-5,chestY]],c.shirt);
limb([[-3,hipY],[-4,chestY]],'#ffffff55',1.2);
for(const side of [-1,1]){
const phase=p.stroke*Math.PI*2+(side===s.strokeSide?0:Math.PI);
const reach=s.phase==='takeoff'?Math.sin(phase):0;
const elbowX=side*(9-p.push*2),handX=side*(11-p.push*5);
const elbowY=chestY+3+reach*5,handY=s.phase==='takeoff'?chestY+8+Math.cos(phase)*10:2-p.rise*16;
limb([[side*4,chestY],[elbowX,elbowY],[handX,handY]],'#a76d50',3.8);
limb([[side*4,chestY-1],[elbowX,elbowY-1],[handX,handY-1]],'#f2c992',2.5);
if(s.phase==='takeoff'&&side===s.strokeSide&&p.stroke<.85){
ctx.strokeStyle='#dcfff3';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(handX,handY+2,3+p.stroke*5,1+p.stroke*2,0,0,Math.PI);ctx.stroke();
for(let j=0;j<3;j++)ellipse(handX+side*j*2,handY-p.stroke*8+j*2,.6,.9,'#e3fff4');
}
}
const headY=chestY+2-p.push*7-(1-p.pitch)*3/p.depth;
// Keep a round, camera-facing head above the foreshortened shoulders.
ctx.save();ctx.translate(0,headY);ctx.scale(1,1/p.depth);
ellipse(.5,1,4.3,4.8,'#b17c55');ellipse(0,0,4,4.5,'#f2c992');
ellipse(0,-3,4.4,2.4,c.hair);
if(currentProfile().character==='girl')limb([[-3,-2],[-5,3],[-4,6]],c.hair,2.7);
ellipse(-1.6,.5,.55,.65,'#28464b');ellipse(1.6,.5,.55,.65,'#28464b');
ctx.restore();
ctx.restore();
}
function drawSurfRider(x,y,rotation,paddling=false,withoutBoard=false){
const colors=characterColors(),s=surfSession;
ctx.save();ctx.translate(x,y);if(paddling)ctx.rotate(rotation);else ctx.scale(-1,1);
if(paddling)clipBeachWaveOccupant(x,y);
if(!paddling&&!withoutBoard){const perspective=surfBoardPerspective(s),board=surfBoardFrame(rotation,s);ctx.save();ctx.transform(board.cos,board.sin,-board.sin,board.cos,board.x,board.y);drawSurfShortboard(false,perspective.deck,true,perspective.noseReveal,board);ctx.restore();}
else if(paddling)drawSurfShortboard(true);
if(paddling){
drawSwimmingCharacter(0,-.5,{phase:s?.paddlePhase||0,effort:s?.paddleEffort||0,time:surfClock,heading:0},true);
// Let the beach water cover the tail pad and feet, thinning toward the hips.
ctx.save();ctx.translate(-18,0);ctx.scale(14,11);
const wash=ctx.createRadialGradient(0,0,.24,0,0,1);
if(wash?.addColorStop){
wash.addColorStop(0,'rgba(111,184,189,.87)');
wash.addColorStop(.55,'rgba(117,188,191,.64)');
wash.addColorStop(1,'rgba(121,191,193,0)');
ctx.fillStyle=wash;ctx.fillRect(-1,-1,2,2);
}
ctx.restore();
}else{
// An air rotates the entire stance around the board, including the upper body.
// Draw the feet in that shared frame so the board rotation is not applied twice.
const air=s?.phase==='airborne';ctx.save();if(air)ctx.rotate(-rotation);
const pose=surfRiderPose(s),snap=surfSnapPose(s),board=surfBoardFrame(air?0:rotation,s),crouch=pose.crouch,back=Math.cos(s?.angle??Math.PI)*snap.leanBack;
const hipX=-board.cos*pose.tailWeight+pose.lean*.6+back*.55+board.x*.85,hipY=-board.sin*pose.tailWeight-12+crouch*.55+pose.railLoad*2-snap.tailLift*.35+board.y*.2-pose.intoFace*2;
const shoulderX=hipX+pose.lean*.75+(s?.phase==='airborne'?0:1)+back*.8,shoulderY=hipY-pose.torsoHeight-pose.faceLeanOffset;
// Knees and hips follow the inside rail; the chest leans and foreshortens toward the face.
const feet=[-7,7].map(v=>({x:v*board.cos*(s?.phase==='wipeout'?1.4:1)+board.x,y:v*board.sin+board.y-1+(s?.phase==='wipeout'?Math.sin((s.wipeoutTime||0)*.012+v)*4:0)}));
const limb=(points,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.stroke();};
for(let i=0;i<2;i++){
const foot=feet[i],kneeDrive=pose.railLoad*(i?2:6);
const kneeX=(foot.x+hipX)*.5+(i?3:-3)*(1-pose.railLoad)+board.cos*kneeDrive+pose.lean*.35;
const kneeY=(foot.y+hipY)*.5+board.sin*kneeDrive-crouch*.12-pose.grab*3;
limb([[hipX+(i?2:-2),hipY],[kneeX,kneeY],[foot.x,foot.y]],'#25485c',3.6);
limb([[kneeX,kneeY],[foot.x,foot.y]],'#d99b70',2.5);
ellipse(foot.x,foot.y,2.9,1.4,'#f2c992');
}
const arms=surfRiderArms(pose,shoulderX,shoulderY);
const drawArm=arm=>{
const points=[arm.shoulder,arm.elbow,arm.hand];
limb(points,'#99654e',3.2);limb(points.map(([px,py])=>[px,py-.65]),'#f2c992',2);
ellipse(arm.elbow[0],arm.elbow[1]-.4,1.25,1.2,'#efbd86');
ellipse(arm.hand[0],arm.hand[1],1.6,1.25,'#f2c992');
const dx=arm.hand[0]-arm.elbow[0],dy=arm.hand[1]-arm.elbow[1],length=Math.hypot(dx,dy)||1;
limb([arm.hand,[arm.hand[0]+dx/length*1.8,arm.hand[1]+dy/length*1.8]],'#efbd86',.9);
};
for(const arm of arms)if(arm.far)drawArm(arm);
ellipse(hipX,hipY+1,4.5,2.5,'#294d61');
const shoulderDX=(2+Math.abs(Math.cos(pose.armHeading))*1.8)*(1-pose.intoFace*.25),shoulderDY=Math.sin(pose.armHeading)*2*(1-pose.intoFace*.35);
polygon([[hipX-4,hipY],[hipX+4,hipY],[shoulderX+shoulderDX,shoulderY+shoulderDY],[shoulderX-shoulderDX,shoulderY-shoulderDY]],colors.shirt);
limb([[hipX+2,hipY],[hipX+3,hipY-3]],'#173e5355',1);
const headX=shoulderX+pose.lean*.15+Math.cos(pose.armHeading)*Math.abs(pose.armLead)*1.2,headY=shoulderY-4;
ellipse(headX+.5,headY-1.5,3.8,4.3,'#b17c55');ellipse(headX,headY-2,3.4,4,'#f2c992');
// The camera sees the back of the head as the rider faces into the wave.
ellipse(headX-.6,headY-5,4,2.1,colors.hair);
ctx.save();ctx.globalAlpha*=pose.intoFace;
ellipse(headX,headY-2.1,3.9,4.2,colors.hair);ctx.restore();
ctx.save();ctx.globalAlpha*=1-pose.intoFace;
ellipse(shoulderX-1,shoulderY+pose.torsoHeight*.35,2,pose.torsoHeight*.3,'#ffffff18');
ctx.strokeStyle='#ffffff44';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(hipX-2,hipY-1);ctx.lineTo(shoulderX-2,shoulderY+1);ctx.stroke();ctx.restore();
if(pose.intoFace>0){ctx.save();ctx.globalAlpha*=pose.intoFace;limb([[shoulderX-shoulderDX*.7,shoulderY+1],[shoulderX,shoulderY+2],[shoulderX+shoulderDX*.7,shoulderY+1]],'#173e5355',.8);ctx.restore();}
if(currentProfile().character==='girl')limb([[headX-3,headY-4],[headX-5-pose.strength*2,headY],[headX-4-pose.strength*3,headY+3]],colors.hair,2.6);
for(const arm of arms)if(!arm.far)drawArm(arm);
ctx.save();ctx.globalAlpha*=Math.pow(1-pose.intoFace,3);
ellipse(headX+(Math.cos(pose.armHeading)>0?2:-2),headY-1,.65,.75,'#354744');
limb([[headX+(Math.cos(pose.armHeading)>0?2.7:-2.7),headY],[headX+(Math.cos(pose.armHeading)>0?3.2:-3.2),headY+.6]],'#d99d70',.8);ctx.restore();
ctx.restore();
}
ctx.restore();
}
function surfWipeoutDuration(s=surfSession){return s?.wipeoutStart?.inTube?SURF_TUBE_WIPEOUT_TIME:SURF_WIPEOUT_TIME;}
function surfWipeoutPose(s=surfSession){
const {riderX}=surfRideView(s),crest=surfRideCrest(riderX);
const start=s.wipeoutStart||{x:riderX,y:crest+s.y*(279-crest),angle:s.angle,fromAir:false};
const t=Math.min(1,(s.wipeoutTime||0)/surfWipeoutDuration(s)),fall=Math.min(1,(s.wipeoutTime||0)/950);
const drop=fall*.15+fall*fall*.85,impact=Math.max(0,((s.wipeoutTime||0)-950)/450);
const sink=Math.max(0,Math.min(1,((s.wipeoutTime||0)-950)/280));
return {x:start.x+fall*18,y:start.y+(268-start.y)*drop+sink*42,sink,rotation:fall*Math.PI*(start.fromAir?3.5:2.3),t,fall,impact,start};
}
function surfWipeoutBoardFlow(anchor,rise,wave){
if(rise<=.9)return {...surfWipeoutSplashPoint(anchor,rise,wave),behind:false};
const entry=surfWipeoutSplashPoint(anchor,.9,wave),crest=surfRideCrest(entry.x);
const radius=Math.max(4,(entry.y-crest)/2),wrap=Math.min(1,(rise-.9)/.22),angle=wrap*Math.PI*2;
// Curl over the local crest, then descend behind its opaque water surface.
return {x:entry.x-10*Math.sin(angle),y:crest+radius+radius*Math.cos(angle),behind:wrap>=.5-1e-7};
}
function surfWipeoutBoardPose(side,pose=surfWipeoutPose()){
const {t,fall,start}=pose,elapsed=surfSession.wipeoutTime||0,split=start.fromAir?Math.min(1,elapsed/450):0;
const impactX=start.x+48+side*22;
let x=start.x+fall*48+side*split*22,y=start.y+(277-start.y)*fall*fall-Math.sin(fall*Math.PI)*12+Math.sin(t*15+side)*split*3;
let rotation=start.angle+fall*(side||1)*(start.fromAir?3:1.4),alpha=1,behind=false;
if(elapsed>950){
const age=(elapsed-950)/1000,wave=surfRideView(),anchor=surfWipeoutFoamAnchor(impactX,wave),rise=age*(.43+Math.max(0,side)*.04);
const point=surfWipeoutBoardFlow(anchor,rise,wave),next=surfWipeoutBoardFlow(anchor,rise+.001,wave);
x=point.x;y=point.y;behind=point.behind;
const tangent=Math.atan2(next.y-point.y,next.x-point.x),blend=Math.min(1,age/.3);
const delta=Math.atan2(Math.sin(tangent-rotation),Math.cos(tangent-rotation));rotation+=delta*blend;
// Keep fragments opaque; the crest hides them on the far side.
if(rise>=1.12)alpha=0;
}
return {x,y,rotation,alpha,behind};
}
function drawSurfWipeoutBoard(side,pose){
const board=surfWipeoutBoardPose(side,pose);if(board.alpha<=0)return;
const drawBoard=()=>{ctx.save();
if(board.behind){
ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(480,0);ctx.lineTo(480,surfRideCrest(480));
for(let x=476;x>=0;x-=4)ctx.lineTo(x,surfRideCrest(x));ctx.closePath();ctx.clip();
}
ctx.translate(board.x,board.y);ctx.rotate(board.rotation);
if(side){
// Clip the original deck into two matching jagged halves, preserving its artwork.
ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(2,-3);ctx.lineTo(-2,0);ctx.lineTo(1,3);ctx.lineTo(0,9);ctx.lineTo(side*25,9);ctx.lineTo(side*25,-9);ctx.closePath();ctx.clip();
}
drawSurfShortboard(true);
if(side){ctx.strokeStyle='#dec293';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(1,-6);ctx.lineTo(2,-3);ctx.lineTo(-2,0);ctx.lineTo(1,3);ctx.lineTo(0,6);ctx.stroke();}
ctx.restore();};
if(pose.start.inTube&&!board.behind)drawSurfWipeoutOccupant(drawBoard);else drawBoard();
}
function surfWipeoutCurlPoint(anchor,progress,wave){
const entry=surfWipeoutSplashPoint(anchor,.9,wave),crown=surfLipCrown(wave),radius=12,size=surfRideScale();
const base=surfBarrelFrothFlowPoint(crown-radius,.76,wave),t=Math.max(0,Math.min(1,progress));
let water;
if(t<=.36){
// Roll steadily around the foam's roof oval without stopping at the apex.
const roof=t/.36;
water=surfBarrelFrothFlowPoint(crown-radius,.76+.24*roof,wave);
}else{
// Accelerate down the same right-slanting curtain as the falling water.
const fall=(t-.36)/.64,y=94+185*fall*(.45+.55*fall);
water={x:crown+radius+surfBreakEdge(y,wave)-surfBreakEdge(94,wave),y};
}
return {x:entry.x+water.x-base.x,y:entry.y+(water.y-base.y)*size,behind:false};
}
function surfWipeoutHeadPose(pose=surfWipeoutPose()){
const elapsed=surfSession.wipeoutTime||0,age=Math.max(0,(elapsed-950)/1000),rise=age*.43;
const emerge=Math.max(0,Math.min(1,(elapsed-1400)/300)),wave=surfRideView();
const anchor=surfWipeoutFoamAnchor(pose.x,wave);
let point=surfWipeoutBoardFlow(anchor,rise,wave),front=false,scale=1,descent=0;
if(pose.start.inTube&&rise>=.9){
// Carry the rider across the roof and down the water curtain to the right of the ascent.
const topTime=950+.9/.43*1000,t=Math.max(0,Math.min(1,(elapsed-topTime)/(surfWipeoutDuration()-topTime)));
point=surfWipeoutCurlPoint(anchor,t,wave);
front=true;scale=1+t*.35;descent=Math.max(0,Math.min(1,(t-.36)/.64));
}
return {...point,rise,emerge,front,scale,descent,visible:elapsed>1400&&(pose.start.inTube||rise<1.12),bob:Math.sin(elapsed*.006)*.5*emerge};
}
function surfWipeoutArmPose(head=surfWipeoutHeadPose()){
if(!head.visible||!head.front||head.descent<=0)return null;
const effort=Math.min(1,head.descent*5),phase=(surfSession.wipeoutTime||0)*.007;
return {waterline:3,arms:[-1,1].map(side=>{
const wave=Math.sin(phase+(side>0?Math.PI:0));
return {shoulder:[side*2.5,5],elbow:[side*(7+effort*2),4+wave*3*effort],hand:[side*(11+Math.cos(phase)*effort*2),1+wave*7*effort]};
})};
}
function drawSurfWipeoutArms(head){
const pose=surfWipeoutArmPose(head);if(!pose)return;
const drawArms=()=>{
ctx.lineCap='round';ctx.lineJoin='round';
for(const arm of pose.arms){
const path=()=>{ctx.beginPath();ctx.moveTo(...arm.shoulder);ctx.lineTo(...arm.elbow);ctx.lineTo(...arm.hand);};
ctx.strokeStyle='#99654e';ctx.lineWidth=3;path();ctx.stroke();
ctx.strokeStyle='#f2c992';ctx.lineWidth=1.8;path();ctx.stroke();
ellipse(...arm.hand,1.5,1.2,'#f2c992');
}
};
// Underwater portions remain muted; only the raised forearms break the surface.
ctx.save();ctx.globalAlpha*=.28;drawArms();ctx.restore();
ctx.save();ctx.beginPath();ctx.rect(-24,-20,48,20+pose.waterline);ctx.clip();drawArms();ctx.restore();
for(const arm of pose.arms){ellipse(arm.elbow[0],pose.waterline,3,.7,'#c8f4e3');}
}
function drawSurfWipeoutHead(pose=surfWipeoutPose()){
const head=surfWipeoutHeadPose(pose);if(!head.visible)return;
const colors=characterColors();
const drawHead=()=>{ctx.save();
if(head.behind){
// The wave hides the resurfaced rider naturally as the current rolls over its back.
ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(480,0);ctx.lineTo(480,surfRideCrest(480));
for(let x=476;x>=0;x-=4)ctx.lineTo(x,surfRideCrest(x));ctx.closePath();ctx.clip();
}
ctx.translate(head.x,head.y);ctx.scale(head.scale,head.scale);drawSurfWipeoutArms(head);ctx.save();
// Keep the neck and body under the local waterline as the head breaks the surface.
if(!head.front){ctx.beginPath();ctx.rect(-10,-16,20,17);ctx.clip();}
const y=4-head.emerge*7+head.bob;
ellipse(.5,y,4.2,4.6,'#a76d50');ellipse(0,y-.4,3.7,4.2,'#f2c992');
ellipse(-.4,y-3.3,4.1,2.3,colors.hair);
if(currentProfile().character==='girl'){ellipse(-3,y,1.5,3,colors.hair);ellipse(3,y,1,2.4,colors.hair);}
ellipse(-1.5,y-.5,.5,.6,'#354744');ellipse(1.3,y-.5,.5,.6,'#354744');
ctx.restore();
if(!head.front){ellipse(0,1,5.6,1.1,'#c8f4e3');ellipse(.2,.7,3.8,.5,'#effff3');}ctx.restore();
};
if(pose.start.inTube&&!head.front)drawSurfWipeoutOccupant(drawHead);else drawHead();
}
function drawSurfWipeoutOccupant(draw){
if(!surfSession.wipeoutStart?.inTube){draw();return;}
// A muted silhouette shows through the sheet; the part inside the opening stays clear.
ctx.save();ctx.globalAlpha*=.3;draw();ctx.restore();
drawSurfTubeOccupant(draw,true);
}
function drawSurfWipeout(){
const p=surfWipeoutPose();
if(p.start.fromAir){drawSurfWipeoutBoard(-1,p);drawSurfWipeoutBoard(1,p);}
else drawSurfWipeoutBoard(0,p);
// Clip against the trough surface as the body sinks; the board keeps floating.
if(p.sink<1)drawSurfWipeoutOccupant(()=>{ctx.save();ctx.beginPath();ctx.rect(0,0,480,279);ctx.clip();ctx.translate(p.x,p.y);ctx.rotate(p.rotation);drawSurfRider(0,0,0,false,true);ctx.restore();});
if(p.impact>0)drawSurfWipeoutSplash(p);
drawSurfWipeoutHead(p);
}
function surfWipeoutFoamAnchor(x,wave){
// Invert the existing foam curve at the trough so splash trails start at impact.
let low=x-450,high=x;
for(let i=0;i<18;i++){const mid=(low+high)/2;if(surfFaceFlowPoint(mid,0,wave).x>x)high=mid;else low=mid;}
return (low+high)/2;
}
function surfWipeoutSplashPoint(anchor,rise,wave){
const bottomX=surfFaceFlowPoint(anchor,0,wave).x;
// Fit the impact's local plume onto the visible face, retaining the foam's oval flow.
const spread=.35,topX=bottomX+(anchor-bottomX)*spread;
const point=surfFaceFlowPoint(anchor,rise,wave,surfFaceCrest(topX,wave)+2);
return {x:bottomX+(point.x-bottomX)*spread,y:279-(279-point.y)*surfRideScale()};
}
function surfFaceFlowTangent(x,y,wave){
let anchor=x,rise=0;
// Locate the ambient streak passing through this patch of water.
for(let i=0;i<16;i++){
const top=surfFaceCrest(anchor,wave)+2;
rise=Math.acos(Math.max(0,Math.min(1,(y-top)/(279-top))))*2/Math.PI;
anchor+=x-surfFaceFlowPoint(anchor,rise,wave).x;
}
const point=surfFaceFlowPoint(anchor,rise,wave),next=surfFaceFlowPoint(anchor,rise+.001,wave);
return {angle:Math.atan2(next.y-point.y,next.x-point.x),anchor,rise};
}
function drawSurfWipeoutSplash(p){
const wave=surfRideView(),age=(surfSession.wipeoutTime-950)/1000,anchor=surfWipeoutFoamAnchor(p.x,wave);
ctx.save();ctx.beginPath();ctx.moveTo(0,surfRideCrest(0));for(let x=4;x<=480;x+=4)ctx.lineTo(x,surfRideCrest(x));ctx.lineTo(480,280);ctx.lineTo(0,280);ctx.closePath();ctx.clip();
ctx.lineCap='round';ctx.lineJoin='round';
// A churning patch travels with the water; its small flecks share nearby streak angles.
const head=age*.43;
if(head<1.06){
const point=surfWipeoutSplashPoint(anchor,Math.min(1,head),wave);
const flow=surfFaceFlowTangent(point.x,point.y,wave),spread=1+Math.min(1,age)*.4;
ctx.save();ctx.translate(point.x,point.y);ctx.rotate(flow.angle);
for(let i=0;i<105;i++){
const grain=surfFoamNoise(i+781),other=surfFoamNoise(i+1781),edge=surfFoamNoise(i+2781);
const radius=Math.sqrt(grain),angle=other*Math.PI*2;
const along=Math.cos(angle)*radius*9*spread,across=Math.sin(angle)*radius*15*spread;
// Overlapping soft foam lobes, darker pores, and fine white bubbles break up the patch.
ctx.globalAlpha=.12;surfWaterDrop(along,across,2.5+edge*2,1.5+grain,'#d3f3e4');
ctx.globalAlpha=.55+edge*.35;
surfWaterDrop(along+Math.sin(age*5+i)*.7,across,1+edge*1.9,.55+grain*.8,i%7===0?'#77bcc0':i%3?'#effff3':'#b8e7dd');
if(edge>.7){ctx.globalAlpha=.8;surfWaterDrop(along+1,across-1,.5,.5,'#ffffff');}
}
ctx.restore();
}
// A short impact burst and rings give way to the drifting foam patch.
if(age<.5){const u=age/.5;ctx.globalAlpha=1-u;ctx.strokeStyle='#eef9df';ctx.lineWidth=1;
for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(p.x,278,5+u*27+i*5,1+u*5+i,0,0,Math.PI*2);ctx.stroke();}
for(let i=0;i<16;i++){const grain=surfFoamNoise(i+981);surfWaterDrop(p.x+(i%2?1:-1)*(4+grain*25)*u,278-Math.sin(u*Math.PI)*(9+grain*22),.7+grain,1+grain,'#eef9df');}
}
ctx.restore();
}

function drawFloatingSurfboard(){
if(!floatingSurfboard)return;
const {x,y,session}=floatingSurfboard;
ctx.save();ctx.translate(x,y);ctx.rotate(session.paddleHeading);
clipBeachWaveOccupant(x,y);drawSurfShortboard(true);ctx.restore();
}
function drawSurfingWorld(){
if(surfSession?.phase!=='paddling')return;
const s=surfSession,heading=s.paddleHeading??-Math.PI/2;
drawSurfRider(player.x,player.y,heading,true);
}
function drawSurfGame(){
const s=surfSession;if(!s)return;
rect(0,0,WORLD.viewWidth,WORLD.viewHeight,'#77b8bf');
const scale=Math.min(WORLD.viewWidth/480,WORLD.viewHeight/300);
ctx.save();ctx.translate((WORLD.viewWidth-480*scale)/2,(WORLD.viewHeight-300*scale)/2);ctx.scale(scale,scale);
ctx.beginPath();ctx.rect(0,0,480,300);ctx.clip();
// Follow big airs upward while keeping the wave and horizon in the same camera frame.
rect(0,0,480,300,'#c5ddd0');ctx.translate(0,surfAirCameraOffset(s));
rect(0,0,480,66,'#c5ddd0');ellipse(68,28,13,13,'#f0d995');
polygon([[0,61],[80,55],[147,60],[192,52],[270,62],[340,54],[480,61],[480,75],[0,75]],'#86ada3');
rect(0,70,480,230,'#70b6be');
for(let i=0;i<15;i++){const x=((i*47+(s.scroll||0)*.25)%520+520)%520;rect(x,77+i%3*5,12,1,'#add6cf');}
// The camera follows the surfer; the ocean flows right and the break chases from the right.
const wave=drawSurfWaveFace();
const x=wave.riderX,crest=surfRideCrest(x),face=279-crest,y=crest+s.y*face-s.airHeight*85*surfRideScale(s);
if(!['takeoff','popup','wipeout','results'].includes(s.phase))drawSurfTubeOccupant(()=>drawSurfBoardWake());
drawSurfWaveLip(wave);
drawSurfLipSpray();
// Crest poses remain in front; tube occupants pass behind the falling curtain.
if(s.phase==='wipeout'){
drawSurfWipeout();
}else if(s.phase!=='results'){
const tilt=surfBoardRotation(s);
if(s.phase!=='takeoff'&&s.phase!=='popup')drawSurfTubeOccupant(()=>drawSurfRider(x,y,tilt),false,true);
}
// A board on top of the crest stays in front of its foam fringe.
if(s.phase==='takeoff'||s.phase==='popup'){drawSurfBoardWake();drawSurfTakeoffRider(x,y);}
for(let i=0;i<35;i++){const x=((i*41+(s.scroll||0)*1.15)%510+510)%510-15;rect(x,282+i%5*4,8+i%4*3,2,i%3?'#b9e6db':'#e0f5e5');}
if(s.phase==='takeoff'||s.phase==='popup'){ctx.font='600 7px "Barlow Condensed",sans-serif';ctx.textAlign='left';ctx.fillStyle='#dff0ce';ctx.fillText(s.phase==='takeoff'?'TAP SPACE · CATCH THE WAVE':'PUSH UP · FEET THROUGH · DROP IN',14,117);}
if(s.phase==='results'){rect(94,105,292,89,'#1d5350e8');ctx.fillStyle='#fff0c7';ctx.textAlign='center';ctx.font='700 16px "Barlow Condensed",sans-serif';ctx.fillText('HEAT COMPLETE',240,130);ctx.font='600 12px "Barlow Condensed",sans-serif';ctx.fillText(`${Math.floor(s.score)} POINTS`,240,153);ctx.font='600 8px "Barlow Condensed",sans-serif';ctx.fillText(`BEST ${state.surfBest||0} · RENTAL STILL ACTIVE`,240,175);}
ctx.restore();
}
