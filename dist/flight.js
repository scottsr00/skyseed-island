'use strict';
// Driftwood Isle. Distances are world pixels, time steps are in milliseconds.
const PLANE_DOCK={x:705,y:1410,islandId:'driftwood-isle'};
const PLANE_BERTH={x:755,y:1410,heading:0};
const FLIGHT_SCHOOL={x:705,y:1272};
const PLANE_LIFTOFF=120, PLANE_COCKPIT_FT=10, PLANE_REBUILD_MS=12000;
const PLANE_WAKE_MS=1550, PLANE_WAKE_STEP=32;
let planeSession=null, planeRepair=0, flightLesson=null;

// Each row contains a prompt, the answer, two alternatives and an explanation.
const FLIGHT_LESSONS={
'5-6':[
  ['Who flies the plane?','A pilot','A baker','A painter','The pilot steers the plane.'],
  ['What falls from a rain cloud?','Water drops','Leaves','Sand','Rain is made of drops of water.'],
  ['What sticks out on both sides of a plane to help it fly?','Wings','Shoes','Doors','Air moving around the wings helps lift the plane.'],
  ['What makes a flag flap?','Wind','Sunshine','Fog','Wind is moving air.'],
  ['Where can our floatplane land?','On water','In a tree','On a cloud','Its floats sit on water like little boats.'],
  ['What might you see after rain when the sun comes out?','A rainbow','A new moon every time','A snowman every time','Sunlight shines through raindrops and spreads out into colors.']
],
'7-8':[
  ['Which instrument helps you find north?','Compass','Clock','Thermometer','A compass shows directions like north and south.'],
  ['Which weather makes the shore hard to see?','Fog','A light breeze','Clear skies','Fog is a cloud close to the ground.'],
  ['What part spins at the front of this plane?','Propeller','Tail','Wing','The propeller pushes air backward to pull the plane forward.'],
  ['Which tells you how much rain fell?','Rain gauge','Windsock','Clock','A rain gauge catches and measures rain.'],
  ['What happens to altitude when you climb?','It goes up','It goes down','It stays the same','Altitude is how high you are.'],
  ['What do you hear after lightning flashes nearby?','Thunder','An echo of sunlight','A rainbow','Lightning heats the air quickly. The expanding air makes thunder.']
],
'9-10':[
  ['What keeps our plane floating when the engine is off?','Two hollow floats','Its propeller','Its wings','The floats push water aside, just like little boats.'],
  ['What is fog?','A cloud near the ground','Smoke from the ocean','A shadow from a cloud','Tiny drops of water in the air can hide the shore.'],
  ['What is the upward force on a wing called?','Lift','Drag','Weight','As air flows past a wing, it can push the wing upward.'],
  ['A windsock stretches out toward the east. Where is the wind coming from?','West','East','North','The wind blows into the wide end and points the tail downwind.'],
  ['What makes a spinning propeller pull the plane forward?','It pushes air backward','It pushes water down','It pulls on the clouds','The forward push is called thrust.'],
  ['Which weather instrument measures temperature?','A thermometer','A compass','A rain gauge','A thermometer tells us how warm or cold the air is.'],
  ['Which part of an airplane is the cockpit?','The place where the pilot sits','The end of a wing','The fuel tank','The pilot sees the gauges and steers from the cockpit.'],
  ['What can fall from a cloud as little balls of ice?','Hail','Drizzle','Dew','Hailstones grow inside strong storm clouds.'],
  ['Your plane faces north. You turn a quarter turn to the right. Which way are you going?','East','West','South','The compass directions go north, east, south, west in clockwise order.'],
  ['What is inside a fluffy white cloud?','Tiny drops of water or ice crystals','Only dry air','Bubbles of ocean foam','The droplets and ice scatter sunlight so we can see the cloud.'],
  ['What does the altimeter tell a pilot?','Height','Speed','Fuel left','Altitude tells you how high you are. Our gauge measures height above the sea.'],
  ['Which weather would give the clearest view of an island?','Clear skies and clean air','Thick fog','Heavy rain','Visibility means how far you can see clearly.']
],
'11-12':[
  ['One wing tips down as the other rises. What is this motion called?','Roll','Pitch','Yaw','Ailerons near the wing tips control roll, letting the plane bank into a turn.'],
  ['Warm, moist air rises and cools. What forms cloud droplets?','Condensation','Evaporation','Melting','Water vapor changes into tiny liquid drops as air cools to its dew point.'],
  ['Which force acts against an airplane moving through the air?','Drag','Thrust','Lift','Drag resists motion. The engine provides thrust to overcome it.'],
  ['An eastbound plane flies at 90 knots through the air. A 15-knot tailwind gives what ground speed?','105 knots','75 knots','90 knots','The wind carries the plane along, so add the two speeds.'],
  ['Which control surface changes pitch on a conventional airplane?','Elevator','Rudder','Aileron','The elevator moves the nose up or down. The rudder controls yaw.'],
  ['Which towering cloud produces thunderstorms?','Cumulonimbus','Cirrus','Stratus','Strong rising currents can build a storm cloud many kilometers tall.'],
  ['Your heading changes from 090° to 180°. What turn did you make?','Right from east to south','Left from east to north','Right from north to east','Headings increase clockwise from north, with 90 degrees in a quarter turn.'],
  ['Which instrument tracks changes in air pressure?','Barometer','Anemometer','Hygrometer','A barometer measures pressure. The other two measure wind speed and humidity.'],
  ['What happens to the lift of a wing that exceeds its critical angle of attack?','It drops as the wing stalls','It keeps increasing','It turns into thrust','Airflow separates from the wing. A stall can happen even with the engine running.'],
  ['A wind from the north blows across an eastbound route. Which way will it push the plane?','South','North','West','Winds are named for where they come from. A crosswind can push you off course.'],
  ['In straight, level flight at constant speed, what balances weight?','Lift','Drag','Thrust','Lift balances weight while thrust balances drag.'],
  ['Why does a sea breeze often blow ashore during the day?','Land warms faster than water','The sea heats faster than land','Waves push the air uphill','Warm air rises over land and cooler air from the sea moves in.']
]};
function nearFlightSite(){
  if(planeSession||rocketSession||yachtSession||bajaRace||redlineRace||boating||swimming||surfSession||
     windsurfSession||dragonFlight||wakeboardRide||volleyball||frisbeeGame||voyage||fishingActive||
     shoreRecovery||shoreClimb||beachTransfer||wakeboardCrash||walkingHop||timberStep||diveAnimation)return -1;
  const nearPoint=(p,r)=>p&&Math.hypot(player.x-p.x,player.y-p.y)<r;
  if(nearPoint(FLIGHT_SCHOOL,34))return 115;
  if(nearPoint(PLANE_DOCK,34)||nearPoint(state.parkedPlane?.shore,25))return 116;
  return -1;
}
function planeFuelLabel(){
  return adminMode?'Unlimited gas':Math.ceil(currentProfile().planeFuel)+'% gas';
}
function planePrompt(){
  if(planeRepair)return 'Rebuilding floatplane · '+Math.ceil(planeRepair/1000)+'s';
  if(!adminMode&&!currentProfile().planeFuel)return state.parkedPlane?'E · Tow home to Flight School':'Earn gas at Flight School';
  return 'E · Board floatplane · '+planeFuelLabel();
}
function showFlightLesson(){
  const lessons=FLIGHT_LESSONS[ageLevel], index=state.flightIndex;
  const [prompt,answer,second,third]=lessons[index];
  const options=[answer,second,third], rotation=(index*2+1)%3;
  flightLesson={index,answered:false};
  $('#flightProgress').textContent='Ages '+ageLevel+' · Lesson '+(index+1)+' of '+lessons.length+' · '+planeFuelLabel();
  $('#flightQuestion').textContent=prompt;
  $('#flightFeedback').textContent='Earn 20% gas and 50 energy for each correct answer.';
  $('#flightNext').hidden=true;
  for(let i=0;i<3;i++){
    const button=$('#flightChoice'+i), choice=(i+rotation)%3;
    button.disabled=false;
    button.textContent=options[choice];
    button.onclick=()=>answerFlightLesson(choice);
  }
}
function answerFlightLesson(choice){
  if(!$('#flightSchool').open||!flightLesson||flightLesson.answered)return;
  if(choice!==0){$('#flightFeedback').textContent='Give it another try.';return;}
  flightLesson.answered=true;
  const lessons=FLIGHT_LESSONS[ageLevel], profile=currentProfile();
  state.flightIndex=(flightLesson.index+1)%lessons.length;
  profile.planeFuel=Math.min(100,profile.planeFuel+20);
  restorePower();update();
  for(let i=0;i<3;i++)$('#flightChoice'+i).disabled=true;
  $('#flightFeedback').textContent='Correct! '+lessons[flightLesson.index][4]+' · '+planeFuelLabel();
  $('#flightNext').hidden=false;$('#flightNext').focus();
}
function initFlight(){
  $('#flightNext').onclick=()=>{if(flightLesson?.answered){showFlightLesson();$('#flightChoice0').focus();}};
  $('#planeExit').onclick=stepFromPlane;
  $('#planeHome').onclick=()=>returnPlane('Back at Driftwood Isle.');
}
function useFlightSite(){
  const site=nearFlightSite();
  if(site<0||document.querySelector('dialog[open]'))return;
  closeMapPanel();keys.clear();
  if(site===115){showFlightLesson();$('#flightSchool').showModal();return;}
  if(planeRepair){toast(planePrompt());return;}
  if(!adminMode&&!currentProfile().planeFuel){
    if(state.parkedPlane)returnPlane('Towed to Driftwood. Earn gas at Flight School.');
    else toast('Visit Flight School just north of this dock to earn gas.');
    return;
  }
  if(!requireActivityPower())return;
  const parked=state.parkedPlane, here=parked&&Math.hypot(player.x-parked.shore.x,player.y-parked.shore.y)<25;
  const berth=here?parked:PLANE_BERTH;
  if(!boatPoseClear(berth.x,berth.y,berth.heading,'plane')){toast('Move the boat away from the floatplane berth first.');return;}
  planeSession={phase:'taxi',speed:0,heading:berth.heading,alt:0,bank:0,climb:0,throttle:0,time:0,
    propPower:0,wakeClock:0,trail:[]};
  state.parkedPlane=null;
  player.x=berth.x;player.y=berth.y;
  $('.map-stage').setAttribute('data-plane','active');
  $('#planeControls').hidden=false;
  canvas.focus({preventScroll:true});updatePlaneControls();save();
}
function resetFlight(){
  planeSession=null;planeRepair=0;flightLesson=null;
  if($('#flightSchool').open)$('#flightSchool').close();
  $('.map-stage').setAttribute('data-plane','');
  $('#planeControls').hidden=true;
}
function returnPlane(message){
  const crashed=planeSession?.phase==='crash';
  resetFlight();keys.clear();state.parkedPlane=null;
  if(crashed)planeRepair=PLANE_REBUILD_MS;
  player.x=PLANE_DOCK.x;player.y=PLANE_DOCK.y;
  update();toast(message);canvas.focus({preventScroll:true});
}
function planeHint(text){
  planeSession.hint=text;
  planeSession.hintUntil=planeSession.time+2100;
  updatePlaneControls();
}
function stepFromPlane(){
  const p=planeSession;
  if(p?.phase!=='taxi')return;
  if(Math.abs(p.speed)>24){planeHint('Slow below 25 to step ashore.');return;}
  if(Math.hypot(player.x-PLANE_DOCK.x,player.y-PLANE_DOCK.y)<68){returnPlane('Floatplane secured at Driftwood Isle.');return;}
  const pier=activePiers().find(b=>Math.hypot(player.x-b.dock.x,player.y-b.dock.y)<60);
  const shore=pier?{x:pier.dock.x,y:pier.dock.y}:nearbyBoatShore();
  if(!shore||!canWalkOnGround(shore.x,shore.y)){planeHint('Taxi closer to a pier or a clear beach.');return;}
  state.parkedPlane={x:player.x,y:player.y,heading:p.heading,shore};
  player.x=shore.x;player.y=shore.y;
  resetFlight();keys.clear();
  const islandId=pier?.dock.islandId||boatIslands.find((_,i)=>inside(shore.x,shore.y,islandPolys[locations.length+i]))?.id;
  if(islandId&&!state.boatIslandsVisited.includes(islandId))state.boatIslandsVisited.push(islandId);
  update();toast('Parked! Press E here to board again.');canvas.focus({preventScroll:true});
}
function crashPlane(reason){
  const p=planeSession;
  p.phase='crash';p.time=0;p.reason=reason;
  p.blast=createBoatBlast({x:player.x,y:player.y,heading:p.heading,vessel:'plane'});
  p.blast.elapsed=BOAT_IGNITION_DURATION;
  keys.clear();updatePlaneControls();save();
}
function planeKey(e){
  if(!planeSession||document.querySelector('dialog[open]'))return false;
  const k=e.key.toLowerCase();
  if(k==='tab'||(e.target?.tagName==='BUTTON'&&['enter',' '].includes(k)))return true;
  e.preventDefault();
  if(planeSession.phase==='crash')return true;
  if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e'].includes(k))keys.add(k);
  if(!e.repeat&&k==='x')stepFromPlane();
  if(!e.repeat&&k==='r')returnPlane('Back at Driftwood Isle.');
  return true;
}
function planeAxis(positive,negative,a,b){
  const held=(dir,key)=>Number(keys.has(dir)||keys.has('arrow'+dir)||keys.has(key));
  return held(positive,a)-held(negative,b);
}
function advanceFlight(dt){
  if((!planeRepair&&!planeSession)||document.querySelector('dialog[open]'))return;
  planeRepair=Math.max(0,planeRepair-dt);
  const p=planeSession;
  if(!p)return;
  p.time+=dt;
  if(p.phase==='crash'){
    p.blast.elapsed+=dt;
    if(p.time>=2600)returnPlane('Rescued! The crew will rebuild the plane in 12 seconds.');
    return;
  }
  const seconds=dt/1000, turn=planeAxis('right','left','d','a'), up=planeAxis('up','down','w','s');
  if(!adminMode){
    const profile=currentProfile(), before=profile.planeFuel;
    const load=p.phase==='air'?1:Math.max(up>0?.25:0,Math.abs(p.speed)/PLANE_LIFTOFF);
    profile.planeFuel=Math.max(0,before-load*dt*100/FUEL_TANK_DURATION);
    if(Math.ceil(before)!==Math.ceil(profile.planeFuel))save();
    if(!profile.planeFuel){returnPlane('Out of gas! Rescued at Driftwood Flight School.');return;}
  }
  if(p.phase==='air')advancePlaneAir(p,seconds,turn,up);
  else{
    const {x,y}=player;
    const power=p.phase==='liftoff'||up>0?1:up<0?.32:0;
    p.propPower+=(power-p.propPower)*(1-Math.exp(-dt/260));
    if(p.phase==='taxi')advancePlaneTaxi(p,seconds,turn,up);
    else advancePlaneLiftoff(p,seconds,turn);
    if(p.phase==='taxi'||p.phase==='liftoff')advancePlaneWake(p,dt,x,y);
  }
  updatePlaneControls();
}
function advancePlaneTaxi(p,dt,turn,up){
  const braking=(up&&up*p.speed<0);
  const target=up>0?PLANE_LIFTOFF:up<0?-23:0;
  // Thrust spools up first. As the floats plane over the surface they drag less.
  const acceleration=p.propPower*(6+10*Math.max(0,p.speed)/PLANE_LIFTOFF);
  const step=dt*(braking?48:up>0?acceleration:up<0?13:23);
  p.speed+=Math.max(-step,Math.min(step,target-p.speed));
  const ratio=Math.abs(p.speed)/PLANE_LIFTOFF;
  const heading=p.heading+turn*dt*(1.8-1.15*ratio)*(p.speed<0?-1:1);
  const x=player.x+p.speed*dt*Math.cos(heading),y=player.y+p.speed*dt*Math.sin(heading);
  if(!boatPoseClear(x,y,heading,'plane')){
    if(Math.abs(p.speed)>30){crashPlane('Takeoff collision');return;}
    p.speed=0;planeHint('Blocked · Reverse and steer clear');return;
  }
  player.x=x;player.y=y;p.heading=heading;
  if(p.speed>=PLANE_LIFTOFF){
    p.phase='liftoff';p.hintUntil=0;p.landed=false;
  }
}
function advancePlaneLiftoff(p,dt,turn){
  // Keep the world camera, momentum and wake while the floats clear the water.
  p.heading+=turn*dt*.55;
  player.x+=dt*p.speed*Math.cos(p.heading);
  player.y+=dt*p.speed*Math.sin(p.heading);
  p.climb+=14*dt;
  p.alt+=p.climb*dt;
  if(planeTerrainHit(p)){crashPlane('Takeoff collision');return;}
  if(p.alt>=PLANE_COCKPIT_FT){
    p.phase='air';p.time=0;p.trail=[];p.throttle=.65;p.stall=false;
  }
}
function advancePlaneWake(p,dt,x,y){
  // Sample the path at a fixed rate so high frame rates do not make denser foam.
  const speed=Math.abs(p.speed)/PLANE_LIFTOFF;
  const wash=p.propPower*(1-p.alt/PLANE_COCKPIT_FT);
  const spray=speed*Math.max(0,1-p.alt/2);
  p.wakeClock+=dt;
  while(p.wakeClock>=PLANE_WAKE_STEP){
    p.wakeClock-=PLANE_WAKE_STEP;
    if(wash<.05&&spray<.05)continue;
    const t=1-p.wakeClock/dt, time=p.time-p.wakeClock;
    p.trail.push({x:x+(player.x-x)*t,y:y+(player.y-y)*t,heading:p.heading,time,wash,spray,
      seed:Math.floor(time/PLANE_WAKE_STEP)});
  }
  while(p.trail.length&&p.time-p.trail[0].time>=PLANE_WAKE_MS)p.trail.shift();
}
function advancePlaneAir(p,dt,turn,up){
  p.throttle=Math.max(0,Math.min(1,p.throttle+(Number(keys.has('e'))-Number(keys.has('q')))*dt*.44));
  p.bank+=(turn*.64-p.bank)*(1-Math.exp(-dt*3.6));
  p.heading+=Math.tan(p.bank)*dt*105/Math.max(58,p.speed);
  p.speed+=(35+p.throttle*90-p.speed-p.climb*.28)*(1-Math.exp(-dt*.84));
  p.stall=p.speed<48+10*Math.abs(p.bank);
  const target=p.stall?-31:p.time<1800?21:up>0?26:up<0?(p.speed>105?-29:-12):0;
  p.climb+=(target-p.climb)*(1-Math.exp(-dt*3));
  p.alt=Math.min(270,p.alt+p.climb*dt);
  if(p.alt===270)p.climb=Math.min(0,p.climb);
  player.x+=dt*p.speed*Math.cos(p.heading);player.y+=dt*p.speed*Math.sin(p.heading);
  // Keep the flight inside the chart, even if the pilot keeps turning outward.
  const x=Math.max(WORLD.left+42,Math.min(WORLD.right-42,player.x)),y=Math.max(42,Math.min(WORLD.height-42,player.y));
  if(x!==player.x)p.heading=Math.PI-p.heading;
  if(y!==player.y)p.heading=-p.heading;
  player.x=x;player.y=y;
  if(p.alt<80&&planeTerrainHit(p)){crashPlane('Terrain collision');return;}
  if(p.alt<=0){
    if(p.stall||p.climb<-16||p.speed>105||Math.abs(p.bank)>.38){crashPlane('Hard landing');return;}
    p.phase='taxi';p.speed=Math.min(64,p.speed);p.alt=p.climb=p.bank=p.time=p.propPower=p.wakeClock=0;p.trail=[];
    p.landed=true;p.hintUntil=0;keys.clear();
  }
}
function updatePlaneControls(){
  const p=planeSession, air=p.phase==='air', crash=p.phase==='crash';
  $('#planeExit').hidden=p.phase!=='taxi';$('#planeHome').hidden=crash;
  $('#planeThrottle').hidden=!air;$('#planePad').hidden=crash;
  if(p.phase==='liftoff'){
    $('#planeStatus').textContent='Liftoff · '+Math.floor(p.alt)+' / '+PLANE_COCKPIT_FT+' ft · ← → Steer';
    return;
  }
  const status=crash?p.reason+' · Rescue on the way':air?
    p.stall?'STALL · Hold E to add power':p.climb<0&&p.speed>105?'Too fast · Q to slow down':
    p.alt<30&&p.climb<0?'Level wings · Aim for open water':'↑ Climb · ↓ Descend to land · ← → Bank':
    p.time<p.hintUntil?p.hint:p.landed&&p.time<4000?'Splashdown · Taxi to shore':p.speed>30?'Hold ↑ for takeoff · Keep clear':
    '↑ Accelerate · ↓ Brake / reverse · ← → Steer';
  const text=crash?status:air?status+(WORLD.viewHeight>WORLD.viewWidth?' · Speed '+Math.round(p.speed)+' · Alt '+Math.round(p.alt)+' · '+planeFuelLabel():''):status+'  ·  '+Math.trunc(p.speed)+' / '+PLANE_LIFTOFF+'  ·  '+planeFuelLabel();
  if($('#planeStatus').textContent!==text)$('#planeStatus').textContent=text;
}

function drawFlightSchool(){
  ctx.save();ctx.translate(FLIGHT_SCHOOL.x,FLIGHT_SCHOOL.y);
  rect(-4,0,9,92,'#d6bc82');
  ellipse(1,0,31,6,'#45634466');
  rect(-25,-23,50,25,'#6f4736');rect(-24,-22,48,22,'#ffedbe');
  rect(-22,-18,44,17,'#294455');
  for(const x of [-21,10]){
    rect(x,-17,11,16,'#8ca39c');rect(x+1,-15,9,5,'#bde3db');
    for(let i=0;i<4;i++)rect(x,-8+i*2,11,1,'#587675');
  }
  rect(-7,-14,14,13,'#476c76');rect(-6,-13,12,6,'#9bd8e1');rect(-1,-13,1,6,'#476c76');
  polygon([[-30,-20],[-24,-35],[24,-35],[30,-20]],'#b4453c');
  rect(-24,-35,48,2,'#f29262');rect(-30,-21,60,2,'#713336');
  rect(-24,-31,48,10,'#274957');
  ctx.font='bold 6px monospace';ctx.textAlign='center';ctx.fillStyle='#fff3cd';ctx.fillText('FLIGHT SCHOOL',0,-24);
  rect(19,-50,1,15,'#48595a');
  for(let i=0;i<5;i++)rect(20+3*i,-50+i*.55+Math.sin(frame*.08-i)*.65,3,6-i*.7,i%2?'#ffefce':'#df4732');
  ctx.restore();
}
function drawPlaneWake(p){
  for(const t of p.trail){
    const age=(p.time-t.time)/PLANE_WAKE_MS, fade=1-age;
    const {wash,spray,seed}=t;
    const random=boatBlastRandom(Math.imul(seed,2654435761));
    ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.heading);
    // The propeller pushes a broad, churning patch aft even before the floats move.
    // Water slows as it spreads. Older eddies stay behind when the pilot turns.
    const drift=1-Math.exp(-age*3);
    const aft=6-(16+46*wash)*drift, width=(6+21*drift)*wash;
    if(wash>.05){
      const roll=Math.sin(seed*.48+age*7);
      ctx.globalAlpha=.16*wash*fade;
      ellipse(aft,width*roll*.22,10,width,'#117e99');
      ctx.globalAlpha=.35*wash*fade;
      ellipse(aft-2,width*roll*.3,9,width*.72,'#89e5e9');
      for(let i=0;i<9;i++){
        const phase=random()*Math.PI*2+age*(i%2?6:-6);
        const dx=aft+Math.cos(phase)*8,dy=width*((i-4)*.19+Math.sin(phase)*.27);
        ctx.globalAlpha=wash*fade*(.35+.45*random());
        ellipse(dx,dy,1+random()*4,1+wash*random()*1.8,i%4?'#d2fcff':'#399eb9');
        ellipse(dx-4,dy+2,1,.8,'#ffffff');
      }
    }
    // Twin pressure ridges spread from the pontoons. Detached spray travels
    // outwards and drops back to the surface faster than the foam dissipates.
    if(spray>.05)for(const side of [-1,1]){
      const ripple=random()*2-1;
      const out=side*(11+drift*spray*(32+4*ripple)),back=-8-drift*11;
      ctx.globalAlpha=.75*fade*spray;
      ellipse(back,out,6,3+spray*2,'#88dbdf');
      ellipse(back+1,out+side*2,4+2*ripple,2,'#f1ffff');
      if(age>.42)continue;
      const flight=age/.42, lift=4*flight*(1-flight)*spray*(9+6*ripple);
      ctx.globalAlpha=spray*(1-flight);
      for(let i=0;i<3;i++){
        const dx=back+8+random()*9-flight*(13+6*ripple);
        const dy=out+side*flight*(5+20*random()+7*ripple);
        ellipse(dx-Math.sin(t.heading)*lift,dy-Math.cos(t.heading)*lift,2.2-i*.5,1.4-i*.3,'#f5ffff');
      }
    }
    ctx.restore();
  }
}
function drawFloatplaneWorld(){
  const p=planeSession;
  drawDockSign({x:PLANE_DOCK.x,y:1383},'FLOATPLANE');
  if(p?.phase==='crash'){drawBoatExplosions([p.blast]);return;}
  const {x,y}=p?player:state.parkedPlane||PLANE_BERTH;
  const heading=p?p.heading:state.parkedPlane?.heading||0;
  const lift=p?.phase==='liftoff'?p.alt:0;
  ctx.save();
  if(p?.phase==='taxi'&&p.landed&&p.time<800){
    const t=p.time/800;
    for(const side of [-1,1])for(let i=0;i<20;i++){
      const lateral=side*(10+(18+i%6*3)*t),aft=-(i*1.5+32*t);
      ctx.globalAlpha=1-t;
      ellipse(x+Math.cos(heading)*aft-Math.sin(heading)*lateral,
        y+Math.sin(heading)*aft+Math.cos(heading)*lateral-(i%7+3)*Math.sin(t*Math.PI),2,1.5,'#e0fffa');
    }
  }
  ctx.globalAlpha=1;
  ctx.save();ctx.translate(x+3+lift*.6,y+6+lift*.6);ctx.rotate(heading);
  ctx.globalAlpha=.32-lift*.012;
  polygon([[-22,-2],[-3,-5],[-3,-23],[8,-23],[10,-5],[21,-3],[21,3],[10,5],[8,23],[-3,23],[-3,5],[-22,2]],'#103448');
  ctx.restore();
  ctx.translate(x,y-lift*1.45+Math.sin(frame*.065)*.6);ctx.rotate(heading);
  if(planeRepair){
    ctx.beginPath();ctx.rect(-28,-28,56*(1-planeRepair/PLANE_REBUILD_MS),56);ctx.clip();
  }
  for(const side of [-1,1]){
    ctx.save();ctx.scale(1,side);
    for(const dx of [-9,9])characterLimb([[dx,3],[dx-3,12]],'#344653',1.7);
    polygon([[-17,9],[13,9],[19,11],[13,14],[-14,14]],'#314453');
    rect(-14,10,28,3,'#d7e1d9');rect(-12,11,27,1,'#83969b');
    polygon([[-21,1],[-19,10],[-15,11],[-13,1]],'#b02e2a');
    rect(-19,6,4,2,'#fff1cf');
    polygon([[-4,2],[-3,21],[0,24],[8,24],[10,20],[10,2]],'#344451');
    polygon([[-3,2],[-2,21],[1,23],[7,23],[9,20],[9,2]],'#fff3d7');
    rect(-2,16,11,2,'#df4937');rect(-2,19,11,3,'#c4382b');
    rect(-2,6,2,9,'#d6c7a5');rect(4,4,1,12,'#e7daba');
    ellipse(6,23,1.2,1,side===1?'#53dfa4':'#ff7364');
    ctx.restore();
  }
  polygon([[-22,-2],[6,-6],[16,-5],[20,0],[16,5],[6,6],[-22,2]],'#782e29');
  polygon([[-21,-1],[6,-5],[16,-4],[19,0],[16,4],[6,5],[-21,1]],'#e64731');
  rect(-20,-1,36,2,'#fff5cd');rect(-21,-2,6,3,'#b12e26');
  rect(0,-5,13,10,'#263f50');rect(2,-4,5,8,'#659ca9');rect(9,-4,3,8,'#b4e1de');
  if(p)ellipse(5,0,2.8,2.8,'#844a2d');
  rect(14,-4,3,8,'#ff7953');rect(19,-2,3,4,'#50494a');
  const spin=p?Math.cos(frame*1.27):.78;
  if(p)ellipse(21,0,2,12,'#e2f2f555');
  characterLimb([[21,-12*spin],[21,12*spin]],'#203847',1.7);
  ellipse(22,0,1.7,1.7,'#efbc4f');
  ctx.restore();
  if(planeRepair){
    rect(x-22,y+28,44,5,'#263e42');rect(x-21,y+29,42*(1-planeRepair/PLANE_REBUILD_MS),3,'#ffda78');
    character(x-20+40*(1-planeRepair/PLANE_REBUILD_MS),y+19);
  }
}

// The cockpit and collision checks share the same scenery and world coordinates.
function flightBuildings(){
  return [
    [214,140,27,30,'#cc6244'],[740,405,32,56,'#788e7b','peak'],
    [FLIGHT_SCHOOL.x,FLIGHT_SCHOOL.y,26,32,'#ca4633'],
    [SPACE_MUSEUM.x,SPACE_MUSEUM.y,25,25,'#6688ad'],
    [ROCKET_BASE.x,ROCKET_BASE.y,10,76,'#f9f2dc','rocket'],
    [bajaLand.x,bajaLand.y,22,28,'#e1a04e'],
    ...redlineSites.map(s=>[s.x,s.y,22,26,'#d16840']),
    ...BEACH_DISCOVERIES.map(s=>[s.x,s.y,40,32,s.color])
  ];
}
function flightTimbers(){
  return [...activePiers(),...activeSharkBridges()].map(({x,y,w,h})=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
}
function planeTerrainHit(p){
  const {x,y}=player;
  if((p.phase==='liftoff'||p.alt<8)&&!boatPoseClear(x,y,p.heading,'plane'))return true;
  if(p.alt<20&&boatObstacles('plane').some(poly=>boatPolygonsOverlap(boatHull(x,y,p.heading,'plane'),poly)))return true;
  if(p.alt<36)for(const tree of burnableTrees.values()){
    if(p.alt<tree.scale*28+6&&Math.hypot(x-tree.x,y-tree.y)<21)return true;
  }
  return flightBuildings().some(([bx,by,r,h])=>p.alt<h+4&&Math.hypot(x-bx,y-by)<r+13);
}
// Clip horizontal faces against the near plane before perspective division.
function flightFace(points,height,color,view){
  const near=6, face=[];
  let prev=view.relative(...points[points.length-1]);
  for(const point of points){
    const next=view.relative(...point);
    if((prev[1]<near)!==(next[1]<near)){
      const t=(near-prev[1])/(next[1]-prev[1]);
      face.push(view.project(prev[0]+t*(next[0]-prev[0]),near,height));
    }
    if(next[1]>=near)face.push(view.project(next[0],next[1],height));
    prev=next;
  }
  if(face.length>2)polygon(face,color);
}
function drawFlightSky(p,v){
  const r=v.span;
  // A long gradient on both sides of the horizon leaves room for steep banks.
  const gradient=ctx.createLinearGradient(0,-r*.5,0,r*.5);
  if(gradient){
    for(const [offset,color] of [[0,'#2663ad'],[.25,'#4da5da'],[.48,'#b2e2ef'],[.499,'#ffefc7'],[.5,'#719fbb'],[.59,'#308dba'],[.74,'#127fb0'],[1,'#16699c']])gradient.addColorStop(offset,color);
  }
  rect(-r,-r,2*r,2*r,gradient||'#5fadd6');
  const sun=Math.tan(.39-p.heading)*v.f;
  if(Math.cos(.39-p.heading)>0){
    for(const [radius,color] of [[49,'#ffedac21'],[33,'#fff7b437'],[19,'#fff6b47a'],[14,'#fff9dd']])ellipse(sun,-63,radius,radius,color);
  }
  // World-anchored patches of short wind streaks give visual speed close to the surface.
  const cell=42, ix=Math.floor(player.x/cell),iy=Math.floor(player.y/cell);
  for(let a=ix-19;a<=ix+19;a++)for(let b=iy-19;b<=iy+19;b++){
    const seed=Math.imul(a,173171)^Math.imul(b,576689),x=a*cell+(seed&31),y=b*cell+((seed>>6)&31);
    const [u,z]=v.relative(x,y);
    if(z<10||Math.abs(u)>z*1.7)continue;
    const [sx,sy]=v.project(u,z,0),size=Math.min(15,v.f/z*6);
    if(sy>r||sy<3)continue;
    const glint=Math.abs(sx-sun)<15+sy*.55&&Math.cos(.39-p.heading)>0;
    rect(sx,sy,size,.5+size*.06,glint?'#fff1b7a6':seed&256?'#7be5e78a':'#c1f5f990');
    if(size>4)rect(sx+3,sy+2,size*.5,.8,'#bff6ef88');
  }
}
function drawFlightCoasts(v){
  islandPolys.forEach((poly,i)=>{
    const l=allIslands[i];
    const ring=scale=>poly.map(([x,y])=>[l.x+(x-l.x)*scale,l.y+(y-l.y)*scale]);
    if(!l.mainland){
      flightFace(ring(1.18),0,'#36bbca',v);
      flightFace(ring(1.09),0,'#72ded2',v);
      flightFace(ring(1.035),0,'#d2f4e1',v);
    }
    flightFace(poly,0,'#eed095',v);
    if(l.mainland)return;
    flightFace(ring(.92),2,'#cfb479',v);
    flightFace(ring(.9),4,l.color||'#86b366',v);
    if(l.biome==='lagoon'||i===1){
      const pond=ring(.22).map(([x,y])=>[x-22,y+12]);
      flightFace(pond,4,'#54babe',v);
    }
  });
  for(const pier of flightTimbers())flightFace(pier,3,'#b88652',v);
}
function flightCloud(seed){
  const lumps=[[-39,-7,22,12],[-15,-16,28,21],[10,-27,27,27],[34,-11,23,17],[48,-5,18,10]];
  ctx.scale((seed%2?1:-1)*(.72+seed%7*.13),.6+seed%5*.15);
  for(const [x,y,rx,ry] of lumps)ellipse(x,y,rx,ry,'#c3deec');
  ellipse(3,-4,53,12,'#c3deec');
  for(const [x,y,rx,ry] of lumps)ellipse(x-1,y-5,rx-2,ry-3,'#fffdf0');
  ellipse(3,-10,49,9,'#fffdf0');
}
function flightSprite(kind,r,h,color){
  if(kind==='cloud'){flightCloud(r);return;}
  ellipse(2,0,r*1.18,Math.max(1,r*.23),'#203f4840');
  if(kind==='boat'){
    polygon([[-r,-7],[r,-7],[r*.65,0],[-r*.72,0]],'#fdf5d7');
    rect(-r*.5,-13,r,6,'#344d5a');rect(-r*.58,-15,r*1.16,3,'#fff4d8');
    rect(-r*.8,-5,r*1.6,2,'#d6573b');return;
  }
  if(kind==='rocket'){
    rect(-7,-h+13,14,h-13,color);rect(3,-h+13,4,h-13,'#b6c6ca');
    polygon([[-8,-h+14],[0,-h],[8,-h+14]],'#db5638');
    ellipse(0,25-h,4,4,'#304d62');rect(-9,-17,18,8,'#cb4e33');return;
  }
  if(kind==='peak'||kind==='pine'){
    if(kind==='pine')rect(-2,-11,4,11,'#6e5038');
    for(let j=0;j<(kind==='pine'?3:1);j++){
      const base=kind==='pine'?-4-j*h*.22:0,top=kind==='pine'?base-h*.49:-h;
      polygon([[-r,base],[0,top],[r,base]],color);
      polygon([[0,top],[r,base],[1,base]],'#23484166');r*=.8;
    }
    return;
  }
  if(kind==='palm'){
    characterLimb([[0,0],[3,-h*.55],[0,-h]],'#7e5d37',3);
    for(const side of [-1,1])for(const j of [0,1]){
      polygon([[0,-h],[side*8,-h-7+j*8],[side*16,-h+3+j*6],[side*8,-h-2+j*7]],j?'#286d4c':'#60a448');
    }
    return;
  }
  if(kind==='tree'){
    rect(-2,-h,4,h,'#654b32');ellipse(0,-h*.7,r,r,'#356c42');ellipse(-3,-h*.8,r*.87,r*.84,'#609b47');return;
  }
  rect(-r,-h*.65,r*2,h*.65,'#fff0c4');rect(0,-h*.65,r,h*.65,'#d7b37a');
  polygon([[-r-3,-h*.57],[-r*.6,-h],[r*.6,-h],[r+3,-h*.57]],color);
  rect(-r,-h*.57,r*2,2,'#874634');rect(-4,-h*.41,8,h*.41,'#395c69');
  for(const x of [-r*.72,r*.5])rect(x,-h*.41,6,6,'#6893ac');
}
function drawFlightObjects(p,v){
  const objects=[];
  function add(x,y,alt,kind,r,h,color){
    const [u,z]=v.relative(x,y);
    if(z<=8||z>3400||Math.abs(u)>z*1.8+r)return;
    const [sx,sy]=v.project(u,z,alt),scale=v.f/z;
    if(sy-h*scale>v.span||sy<-v.span)return;
    objects.push({sx,sy,z,scale,kind,r,h,color});
  }
  for(const t of burnableTrees.values()){
    if(t.burnAge===null)add(t.x,t.y,4,t.kind==='pine'||t.kind==='palm'?t.kind:'tree',10*t.scale,28*t.scale,'#356b50');
  }
  for(const [x,y,r,h,color,kind] of flightBuildings())add(x,y,4,kind||'house',r,h,color);
  for(const hull of boatObstacles('plane')){
    const center=i=>hull.reduce((sum,pt)=>sum+pt[i],0)/hull.length;
    add(center(0),center(1),0,'boat',Math.hypot(hull[0][0]-hull[1][0],hull[0][1]-hull[1][1])*.45,16);
    flightFace(hull,0,'#edf3d9',v);
  }
  for(let i=0;i<139;i++){
    const x=WORLD.left-1500+i*677%9200,y=-1600+i*1097%4900;
    add(x,y,132+i*79%230,'cloud',i,58);
  }
  objects.sort((a,b)=>b.z-a.z);
  for(const o of objects){
    ctx.save();ctx.translate(o.sx,o.sy);ctx.scale(o.scale,o.scale);
    ctx.globalAlpha*=Math.min(1,(3400-o.z)/1500,o.kind==='cloud'?o.z/145:1);
    flightSprite(o.kind,o.r,o.h,o.color);ctx.restore();
  }
}
function drawFlightView(p){
  const w=WORLD.viewWidth,h=WORLD.viewHeight,span=Math.hypot(w,h);
  const f=Math.min(w*.64,h*1.12),c=Math.cos(p.heading),s=Math.sin(p.heading);
  const view={span,f,
    relative:(x,y)=>[-s*(x-player.x)+c*(y-player.y),c*(x-player.x)+s*(y-player.y)],
    project:(u,z,height)=>[u*f/z,(p.alt+5-height)*f/z]
  };
  ctx.save();
  const fade=Math.min(1,p.time/450);
  ctx.save();ctx.translate(w/2,h*.365);ctx.rotate(-p.bank);
  ctx.translate(0,p.climb*f*.006);
  drawFlightSky(p,view);drawFlightCoasts(view);drawFlightObjects(p,view);
  ctx.restore();
  drawPlanePanel(p,w,h);
  if(fade<1)rect(0,0,w,h,'rgba(255,246,211,'+.55*(1-fade)**2+')');
  ctx.restore();
}

function planeDial(x,y,label,value,max,warning=false){
  ctx.save();ctx.translate(x,y);
  for(const [radius,color] of [[31,'#10212a'],[29,'#9eacaa'],[27,'#52656a'],[25,'#132a34']])ellipse(0,0,radius,radius,color);
  for(let i=0;i<=24;i++){
    const a=-2.36+i*4.72/24;
    ctx.save();ctx.rotate(a);rect(0,-23,1,i%4?2:4,i>21?'#ef885e':'#c6d8d1');ctx.restore();
  }
  ctx.save();ctx.rotate(-2.36+value/max*4.72);
  polygon([[-2,4],[0,-21],[2,4]],warning?'#f5492f':'#ffad59');ctx.restore();
  ellipse(0,0,3,3,'#aebab9');ellipse(0,0,1.6,1.6,'#20333c');
  ctx.textAlign='center';ctx.fillStyle='#e6e4cb';ctx.font='bold 5px monospace';ctx.fillText(label,0,-7);
  rect(-13,6,26,12,'#081f27');ctx.fillStyle=warning?'#ff9459':'#abf2cf';ctx.font='bold 10px monospace';ctx.fillText(Math.round(value),0,15);
  ctx.restore();
}
function planeChart(p,x,y){
  ctx.save();ctx.translate(x,y);
  rect(-3,-3,111,40,'#122732');rect(-1,-1,107,36,'#58757b');rect(0,0,105,34,'#125074');
  const point=(x,y)=>[3+(x-WORLD.left)*99/WORLD.width,3+y*28/WORLD.height];
  islandPolys.forEach(poly=>polygon(poly.map(([x,y])=>point(x,y)),'#a7ce83'));
  const [hx,hy]=point(PLANE_DOCK.x,PLANE_DOCK.y);ellipse(hx,hy,2,2,'#ff9749');
  const [px,py]=point(player.x,player.y);ctx.translate(px,py);ctx.rotate(p.heading);
  polygon([[6,0],[-3,-3],[-2,0],[-3,3]],'#fffce3');
  ctx.restore();
}
function drawPlanePanel(p,w,h){
  const scale=Math.min(w/410,h/300),cx=w/2;
  // Braced windscreen, blurred propeller and the red engine cowling.
  for(const sign of [-1,1]){
    ctx.save();ctx.translate(cx,0);ctx.scale(sign,1);
    const edge=w/2;
    characterLimb([[edge*.68,-5],[edge*.91,h-56*scale]],'#142e3a',12);
    characterLimb([[edge*.68,-5],[edge*.91,h-56*scale]],'#577077',7);
    characterLimb([[edge*.685,0],[edge*.91,h-56*scale]],'#92aaac',1.5);
    polygon([[edge*.69,0],[edge,0],[edge,h*.4]],'#edffff15');
    ctx.restore();
  }
  ctx.save();ctx.translate(cx,h);ctx.scale(scale,scale);
  ctx.save();ctx.translate(0,-85);ctx.rotate(p.time*.043);
  for(const side of [-1,1]){
    ctx.rotate(Math.PI);
    polygon([[-2,0],[-9,-78],[-2,-91],[6,-77],[3,0]],'#20384818');
    polygon([[-10,-78],[-3,-91],[6,-78]],'#ffdc892a');
  }
  ctx.restore();
  ellipse(0,-65,80,38,'#763634');ellipse(0,-66,78,35,'#c44636');ellipse(0,-72,65,28,'#ed6140');
  rect(-4,-100,8,19,'#fff1c8');rect(-39,-95,10,2,'#ffb677');
  const side=w/scale/2;
  for(const [dy,color] of [[-7,'#162e39'],[-5,'#a8b6ac'],[-3,'#213b44'],[2,'#45606b'],[4,'#324957']]){
    polygon([[-side,0],[-side,-56+dy],[-197,-76+dy],[-122,-84+dy],[122,-84+dy],[197,-76+dy],[side,-56+dy],[side,0]],color);
  }
  for(const x of [-193,-115,115,193])for(const y of [-63,-13]){
    ellipse(x,y,2,2,'#182d39');ellipse(x,y-1,1,1,'#8a9e9b');
  }
  planeDial(-79,-43,'AIRSPEED',p.speed,140,p.speed>105||p.stall);
  planeDial(79,-43,'ALT FT',p.alt,300);
  const gas=adminMode?100:currentProfile().planeFuel;
  for(const [i,label,val] of [[0,'GAS',gas],[1,'THROTTLE',p.throttle*100],[2,'ENERGY',state.power]]){
    const x=-183,y=-60+i*19;
    ctx.font='bold 7px monospace';ctx.textAlign='left';ctx.fillStyle='#e2e7d3';ctx.fillText(label,x,y);
    ctx.textAlign='right';ctx.fillText(adminMode&&i!==1?'∞':Math.ceil(val)+'%',x+60,y);
    rect(x,y+3,60,5,'#152c33');rect(x+1,y+4,val*.58,3,val<15?'#ff845c':i===1?'#ffcd73':'#84e7c2');
  }
  ctx.save();ctx.translate(121,-58);ctx.scale(.69,.85);planeChart(p,0,0);ctx.restore();
  ctx.font='bold 7px monospace';ctx.textAlign='center';ctx.fillStyle='#fff1c8';
  const bearing=(Math.round(p.heading*180/Math.PI+90)%360+360)%360;
  ctx.fillText(['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8]+'  '+String(bearing).padStart(3,'0')+'°',157,-17);
  // Artificial horizon and rotating yoke.
  ellipse(0,-51,25,25,'#172b37');ellipse(0,-51,22,22,'#9facaa');
  ctx.save();ctx.translate(0,-51);ctx.beginPath();ctx.arc(0,0,20,0,2*Math.PI);ctx.clip();
  rect(-21,-21,42,42,'#5db9d9');ctx.rotate(-p.bank);ctx.translate(0,p.climb*.37);
  rect(-40,0,80,40,'#b87848');rect(-40,-.5,80,1,'#fff5d7');
  for(let j=-2;j<=2;j++)rect(-5,j*6,10,1,'#fef4dd');
  ctx.restore();
  characterLimb([[-15,-51],[-5,-51],[0,-47],[5,-51],[15,-51]],'#1e3540',2.4);
  ctx.translate(0,-8+p.climb*.1);ctx.rotate(p.bank*.7);
  const grip=[[-34,-17],[-34,-6],[-23,0],[23,0],[34,-6],[34,-17]];
  characterLimb(grip,'#11232c',10);characterLimb(grip,'#223844',6);
  ellipse(0,0,13,13,'#102730');ellipse(0,0,9,9,'#a64134');
  polygon([[-7,0],[0,-4],[7,0],[0,-1]],'#fff3cc');
  ctx.restore();
}
