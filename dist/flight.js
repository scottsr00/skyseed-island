'use strict';
// Driftwood Isle. Distances are world pixels, time steps are in milliseconds.
const PLANE_DOCK={x:705,y:1410,islandId:'driftwood-isle'};
const PLANE_BERTH={x:755,y:1410,heading:0};
const FLIGHT_SCHOOL={x:705,y:1272};
const PLANE_LIFTOFF=120, PLANE_COCKPIT_FT=10, PLANE_REBUILD_MS=12000;
const PLANE_CREW_TRIP_MS=3000;
// Crane attachment points in the finished plane's local coordinates, in build order.
const PLANE_PARTS=[
  ['Floats',0,0],['Struts',0,0],['Fuselage',0,0],['Tail',-17,0],
  ['Left wing',3,-14],['Right wing',3,14],['Cockpit',6,0],['Propeller',20,0]
];
const PLANE_WAKE_MS=1550, PLANE_WAKE_STEP=32;
// Tapered outline around both floats, in the boat spray format: [along, half-width].
const PLANE_FLOAT_EDGE=[[19,0],[13,11],[-14,14],[-17,13]];
let planeSession=null, planeRepair=0, planeRepairWake=null, planeWreck=null, flightLesson=null;
// The floatplane after the pilot leaves it moving. It is session-only.
let planeGhost=null;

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
  // A swimmer beside a plane left floating can climb back aboard.
  const parked=state.parkedPlane;
  if(parked?.afloat&&swimming&&!planeSession&&!boating&&!diveAnimation&&!sharkRide&&!shoreClimb&&!shoreRecovery&&!voyage&&!dragonFlight)
    return Math.hypot(player.x-parked.x,player.y-parked.y)<44?116:-1;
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
  if(planeGhost)return 'Floatplane is flying without a pilot';
  if(planeUnderRepair()){
    const crew=planeRepairFrame();
    return crew.phase==='arriving'?'Repair boat approaching':'Fitting '+crew.part.toLowerCase()+' · '+Math.ceil((planeRepair-PLANE_CREW_TRIP_MS)/1000)+'s';
  }
  if(!adminMode&&!currentProfile().planeFuel)return state.parkedPlane?'E · Tow home to Flight School':'Earn gas at Flight School';
  return 'E · Board floatplane · '+planeFuelLabel();
}
function showFlightLesson(){
  const lessons=FLIGHT_LESSONS[ageLevel], index=state.flightIndex;
  const [prompt,answer,second,third]=lessons[index];
  const options=[answer,second,third], rotation=(index*2+1)%3;
  flightLesson={index,answered:false};
  $('#flightProgress').textContent='Ages '+ageLevel+' · Lesson '+(index+1)+' of '+lessons.length+' · '+planeFuelLabel();
  $('#flightQuestion').innerHTML=chat(specialistRequest(true),escapeHTML(prompt));
  $('#flightFeedback').textContent='Earn 20% gas and 20 energy for each correct answer.';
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
  if(choice!==0){specialistRetry(true);return;}
  flightLesson.answered=true;
  const lessons=FLIGHT_LESSONS[ageLevel], profile=currentProfile();
  state.flightIndex=(flightLesson.index+1)%lessons.length;
  profile.planeFuel=Math.min(100,profile.planeFuel+20);
  const progress=recordHelp(specialistRequest(true));restorePower();update();
  for(let i=0;i<3;i++)$('#flightChoice'+i).disabled=true;
  $('#flightFeedback').textContent=progress+' '+lessons[flightLesson.index][4]+' · '+planeFuelLabel();
  $('#flightNext').hidden=false;$('#flightNext').focus();
}
function initFlight(){
  $('#flightNext').onclick=()=>{if(flightLesson?.answered){showFlightLesson();$('#flightChoice0').focus();}};
  $('#planeExit').onclick=$('#mapPlaneExit').onclick=stepFromPlane;
  $('#planeHome').onclick=()=>returnPlane('Back at Driftwood Isle.');
  $('#mapPlaneThrottleUp').onclick=()=>{stepPlaneThrottle(1);canvas.focus({preventScroll:true});};
  $('#mapPlaneThrottleDown').onclick=()=>{stepPlaneThrottle(-1);canvas.focus({preventScroll:true});};
}
// The throttle lever holds its setting on the water and in the air. Space and
// Shift+Space move it a notch; Q and E (or the touch buttons) move it smoothly.
const PLANE_THROTTLE_NOTCH=.25;
function stepPlaneThrottle(direction){
  const p=planeSession;
  if(!p||p.phase==='crash'||p.egress||p.bailout)return;
  const notches=p.throttle/PLANE_THROTTLE_NOTCH;
  const next=direction>0?Math.floor(notches+1e-6)+1:Math.ceil(notches-1e-6)-1;
  p.throttle=Math.max(0,Math.min(1,next*PLANE_THROTTLE_NOTCH));
  updatePlaneControls();
}
function adjustPlaneThrottle(p,seconds){
  p.throttle=Math.max(0,Math.min(1,p.throttle+(Number(keys.has('e'))-Number(keys.has('q')))*seconds*.44));
}
// Taxi and liftoff use the boat HUD; flight and crashes use the full-screen view.
function planeOnWater(p=planeSession){return p?.phase==='taxi'||p?.phase==='liftoff';}
function useFlightSite(){
  const site=nearFlightSite();
  if(site<0||document.querySelector('dialog[open]'))return;
  closeMapPanel();keys.clear();
  if(site===115){offerRequest(specialistRequest(true));return;}
  if(planeGhost){toast('The empty floatplane is still moving. Wait for it to float to a stop.');return;}
  if(planeUnderRepair()){toast(planePrompt());return;}
  if(!adminMode&&!currentProfile().planeFuel){
    if(swimming&&state.parkedPlane?.afloat){waterChute=null;swimming=false;diveAnimation=null;resetSwimMotion();}
    if(state.parkedPlane)returnPlane('Towed to Driftwood. Earn gas at Flight School.');
    else toast('Visit Flight School just north of this dock to earn gas.');
    return;
  }
  if(!requireActivityPower())return;
  const parked=state.parkedPlane, here=parked&&(parked.afloat?swimming:Math.hypot(player.x-parked.shore.x,player.y-parked.shore.y)<25);
  const berth=here?parked:PLANE_BERTH;
  if(!boatPoseClear(berth.x,berth.y,berth.heading,'plane')){toast('Move the boat away from the floatplane berth first.');return;}
  if(swimming){waterChute=null;swimming=false;diveAnimation=null;resetSwimMotion();}
  planeSession={phase:'taxi',speed:0,heading:berth.heading,alt:0,bank:0,climb:0,throttle:0,time:0,
    propPower:0,wakeClock:0,trail:[]};
  state.parkedPlane=null;
  player.x=berth.x;player.y=berth.y;
  $('.map-stage').setAttribute('data-plane','water');
  $('#planeControls').hidden=false;
  canvas.focus({preventScroll:true});updatePlaneControls();save();
  toast('Floatplane ready! Space raises the throttle and Shift+Space lowers it. Full throttle lifts off. Arrows steer; ↓ brakes; X steps ashore; R returns home.');
}
function resetFlight(clearCrew=true){
  planeSession=null;flightLesson=null;
  if(clearCrew){planeRepair=0;planeRepairWake=null;planeWreck=null;planeGhost=null;skydive=null;waterChute=null;resetBeachGust();}
  if($('#flightSchool').open)$('#flightSchool').close();
  $('.map-stage').setAttribute('data-plane','');$('.map-stage').planeMode='';
  $('#planeControls').hidden=true;
  // Callers refresh the boat HUD through update() once the plane is gone.
  for(const id of ['#mapPlaneThrottleUp','#mapPlaneThrottleDown','#mapPlaneExit','#planeThrottleInstrument','#planeChute'])$(id).hidden=true;
}
function returnPlane(message){
  const crashed=planeSession?.phase==='crash';
  resetFlight(false);keys.clear();state.parkedPlane=null;
  if(crashed){
    planeRepair=PLANE_REBUILD_MS+PLANE_CREW_TRIP_MS;
    planeRepairWake={wake:[],bowWake:[]};
  }
  player.x=PLANE_DOCK.x;player.y=PLANE_DOCK.y;
  update();toast(message);canvas.focus({preventScroll:true});
}
function planeHint(text){
  const p=planeSession,repeat=p.hint===text&&p.time<p.hintUntil;
  p.hint=text;
  p.hintUntil=p.time+2100;
  // The boat HUD has no status line, so water hints arrive as toasts, once per hint.
  if(planeOnWater(p)&&!repeat)toast(text);
  updatePlaneControls();
}
// Away from a landing, X idles the engine, opens the cockpit door and the pilot
// climbs onto the wing with open water beyond it, walks to the tip and dives off.
// The plane stays afloat where it stopped.
const PLANE_EGRESS={door:450,climb:1050,walk:1650,dive:1900};
const PLANE_WING_ROOT=[3,8], PLANE_WING_TIP=[3,19];
function planeLocalPoint(p,along,across,x=player.x,y=player.y){
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  return {x:x+along*c-across*s,y:y+along*s+across*c};
}
// The dive lands a little beyond the tip; it must be open, swimmable water.
function planeDiveTarget(p,side){
  const tip=planeLocalPoint(p,PLANE_WING_TIP[0],side*PLANE_WING_TIP[1]);
  const to=planeLocalPoint(p,PLANE_WING_TIP[0],side*(PLANE_WING_TIP[1]+16));
  return openSea(to.x,to.y)&&!swimmingTimberAt(to.x,to.y)?{tip,to}:null;
}
function startPlaneEgress(p){
  if(!hasSwimPower()){planeHint('Too tired to swim · Taxi to a pier or a beach');return;}
  const side=[1,-1].find(s=>planeDiveTarget(p,s));
  if(!side){planeHint('No open water beside the wings · Taxi clear first');return;}
  p.egress={elapsed:0,side};p.throttle=0;keys.clear();
  toast('Engine off · Opening the door…');updatePlaneControls();
}
function advancePlaneEgress(p,dt){
  p.egress.elapsed+=dt;
  if(p.egress.elapsed<PLANE_EGRESS.dive)return;
  // Recheck the water: the plane may have drifted while the pilot climbed out.
  const side=planeDiveTarget(p,p.egress.side)?p.egress.side:-p.egress.side;
  const target=planeDiveTarget(p,side)||planeDiveTarget(p,p.egress.side)||{tip:planeLocalPoint(p,PLANE_WING_TIP[0],side*PLANE_WING_TIP[1]),to:planeLocalPoint(p,PLANE_WING_TIP[0],side*(PLANE_WING_TIP[1]+16))};
  const moving=Math.abs(p.speed)>3||planeAirborne(p);
  if(moving)launchPlaneGhost(p,side);
  else state.parkedPlane={x:player.x,y:player.y,heading:p.heading,shore:null,afloat:true,door:side};
  resetFlight(false);keys.clear();boating=false;state.boatIsland=null;
  player.x=target.tip.x;player.y=target.tip.y;
  beginWaterEntry(target.to,'dive');
  update();save();canvas.focus({preventScroll:true});
  toast(moving?'Splash! The empty floatplane coasts on. Swim to it once it stops and press E to climb aboard.':
    'Splash! The floatplane is floating here. Swim beside it and press E to climb aboard.');
}
// The pilot's pose and spot on the plane during the climb out, in world space.
function planeEgressFrame(p){
  const e=p.egress.elapsed,side=p.egress.side;
  if(e<PLANE_EGRESS.door)return null;
  const smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const crouch=shorePoseFrame([2,9],[1,5],[-1,2],[[3,3],[3,3]],[[0,-1],[0,-1]],[[3,4],[3,4]],[[5,1],[5,1]]);
  let spot,pose;
  if(e<PLANE_EGRESS.climb){
    const t=smooth((e-PLANE_EGRESS.door)/(PLANE_EGRESS.climb-PLANE_EGRESS.door));
    spot=mix([5,0],[PLANE_WING_ROOT[0],side*PLANE_WING_ROOT[1]],t);
    pose=blendShorePose(crouch,standingShorePose(),Math.max(0,t*1.4-.4));
  }else if(e<PLANE_EGRESS.walk){
    const t=(e-PLANE_EGRESS.climb)/(PLANE_EGRESS.walk-PLANE_EGRESS.climb),swing=Math.sin(t*Math.PI*4);
    spot=mix([PLANE_WING_ROOT[0],side*PLANE_WING_ROOT[1]],[PLANE_WING_TIP[0],side*PLANE_WING_TIP[1]],smooth(t));
    pose=shorePoseFrame([0,15.8],[0,8.5],[0,1.5],[[swing*1.5,0],[-swing*1.5,0]],[[swing*3,-1+Math.max(0,swing)],[-swing*3,-1+Math.max(0,-swing)]],[[-swing*2,6],[swing*2,6]],[[-swing*3,3],[swing*3,3]]);
  }else{
    const t=smooth(Math.min(1,(e-PLANE_EGRESS.walk)/(PLANE_EGRESS.dive-PLANE_EGRESS.walk)));
    spot=[PLANE_WING_TIP[0],side*PLANE_WING_TIP[1]];
    pose=blendShorePose(standingShorePose(),airborneExplorerPose('dive',0),t);
  }
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  return {spot,pose,normal:{x:-s*side,y:c*side}};
}
// Where X would put the pilot ashore: the home dock, a pier or a clear beach.
function planeLanding(){
  if(Math.hypot(player.x-PLANE_DOCK.x,player.y-PLANE_DOCK.y)<68)return {home:true};
  const pier=activePiers().find(b=>Math.hypot(player.x-b.dock.x,player.y-b.dock.y)<60);
  const shore=pier?{x:pier.dock.x,y:pier.dock.y}:nearbyBoatShore();
  return shore&&canWalkOnGround(shore.x,shore.y)?{pier,shore}:null;
}
// X leaves the plane at any speed. In the cockpit the pilot bails out to skydive;
// low over the map the pilot drops off; on the water the pilot steps ashore when
// slow beside a landing and otherwise dives off the wing.
function stepFromPlane(){
  const p=planeSession;
  if(!p||p.phase==='crash'||p.egress||p.bailout)return;
  if(planeCockpitView(p)){startPlaneBailout(p);return;}
  if(p.phase!=='taxi'){dropFromPlane(p);return;}
  const landing=Math.abs(p.speed)<=24&&!planeAirborne(p)&&planeLanding();
  if(landing?.home){returnPlane('Floatplane secured at Driftwood Isle.');return;}
  if(!landing){startPlaneEgress(p);return;}
  const {pier,shore}=landing;
  state.parkedPlane={x:player.x,y:player.y,heading:p.heading,shore};
  player.x=shore.x;player.y=shore.y;
  resetFlight(false);keys.clear();
  const islandId=pier?.dock.islandId||boatIslands.find((_,i)=>inside(shore.x,shore.y,islandPolys[locations.length+i]))?.id;
  if(islandId&&!state.boatIslandsVisited.includes(islandId))state.boatIslandsVisited.push(islandId);
  update();toast('Parked! Press E here to board again.');canvas.focus({preventScroll:true});
}
// A low crash into a boat also blows up that boat. Pass the blocked pose when
// the plane stopped short of it.
function crashPlane(reason,x=player.x,y=player.y,heading=planeSession.heading){
  const p=planeSession;
  const hit=p.alt<20&&vesselHitBy(boatHull(x,y,heading,'plane'),boatObstacles('plane'));
  p.phase='crash';p.time=0;p.reason=hit?'Boat collision':reason;
  p.blast=createBoatBlast({x:player.x,y:player.y,heading:p.heading,vessel:'plane'});
  p.blast.elapsed=BOAT_IGNITION_DURATION;
  if(hit)explodeVessel(hit,'The floatplane hit a boat and both exploded! Free repair crews are on the way.');
  keys.clear();updatePlaneControls();save();
}
// A boat rammed the parked floatplane. The crew rebuilds it at its home berth.
function wreckParkedPlane(){
  if(planeGhost){crashPlaneGhost('A boat rammed the empty floatplane');return;}
  if(planeSession||planeRepair)return;
  const p=state.parkedPlane||PLANE_BERTH;
  planeWreck=createBoatBlast({x:p.x,y:p.y,heading:p.heading,vessel:'plane'});
  planeWreck.elapsed=BOAT_IGNITION_DURATION;
  state.parkedPlane=null;
  planeRepair=PLANE_REBUILD_MS+PLANE_CREW_TRIP_MS;
  planeRepairWake={wake:[],bowWake:[]};
}
// The empty plane keeps its heading. In the air it settles into a gentle glide and
// may touch down on open water; on the water it coasts until drag stops it, then
// floats where it stopped. Land, scenery, boats or a hard touchdown wreck it.
function launchPlaneGhost(p,door=1){
  const water=p.phase==='taxi';
  planeGhost={x:player.x,y:player.y,heading:p.heading,speed:p.speed,alt:water?0:Math.max(0,p.alt),
    climb:water?0:p.climb,bank:water?0:p.bank||0,phase:water?'taxi':'air',door,time:0};
}
const PLANE_GHOST_GLIDE=70, PLANE_GHOST_SINK=-10;
function advancePlaneGhost(dt){
  const g=planeGhost,seconds=dt/1000;
  g.time+=dt;
  if(g.phase==='air'){
    g.bank*=Math.exp(-seconds*1.2);
    g.heading+=Math.tan(g.bank)*seconds*105/Math.max(58,g.speed);
    g.speed+=(PLANE_GHOST_GLIDE-g.speed)*(1-Math.exp(-seconds*.5));
    g.climb+=(PLANE_GHOST_SINK-g.climb)*(1-Math.exp(-seconds*1.5));
    g.alt+=g.climb*seconds;
  }else{
    // Water drag slows the floats; it never reverses them.
    const slower=Math.max(0,Math.abs(g.speed)*Math.exp(-seconds*.35)-14*seconds);
    g.speed=Math.sign(g.speed)*slower;
  }
  let x=g.x+g.speed*seconds*Math.cos(g.heading),y=g.y+g.speed*seconds*Math.sin(g.heading);
  if(g.phase==='air'){
    const cx=Math.max(WORLD.left+42,Math.min(WORLD.right-42,x)),cy=Math.max(42,Math.min(WORLD.height-42,y));
    if(cx!==x)g.heading=Math.PI-g.heading;
    if(cy!==y)g.heading=-g.heading;
    g.x=cx;g.y=cy;
    if(g.alt<80&&planeTerrainHit({phase:'air',alt:Math.max(0,g.alt),heading:g.heading},g.x,g.y)){crashPlaneGhost('The empty floatplane hit the scenery');return;}
    if(g.alt>0)return;
    const land=islandPolys.some(poly=>inside(g.x,g.y,poly))||canWalk(g.x,g.y)||!boatPoseClear(g.x,g.y,g.heading,'plane');
    if(land){crashPlaneGhost('The empty floatplane came down on land');return;}
    if(g.climb<-16||g.speed>105||Math.abs(g.bank)>.38){crashPlaneGhost('The empty floatplane hit the water hard');return;}
    g.phase='taxi';g.alt=g.climb=g.bank=0;g.speed=Math.min(64,g.speed);g.splash=0;
    return;
  }
  if(g.splash!==undefined)g.splash+=dt;
  if(!boatPoseClear(x,y,g.heading,'plane')){
    if(Math.abs(g.speed)>30){crashPlaneGhost('The empty floatplane crashed',x,y);return;}
    g.speed=0;x=g.x;y=g.y;
  }
  g.x=x;g.y=y;
  if(Math.abs(g.speed)<1){
    state.parkedPlane={x:g.x,y:g.y,heading:g.heading,shore:null,afloat:true,door:g.door};
    planeGhost=null;save();
    toast('The empty floatplane floated to a stop. Swim beside it and press E to climb aboard.');
  }
}
function crashPlaneGhost(reason,x=planeGhost.x,y=planeGhost.y){
  const g=planeGhost;
  const hit=g.alt<20&&vesselHitBy(boatHull(x,y,g.heading,'plane'),boatObstacles('plane'));
  planeWreck=createBoatBlast({x:g.x,y:g.y,heading:g.heading,vessel:'plane'});
  planeWreck.elapsed=BOAT_IGNITION_DURATION;
  planeGhost=null;
  planeRepair=PLANE_REBUILD_MS+PLANE_CREW_TRIP_MS;
  planeRepairWake={wake:[],bowWake:[]};
  if(hit)explodeVessel(hit,'The empty floatplane hit a boat and both exploded! Free repair crews are on the way.');
  else toast(reason+' and exploded! Free crews will rebuild it at Driftwood.');
  save();
}
// The closest walkable point to (x,y), or the nearest powered shore.
function nearestWalkableSpot(x,y){
  if(canWalk(x,y))return {x,y};
  for(let r=6;r<=150;r+=6)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
    if(canWalk(px,py))return {x:px,y:py};
  }
  const {x:px,y:py}=player;player.x=x;player.y=y;
  const shore=nearestPoweredShore();player.x=px;player.y=py;
  return shore;
}
// Low over the map the pilot drops beside the plane, carried forward by its speed,
// into a dive over water or a tuck-and-roll on land.
function dropFromPlane(p){
  const side=-1,at=planeLocalPoint(p,0,side*12),carry=Math.min(60,Math.max(8,p.speed*.35));
  const to=planeLocalPoint(p,carry,side*16);
  const water=openSea(to.x,to.y)&&!swimmingTimberAt(to.x,to.y);
  if(water&&!hasSwimPower()){planeHint('Too tired to swim · Land on the water first');return;}
  launchPlaneGhost(p,side);
  resetFlight(false);keys.clear();boating=false;state.boatIsland=null;
  player.x=at.x;player.y=at.y;
  if(water){
    beginWaterEntry(to,'dive');
    toast('You jumped out! The empty floatplane glides on. Swim to shore, or reach the plane once it floats.');
  }else{
    const spot=nearestWalkableSpot(to.x,to.y);
    swimming=false;diveAnimation=null;player.x=spot.x;player.y=spot.y;recordIslandArrival();
    shoreRecovery={elapsed:0,heading:p.heading};
    toast('Tuck and roll! You are safe. The empty floatplane glides on without you.');
  }
  update();save();canvas.focus({preventScroll:true});
}
// In the cockpit the pilot turns to the side door, opens it and jumps into a skydive.
const PLANE_BAILOUT={turn:650,door:1150,jump:1650};
function startPlaneBailout(p){
  p.bailout={elapsed:0,side:-1};keys.clear();
  toast('Unbuckling · Opening the door…');updatePlaneControls();
}
function planeKey(e){
  if(!planeSession||document.querySelector('dialog[open]'))return false;
  const k=e.key.toLowerCase();
  if(k==='tab'||(e.target?.tagName==='BUTTON'&&['enter',' '].includes(k)))return true;
  e.preventDefault();
  if(planeSession.phase==='crash'||planeSession.egress||planeSession.bailout)return true;
  if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e'].includes(k))keys.add(k);
  if(!e.repeat&&k===' ')stepPlaneThrottle(e.shiftKey?-1:1);
  if(!e.repeat&&k==='x')stepFromPlane();
  if(!e.repeat&&k==='r')returnPlane('Back at Driftwood Isle.');
  return true;
}
function planeAxis(positive,negative,a,b){
  const held=(dir,key)=>Number(keys.has(dir)||keys.has('arrow'+dir)||keys.has(key));
  return held(positive,a)-held(negative,b);
}
function advanceFlight(dt){
  if(document.querySelector('dialog[open]'))return;
  if(planeRepair)advancePlaneRepair(dt);
  if(planeGhost)advancePlaneGhost(dt);
  const p=planeSession;
  if(!p)return;
  p.time+=dt;
  if(p.phase==='crash'){
    p.blast.elapsed+=dt;
    if(p.time>=2600)returnPlane('Rescued! The crew will rebuild the plane in 12 seconds.');
    return;
  }
  const egress=!!p.egress||!!p.bailout, seconds=dt/1000;
  const turn=egress?0:planeAxis('right','left','d','a'), up=egress?0:planeAxis('up','down','w','s');
  if(!adminMode){
    const profile=currentProfile(), before=profile.planeFuel;
    const load=p.phase==='air'?1:Math.max((up>0?1:p.throttle)*.25,Math.abs(p.speed)/PLANE_LIFTOFF);
    profile.planeFuel=Math.max(0,before-load*dt*100/FUEL_TANK_DURATION);
    if(Math.ceil(before)!==Math.ceil(profile.planeFuel))save();
    if(!profile.planeFuel){returnPlane('Out of gas! Rescued at Driftwood Flight School.');return;}
  }
  if(p.phase==='air')advancePlaneAir(p,seconds,turn,up);
  else{
    const {x,y}=player;
    const power=p.phase==='liftoff'?1:up<0?.32:Math.max(up>0?1:0,p.throttle);
    if(!egress)adjustPlaneThrottle(p,seconds);
    p.propPower+=(power-p.propPower)*(1-Math.exp(-dt/260));
    if(p.phase==='taxi')advancePlaneTaxi(p,seconds,turn,up);
    else advancePlaneLiftoff(p,seconds,turn);
    if(p.phase==='taxi'||p.phase==='liftoff')advancePlaneWake(p,dt,x,y);
  }
  if(planeSession===p&&p.phase!=='crash')advancePlaneWaves(p,dt);
  if(planeSession===p&&p.egress){advancePlaneEgress(p,dt);if(planeSession!==p)return;}
  if(planeSession===p&&p.bailout){
    p.bailout.elapsed+=dt;
    if(p.bailout.elapsed>=PLANE_BAILOUT.jump){startSkydive(p);return;}
  }
  updatePlaneControls();
}
function advancePlaneTaxi(p,dt,turn,up){
  const braking=(up&&up*p.speed<0);
  // The lever sets cruising thrust; holding Up opens it fully, Down brakes and reverses.
  const thrust=up>0?1:p.throttle,target=up<0?-23:PLANE_LIFTOFF*thrust;
  // Thrust spools up first. As the floats plane over the surface they drag less.
  const acceleration=p.propPower*(6+10*Math.max(0,p.speed)/PLANE_LIFTOFF);
  const step=dt*(braking?48:up<0?13:p.speed<target?acceleration:23);
  p.speed+=Math.max(-step,Math.min(step,target-p.speed));
  const ratio=Math.abs(p.speed)/PLANE_LIFTOFF;
  const heading=p.heading+turn*dt*(1.8-1.15*ratio)*(p.speed<0?-1:1);
  const x=player.x+p.speed*dt*Math.cos(heading),y=player.y+p.speed*dt*Math.sin(heading);
  if(!boatPoseClear(x,y,heading,'plane',planeAirborne(p))){
    if(Math.abs(p.speed)>30){crashPlane('Takeoff collision',x,y,heading);return;}
    p.speed=0;planeHint('Blocked · Reverse and steer clear');return;
  }
  player.x=x;player.y=y;p.heading=heading;
  if(p.speed>=PLANE_LIFTOFF){
    // A wave hop hands its height to the climb-out.
    p.phase='liftoff';p.hintUntil=0;p.landed=false;p.climb=Math.max(0,p.waveVelocity||0)*.3;p.waveVelocity=0;
  }
}
// Coastal waves lift the floats through a buoyant contact at each float's bow
// and stern. A steep face rising faster than the floats can follow throws the
// plane clear; a gentle swell is simply ridden. While taxiing, p.alt is the
// float-bottom height in feet, p.pitch the nose-up slope in feet per pixel.
const PLANE_LIFT_PX=1.45, PLANE_FLOAT_SIDE=11.5, PLANE_FLOAT_BOW=19, PLANE_FLOAT_STERN=-17;
const PLANE_FLOAT_SAMPLES=[19,11,3,-5,-11,-17];
// The floats ride a rounded copy of the drawn face. They climb at most
// PLANE_CLIMB_BASE + PLANE_CLIMB_PER_SPEED * speed feet per second, burying into
// steeper water, and leave it when the crest falls away faster than gravity.
var PLANE_FACE_ROUNDING=3.5, PLANE_CLIMB_BASE=24, PLANE_CLIMB_PER_SPEED=.3;
const PLANE_GRAVITY=180;
function planeSprayEffect(p){return {motion:p,edge:PLANE_FLOAT_EDGE,scale:.8,perSection:4};}
function planeWaveTime(){return state.surfRental?surfClock:frame*16.667;}
// Surface height in feet below one float point.
function planeFloatSurface(p,along,side,time){
  const c=Math.cos(p.heading),s=Math.sin(p.heading),across=side*PLANE_FLOAT_SIDE;
  return coastalWaveHeight(player.x+c*along-s*across,player.y+s*along+c*across,time,PLANE_FACE_ROUNDING)/PLANE_LIFT_PX;
}
function planeFloatHeight(p,along){return p.alt+(p.pitch||0)*along;}
function planeWaterClearance(p){return p.waterClearance??p.alt;}
function planeAirborne(p){return planeWaterClearance(p)>.3;}
function advancePlaneWaves(p,dt){
  if(dt<=0)return;
  const step=dt/1000;
  p.spray=(p.spray||[]).filter(d=>{d.age+=step;return d.age<d.life+.22;}).slice(-700);
  p.floatFoam=(p.floatFoam||[]).filter(f=>{f.age+=dt;return f.age<1400;});
  if(p.spray.length){spraySunbathers(p.spray);sprayVolleyballers(p.spray);sprayBeachLifeguards(p.spray);}
  const time=planeWaveTime();
  // Mean water level under each end of the two floats.
  const ends=[PLANE_FLOAT_BOW,PLANE_FLOAT_STERN].map(along=>
    (planeFloatSurface(p,along,-1,time)+planeFloatSurface(p,along,1,time))/2);
  const before=p.floatSurface||ends;p.floatSurface=ends;
  if(p.phase==='liftoff'){
    // Floats skim over any crest during the climb-out, dragging their sterns last.
    p.alt=Math.max(p.alt,ends[0]-(p.pitch||0)*PLANE_FLOAT_BOW,ends[1]-(p.pitch||0)*PLANE_FLOAT_STERN);
    p.pitch+=(Math.min(.06,p.alt*.02+.025)-(p.pitch||0))*(1-Math.exp(-step*5));
    p.waterClearance=Math.min(...[PLANE_FLOAT_BOW,PLANE_FLOAT_STERN].map((a,i)=>planeFloatHeight(p,a)-ends[i]));
    return;
  }
  if(p.phase!=='taxi'){p.waterClearance=p.alt;p.floatSurface=null;p.pitch=(p.pitch||0)*Math.exp(-step*1.6);return;}
  const wasAirborne=planeAirborne(p);
  let vz=p.waveVelocity||0,pitch=p.pitch||0,impact=0;
  const climb=PLANE_CLIMB_BASE+PLANE_CLIMB_PER_SPEED*Math.abs(p.speed);
  // Water can only carry the floats upward as fast as its own surface rises.
  const rise=Math.max(0,...ends.map((v,i)=>(v-before[i])/step));
  const steps=Math.ceil(dt/4);
  // The lowest float point sets the height the hull must clear.
  const support=(f,tilt)=>Math.max(...[PLANE_FLOAT_BOW,PLANE_FLOAT_STERN].map((along,i)=>
    before[i]+(ends[i]-before[i])*f-tilt*along));
  for(let k=1;k<=steps;k++){
    const h=step/steps,f=k/steps,water=support(f,pitch),wet=p.alt<=support((k-1)/steps,pitch)+.02;
    const free=p.alt+(vz-PLANE_GRAVITY*h)*h;
    if(free>water){
      // Ballistic, either already airborne or because the crest dropped away.
      vz-=PLANE_GRAVITY*h;p.alt=free;
    }else{
      if(!wet)impact=Math.max(impact,-vz);
      // Water lifts the floats no faster than the climb limit; steeper faces bury them.
      const alt=Math.min(water,Math.max(free,p.alt+climb*h));
      vz=Math.min((alt-p.alt)/h,Math.min(climb,rise));p.alt=alt;
    }
    // The hull follows the water slope while wet and slowly settles level in the air.
    const slope=((before[0]+(ends[0]-before[0])*f)-(before[1]+(ends[1]-before[1])*f))/(PLANE_FLOAT_BOW-PLANE_FLOAT_STERN);
    const touching=p.alt<=water+.02;
    pitch+=((touching?slope:0)-pitch)*(1-Math.exp(-h*(touching?14:1.6)));
  }
  if(Math.abs(p.alt)<.002&&!ends[0]&&!ends[1]){p.alt=0;vz=0;}
  p.waveVelocity=vz;p.pitch=pitch;
  p.waterClearance=Math.min(planeFloatHeight(p,PLANE_FLOAT_BOW)-ends[0],planeFloatHeight(p,PLANE_FLOAT_STERN)-ends[1]);
  if(wasAirborne&&!planeAirborne(p)){
    if(islandPolys.some(poly=>boatPolygonsOverlap(boatHull(player.x,player.y,p.heading,'plane'),poly))){
      crashPlane('Landed on an island');return;
    }
    emitPlaneLanding(p,Math.max(impact,-vz,20),time);
  }
  emitPlaneFloatSpray(p,dt,time,vz);
}
// Water striking a float bottom throws sheets off both sides of that float,
// strongest where the face drives into it. Each float point keeps its own clock.
function emitPlaneFloatSpray(p,dt,time,vz){
  const c=Math.cos(p.heading),s=Math.sin(p.heading),speed=Math.abs(p.speed);
  const last=p.floatSamples||{};p.floatSamples={};
  p.floatSprayClock??={};
  for(const side of [-1,1])for(const along of PLANE_FLOAT_SAMPLES){
    const key=side+':'+along,surface=planeFloatSurface(p,along,side,time);
    p.floatSamples[key]=surface;
    const depth=surface-planeFloatHeight(p,along);
    if(depth<-.05||!surface&&!last[key]){p.floatSprayClock[key]=0;continue;}
    const rise=Math.max(0,(surface-(last[key]??surface))*1000/dt-vz);
    // Forward speed through a raised face adds a planing sheet at the bow sections.
    const strength=Math.min(4,rise/22+(surface>.4?speed/110*Math.min(1,depth+.4)*(along>0?1:.4):0));
    if(strength<.08){p.floatSprayClock[key]=0;continue;}
    p.floatSprayClock[key]=(p.floatSprayClock[key]||0)+dt*strength;
    while(p.floatSprayClock[key]>=9){
      p.floatSprayClock[key]-=9;
      const serial=p.spraySerial=(p.spraySerial||0)+1;
      for(const edge of [-1,1])emitPlaneSprayDrop(p,along,side,edge,strength,surface,serial,false);
    }
  }
}
function emitPlaneSprayDrop(p,along,side,edge,strength,surface,serial,landing){
  const noise=n=>surfFoamNoise(serial*13+n+(side+2)*71+along*7+(edge+2)*3);
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  const across=side*PLANE_FLOAT_SIDE+edge*2.6,outward=Math.sign(across)||edge;
  // Inner sheets meet between the floats and rise more than they spread.
  const inner=Math.sign(across)!==edge;
  const lateral=(inner?4:10+noise(1)*18)*(.6+strength*.5)*outward*(inner?-1:1);
  const forward=(landing?(noise(2)-.5)*16:Math.sign(p.speed||1)*Math.min(Math.abs(p.speed)*.2,22))+(noise(3)-.5)*6;
  const mist=noise(4)<.3,gravity=mist?160:320;
  const vz=(landing?26:22)+noise(5)*(landing?44:38)*Math.min(2.5,strength)*(inner?1.25:1);
  const z=surface*PLANE_LIFT_PX;
  const life=(vz+Math.sqrt(vz*vz+2*gravity*z))/gravity;
  p.spray.push({x:player.x+c*along-s*across,y:player.y+s*along+c*across,z,
    vx:c*forward-s*lateral,vy:s*forward+c*lateral,vz,gravity,life,age:0,
    size:mist?.4+noise(6)*.6:.6+noise(6)**2*3.6*Math.min(2,strength),trim:.8,wave:true,bow:along>0,mist});
}
// The trailing float end touches first; each float leaves its own foam slick.
function emitPlaneLanding(p,impact,time){
  const strength=Math.min(3,impact/45),serial=p.spraySerial=(p.spraySerial||0)+1;
  const nose=(p.pitch||0)>.004;
  for(const side of [-1,1])PLANE_FLOAT_SAMPLES.forEach((along,i)=>{
    // Nose-up landings bias the burst aft toward the stern.
    const weight=nose?.4+.6*i/(PLANE_FLOAT_SAMPLES.length-1):1;
    const count=Math.round(2+strength*3*weight),surface=planeFloatSurface(p,along,side,time);
    for(let n=0;n<count;n++)for(const edge of [-1,1])emitPlaneSprayDrop(p,along,side,edge,strength*weight,surface,serial*31+n,true);
  });
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  for(const side of [-1,1])p.floatFoam.push({x:player.x-s*side*PLANE_FLOAT_SIDE,y:player.y+c*side*PLANE_FLOAT_SIDE,
    heading:p.heading,age:0,strength,z:planeFloatSurface(p,0,side,time)*PLANE_LIFT_PX});
  p.pitch=(p.pitch||0)*.3;
}
// Elongated foam where each float slapped down, spreading into a ring.
function drawPlaneFloatFoam(p){
  for(const f of p.floatFoam||[]){
    const t=f.age/1400,grow=1-Math.pow(1-t,2);
    ctx.save();ctx.translate(f.x,f.y-f.z*(1-t));ctx.rotate(f.heading);
    ctx.globalAlpha=(1-t)*.55*Math.min(1,.4+f.strength*.4);ctx.strokeStyle='#e7fff6';ctx.lineWidth=1.6*(1-t)+.4;
    ctx.beginPath();ctx.ellipse(0,0,20+grow*16*f.strength,3+grow*(5+6*f.strength),0,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=(1-t)*.4;
    for(let i=0;i<7;i++){
      const a=-17+i*6,w=surfFoamNoise(i*7+f.x);
      ellipse(a+(w-.5)*3,(w-.5)*(2+grow*6),2+w*2,1+grow,'#f4fffb');
    }
    ctx.restore();
  }
}
// Masks the raised floats so far-side spray passes behind them.
function clipPlaneWaveSpray(p){
  const c=Math.cos(p.heading),s=Math.sin(p.heading);
  ctx.beginPath();ctx.rect(WORLD.left-1000,-1000,WORLD.width+2000,WORLD.height+2000);
  for(const side of [-1,1]){
    [[PLANE_FLOAT_BOW,-1.5],[PLANE_FLOAT_BOW,1.5],[PLANE_FLOAT_STERN,2.5],[PLANE_FLOAT_STERN,-2.5]].forEach(([a,b],i)=>{
      const across=side*PLANE_FLOAT_SIDE+b,lift=planeFloatHeight(p,a)*PLANE_LIFT_PX;
      const x=player.x+a*c-across*s,y=player.y+a*s+across*c-lift;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    ctx.closePath();
  }
  ctx.clip('evenodd');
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
  // During liftoff the bows rise first, so the last wetted point slides aft to
  // the float sterns before the wake stops.
  const clear=Math.max(0,planeWaterClearance(p)),bowClear=Math.max(0,planeFloatHeight(p,PLANE_FLOAT_BOW)-(p.floatSurface?.[0]||0));
  const wash=p.propPower*(1-Math.min(1,clear/PLANE_COCKPIT_FT));
  const spray=speed*Math.max(0,1-clear/1.2);
  const contact=-4-13*Math.min(1,bowClear/2.2);
  p.wakeClock+=dt;
  while(p.wakeClock>=PLANE_WAKE_STEP){
    p.wakeClock-=PLANE_WAKE_STEP;
    if(wash<.05&&spray<.05)continue;
    const t=1-p.wakeClock/dt, time=p.time-p.wakeClock;
    p.trail.push({x:x+(player.x-x)*t,y:y+(player.y-y)*t,heading:p.heading,time,wash,spray,contact,
      seed:Math.floor(time/PLANE_WAKE_STEP)});
  }
  while(p.trail.length&&p.time-p.trail[0].time>=PLANE_WAKE_MS)p.trail.shift();
}
function advancePlaneAir(p,dt,turn,up){
  adjustPlaneThrottle(p,dt);
  p.bank+=(turn*.64-p.bank)*(1-Math.exp(-dt*3.6));
  p.heading+=Math.tan(p.bank)*dt*105/Math.max(58,p.speed);
  p.speed+=(35+p.throttle*90-p.speed-p.climb*.28)*(1-Math.exp(-dt*.84));
  p.stall=p.speed<48+10*Math.abs(p.bank);
  const target=p.stall?-31:p.time<1800?21:up>0?26:up<0?(p.speed>105?-29:-12):0;
  p.climb+=(target-p.climb)*(1-Math.exp(-dt*3));
  p.alt=Math.min(270,p.alt+p.climb*dt);
  if(p.alt===270)p.climb=Math.min(0,p.climb);
  updatePlaneLowView(p);
  player.x+=dt*p.speed*Math.cos(p.heading);player.y+=dt*p.speed*Math.sin(p.heading);
  // Keep the flight inside the chart, even if the pilot keeps turning outward.
  const x=Math.max(WORLD.left+42,Math.min(WORLD.right-42,player.x)),y=Math.max(42,Math.min(WORLD.height-42,player.y));
  if(x!==player.x)p.heading=Math.PI-p.heading;
  if(y!==player.y)p.heading=-p.heading;
  player.x=x;player.y=y;
  if(p.alt<80&&planeTerrainHit(p)){crashPlane('Terrain collision');return;}
  if(p.alt<=0){
    if(p.stall||p.climb<-16||p.speed>105||Math.abs(p.bank)>.38){crashPlane('Hard landing');return;}
    p.phase='taxi';p.speed=Math.min(64,p.speed);p.alt=p.climb=p.bank=p.time=p.propPower=p.wakeClock=p.throttle=0;p.trail=[];
    p.landed=true;p.hintUntil=0;keys.clear();
    toast('Splashdown! Throttle at idle. Taxi to shore or press Space to take off again.');
  }
}
// Below cockpit height the flight continues on the map. A small margin keeps the
// view from flickering while the pilot holds altitude near the boundary.
function planeCockpitView(p=planeSession){return p?.phase==='air'&&!p.lowView;}
function updatePlaneLowView(p){
  if(p.alt<PLANE_COCKPIT_FT)p.lowView=true;
  else if(p.alt>=PLANE_COCKPIT_FT+2)p.lowView=false;
}
function updatePlaneControls(){
  const p=planeSession, air=p.phase==='air', crash=p.phase==='crash', water=planeOnWater(p);
  const mode=water?'water':'active';
  const stage=$('.map-stage');
  if(stage.planeMode!==mode){stage.planeMode=mode;stage.setAttribute('data-plane',mode);}
  // On the water the boat HUD, hint bar and action buttons replace the flight overlay.
  $('#planeStatus').hidden=$('#planeActions').hidden=$('#planePad').hidden=water;
  $('#planeExit').hidden=$('#planeHome').hidden=crash||!!p.bailout;$('#planeChute').hidden=true;
  $('#planeThrottle').hidden=!air||!!p.bailout;if(!water)$('#planePad').hidden=crash||!!p.bailout;
  $('#mapPlaneThrottleUp').hidden=$('#mapPlaneThrottleDown').hidden=!water||!!p.egress;
  $('#mapPlaneThrottleUp').disabled=p.throttle>=1;$('#mapPlaneThrottleDown').disabled=p.throttle<=0;
  // Like a boat, offer stepping ashore only beside a landing; otherwise offer the trip home.
  // X steps ashore beside a landing and dives off the wing anywhere else.
  const landing=p.phase==='taxi'&&planeLanding();
  $('#mapPlaneExit').hidden=!water||!!p.egress;
  const label=p.phase==='liftoff'?'Jump out':landing&&Math.abs(p.speed)<=24&&!planeAirborne(p)?'Step ashore':'Dive off';
  if($('#mapPlaneExit .suggestion-label').textContent!==label)$('#mapPlaneExit .suggestion-label').textContent=label;
  const exit=(air&&!p.lowView?'Bail out':air?'Jump out':label)+' · X';
  if($('#planeExit').textContent!==exit)$('#planeExit').textContent=exit;
  updateBoatInstruments();
  if(water){
    const hint=planeWaterHint(p);
    if($('#waterControls').textContent!==hint)$('#waterControls').textContent=hint;
    return;
  }
  const status=crash?p.reason+' · Rescue on the way':p.bailout?(p.bailout.elapsed<PLANE_BAILOUT.door?'Bailing out · Opening the door…':'Jump!'):
    p.stall?'STALL · Space or E adds power':p.climb<0&&p.speed>105?'Too fast · Shift+Space or Q slows':
    p.alt<30&&p.climb<0?'Level wings · Aim for open water':'↑ Climb · ↓ Descend to land · ← → Bank · X '+(p.lowView?'jump':'bail out');
  const text=crash||p.bailout?status:status+(p.lowView||WORLD.viewHeight>WORLD.viewWidth?' · Speed '+Math.round(p.speed)+' · Alt '+Math.round(p.alt)+' · Throttle '+Math.round(p.throttle*100)+'% · '+planeFuelLabel():'');
  if($('#planeStatus').textContent!==text)$('#planeStatus').textContent=text;
}
function planeWaterHint(p){
  if(p.phase==='liftoff')return 'FLOATPLANE · Lifting off · '+Math.floor(p.alt)+' / '+PLANE_COCKPIT_FT+' ft · ← → steer · X jump out';
  if(p.egress)return 'FLOATPLANE · Climbing onto the wing to dive off…';
  const status=p.time<p.hintUntil?p.hint:p.landed&&p.time<4000?'Splashdown · Throttle idle · Taxi to shore':
    p.throttle>=1||p.speed>30?'Full throttle lifts off at 100% speed · Keep clear':'Space raises throttle';
  return 'FLOATPLANE · '+status+' · Space / Shift+Space throttle · ↑ full power · ↓ brake / reverse · ← → steer · X step ashore or dive off · R return home';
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
  for(const dx of [-21,10]){
    polygon([[dx+1,-15],[dx+7,-15],[dx+3,-10],[dx+1,-10]],'#f8ffe3');
    rect(dx+5,-15,1,5,'#476c76');
  }
  rect(-9,0,18,2,'#db9961');rect(-9,0,18,1,'#ffdfa1');
  drawHipRoof(0,-20,30,'#c44c35');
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
      const contact=t.contact??-4,out=side*(PLANE_FLOAT_SIDE+drift*spray*(32+4*ripple)),back=contact-4-drift*11;
      // Water peeling off a float stern leaves a short white tail behind it.
      if(contact<-8&&age<.5){
        ctx.globalAlpha=spray*(1-age/.5)*.8;
        ellipse(contact-3-drift*6,side*PLANE_FLOAT_SIDE,4+drift*8,1.2,'#f1ffff');
      }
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
// The inbound trip is included in the repair wait. The crew sails home after
// boarding reopens, even if the explorer immediately taxis away.
function planeUnderRepair(){return planeRepair>PLANE_CREW_TRIP_MS;}
function planeRepairFrame(){
  const elapsed=PLANE_REBUILD_MS+PLANE_CREW_TRIP_MS-planeRepair;
  const phase=elapsed<PLANE_CREW_TRIP_MS?'arriving':planeUnderRepair()?'building':'departing';
  const travel=phase==='arriving'?1-elapsed/PLANE_CREW_TRIP_MS:phase==='departing'?1-planeRepair/PLANE_CREW_TRIP_MS:0;
  const x=PLANE_BERTH.x+350*travel*travel,y=PLANE_BERTH.y+61;
  const stage=Math.max(0,(elapsed-PLANE_CREW_TRIP_MS)/(PLANE_REBUILD_MS-PLANE_CREW_TRIP_MS))*PLANE_PARTS.length;
  const index=Math.floor(stage),[part,dx,dy]=phase==='building'?PLANE_PARTS[index]:[null,0,0];
  return {x,y,elapsed,phase,index,part,dx,dy,cycle:stage-index};
}
function planeWorkboatHull({x,y}){
  return [[-41,0],[-33,-11],[33,-11],[41,0],[33,11],[-33,11]].map(([dx,dy])=>[x+dx,y+dy]);
}
function advancePlaneRepair(dt){
  if(dt<=0)return;
  if(planeWreck){
    planeWreck.elapsed+=dt;
    if(planeWreck.elapsed>=BOAT_EXPLOSION_DURATION)planeWreck=null;
  }
  const before=planeRepairFrame();
  planeRepair=Math.max(0,planeRepair-dt);
  if(!planeRepair){planeRepairWake=null;return;}
  const after=planeRepairFrame();
  ageBoatWake(planeRepairWake,dt);
  if(before.x!==after.x){
    planeRepairWake.velocity=Math.abs(after.x-before.x)*1000/dt;
    recordHullWake(planeRepairWake,before,after,after.x<before.x?Math.PI:0,'speedboat');
  }
  if(before.phase!=='departing'&&after.phase==='departing')toast('Floatplane ready! The crew is heading home.');
}
function drawPlaneWorkboat(crew){
  const {x,y,elapsed,phase}=crew,working=phase==='building';
  const hull=planeWorkboatHull(crew);
  polygon(hull,'#214351',4);polygon(hull,'#db7137',2);polygon(hull,'#ffb447');
  ctx.save();ctx.translate(x,y);
  polygon([[-38,0],[-31,-9],[31,-9],[38,0],[31,9],[-31,9]],'#74533d');
  for(let i=-31;i<31;i+=5){
    rect(i,-8,4.5,16,'#c99b64');rect(i,-8,1,16,'#f0bb78');
  }
  for(const dx of [-29,-10,10,29])drawWorkboatFender(dx,10);
  for(const dx of [-35,35]){
    ellipse(dx,0,2.2,2.2,'#263f4a');ellipse(dx,-.5,1.4,1.4,'#cfdfcb');
  }
  // Wheelhouse, safety stripes, beacon and the central loading platform.
  rect(24,-17,10,20,'#29495a');rect(25,-15,8,16,'#fff2c9');
  rect(26,-13,6,7,'#36677a');rect(27,-12,2,5,'#81cfdb');rect(30,-12,1,5,'#5ba6ba');
  rect(26,-4,6,1,'#da6839');rect(26,-2,3,1,'#da6839');
  rect(22,-18,14,3,'#c34d2e');rect(27,-21,4,3,elapsed%640<320?'#ffeb72':'#d48028');
  rect(22,-18,14,1,'#ff9960');rect(28,-21,1,2,'#fff5ae');
  rect(-12,-7,24,13,'#355260');rect(-10,-5,20,9,'#70848a');
  for(let dx=-8;dx<10;dx+=3)rect(dx,-4,1,7,'#4e656d');
  for(let dx=-11;dx<12;dx+=5)polygon([[dx,6],[dx+2,4],[dx+5,4],[dx+3,6]],'#ffdd65');
  for(const i of [0,1]){
    const dx=i?17:-18;
    ellipse(dx,3,5,1.6,'#54372680');
    drawBoatRepairWorker(dx,2,{workerPose:working?'work':'ride'},elapsed,i,
      working?(i?'left':'right'):phase==='arriving'?'left':'right');
  }
  ctx.restore();
}
function drawPlaneRepair(){
  const crew=planeRepairFrame(),{x,y,index,part,cycle,dx,dy}=crew;
  const working=crew.phase==='building';
  // The hook picks up a complete component, swings it clear of the deck,
  // lowers it onto its mounting point and returns empty for the next part.
  const swing=working?Math.min(1,cycle/.76):0;
  const reach=!working?0:cycle<.76?swing:(1-cycle)/.24;
  const eased=reach*reach*(3-2*reach);
  const hookX=x+dx*eased,hookY=y-9+(PLANE_BERTH.y+dy-y)*eased-10*Math.sin(reach*Math.PI);
  const boomY=hookY-23;
  drawPlaneWorkboat(crew);
  const boom=[[x-30,y-1],[x-30,y-31],[hookX,boomY]];
  characterLimb(boom,'#344652',6);
  characterLimb(boom,'#e99832',4);
  characterLimb(boom.slice(1),'#ffdc72',1.5);
  ellipse(x-30,y-31,2.4,2.4,'#684934');
  ellipse(hookX,boomY,3,3,'#334754');ellipse(hookX,boomY,1.5,1.5,'#ffc851');
  characterLimb([[hookX,boomY],[hookX,hookY],[hookX+2,hookY-2]],'#344652',1.2);
  if(!working)return;
  ctx.save();ctx.translate(PLANE_BERTH.x,PLANE_BERTH.y);
  for(let i=0;i<index;i++)drawFloatplanePart(PLANE_PARTS[i][0]);
  if(swing===1)drawFloatplanePart(part);
  ctx.restore();
  if(swing<1){
    if(part==='Floats'||part==='Struts'){
      for(const side of [-1,1])characterLimb([[hookX+side*8,hookY-2],[hookX,hookY],[hookX+side*8,hookY+20]],'#4d4b42',.9);
    }else characterLimb([[hookX-3,hookY+9],[hookX,hookY],[hookX+3,hookY+9]],'#4d4b42',.9);
    ctx.save();ctx.translate(hookX-dx,hookY+9-dy);drawFloatplanePart(part);ctx.restore();
  }
  ctx.save();ctx.translate(PLANE_BERTH.x,PLANE_BERTH.y-59);
  const width=part.length*4+8;
  rect(-width/2,-6,width,11,'#244c5b');
  ctx.font='bold 6px monospace';ctx.textAlign='center';ctx.fillStyle='#fff2ba';
  ctx.fillText(part.toUpperCase(),0,2);ctx.restore();
}

function drawFloatplaneWorld(){
  const p=planeSession;
  if(planeWreck)drawBoatExplosions([planeWreck]);
  if(planeUnderRepair())return;
  if(p?.phase==='crash'){drawBoatExplosions([p.blast]);return;}
  if(!p&&planeGhost){drawPlaneGhost(planeGhost);return;}
  const {x,y}=p?player:state.parkedPlane||PLANE_BERTH;
  const heading=p?p.heading:state.parkedPlane?.heading||0;
  const lift=p?p.alt:0, effect=p&&{...planeSprayEffect(p),clip:()=>clipPlaneWaveSpray(p)};
  // The shadow lies on the water surface below the floats, not on flat sea level.
  const water=p?.floatSurface&&p.phase!=='air'?Math.max(0,(p.floatSurface[0]+p.floatSurface[1])/2):0;
  const clear=Math.max(0,lift-water);
  if(!p)drawIdleBoatSplash(x,y,heading,'plane');
  if(effect){drawPlaneFloatFoam(p);drawBoatTrimSpray(x,y,heading,'plane',false,effect);}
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
  ctx.save();ctx.translate(x+3+clear*.6,y+6+clear*.6-water*PLANE_LIFT_PX);ctx.rotate(heading);
  ctx.globalAlpha=Math.max(.08,.32-clear*.012);
  polygon(PLANE_SHADOW,'#103448');
  ctx.restore();
  // Nose-up pitch raises the bow on screen, pivoting about the plane's centre.
  const tilt=Math.max(-.5,Math.min(.5,(p?.pitch||0)*PLANE_LIFT_PX)),c=Math.cos(heading),s=Math.sin(heading);
  if(tilt)ctx.transform(1,-c*tilt,0,1-s*tilt,0,tilt*(c*x+s*y));
  ctx.translate(x,y-lift*PLANE_LIFT_PX+Math.sin(frame*.065)*.6);ctx.rotate(heading);
  // The pilot leaves the cockpit once the door is open; a floating plane keeps it open.
  const seated=!!p&&(!p.egress||p.egress.elapsed<PLANE_EGRESS.door);
  for(const [part] of PLANE_PARTS)drawFloatplanePart(part,p?!p.egress&&seated:false);
  if(p?.egress&&seated)ellipse(5,0,2.8,2.8,'#844a2d');
  const door=p?.egress?Math.min(1,p.egress.elapsed/PLANE_EGRESS.door):!p&&state.parkedPlane?.afloat?1:0;
  if(door)drawPlaneDoor(p?.egress?.side??state.parkedPlane.door??1,door);
  ctx.restore();
  if(p?.egress){
    const pilot=planeEgressFrame(p);
    if(pilot){
      const at=planeLocalPoint(p,pilot.spot[0],pilot.spot[1],x,y-lift*PLANE_LIFT_PX);
      ctx.save();ctx.translate(at.x-player.x,at.y-player.y);drawShoreExplorer(pilot.pose,pilot.normal);ctx.restore();
    }
  }
  if(effect)drawBoatTrimSpray(x,y,heading,'plane',true,effect);
}

const PLANE_SHADOW=[[-22,-2],[-3,-5],[-3,-23],[8,-23],[10,-5],[21,-3],[21,3],[10,5],[8,23],[-3,23],[-3,5],[-22,2]];
// The empty plane on the map. High above, it grows and its shadow fades.
function drawPlaneGhost(g){
  const {x,y,heading}=g,lift=Math.min(Math.max(0,g.alt),40),grow=1+Math.min(Math.max(0,g.alt),270)/450;
  if(g.phase==='taxi')drawIdleBoatSplash(x,y,heading,'plane');
  if(g.splash<800){
    const t=g.splash/800;ctx.save();ctx.globalAlpha=1-t;
    for(const side of [-1,1])for(let i=0;i<14;i++){
      const lateral=side*(10+(16+i%5*3)*t),aft=-(i*1.6+28*t);
      ellipse(x+Math.cos(heading)*aft-Math.sin(heading)*lateral,
        y+Math.sin(heading)*aft+Math.cos(heading)*lateral-(i%6+3)*Math.sin(t*Math.PI),2,1.5,'#e0fffa');
    }
    ctx.restore();
  }
  ctx.save();ctx.translate(x+3+lift*.6,y+6+lift*.6);ctx.rotate(heading);
  ctx.globalAlpha=Math.max(.06,.32-Math.max(0,g.alt)*.004);polygon(PLANE_SHADOW,'#103448');ctx.restore();
  ctx.save();ctx.translate(x,y-lift*PLANE_LIFT_PX+(g.phase==='taxi'?Math.sin(frame*.065)*.6:0));ctx.rotate(heading);
  ctx.scale(grow,grow*Math.max(.55,Math.cos(g.bank)));
  for(const [part] of PLANE_PARTS)drawFloatplanePart(part,false,g.phase==='air');
  drawPlaneDoor(g.door,1);
  ctx.restore();
}
// Cockpit door hinged at its front edge, swinging out over the wing.
function drawPlaneDoor(side,open){
  const angle=open*1.25,hinge=[10,side*5],end=[hinge[0]-8*Math.cos(angle),hinge[1]+side*8*Math.sin(angle)];
  rect(2,side>0?3:-5,8,2,'#3b2a26');
  characterLimb([hinge,end],'#263f50',2.6);
  characterLimb([[hinge[0]-1.5*Math.cos(angle),hinge[1]+side*1.5*Math.sin(angle)],[end[0]+1.5*Math.cos(angle),end[1]-side*1.5*Math.sin(angle)]],'#8fc4cc',1.2);
}
function drawFloatplanePart(part,occupied=false,spinning=occupied){
  switch(part){
    case 'Floats':
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        polygon([[-17,9],[13,9],[19,11],[13,14],[-14,14]],'#314453');
        rect(-14,10,28,3,'#d7e1d9');rect(-12,11,27,1,'#83969b');
        ctx.restore();
      }
      break;
    case 'Struts':
      for(const dx of [-9,9]){
        characterLimb([[dx-3,-10],[dx,-3],[dx,3],[dx-3,10]],'#344653',1.7);
        for(const side of [-1,1])rect(dx-4,side*9-1,3,2,'#aabac0');
      }
      break;
    case 'Fuselage':
      polygon([[-22,-2],[6,-6],[16,-5],[20,0],[16,5],[6,6],[-22,2]],'#782e29');
      polygon([[-21,-1],[6,-5],[16,-4],[19,0],[16,4],[6,5],[-21,1]],'#e64731');
      rect(-20,-1,36,2,'#fff5cd');rect(-21,-2,6,3,'#b12e26');
      break;
    case 'Tail':
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        polygon([[-21,1],[-19,10],[-15,11],[-13,1]],'#b02e2a');
        rect(-19,6,4,2,'#fff1cf');ctx.restore();
      }
      break;
    case 'Left wing':
    case 'Right wing':{
      const side=part==='Left wing'?-1:1;
      ctx.save();ctx.scale(1,side);
      polygon([[-4,3],[-3,21],[0,24],[8,24],[10,20],[10,5]],'#344451');
      polygon([[-3,4],[-2,21],[1,23],[7,23],[9,20],[9,5]],'#fff3d7');
      rect(-2,16,11,2,'#df4937');rect(-2,19,11,3,'#c4382b');
      rect(-2,6,2,9,'#d6c7a5');rect(4,4,1,12,'#e7daba');
      ellipse(6,23,1.2,1,side===1?'#53dfa4':'#ff7364');
      ctx.restore();break;
    }
    case 'Cockpit':
      rect(0,-5,13,10,'#263f50');rect(2,-4,5,8,'#659ca9');rect(9,-4,3,8,'#b4e1de');
      if(occupied)ellipse(5,0,2.8,2.8,'#844a2d');
      break;
    case 'Propeller':{
      rect(14,-4,3,8,'#ff7953');rect(19,-2,3,4,'#50494a');
      const spin=spinning?Math.cos(frame*1.27):.78;
      if(spinning)ellipse(21,0,2,12,'#e2f2f555');
      characterLimb([[21,-12*spin],[21,12*spin]],'#203847',1.7);
      ellipse(22,0,1.7,1.7,'#efbc4f');
      break;
    }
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
function planeTerrainHit(p,x=player.x,y=player.y){
  // Floats clear Mainland Beach sand down to 3 ft so low passes can sandblast it.
  const ground=inside(x,y,beachPoly)?3:8;
  if((p.phase==='liftoff'||p.alt<ground)&&!boatPoseClear(x,y,p.heading,'plane'))return true;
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
function flightSprite(kind,r,h,color,scale){
  if(kind==='cloud'){flightCloud(r);return;}
  if(kind==='plane'){
    // The departing floatplane passes close to the chase camera.
    ctx.save();ctx.rotate(planeGhost.bank);
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      characterLimb([[1,-5],[5,-.6],[5,-6.5]],'#243f51',.53);
      characterLimb([[2,-4],[10,-6.5]],'#526473',.43);
      characterEllipse(5,-.6,1.45,1,'#20374a');
      characterEllipse(5,-1,1.35,.56,'#ffde99');
      polygon([[1,-6.8],[r-.6,-7.6],[r,-7],[r-.3,-6.5],[1,-5.8]],'#fff1cc');
      polygon([[12,-7.4],[r-.6,-7.6],[r,-7],[r-.3,-6.5],[12,-6.35]],'#df4735');
      characterLimb([[1,-5.8],[r-.4,-6.5]],'#953734',.28);
      ctx.restore();
    }
    characterEllipse(0,-5.6,2.8,2.65,'#a9312d');characterEllipse(0,-6,2.55,2.38,'#fb5738');
    characterEllipse(0,-6.8,2.15,1.1,'#224351');
    characterLimb([[-5,-5.7],[0,-5.3],[5,-5.7]],'#992e28',.86);
    characterLimb([[-5,-6],[0,-5.6],[5,-6]],'#fff1cc',.55);
    polygon([[-.5,-5],[0,-10],[.5,-5]],'#f24430');
    characterEllipse(0,-5.2,.8,.8,'#ffb838');ctx.restore();
    return;
  }
  // Match the map at low altitude. Keep distant silhouettes cheap to draw.
  if(h*scale>=12){
    if(kind==='peak'){
      ctx.save();ctx.scale(r/43,h/64);drawCrystalCavern();ctx.restore();return;
    }
    if(kind==='tree'){drawTreeSprite(0,-13*h/41,h/41);return;}
    if(kind==='pine'||kind==='palm'){
      const palm=kind==='palm',s=h/(palm?31:33);
      ctx.save();ctx.scale(s,s);
      if(palm)drawPalmSprite(0,-18);else drawPineSprite(0,-13);
      ctx.restore();return;
    }
  }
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
  if(h*scale>=12){
    ctx.save();ctx.scale(1,h/36);
    rect(-r,-23,r*2,23,'#895838');rect(-r+2,-22,2*r-4,20,'#ffdf9f');
    drawHipRoof(0,-21,r+4,color);
    for(const side of [-1,1])drawPane(r*.65*side-4,-15,8,8);
    rect(-6,-16,12,16,'#473837');rect(-5,-15,10,15,'#3e7882');rect(2,-8,2,2,'#ffd781');
    ctx.restore();return;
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
  if(planeGhost){
    // Both sessions start at the same map point. Show the initial separation
    // across the wing until the plane pulls ahead of the jumper.
    const g=planeGhost,offset=skydive?-g.door*38*(1-flightProgress(skydive.time,0,1650)):0;
    add(g.x-Math.sin(p.heading)*offset,g.y+Math.cos(p.heading)*offset,Math.max(0,g.alt)+3,'plane',15,10);
  }
  for(let i=0;i<139;i++){
    const x=WORLD.left-1500+i*677%9200,y=-1600+i*1097%4900;
    add(x,y,132+i*79%230,'cloud',i,58);
  }
  objects.sort((a,b)=>b.z-a.z);
  for(const o of objects){
    ctx.save();ctx.translate(o.sx,o.sy);ctx.scale(o.scale,o.scale);
    ctx.globalAlpha*=Math.min(1,(3400-o.z)/1500,o.kind==='cloud'?o.z/145:1);
    flightSprite(o.kind,o.r,o.h,o.color,o.scale);ctx.restore();
  }
}
function drawFlightView(p){
  const w=WORLD.viewWidth,h=WORLD.viewHeight,span=Math.hypot(w,h),b=p.bailout;
  // Bailing out turns the pilot's view toward the side door.
  const turn=b?flightSmooth(Math.min(1,b.elapsed/PLANE_BAILOUT.turn)):0;
  if(b)p={...p,heading:p.heading+b.side*turn*1.45,climb:p.climb*(1-turn),bank:p.bank*(1-turn)};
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
  if(b){
    ctx.save();ctx.translate(-b.side*turn*w*1.15,0);drawPlanePanel(p,w,h);ctx.restore();
    drawPlaneDoorway(b,turn,w,h);
  }else drawPlanePanel(p,w,h);
  if(fade<1)rect(0,0,w,h,'rgba(255,246,211,'+.55*(1-fade)**2+')');
  ctx.restore();
}
function flightSmooth(t){return t*t*(3-2*t);}
function flightProgress(value,start,end){
  return flightSmooth(Math.max(0,Math.min(1,(value-start)/(end-start))));
}
// Look over the pilot's shoulder. The frame moves past the camera as the pilot
// pushes away. The last pose is also the first frame of drawSkydiveView().
function drawPlaneDoorway(b,turn,w,h){
  const e=b.elapsed,open=flightProgress(e,PLANE_BAILOUT.turn,PLANE_BAILOUT.door);
  const board=flightProgress(e,900,1160),push=flightProgress(e,1290,PLANE_BAILOUT.jump);
  const size=Math.min(w/480,h/300),cx=w/2+b.side*(1-turn)*w*1.15;
  const zoom=size*(1+4*flightProgress(e,1350,PLANE_BAILOUT.jump));
  ctx.save();ctx.translate(cx,h*.5);ctx.scale(-b.side*zoom,zoom);
  // Ribbed cabin lining, rubber seal, handholds and a nonslip sill.
  const edge=w/size;
  ctx.fillStyle='#304653';ctx.beginPath();ctx.rect(-edge*2,-h/size,edge*2+w/size*.65,h*2/size);
  ctx.roundRect(-81,-104,162,212,12);ctx.fill('evenodd');
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    for(const x of [110,170,230]){
      rect(x,-h/size,9,h*2/size,'#233946');rect(x,-h/size,2,h*2/size,'#59717b');
      for(let y=-120;y<=120;y+=40)ellipse(x+5,y,1.4,1.4,'#8aa2a6');
    }
    ctx.restore();
  }
  for(const [width,color] of [[16,'#142731'],[11,'#91a8a8'],[7,'#506973'],[3,'#192f3b']]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.roundRect(-81,-104,162,212,12);ctx.stroke();
  }
  rect(-85,105,170,10,'#20333d');rect(-85,105,170,2,'#d2ded3');
  for(let x=-76;x<78;x+=12)polygon([[x,109],[x+6,109],[x+2,114],[x-4,114]],'#ffbd49');
  // The far edge recedes as the door swings outward. Leave the window clear
  // so the same moving scenery stays visible through the glass and the opening.
  const angle=open*Math.PI/2,depth=.42*Math.sin(angle);
  const point=(u,v)=>[80-160*u*Math.cos(angle)/(1+depth*u),v/(1+depth*u)];
  const panel=(a,t,b,d)=>[point(a,t),point(b,t),point(b,d),point(a,d)];
  const glass=panel(.12,-86,.88,4);
  const outline=points=>{ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();};
  ctx.beginPath();outline(panel(0,-103,1,105));outline(glass);ctx.fillStyle='#c33b31';ctx.fill('evenodd');
  polygon(glass,'#baf3ff30');
  polygon([point(.32,-86),point(.44,-86),point(.74,4),point(.62,4)],'#ffffff36');
  characterLimb([...glass,glass[0]],'#263e4b',6-4*open);
  characterLimb([...glass,glass[0]],'#a9c2c0',1.5-open);
  for(const [y,end,color] of [[10,26,'#fff3d4'],[26,30,'#ffb543'],[32,102,'#9f302a']])polygon(panel(0,y,1,end),color);
  if(open<1)for(const y of [-94,95])for(let i=1;i<10;i++)characterEllipse(...point(i/10,y),1.2,1.2,'#ffad81');
  characterLimb([point(.88,50),point(.88,50-16*open),point(.69,50-16*open)],'#243e46',8);
  characterLimb([point(.88,49-16*open),point(.69,49-16*open)],'#f7c464',4);
  for(const side of [-1,1]){
    const x=side*84;
    characterLimb([[x,0],[x-side*6,6],[x-side*6,50],[x,55]],'#122936',8);
    characterLimb([[x,0],[x-side*6,6],[x-side*6,50],[x,55]],'#ffb236',4);
    for(const y of [-78,79])rect(x-5,y,10,14,'#758f95');
  }
  ctx.restore();
  if(board>0){
    const crouch=flightProgress(e,1140,1290)*(1-push);
    const y=h*.5+size*(138*(1-board)+27+9*crouch-41*push);
    drawSkydiver({time:e-PLANE_BAILOUT.jump,bank:0,chute:0},cx,y,size*(3.4-1.25*push),1-push);
  }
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

// Propwash sandstorm. Low prop blasts over Mainland Beach knock visitors over,
// launch umbrellas and court balls, and send the nearest lifeguard to complain.
// Everything here is session-only and recovers once the beach has been calm.
const BEACH_GUST_TUMBLE_MS=650, BEACH_GUST_DOWN_MS=5500, BEACH_GUST_RISE_MS=900;
const BEACH_GUST_FLIGHT_MS=3200, BEACH_GUST_RETURN_MS=11000, BEACH_GUST_COMPLAINT_MS=8000;
let beachGust=newBeachGust();
function newBeachGust(){return {dust:[],people:new Map(),props:new Map(),clock:0,dustClock:0,complaint:null};}
function resetBeachGust(){beachGust=newBeachGust();}
// The prop throws a widening cone aft. Below 40 ft, an airborne pass still
// scours the sand beneath and behind the plane.
function planeWash(){
  const p=planeSession;
  if(!p||p.phase==='crash')return null;
  const ax=-Math.cos(p.heading),ay=-Math.sin(p.heading);
  if(p.phase==='air'){
    const low=1-p.alt/40;
    if(low<=0)return null;
    return {x:player.x,y:player.y,ax,ay,power:low*(.55+.45*p.throttle),reach:70+60*low,behind:25};
  }
  const power=p.propPower*(1-.4*p.alt/PLANE_COCKPIT_FT);
  if(power<.08)return null;
  return {x:player.x+ax*18,y:player.y+ay*18,ax,ay,power,reach:60+190*power,behind:0};
}
function planeWashAt(x,y,w=planeWash()){
  if(!w)return null;
  const dx=x-w.x,dy=y-w.y,along=dx*w.ax+dy*w.ay,across=dy*w.ax-dx*w.ay;
  if(along<-w.behind||along>w.reach)return null;
  const width=beachWashWidth(along,w),spread=across/width;
  if(Math.abs(spread)>=1)return null;
  const strength=w.power*(1-Math.max(0,along)/w.reach)*(1-Math.abs(spread)**3);
  // Air fans outward slightly from the centre of the jet.
  const ox=w.ax-w.ay*spread*.5,oy=w.ay+w.ax*spread*.5,length=Math.hypot(ox,oy);
  return {strength,dx:ox/length,dy:oy/length};
}
function beachWashWidth(along,w){return 18+Math.max(0,along)*.55+w.behind;}
function onBeachSand(x,y){return y>beachShoreY(x)+2&&y<WORLD.height-4;}
function beachGustPeople(){
  const people=[];
  for(const p of beachSunbathers()){
    if(sunbatherReactions.get(p.i)?.kind==='flee')continue;
    people.push({key:'sun'+p.i,x:p.x,y:p.y+4,shirt:p.i%2?'#698f9c':'#cb8d71',skin:['#f0c896','#d6a174','#b98261'][p.i%3]});
  }
  VOLLEYBALL_COURTS.forEach((c,index)=>{
    if(volleyball?.index===index)return;
    const net=volleyballNets[index];
    if(net.burnAge!==null&&net.burnAge>=TREE_BURN_DURATION){
      for(const p of beachSoccerPlayers(c,net.burnAge-TREE_BURN_DURATION))
        people.push({key:'court'+index+':'+p.index,x:p.x,y:p.y,shirt:p.index<2?'#d98b70':'#6b9ea9',skin:p.index%2?'#c9916c':'#efc897'});
      return;
    }
    const busy=volleySprayReactions.get(index)?.actor;
    for(const p of ambientVolleyPlayers(index))if(p.actor!==busy)
      people.push({key:'court'+index+':'+p.actor,x:p.x,y:p.y,shirt:p.actor<2?'#d98b70':'#6b9ea9',skin:p.actor%2?'#d4a879':'#f2c992'});
  });
  for(let i=0;i<6;i++){
    if(frisbeeGame?.hostIndex===i)continue;
    const p=frisbeeHost(i);
    people.push({key:'walk'+i,x:p.x,y:p.y,shirt:'#9dad79',skin:i%2?'#c9916c':'#efc897'});
  }
  return people;
}
function beachGustProps(){
  const props=[];
  for(const u of burnableUmbrellas.values())if(u.burnAge===null)
    props.push({key:'umb'+u.x+','+u.y,kind:'umbrella',x:u.x,y:u.y,z:14,color:u.color});
  VOLLEYBALL_COURTS.forEach((_,index)=>{
    const ball=beachCourtBall(index);
    if(ball)props.push({key:'ball'+index,...ball});
  });
  return props;
}
function beachCourtBlown(index){
  if(beachGust.props.has('ball'+index))return true;
  for(const key of beachGust.people.keys())if(key.startsWith('court'+index+':'))return true;
  return false;
}
function advanceBeachGust(dt){
  if(dt<=0||document.querySelector('dialog[open]'))return;
  const g=beachGust,wash=planeWash();
  g.clock+=dt;
  if(!wash&&!g.dust.length&&!g.people.size&&!g.props.size&&!g.complaint)return;
  let blasted=false,hitX=0;
  if(wash){
    // Lift sand at a steady sample rate, independent of the frame rate.
    g.dustClock+=dt;
    while(g.dustClock>=30){
      g.dustClock-=30;
      for(let i=0;i<7;i++){
        const along=-wash.behind+Math.random()*(wash.reach+wash.behind),across=(Math.random()*2-1)*beachWashWidth(along,wash);
        const x=wash.x+wash.ax*along-wash.ay*across,y=wash.y+wash.ay*along+wash.ax*across;
        const air=planeWashAt(x,y,wash);
        if(!air||air.strength<.12||!onBeachSand(x,y))continue;
        blasted=true;hitX=x;
        if(g.dust.length>=420)continue;
        const speed=60+170*air.strength;
        g.dust.push({x,y,vx:air.dx*speed+(Math.random()-.5)*30,vy:air.dy*speed+(Math.random()-.5)*30,
          age:0,life:1100+Math.random()*1100,size:3+Math.random()*6,strength:air.strength,tone:Math.floor(Math.random()*3)});
      }
    }
  }else g.dustClock=0;
  for(const d of g.dust){
    d.age+=dt;const drag=Math.exp(-dt/700);
    d.x+=d.vx*dt/1000;d.y+=d.vy*dt/1000;d.vx*=drag;d.vy*=drag;
  }
  g.dust=g.dust.filter(d=>d.age<d.life);
  // Visitors fall over, tumble downwind, stay down until calm, then walk home.
  const homes=new Map(beachGustPeople().map(p=>[p.key,p]));
  for(const p of homes.values()){
    const air=wash&&onBeachSand(p.x,p.y)?planeWashAt(p.x,p.y-6,wash):null;
    const fallen=g.people.get(p.key);
    if(air&&air.strength>.28&&(!fallen||fallen.phase==='rising'||fallen.phase==='returning')){
      blasted=true;hitX=p.x;
      const from=fallen||p;
      g.people.set(p.key,{shirt:p.shirt,skin:p.skin,x:from.x,y:from.y,phase:'tumble',elapsed:0,calm:0,
        vx:air.dx*(30+45*air.strength),vy:air.dy*(30+45*air.strength),spin:air.dx<0?-1:1});
    }
  }
  for(const [key,f] of g.people){
    const home=homes.get(key);
    if(!home){g.people.delete(key);continue;}
    const air=wash?planeWashAt(f.x,f.y-4,wash):null;
    f.elapsed+=dt;
    if(air&&air.strength>.15&&f.phase!=='tumble'){f.calm=0;if(f.phase==='down'){f.x+=air.dx*air.strength*12*dt/1000;f.y+=air.dy*air.strength*12*dt/1000;}}
    else f.calm+=dt;
    if(f.phase==='tumble'){
      const t=dt/1000*Math.max(0,1-f.elapsed/BEACH_GUST_TUMBLE_MS)*2;
      f.x+=f.vx*t;f.y+=f.vy*t;
      if(f.elapsed>=BEACH_GUST_TUMBLE_MS){f.phase='down';f.elapsed=0;}
    }else if(f.phase==='down'&&f.calm>=BEACH_GUST_DOWN_MS){f.phase='rising';f.elapsed=0;}
    else if(f.phase==='rising'&&f.elapsed>=BEACH_GUST_RISE_MS){f.phase='returning';f.elapsed=0;}
    else if(f.phase==='returning'){
      const dx=home.x-f.x,dy=home.y-f.y,distance=Math.hypot(dx,dy),step=45*dt/1000;
      if(distance<=step){g.people.delete(key);continue;}
      f.x+=dx/distance*step;f.y+=dy/distance*step;f.facing=dx<0?-1:1;
    }
    f.y=Math.max(f.y,beachShoreY(f.x)+4);
  }
  // Umbrellas lift away and balls skip downwind until they leave the scene.
  for(const prop of beachGustProps()){
    if(g.props.has(prop.key))continue;
    const air=wash?planeWashAt(prop.x,prop.y,wash):null;
    if(!air||air.strength<(prop.kind==='umbrella'?.22:.16))continue;
    blasted=true;hitX=prop.x;
    const speed=(prop.kind==='umbrella'?90:120)+90*air.strength;
    g.props.set(prop.key,{...prop,home:{x:prop.x,y:prop.y},vx:air.dx*speed,vy:air.dy*speed,
      vz:prop.kind==='umbrella'?55:70,elapsed:0,calm:0,spin:air.dx<0?-1:1});
  }
  for(const [key,prop] of g.props){
    prop.elapsed+=dt;
    const air=wash?planeWashAt(prop.home.x,prop.home.y,wash):null;
    if(air&&air.strength>.12)prop.calm=0;else prop.calm+=dt;
    if(prop.elapsed<BEACH_GUST_FLIGHT_MS){
      const s=dt/1000;
      prop.x+=prop.vx*s;prop.y+=prop.vy*s;prop.z+=prop.vz*s;
      if(prop.kind==='umbrella')prop.vz+=(18-prop.vz)*(1-Math.exp(-s*1.5));
      else{
        prop.vz-=260*s;
        if(prop.z<=0){prop.z=0;prop.vz=Math.abs(prop.vz)*.55;prop.vx*=.85;prop.vy*=.85;}
      }
    }
    if(prop.elapsed>=BEACH_GUST_FLIGHT_MS&&prop.calm>=BEACH_GUST_RETURN_MS)g.props.delete(key);
  }
  // The nearest lifeguard heads over to complain while the blasting continues.
  if(blasted&&planeSession){
    if(!g.complaint){
      const guard=BEACH_LIFEGUARDS.reduce((best,p,i)=>!beachLifeguards[i].rebuild&&(best<0||Math.abs(p.x-hitX)<Math.abs(BEACH_LIFEGUARDS[best].x-hitX))?i:best,-1);
      if(guard>=0)g.complaint={guard,remaining:BEACH_GUST_COMPLAINT_MS,told:false};
    }else g.complaint.remaining=BEACH_GUST_COMPLAINT_MS;
  }else if(g.complaint){
    g.complaint.remaining-=dt;
    if(g.complaint.remaining<=0||!planeSession)g.complaint=null;
  }
}
function lifeguardComplaining(i){return beachGust.complaint?.guard===i&&!!planeSession;}
// Headwinds slow the guard, and gusts can push them back a step.
function lifeguardWindStep(guard,step,dt){
  const air=planeWashAt(guard.x,guard.y-8),s=air?.strength||0;
  // Sideways wind tips the guard over; a head-on blast makes them sway and stagger.
  const lean=air?-air.dx*s*.55+s*.2*Math.sin(beachGust.clock*.016+guard.x):0;
  guard.windLean=(guard.windLean||0)+(lean-(guard.windLean||0))*(1-Math.exp(-dt/150));
  guard.windStrength=s;
  if(!s)return step;
  // About a quarter of the time a gust shoves them back; otherwise they inch forward.
  const gust=Math.sin(beachGust.clock*.0035+guard.x*.01)>.7;
  return gust?-step*.18*s:step*Math.max(.12,1-.9*s);
}
function drawGustPerson(f){
  const {x,y,phase,elapsed,shirt,skin,spin}=f;
  if(phase==='returning'){
    ctx.save();ctx.translate(x,y);ctx.scale(f.facing||1,1);ctx.translate(-x,-y);
    beachPerson(x,y,shirt,skin,0);ctx.restore();return;
  }
  const angle=phase==='tumble'?spin*(elapsed/BEACH_GUST_TUMBLE_MS)*Math.PI*2.5:
    phase==='down'?spin*Math.PI/2:spin*Math.PI/2*(1-elapsed/BEACH_GUST_RISE_MS);
  if(phase==='down')ellipse(x,y+1,12,3,'#a48e6344');
  ctx.save();ctx.translate(x,y-6);ctx.rotate(angle);
  beachPerson(0,6,shirt,skin,phase==='rising'?0:1);
  ctx.restore();
  if(phase==='down'){
    // A drift of sand piles up against the fallen visitor.
    ellipse(x-spin*3,y+2,9,2.6,'#e6cf98');ellipse(x-spin*8,y+1,5,2,'#f1dfae');
    const t=f.elapsed*.004;
    for(let i=0;i<3;i++)ellipse(x+Math.cos(t+i*2.1)*5,y-9+Math.sin(t+i*2.1)*1.6,1,1,'#fff2c2');
  }
}
function drawBeachGustPeople(atDepth=drawImmediately){
  for(const f of beachGust.people.values()){
    if(f.x<camera.x-30||f.x>camera.x+WORLD.viewWidth+30)continue;
    atDepth(f.y,()=>drawGustPerson(f));
  }
}
function drawGustBall(kind,x,y){
  if(kind==='soccer'){
    ellipse(x,y,3,3,'#fff8e5');
    for(const offset of [0,Math.PI])ellipse(x+1.6*Math.cos(frame*.5+offset),y+1.3*Math.sin(frame*.5+offset),1,.9,'#374645');
    return;
  }
  ellipse(x,y,3,3,'#f9efcf');
  ctx.strokeStyle='#bd9459';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(x,y,2,-1+frame*.4,1.8+frame*.4);ctx.stroke();
}
function drawBeachGust(){
  const g=beachGust;
  for(const prop of g.props.values()){
    if(prop.elapsed>=BEACH_GUST_FLIGHT_MS)continue;
    const fade=Math.min(1,(BEACH_GUST_FLIGHT_MS-prop.elapsed)/600);
    ctx.save();ctx.globalAlpha*=fade;
    ellipse(prop.x+2,prop.y+2,prop.kind==='umbrella'?12:3.5,prop.kind==='umbrella'?3:1.3,'#7f6a4433');
    if(prop.kind==='umbrella'){
      // Tumbling canopy: the umbrella flips end over end as it climbs away.
      ctx.translate(prop.x,prop.y-prop.z);ctx.rotate(prop.spin*prop.elapsed*.006);
      ctx.scale(1,Math.cos(prop.elapsed*.011));
      drawBeachUmbrellaSprite(0,8,prop.color,false);
    }else drawGustBall(prop.kind,prop.x,prop.y-prop.z-1.5);
    ctx.restore();
  }
  // Billowing sand: soft clouds that rise and swell, with grit streaks while fast.
  for(const d of g.dust){
    const t=d.age/d.life,alpha=(1-t)*(t<.12?t/.12:1)*(.35+.5*d.strength);
    ctx.save();ctx.globalAlpha*=alpha;
    ellipse(d.x,d.y-5-t*14,d.size*(1.3+t*2.6),d.size*(.8+t*1.6),['#d9b878','#ecd39f','#c19a5c'][d.tone]);
    ctx.globalAlpha*=.8;
    ellipse(d.x-d.size*.4,d.y-7-t*14,d.size*(.7+t*1.4),d.size*(.45+t*.9),'#f7e6bb');
    if(t<.45){
      ctx.globalAlpha=alpha;
      characterLimb([[d.x,d.y-3],[d.x-d.vx*.07,d.y-3-d.vy*.07]],'#a98551',.8);
    }
    ctx.restore();
  }
  drawLifeguardComplaint();
}
function drawLifeguardComplaint(){
  const c=beachGust.complaint;
  if(!c||!planeSession)return;
  const guard=beachLifeguards[c.guard];
  if(guard.warning!=='plane')return;
  const {x,y}=guard;
  ctx.font='bold 7px monospace';ctx.textAlign='center';
  if(guard.phase==='waving'){
    rect(x-47,y-49,94,13,'#fff6dd');ctx.fillStyle='#a03f36';ctx.fillText('STOP BLASTING SAND!',x,y-40);
  }else if(guard.phase==='running'){
    const shout=Math.floor(guard.gait/40)%2?'HEY!':'STOP!';
    rect(x-15,y-41,30,11,'#fff6dd');ctx.fillStyle='#a03f36';ctx.fillText(shout,x,y-33);
  }
}
