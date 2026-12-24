'use strict';
// Loaded before app.js, like surfing.js. All live game bindings are resolved on use.
const ROCKET_BASE={x:2935,y:244},SPACE_MUSEUM={x:2850,y:230},ROCKET_SAFE={x:2920,y:267};
const ROCKET_PRICE=250,ROCKET_LAUNCH_MS=10000;
const ROCKET_FIRE_COUNTDOWN_MS=3000,ROCKET_FIRE_ASCENT_MS=3000;
const ROCKET_BODY=[[-23,0],[-12,-21],[-12,-49],[0,-76],[12,-49],[12,-21],[23,0],[7,0],[7,3],[-7,3],[-7,0]];
let rocketSession=null,rocketRepair=null,rocketSplash=null,rocketFireLaunchElapsed=null,museumQuestion=null,museumAnswered=false,rocketRecovery=false;
// Correct choice is first in the authored data; the museum rotates its displayed position.
// Background references: https://science.nasa.gov/solar-system/planets/
// https://science.nasa.gov/sun/facts/ and https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/rocket-thrust/
const SPACE_QUESTIONS={
'9-10':[
['Which star is closest to Earth?','The Sun','Sirius','The North Star','The Sun is our solar system’s star.'],
['Which planet do we live on?','Earth','Mars','Venus','Earth is our home planet.'],
['How many planets orbit our Sun?','8','6','10','Our solar system has eight planets. Pluto is a dwarf planet.'],
['Which planet is called the Red Planet?','Mars','Neptune','Saturn','Iron-rich dust gives Mars its reddish color.'],
['Which planet is the largest?','Jupiter','Earth','Mercury','Jupiter is the largest planet in our solar system.'],
['Which planet is famous for its bright rings?','Saturn','Mars','Venus','Saturn has a large, bright ring system made mostly of ice.'],
['What goes around Earth naturally?','The Moon','The Sun','Jupiter','The Moon is Earth’s natural satellite.'],
['What makes the Moon look bright?','Reflected sunlight','Its own fire','City lights','The Moon reflects light from the Sun.'],
['What pulls things toward Earth?','Gravity','Moonlight','Wind','Gravity pulls objects toward one another.'],
['What causes day and night on Earth?','Earth spinning','The Sun switching off','The Moon hiding the Sun','Earth spins, bringing different places into sunlight.'],
['About how long is one Earth day?','24 hours','7 hours','365 hours','Earth takes about 24 hours to spin once.'],
['About how long does Earth take to orbit the Sun?','1 year','1 day','1 week','One trip around the Sun takes about one year.'],
['Which planet is closest to the Sun?','Mercury','Earth','Neptune','Mercury has the closest orbit to the Sun.'],
['Which planet is farthest from the Sun?','Neptune','Mars','Venus','Neptune is the outermost of the eight planets.'],
['What helps astronauts breathe outside a spacecraft?','A spacesuit’s oxygen supply','A sun hat','An umbrella','A spacesuit supplies oxygen and protects the astronaut.'],
['Which tool helps us see distant planets?','A telescope','A thermometer','A compass','A telescope gathers light from distant objects.'],
['What is the Sun?','A star','A rocky planet','A moon','The Sun is a star: a huge ball of hot gas.'],
['What do we call a path around a planet or star?','An orbit','A crater','A cloud','An orbit is the curved path one object follows around another.'],
['What covers much of Earth’s surface?','Liquid water','Lava','Ice rings','Oceans cover most of Earth’s surface.'],
['A rocket blows gas downward. Which way does the thrust push it?','Upward','Downward','Nowhere','Pushing exhaust down pushes the rocket up in the opposite direction.']
],
'11-12':[
['Why can a rocket produce thrust in the vacuum of space?','It pushes exhaust backward','It pushes against air','It pulls on nearby stars','Expelling mass backward pushes the rocket forward, even without air.'],
['Which force keeps planets in orbit around the Sun?','Gravity','Air resistance','Magnetism alone','Gravity pulls planets toward the Sun while they move along their orbits.'],
['Why do astronauts in orbit appear weightless?','They and their spacecraft are falling together','There is no gravity there','They have no mass','Orbit is continuous free fall around Earth. Gravity is still present.'],
['What is the main cause of Earth’s seasons?','Its tilted axis as it orbits the Sun','Earth’s changing distance alone','The Moon’s shadow','Earth’s tilt changes sunlight angle and day length during its orbit.'],
['Why do we see different Moon phases?','We see different amounts of its sunlit half','Earth’s shadow covers it every week','The Moon changes shape','As the Moon orbits Earth, we see different portions of its illuminated half.'],
['What is a light-year a measure of?','Distance','Time','Brightness','A light-year is how far light travels in one year.'],
['What powers the Sun?','Nuclear fusion in its core','Burning wood','Reflected starlight','Fusion combines hydrogen nuclei into helium, releasing energy.'],
['Which planet is hottest on average at its surface?','Venus','Mercury','Mars','Venus’s thick atmosphere traps heat in a powerful greenhouse effect.'],
['Where is the main asteroid belt?','Between Mars and Jupiter','Between Earth and Venus','Beyond every planet','Most main-belt asteroids orbit between Mars and Jupiter.'],
['Why does Mars look reddish?','Iron minerals in its dust have oxidized','It is covered in fire','It reflects only red stars','Oxidized iron in Martian dust gives it a rusty reddish appearance.'],
['Which planets are ice giants?','Uranus and Neptune','Earth and Mars','Jupiter and Mercury','Uranus and Neptune are called ice giants because of their composition.'],
['What causes a solar eclipse?','The Moon passes between Earth and the Sun','Earth passes between the Sun and Moon','Mars blocks sunlight','During a solar eclipse, the Moon blocks our view of part or all of the Sun.'],
['What causes a lunar eclipse?','The Moon passes through Earth’s shadow','The Sun passes behind Jupiter','The Moon stops reflecting forever','Earth lies between the Sun and Moon, casting its shadow on the Moon.'],
['Why can’t sound travel through empty space?','There is no material to carry its vibrations','It moves too slowly','Gravity stops it','Sound needs a medium such as gas, liquid, or a solid.'],
['A probe travels 12 km each second. How far in 5 seconds?','60 km','17 km','120 km','Distance = speed × time, so 12 × 5 = 60 km.'],
['A fuel tank is 3/4 full. A launch uses 1/4 of the whole tank. What remains?','1/2 of the tank','1/4 of the tank','A full tank','Subtract equal fractions: 3/4 − 1/4 = 2/4 = 1/2.'],
['A signal takes 8 minutes each way. How long for a reply with no delay?','16 minutes','8 minutes','64 minutes','The signal goes out and back: 8 + 8 = 16 minutes.'],
['Which change would increase a rocket’s acceleration at the same net force?','Reducing its mass','Increasing its mass','Making its window larger','Newton’s second law gives acceleration = net force ÷ mass.'],
['What protects a returning capsule from intense re-entry heating?','A heat shield','A solar panel','A radio antenna','A heat shield handles the intense heating during atmospheric re-entry.'],
['What mainly makes a comet’s tail point away from the Sun?','Solar radiation and the solar wind','The comet’s north pole','Earth’s gravity alone','Sunlight and solar wind drive comet material generally away from the Sun.']
]};
function rocketAccess(){return currentProfile().rocketPass===true;}
function nearSpaceSite(){
if(rocketSession||boating||swimming||surfSession||windsurfSession||dragonFlight||wakeboardRide||volleyball||frisbeeGame||voyage||fishingActive||shoreRecovery||shoreClimb||beachTransfer||wakeboardCrash)return -1;
if(!inside(player.x,player.y,islandPolys[locations.length+6]))return -1;
if(Math.hypot(player.x-SPACE_MUSEUM.x,player.y-SPACE_MUSEUM.y)<37)return 108;
if(Math.hypot(player.x-ROCKET_BASE.x,player.y-ROCKET_BASE.y)<42)return 107;
return -1;
}
function openSpaceMuseum(){
if(nearSpaceSite()!==108)return;
keys.clear();closeMapPanel();museumQuestion=(state.spaceQuestionIndex||0)%20;museumAnswered=false;
offerRequest(specialistRequest(false));
}
function renderSpaceQuestion(){
const q=SPACE_QUESTIONS[ageLevel][museumQuestion],rotation=museumQuestion%3;
$('#spaceQuestionTitle').innerHTML=chat(specialistRequest(false),escapeHTML(q[0]));
$('#spaceMuseumProgress').textContent=`Ages ${ageLevel.replace('-','–')} · Exhibit ${museumQuestion+1} / 20 · Launch fuel: ${currentProfile().rocketFuel||0}`;
$('#spaceAnswers').innerHTML=[0,1,2].map(i=>{const choice=(i+rotation)%3;return `<button id="spaceAnswer${i}" type="button">${escapeHTML(q[choice+1])}</button>`;}).join('');
for(let i=0;i<3;i++)$('#spaceAnswer'+i).onclick=()=>answerSpaceQuestion((i+rotation)%3);
$('#spaceFeedback').textContent='Each correct answer earns fuel for one launch and restores up to 20 energy. You can revisit all 20 exhibits.';
$('#spaceNext').hidden=true;
}
function answerSpaceQuestion(choice){
if(!$('#spaceMuseum').open||museumAnswered)return;
const q=SPACE_QUESTIONS[ageLevel][museumQuestion];
if(choice!==0){specialistRetry(false);return;}
museumAnswered=true;currentProfile().rocketFuel=Math.min(999,(currentProfile().rocketFuel||0)+1);state.spaceQuestionIndex=(museumQuestion+1)%20;
const progress=recordHelp(specialistRequest(false));const {energy}=completeTask("space");update();$('#spaceFeedback').textContent=`${progress} ${energyResult(energy)} · ${q[4]} +1 launch fuel. Fuel ready: ${currentProfile().rocketFuel}.`;
$('#spaceNext').hidden=false;$('#spaceNext').focus();
}
function nextSpaceQuestion(){if(!museumAnswered)return;museumQuestion=state.spaceQuestionIndex;museumAnswered=false;renderSpaceQuestion();$('#spaceAnswer0').focus();}
function useRocket(){
if(nearSpaceSite()!==107)return;
if(rocketRepair){toast('The crew is rebuilding your rocket. Watch them work!');return;}
if(rocketFireLaunchElapsed!==null)return;
if(!rocketAccess()){
if(state.crystals<ROCKET_PRICE){toast('Permanent rocket ticket: 250 crystals. Earn fuel at the nearby Space Museum.');return;}
state.crystals-=ROCKET_PRICE;currentProfile().rocketPass=true;update();toast('Permanent rocket ticket purchased! Answer museum questions to earn launch fuel.');return;
}
if(!(currentProfile().rocketFuel>0)){toast('Visit the nearby Space Museum to earn rocket fuel.');return;}
if(!requireActivityPower())return;
closeMapPanel();keys.clear();rocketSplash=null;
rocketSession={phase:'boarding',elapsed:0,clock:0,launch:0,yaw:0,pitch:0,distance:0,safe:{...ROCKET_SAFE}};
player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y;save();updateRocketControls();canvas.focus({preventScroll:true});
}
function rocketPhase(phase){rocketSession.phase=phase;rocketSession.elapsed=0;updateRocketControls();}
function returnRocket(){
if(!rocketSession||!['ready','space','patrol','checkpoint'].includes(rocketSession.phase))return;
keys.clear();
if(rocketSession.phase==='ready'){resetRocket(false);save();return;}
rocketSession.patrolDeparture=['patrol','checkpoint'].includes(rocketSession.phase);
rocketPhase('return');toast(rocketSession.patrol ? patrolResult(rocketSession.patrol) : 'Return to island commanded. Autopilot is pointing us toward Earth.');
}
function resetRocket(clearEffects=true){
rocketSession=null;rocketRecovery=false;setRocketUI(false);if(clearEffects){rocketRepair=null;rocketSplash=null;rocketFireLaunchElapsed=null;}
museumQuestion=null;museumAnswered=false;
if($('#spaceMuseum').open)$('#spaceMuseum').close();
$('#rocketControls').hidden=true;keys.delete(' ');
}
function crashRocket(){
rocketSession=null;setRocketUI(false);player.x=ROCKET_SAFE.x-65;player.y=ROCKET_SAFE.y+8;
rocketRepair={elapsed:0,blast:createBoatBlast({...ROCKET_BASE,heading:-Math.PI/2,vessel:'rocket'})};
rocketRepair.blast.elapsed=BOAT_IGNITION_DURATION;keys.clear();$('#rocketControls').hidden=true;
save();toast('Safe evacuation! The rocket exploded. A crew is arriving to rebuild it for free.');
}
function beginRocketEgress(){
// A successful return joins the reconstruction stage with the crew already at the pad.
rocketRepair={elapsed:10000,blast:null};
rocketSplash={x:ROCKET_BASE.x+100,y:ROCKET_BASE.y+50,elapsed:0};player.x=rocketSplash.x+5;player.y=rocketSplash.y-24;rocketPhase('egress');
}
function finishRocketSplash(){
rocketSession=null;rocketRecovery=true;setRocketUI(false);
boating=false;shoreClimb=null;
state.boatIsland='moonstone';resetSwimMotion();
beginWaterEntry({x:rocketSplash.x+27,y:rocketSplash.y+8},'backflip');
$('#rocketControls').hidden=true;save();updateWaterControls();toast('Splashdown! Hatch open. Swim back to Moonstone Island or your boat.');
}
function checkRocketDragonFireHit(){
if(rocketSession||rocketRepair||rocketFireLaunchElapsed!==null)return;
const {x,y}=ROCKET_BASE;
if(dragonFireHits((px,py)=>Math.abs(px-x)<=23&&py>=y-76&&py<=y+3&&inside(px-x,py-y,ROCKET_BODY)))rocketFireLaunchElapsed=0;
}
function advanceRocket(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
if(rocketSplash){rocketSplash.elapsed+=dt;if(rocketSplash.elapsed>12000)rocketSplash=null;}
if(rocketRepair){rocketRepair.elapsed+=dt;if(rocketRepair.blast)rocketRepair.blast.elapsed+=dt;if(rocketRepair.elapsed>=22000){const announce=!rocketRepair.uncrewed;rocketRepair=null;if(announce)toast('Rocket rebuilt! Your permanent ticket is still valid.');}}
if(rocketFireLaunchElapsed!==null){
rocketFireLaunchElapsed+=dt;
const duration=ROCKET_FIRE_COUNTDOWN_MS+ROCKET_FIRE_ASCENT_MS;
if(rocketFireLaunchElapsed>=duration){
const elapsed=10000+rocketFireLaunchElapsed-duration;
if(elapsed<22000)rocketRepair={elapsed,blast:null,uncrewed:true};
rocketFireLaunchElapsed=null;
}
}
if(rocketRecovery&&!swimming&&!shoreClimb)rocketRecovery=false;
const s=rocketSession;if(!s)return;s.elapsed+=dt;s.clock+=dt;
if(s.phase==='boarding'){if(s.elapsed>=2200)rocketPhase('ready');}
else if(s.phase==='ready'){
if(keys.has(' ')){
if(!hasSwimPower()){toast('Visit the museum to recharge before launching.');return;}
if(!(currentProfile().rocketFuel>0))return;
currentProfile().rocketFuel--;rocketPhase('launch');save();
}
}
else if(s.phase==='launch'){
if(!keys.has(' ')){rocketPhase('fall');toast('Thrust lost! Falling back. Emergency escape ready.');}
else{s.launch=Math.min(1,s.elapsed/ROCKET_LAUNCH_MS);if(s.elapsed>=ROCKET_LAUNCH_MS){startPatrol(s);}}
}
else if(s.phase==='fall'){s.launch=Math.max(0,s.launch-dt/2400);if(s.elapsed>=2400||s.launch===0)crashRocket();}
else if(s.phase==='patrol')advancePatrol(s.patrol,dt/1000);
else if(s.phase==='checkpoint')agePatrolBursts(s.patrol,dt/1000);
else if(s.phase==='space'){
const x=(keys.has('arrowright')||keys.has('d')||keys.has('right')?1:0)-(keys.has('arrowleft')||keys.has('a')||keys.has('left')?1:0);
const y=(keys.has('arrowdown')||keys.has('s')||keys.has('down')?1:0)-(keys.has('arrowup')||keys.has('w')||keys.has('up')?1:0);
s.yaw+=x*dt*.00038;s.pitch=Math.max(-.9,Math.min(.9,s.pitch+y*dt*.0003));s.distance+=dt*.025;
}
else if(s.phase==='return'&&s.elapsed>=7000)rocketPhase('reentry');
else if(s.phase==='reentry'&&s.elapsed>=4500)rocketPhase('splash');
else if(s.phase==='splash'&&s.elapsed>=3200)beginRocketEgress();
else if(s.phase==='egress'&&s.elapsed>=1100)finishRocketSplash();
if(rocketSession)updateRocketControls();
}
function setRocketUI(active){
const stage=$('.map-stage');if(!active)stage.setAttribute('data-patrol-view','');stage.setAttribute('data-rocket-view',active?'flight':'');
for(const selector of ['.map-icon-rail','.map-corner-icons','.map-suggestions'])$(selector).inert=active;
}
function updateRocketControls(){
const s=rocketSession;setRocketUI(!!s);$('.map-stage').setAttribute('data-patrol-view',s&&(['patrol','checkpoint'].includes(s.phase)||s.patrolDeparture)?'active':'');$('#rocketControls').hidden=!s;if(!s)return;
$('#rocketLaunch').hidden=!['ready','launch'].includes(s.phase);
$('#rocketReturn').hidden=!['ready','space','patrol','checkpoint'].includes(s.phase);
$('#patrolNext').hidden=$('#patrolExplore').hidden=s.phase!=='checkpoint';
$('#rocketControls').classList[s.phase==='patrol'||s.phase==='checkpoint'?'add':'remove']('in-patrol');
$('#rocketReturn').textContent=s.phase==='ready'?'Climb down · R':'Return to island · R';
const text={patrol:'← → or A/D to steer · Hold Space to fire · Touch and drag to fly and fire',checkpoint:'Sector cleared! Continue your run or explore the planets.',boarding:'Climbing the boarding ladder…',ready:'Captain’s chair · Hold Space for 10 seconds to launch',launch:`Hold Space! Launch ${Math.floor(s.launch*100)}% · releasing causes a crash`,space:'Arrow keys steer · R commands return to island',fall:'Thrust lost · emergency escape armed',return:s.patrol?patrolResult(s.patrol):'Return commanded · autopilot turning toward Earth',reentry:'Heat shield active · descending to the sea',splash:'Splashdown · opening the hatch…',egress:'Hatch open · climbing onto the capsule…'}[s.phase];
if($('#rocketStatus').textContent!==text)$('#rocketStatus').textContent=text;
}
function rocketKey(e){
if(!rocketSession||document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return false;
const k=e.key.toLowerCase();e.preventDefault();
if(rocketSession.phase==='checkpoint'&&!e.repeat){if(k==='n')choosePatrolRoute(false);if(k==='e')choosePatrolRoute(true);}
if([' ','arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k))keys.add(k);
if(['r','escape'].includes(k)&&!e.repeat)returnRocket();return true;
}
function initRocket(){
initPatrolInput();
$('#spaceNext').onclick=nextSpaceQuestion;
$('#spaceMuseumClose').onclick=()=>{$('#spaceMuseum').close();keys.clear();canvas.focus({preventScroll:true});};
const b=$('#rocketLaunch');b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(' ');};b.onpointerup=b.onpointercancel=()=>keys.delete(' ');
$('#rocketReturn').onclick=()=>{returnRocket();canvas.focus({preventScroll:true});};
}
function drawRocketFin(fin){
const {side,depth,color}=fin;
const edge=.9*Math.abs(depth);
polygon([[11*side-edge,-21],[23*side-edge,0],[23*side+edge,0],[9*side+edge,-4],[11*side+edge,-21]],color);
}
function rocketArt(x,y,scale=1,build=1,turn=0){
const fins=[[-Math.PI/2,'#db7155'],[Math.PI/2,'#c75843'],[Math.PI,'#db7155']]
.map(([angle,color])=>({depth:Math.cos(turn+angle),side:Math.sin(turn+angle),color}))
.sort((a,b)=>a.depth-b.depth);
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
ctx.save();ctx.beginPath();ctx.rect(-35,-92*build,70,92*build+3);ctx.clip();
// Draw the opaque hull between the far and near fins.
for(const fin of fins)if(fin.depth<=0)drawRocketFin(fin);
ctx.globalAlpha=1;
polygon([[-12,0],[-12,-49],[0,-76],[12,-49],[12,0]],'#e6e8df');
polygon([[0,-76],[12,-49],[-12,-49]],'#dc7355');rect(5,-48,7,44,'#a9bec7');
// Rotate the window and panels with the cylindrical surface, clipped to the hull.
ctx.save();ctx.beginPath();ctx.rect(-12,-49,24,49);ctx.clip();
const front=Math.cos(turn),surfaceX=12*Math.sin(turn);
if(front>0){
ctx.translate(surfaceX,0);ctx.scale(front,1);
ellipse(0,-39,7,8,'#344b60');ellipse(0,-40,4.5,5.5,'#8cd7dd');
rect(-9,-14,18,6,'#dc7355');
}else{
ctx.translate(-surfaceX,0);ctx.scale(-front,1);
rect(-1,-48,2,33,'#879da8');rect(-6,-36,12,13,'#4c6375');
for(const ventY of [-34,-30,-26])rect(-4,ventY,8,1,'#b7ced0');
rect(-6,-14,12,6,'#b95242');
}
ctx.restore();
for(const fin of fins)if(fin.depth>0)drawRocketFin(fin);
rect(-7,-2,14,5,'#243747');
ctx.restore();ctx.restore();
}
function rocketFireHeight(elapsed){
const ascent=Math.max(0,(elapsed-ROCKET_FIRE_COUNTDOWN_MS)/ROCKET_FIRE_ASCENT_MS);
return 285*ascent*ascent;
}
function drawRocketFireSmoke(x,y,elapsed){
const lifetime=1650,interval=65;
const first=Math.max(0,Math.ceil((elapsed-lifetime)/interval)*interval);
const last=Math.min(elapsed,ROCKET_FIRE_COUNTDOWN_MS+ROCKET_FIRE_ASCENT_MS);
ctx.save();
for(let emitted=first;emitted<=last;emitted+=interval){
const age=(elapsed-emitted)/lifetime,height=rocketFireHeight(emitted);
const drift=Math.sin(emitted*.029)*(.35+.65*age);
const cx=x+drift*(10+age*(height<20?82:48));
const cy=Math.min(y+16,y-height+8+age*42)-age*9;
const radius=5+age*20;
ctx.globalAlpha=(1-age)*.72;
ellipse(cx,cy+radius*.22,radius,radius*.62,'#8c91a2');
ellipse(cx-radius*.3,cy-radius*.15,radius*.82,radius*.62,'#c3c2c6');
ellipse(cx+radius*.34,cy-radius*.4,radius*.74,radius*.63,'#eae5dc');
ellipse(cx,cy-radius*.7,radius*.55,radius*.38,'#f8f1df');
}
ctx.restore();
}
function drawRocketPadBlast(x,y,elapsed,strength){
const flash=Math.max(0,1-elapsed/440);
const fireball=[[0,'#fff9db'],[.2,'#ffe08a'],[.48,'#ff9e3e'],[.74,'#e4501ab0'],[1,'#b9360d00']];
ctx.save();
if(flash>0){
const spread=1-flash;
ctx.globalAlpha=flash*strength;
ctx.strokeStyle='#fff1c3';ctx.lineWidth=1.4;
ctx.beginPath();ctx.ellipse(x,y+7,14+spread*62,4+spread*13,0,0,Math.PI*2);ctx.stroke();
boatBlastGlow(x,y+3,27+spread*18,15+spread*9,fireball);
}
// Fresh hot lobes push older ones sideways and up around the base of the booster.
for(let i=0;i<14;i++){
const delay=Math.floor(i/2)*70;
if(elapsed<delay)continue;
const age=((elapsed-delay)%500)/500;
const direction=i%2?1:-1;
const reach=7+age*(30+i%5*5);
const cy=y+6-age*(5+i%3*10);
const radius=7+age*12;
ctx.globalAlpha=Math.sin(age*Math.PI)*strength;
boatBlastGlow(x+direction*reach,cy,radius,radius*.8,fireball);
}
ctx.globalAlpha=strength;
boatBlastGlow(x,y+5,18+Math.sin(elapsed*.035)*2,11,fireball);
ctx.restore();
}
function drawRocketFireLaunch(x,y,elapsed){
const height=rocketFireHeight(elapsed),rocketY=y-height;
const plume=returnEase(height,0,16);
drawRocketFireSmoke(x,y,elapsed);
if(plume<1)drawRocketPadBlast(x,y,elapsed,1-plume);
if(plume>0){
ctx.save();ctx.translate(x,rocketY+2);ctx.rotate(Math.PI/2);ctx.scale(1,1.65);
const flameLength=18+19*plume+Math.min(1,height/100)*29+Math.sin(elapsed*.035)*5;
drawDragonFlame(elapsed,plume,flameLength,Math.PI/2);
drawDragonFlame(elapsed+95,.85*plume,flameLength*.68,Math.PI/2);
ctx.restore();
}
rocketArt(x,rocketY,1,1,Math.PI*returnEase(height,0,98));
const count=Math.ceil((ROCKET_FIRE_COUNTDOWN_MS-elapsed)/1000);
const labelY=count>0?y-89:y+31;
rect(x-36,labelY-11,72,15,'#243747');
cockpitText(count>0?`LAUNCH IN ${count}`:'LIFTOFF!',x,labelY,9,'#fff1c5');
}
function drawBoardingClimb(x,y,elapsed){
  const stride=Math.min(9,Math.max(0,(elapsed-100)/185));
  const stepOff=returnEase(elapsed,1770,2190);
  const colors=characterColors();
  // Every other half-step holds the contact still; the moving limb passes two rungs.
  function contact(side,lead=0){
    const phase=Math.max(0,stride-side+lead);
    const pairs=Math.floor(phase/2);
    const reach=returnEase(phase%2,0,1);
    const height=Math.min(9,side+2*(pairs+reach)+(lead?3:0));
    return {y:12-6*height,lift:Math.sin(reach*Math.PI)};
  }
  const feet=[contact(0),contact(1)],hands=[contact(1,.2),contact(0,.2)];
  const shift=Math.sin(Math.PI*stride)*1.05*(1-stepOff);
  const hipX=shift-21*stepOff;
  const hipY=(feet[0].y+feet[1].y)/2-9-Math.sin(stepOff*Math.PI*2)**2;
  ctx.save();ctx.translate(x,y);
  for(let i=0;i<2;i++){
    const side=i?1:-1,foot=feet[i];
    const walk=Math.max(0,Math.min(2,(elapsed-1740-i*88)/176));
    const swing=returnEase(walk%1,0,.86);
    const footX=side*3.3+side*foot.lift-10.5*(Math.floor(walk)+swing);
    const footY=foot.y-2.5*Math.sin(Math.PI*swing);
    const knee=[(hipX+footX)/2+side*(1.6+2*foot.lift),(hipY+footY)/2-1.4*foot.lift];
    characterLimb([[hipX+side*1.6,hipY],knee,[footX,footY-1]],i?'#52696c':'#3a5058',2.6);
    characterRect(footX-1.7,footY-1.3,3.5,1.6,'#263a41');
  }
  polygon([[hipX-3.6,hipY-7],[hipX+3.6,hipY-7],[hipX+2.5,hipY+.7],[hipX-2.5,hipY+.7]],colors.shirt);
  characterRect(hipX-2.7,hipY-2.2,5.4,1.3,colors.accent);
  for(let i=0;i<2;i++){
    const side=i?1:-1,hand=hands[i];
    const release=returnEase(elapsed,1510+i*170,1850+i*170);
    const hx=(side*(4.2+hand.lift))*(1-release)+(hipX+side*3.4-1.5)*release;
    const hy=hand.y*(1-release)+(hipY-2)*release;
    characterLimb([[hipX+side*3,hipY-6],[(hipX+hx)/2+side*2.4,(hipY-5+hy)/2+1.7],[hx,hy]],'#dbaf83',2.1);
    characterEllipse(hx,hy,1.35,1.25,'#f2c992');
  }
  characterHead(hipX-.7*stepOff,hipY-10.6,colors.hair,'#f2c992',stepOff>.24?'left':'up',currentProfile().character==='girl',shift*.2);
  ctx.restore();
}
function drawRocketWorld(){
if(!islandInView(boatIslands[6]))return;
const {x,y}=ROCKET_BASE;
// Museum on the west, gantry and launchpad on the east.
ctx.save();ctx.translate(SPACE_MUSEUM.x,SPACE_MUSEUM.y);
ellipse(2,8,34,5,'#41546955');
rect(-30,-30,60,38,'#64798a');rect(-28,-28,56,34,'#f6ebca');
for(const dx of [-24,14])drawPane(dx,-19,10,14,'#39576a');
drawGlassDoors(0,8);
drawHipRoof(0,-30,34,'#426490');
rect(-24,-43,48,11,'#213b60');
ctx.textAlign='center';ctx.font='700 6px "Barlow Condensed",sans-serif';ctx.fillStyle='#fff1c5';ctx.fillText('SPACE MUSEUM',0,-35);
// A ringed planet above the sign.
ellipse(0,-48,6,6,'#cf663f');ellipse(-1,-49,5,4,'#ffbb54');
polygon([[-11,-44],[-5,-48],[-7,-46],[7,-50],[5,-51],[11,-52],[6,-48],[-6,-44]],'#ffea9b');
ctx.restore();
rect(x+21,y-79,6,86,'#637a88');for(let h=0;h<8;h++){rect(x+21,y-h*10,20,2,'#aac0c5');}
rect(x-25,y+9,71,9,'#66757d');rect(x+26,y-45,14,2,'#d9cf9c');
for(const dx of [28,37])rect(x+dx,y-45,2,62,'#dbcb9b');for(let h=0;h<10;h++)rect(x+28,y-42+h*6,11,1,'#dbcb9b');
rect(x-23,y,46,8,'#3f5365');rect(x-28,y+7,56,4,'#aab4bd');
const repair=rocketRepair,build=repair?Math.max(0,Math.min(1,(repair.elapsed-10000)/12000)):1;
if(rocketFireLaunchElapsed!==null)drawRocketFireLaunch(x,y,rocketFireLaunchElapsed);
else if(!repair||repair.elapsed>10000)rocketArt(x,y,1,build);
if(repair){
if(repair.uncrewed)drawRocketFireSmoke(x,y,ROCKET_FIRE_COUNTDOWN_MS+ROCKET_FIRE_ASCENT_MS+repair.elapsed-10000);
if(repair.blast&&repair.elapsed<10000){
// Use the shared explosion artwork, with an independent rocket repair clock.
drawBoatExplosions([repair.blast]);
}
for(let i=0;i<2;i++){const progress=Math.min(1,Math.max(0,(repair.elapsed-1500)/3000)),wx=x-75+progress*(i?88:42);drawBoatRepairWorker(wx,y+13+i*5,{workerPose:progress<1?'walk':'work'},repair.elapsed,i);}
ctx.fillStyle='#354c60';ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.fillText('CREW REBUILDING',x,y+33);
}
if(rocketSession?.phase==='boarding'){
rect(x+10,y-42,24,2,'#9aaeb2');
for(const dx of [13,19,25])rect(x+dx,y-42,2,1,'#d9cf9c');
drawBoardingClimb(x+33,y,rocketSession.elapsed);
}
if(!repair&&rocketFireLaunchElapsed===null){ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.fillStyle='#284b53';ctx.fillText('LAUNCH · 250 ◆ TICKET',x,y+27);}
}
// Clip in longitude before projecting. This keeps far-side islands behind the limb,
// including the mainland polygon that stretches across the map's longitude seam.
function visibleCoast(poly,edge,keepEast){
  const out=[];
  let prev=poly[poly.length-1];
  for(const next of poly){
    const prevIn=keepEast?prev[0]>=edge:prev[0]<=edge;
    const nextIn=keepEast?next[0]>=edge:next[0]<=edge;
    if(prevIn!==nextIn){
      const t=(edge-prev[0])/(next[0]-prev[0]);
      out.push([edge,prev[1]+(next[1]-prev[1])*t]);
    }
    if(nextIn)out.push(next);
    prev=next;
  }
  return out;
}
function drawHomeGlobe(radius,centerX){
  const rad=Math.PI*2/WORLD.width,half=WORLD.width/4;
  ellipse(0,0,radius,radius,'#91e2e8');
  const r=radius*.97;
  ellipse(0,0,r,r,'#368fc4');
  ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
  for(let i=0;i<islandPolys.length;i++){
    for(const offset of [-WORLD.width,0,WORLD.width]){
      const meridian=centerX+offset;
      let coast=visibleCoast(islandPolys[i],meridian-half,true);
      coast=visibleCoast(coast,meridian+half,false);
      if(coast.length<3)continue;
      ctx.beginPath();
      for(let j=0;j<coast.length;j++){
        const [x,y]=coast[j],[nx,ny]=coast[(j+1)%coast.length];
        const steps=Math.ceil(Math.hypot(nx-x,ny-y)/90)||1;
        for(let k=0;k<steps;k++){
          const lon=(x+(nx-x)*k/steps-meridian)*rad;
          const lat=(y+(ny-y)*k/steps-WORLD.height*.38)*rad;
          const px=r*Math.cos(lat)*Math.sin(lon),py=r*Math.sin(lat);
          if(j===0&&k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
        }
      }
      ctx.closePath();ctx.fillStyle=allIslands[i].mainland?'#ead6a1':'#95b47b';ctx.fill();
      ctx.strokeStyle='#ddca92';ctx.lineWidth=Math.max(.4,r*.008);ctx.stroke();
    }
  }
  const shade=ctx.createRadialGradient(-r*.34,-r*.35,r*.2,0,0,r);
  shade.addColorStop(0,'#d5ffff18');shade.addColorStop(.7,'#0a324111');shade.addColorStop(1,'#10284699');
  ctx.fillStyle=shade;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
}
function drawCabinHatch(elapsed,aspect){
  rect(0,0,480,300,'#293e51');
  ctx.save();ctx.translate(240,147);ctx.scale(Math.min(1,1/aspect),Math.min(1,aspect));
  // Looking up at a pressure door with a gasket, hinge pin and rotating latch.
  for(let i=0;i<8;i++){
    ctx.save();ctx.rotate(i*Math.PI/4);polygon([[102,-3],[320,-8],[320,7],[102,3]],'#415566');ctx.restore();
  }
  ellipse(0,0,106,106,'#182b38');ellipse(0,0,102,102,'#8a9aa4');ellipse(0,0,96,96,'#435766');
  for(let i=0;i<16;i++){const a=i*Math.PI/8;ellipse(99*Math.cos(a),99*Math.sin(a),1.8,1.8,'#d9dfda');}
  ctx.save();ctx.beginPath();ctx.arc(0,0,90,0,Math.PI*2);ctx.clip();
  const sky=ctx.createLinearGradient(0,-90,0,90);sky.addColorStop(0,'#3988c5');sky.addColorStop(1,'#bfebf1');
  rect(-90,-90,180,180,sky);
  for(let i=0;i<3;i++){
    const x=-75+i*66+elapsed*.004,y=-44+i%2*66;
    ellipse(x,y,24,5,'#e8f7f7');ellipse(x+5,y-4,12,7,'#f6fbf8');
  }
  const angle=returnEase(elapsed,1550,3020)*1.67;
  ctx.translate(0,-89);ctx.scale(1,Math.max(.025,Math.cos(angle)));ctx.translate(0,89);
  ellipse(0,0,90,90,'#263b4a');ellipse(0,-1,86,86,'#93a4aa');ellipse(0,-1,78,78,'#b5c1bd');
  for(const dx of [-45,45])rect(dx-2,-53,4,107,'#8b9da0');
  ellipse(0,3,17,17,'#647885');ellipse(0,3,12,12,'#c3ceca');
  ctx.translate(0,3);ctx.rotate(returnEase(elapsed,1050,1580)*Math.PI*.5);
  rect(-26,-4,52,8,'#ae6245');rect(-24,-3,48,3,'#e4a072');ctx.restore();
  rect(-23,-93,46,8,'#344c5c');for(const x of [-17,-4,10])rect(x,-94,8,10,'#b4c0bf');
  ctx.restore();
}
function capsuleWaterline(x,time){
  return 4.5+.7*Math.sin(x*.19-time*2.8)+.35*Math.sin(x*.43+time*3.6);
}
function drawCapsuleWake(time,sink){
  const fade=1-returnEase(time,10,12);
  const churn=Math.sin(Math.PI*sink);
  ctx.save();ctx.lineCap='round';
  ctx.globalAlpha=fade*(.24+.14*churn);
  ellipse(2,5,20-10*sink,3.6+churn,'#397f88');
  // Each crest travels out from the hull radius at the time it was released.
  const period=1.05;
  const last=Math.min(10,Math.floor(time/period));
  for(let i=Math.max(0,last-2);i<=last;i++){
    const born=i*period,age=(time-born)/2.7;
    if(age>=1)continue;
    const releaseDepth=returnEase(born,5,11);
    const radius=21*(1-releaseDepth)+3+age*(10+15*Math.sin(Math.PI*releaseDepth));
    ctx.globalAlpha=fade*Math.sin(Math.PI*age)*(.34+.31*Math.sin(Math.PI*releaseDepth));
    ctx.lineWidth=1.15-age*.65;ctx.strokeStyle='#d8f3e9';
    for(let j=0;j<3;j++){
      const angle=i*.9+j*2.1;
      ctx.beginPath();ctx.ellipse(3*releaseDepth,4+age,radius,radius*.27,.035*Math.sin(i),
        angle,angle+1.6);ctx.stroke();
    }
  }
  ctx.restore();
}
function drawCapsuleFoam(time,sink){
  const churn=Math.sin(Math.PI*sink);
  const halfWidth=21*(1-returnEase(sink,.08,.97));
  const center=4*sink;
  ctx.save();ctx.lineCap='round';
  if(halfWidth>.5){
    // Broken strands track the actual moving edge across the face of the hull.
    for(let i=0;i<5;i++){
      const start=center+halfWidth*(-1+i*.4);
      ctx.globalAlpha=(.26+.5*churn)*(.8+.2*Math.sin(time*4+i));
      ctx.strokeStyle='#e2f7ec';ctx.lineWidth=.7+.5*churn;ctx.beginPath();
      for(let k=0;k<=5;k++){
        const x=start+halfWidth*.32*k/5,y=capsuleWaterline(x,time);
        if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  // Trapped air wells up beside the submerged shell and pops into small surface rings.
  for(let i=0;i<22;i++){
    const born=5.6+i*.24+.16*Math.sin(i*2.3),age=(time-born)/.97;
    if(age<0||age>=1)continue;
    const side=i%2?1:-1,reach=19*(1-returnEase(born,5,11));
    const x=center+side*(reach+1+(i*7)%6)+Math.sin(age*4+i)*1.2;
    const y=5+(i%3)*.9;
    if(age<.68){
      const rise=age/.68,r=.45+rise*(.65+(i%3)*.25),by=y+4*(1-rise);
      ctx.globalAlpha=.3+.45*rise;ellipse(x,by,r,r,'#568e96');
      ellipse(x-.25,by-.35,r*.63,r*.6,'#d9f5ee');
    }else{
      const pop=(age-.68)/.32;
      ctx.globalAlpha=.6*(1-pop);ctx.strokeStyle='#e6faf1';ctx.lineWidth=.65;
      ctx.beginPath();ctx.ellipse(x,y,1+3*pop,.6+pop,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
}
function drawRocketSplash(){
  if(!rocketSplash)return;
  const {x,y,elapsed}=rocketSplash;
  const t=rocketSession?.phase==='egress'?Math.min(1,rocketSession.elapsed/1100):1;
  const sink=returnEase(elapsed,5000,11000);
  const bob=Math.sin(elapsed*.003)*.75*(1-sink);
  ctx.save();ctx.translate(x,y);
  const time=elapsed/1000;
  drawCapsuleWake(time,sink);
  ctx.save();ctx.beginPath();ctx.moveTo(-32,-70);ctx.lineTo(32,-70);
  for(let dx=32;dx>=-32;dx-=2)ctx.lineTo(dx,capsuleWaterline(dx,time));
  ctx.closePath();ctx.clip();
  ctx.translate(0,bob+45*sink);ctx.rotate(Math.sin(elapsed*.002)*.025+sink*.16);
  // Tapered pressure hull, segmented thermal skin, ablative base and recessed ports.
  polygon([[-21,-1],[-17,-12],[-8,-24],[7,-24],[17,-12],[21,-1],[16,4],[-16,4]],'#cad1ca');
  polygon([[-21,-1],[-17,-12],[-8,-24],[-4,-24],[-9,-10],[-12,1]],'#edf0df');
  polygon([[7,-24],[17,-12],[21,-1],[12,1],[9,-13]],'#93a4a7');
  polygon([[-20,-3],[20,-3],[21,0],[17,2],[-17,2],[-21,0]],'#bd674c');
  polygon([[-21,0],[0,2],[21,0],[17,5],[0,6],[-17,5]],'#424f56');
  for(const dx of [-10,9]){
    ellipse(dx,-10,4.2,4,'#667983');ellipse(dx,-10,3,2.9,'#254658');ellipse(dx-1,-11,1.2,.7,'#b6d9de');
  }
  for(let i=-3;i<=3;i++)ellipse(i*4,-4,.6,.6,'#697e83');
  ellipse(0,-24,9,3.6,'#71868e');ellipse(0,-24,7.4,2.6,'#233745');
  ellipse(-1,-30,8,5.6,'#657882');ellipse(-1,-30.6,6.6,4.4,'#afbbb7');rect(-5,-26,8,2,'#475d68');
  if(rocketSession?.phase==='egress'){
    // The rim hides the lower body while hands, knee, and trailing foot come over it.
    const pose=shorePoseTrack([
      [0,shorePoseFrame([-2,-4],[-2,-10],[-3,-16],[[-4,-18],[-4,-18]],[[-5,-23],[-5,-23]],[[0,-6],[1,-7]],[[2,0],[4,-1]])],
      [.34,shorePoseFrame([0,7],[-1,1],[-3,-7],[[-5,-12],[-4,-10]],[[-5,-17],[-5,-16]],[[1,2],[3,1]],[[2,0],[5,0]])],
      [.67,shorePoseFrame([4,11],[2,6],[-1,1],[[-4,-5],[4,2]],[[-5,-10],[5,0]],[[0,3],[4,3]],[[1,0],[6,0]])],
      [1,standingShorePose()]
    ],t);
    ctx.save();ctx.beginPath();ctx.rect(-24,-65,48,42);ctx.clip();
    ctx.translate(5*returnEase(t,.65,1)-player.x,-24-player.y);
    drawShoreExplorer(pose,{x:.88,y:.47});ctx.restore();
  }
  ctx.restore();
  drawCapsuleFoam(time,sink);ctx.restore();
}
function cockpitText(text,x,y,size=8,color='#dce9dd'){ctx.font=`600 ${size}px "Barlow Condensed",sans-serif`;ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,x,y);}
function drawRocketGame(){
const s=rocketSession,w=WORLD.viewWidth,h=WORLD.viewHeight;
if(['boarding','egress'].includes(s.phase))return false;
ctx.save();ctx.scale(w/480,h/300);
if(s.phase==='patrol'||s.phase==='checkpoint'){drawPatrol(s.patrol);ctx.restore();return true;}
const departing=s.patrolDeparture&&s.phase==='return';
if(departing&&s.elapsed<2400){
  // The exterior draws the porthole path in screen space. The cockpit is revealed through it.
  drawPatrol(s.patrol,s.elapsed);
  if(s.elapsed<1200){ctx.restore();return true;}
  ctx.clip();
}
const launch=s.phase==='ready'?0:s.phase==='launch'||s.phase==='fall'?s.launch:1;
const entry=s.phase==='reentry'?Math.min(1,s.elapsed/4500):s.phase==='splash'?1:0;
const darkness=Math.max(0,Math.min(1,launch*1.45-.28))*(1-entry);
rect(0,0,480,300,'#101e30');
ctx.save();
const approachShake=departing?returnEase(s.elapsed,1700,7000):0;
const jitter=['launch','fall','reentry'].includes(s.phase)?Math.sin(s.clock*.09)*1.9:
  Math.sin(s.clock*.001)*.25+Math.sin(s.clock*.09)*approachShake*1.9;
const lookUp=s.phase==='splash'?returnEase(s.elapsed,420,1250):0;
ctx.translate(jitter,Math.cos(s.clock*.067)*Math.abs(jitter)*.6+lookUp*300);
polygon([[30,36],[450,36],[420,208],[60,208]],'#577b91');
ctx.save();ctx.beginPath();ctx.moveTo(39,43);ctx.lineTo(441,43);ctx.lineTo(411,199);ctx.lineTo(69,199);ctx.closePath();ctx.clip();
const sky=ctx.createLinearGradient(0,40,0,205);sky.addColorStop(0,`rgb(${Math.round(76*(1-darkness)+5*darkness)},${Math.round(165*(1-darkness)+9*darkness)},${Math.round(220*(1-darkness)+27*darkness)})`);sky.addColorStop(1,`rgb(${Math.round(161*(1-darkness)+12*darkness)},${Math.round(215*(1-darkness)+18*darkness)},${Math.round(238*(1-darkness)+43*darkness)})`);ctx.fillStyle=sky;ctx.fillRect(0,0,480,215);
if(darkness<.8&&s.phase!=='splash'){
ctx.globalAlpha=1-darkness;
for(let i=0;i<3;i++){const bx=((s.clock*.022+i*143)%580)-50,by=95+i*25+s.launch*90;ctx.strokeStyle='#355b73';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(bx-6,by);ctx.quadraticCurveTo(bx-3,by-4-Math.sin(s.clock*.01+i)*2,bx,by);ctx.quadraticCurveTo(bx+3,by-4,bx+6,by);ctx.stroke();}ctx.globalAlpha=1;
}
ctx.globalAlpha=darkness;
for(let i=0;i<150;i++){const sx=((i*97.31-s.yaw*220)%440+440)%440+20,sy=((i*i*7.71-s.pitch*100+s.distance*(i%3+1)*.07)%180+180)%180+30;rect(sx,sy,i%9===0?1.7:1,i%9===0?1.7:1,i%5?'#e0e7f1':'#91b9e5');}
const bodies=[['SUN',-.95,-.23,23,'#ffc668'],['MERCURY',-.56,.12,5,'#a49a8c'],['VENUS',-.25,-.35,10,'#dfb481'],['MOON',.08,.06,18,'#bcc8cf'],['MARS',.48,-.12,13,'#c27555'],['JUPITER',.98,.2,30,'#d6b38f'],['SATURN',1.65,-.3,22,'#d2c692'],['URANUS',2.3,.1,16,'#89cdd0'],['NEPTUNE',-2.2,.3,16,'#4e78ce']];
if(!s.patrolDeparture&&['space','return','reentry'].includes(s.phase))for(const [name,angle,height,r,color] of bodies){
const a=Math.atan2(Math.sin(angle-s.yaw),Math.cos(angle-s.yaw));if(Math.abs(a)>1.5)continue;
const bx=240+a*175,by=115+(height-s.pitch)*100,near=1+.07*Math.sin(s.distance*.001+angle);ellipse(bx,by,r*near,r*near,color);
if(name==='SATURN'){ctx.strokeStyle='#e4d6ac';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(bx,by,r*1.7,r*.36,-.28,0,Math.PI*2);ctx.stroke();}
if(name==='MOON')for(let c=0;c<6;c++)ellipse(bx-9+(c*9)%20,by-9+(c*7)%20,2+c%2,2,'#8795a1');
if(name==='JUPITER')for(let b=-2;b<=2;b++)rect(bx-r*.75,by+b*8,r*1.5,2,'#b58569');
cockpitText(name,bx,by+r+10,5,'#aabfcd');}
ctx.globalAlpha=1;
if(s.phase==='return'||s.phase==='reentry'){
const t=s.phase==='return'?Math.min(1,s.elapsed/7000):1,p=t*t*(3-2*t),radius=s.phase==='reentry'?80+s.elapsed*.045:14+p*65;
const ex=departing?263-p*23:425-p*185,ey=departing?157-p*42:70+p*45;
ctx.save();ctx.translate(ex,ey);ctx.scale(1,(w/480)/(h/300));drawHomeGlobe(radius,locations[0].x+(ROCKET_BASE.x-locations[0].x)*p);
cockpitText('EARTH · HOME',0,-radius-8,7);ctx.restore();
}
if(entry>0){ctx.globalAlpha=entry;rect(0,160,480,45,'#62aebd');for(let i=0;i<14;i++)rect((i*47+s.clock*.02)%480,177+(i%4)*7,22,1,'#c6e8db');ctx.globalAlpha=1;}
if(s.phase==='splash'){rect(0,65,480,105,'#91cde1');rect(0,170,480,40,'#4d9aaa');for(let i=0;i<30;i++)ellipse((i*47)%480,192+Math.sin(s.clock*.005+i)*7,4,8,'#dbf4e4');}
ctx.restore();
// Window ribs, fasteners, instrument deck, screens, switches and flight stick.
for(const x of [24,446]){polygon([[x,29],[x+10,29],[x+(x<200?43:-25),210],[x+(x<200?32:-35),210]],'#26384c');}
rect(28,26,424,12,'#24364b');for(let x=40;x<450;x+=23)rect(x,30,2,2,'#91a7af');
polygon([[58,202],[422,202],[475,300],[5,300]],'#344658');polygon([[72,210],[408,210],[430,264],[50,264]],'#516275');
for(const [x,label,value] of [[81,'ALTITUDE',`${Math.round(launch*120*(1-entry))} KM`],[190,'FLIGHT',s.phase.toUpperCase()],[310,'ENERGY',`${Math.ceil(state.power)}%`]]){
rect(x-8,219,93,33,'#172c3c');rect(x-5,222,87,27,'#203b46');cockpitText(label,x+38,230,5,'#86a7ad');cockpitText(value,x+38,243,8,'#a9e2c6');}
for(let i=0;i<16;i++){rect(54+i*23,271,10,5,i%4===0?'#df8b5d':i%3===0?'#7bc5bd':'#869b9d');rect(57+i*23,267,3,6,'#c6d0c9');}
ellipse(240,281,21,8,'#203144');rect(236,259,8,22,'#1c2c3a');ellipse(240,258,12,4,'#c5c7b6');
rect(358,253,45,13,s.phase==='return'?'#bd7155':'#456576');cockpitText('HOME',380,262,6,'#e4ecd9');
if(s.phase==='return'&&s.elapsed<1500){const press=Math.sin(Math.min(1,s.elapsed/1500)*Math.PI);polygon([[415,300],[431,290],[385,256+press*6],[376,258+press*6]],'#efc698');ellipse(381,257+press*6,5,3,'#f3d3aa');}
cockpitText('SKYSEED  /  EXPLORER ONE',240,18,8,'#b9c8cc');
if(lookUp>0){
  ctx.save();ctx.beginPath();ctx.rect(-2,-302,484,302);ctx.clip();ctx.translate(0,-300);
  drawCabinHatch(s.elapsed,(w/480)/(h/300));ctx.restore();
}
ctx.restore();ctx.restore();return true;
}

const PATROL_FLIGHT_Y=221;
function startPatrol(session){
  session.patrol={wave:1,score:0,shields:3,x:240,clock:0,cooldown:0,immune:0,
    streak:0,bestStreak:0,pointer:null,target:240,bursts:[]};
  loadPatrolWave(session.patrol);
  rocketPhase('patrol');
}
function patrolResult(p){
  return `Star Patrol · Score ${p.score} · Best ${state.patrolBest} · Best dive streak ${p.bestStreak}`;
}
function loadPatrolWave(p){
  p.stage=(p.wave-1)%4;
  p.sector=Math.floor((p.wave-1)/4)+1;
  p.speed=Math.min(2,1+(p.sector-1)*.16);
  p.time=0;p.diveIn=3;p.boltIn=4;p.beam=null;p.beamIn=3;p.fireballNext=true;p.held=0;
  p.shots=[];p.bolts=[];p.enemies=[];
  const count=[8,12,10,3][p.stage];
  for(let i=0;i<count;i++){
    const boss=p.stage===3&&i===1;
    const columns=p.stage===1?6:4;
    const homeX=p.stage===3?150+90*i:240+(i%columns-(columns-1)/2)*44;
    p.enemies.push({i,homeX,homeY:boss?55:54+Math.floor(i/columns)*24,
      x:-100,y:-100,boss,hp:boss?5+Math.min(p.sector,5):1,mode:'entry',timer:0});
  }
}
function choosePatrolRoute(explore){
  if(rocketSession?.phase!=='checkpoint')return;
  if(!hasSwimPower()){returnRocket();return;}
  keys.clear();
  if(explore)rocketPhase('space');
  else {rocketSession.patrol.wave++;loadPatrolWave(rocketSession.patrol);rocketPhase('patrol');}
  canvas.focus({preventScroll:true});
}
function initPatrolInput(){
  $('#patrolNext').onclick=()=>choosePatrolRoute(false);
  $('#patrolExplore').onclick=()=>choosePatrolRoute(true);
  function steer(e){
    const p=rocketSession?.patrol;
    if(rocketSession?.phase!=='patrol'||p.pointer!==e.pointerId)return;
    const bounds=canvas.getBoundingClientRect();
    p.target=(e.clientX-bounds.left)*480/bounds.width;
    e.preventDefault();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(rocketSession?.phase!=='patrol'||!e.isPrimary||document.querySelector('dialog[open]'))return;
    rocketSession.patrol.pointer=e.pointerId;canvas.setPointerCapture(e.pointerId);steer(e);
  });
  canvas.addEventListener('pointermove',steer);
  function release(e){
    const p=rocketSession?.patrol;
    if(p&&p.pointer===e.pointerId)p.pointer=null;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  window.addEventListener('blur',()=>{if(rocketSession?.patrol)rocketSession.patrol.pointer=null;});
}
function patrolPoints(p,value){
  p.score+=value;
  if(p.score>state.patrolBest){state.patrolBest=p.score;save();}
}
function patrolHit(p){
  if(p.immune>0)return;
  p.shields--;p.immune=1.65;p.streak=0;
  if(!p.shields)returnRocket();
}
function movePatrolDrone(p,e,dt){
  const t=p.time-e.i*.13;
  const home=e.homeX+Math.sin(p.time*1.4)*14;
  if(p.stage===2){
    const a=Math.max(0,t)*1.25;
    e.x=t<0?-100:240+Math.sin(a-1.57)*166;e.y=88+Math.sin(2*a)*41;
    // Tangent to the figure eight, in playfield coordinates.
    e.tangentX=166*Math.cos(a-1.57);e.tangentY=82*Math.cos(2*a);
    return;
  }
  if(e.mode==='entry'){
    const f=Math.min(1,Math.max(0,(t-(e.entryAt||0))/1.45)),side=e.i%2?1:-1;
    e.x=home+side*(1-f)*(340+65*Math.sin(f*Math.PI*2));
    e.y=e.homeY+(1-f)*75*Math.sin(f*Math.PI*2);
    if(f===1)e.mode='formation';
  }else if(e.mode==='formation'){e.x=home;e.y=e.homeY;}
  else if(e.mode==='warning'){
    e.timer-=dt;
    if(e.timer<=0){e.mode='dive';e.timer=0;e.fromX=e.x;e.aim=p.x;}
  }else{
    e.timer+=dt*p.speed;
    const f=Math.min(1,e.timer/1.6);
    e.x=e.fromX+(e.aim-e.fromX)*f+Math.sin(f*Math.PI*2)*32;
    e.y=e.homeY+(PATROL_FLIGHT_Y-e.homeY)*f+Math.max(0,e.timer-1.6)*160;
    if(e.y>285){e.mode='entry';e.entryAt=t;}
  }
}
function agePatrolBursts(p,dt){
  for(const burst of p.bursts)burst.age+=dt;
  if(p.bursts.length)p.bursts=p.bursts.filter(b=>b.age<b.life);
}
function advancePatrol(p,dt){
  agePatrolBursts(p,dt);
  p.time+=dt;p.clock+=dt;p.immune=Math.max(0,p.immune-dt);p.cooldown-=dt;
  const dir=Number(keys.has('arrowright')||keys.has('right')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('left')||keys.has('a'));
  p.held=Math.max(0,p.held-dt);
  const travel=p.held>0?0:dt*235;
  p.x+=p.pointer===null?dir*travel:Math.max(-travel,Math.min(travel,p.target-p.x));
  p.x=Math.max(13,Math.min(467,p.x));
  if((p.pointer!==null||keys.has(' '))&&p.cooldown<=0){
    p.shots.push({x:p.x,y:PATROL_FLIGHT_Y-14});p.cooldown=.18;
  }
  for(const e of p.enemies)movePatrolDrone(p,e,dt);
  const formation=p.enemies.filter(e=>e.mode==='formation');
  p.diveIn-=dt;p.boltIn-=dt;
  if(p.diveIn<=0&&formation.length){
    const escorts=formation.filter(e=>!e.boss);
    for(let i=0;i<(p.stage===1?2:1)&&escorts.length;i++){
      const [e]=escorts.splice(Math.floor(Math.random()*escorts.length),1);
      e.mode='warning';e.timer=ageLevel==='9-10'?.85:.55;
    }
    p.diveIn=2.4/p.speed;
  }
  if(p.stage!==0&&p.boltIn<=0&&formation.length){
    const escorts=formation.filter(e=>!e.boss);
    if(escorts.length){const e=escorts[Math.floor(Math.random()*escorts.length)];p.bolts.push({x:e.x,y:e.y+8});}
    p.boltIn=(ageLevel==='9-10'?2.1:1.45)/p.speed;
  }
  p.beamIn-=dt;
  const flagship=formation.find(e=>e.boss);
  if(p.beamIn<=0&&flagship){
    if(p.fireballNext){
      const y=flagship.y+14,heading=Math.atan2(PATROL_FLIGHT_Y-y,p.x-flagship.x);
      p.bolts.push({x:flagship.x,y,fireball:true,vx:Math.cos(heading)*100,vy:Math.sin(heading)*100});
    }else p.beam={x:p.x,time:0};
    p.fireballNext=!p.fireballNext;
    p.beamIn=4/p.speed;
  }
  if(p.beam){
    p.beam.time+=dt;
    if(p.beam.time>=1&&p.immune<=0&&Math.abs(p.x-p.beam.x)<13){p.held=.4;patrolHit(p);}
    if(p.beam.time>=1.5)p.beam=null;
  }
  for(const bolt of p.bolts){
    bolt.x+=dt*(bolt.vx??0)*p.speed;
    bolt.y+=dt*(bolt.vy??86)*p.speed;
    const hit=bolt.fireball?Math.hypot(bolt.x-p.x,bolt.y-PATROL_FLIGHT_Y)<19:
      Math.abs(bolt.x-p.x)<9&&Math.abs(bolt.y-PATROL_FLIGHT_Y)<12;
    if(hit){bolt.y=320;patrolHit(p);}
  }
  p.bolts=p.bolts.filter(b=>b.y<300);
  for(const e of p.enemies){
    if(e.mode==='dive'&&Math.hypot(e.x-p.x,e.y-PATROL_FLIGHT_Y)<15)patrolHit(p);
  }
  if(rocketSession.phase!=='patrol')return;
  for(const shot of p.shots){
    shot.y-=dt*280;
    const e=p.enemies.find(e=>e.hp>0&&Math.abs(e.x-shot.x)<(e.boss?22:10)&&Math.abs(e.y-shot.y)<(e.boss?12:9));
    if(!e)continue;
    shot.y=-30;e.hp--;
    const destroyed=e.hp===0;
    p.bursts.push({x:e.x,y:e.y,age:0,seed:Math.random()*Math.PI*2,
      scale:destroyed?(e.boss?1.9:1):.48,life:destroyed?(e.boss?.95:.6):.24,
      color:p.stage===2?'#ffca71':e.boss?'#e891b3':e.i%2?'#bb8be8':'#68daba'});
    if(e.hp===0){
      p.streak=e.mode==='dive'?p.streak+1:0;p.bestStreak=Math.max(p.bestStreak,p.streak);
      patrolPoints(p,(e.boss?1000:e.mode==='dive'?200:100)+(p.streak&&p.streak%3===0?300:0));
      if(e.boss)p.beam=null;
    }
  }

  p.enemies=p.enemies.filter(e=>e.hp>0);p.shots=p.shots.filter(s=>s.y>20);
  if(!p.enemies.length||p.stage===2&&p.time>=10){
    if(p.stage===2&&!p.enemies.length)patrolPoints(p,500);
    if(p.stage===3){p.pointer=null;rocketPhase('checkpoint');}
    else {p.wave++;loadPatrolWave(p);}
  }
}
function drawPatrolBurst(b,aspect){
  const t=b.age/b.life,fade=1-t,spread=1-fade*fade;
  ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.scale,b.scale*aspect);
  ctx.globalAlpha=.75*fade*fade;ctx.strokeStyle='#ffe5a0';ctx.lineWidth=1.5*fade+.35;
  ctx.beginPath();ctx.arc(0,0,3+21*spread,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<9;i++){
    const angle=b.seed+i*2.4,r=(8+(i*7%17))*spread;
    ctx.save();ctx.rotate(angle);
    ctx.globalAlpha=fade;
    polygon([[r*.65,0],[r,-1.2*fade],[r+3,0],[r,1.2*fade]],i%3?'#ffc868':'#fff1ad');
    if(i%2===0){
      ctx.translate(r*1.17,0);ctx.rotate(b.seed+t*(i+2));
      polygon([[-2,-1],[1,-1.8],[2,1],[-1,1.5]],b.color);
    }
    ctx.restore();
  }
  // Offset fire pockets cool from white to amber and break apart around the core.
  for(let i=0;i<5;i++){
    const angle=b.seed+i*Math.PI*2/5,r=spread*(4+i%3);
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
    ctx.globalAlpha=fade*.9;
    ellipse(x,y,fade*(4+i%3)+.2,fade*4+.2,'#f17b42');
    ellipse(x*.8,y*.8,fade*3+.1,fade*2.8+.1,'#ffce68');
  }
  ctx.globalAlpha=fade*fade;ellipse(0,0,5*fade,4*fade,'#fff4cd');
  ctx.restore();
}
function returnEase(time,start,end){
  const t=Math.max(0,Math.min(1,(time-start)/(end-start)));
  return t*t*(3-2*t);
}
function drawFlagshipBeam(ship,beam,aspect){
  const muzzleY=ship.y+12*aspect;
  const endY=300;
  const reach=(endY-muzzleY)/(PATROL_FLIGHT_Y-muzzleY);
  const endX=ship.x+(beam.x-ship.x)*reach;
  const active=beam.time>=1;
  const pulse=active?1+.07*Math.sin(beam.time*36):beam.time;
  function ray(muzzleWidth,targetWidth,color){
    const endWidth=muzzleWidth+(targetWidth-muzzleWidth)*reach;
    polygon([[ship.x-muzzleWidth,muzzleY],[ship.x+muzzleWidth,muzzleY],
      [endX+endWidth,endY],[endX-endWidth,endY]],color);
  }
  ray(3,13,active?'#51dfed50':'#64d6de20');
  if(active)ray(2,7*pulse,'#56eceeaa');
  ray(.7,active?3*pulse:1,active?'#e3ffff':'#84dfdf99');
  const flare=active?5*pulse:1.5+2.5*pulse;
  ellipse(ship.x,muzzleY,flare*1.7,flare*aspect,'#69effc70');
  ellipse(ship.x,muzzleY,flare,.55*flare*aspect,'#efffff');
}
function drawPatrol(p,departureTime=null){
  const aspect=(WORLD.viewWidth/480)/(WORLD.viewHeight/300);
  function label(text,x,y,size,color){
    ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
    cockpitText(text,0,0,size,color);ctx.restore();
  }
  const departing=departureTime!==null;
  const overlay=departing?1-returnEase(departureTime,0,350):1;
  const clock=p.clock+(departureTime||0)/1000;
  const sky=ctx.createLinearGradient(0,0,0,300);
  sky.addColorStop(0,'#11132e');sky.addColorStop(.68,'#142c4a');sky.addColorStop(1,'#205372');
  rect(0,0,480,300,sky);
  for(let i=1;i<=104;i++){
    const y=(i*71+clock*(8+i%4*6))%300;
    rect((i*137+i*i*3)%480,y,i%6===0?1.4:.7,1+i%3*.45,i%4===0?'#b7ecea':'#68849e');
  }
  ellipse(202,470,342,204,'#60d2df');ellipse(202,476,342,204,'#397aab');
  ellipse(202,489,342,211,'#27537f');
  if(overlay>0){
    ctx.save();ctx.globalAlpha=overlay;
    if(p.beam){
      const flagship=p.enemies.find(e=>e.boss);
      if(flagship)drawFlagshipBeam(flagship,p.beam,aspect);
    }
    if(p.stage===2){
      // Paint the tails first so a crossing plume cannot cover another comet's head.
      for(const e of p.enemies){
        if(e.x<0)continue;
        const heading=Math.atan2(-e.tangentY/aspect,-e.tangentX);
        ctx.save();ctx.translate(e.x,e.y);ctx.scale(1,aspect);ctx.rotate(heading);
        ctx.translate(2,0);ctx.scale(.52,.59);
        drawDragonFlame(180+(p.clock*1000+e.i*139)%650,.88,56,heading);
        ctx.restore();
      }
    }
    for(const e of p.enemies){
      ctx.save();ctx.translate(e.x,e.y);ctx.scale(1,aspect);
      if(e.boss)ctx.scale(2.1,1.6);
      if(p.stage===2){
        polygon([[-5,-2],[-2,-5],[3,-4],[5,0],[3,4],[-2,5],[-5,2]],'#d98d54');
        ellipse(-.5,-.5,3.7,3.2,'#ffdb90');ellipse(-1,-1.6,1.8,1.2,'#fff4d0');
      }else{
        const color=e.mode==='warning'?'#fff3ac':e.boss?'#e891b3':e.i%2?'#bb8be8':'#68daba';
        polygon([[-11,-6],[-6,-3],[-3,0],[0,-6],[3,0],[6,-3],[11,-6],[9,4],[4,5],[0,9],[-4,5],[-9,4]],color);
        rect(-3,0,6,3,'#29374c');rect(-2,0,4,1,'#ffeeb1');
      }
      ctx.restore();
    }
    for(const b of p.bolts){
      if(!b.fireball){ellipse(b.x,b.y,2,4,'#ff987e');continue;}
      const speed=Math.hypot(b.vx,b.vy),dx=b.vx/speed,dy=b.vy/speed;
      const flicker=Math.sin(clock*35)*2;
      ellipse(b.x-dx*17,b.y-dy*17,9+flicker,9+flicker,'#fb582e55');
      ellipse(b.x-dx*8,b.y-dy*8,11,11,'#fb582ea0');
      ellipse(b.x,b.y,12,12,'#fa6539');
      ellipse(b.x+dx*2,b.y+dy*2,9,9,'#ffb544');
      ellipse(b.x+dx*4,b.y+dy*4,5,5,'#fff0a5');
    }
    for(const s of p.shots){rect(s.x-2,s.y,4,8,'#72e9f666');rect(s.x-.75,s.y,1.5,7,'#d3fff2');}
    for(const burst of p.bursts)drawPatrolBurst(burst,aspect);
    ctx.restore();
  }
  ctx.save();ctx.globalAlpha=overlay;
  rect(0,0,480,22,'#101a30');
  label('SCORE '+p.score,55,14,11);label('BEST '+state.patrolBest,165,14,11,'#ffd58d');
  label('WAVE '+p.wave,310,14,11);label('SHIELDS '+p.shields+'/3',422,14,11,'#91edd4');
  if(p.time<2||rocketSession.phase==='checkpoint'){
    const title=rocketSession.phase==='checkpoint'?'SECTOR CLEAR':['SCOUT FLIGHT','CROSSFIRE','COMET RUN','FLAGSHIP'][p.stage];
    label('MOONSTONE STAR PATROL',240,137,7,'#95cbd1');label(title,240,154,15,'#ffdf9b');
  }
  ctx.restore();
  const dive=departing?returnEase(departureTime,0,1050):0;
  const track=departing?returnEase(departureTime,860,1960):0;
  const push=departing?returnEase(departureTime,970,2400):0;
  const side=p.x<240?1:-1;
  const distantX=p.x+(240-p.x)*.46+side*27;
  const x=(p.x+(distantX-p.x)*dive)*(1-track)+240*track;
  const y=(PATROL_FLIGHT_Y+38*dive)*(1-track)+150*track;
  // Ease away, then accelerate the camera along the line to the side window.
  const scale=(1-.45*dive)*Math.pow(Math.max(250,220/aspect),push);
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale*aspect);
  ctx.rotate(side*(2.36*dive-.79*track));
  ctx.translate(0,2*track);
  if(!departing&&p.immune>0)ctx.globalAlpha=Math.cos(p.clock*25)>.2?.45:1;
  polygon([[-4,9],[0,18+Math.sin(clock*35)*3],[4,9]],'#ffb666');
  polygon([[-6,1],[-12,11],[-5,9],[0,6],[5,9],[12,11],[6,1]],'#e8755c');
  polygon([[0,-16],[-5,-6],[-5,8],[0,11],[5,8],[5,-6]],'#e9e9da');
  polygon([[0,-16],[-4,-8],[4,-8]],'#e8755c');
  ellipse(0,-2,3,4,'#36738b');rect(-3,7,6,3,'#596c82');
  if(departing){
    const reveal=returnEase(departureTime,1200,1580);
    ctx.beginPath();ctx.ellipse(0,-2,Math.max(.001,2.65*reveal),Math.max(.001,3.55*reveal),0,0,Math.PI*2);
  }
  ctx.restore();

}
