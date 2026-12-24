'use strict';

// The island explorer stays safely at the departure pier. Only the village coordinates
// belong to the adventure save. Borrowed equipment and trail marks are local.
const fences=[[752,690],[488,804],[585,595],[400,353],[878,400],[945,602],[245,545]];
const fenceSections=fences.map(([x,y])=>[0,1,2].map(i=>({x:x+23*i,y})));
const fenceRails=fenceSections.flat();
function besideRail(x,y,rail){
  return Math.abs(y-rail.y)<9&&x>rail.x-9&&x<rail.x+32;
}
const snowmen=[[785,806],[558,444],[1200,290],[319,672]];
const VILLAGE={west:-2880,width:4320,height:1000,landing:{x:720,y:778}};
const villageTreeCount=430;
const villageSites=[
  {x:655,y:839,name:'Ferry terminal',kind:'ferry',color:'#23678a'},
  {x:858,y:747,name:'Ski shack',kind:'skis',color:'#248377'},
  {x:382,y:544,name:'Snowmobile shack',kind:'snowmobile',color:'#b44136'},
  {x:1110,y:551,name:'Snowcat shack',kind:'snowcat',color:'#bd6925'},
  {x:575,y:711,name:'Cocoa House',kind:'cocoa',color:'#a63c42'},
  {x:720,y:491,name:'Hockey rink',kind:'hockey',color:'#3166a0',sport:'Hockey',w:125,h:66},
  {x:209,y:325,name:'Summit Lodge',kind:'slope',color:'#b14335',sport:'Downhill skiing'},
  {x:1060,y:295,name:'Curling club',kind:'curling',color:'#36638e',sport:'Curling',w:110,h:42},
  {x:646,y:242,name:'Star Observatory',kind:'stars',color:'#604c90'},
  {x:1212,y:755,name:'Pine Library',kind:'books',color:'#2d8172'},
  {x:947,y:687,name:'Reforestation House',kind:'forest',color:'#147455'},
  {x:234,y:756,name:'Weather Station',kind:'weather',color:'#276599'}
];
const villageLessons=villageSites.filter(s=>!['forest','ferry','snowmobile','snowcat'].includes(s.kind));
let snow=null,villageTrees=null;
function pineDistance(tree,x,y){
  return Math.hypot(x-tree.x,y-tree.y)-tree.size*10;
}
// Along a ramp, allow the middle lane to pass under overhanging branches.
// Check the tree position so clearance starts before the blade reaches the toe.
function besideJumpLane(tree,y){
  return Math.abs(tree.y-y)>=10&&snow?.jumps.some(hill=>
    Math.abs(y-hill.y)<=18&&Math.abs(tree.y-hill.y)>=14&&
    tree.x>=hill.left-44-27&&tree.x<=hill.right+44+27);
}
function blockingPine(x,y){
  return villageTrees.find(tree=>pineDistance(tree,x,y)<7&&!besideJumpLane(tree,y));
}
function villageWalkable(x,y,vehicle=false){
  return villageGround(x,y,true)&&(vehicle||(
    !fenceRails.some(rail=>besideRail(x,y,rail)&&!snow?.brokenRails.has(rail))&&
    !villageLamps.some(lamp=>besideLamp(x,y,lamp)&&!snow?.fallenLamps.has(lamp))))&&!blockingPine(x,y);
}
function besideLamp(x,y,[u,v]){
  return Math.hypot(x-u,y-v)<9;
}
function villageGround(x,y,ignoreBreakables=false){
  return x>=VILLAGE.west+70&&x<=1370&&y>=198&&y<=857&&!villageSites.some(s=>
    s.w ? Math.abs(x-s.x)<s.w+15&&Math.abs(y-s.y)<s.h+16 :
      Math.abs(x-s.x)<46&&y>s.y-40&&y<s.y+10) &&
    // Keep the parking bays clear even when a borrowed machine returns on exhaustion.
    !villageSites.some(s=>['snowcat','snowmobile'].includes(s.kind)&&
      Math.abs(x-s.x-37)<24&&Math.abs(y-s.y-19)<12) &&
    (ignoreBreakables||(!fenceRails.some(rail=>besideRail(x,y,rail))&&
      !villageLamps.some(lamp=>besideLamp(x,y,lamp)))) &&
    !(Math.abs(x-312)<9&&Math.abs(y-339)<9);
}
function loadVillageForest(profile,loaded){
  const positions={};
  function collect(saved){
    for(const [id,point] of Object.entries(saved??{})){
      if(/^\d{1,3}$/.test(id)&&Number(id)<villageTreeCount&&Array.isArray(point)&&point.length===2&&
        point.every(Number.isFinite)&&villageGround(...point))positions[id]=point;
    }
  }
  // An empty profile forest is an explicit reset. Never import stale age saves over it.
  if(profile.plowedTrees===undefined){
    for(const age of AGE_LEVELS){
      if(age===ageLevel)continue;
      try{collect(JSON.parse(localStorage.getItem(progressKey(profile.id,age)))?.plowedTrees);}
      catch{ /* Ignore unreadable older saves. */ }
    }
    collect(loaded.plowedTrees);
  }else collect(profile.plowedTrees);
  profile.plowedTrees=positions;
  delete loaded.plowedTrees;
}
const snowfallDuration=30000;
function visitWeatherStation(quiz=false){
  const dialog=$('#weatherStation');
  if(!dialog.open||!snow)return;
  const station=villageSites[villageNearby()];
  if(station?.kind!=='weather')return;
  dialog.close();
  if(quiz){villageQuestion(station);return;}
  if(snow.snowfall||snow.plows)return;
  releasePlow();
  // Commit the reset now. Only pre-storm passes fill back in during play.
  snow.burying={routes:villageRoutes(),marks:snow.trail.filter(mark=>mark.ride==='snowcat')};
  state.groomedTrails=[];
  snow.trail=snow.trail.filter(mark=>mark.ride!=='snowcat');
  snow.snowfall=snowfallDuration;
  save();
  canvas.focus({preventScroll:true});
  toast('Heavy snow for 30 seconds! Plowed roads will fill in.');
}
function replantVillage(){
  const dialog=$('#replantConfirm');
  if(!dialog.open||!snow||villageSites[villageNearby()]?.kind!=='forest')return;
  releasePlow();
  snow.brushes.clear();
  currentProfile().plowedTrees={};
  villageTrees=villageForest();
  dialog.close();save();canvas.focus({preventScroll:true});
  toast('The pines are back in their original spots!');
}
function restoreVillage(resize=true){
  if(snow?.ski)leaveSlope();
  const wasHere=!!snow;
  const p=state.village;
  snow=null;
  if(p){
    villageTrees=villageForest();
    state.groomedTrails??=[];
    for(const tree of villageTrees){
      const moved=currentProfile().plowedTrees[tree.id];
      if(Array.isArray(moved)&&villageGround(...moved)) [tree.x,tree.y]=moved;
    }
    snow={view:WORLD,liftProgress:0,snowfall:0,plows:null,wipeout:null,imprints:[],climbing:false,gliding:false,ride:'skis',jumps:restoreMeadowJumps(currentProfile()),shovel:null,fallenShovels:new Map(),toss:null,dx:0,dy:1,stride:0,depth:0,moving:false,trail:[],target:null,brushes:new Map(),fallen:new Map(),brokenRails:new Map(),fallenLamps:new Map(),raised:false,pushing:new Set(),cut:null};
    if(![p.x,p.y].every(Number.isFinite)||!villageWalkable(p.x,p.y,true))state.village={...VILLAGE.landing};
    // A reload can put the skier directly on a previously knocked-down snowman.
    knockOverSnowmen(1,0,800);
    // Do not rebuild a rail through an explorer saved in the opening.
    for(const rail of fenceRails)if(besideRail(state.village.x,state.village.y,rail))
      snow.brokenRails.set(rail,{age:500,dir:1});
    for(const lamp of villageLamps)if(besideLamp(state.village.x,state.village.y,lamp))
      snow.fallenLamps.set(lamp,{age:500,dx:1,dy:0});
    state.ferryAboard=false;
  }
  if(wasHere||p)updateBoatInstruments();
  $('.map-stage').setAttribute('data-world',p?'village':'island');
  if(wasHere||p)canvas.setAttribute('aria-label',p?'Frostpine Village. Ski with WASD, the arrows or joystick. Press E at a stop and X to return to skis.':islandCanvasLabel);
  $('.hud-explorer strong').textContent=p?'FROSTPINE VILLAGE':'SKYSEED ISLAND';
  $('#villageSkis').hidden=true;updatePlowButton();
  keys.clear();near=-1;
  if(resize&&wasHere!==!!snow)resizeMap();
}
function canVisitVillage(){
  return currentProfile().villagePass===true&&!snow&&!ferryCrossing&&!boating&&!swimming&&
    !voyage&&!fishingActive&&!shoreRecovery&&!walkingHop&&!beachTransfer&&!dragonFlight&&
    !wakeboardRide&&!windsurfSession&&!planeSession&&!skydive&&!rocketSession&&!yachtSession&&
    !surfSession&&!frisbeeGame&&!volleyball&&!bajaRace&&!redlineRace&&!!nearbyFerryDock();
}
function enterVillage(){
  if(ferryCrossing?.phase==='arrived'){
    resetCrossing();
    boating=false;resetBoatMotion();
    const berth=dockedBoatPose(dock,'ferry');
    boatPosition={x:berth.x,y:berth.y};boatMotion.heading=berth.heading;
    player.x=dock.x;player.y=dock.y-18;
  }else if(!canVisitVillage())return;
  closeMapPanel();
  state.village={...VILLAGE.landing};
  restoreVillage();update();canvas.focus({preventScroll:true});
}
function nearLift(){
  return Math.hypot(state.village.x-312,state.village.y-327)<43;
}
function villageNearby(){
  if(!snow||snow.ski)return -1;
  const p=state.village;
  if(shovelAction())return villageSites.length;
  if(nearLift())return villageSites.findIndex(s=>s.kind==='slope');
  return villageSites.findIndex(s=>s.w?
    Math.abs(s.x-p.x)<=s.w+28&&Math.abs(s.y-p.y)<=s.h+28:
    Math.hypot(s.x-p.x,s.y+12-p.y)<54);
}
const skiPaint=[
  ['Teal','#2196a4'],['Coral','#f34152'],['Gold','#ffca35'],['Lime','#94db46'],
  ['Blue','#3862ec'],['Purple','#a352ec'],['Snow','#ffffff'],['Ink','#192848']
];
const skiLengths=[.8,1,1.2];
const standardSkis={size:1,bands:Array(12).fill(0)};
function normalizeSkis(design){
  if(Number.isInteger(design?.size)&&skiLengths[design.size]&&
    Array.isArray(design.bands)&&design.bands.length===12&&
    design.bands.every(i=>Number.isInteger(i)&&skiPaint[i]))return {size:design.size,bands:design.bands};
}
function openSkiShack(site){
  const dialog=$('#skiShack'),saved=currentProfile().skis||standardSkis;
  const draft={size:saved.size,bands:saved.bands.slice()};
  let brush=1;
  const lengths=['Short','Medium','Long'];
  $('#skiLengths').innerHTML=lengths.map((name,i)=>'<button id="skiSize'+i+'">'+name+'</button>').join('');
  $('#skiPalette').innerHTML=skiPaint.map(([name,color],i)=>
    '<button id="skiColor'+i+'" aria-label="'+name+'" title="'+name+'" style="background-color:'+color+'"></button>').join('');
  $('#skiBench').innerHTML=[0,6].map(start=>'<div class="ski-deck">'+
    draft.bands.slice(start,start+6).map((_,i)=>(i===3?'<span></span>':'')+
      '<button id="skiBand'+(start+i)+'"></button>').join('')+'</div>').join('');
  function preview(){
    lengths.forEach((_,i)=>$('#skiSize'+i).setAttribute('aria-pressed',i===draft.size));
    $('#skiBench').style.width=100*skiLengths[draft.size]/skiLengths[2]+'%';
    skiPaint.forEach((_,i)=>$('#skiColor'+i).setAttribute('aria-pressed',i===brush));
    draft.bands.forEach((color,i)=>{
      const band=$('#skiBand'+i);
      band.style.backgroundColor=skiPaint[color][1];
      band.setAttribute('aria-label',(i<6?'Top':'Bottom')+' ski, stripe '+(i%6+1)+', '+skiPaint[color][0]);
    });
  }
  lengths.forEach((_,i)=>$('#skiSize'+i).onclick=()=>{draft.size=i;preview();});
  skiPaint.forEach((_,i)=>$('#skiColor'+i).onclick=()=>{brush=i;preview();});
  draft.bands.forEach((_,i)=>$('#skiBand'+i).onclick=()=>{draft.bands[i]=brush;preview();});
  $('#skiMix').onclick=()=>{
    const pattern=Array.from({length:6},()=>Math.floor(Math.random()*skiPaint.length));
    draft.bands=pattern.concat(pattern);preview();
  };
  $('#skiEquip').onclick=()=>{
    if(!dialog.open||!snow)return;
    currentProfile().skis=draft;
    dialog.close();villageRide('skis');
  };
  $('#skiQuiz').onclick=()=>{dialog.close();villageQuestion(site);};
  preview();dialog.showModal();
}

// The six painted sections flank a fixed binding. Project them with the boot
// so the same artwork follows a stride, a ramp or a tumbling ski.
function drawPaintedSki(a,project){
  const {size,bands}=currentProfile().skis||standardSkis;
  const point=u=>project(u*skiLengths[size],u===14?1.5:0);
  const edge=[-13,0,11,14].map(point);
  characterLimb(edge,'#163b57',2.8);
  characterLimb(edge,skiPaint[0][1],1.3);
  const stops=[-13,-9,-6,-3,3,7,11,14];
  for(let i=0;i<6;i++){
    const color=bands[(a<0?0:6)+i],j=i<3?i:i+1;
    if(color)characterLimb([point(stops[j]),point(stops[j+1])],skiPaint[color][1],1.5);
  }
}
function villagePrompt(s){
  if(s?.kind==='slope'&&nearLift())return 'E · Ride lift';
  if(s?.kind==='skis')return 'E · Design skis';
  if(!s)return shovelAction().label;
  if(s.kind==='weather')return 'E · Weather Station';
  if(s.kind==='forest')return 'E · Replant trees';
  if(s.kind==='ferry')return 'E · Free ferry home';
  if(s.kind==='snowmobile'||s.kind==='snowcat')return snow.ride===s.kind?'E · Return '+s.kind:'E · Ride '+s.kind;
  return 'E · '+s.name+' quiz';
}
function villageRide(ride){
  if(!snow||ride!=='skis'&&ride!=='walking'&&!requireActivityPower())return;
  if(snow.wipeout?.rollover)snow.wipeout=null;
  releasePlow();snow.raised=false;
  snow.sled=ride==='snowmobile'?{speed:0,bar:0,lean:0,stance:0,tread:0,air:null,landing:0,spray:[],emission:0}:null;
  if(snow.sled){
    snow.dx=-1;snow.dy=0;
  }
  if(ride!=='walking'){snow.shovel=null;snow.toss=null;}
  snow.drag=null;snow.climbing=false;snow.gliding=false;snow.ride=ride;updateBoatInstruments();keys.clear();snow.moving=false;
  $('#villageSkis').hidden=ride==='skis';updatePlowButton();
  canvas.focus({preventScroll:true});save();
}
function villageQuestion(s=null){
  // Start each venue in a different part of the same bank, then wrap so
  // there is always a new discovery available until the bank is complete.
  const start=s?Math.floor(villageLessons.indexOf(s)*questions.length/villageLessons.length):0;
  const ids=questions.map((_,i)=>(start+i)%questions.length);
  keys.clear();
  openDiscoverySite({name:'Frostpine Village',...s,ids});
}
function useVillageSite(){
  if(snow.ski)return;
  const action=shovelAction();
  if(action){
    if(snow.shovel)shovelSnow();
    else{
      snow.fallenShovels.delete(action.jump);
      snow.shovel=action.jump;
      villageRide('walking');
    }
    canvas.focus({preventScroll:true});return;
  }
  const s=villageSites[villageNearby()];if(!s)return;
  closeMapPanel();keys.clear();
  if(s.kind==='weather'){
    $('#requestSnowfall').disabled=!!(snow.snowfall||snow.plows);
    $('#requestSnowfall').textContent=snow.snowfall?'Snowfall in progress':snow.plows?'Plows at work':'Request snowfall';
    $('#weatherStation').showModal();$('#cancelSnowfall').focus();return;
  }
  if(s.kind==='forest'){
    if(!Object.keys(currentProfile().plowedTrees).length){
      toast('Every pine is already in its original spot.');return;
    }
    $('#replantConfirm').showModal();$('#cancelReplant').focus();return;
  }
  if(s.kind==='ferry'){
    delete state.village;restoreVillage();update();canvas.focus({preventScroll:true});
    toast('Welcome back to Skyseed Island!');return;
  }
  if(s.kind==='snowmobile'||s.kind==='snowcat'){
    villageRide(snow.ride===s.kind?'skis':s.kind);return;
  }
  if(s.kind==='slope'&&nearLift())return boardLift();
  if(s.kind==='skis')return openSkiShack(s);
  villageQuestion(s);
}
function villageKey(e,k){
  if(snow.ski){
    if(k==='escape')return leaveSlope();
    if(Object.hasOwn(skiTricks,k)){
      e.preventDefault();
      if(e.repeat)return;
      if(snow.ski.y)skiTrick(snow.ski,k);
      else if(k===' '&&!snow.ski.fall)keys.add(k);
      return;
    }
    if(k==='e'||k==='x')return;
  }
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
    e.preventDefault();keys.add(k);
  }else if(k===' '&&snow.shovel){
    e.preventDefault();if(!e.repeat)shovelSnow();
  }else if(k===' '&&snow.sled){
    e.preventDefault();
    if(!e.repeat&&!keys.has(k)&&snow.sled.air)startSledTrick(snow.sled.air);
    keys.add(k);
  }else if(k===' '&&snow.ride==='snowcat'){
    e.preventDefault();if(!e.repeat)toggleVillagePlow();
  }else if(k==='e'||k==='x'){
    e.preventDefault();if(e.repeat)return;
    if(k==='x')villageRide('skis');else if(!snow.shovel||!shovelAction())useVillageSite();
  }
}
function villageClick(e){
  if(snow.ski)return;
  const r=canvas.getBoundingClientRect();
  const x=camera.x+(e.clientX-r.left)*snow.view.viewWidth/r.width;
  const y=camera.y+(e.clientY-r.top)*snow.view.viewHeight/r.height;
  if(nearLift()&&Math.hypot(x-312,y-321)<32)return useVillageSite();
  const sign=villageSigns.find(b=>Math.abs(b.x-x)<=b.half+4&&Math.abs(b.y-(villagePostHeight+5)*b.scale-y)<13);
  if(sign){guideVillage(sign.site);return;}
  const i=villageSites.findIndex(s=>Math.abs(s.x-x)<(s.w||58)&&y>s.y-(s.h||88)&&y<s.y+(s.h||28));
  if(i!==-1&&i===villageNearby())useVillageSite();
  else if(i!==-1)guideVillage(villageSites[i]);
  else canvas.focus({preventScroll:true});
}
function guideVillage(s){
  if(s===villageSites[villageNearby()]){useVillageSite();return;}
  closeMapPanel();snow.target=s;canvas.focus({preventScroll:true});
  toast('Follow the gold arrow to '+s.name+'.');
}
function villageJournal(){
  $('#journalList').innerHTML=villageSites.map((s,i)=>{
    const info=s.kind==='slope'?'Quiz at lodge · Ride lift to the right':s.sport?s.sport+' coming soon · Quiz open':s.kind==='ferry'?'Free trip back to Skyseed Island':
      s.kind==='skis'?'Design your skis · Quiz':
      s.kind==='weather'?'Request snowfall to clear plow tracks · Quiz · up to 20 energy':
      s.kind==='forest'?'Return all pines to their original spots':
      villageLessons.includes(s)?'Discoveries · up to 20 energy':'Borrow for free · Uses energy';
    return '<button class="journal-row" data-village="'+i+'"><span>❄</span><span><strong>'+s.name+'</strong><small>'+info+'</small></span><span>'+(s===villageSites[villageNearby()]?'Visit':'Guide me')+' ›</span></button>';
  }).join('');
  document.querySelectorAll('[data-village]').forEach(b=>b.onclick=()=>guideVillage(villageSites[+b.dataset.village]));
  openMapPanel('journal');
}
function knockOverSnowmen(dx,dy,age=0){
  const p=state.village;
  for(const man of snowmen){
    if(!snow.fallen.has(man)&&Math.hypot(p.x-man[0],p.y-man[1])<17)
      snow.fallen.set(man,{age,dx,dy});
  }
}

function updatePlowButton(){
  const button=$('#villagePlow');
  button.hidden=snow?.ride!=='snowcat';
  button.textContent=snow?.raised?'Lower plow':'Raise plow';
}
function releasePlow(){
  snow.pushing.clear();
  snow.cut=null;
}
function toggleVillagePlow(){
  if(snow?.ride!=='snowcat')return;
  releasePlow();
  snow.raised=!snow.raised;
  updatePlowButton();
  canvas.focus({preventScroll:true});
}
function groomVillage(x,y,p){
  const routes=state.groomedTrails;
  if(!snow.cut){
    snow.cut=[[x,y],[p.x,p.y]];
    routes.push(snow.cut);
    return;
  }
  // Extend straight runs in place, keeping corners and separate blade passes.
  const path=snow.cut,[a,b]=path.at(-2),u=x-a,v=y-b;
  const dx=p.x-x,dy=p.y-y;
  if(u*dx+v*dy>0&&Math.abs(u*dy-v*dx)<.04*Math.hypot(u,v)*Math.hypot(dx,dy))
    path[path.length-1]=[p.x,p.y];
  else path.push([p.x,p.y]);
}
function pushVillageTrees(p,dx,dy){
  const distance=Math.hypot(dx,dy);
  if(!distance)return false;
  const inLane=tree=>!besideJumpLane(tree,p.y+dy);
  const group=new Set([...snow.pushing].filter(inLane));
  for(const tree of villageTrees){
    const x=tree.x-p.x,y=tree.y-p.y;
    const forward=(x*dx+y*dy)/distance,side=(x*dy-y*dx)/distance;
    if(forward>0&&forward<27+distance&&inLane(tree)&&
      (Math.abs(side)<21||pineDistance(tree,p.x+dx,p.y+dy)<7))group.add(tree);
  }
  // Check the entire pile before moving any trunk, including newly contacted pines.
  for(const tree of group){
    const x=tree.x+dx,y=tree.y+dy;
    if(!villageGround(x,y)||Math.hypot(x-VILLAGE.landing.x,y-VILLAGE.landing.y)<28)return false;
    for(const next of villageTrees){
      if(!group.has(next)&&Math.hypot(next.x-x,next.y-y)<10*(tree.size+next.size)&&
        (next.x-tree.x)*dx+(next.y-tree.y)*dy>0&&inLane(next))group.add(next);
    }
  }
  for(const tree of group){
    tree.x+=dx;tree.y+=dy;
    currentProfile().plowedTrees[tree.id]=[tree.x,tree.y];
  }
  snow.pushing=group;
  return true;
}

// Match the wind-sculpted crests in the western meadows.
function meadowCrest(x){
  return 220-24*Math.sin(x/85)-13*Math.sin(x/47);
}
function meadowRise(x,y){
  return seaClamp((180-x)/260,0,1)*14*Math.cos((y-meadowCrest(x))/24);
}
// Each crest runs north-south. Approach from either side across the slope.
const meadowJumps=[[-520,615],[-920,615],[-585,300],[-1080,300],[-935,760]];
// Two 44-unit slopes plus one shovel stroke of level snow between them.
const jumpLipSpacing=2*44+12;
function jumpConflict(a,b){
  return Math.abs(a.y-b.y)<84&&b.left-a.right<jumpLipSpacing&&a.left-b.right<jumpLipSpacing;
}
function buildableMeadow(x,y){
  // Keep both approaches, the shovel and the front landing in walkable snow.
  return x>=VILLAGE.west+140&&x<=-70&&y>=240&&y<=800;
}
function jumpOrigins(saved){
  const origins=meadowJumps.filter(([x,y])=>saved?.[x+','+y]?.removed!==true);
  for(const [key,shape] of Object.entries(saved??{})){
    if(shape?.custom!==true||shape.removed===true)continue;
    const [x,y]=key.split(',').map(Number);
    if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||key!==x+','+y||!buildableMeadow(x,y))continue;
    if(origins.some(([u,v])=>Math.abs(u-x)<jumpLipSpacing&&Math.abs(v-y)<84))continue;
    origins.push([x,y,true]);
  }
  return origins;
}
// Key by the original peak so reordering the meadow cannot move a build.
function normalizeJumpShapes(saved){
  const shapes={};
  for(const [x,y] of meadowJumps){
    const key=x+','+y;
    if(saved?.[key]?.removed===true)shapes[key]={removed:true};
  }
  for(const [x,y,custom] of jumpOrigins(saved)){
    const key=x+','+y,shape=saved?.[key];
    if(!shape)continue;
    const {left,right,height}=shape;
    if(![left,right,height].every(Number.isSafeInteger))continue;
    if(height<5||height>50||height%5)continue;
    if(left<VILLAGE.west||left>x||right<x||right>VILLAGE.west+VILLAGE.width)continue;
    if((x-left)%12||(right-x)%12)continue;
    shapes[key]={left,right,height};
    if(custom)shapes[key].custom=true;
  }
  // Older saves allowed extensions through another ramp. Undo one stroke
  // at a time from the longer facing extension, including unsaved neighbours.
  const hills=restoreMeadowJumps({jumpShapes:shapes}).sort((a,b)=>a.x-b.x);
  for(const [i,west] of hills.entries())for(const east of hills.slice(i+1)){
    while(jumpConflict(west,east)){
      if(west.right-west.x>east.x-east.left)west.right-=12;
      else if(east.left<east.x)east.left+=12;
      else break;
    }
  }
  for(const {x,y,left,right} of hills){
    const shape=shapes[x+','+y];
    if(shape)Object.assign(shape,{left,right});
  }
  return shapes;
}
function restoreMeadowJumps(profile){
  return jumpOrigins(profile.jumpShapes).map(([x,y])=>({x,y,left:x,right:x,height:10,...profile.jumpShapes?.[x+','+y]}));
}
// The footprint stays in ground coordinates even when the crest rises.
function meadowSurface(x,y){
  let best=null;
  for(const jump of snow.jumps){
    if(Math.abs(y-jump.y)>36)continue;
    const distance=Math.max(jump.left-x,x-jump.right,0);
    const lift=jump.height*(1-distance/44);
    if(lift>0&&lift>(best?.lift??0))best={jump,lift};
  }
  return best;
}
// Sweep the front of the machine along the distance traveled this step.
function knockDownLamps(x,y,dx,dy,d,nose,width){
  for(const lamp of villageLamps){
    if(snow.fallenLamps.has(lamp))continue;
    const u=lamp[0]-x,v=lamp[1]-y;
    const forward=u*dx+v*dy;
    if(forward>=-9&&forward<=d+nose&&Math.abs(u*dy-v*dx)<=width)
      snow.fallenLamps.set(lamp,{age:0,dx,dy});
  }
}
function breakFenceRails(oldX,oldY,p,d,nose){
  const dx=(p.x-oldX)/d,dy=(p.y-oldY)/d;
  // Sweep through the nose as well as the chassis so fast crossings and
  // driving along a fence cannot skip a short section.
  for(const rail of fenceRails){
    if(snow.brokenRails.has(rail)||Math.abs(rail.y-p.y)>nose+d+9||
      Math.abs(rail.x+11.5-p.x)>nose+d+21)continue;
    for(let f=0;f<=d+nose;f+=3){
      if(!besideRail(oldX+dx*f,oldY+dy*f,rail))continue;
      snow.brokenRails.set(rail,{age:0,dir:dy<0?-1:1});
      break;
    }
  }
}
function logRise(x,y){
  let lift=0;
  for(const [rail,hit] of snow.brokenRails){
    if(x<rail.x-4||x>rail.x+27)continue;
    const distance=Math.abs(y-rail.y-hit.dir*4);
    if(distance<13)lift=Math.max(lift,5*Math.cos(distance*Math.PI/26)**2);
  }
  return lift;
}
// Support the rigid chassis at the rear track and front skis. A lip between
// those contacts can carry the sled while it rocks across a sharp crest.
function sledSupport({x,y},dx,dy){
  const center=meadowSurface(x,y);
  // A runner protruding through a vertical side cannot support the chassis.
  const elevation=f=>{
    const surface=meadowSurface(x+dx*f,y+dy*f);
    return surface&&Math.abs(y-surface.jump.y)<=36?surface.lift:logRise(x+dx*f,y+dy*f);
  };
  const rear=elevation(-18),front=elevation(18);
  const slope=(front-rear)/36;
  let lift=Math.max(center?.lift??0,(rear+front)/2);
  if(dx&&lift){
    for(const jump of snow.jumps){
      if(Math.abs(y-jump.y)>36)continue;
      for(const lip of [jump.left,jump.right]){
        const f=(lip-x)/dx;
        if(Math.abs(f)<18&&Math.abs(y+dy*f-jump.y)<=36)
          lift=Math.max(lift,jump.height-f*slope);
      }
    }
  }
  lift=Math.max(lift,logRise(x,y));
  return {lift,pitch:Math.atan(slope),ramp:center?center.lift/center.jump.height:0};
}
// The front wall ends at y + 42, even when the tabletop is extended.
// Keep one tool available even after the last hill is cleared.
const spareShovel={x:meadowJumps[0][0],y:meadowJumps[0][1]};
function shovelSpot(jump){
  return {x:jump.x-58,y:jump.y+55};
}
const shovelFallTime=380;
function knockOverShovels(p){
  const {dx,dy,fallenShovels}=snow;
  for(const jump of snow.jumps.length?snow.jumps:[spareShovel]){
    if(fallenShovels.has(jump))continue;
    const spot=shovelSpot(jump);
    const x=spot.x-p.x,y=spot.y-p.y;
    const forward=x*dx+y*dy,side=x*dy-y*dx;
    const across=Math.abs(side);
    // The planted scoop extends about four units on either side of the shaft.
    const blade=across<=26&&Math.abs(forward-(29-6*Math.min(1,across/22)))<=5;
    const tracks=across<=19&&Math.abs(forward)<=20;
    const comb=across<=25&&forward>=-40&&forward<=-26;
    if(!blade&&!tracks&&!comb)continue;
    // Deflect toward the outside of the V, with a little sideways roll
    // even on a head-on strike so the handle reads against the snow.
    const deflect=seaClamp(side/22,-1,1)*.65;
    const vx=dx+dy*deflect,vy=dy-dx*deflect;
    const angle=Math.atan2(Math.max(.25,Math.abs(vx)),-vy*.6);
    fallenShovels.set(jump,{age:0,angle:(vx<0?-1:1)*angle});
  }
}
function newJumpAction(p){
  const x=Math.round(p.x),y=Math.round(p.y)-54;
  if(!buildableMeadow(x,y))return;
  const jump={x,y,left:x,right:x,height:0,custom:!meadowJumps.some(([u,v])=>x===u&&y===v)};
  let reason;
  if(snow.jumps.some(other=>jumpConflict(jump,other)))reason='Too close to another jump';
  else if(villageTrees.some(tree=>pineDistance(tree,seaClamp(tree.x,x-44,x+44),
    seaClamp(tree.y,y-36,y+42))<7||pineDistance(tree,x-58,y+55)<7))reason='Find snow clear of trees';
  return {jump,building:true,adding:true,delta:10,blocked:!!reason,label:reason||'Build new jump · Space'};
}
function shovelAction(){
  if(snow.wipeout)return;
  if(snow.ride!=='skis'&&!snow.shovel)return;
  const {x,y}=state.village;
  if(!snow.shovel){
    const jump=(snow.jumps.length?snow.jumps:[spareShovel]).find(j=>{
      const spot=shovelSpot(j);
      return Math.hypot(x-spot.x,y-spot.y)<32;
    });
    if(jump)return {jump,label:'E · Pick up shovel'};
    return;
  }
  if(snow.toss)return {jump:snow.toss.jump,building:snow.toss.building,label:'Shovelling…'};
  const surface=meadowSurface(x,y);
  let jump=surface?.jump,side=null;
  if(jump){
    // Allow a boot-width target on the original pointed crest.
    const margin=jump.left===jump.right?5:0;
    if(x<jump.left-margin)side='left';
    if(x>jump.right+margin)side='right';
  }else{
    let nearest=Infinity;
    for(const hill of snow.jumps){
      const end=Math.max(hill.left-x,x-hill.right)-44;
      const wall=Math.abs(y-hill.y)-36;
      if(end>26||wall>26||end>0&&wall>0)continue;
      const distance=Math.max(end,wall);
      if(distance>=nearest)continue;
      nearest=distance;jump=hill;
      side=wall>0?null:x<hill.left?'left':'right';
    }
    if(!jump)return newJumpAction(state.village);
  }
  const adding=!surface;
  const delta=(adding?1:-1)*(side?(side==='left'?-12:12):5);
  const next=jump[side??'height']+delta;
  if(adding&&side){
    const proposed={...jump,[side]:next};
    if(snow.jumps.some(other=>other!==jump&&jumpConflict(other,proposed))){
      return {jump,blocked:true,label:'Too close to another jump'};
    }
  }
  const blocked=side==='left'?next>jump.x||next<VILLAGE.west:
    side==='right'?next<jump.x||next>VILLAGE.west+VILLAGE.width:next<0||next>50;
  const verb=side?(adding?'Extend ':'Shorten ')+side+' ramp':adding?'Raise jump':next===0?'Remove jump':'Lower jump';
  const label=blocked?(adding?'Maximum ':'Minimum ')+(side?'length':'height'):verb+' · Space';
  return {jump,side,adding,delta,blocked,label};
}
const shovelDuration=900;
function shovelSnow(){
  if(!snow.shovel||snow.toss)return;
  const action=shovelAction();
  if(!action||action.blocked||!requireActivityPower())return;
  const {jump,side,adding,delta}=action,p=state.village;
  const startLift=meadowSurface(p.x,p.y)?.lift??0;
  const dir=side?(side==='left'?1:-1):p.x<=jump.x?1:-1;
  const targetX=side?jump[side]+delta+(side==='left'?-32:32):seaClamp(p.x,jump.left,jump.right);
  const targetY=jump.y+seaClamp(p.y-jump.y,-28,28);
  snow.drag=null;
  snow.toss={age:0,building:action.building,jump,side,adding,delta,startLift,dir:adding?dir:-dir,
    x:adding?targetX:p.x-dir*22,
    y:adding?targetY-(meadowSurface(targetX,targetY)?.lift??0):p.y-startLift+4};
  snow.moving=false;
}
function finishShovelStroke(){
  const {jump,side,delta,building}=snow.toss;
  snow.toss=null;
  jump[side??'height']+=delta;
  if(building)snow.jumps.push(jump);
  const {x,y,left,right,height}=jump;
  const shapes=currentProfile().jumpShapes??={};
  const key=x+','+y;
  if(height===0){
    snow.jumps=snow.jumps.filter(hill=>hill!==jump);
    if(jump.custom)delete shapes[key];
    else shapes[key]={removed:true};
    toast('Jump removed');
  }else{
    shapes[key]={left,right,height};
    if(jump.custom)shapes[key].custom=true;
  }
  // Energy only autosaves when the displayed meter changes.
  const before=Math.ceil(state.power);
  advancePower(1000,'shoveling');
  if(before===Math.ceil(state.power))save();
}
const shovelScale=.48,shovelLength=35*shovelScale;
function drawPlantedShovel(x,y,fall){
  if(fall){
    const t=fall.age/shovelFallTime;
    const angle=-.15+(fall.angle+.15)*t*t;
    const bounce=3*Math.sin(Math.PI*t);
    ctx.save();ctx.translate(x,y);
    const reach=shovelLength*t;
    characterLimb([[0,1],[reach*Math.sin(angle),1-reach*Math.cos(angle)]],'#527ba358',2);
    ellipse(0,1,5,1.7,'#90b7d4');
    ctx.translate(0,-bounce);ctx.scale(shovelScale,shovelScale);
    drawShovel(0,0,angle);
    ctx.restore();
    return;
  }
  ctx.save();ctx.translate(x,y);ctx.scale(shovelScale,shovelScale);
  characterLimb([[0,0],[12,4]],'#527ba345',2.6);
  ellipse(13,4,3,1.3,'#527ba345');
  ellipse(0,0,10,2.6,'#b4d4e9');
  ellipse(0,0,7,1.6,'#709bbd');
  ctx.save();
  ctx.beginPath();ctx.rect(-20,-40,40,40);ctx.clip();
  drawShovel(0,4,-.15);
  ctx.restore();
  polygon([[-10,0],[-6,-1.6],[-2,-.4],[2,-1.2],[6,-.6],
    [9,1],[2,2],[-5,1.5]],'#f9fdff');
  ellipse(-6,1,1.8,.7,'#d5ebfa');
  ellipse(8,-1,1.4,1,'white');
  ctx.restore();
}
function drawShovel(x,y,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  rect(-2,-30,4,26,'#344f6a');
  characterLimb([[-1,-29],[-5,-35],[5,-35],[1,-29]],'#ed5427',3);
  polygon([[-10,-14],[10,-14],[9,0],[-9,0]],'#e44923');
  rect(-8,-12,16,9,'#ff902f');rect(-9,-2,18,2,'#526d88');
  ctx.restore();
}
function startSledTrick(air){
  if(air.trick||air.sideDrop)return;
  const choices=air.advanced?['Superman','Backflip','Superman tailgrab','Barrel roll']:['One arm off','One leg off'];
  air.trick=choices[Math.floor(Math.random()*choices.length)];
  air.trickStart=air.age;
  toast(air.trick+'!');
}
function advanceSledJump(dt,oldX,oldY,p){
  const {sled,dx}=snow;
  if(sled.air){
    sled.air.age+=dt;
    if(sled.air.age>=sled.air.duration){
      sled.noseLanding=!!sled.air.sideDrop;
      sled.air=null;
      sled.landing=320;
      sled.speed*=.48;
      throwTrackSnow(p,16);
    }
    return;
  }
  if(sled.landing||sled.speed*Math.abs(dx)<.095)return;
  for(const jump of snow.jumps){
    const {y,height}=jump;
    const x=dx>0?jump.left:jump.right;
    if((oldX-x)*(p.x-x)>0||oldX===x)continue;
    const crossingY=oldY+(p.y-oldY)*(x-oldX)/(p.x-oldX);
    if(Math.abs(crossingY-y)>36)continue;
    const launch=(.105+.53*sled.speed*Math.abs(dx))*Math.sqrt(height/10);
    // Solve the flight time for the tail falling from the crest.
    const gravity=.00055;
    const duration=(launch+Math.sqrt(launch*launch+2*height*gravity))/gravity;
    // Powder limits every jump approach to below 80%. Use the displayed
    // takeoff speed so clipping a trail edge cannot erase a fast run-up.
    const advanced=Math.round(100*sled.speed/snowmobileTopSpeed)>=80;
    sled.air={age:0,height,takeoff:sledSupport(p,dx,snow.dy),duration,launch,gravity,advanced,trick:null};
    break;
  }
}
// Ground contact is shared by the moving ski, its shadow and the print it leaves.
function skiContact(dx,dy,a,step,climbing){
  const side=Math.abs(dx)>.4;
  if(climbing){
    // Keep the tails close together and turn the tips out around each boot.
    const out=a*(side?Math.sign(dx):-Math.sign(dy));
    const angle=out*.34,c=Math.cos(angle),s=Math.sin(angle);
    return {foot:dx*step-dy*out*5,ground:(dy*step+dx*out*5)*.75,
      sx:dx*c-dy*s,sy:dy*c+dx*s};
  }
  return {foot:a*(side?-dy*Math.sign(dx)*3:3.6)+dx*step,
    ground:dy*step*.75+(side?a*Math.abs(dx)*2:0),sx:dx,sy:dy};
}
function skiGrade(x,y,p,distance){
  const from=meadowSurface(x,y),to=meadowSurface(p.x,p.y);
  // Ramp faces and flat tabletops override the underlying rolling meadow.
  if(from||to)return Math.sign((to?.lift??0)-(from?.lift??0));
  const change=meadowRise(p.x,p.y)-meadowRise(x,y);
  return Math.abs(change)>.08*distance?Math.sign(change):0;
}
function drawBootPrint({x,y,dx,dy,depth}){
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
  const shade=depth>.5?'#78a8c7':'#9abfd4';
  for(const [u,r] of [[-1.25,.8],[.85,1.15]]){
    ellipse(u,.45,r+.25,1.35,'#f8fdff');
    ellipse(u,-.2,r,1.15,shade);
    ellipse(u,.1,r*.8,.85,'#b3d5e8');
  }
  ctx.restore();
}
function drawBladeTracks(marks){
  // Join consecutive contact samples before stroking the raised edges.
  let path=[],end;
  function flush(){
    if(!path.length)return;
    characterLimb(path,'#f4fcff',3.1);
    characterLimb(path,'#90b9d3',2.2);
    characterLimb(path,'#b6d7eb',1.15);
    path=[];
  }
  for(const mark of marks){
    if(!mark.from)continue;
    if(!end||mark.from.x!==end.x||mark.from.y!==end.y){
      flush();
      path.push([mark.from.x,mark.from.y]);
    }
    end=mark;
    path.push([mark.x,mark.y]);
  }
  flush();
}
function drawSkiPrint(t){
  const {x,y,dx,dy,depth}=t;
  const point=(u,v)=>[x+dx*u-dy*v,y+dy*u*.75+dx*v];
  const groove=(from,to,v,color,width)=>characterLimb([point(from,v),point(to,v)],color,width);
  const rim=dx<0?-1:1;
  groove(-13,11,0,'#a6cce3',2+depth);
  groove(-12,10,-rim,'#7daacb',.75);
  groove(-5,3,0,'#84b3d1',1.6);
  groove(-11,8,1.6*rim,'#f8fdff',1.1);
  // Uneven clumps pushed out at the heel and along both edges.
  for(let i=0;i<5;i++){
    const seed=seaNoise(x+y+i*37),r=(.45+seed*.65)*depth;
    const [u,v]=point(-12+seed*13,(i%2?1:-1)*(1.5+seed));
    ellipse(u,v+.45,r,r*.65,'#9dc2db');
    ellipse(u,v,r,r*.65,'#fff');
  }
}
function drawBuriedTracks(draw){
  if(!snow.burying)return;
  ctx.save();
  ctx.globalAlpha=snow.snowfall/snowfallDuration;
  draw(snow.burying.routes,snow.burying.marks);
  ctx.restore();
}
function drawSnowTracks(routes,marks){
  for(const [width,c] of [[45,'#bad9ec'],[42,'#f7fcff'],[34,'#e8f6fc']]){
    for(const route of routes)characterLimb(route,c,width);
  }
  // The rear comb leaves parallel grooves only on snowcat passes.
  for(const route of routes){
    const groomed=!snowRoutes.includes(route)&&!snow.plows?.some(plow=>plow.cleared===route);
    const grooves=groomed?[-18,-15,-12,-9,-6,-3,0,3,6,9,12,15,18]:[-5,5];
    for(const side of grooves){
      characterLimb(route.map(([x,y],i)=>{
        const [a,b]=route[Math.max(0,i-1)],[u,v]=route[Math.min(route.length-1,i+1)];
        const offset=side/(Math.hypot(u-a,v-b)||1);
        return [x+(v-b)*offset,y-(u-a)*offset];
      }),'#cee7f6',groomed ? .8 : 1.5);
    }
  }
  drawBladeTracks(marks);
  for(const t of marks){
    if(t.ride==='walking'){
      if(snowVisible(t.x,t.y,72)){
        if(!t.from)drawBootPrint(t);
      }
      continue;
    }
    if(t.stomp){
      if(snowVisible(t.x,t.y,72))drawSkiPrint(t);
      continue;
    }
    const a=t.ride==='skis'?3:t.ride==='snowcat'?12:6;
    for(const side of [-a,a]){
      const x=t.x+side*t.dy,y=t.y-side*t.dx;
      characterLimb([[x,y],[x-6*t.dx,y-6*t.dy]],'#689dc057',a===3?1.3:a===12?6:3.2);
    }
  }
}

// Clip the centerline before widening it into a road. A comb brushing the
// wall from below must not groom the top. Split paths that leave and re-enter.
function jumpPasses({left,right,y},paths){
  const west=left-44,east=right+44,north=y-36,south=y+36;
  const passes=[];
  for(const path of paths){
    let run=null;
    for(let i=1;i<path.length;i++){
      const [x,v]=path[i-1],[u,w]=path[i];
      if(Math.max(x,u)<=west||Math.min(x,u)>=east||Math.max(v,w)<north||Math.min(v,w)>south){
        run=null;continue;
      }
      const dx=u-x,dy=w-v;
      let start=0,end=1;
      if(dx){
        start=Math.max(start,((dx>0?west:east)-x)/dx);
        end=Math.min(end,((dx>0?east:west)-x)/dx);
      }
      if(dy){
        start=Math.max(start,((dy>0?north:south)-v)/dy);
        end=Math.min(end,((dy>0?south:north)-v)/dy);
      }
      if(start>=end||(!dx&&!dy)){run=null;continue;}
      if(!run||start>0){
        run=[[x+start*dx,v+start*dy]];
        passes.push(run);
      }
      run.push([x+end*dx,v+end*dy]);
      if(end<1)run=null;
    }
  }
  return passes;
}
function drawJumpTracks(jump,paths=state.groomedTrails,tracks=snow.trail){
  const {left,right,y,height}=jump;
  const marks=tracks.filter(t=>Math.abs((t.riderY??t.y)-y)<=36&&
    t.x>=left-66&&t.x<=right+66&&Math.abs(t.y-y)<=58);
  const routes=jumpPasses(jump,paths);
  if(!marks.length&&!routes.length)return;
  function face(start,end,slope,lip){
    ctx.save();
    ctx.transform(1,slope,0,1,0,-height-lip*slope);
    ctx.beginPath();ctx.rect(start,y-36,end-start,72);ctx.clip();
    drawSnowTracks(routes,marks);
    ctx.restore();
  }
  face(left-44,left,-height/44,left);
  if(right>left)face(left,right,0,left);
  face(right,right+44,height/44,right);
}
function drawMeadowJump(jump){
  const {left,right,y,height}=jump;
  ctx.save();ctx.translate(0,y);
  const width=right-left;
  rect(left-40,-26,width+80,69,'#bad8ed99');
  rect(left,36-height,width,height+6,'#93bdda');
  rect(left,-36-height,width,72,'#effaff');
  for(const side of [-1,1]){
    const lip=side<0?left:right,edge=44*side;
    ctx.save();ctx.translate(lip,0);
    polygon([[0,-36-height],[edge,-36],[edge,36],[0,36-height]],side<0?'#c5e0f4':'#f5fcff');
    polygon([[0,36-height],[edge,36],[0,42]],side<0?'#88b5d6':'#abcee9');
    for(const offset of [-14,10]){
      const mid=offset-height*.45;
      characterLimb([[edge*.69,mid-6],[edge*.46,mid],[edge*.69,mid+6]],'#80badb',2.5);
    }
    characterLimb([[0,-34-height],[0,35-height]],'#fff',3);
    ctx.restore();
  }
  ctx.restore();
  drawBuriedTracks((routes,marks)=>drawJumpTracks(jump,routes,marks));
  drawJumpTracks(jump);
  for(const side of [-1,1]){
    ctx.save();ctx.translate(side<0?left:right,y);
    const base=side*39+4-height;
    rect(-1,base-20,2,21,'#355775');
    polygon([[0,base-20],[14,base-17],[0,base-11]],'#ed512c');
    rect(0,base-18,5,2,'#ffce52');
    ctx.restore();
  }
}
const seatedSledSpeed=.24,powderSledSpeed=.132,standingBonus=.15;
const snowmobileTopSpeed=seatedSledSpeed*(1+standingBonus);
function driveSnowmobile(dt,p,steer,throttle,courseError=null){
  const sled=snow.sled,depth=snow.depth;
  sled.stance=seaClamp(sled.stance+(keys.has(' ')?dt:-dt)/180,0,1);
  if(sled.air)return sled.speed;
  sled.landing=Math.max(0,sled.landing-dt);
  const heading=Math.atan2(snow.dy,snow.dx);
  sled.bar+=(steer-sled.bar)*(1-Math.exp(-dt/(95+15*depth)));
  // Skis bite on hardpack. In powder the rider must load the inside edge first.
  sled.lean+=(steer*depth-sled.lean)*(1-Math.exp(-dt/175));
  const grip=sled.bar*(1-.88*depth)+sled.lean*.78;
  // Deep snow resists yaw even after the rider has fully committed to the turn.
  const turnRate=.0034-.00025*depth;
  const turn=courseError==null?grip*dt*turnRate*seaClamp(sled.speed/.115,-1,1)
    :seaClamp(courseError,-dt*turnRate,dt*turnRate);
  snow.dx=Math.cos(heading+turn);snow.dy=Math.sin(heading+turn);
  const slope=(meadowRise(p.x+snow.dx*8,p.y+snow.dy*8)-meadowRise(p.x,p.y))/8;
  const top=seatedSledSpeed-(seatedSledSpeed-powderSledSpeed)*depth-.025*Math.abs(sled.lean)-.032*slope*depth;
  if(throttle&&throttle*sled.speed>=0){
    const target=throttle>0?top*(1+standingBonus*sled.stance):-.092*(1-.4*depth);
    sled.speed+=(target*Math.abs(throttle)-sled.speed)*(1-Math.exp(-dt/(190+sled.landing)));
  }else{
    const drag=throttle ? .0019 : .0008+.0006*depth;
    sled.speed=Math.sign(sled.speed)*Math.max(0,Math.abs(sled.speed)-dt*drag);
  }
  return sled.speed;
}

// Launch from the rear idler in world space. Airborne snow keeps its original
// direction while the machine turns, brakes or stops.
function throwTrackSnow(p,distance){
  const {sled,dx,dy,depth}=snow;
  // More track slip in loose powder, even as ground speed falls.
  const power=Math.min(1,Math.abs(sled.speed)/(.22-.11*depth));
  sled.emission+=distance*(.72+1.85*depth);
  while(sled.emission>=1){
    sled.emission--;
    const seed=snow.stride+sled.emission;
    const spread=seaNoise(seed)*2-1;
    const kick=(.046+.115*seaNoise(seed+12))*power;
    sled.spray.push({
      x:p.x-18*dx-3*spread*dy,y:p.y-12*dy+3*spread*dx,
      vx:-kick*dx-.074*spread*dy,vy:-kick*dy*.65+.034*spread*dx,
      age:0,life:240+seaNoise(seed+26)*190,
      height:(5+depth*9)*power*(.4+.6*seaNoise(seed+31)),
      radius:(2.4+depth*2.6)*(.5+seaNoise(seed+38))
    });
  }
}
// The front wall extends six units below the lip. Leave room for the
// far ski or boot, tapering the clearance at either ramp entrance.
function clearJumpBase(x,y){
  for(const jump of snow.jumps){
    const offset=y-jump.y;
    if(offset<=36||offset>=49)continue;
    const outside=Math.max(jump.left-44-x,x-jump.right-44,0);
    const groundY=jump.y+49-outside;
    if(groundY>y&&villageWalkable(x,groundY))return groundY;
  }
  return y;
}
// Keep the blade and rear comb outside the walls when passing a jump.
// The far lip projects north by its height. On the near side the cab and
// raised blade project above their contact points. Ease out around corners.
function snowcatWallY(x,fromY,toY,dx,dy){
  let min=198,max=857;
  const left=x-Math.abs(dy)*22-Math.max(38*dx,-29*dx);
  const right=x+Math.abs(dy)*22+Math.max(29*dx,-38*dx);
  for(const hill of snow.jumps){
    const offset=fromY-hill.y;
    if(Math.abs(offset)<=36)continue; // On the ramp or lined up to enter it.
    const side=Math.sign(offset);
    const outside=Math.max(hill.left-right,left-hill.right,0);
    const taper=Math.max(0,outside-44);
    // A north/south pass beyond the toes of the ramps never meets a wall.
    if(!dx&&taper>0)continue;
    const rise=hill.height*Math.max(0,1-outside/44);
    const toward=-side*dy;
    const reach=Math.max(29*toward,23*toward+22*Math.abs(dx),
      -38*toward+21*Math.abs(dx));
    // The far lip can hide the tips of the implements. Keep the cab
    // visible without adding the whole vehicle width to the jump height.
    const clearance=side<0?36+Math.max(reach,rise+10):42+Math.max(38,reach+4);
    if(taper>=clearance-36)continue;
    const limit=hill.y+side*(clearance-taper);
    if(side<0)max=Math.min(max,limit);
    else min=Math.max(min,limit);
  }
  // A tall lip can hide part of a narrow passage. Keep a single stable
  // centerline there rather than alternating between opposing walls.
  return min>max?(min+max)/2:seaClamp(toY,min,max);
}
// X movement follows the ramps. Only a grounded Y crossing meets a vertical wall.
function jumpSideMove(x,fromY,toY){
  if(fromY===toY||snow.sled?.air)return {y:toY};
  const before=meadowSurface(x,fromY),after=meadowSurface(x,toY);
  if(!before&&after)return {y:fromY,wall:after};
  if(before&&!after)return {y:toY,drop:before.lift};
  return {y:toY};
}
function glanceOffPine(p,tree,step){
  const x=tree.x-p.x,y=tree.y-p.y;
  // Take the nearer tangent, trying the other side if scenery blocks it.
  const side=Math.sign((x*snow.dy-y*snow.dx)*step)||1;
  const angle=Math.atan2(y,x),radius=tree.size*10+7;
  const turn=Math.asin(Math.min(1,radius/Math.hypot(x,y)));
  for(const sign of [side,-side]){
    const dx=Math.cos(angle+sign*turn),dy=Math.sin(angle+sign*turn);
    const nextX=p.x+dx*Math.abs(step),nextY=p.y+dy*Math.abs(step);
    if(!villageWalkable(nextX,nextY,true)||jumpSideMove(nextX,p.y,nextY).wall)continue;
    snow.dx=dx*Math.sign(step);snow.dy=dy*Math.sign(step);
    return {x:nextX,y:nextY};
  }
}
function hitSledWall(p,wall){
  const sled=snow.sled,out=Math.sign(p.y-wall.jump.y);
  // A low ramp edge is easier to absorb than a tall tabletop wall.
  const normal=Math.abs(snow.dy);
  const threshold=.25-.05*seaClamp((wall.lift-10)/20,0,1);
  const crash=wall.lift>2&&normal>=.85&&sled.speed*normal>=threshold;
  const recoil=crash?14:5;
  for(let i=0;i<recoil;i++){
    if(!villageWalkable(p.x,p.y+out)||meadowSurface(p.x,p.y+out))break;
    p.y+=out;
  }
  if(!crash){
    // Carry the remaining momentum along the wall instead of repeatedly
    // driving into it. A square hit stops the sled in its original heading.
    if(Math.abs(snow.dx)<.15)sled.speed=0;
    else{
      sled.speed*=Math.abs(snow.dx);
      snow.dx=Math.sign(snow.dx);snow.dy=0;
    }
    return;
  }
  startVillageWipeout(14);
  Object.assign(snow.wipeout,{rollover:true,walking:true,side:out,fall:440});
  sled.landing=0;
}
function dropSled(height){
  const gravity=.00055;
  snow.sled.air={sideDrop:true,age:0,height,takeoff:{lift:height,pitch:0},
    launch:0,gravity,duration:Math.sqrt(2*height/gravity),trick:null};
  snow.sled.landing=0;
}
function startVillageWipeout(height){
  if(snow.cut)releasePlow();
  if(snow.sled){
    snow.sled.speed=0;snow.sled.lean=0;snow.sled.stance=0;
    snow.sled.spray.length=0;
  }
  snow.climbing=snow.gliding=false;
  snow.toss=null;
  snow.drag=null;
  const walking=snow.ride==='walking',faceplant=walking||snow.ride==='skis';
  snow.wipeout={age:0,height,walking,faceplant,fall:Math.sqrt(2*height/.00065)+(faceplant?230:0),side:snow.dy<0?-1:1};
}
const wipeoutRest=360,wipeoutRise=520,faceplantRecovery=2080;
function advanceVillage(dt,dx,dy,courseError=null){
  if(snow.ski)return advanceSlope(snow.ski,dt/1000,dx,dy);
  snow.liftProgress=(snow.liftProgress+dt/6000)%liftLoop;
  advanceVillageWeather(dt);
  for(const hit of snow.fallenLamps.values())hit.age=Math.min(500,hit.age+dt);
  for(const hit of snow.brokenRails.values())hit.age=Math.min(500,hit.age+dt);
  for(const fall of snow.fallenShovels.values())fall.age=Math.min(shovelFallTime,fall.age+dt);
  for(const hit of snow.fallen.values())hit.age=Math.min(800,hit.age+dt);
  const p=state.village,n=Math.hypot(dx,dy);
  snow.moving=false;
  for(const [tree,age] of snow.brushes){
    if(age+dt>=800&&pineDistance(tree,p.x,p.y)>23)snow.brushes.delete(tree);
    else snow.brushes.set(tree,Math.min(800,age+dt));
  }
  if(snow.toss){
    snow.toss.age+=dt;
    if(snow.toss.age>=shovelDuration)finishShovelStroke();
    return;
  }
  if(snow.wipeout){
    const w=snow.wipeout;
    if(w.faceplant&&w.age<w.fall&&w.age+dt>=w.fall){
      snow.imprints.push({x:p.x,y:p.y,side:w.side,walking:w.walking,scale:skiLengths[currentProfile().skis?.size??1]});
      if(snow.imprints.length>12)snow.imprints.shift();
    }
    w.age+=dt;
    if(w.age>=w.fall+(w.faceplant?faceplantRecovery:wipeoutRest+wipeoutRise))snow.wipeout=null;
    return;
  }
  if(!n&&!snow.sled){if(snow.cut)releasePlow();return;}
  const powder=villagePowder(p.x,p.y);
  const westernDepth=seaClamp((350-p.x)/1700,0,1);
  snow.depth=powder*(snow.sled ? .45+.55*westernDepth : 1);
  let speed;
  if(snow.sled){
    snow.sled.spray=snow.sled.spray.filter(flake=>(flake.age+=dt)<flake.life);
    speed=driveSnowmobile(dt,p,dx,-dy,courseError);
    if(!speed&&!snow.sled.air)return;
  }else{
    snow.dx=dx/n;snow.dy=dy/n;
    if(snow.ride==='snowcat')speed=.09*(snow.raised?1.5:1);
    else speed=snow.shovel ? .075-.025*powder : .16-.08*powder;
    speed*=Math.min(1,n);
  }
  const x=p.x+snow.dx*speed*dt,y=p.y+snow.dy*speed*dt;
  const oldX=p.x,oldY=p.y;
  const plowing=snow.ride==='snowcat'&&!snow.raised;
  const vehicle=snow.ride==='snowcat'||!!snow.sled;
  const clear=(x,y)=>plowing?villageGround(x,y,true):villageWalkable(x,y,vehicle);
  let nextX=clear(x,p.y)?x:p.x;
  let move=jumpSideMove(nextX,p.y,clear(nextX,y)?y:p.y);
  if(snow.sled&&speed&&dt>0&&(nextX!==x||move.y!==y)&&villageGround(x,y,true)){
    const tree=blockingPine(x,y);
    if(tree){
      const slide=glanceOffPine(p,tree,speed*dt);
      if(slide){
        nextX=slide.x;
        move=jumpSideMove(nextX,p.y,slide.y);
      }
    }else if(nextX!==x&&blockingPine(x,p.y)&&!jumpSideMove(x,p.y,y).wall){
      // A diagonal step can clear the trunk even when its X component alone cannot.
      nextX=x;
      move=jumpSideMove(x,p.y,y);
    }
  }
  let guided=false;
  if(snow.ride==='snowcat'&&!move.drop){
    let wallY=snowcatWallY(nextX,p.y,move.y,snow.dx,snow.dy);
    // Sliding along the far wall turns the machine parallel to it.
    if(nextX!==p.x&&wallY<move.y&&snow.dy>0){
      wallY=Math.min(p.y,snowcatWallY(nextX,p.y,p.y,Math.sign(nextX-p.x),0));
    }
    if(wallY!==move.y){
      guided=true;
      if(clear(nextX,wallY))move.y=wallY;
      else{nextX=p.x;move.y=p.y;}
    }
  }
  if((snow.ride==='skis'||snow.shovel)&&(nextX!==p.x||move.y!==p.y)){
    move.y=clearJumpBase(nextX,move.y);
  }
  if(!plowing||pushVillageTrees(p,nextX-p.x,move.y-p.y)){
    p.x=nextX;p.y=move.y;
    if(move.wall&&snow.sled){
      hitSledWall(p,move.wall);
      return;
    }
    if(move.drop){
      if(snow.sled)dropSled(move.drop);
      else startVillageWipeout(move.drop);
      return;
    }
    if(plowing&&(p.x!==oldX||p.y!==oldY))groomVillage(oldX,oldY,p);
  }else releasePlow();
  const d=Math.hypot(p.x-oldX,p.y-oldY);
  if(d&&snow.ride==='snowcat'){
    if(guided&&p.x!==oldX){
      snow.dx=Math.sign(p.x-oldX);snow.dy=0;
    }else{
      snow.dx=(p.x-oldX)/d;
      snow.dy=(p.y-oldY)/d;
    }
  }
  if(snow.sled&&dt>0){
    snow.sled.speed=Math.sign(speed)*d/dt;
    snow.sled.tread=(snow.sled.tread-speed*dt*(1+.8*snow.depth)+32)%4;
  }
  const previousStride=snow.stride;
  if(d){
    const grade=snow.ride==='skis'?skiGrade(oldX,oldY,p,d):0;
    snow.climbing=grade>0;
    snow.gliding=grade<0;
  }
  snow.moving=d>0;
  if(!snow.gliding)snow.stride+=d*(snow.climbing ? .24 : snow.ride==='skis' ? .068+.079*snow.depth : .1);
  if(snow.sled){
    advanceSledJump(dt,oldX,oldY,p);
    if(d&&!snow.sled.air)throwTrackSnow(p,d);
  }
  if(d&&snow.ride==='snowcat')knockOverShovels(p);
  if(d&&vehicle&&!snow.sled?.air){
    const nose=snow.sled?(snow.sled.speed<0?17:23):snow.raised?17:27;
    breakFenceRails(oldX,oldY,p,d,nose);
    knockDownLamps(oldX,oldY,(p.x-oldX)/d,(p.y-oldY)/d,d,nose,snow.sled?11:21);
  }
  if(d)knockOverSnowmen((p.x-oldX)/d,(p.y-oldY)/d);
  if(d&&snow.ride==='skis'){
    for(const tree of villageTrees){
      if(pineDistance(tree,p.x,p.y)<15&&!snow.brushes.has(tree))snow.brushes.set(tree,0);
    }
  }
  if(d&&!snow.sled?.air){
    const {dx,dy,ride,depth,trail,stride,climbing}=snow;
    const last=trail.at(-1);
    if(ride==='walking')recordBladeTrack(p);
    if(ride==='walking'||ride==='skis'&&!snow.gliding&&(climbing||depth>.5)){
      // Each ski lands at its forward extreme. Interpolate across the frame
      // so print spacing follows distance even at low frame rates.
      const rate=ride==='walking'?walkPhaseRate:1;
      const beat=Math.floor(previousStride*rate/Math.PI+.5);
      for(let i=beat;(i+.5)*Math.PI<=stride*rate;i++){
        const t=((i+.5)*Math.PI/rate-previousStride)/(stride-previousStride);
        const riderY=oldY+(p.y-oldY)*t,riderX=oldX+(p.x-oldX)*t,a=i%2?-1:1;
        if(ride==='walking'){
          const lateral=a*1.65;
          trail.push({x:riderX+3*dx-lateral*dy,y:riderY+2*dy+lateral*dx,riderY,dx,dy,ride,depth});
        }else{
          const {foot,ground,sx,sy}=skiContact(dx,dy,a,climbing?4:6-2*depth,climbing);
          trail.push({x:riderX+foot,y:riderY+ground,riderY,dx:sx,dy:sy,ride,depth,stomp:true});
        }
      }
    }else if(!plowing&&(!last||last.stomp||Math.hypot(last.x-p.x,last.y-p.y)>4)){
      trail.push({...p,dx,dy,ride});
    }
    if(trail.length>80)trail.splice(0,trail.length-80);
  }
  if(villageSites[villageNearby()]===snow.target)snow.target=null;
}

// Snow banks and ski tracks follow the same routes on the map and the ground.
const snowRoutes=[
  [[655,851],[720,827],[720,745],[682,668],[720,579],[850,579],[872,550],[872,430],[848,401],[720,401],[645,347],[646,258]],
  [[234,772],[325,723],[467,748],[575,727],[720,745],[858,763],[1015,725],[1212,771]],
  [[234,772],[179,604],[258,442],[209,341],[454,304],[646,258],[842,323],[1060,358],[1230,405],[1250,622],[1212,771]],
  [[258,442],[382,562],[534,512],[533,430],[595,401],[720,401]],
  [[872,430],[937,469],[1110,568],[1250,622]],
  [[382,562],[467,748]],[[937,469],[1060,358]],[[1110,568],[1015,725]]
];
// Follow the actual road vertices, reversing at dead ends. Each itinerary
// starts and finishes at its depot, with no straight-line shortcuts.
function dispatchPlows(){
  function circuit(...legs){
    const path=[];
    for(const [road,start,end] of legs){
      const step=Math.sign(end-start);
      for(let i=start;i!==end+step;i+=step){
        const point=snowRoutes[road][i],last=path.at(-1);
        if(!last||point[0]!==last[0]||point[1]!==last[1])path.push(point);
      }
    }
    const [x,y]=path[0];
    return {path,x,y,next:1,cleared:[path[0]],stride:0};
  }
  return [
    // Weather Station, ferry pier, western ridge and lodge.
    circuit([1,0,4],[0,2,0],[0,0,2],[1,4,2],[5,1,0],[3,1,5],
      [0,9,11],[2,5,2],[3,0,1],[3,1,0],[2,2,0]),
    // Snowcat shack, library, rink and eastern ridge.
    circuit([7,0,1],[1,6,4],[0,2,9],[0,9,7],[4,0,1],[6,0,1],
      [2,7,5],[2,5,10],[1,7,6],[7,1,0],[4,2,1],[4,1,3],[4,3,2])
  ];
}
function advanceVillageWeather(dt){
  if(snow.snowfall){
    const falling=Math.min(dt,snow.snowfall);
    snow.snowfall-=falling;
    if(snow.snowfall)return;
    dt-=falling;
    snow.burying=null;
    snow.plows=dispatchPlows();
    toast('Two snowplows are clearing the village roads!');
  }
  if(!snow.plows)return;
  for(const plow of snow.plows){
    let remaining=dt*.105;
    while(plow.next<plow.path.length){
      const [x,y]=plow.path[plow.next];
      const distance=Math.hypot(x-plow.x,y-plow.y);
      plow.dx=(x-plow.x)/distance;
      plow.dy=(y-plow.y)/distance;
      const step=Math.min(distance,remaining);
      if(step)knockDownLamps(plow.x,plow.y,plow.dx,plow.dy,step,27,21);
      plow.stride+=step;
      if(step<distance){
        plow.x+=step*plow.dx;plow.y+=step*plow.dy;
        if(step)plow.cleared[plow.next]=[plow.x,plow.y];
        break;
      }
      remaining-=distance;
      plow.x=x;plow.y=y;
      plow.cleared[plow.next]=plow.path[plow.next];
      plow.next++;
    }
  }
  if(snow.plows.every(p=>p.next===p.path.length))snow.plows=null;
}
function villageRoutes(){
  if(snow.snowfall)return state.groomedTrails;
  const roads=snow.plows?snow.plows.map(p=>p.cleared).filter(path=>path.length>1):snowRoutes;
  return roads.concat(state.groomedTrails);
}
function villagePowder(x,y){
  const jump=meadowSurface(x,y)?.jump;
  const depth=routes=>seaClamp((trailDistance(x,y,jump?jumpPasses(jump,routes):routes)-17)/8,0,1);
  const fresh=depth(villageRoutes());
  if(!snow.burying||!fresh)return fresh;
  const packed=Math.min(fresh,depth(snow.burying.routes));
  return fresh-(fresh-packed)*snow.snowfall/snowfallDuration;
}
function trailDistance(x,y,routes=snowRoutes){
  let distance=Infinity;
  for(const route of routes)for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[u,v]=route[i],dx=u-a,dy=v-b;
    const t=seaClamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy),0,1);
    distance=Math.min(distance,Math.hypot(x-a-t*dx,y-b-t*dy));
  }
  return distance;
}

const roadsideLamps=snowRoutes.flat().filter(([x,y])=>
  !villageSites.some(s=>Math.abs(x-s.x)<(s.w||60)+20&&Math.abs(y-s.y)<(s.h||50)+15)
).map(([x,y])=>[x+28,y]).filter(([x,y])=>trailDistance(x,y)>21);

// Shared road junctions have a single post, even where two routes end.
const villageLamps=roadsideLamps.filter(([x,y],i)=>roadsideLamps.findIndex(([u,v])=>x===u&&y===v)===i);
for(const {x,y,w,h} of villageSites)if(w){
  for(const side of [-1,1])for(const end of [-1,1])
    villageLamps.push([x+side*(w+7),y+end*(h+3)]);
}

function snowVisible(x,y,r=90){
  return x>=camera.x-r&&x<=camera.x+snow.view.viewWidth+r&&y>=camera.y-r&&y<=camera.y+snow.view.viewHeight+r;
}
function snowPine(x,y,size,age=800){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  const t=age/800;
  if(t<.5)ctx.rotate(.08*Math.sin(t*32)*(1-2*t));
  ellipse(7,1,16,4,'#6894bc40');rect(-2,-11,4,12,'#553e39');
  for(let i=0;i<3;i++){
    const a=14-i*3,b=-4-11*i;
    polygon([[-a,b-2],[-a*.4,b-12],[0,b-21],[a,b-3],[a*.7,b-3],[a*.9,b],[3,b-1],[0,b+2],[-5,b-2],[-a*.8,b]],'#205065');
    polygon([[-a,b-4],[-a*.36,b-13],[0,b-21],[a,b-5],[a*.64,b-5],[a*.75,b-2],[1,b-5],[-5,b-3],[-5,b-6]],'#42848a');
    polygon([[-a,b-6],[-a*.45,b-13],[0,b-22],[a*.39,b-14],[a,b-6],[a*.5,b-7],[a*.7,b-4],[0,b-7],[-5,b-5],[-4,b-8]],'#b1d7ed');
    polygon([[-a,b-7],[0,b-22],[a*.28,b-13],[a*.7,b-8],[0,b-10],[-4,b-6],[-4,b-10]],'#fcffff');
  }
  if(t<1)for(let i=0;i<14;i++){
    const fall=(t-i%4*.045)*1.2;
    if(fall<0||fall>1)continue;
    const u=(i%2?1:-1)*(5+i%6+fall*(6+i%7)),v=-(14+i%3*10)*(1-fall*fall);
    const r=(2+i%3*.6)*(1-fall**4);
    ellipse(u,v+1,r,r*.85,'#91bbdf');
    ellipse(u,v,r,r*.85,'#fff');
  }
  ctx.restore();
}
function villagePeaks(atDepth){
  rect(VILLAGE.west,-900,VILLAGE.width,1080,seaGradient(0,180,['#5fa4de','#b8e8f9','#fff3c8']));
  for(let i=Math.floor(VILLAGE.west/159);i<=10;i++){
    const x=i*159,h=110+seaNoise(i)*77;
    if(!snowVisible(x,150,300))continue;
    ctx.save();ctx.translate(x,188);ctx.scale(1,h/160);
    polygon([[-175,0],[-91,-72],[-64,-78],[-14,-145],[0,-160],[49,-111],[77,-89],[100,-50],[172,0]],'#759ac0');
    polygon([[-175,0],[-91,-72],[-64,-78],[-14,-145],[0,-160],[-3,-105],[-42,-83],[-51,-39],[-90,0]],'#b1d5eb');
    polygon([[0,-160],[49,-111],[77,-89],[97,-53],[52,-82],[35,-81],[12,-114],[-6,-81]],'#aacbe6');
    polygon([[-99,-65],[-64,-78],[-14,-145],[0,-160],[49,-111],[19,-127],[24,-110],[0,-143],[-10,-107],[-16,-117],[-54,-74],[-44,-94]],'#f7ffff');
    polygon([[-92,0],[-42,-83],[-46,-52],[-18,-71],[-36,-24],[6,-61],[32,-27],[64,-32],[100,0]],'#8db4d3');
    ctx.restore();
  }
  polygon([[5,178],[82,99],[94,76],[130,48],[158,55],[184,53],[267,169]],'#8aafd2');
  polygon([[35,152],[94,76],[130,48],[158,55],[184,53],[217,100],[180,76],[137,83],[110,75],[95,112],[82,107]],'#f5fcff');
  for(let i=Math.floor(VILLAGE.west/14);i<110;i++){
    const x=i*14,y=166+seaNoise(i+77)*25;
    if(snowVisible(x,y))snowPine(x,y,.6+seaNoise(i)*.8);
  }
  // A groomed downhill run and working chairlift above the lodge.
  polygon([[125,62],[185,58],[239,117],[226,161],[310,224],[336,306],[149,306],[200,237],[154,180],[176,130]],seaGradient(60,306,['#fcffff','#c5e3f7','#deeffb']));
  characterLimb([[145,78],[201,123],[188,179],[234,231],[209,280]],'#f9fdff',4);
  atDepth(73,()=>{
    rect(128,56,26,17,'#905135');rect(130,58,22,6,'#304b62');
    rect(125,53,32,5,'#b53734');rect(125,51,32,3,'#fff');
  });
  for(let i=0;i<5;i++){
    const y=95+38*i,x=170+19*i+18*Math.sin(i*2);
    for(const side of [-1,1]){
      rect(x+side*19,y-12,1.5,13,'#34476c');rect(x+side*19,y-12,8,6,i%2?'#2384be':'#df423d');
    }
  }
  queueVillageLift(atDepth);
}
function villageHarbour(){
  rect(VILLAGE.west,868,VILLAGE.width,1000,seaGradient(868,1000,['#579cc4','#266992','#174c79']));
  for(let i=0;i<900;i++){
    const x=VILLAGE.west+seaNoise(i+30)*VILLAGE.width,y=873+seaNoise(i)*180;
    if(snowVisible(x,y))rect(x+Math.sin(frame*.022+i)*4,y,4+seaNoise(i+200)*17,1.3,'#95e4fd80');
  }
  for(let x=VILLAGE.west;x<1480;x+=18){
    if(!snowVisible(x,866))continue;
    const y=865+seaNoise(x)*5;
    ellipse(x,y+5,18,7,'#80b5d9');ellipse(x,y,18,7,'#faffff');
  }
  rect(694,850,52,112,'#634644');
  for(let i=0;i<18;i++)rect(695,850+i*6,50,5,i%2?'#b37b59':'#be9066');
  for(const x of [694,746])for(const y of [853,891,929,955]){
    rect(x-3,y-7,6,14,'#583f37');ellipse(x,y-7,4,2,'white');
  }
  ctx.save();ctx.translate(773,908+Math.sin(frame*.03)*1.5);ctx.scale(1.1,1.1);
  ferryArt(0,0);ctx.restore();
}
function drawFallenLamp(x,y,{age,dx,dy}){
  const t=Math.min(1,age/370),angle=t*t*Math.PI/2;
  const reach=27*Math.sin(angle),bounce=age>370?3*Math.sin((age-370)*Math.PI/130):0;
  const u=x+dx*reach,v=y+dy*reach*.58;
  const top=v-27*Math.cos(angle)-bounce;
  characterLimb([[x,y+1],[u,v+1]],'#6998bd66',4);
  characterLimb([[x,y],[u,top]],'#28506a',2.5);
  ellipse(x,y,4,2,'#30516a');
  ctx.save();ctx.translate(u,top);ctx.rotate(Math.atan2(dx,-dy)*t*t);
  rect(-4,-4,8,10,'#204261');rect(-3,-3,6,7,'#7994a4');
  polygon([[-6,-4],[0,-10],[6,-4]],'#28506a');
  rect(-2,-2,2,4,'#cce9f4');ctx.restore();
  if(age>=370&&age<500)for(let i=-2;i<=2;i++){
    const f=(age-370)/130;
    ellipse(u+i*6*f,v-9*Math.sin(f*Math.PI),2*(1-f),2*(1-f),'white');
  }
}
function snowLamp(x,y){
  ellipse(x+3,y,6,2,'#6998bd66');rect(x-1,y-24,2,24,'#28506a');rect(x-3,y-4,6,5,'#30516a');
  rect(x-4,y-30,8,10,'#204261');rect(x-3,y-29,6,7,'#ffbc52');rect(x-2,y-29,3,6,'#fff8b4');
  polygon([[x-6,y-30],[x,y-36],[x+6,y-30]],'#28506a');ellipse(x,y-32,5,2,'white');
  ellipse(x,y-26,10,10,'#ffcf5126');
}
// Use the island dock boards at village scale. Keep ski racks and parking bays clear.
const villagePostHeight=16;
const villageSigns=villageSites.map(site=>{
  const title=site.name.toUpperCase(),scale=1.25;
  const half=Math.max(28,title.length*3+4)*scale/2;
  const side=['skis','slope','ferry','books','stars','cocoa','weather'].includes(site.kind)?-1:1;
  return {site,title,scale,half,x:site.w?site.x:site.x+side*(47+half),y:site.w?site.y-site.h-6:site.y-3};
});
function drawVillageSign({site,title,scale,half,x,y}){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  const span=half/scale-5;
  drawDockSign({x:-span-.5,y:0},{x:span-.5,y:0},title,villagePostHeight);
  for(const a of [-span,span])ellipse(a,0,4,1.6,'#fff');
  rect(-half/scale,-villagePostHeight-11,2*half/scale,1,snow.target===site?'#ffca40':'#fff');
  ctx.restore();
}
function drawWeatherInstruments(){
  const steel='#294660',blue='#287da1',ice='#d6f5ff',red='#ee502d';
  // Windsock on the tall mast, clear of the spinning cups.
  rect(-25,-88,2,32,steel);rect(-28,-58,8,2,blue);
  const flutter=2*Math.sin(frame*.09);
  const edge=n=>[-23+n*5,-83+n*.5+flutter*n/5];
  for(let i=0;i<5;i++){
    const [a,b]=edge(i),[u,v]=edge(i+1);
    polygon([[a,b-5+i*.6],[u,v-4.4+i*.6],[u,v+4.4-i*.6],[a,b+5-i*.6]],i%2?'#fff':red);
  }
  // Thermometer with an enamel scale on the left roof slope.
  rect(-20,-72,10,25,steel);rect(-19,-71,8,22,'#fff8dc');
  rect(-17,-69,2,16,'#b3d2e3');rect(-17,-62,2,10,red);
  ellipse(-16,-53,2.4,2.4,red);
  for(let i=0;i<6;i++)rect(-12-(i%2),-69+3*i,1+i%2,1,steel);

  rect(0,-71,2,10,steel);
  for(let i=0;i<3;i++){
    const angle=frame*.06+i*Math.PI*2/3;
    const u=1+8*Math.cos(angle),v=-71+3*Math.sin(angle);
    characterLimb([[1,-71],[u,v]],steel,1.3);
    ellipse(u,v,2.6,2,blue);
  }
  // A graduated precipitation gauge with a flared collector.
  rect(13,-60,9,14,steel);rect(14,-59,7,12,ice);
  rect(14,-52,7,5,'#4dbadc');
  for(let i=0;i<4;i++)rect(18,-58+i*3,3,1,blue);
  polygon([[11,-64],[24,-64],[22,-59],[13,-59]],blue);
  rect(10,-65,15,2,steel);

  // Radar dish rocks on a braced pedestal as it scans the sky.
  rect(23,-73,3,15,steel);rect(21,-60,8,3,blue);
  ctx.save();ctx.translate(24,-75);ctx.rotate(.63+.18*Math.sin(frame*.025));
  polygon([[-11,0],[11,0],[5,5],[0,7],[-6,5]],steel);
  ellipse(0,0,11,3,blue);ellipse(0,-.6,9.5,2.1,ice);
  characterLimb([[-7,0],[0,-9],[7,0]],steel,1.2);
  ellipse(0,-9,2,2,red);
  ctx.restore();
}
function snowChalet(s){
  const {x,y,color,kind}=s;
  ctx.save();ctx.translate(x,y);
  ellipse(7,0,49,8,'#6895b84d');
  // Timber frame, log courses, inset shop windows and a snow-loaded roof.
  rect(-35,-40,70,40,'#573839');rect(-32,-38,64,35,'#bd7644');
  for(let j=-34;j<-4;j+=5)rect(-33,j,65,1,'#874836');
  for(const a of [-34,-11,8,30])rect(a,-33,4,32,'#603b31');
  for(const a of [-22,22]){
    rect(a-8,-25,16,19,'#4d3332');rect(a-6,-23,12,14,'#ffb749');rect(a-6,-23,12,7,'#ffed9a');
    rect(a-1,-23,2,14,'#935033');rect(a-6,-17,12,1.5,'#935033');
    rect(a-9,-8,18,3,'#eafaff');
  }
  rect(-8,-26,16,26,'#452f34');rect(-6,-24,12,23,color);
  rect(-4,-21,8,8,'#ffd271');rect(3,-9,2,2,'#ffe287');rect(-11,-1,22,4,'#90604d');rect(-13,3,26,3,'#b27f60');
  if(kind!=='weather'){
    rect(20,-61,10,25,'#7f483a');rect(18,-64,14,5,'#f6ffff');
    for(let i=0;i<4;i++){
      const t=(frame*.006+i*.25)%1;ctx.globalAlpha=.58*(1-t);
      ellipse(25+t*16,-66-t*23,3+t*6,3+4*t,'white');
    }
    ctx.globalAlpha=1;
  }
  polygon([[-43,-30],[-30,-55],[29,-55],[43,-30]],color);
  polygon([[-43,-36],[-29,-58],[28,-58],[43,-36]],'#bcd9ee');
  polygon([[-40,-40],[-29,-58],[28,-58],[38,-42],[27,-40],[15,-44],[-8,-39]],'#faffff');
  rect(-41,-32,82,4,'#643d32');
  for(let i=-38;i<=38;i+=7){
    ellipse(i,-36,5,2+seaNoise(i)*3,'#f9ffff');
    ellipse(i,-28,1.6,1.9,['#ffca49','#fa746a','#7df9d8'][(i+38)/7%3]);
  }
  polygon([[-23,-30],[0,-59],[23,-30]],'#633932');
  polygon([[-18,-31],[0,-54],[18,-31]],color);
  characterLimb([[-24,-32],[0,-61],[24,-32]],'#efffff',5);
  ellipse(0,-40,6,6,'#543431');ellipse(0,-40,4.5,4.5,'#ffe287');
  if(kind==='ferry'){
    characterLimb([[0,-43],[0,-40],[3,-39]],'#372f46',1.3);
    rect(-38,-62,2,25,'#344766');polygon([[-36,-62],[-20,-58],[-36,-53]],'#d6353c');
  }else if(kind==='forest'){
    ellipse(0,-40,9,9,'#ffe4a1');
    rect(-1,-38,2,5,'#734529');
    for(let i=0;i<3;i++){
      const w=6-i*1.5,h=-36-i*3;
      polygon([[-w,h],[0,h-7],[w,h]],'#116347');
    }
    for(const side of [-1,1]){
      snowPine(30*side,0,.42);
      rect(30*side-5,-4,10,5,'#a4532b');rect(30*side-6,-5,12,2,'#e89a51');
    }
  }else if(kind==='stars'){
    ellipse(0,-60,17,15,'#3c5581');ellipse(-3,-62,12,12,'#75aacb');
    characterLimb([[3,-65],[19,-78]],'#294569',7);characterLimb([[16,-80],[22,-73]],'#efb950',4);
    rect(-20,-59,40,4,'#284468');
  }else if(kind==='weather'){
    drawWeatherInstruments();
  }else if(kind==='cocoa'){
    for(let i=0;i<10;i++){rect(-31+i*6,-29,6,6,i%2?'#fff1ce':color);ellipse(-28+i*6,-23,3,3,i%2?'#fff1ce':color);}
  }
  for(const side of [-1,1])ellipse(31*side,0,10,4,'#faffff');
  if(kind==='skis'||kind==='slope'){
    for(let i=0;i<4;i++)characterLimb([[30+i*4,2],[36+i*4,-23],[35+i*4,-26]],i<2?'#dc4639':'#245f98',2.8);
    rect(26,-10,27,3,'#6f4732');
  }
  ctx.restore();
}

function drawVillageIce(s,atDepth){
  const {x,y,w,h}=s,hockey=s.kind==='hockey',r=hockey?32:9;
  ctx.save();ctx.translate(x,y);
  for(const [inset,offset,fill] of [[-6,5,'#739cbf'],[-5,0,'#214f72'],[-4,-2,'#fafdff'],[-1,0,'#df4a46'],[1,1,seaGradient(-h,h,['#a6d9f5','#e6fcff','#a4daff'])]]){
    ctx.beginPath();ctx.roundRect(-w+inset,-h+inset+offset,2*(w-inset),2*(h-inset),r-inset);
    ctx.fillStyle=fill;ctx.fill();
  }
  for(let i=0;i<45;i++){
    const u=seaNoise(i)*(2*w-60)-w+20,v=seaNoise(i+70)*(2*h-25)-h+12;
    characterLimb([[u,v],[u+15,v-5]],'#ffffff70',.9);
  }
  if(hockey){
    rect(-1,-h,2,h*2,'#db5368');
    for(const side of [-1,1]){
      rect(side*41,-h,3,2*h,'#3389c9');rect(side*99,-h+9,1,2*h-18,'#db5368');
      ellipse(side*99,0,14,17,'#75bcea');
      for(const dy of [-35,35]){
        ellipse(side*73,dy,15,13,'#d55266');ellipse(side*73,dy,14,12,'#cef1ff');
        ellipse(side*73,dy,2,2,'#db5368');
      }
      atDepth(y+12,()=>{
        ctx.save();ctx.translate(x+side*99,y);ctx.scale(side,1);
        polygon([[0,-20],[9,-13],[9,10],[0,11]],'#ffffffbc');
        for(let i=-12;i<=9;i+=4)characterLimb([[0,i-5],[9,i]],'#8eb3cc',.7);
        characterLimb([[0,10],[9,10],[9,-13],[0,-20],[0,10]],'#c43038',2);
        ctx.restore();
      });
    }
    ellipse(0,0,20,17,'#2b7dbb');ellipse(0,0,18,15,'#ddf7ff');ellipse(0,0,4,3,'#3178bd');
    ellipse(53,12,3,2,'#172f45');
    for(const side of [-1,1]){
      const t=frame*.012+side*1.4,u=x+side*57+25*Math.cos(t),v=y+36*Math.sin(t);
      atDepth(v,()=>rinkSkater(u,v,t,side));
    }
  }else{
    rect(-w,0,w*2,1,'#4189b3');
    for(const dy of [-20,20]){
      rect(-w,dy,w*2,1,'#639cb8');
      for(const side of [-1,1]){
        rect(43*side,dy-19,2,38,'#c1414f');
        for(const [a,c] of [[17,'#2466b4'],[13,'white'],[9,'#e34b4a'],[4,'white']])ellipse(side*85,dy,a,a*.9,c);
      }
      for(const u of [-68,10,70,83]){
        const v=dy+7*Math.sin(u+dy);
        ellipse(u,v,5,4,'#324457');ellipse(u,v-2,5,3,'#728396');
        rect(u-3,v-6,6,3,u%2?'#e53730':'#e8b61e');
      }
    }
  }
  ctx.restore();

}
function rinkSkater(x,y,t,side){
  const jersey=side>0?'#b43947':'#216a9a';
  ctx.save();ctx.translate(x,y);ctx.scale(Math.sin(t)>0?-1:1,1);
  ellipse(0,0,10,2,'#3a77a43b');
  for(const a of [-1,1]){
    const kick=Math.max(0,a*Math.sin(5*t)),foot=3*a-6*kick;
    characterLimb([[0,-9],[3,-5],[foot,-1-3*kick]],'#1e354f',3);
    characterLimb([[foot-2,-3*kick],[foot+3,-3*kick]],'#4f707f',1.3);
  }
  characterLimb([[0,-9],[2,-15]],jersey,8);
  rect(-3,-11,7,1.5,'#fff');
  characterLimb([[-1,-15],[4,-11],[8,-13]],jersey,3);
  characterLimb([[6,-16],[15,-1],[20,-1]],'#523a38',1.4);
  characterHead(4,-20,'#523732','#eab384','right');
  ellipse(4,-23,5.5,4,jersey);rect(1,-23,9,1.5,'white');
  ctx.restore();
}
function winterHat(x,y){
  const purple=currentProfile().character==='girl';
  ctx.save();ctx.translate(x,y);
  characterEllipse(0,-4.4,5.35,4.2,purple?'#713673':'#ac3030');
  characterEllipse(-.4,-4.8,4.8,3.6,purple?'#a559a3':'#e54b37');
  characterLimb([[-3.7,-5.4],[-2.9,-6.5],[-1.8,-7]],'#ffffff55',.85);
  characterLimb([[-4.7,-3.3],[4.7,-3.3]],'#d88a2c',2.7);
  characterLimb([[-4.7,-3.65],[4.7,-3.65]],'#ffce55',2);
  for(let i=-4;i<=4;i+=2)characterRect(i,-4.4,.55,1.5,'#fff3a5');
  characterEllipse(0,-9,2.35,2.2,'#e9a93d');
  characterEllipse(-.25,-9.5,2.05,1.85,'#fff0aa');
  ctx.restore();
}
function snowRiderHead(x,y,facing){
  characterHead(x,y,characterColors().hair,'#f2c992',facing,currentProfile().character==='girl');
  winterHat(x,y);
}
function drawVillageSkier(x,y){
  const {dx,dy,moving,stride,depth,climbing}=snow,side=Math.abs(dx)>.4;
  // Hold the extended pose through the glide. In powder lift the recovering ski.
  const glide=moving&&snow.gliding;
  const phase=moving&&!glide?Math.sin(stride):0;
  const swing=climbing?phase:phase*(1+.48*(1-depth)*(1-phase*phase)),lean=glide?3.5*dx:moving?2*dx:0;
  const lift=moving&&!glide?(climbing?1.25:depth)*Math.cos(stride):0;
  const colors=characterColors();
  const body=glide?-11:-12.5+Math.abs(swing)-1.6*Math.abs(lift);
  ctx.save();ctx.translate(x,y);
  const ramp=(climbing||snow.gliding)&&meadowSurface(x,state.village.y);
  const slopeAt=(u,v)=>ramp?ramp.lift-(meadowSurface(x+u,state.village.y+v)?.lift??0):0;
  // Rotate the flat stride around each binding. Sampling height at every
  // vertex would stretch the skis on steep faces and bend them over a lip.
  const pitch=ramp?Math.atan2(slopeAt(12,0)-slopeAt(-12,0),24):0;
  const skis=[-1,1].map(a=>{
    const {foot,ground,sx,sy}=skiContact(dx,dy,a,a*swing*(climbing?4:6-2*depth),climbing);
    const turn=pitch+Math.atan2(dx*sy-dy*sx,dx*sx+dy*sy);
    const c=Math.cos(turn),s=Math.sin(turn),contact=ground+slopeAt(foot,ground);
    const onSnow=(along,height=0)=>{
      const u=dx*along,v=dy*along*.75-height;
      return [foot+c*u-s*v,contact+s*u+c*v];
    };
    const rise=3.2*Math.max(0,a*lift);
    return {a,foot,onSnow,rise,base:contact-rise};
  });
  const poles=[-1,1].map(a=>{
    // Drive each pole with the opposite ski along the heading.
    const reach=glide?2:-a*swing*(10-3*depth),spread=side?-dy*Math.sign(dx)*7:9;
    const hand=a*spread+dx*reach,height=body+1+dy*reach*(side ? .65 : .91)-reach*.36*Math.abs(dx);
    const tip=hand+a*spread*.4-(glide?16:climbing?6:10)*dx;
    // In front view, plant the leading basket beyond the ski tip before pushing back.
    const ground=glide?-2-11*dy+a*Math.abs(dx)*2:!side&&dy>0 ? 3+reach*1.25 : 1+dy*(reach-10)*.75+a*Math.abs(dx)*2;
    return {a,hand,height,tip,ground:ground+slopeAt(tip,ground),reach};
  });
  if(!snow.wipeout){
    for(const {hand,tip,ground} of poles){
      characterLimb([[hand+2,3],[tip,ground]],'#34598142',1.1);
    }
    // Cast the skier down and right, keeping both ski shadows on the snow.
    for(const {onSnow,rise} of skis){
      const offset=.55+rise*.16;
      const scale=skiLengths[currentProfile().skis?.size??1];
      const trace=[-13,0,12].map(u=>onSnow(u*scale).map(v=>v+offset));
      characterLimb(trace,'#34598124',4+rise*.5);
      characterLimb(trace,rise>1?'#34598120':'#34598147',2.6);
    }
    characterLimb([[0,1],[lean+3,4],[lean+5,6]],'#34598122',9);
    characterLimb([[0,1],[lean+3,4],[lean+5,6]],'#34598132',6);
  }
  for(const {a,foot,base,rise,onSnow} of skis){
    if(depth&&moving&&a*phase>.75){
      const puff=depth*(a*phase-.75)*4;
      ellipse(foot-4*dx,base+1,9*puff,3*puff,'#ffffffdb');
      ellipse(foot+a*7,base-3,1.7*puff,1.7*puff,'#fff');
    }
    // Measure the ski, binding and boot from the same moving contact point.
    const onSki=(along,height=0)=>{
      const [u,v]=onSnow(along,height);
      return [u,v-rise];
    };
    drawPaintedSki(a,onSki);
    // Free heel: rotate the trailing boot around its toe before projecting the stride.
    const push=Math.max(0,-a*swing),angle=.88*push*push;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const boot=(back,h=0)=>onSki(2-back*cos+h*sin,1.4+back*sin+h*cos);
    const ankle=boot(2.55,1.3),hip=[lean+(side?0:a*2),body+5];
    const knee=[(hip[0]+ankle[0])/2+dx*(1.6+rise*.48),(hip[1]+ankle[1])/2];
    characterLimb([hip,knee,ankle],a<0?'#354d52':'#49656a',3);
    characterLimb([onSki(1.5,1),onSki(2.4,1)],'#163b57',1.6);
    characterLimb([ankle,boot(3,.65),boot(.4,.65)],'#162444',2.5);
    characterLimb([boot(3.6),boot(0)],'#91b7bd',.7);
  }
  for(const {a,hand,height,tip,ground,reach} of poles){
    if(a===(side?1:-1)){
      ctx.save();ctx.translate(lean,body+9);ctx.scale(dx<0?-1:1,1);
      characterShirt(colors,side,dy<0&&!side);
      ctx.restore();
    }
    characterLimb([[hand,height],[tip,ground]],'#2e5873',1.2);
    ellipse(tip,ground,1.7,1.2,'#30455a');
    const elbow=side ? [hand*.55-2*dx,body+4+dy*reach*.3] :
      [lean+a*(11.5-1.5*Math.abs(swing)),body+2+dy*reach*.46];
    characterArm([lean+a*(side?1:4),body],elbow,[hand,height],colors,side&&a<0);
  }
  snowRiderHead(lean,body-6.8,side?(dx<0?'left':'right'):dy<0?'up':'down');
  ctx.restore();
}
// Project forward, lateral and vertical offsets so both runners follow the turn.
function sledAirLift(air){
  const release=Math.min(1,air.age/160);
  return air.takeoff.lift+(air.height-air.takeoff.lift)*release+
    air.launch*air.age-air.gravity*air.age**2/2;
}
function drawSnowmobile(occupied){
  const dx=occupied?snow.dx:1,dy=occupied?snow.dy:0;
  const {bar,lean,speed}=occupied?snow.sled:{bar:0,lean:0,speed:0};
  const depth=occupied?snow.depth:0,near=dx<0?-1:1;
  // Pivot around the front suspension and bury the rear bogies in powder.
  const air=occupied&&snow.sled.air;
  const settle=occupied?snow.sled.landing/320:0;
  const support=occupied?sledSupport(state.village,dx,dy):{lift:0,pitch:0,ramp:0};
  const phase=air?air.age/air.duration:0;
  const ramp=support.ramp;
  const release=air?Math.min(1,air.age/160):0;
  const lift=air?sledAirLift(air):support.lift;
  const jump=air?1:Math.max(settle,ramp);
  const stand=occupied?Math.max(jump,snow.sled.stance):0;
  // Standing raises the hips. Only a jump calls for reaching over the bars.
  const reach=stand*.4+jump*.6;
  const powder=1-seaClamp(support.lift/4,0,1);
  const sink=depth*7*(1-jump)*powder+3*Math.sin(settle*Math.PI);
  const noseFirst=air?air.sideDrop:occupied&&snow.sled.noseLanding&&settle>0;
  const pitch=noseFirst?-.36*(air?phase*(2-phase):settle*settle):
    air?air.takeoff.pitch*(1-release)+(.22+.2*Math.sin(phase*Math.PI*.7))*release:
    support.pitch+.38*settle*settle;
  // Move the pivot back for tail-first landing, keeping it centered on snow.
  // A side drop touches down at the front runners instead of the rear track.
  const pivot=noseFirst?-23*(air?1:settle):18*(air?release:settle);
  const nose=Math.sin(pitch),level=Math.cos(pitch);
  // Roll the chassis around the track. The inside ski digs in while the
  // unloaded outside ski rises. Keep the shadow and snow surface level.
  // Fit the move to the remaining flight and recover before tail contact.
  const trick=air?.trick;
  const progress=trick?seaClamp((air.age-air.trickStart)/((air.duration-air.trickStart)*.9),0,1):0;
  const pose=Math.sin(Math.PI*progress);
  const superman=trick==='Superman'?pose:0;
  const turn=2*Math.PI*progress*progress*(3-2*progress);
  const spin=trick==='Barrel roll'?turn:0;
  const flip=trick==='Backflip'?turn:0;
  const flipSin=Math.sin(flip),flipCos=Math.cos(flip);
  const crash=occupied&&snow.wipeout?.rollover?snow.wipeout:null;
  const bank=crash?crash.side*1.57*sledRoll(crash):.42*lean*Math.min(1,Math.abs(speed)/.09);
  const roll=Math.sin(bank+spin),upright=Math.cos(bank+spin);
  function point(f,s,h=0,shadow=false){
    // A barrel roll revolves around the long axis through the seat.
    const lateral=s*upright+h*roll+14*(Math.sin(bank)-roll);
    const height=h*upright-s*roll+14*(Math.cos(bank)-upright)-sink*seaClamp((13-f)/32,0,1);
    // Rotate around the seat inside the normal takeoff and landing pitch.
    const longitudinal=f*flipCos-(height-14)*flipSin;
    const vertical=14+f*flipSin+(height-14)*flipCos;
    const forward=(longitudinal+pivot)*level-vertical*nose-pivot;
    const up=lift+(longitudinal+pivot)*nose+vertical*level+(crash?10*Math.abs(roll):0);
    const x=dx*forward-dy*lateral,y=(dy*forward+dx*lateral)*.57;
    if(!shadow)return [x,y-up];
    // Low winter light from the upper left. Keep the cast close enough to read the landing.
    const cast=Math.max(0,up-support.lift)*.16;
    const surface=occupied&&meadowSurface(state.village.x+x+cast,state.village.y+y+cast);
    const ground=surface&&Math.abs(state.village.y-surface.jump.y)<=36?surface.lift:0;
    return [x+cast,y+cast-ground+.7];
  }
  const line=(points,color,width)=>characterLimb(points.map(p=>point(...p)),color,width);
  const face=(points,color)=>polygon(points.map(p=>point(...p)),color);
  const ink='#182e47',steel='#829db0';
  // Sample the footprint across the crest so the shadow bends over each ramp.
  const gap=Math.max(0,lift-support.lift),softness=gap/(gap+55);
  function shade(path,width){
    if(occupied&&snow.wipeout)return;
    const projected=path.map(([f,s,h])=>point(f,s,h,true));
    for(let layer=9;layer>=0;layer--){
      const edge=layer/9;
      ctx.globalAlpha=(.012+.035*(1-edge))*(1-.54*softness);
      characterLimb(projected,'#345981',width+edge*(4+12*softness)+3*softness);
    }
  }
  ctx.save();
  shade([[-17,0,5],[-9,0,7],[0,0,9],[9,0,10],[17,0,6]],10);
  shade([[-18,0,0],[-10,0,0],[-2,0,0]],5);
  for(const side of [-1,1]){
    const s=side*10;
    shade([[5,s-bar*4,0],[14,s,0],[23,s+bar*4,0],[27,s+bar*5,3]],2.5);
  }
  ctx.restore();
  function runner(side){
    const s=side*10;
    line([[7,0,7],[13,s,2],[16,0,7]],ink,2);
    line([[10,side*4,9],[13,s,2]],'#ffac29',2.4);
    line([[5,s-bar*4],[23,s+bar*4],[27,s+bar*5,3],[26,s+bar*5,5]],ink,3);
    line([[19,s+bar*2,1],[24,s+bar*4,2],[26,s+bar*5,5]],'#f64a26',1.4);
  }
  function track(){
    line([[-18,0,3],[-2,0,3]],ink,9);
    for(let f=-17;f<0;f+=6){
      ellipse(...point(f,near*3,3),2.4,2.4,steel);
      ellipse(...point(f,near*3,3),1.2,1.2,ink);
    }
    for(let i=0;i<5;i++){
      const f=-19+i*4+(occupied?snow.sled.tread:0);
      line([[f,-3],[f,3]],'#536779',1.4);
    }
    line([[-20,-4,7],[-20,4,7]],'#ff5435',3);
  }
  function hood(){
    face([[3,-8,6],[14,-7,6],[22,0,5],[14,7,6],[3,8,6],[3,0,16]],'#9f2230');
    for(const s of [-1,1]){
      face([[3,0,15],[12,0,16],[22,0,7],[14,s*8,8],[3,s*8,7]],occupied&&paintUnlocked()?'#0dd9bc':s===near?'#e63226':'#ff6240');
      line([[5,s*8,8],[13,s*7,10],[16,s*5,10]],'#ffc337',2);
      line([[16,s*5,11],[20,s,10]],'#fff9bb',3);
      line([[17,s*7,5],[23,0,5]],ink,2);
    }
    // A swept screen with a shallow center ridge and tapered side wings.
    const peak=[9,0,19],noseMount=[15,0,14];
    for(const side of [-near,near]){
      const rim=[8,side*4,18.5],corner=[12,side*6,12.5],wing=[5,side*7,13];
      face([peak,rim,corner,noseMount],side===near?'#24506d':'#397da0');
      face([rim,wing,corner],'#183951');
      line([wing,corner,noseMount],'#142e43',1.4);
      line([wing,rim,peak],'#93ddf5',1);
      face([rim,peak,[10,side*3,17]],'#68b7d9');
    }
  }
  function rider(){
    line([[3,0,11],[4,0,18]],ink,2);
    line([[4+bar*3,-7,18],[4-bar*3,7,18]],ink,2.6);
    if(!occupied||crash)return;
    const colors=characterColors(),side=Math.abs(dy)<=.76;
    const hip=lean*3,shoulder=lean*6;
    const crouch=1-stand;
    // Grip the seat before kicking out, then tuck before returning to the bars.
    const tail=trick==='Superman tailgrab'?Math.min(progress,1-progress):0;
    function stage(start){
      const t=seaClamp((tail-start)/.23,0,1);
      return t*t*(3-2*t);
    }
    const grip=stage(0),extend=stage(.23);
    function tailPose(base,tucked,extended=tucked){
      if(!grip)return base;
      return base.map((v,i)=>v+(tucked[i]-v)*grip+(extended[i]-tucked[i])*extend);
    }
    const hips=tailPose([-7+4*stand+3*jump-16*superman,hip,14-2*crouch+9*stand+5*superman],[-16,0,24],[-30,0,29]);
    const chest=tailPose([-4+15*reach-15*superman,shoulder,22-4*crouch+6*stand-4*superman],[-10,0,28],[-21,0,25]);
    for(const s of [-near,near]){
      const kick=trick==='One leg off'&&s===near?pose:0;
      const foot=tailPose([-5-15*kick-28*superman,s*(5+9*kick),9.5+27*kick+25*superman],[-13,s*5,12],[-45,s*4,36]);
      const knee=tailPose([-2.5+stand*4-11*kick-28*superman,s*(5+6*kick),11+crouch+5*stand+12*kick+14*superman],[-9,s*5,19],[-38,s*4,32]);
      line([hips,knee,foot],s===near?'#49656a':'#354d52',3.5);
      line([foot,[foot[0]+4,foot[1],foot[2]]],'#415671',3);
      const wave=trick==='One arm off'&&s===near?pose:0;
      const hand=tailPose([4-s*bar*3-12*wave,s*(7+6*wave),18+27*wave],[-16,s*3,14]);
      const elbow=tailPose([-2+7*reach-11*wave-6*superman,s*8+hip,18-3*crouch+6*stand+13*wave-3*superman],[-18,s*6,23],[-19,s*5,20]);
      if(s===near){
        // Align the walker's shirt with the projected spine through jumps and rolls.
        const [x,y]=point(...hips),[u,v]=point(...chest);
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(u-x,y-v));
        ctx.scale(near,Math.max(.55,Math.hypot(u-x,v-y)/7));
        ctx.translate(0,2.5);
        characterShirt(colors,side,!side&&dy<0);
        ctx.restore();
      }
      characterArm(point(chest[0],chest[1]+s*3,chest[2]),point(...elbow),point(...hand),colors,s!==near);
    }
    ctx.save();
    ctx.translate(...point(...tailPose([-3+18*reach-15*superman,lean*7,29-5*crouch+5*stand-6*superman],[-6,0,34],[-16,0,30])));
    ctx.rotate(-near*flip-dy*bank*.55+Math.atan2(-dy*Math.sin(spin),Math.cos(spin)));
    ctx.scale(near,1);
    snowRiderHead(0,0,Math.abs(dy)>.76?(dy>0?'down':'up'):'right');
    ctx.restore();
  }
  function skiSpray(side){
    if(!occupied||!snow.moving||air||settle>.5)return;
    const intensity=Math.min(1,Math.abs(speed)/.17);
    for(let i=0;i<3+depth*15;i++){
      const t=(snow.stride*.28+seaNoise(i+side*40))%1;
      const spread=(5+depth*15)*t*intensity;
      const r=(1+depth*3)*(1-t)*intensity;
      const h=Math.sin(t*Math.PI)*(3+depth*14)*intensity*seaNoise(i+17);
      ellipse(...point(18-t*27,side*(10+spread)+bar*2,h),r*1.3,r,'#ffffffdc');
    }
  }
  // Let the chassis and rider occlude the far ski's plume.
  runner(-near);
  skiSpray(-near);
  if(dy<0)hood();
  track();
  line([[-19,0,9],[7,0,9]],'#c3232d',7);
  line([[-16,0,13],[0,0,13]],ink,5);
  line([[-15,near*5,7],[5,near*5,7]],steel,2);
  if(sink){
    for(let f=-20;f<=-2;f+=3){
      const buried=sink*(13-f)/32;
      const x=dx*f,y=dy*f*.57+2+buried*.5-support.lift-f*nose;
      ellipse(x,y,5,buried*.92,'#deeffb');
      ellipse(x,y-buried*.65,4,buried*.29,'#f8fdff');
    }
  }
  if(dy>.7)rider();
  if(Math.abs(dx)<.55)runner(near);
  if(dy>=0)hood();
  if(Math.abs(dx)>=.55)runner(near);
  if(dy<=.7)rider();
  skiSpray(near);
}

// Cast toward the lower right in world space, independent of steering.
// Follow the ramp under each part without stretching across a vertical wall.
function drawPlowShadow(x,y,dx,dy,groundX,groundY,level,raised,groomer){
  function project(f,s,h){
    const u=dx*f-dy*s+h*.35,v=dy*f+dx*s+h*.28;
    const surface=meadowSurface(groundX+u,groundY);
    return [x+u,y+v-(surface?.lift??0)];
  }
  function strip(a,b,width,color,soft=false){
    const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5);
    const path=[];
    for(let i=0;i<=count;i++){
      const t=i/count;
      path.push(project(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t));
    }
    if(soft){
      for(const extra of [4,1,-2])characterLimb(path,color,width+extra);
    }else characterLimb(path,color,width);
  }
  // Diffuse cab and chassis shadows, with tighter contact along the treads.
  for(const w of [27,23,19])strip([-5*level,0,10],[9*level,0,27],w,'#365b8516');
  strip([-10*level,0,5],[11*level,0,5],26,'#335c832b');
  for(const side of [-1,1]){
    const tread=[[-14*level,11*side,1],[14*level,11*side,1]];
    strip(...tread,12,'#274e7433');
    strip(...tread,8,'#23446648');
    const blade=raised?13:3;
    strip([13*level,7*side,5],[24*level,8*side,blade],3,'#385d8040');
    strip([28*level,0,blade],[22*level,22*side,blade],raised?7:5,raised?'#40658911':'#30557850',raised);
    if(groomer)strip([-16*level,6*side,6],[-30,12*side,raised?12:4],3,'#385d8040');
  }
  if(groomer){
    const lift=raised?11:2;
    strip([-33,-19,lift],[-33,19,lift],10,raised?'#40658911':'#30557844',raised);
    if(!raised)strip([-37,-19,1],[-37,19,1],4,'#254b7044');
  }
}

// Rotate the plow footprint in the road plane. Height stays vertical so
// the cab stays upright even when the blade points diagonally uphill.
function drawRoadPlow({x,y,dx,dy,stride,moving=true,raised=false,parked=false,pitch=0,shadow=true,groundX=x,groundY=y,groomer=false,bodyLift=0}){
  const level=Math.cos(pitch),rise=Math.sin(pitch);
  const point=(f,s,h=0)=>{
    const forward=f*level-h*rise;
    return [x+dx*forward-dy*s,y+dy*forward+dx*s-h*level-f*rise];
  };
  const line=(a,b,color,width)=>characterLimb([point(...a),point(...b)],color,width);
  function box(back,front,left,right,base,top,side,end,lid){
    const f=dy>0?front:back,s=dx>0?right:left;
    polygon([point(back,s,base),point(front,s,base),point(front,s,top),point(back,s,top)],side);
    polygon([point(f,left,base),point(f,right,base),point(f,right,top),point(f,left,top)],end);
    polygon([point(back,left,top),point(front,left,top),point(front,right,top),point(back,right,top)],lid);
  }
  // The trailing tiller rides on the snow behind the chassis. Its hydraulic
  // arms bridge the difference in height as the tractor crests a jump.
  function rearTiller(){
    const ground=meadowSurface(groundX-31*dx,groundY-31*dy)?.lift??0;
    const lift=raised?8:0;
    const at=(f,s,h)=>[x+dx*f-dy*s,y+bodyLift-ground+dy*f+dx*s-h-lift];
    const bar=(f,h,width,color,r)=>characterLimb([at(f,-width,h),at(f,width,h)],color,r);
    for(const side of [-1,1]){
      const hitch=point(-15,side*6,7),pin=at(-29,side*12,5);
      characterLimb([hitch,pin],'#24394d',3.5);
      characterLimb([hitch,pin],'#94b8cc',1.5);
    }
    // Rubber finishing mat and individually spaced teeth.
    polygon([at(-31,-21,1),at(-37,-21,1),at(-37,21,1),at(-31,21,1)],'#29445b');
    for(let s=-18;s<=18;s+=3)
      characterLimb([at(-34,s,1),at(-38,s,0)],'#7698ac',1.4);
    bar(-31,3,21,'#1d3246',7);
    bar(-31,4,21,'#d24d20',5);
    bar(-30,6,21,'#ffa42e',2);
    for(const s of [-20,-10,0,10,20]){
      characterLimb([at(-33,s,3),at(-29,s,7)],'#354e64',2.6);
      ellipse(...at(-31,s,6),1,1,'#c4e5ef');
    }
    for(const s of [-21,21]){
      ellipse(...at(-31,s,4),3,3,'#22394d');
      ellipse(...at(-31,s,4),1.6,1.6,'#ffb13a');
    }
  }
  const near=dx<0?-1:1;
  function blade(){
    const lift=raised?9:0;
    const tip=(s,h)=>[29-6*Math.abs(s)/22,s,h+lift];
    for(const s of [-8,8]){
      line([12,s,6],[24,s,4+lift],'#243e55',3.5);
      line([17,s,6+lift*.4],[25,s,5+lift],'#b1cbd9',1.6);
    }
    // Each wing sweeps back from the central cutting point.
    for(const sign of [-near,near]){
      const end=sign*22;
      const back=(s,h)=>{
        const [f,,z]=tip(s,h);
        return point(f-3,s,z);
      };
      const face=(s,h)=>point(...tip(s,h));
      const panel=(project,color)=>polygon([project(0,0),project(end,0),project(end,11),project(0,11)],color);
      // Close the wing even when its broad face turns edge-on.
      panel(back,'#344e65');
      polygon([face(0,11),face(end,11),back(end,11),back(0,11)],'#abc8db');
      panel(face,sign===near?'#47728d':'#6795ac');
      polygon([face(0,7),face(end,7),face(end,10),face(0,10)],'#97c2d6');
      if(sign===near)polygon([back(end,0),face(end,0),face(end,11),back(end,11)],'#263f56');
      for(const s of [0,sign*11,end]){
        line(tip(s,1),tip(s,10),'#2d4c66',1.4);
        ellipse(...face(s,8),.8,.8,'#d6edf8');
      }
      line(tip(0,1),tip(end,1),'#ff9f16',2);
      line(tip(0,11),tip(end,11),'#25425a',3);
      line(tip(0,11.5),tip(end,11.5),'#e6f7ff',1.5);
      line(tip(end,8),tip(end,15),'#344963',1.5);
      ellipse(...face(end,15),1.5,1.5,'#ff5429');
    }
  }
  function bladeSnow(sign){
    if(!moving||raised)return;
    // Sample the cutting edge ahead of the freshly groomed strip. Each
    // wing can be in different snow when straddling the edge of a road.
    const sample=offset=>{
      const f=29-6*offset/22,s=sign*offset;
      return villagePowder(groundX+dx*f-dy*s,groundY+dy*f+dx*s);
    };
    const inner=sample(6),outer=sample(16);
    const depth=(inner+outer)/2;
    const volume=.25+.95*depth;
    for(let i=0;i<12;i++){
      const t=(stride/24+i/12)%1;
      const local=inner+(outer-inner)*seaClamp((t*22-6)/10,0,1);
      const r=(1.4+2.3*t+.6*Math.sin(t*17))*(.25+.95*local);
      const [u,v]=point(31-6*t,sign*(1+21*t),r*.65);
      ellipse(u,v+1,r*1.25,r,'#86b6d4');
      ellipse(u,v,r*1.2,r*.88,'#d7f1ff');
      ellipse(u,v-r*.42,r,r*.55,'#fff');
    }
    for(let i=0;i<Math.round(3+19*depth);i++){
      const seed=seaNoise(i+sign*37);
      const t=(stride/31+i*.618)%1;
      const side=sign*(21+(11+12*seed)*t*volume);
      const height=(3*(1-t)+(5+9*seaNoise(i+4))*4*t*(1-t))*volume;
      const r=(1.4+seed*2)*(1-.8*t)*volume;
      const [u,v]=point(24-(8+15*seed)*t*volume,side,height);
      ellipse(u,v+r*.4,r*1.15,r,'#93c4df');
      ellipse(u,v,r,r,'#fff');
    }
  }
  if(shadow)drawPlowShadow(x,y+bodyLift,dx,dy,groundX,groundY,level,raised,groomer);
  // Only the snow on camera-facing wings belongs in front of the steel.
  // A wing runs 22 units sideways and sweeps back 6 from the point.
  const facesCamera=sign=>22*dy+6*sign*dx>0;
  for(const sign of [-near,near])if(!facesCamera(sign))bladeSnow(sign);
  if(groomer&&dy>=0)rearTiller();
  if(dy<0)blade();
  for(const s of [-near*11,near*11]){
    box(-17,16,s-4,s+4,0,6,'#1c324a','#243a52','#42566a');
    for(let f=-16+stride%4;f<16;f+=4)
      line([f,s-4,6],[f,s+4,6],'#8496a5',1.4);
    if(Math.abs(dx)>.4)for(let f=-13;f<=12;f+=6){
      ellipse(...point(f,s+near*4,3),2.4,2.4,'#607e94');
      ellipse(...point(f,s+near*4,3),1,1,'#192f43');
    }
  }
  box(-18,17,-12,12,5,12,'#c2481b','#b43a1b','#ffa42e');
  for(const s of [-9,9])ellipse(...point(dy>=0?17:-18,s,10),2,1.7,dy>=0?'#fff7ac':'#ff4734');
  // Engine vents, capped exhaust and a reflective side stripe.
  for(let f=-16;f<-8;f+=2.5)line([f,-7,12],[f,7,12],'#763925',1.4);
  line([-16,near*12,10],[15,near*12,10],'#ffda76',1.5);
  line([-13,-near*8,12],[-13,-near*8,25],'#2e465b',3);
  line([-15,-near*8,25],[-11,-near*8,25],'#56778c',2);
  box(-6,13,-10,10,12,25,'#a7431f','#e67826','#ed9030');
  box(-5,12,-10,10,14,24,'#315879','#284b6b','#79bdd9');
  line([-2,near*10,22],[9,near*10,22],'#82c8df',2);
  const sideView=Math.abs(dx)>.65;
  const facing=sideView?(dx<0?'left':'right'):dy<0?'up':'down';
  const windowCenter=sideView?point(4,near*10,19):point(dy>0?12:-5,0,19);
  if(!parked)snowRiderHead(...windowCenter,facing);
  box(-7,14,-11,11,25,28,'#ed8120','#ffab36','#fff8e8');
  for(const s of [-8,8]){
    line([-5,s,29],[12,s,29],'#486278',1.6);
    ellipse(...point(14,s,26),2.2,2.2,'#30465c');
    ellipse(...point(14,s,26),1.5,1.5,'#fff2aa');
  }
  box(-4,5,-5,5,28,29,'#6e8797','#385971','#a9c6d4');
  ellipse(...point(0,0,30),4,3,'#354e64');
  ellipse(...point(0,0,31),3,2.5,!parked&&frame%28<14?'#ffcc26':'#f36c18');
  if(groomer&&dy<0)rearTiller();
  if(dy>=0)blade();
  for(const sign of [-near,near])if(facesCamera(sign))bladeSnow(sign);
}

function snowMachine(x,y,ride,occupied){
  ctx.save();ctx.translate(x,y);
  if(ride==='snowmobile'){drawSnowmobile(occupied);ctx.restore();return;}
  if(occupied){
    const {lift,pitch}=sledSupport(state.village,snow.dx,snow.dy);
    drawRoadPlow({x:0,y:-lift,groundX:x,groundY:y,dx:snow.dx,dy:snow.dy,stride:snow.stride*10,
      moving:snow.moving,raised:snow.raised,pitch,shadow:!snow.wipeout,groomer:true,bodyLift:lift});
  }else{
    drawRoadPlow({x:0,y:0,dx:1,dy:0,stride:0,moving:false,parked:true,groomer:true,groundX:x,groundY:y});
  }
  ctx.restore();
}

// Keep the forest off the trails and the buildings. This layout never changes.
function villageForest(){
  const trees=[];
  for(let i=0;i<410;i++){
    const border=i<100,x=border?(i%2?1400:32)+seaNoise(i)*44-22:seaNoise(i)*1440;
    const y=200+seaNoise(i+471)*664;
    if(villageSites.some(s=>Math.abs(x-s.x)<(s.w||42)+40&&Math.abs(y-s.y)<(s.h||40)+42))continue;
    if(x<350&&y<330||Math.abs(x-720)<85&&y>774)continue;
    if(!border&&trailDistance(x,y)<48)continue;
    // Keep generator IDs stable for previously plowed trees.
    let position=x;
    if(border&&x<100)position+=VILLAGE.west;
    else if(x<170)position=-80-seaNoise(i+900)*1210;
    trees.push({id:i,x:position,y,size:.66+seaNoise(i+12)*.87});
  }
  // Append sparse western pines without renumbering any plowed trees.
  for(let id=410;id<villageTreeCount;id++){
    const x=VILLAGE.west+130+seaNoise(id+900)*1190;
    trees.push({id,x,y:235+seaNoise(id+471)*590,size:.66+seaNoise(id+12)*.87});
  }
  return trees;
}

function drawJumpPreview(){
  const action=shovelAction();
  if(!action?.building||action.blocked)return;
  const {x,y}=action.jump;
  ctx.save();ctx.translate(x,y);
  rect(-44,-36,88,72,'#52c8bd28');
  ctx.strokeStyle='#256c78';ctx.lineWidth=1.4;ctx.setLineDash([4,3]);
  ctx.strokeRect(-44,-36,88,72);
  characterLimb([[0,-35],[0,35]],'#256c78',1.2);
  for(const sign of [-1,1]){
    characterLimb([[sign*26,-6],[sign*18,0],[sign*26,6]],'#268394',2.5);
  }
  ctx.restore();
}
function villageTerrain(atDepth){
  rect(camera.x-2,camera.y-2,snow.view.viewWidth+4,snow.view.viewHeight+4,'#deeffb');
  if(camera.x<180){
    for(let y=0;y<680;y+=Math.PI*48){
      const crest=[];
      for(let x=Math.floor(camera.x/8)*8;x<camera.x+snow.view.viewWidth+9;x+=8){
        crest.push([x,y+meadowCrest(x)]);
      }
      ctx.save();ctx.globalAlpha=.65;
      for(let k=0;k<8;k++){
        const edge=crest.map(([x,v])=>[x,v+(k-2)*6*seaClamp((180-x)/260,0,1)]);
        const next=crest.map(([x,v])=>[x,v+(k-1)*6*seaClamp((180-x)/260,0,1)]);
        polygon(edge.concat(next.reverse()),['#eaf7ff','#ffffff','#bad8f0','#c1ddf3','#c8e2f6','#cee6f8','#d3e9f9','#d9edfb'][k]);
      }
      ctx.restore();
    }
  }
  for(let i=0;i<1410;i++){
    const x=i<940?seaNoise(i)*1440*(i<470?1:-1):VILLAGE.west+seaNoise(i)*1440,y=200+seaNoise(i+800)*670;
    if(!snowVisible(x,y))continue;
    const size=4+seaNoise(i+10)*26;
    ellipse(x,y,size,size*.16,'#c9e3f67a');ellipse(x-3,y-2,size,size*.16,'#f0faffaa');
    rect(x+14,y-5,2,1,'#fff');rect(x-9,y+6,3,1,'#b6d5ea');
  }
  drawBuriedTracks(drawSnowTracks);
  drawSnowTracks(villageRoutes(),snow.trail);
  if(snow.shovel)drawJumpPreview();
  for(const mark of snow.imprints)if(snowVisible(mark.x,mark.y,30))drawWipeoutPrint(mark);
  for(const jump of snow.jumps){
    if(jump.right+90<camera.x||jump.left-90>camera.x+snow.view.viewWidth||
      jump.y+60<camera.y||jump.y-120>camera.y+snow.view.viewHeight)continue;
    // The far lip hides anyone below it. A skier on the ramp sorts in front.
    atDepth(jump.y-36,()=>drawMeadowJump(jump));
  }
  for(const jump of snow.jumps.length?snow.jumps:[spareShovel]){
    if(jump===snow.shovel)continue;
    const {x,y}=shovelSpot(jump),fall=snow.fallenShovels.get(jump);
    if(!snowVisible(x,y,32))continue;
    if(fall?.age===shovelFallTime)drawPlantedShovel(x,y,fall);
    else atDepth(y,()=>drawPlantedShovel(x,y,fall));
  }
  if(camera.y<350)villagePeaks(atDepth);
  if(camera.y+snow.view.viewHeight>847)villageHarbour();
  for(const tree of villageTrees){
    const {x,y,size}=tree;
    if(!snowVisible(x,y))continue;
    atDepth(y,()=>snowPine(x,y,size,snow.brushes.get(tree)));
  }
  for(const lamp of villageLamps){
    const [x,y]=lamp;
    if(!snowVisible(x,y))continue;
    const hit=snow.fallenLamps.get(lamp);
    if(hit)drawFallenLamp(x,y,hit);
    else atDepth(y,()=>snowLamp(x,y));
  }
}
function villageMap(){
  const p=state.village,scale=Math.min(.05,160/VILLAGE.width),w=VILLAGE.width*scale,h=VILLAGE.height*scale;
  ctx.save();ctx.translate(WORLD.viewWidth-w-9,WORLD.viewHeight-h-miniMapBottom);
  rect(-2,-2,w+4,h+4,'#214460');rect(0,0,w,h,'#bad8eb');rect(0,h-9,w,9,'#3986ad');
  ctx.translate(-VILLAGE.west*scale,0);
  const drawRoutes=routes=>{
    for(const route of routes)characterLimb(route.map(([x,y])=>[x*scale,y*scale]),'white',2);
  };
  drawBuriedTracks(drawRoutes);
  drawRoutes(villageRoutes());
  for(const {x,y} of snow.jumps){
    const a=x*scale,b=y*scale;
    polygon([[a-3,b+2],[a,b-3],[a+3,b+2]],'#de5125');
  }
  for(const s of villageSites){
    const x=s.x*scale,y=s.y*scale;
    if(s===snow.target)ellipse(x,y,5,5,'#ffb32d');
    rect(x-2,y-2,5,4,s.color);
  }
  ctx.save();ctx.beginPath();ctx.rect(VILLAGE.west*scale,0,w,h);ctx.clip();
  ctx.strokeStyle='#3a6793';ctx.lineWidth=.6;
  ctx.strokeRect(camera.x*scale,camera.y*scale,snow.view.viewWidth*scale,snow.view.viewHeight*scale);
  ctx.restore();
  for(const plow of snow.plows??[])if(plow.next<plow.path.length){
    ellipse(plow.x*scale,plow.y*scale,3,3,'#75371d');
    ellipse(plow.x*scale,plow.y*scale,2,2,'#ff991b');
  }
  ellipse(p.x*scale,p.y*scale,3,3,'#20344c');ellipse(p.x*scale,p.y*scale,2,2,'#ffdb42');
  ctx.restore();
}
function drawVillageExplorer(p){
  if(snow.sled||snow.ride==='snowcat')return snowMachine(p.x,p.y,snow.ride,true);
  const y=p.y-(meadowSurface(p.x,p.y)?.lift??0);
  if(!snow.shovel)return drawVillageSkier(p.x,y);
  if(snow.toss)return drawShovelStroke(p,y,snow.toss);
  const {pose,hx,hy,blade}=shovelWalkPose(p,y);
  drawWalkerShadow(p.x,y,pose,hx,blade);
  if(snow.dy>0)drawDraggingShovel(hx,hy,blade);
  character(p.x,y,false,0,false,pose);
  if(snow.dy<=0)drawDraggingShovel(hx,hy,blade);
}
const walkPhaseRate=1.8;
function shovelWalkPose(p,y){
  const facing=Math.abs(snow.dx)>.4?(snow.dx<0?'left':'right'):snow.dy<0?'up':'down';
  const pose=walkingPose(facing,snow.moving?snow.stride*walkPhaseRate:null);
  pose.headwear=winterHat;
  // Leave the other arm free to swing. drawFigure mirrors left-facing poses.
  const arm=pose.arms[1];
  arm.elbow=[pose.side?-3:5.5,-6.8];
  arm.hand=[pose.side?-4:6,-4.2];
  const hx=p.x+arm.hand[0]*(facing==='left'?-1:1),hy=y+arm.hand[1]-pose.bob;
  const blade=trailingBlade(p,hx,hy,pose.side);
  return {pose,hx,hy,blade};
}
function drawWalkerShadow(x,y,pose,hx,blade){
  const mirror=pose.facing==='left'?-1:1;
  const shaft=[[hx+1,y+2],[blade.x,blade.y]];
  characterLimb(shaft,'#45688625',2.4);
  characterLimb(shaft,'#45688645',1);
  const cast=[[x,y+1],[x+3,y+3.5],[x+5+pose.sway*.45,y+5+pose.bob*.3]];
  for(const width of [10,8,6])characterLimb(cast,'#34598118',width);
  for(const {foot,tilt} of pose.legs){
    const lift=pose.side?tilt/.32:Math.max(0,(1-foot[1])/3);
    const fx=x+mirror*foot[0],fy=y+(pose.side?2:foot[1]+1.5);
    characterLimb([[x+2,y+3],[fx,fy]],'#34598130',2.7);
    ellipse(fx+lift,fy,2.4+lift,1.1+lift*.45,lift>.2?'#34598125':'#294c6e66');
  }
}
function recordBladeTrack(p){
  const {blade}=shovelWalkPose(p,p.y-(meadowSurface(p.x,p.y)?.lift??0));
  if(!blade.touching){snow.drag=null;return;}
  const point={x:blade.x,y:blade.groundY},from=snow.drag;
  if(from){
    const distance=Math.hypot(point.x-from.x,point.y-from.y);
    if(distance<3)return;
    if(distance<10)snow.trail.push({...point,from,riderY:p.y,ride:'walking'});
  }
  snow.drag=point;
}
function drawHeldShovel(hx,hy,angle){
  ctx.save();ctx.translate(hx,hy);ctx.rotate(angle);
  ctx.scale(shovelScale,shovelScale);
  drawShovel(0,35,0);
  ctx.restore();
}
function trailingBlade(p,hx,hy,side){
  // Find the point along the snow within reach of the grip. The blade
  // travels less far horizontally on steep ramps. Never scale the shaft.
  const tx=-16*snow.dx+(side?0:9*Math.abs(snow.dy)),ty=-10*snow.dy+(side?5.5*Math.abs(snow.dx):0);
  let lo=0,hi=4;
  for(let i=0;i<13;i++){
    const t=(lo+hi)/2,x=hx+tx*t,y=p.y+ty*t;
    const dx=x-hx,dy=y-(meadowSurface(x,y)?.lift??0)-hy;
    const distance=Math.hypot(dx,dy);
    if(Math.abs(distance-shovelLength)<.03){
      return shovelBlade(hx,hy,Math.atan2(-dx,dy),y);
    }
    if(distance<shovelLength)lo=t;else hi=t;
  }
  return shovelBlade(hx,hy,Math.atan2(-tx,p.y-hy+ty));
}
function shovelBlade(hx,hy,angle,groundY){
  return {x:hx-shovelLength*Math.sin(angle),y:hy+shovelLength*Math.cos(angle),
    angle,groundY,touching:groundY!==undefined};
}
function drawDraggingShovel(hx,hy,{x:bx,y:by,angle,touching}){
  if(touching)ellipse(bx,by+1,5,1.6,'#45688655');
  drawHeldShovel(hx,hy,angle);
  if(touching&&snow.moving){
    const skid=Math.sin(snow.stride*5);
    ellipse(bx-2*snow.dx,by+1,2.6,1,'#fff');
    ellipse(bx-4*snow.dx,by-1+skid,.8,.7,'#fff');
  }
}
// Times, upper grip, shaft angle from vertical, torso lean and knee compression.
// Both hands follow the same rigid shaft from the scoop through the release.
const shovelFrames=[
  [0,5,-13,-.22,.1,0],
  [190,1,-10,-.78,.42,1.6],
  [335,4,-8,-1.03,.62,2.2],
  [480,1,-11,-1.28,.32,1],
  [605,2,-10,-1.94,-.10,0],
  [690,3,-11,-2.12,-.17,0],
  [shovelDuration,5,-13,-.22,.1,0]
];
function drawShovelStroke(p,y,stroke){
  const {age,dir,startLift}=stroke;
  const i=shovelFrames.findIndex(row=>row[0]>age);
  const from=shovelFrames[i-1],to=shovelFrames[i];
  const t=(age-from[0])/(to[0]-from[0]),ease=t*t*(3-2*t);
  const [,gx,gy,angle,lean,bend]=from.map((v,k)=>v+(to[k]-v)*ease);
  const release=shovelFrames[4],flight=seaClamp((age-release[0])/275,0,1);
  const colors=characterColors(),hip=-5+bend;
  const grip=d=>[gx-d*Math.sin(angle),gy+d*Math.cos(angle)];
  const shoulder=[6*Math.sin(lean),hip-6*Math.cos(lean)];
  ctx.save();ctx.translate(p.x,y);ctx.scale(dir,1);
  ellipse(0,2,7,1.8,'#325c4144');
  for(const a of [-1,1]){
    const foot=3*a;
    characterLimb([[0,hip],[a+1+bend,-2],[foot,0]],a<0?'#354d52':'#49656a',3);
    characterShoe(foot,0,1);
  }
  characterArm(shoulder,[5+bend,hip-2],grip(8),colors,true);
  ctx.save();ctx.translate(0,hip);ctx.rotate(lean);ctx.translate(0,3);
  characterShirt(colors,true,false);ctx.restore();
  snowRiderHead(11*Math.sin(lean),hip-11*Math.cos(lean),'right');
  const blade=grip(15);
  drawHeldShovel(gx,gy,angle);
  characterArm([shoulder[0]-1,shoulder[1]],[gx-4,gy+4],grip(0),colors);
  if(age>=270&&age<release[0]){
    const load=Math.min(1,(age-270)/85);
    ellipse(blade[0],blade[1]-2,5*load,2.8*load,'#accde3');
    ellipse(blade[0],blade[1]-3,4.7*load,2.4*load,'white');
  }
  ctx.restore();
  if(flight>0&&flight<1){
    const x0=p.x+dir*(release[1]-15*Math.sin(release[3]));
    const y0=p.y-startLift+release[2]+15*Math.cos(release[3])-3;
    for(let n=-4;n<=4;n++){
      const arc=4*flight*(1-flight);
      ellipse(x0+(stroke.x-x0+n*1.6)*flight,y0+(stroke.y-y0)*flight-(14+n*n*.42)*arc,
        2.3,1.9,n%2?'white':'#acd8ed');
    }
  }
}
// Local coordinates face right, mirrored for the opposite edge. The collapsed
// pose and the depression share the same hip, palm and foot locations.
function fallenFoot(a){
  return {x:-8,y:3*a,angle:-.23*a};
}
function drawWipeoutPrint({x,y,side,walking,scale=1}){
  ctx.save();ctx.translate(x,y);ctx.scale(side,1);
  const press=(points,width)=>{
    for(const [offset,color,extra] of [[1,'#f7fcff',1],[-.6,'#90bad7',.6],[0,'#bad9ed',0]]){
      characterLimb(points.map(([u,v])=>[u,v+offset]),color,width+extra);
    }
  };
  for(const a of [-1,1]){
    const ski=fallenFoot(a);
    ctx.save();ctx.translate(ski.x,ski.y);ctx.rotate(ski.angle);
    if(walking)press([[-1,0],[1,0]],2.2);
    else press([[-13*scale,0],[11*scale,0],[14*scale,-1.5]],1.8);
    ctx.restore();
    press([[0,0],[-5,a*2],[ski.x,ski.y]],2.5);
    press([[5,0],[4,a*5],[8,a*6]],2.2);
  }
  press([[0,0],[6,0]],6);
  press([[11,0],[13,0]],7);
  ellipse(12,-.5,3.6,2.4,'#94beda');
  for(let i=0;i<19;i++){
    const u=seaNoise(i+33)*30-13,v=(i%2?1:-1)*(4+seaNoise(i+72)*4);
    const r=.45+seaNoise(i+80)*.9;
    ellipse(u,v+.5,r,r*.65,'#a0c5de');ellipse(u,v,r,r*.65,'#f9fdff');
  }
  ctx.restore();
}
function drawExplorerFall(p,{age,fall,height,side,walking,rollover}){
  const time=age-fall,t=Math.min(1,age/fall);
  const ease=(start,end)=>{
    const u=seaClamp((time-start)/(end-start),0,1);
    return u*u*(3-2*u);
  };
  const head=ease(260,550),push=ease(550,960),stand=ease(1630,faceplantRecovery);
  const flail=Math.sin(Math.PI*t),kick=Math.sin(3*Math.PI*t);
  const pitch=1.52*t-.78*push-.74*stand;
  const hipY=-7*(1-t)-2.6*t-1.5*push-2.9*stand;
  const colors=characterColors(),lift=height*(1-t*t);
  const joint=d=>[Math.sin(pitch)*d,hipY-Math.cos(pitch)*d];
  const facing=side>0?'down':'up';
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(side,1);
  ellipse(0,1,10,2.8,'#34598129');
  ctx.translate(0,-lift);
  for(const a of [-1,1]){
    const start=a<0?960:1290,plant=ease(start,start+330);
    const sweep=Math.sin(plant*Math.PI),reach=t-plant;
    const ski=fallenFoot(a);
    const x=ski.x*reach+3.6*a*(1-reach)+a*5*flail;
    const y=ski.y*reach-5*sweep-flail*(4+4*a*kick);
    const angle=side*Math.PI/2*(1-reach)+ski.angle*reach+a*flail*(.6+.7*kick);
    if(!walking){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      drawPaintedSki(a,(u,h)=>[u,-h]);
      ctx.restore();
    }
    const knee=[x*.5+a*2+3*sweep,(hipY+y)*.5+2*reach-3*flail];
    characterLimb([[a*1.5,hipY],knee,[x,y-1.5]],a<0?'#354d52':'#49656a',3);
    if(walking)characterShoe(x,y-1,-1,flail*a*.9+reach*.35);
    else characterLimb([[x-Math.cos(angle),y-1-Math.sin(angle)],[x+2*Math.cos(angle),y-1+2*Math.sin(angle)]],'#162444',2.8);
  }
  function arm(a){
    const [sx,sy]=joint(6),open=t-stand;
    const shoulder=[sx+a*4*(1-open),sy+a*2*open];
    // Sweep the arms around the shoulders in flight, then brace both palms
    // at their print positions until both feet are underneath the hips.
    const wave=flail*(.65+a*1.25*kick);
    const hand=[8*open+a*(walking?6:9)*(1-open),6*a*open-(walking?4.2:10)*(1-open)];
    if(time<0){
      hand[0]+=(sx+a*9*Math.cos(wave)-hand[0])*flail;
      hand[1]+=(sy-9*Math.sin(wave)-hand[1])*flail;
    }
    const elbow=[(shoulder[0]+hand[0])/2-3*open*(1-push)+a*2*(1-open),
      (shoulder[1]+hand[1])/2+2*(1-push)+a*flail*3];
    if(walking){
      if(a===1&&!rollover){
        const angle=-1.4-.74*(1-open)+flail*.9*kick;
        drawDraggingShovel(...hand,shovelBlade(...hand,angle));
      }
    }else{
      const tip=[hand[0]-13*open+a*(4*(1-open)+flail*8),hand[1]+11*(1-open)+a*flail*10];
      characterLimb([hand,tip],'#2e5873',1.1);ellipse(...tip,1.6,1,'#30455a');
    }
    characterArm(shoulder,elbow,hand,colors,a<0);
  }
  arm(-1);
  ctx.save();ctx.translate(0,hipY);ctx.rotate(pitch);ctx.translate(0,3.5);
  characterShirt(colors,t-stand>.3,facing==='up'&&t-stand<=.3);ctx.restore();
  const [hx,hy]=joint(11);
  ctx.save();ctx.translate(hx,hy+2*t-5*head+3*stand);
  ctx.rotate(pitch-.9*head*(1-stand));
  snowRiderHead(0,0,t-stand>.28?'right':facing);
  if(head>0&&push<1){
    for(let i=0;i<5;i++)ellipse(2+i*.6,2+push*(4+i*2),.8,.7,'white');
  }
  ctx.restore();
  arm(1);
  if(time>=0&&head<1){
    for(let i=0;i<9;i++)ellipse(6+i*1.4,2+head*2,2,1.5+seaNoise(i)*1.6,'#f7fdff');
  }
  ctx.restore();
}
function sledRoll(w){
  const impact=w.age-w.fall;
  if(impact<0)return Math.sin(w.age/w.fall*Math.PI/2);
  if(impact<260)return 1+.12*Math.sin(impact/260*Math.PI);
  return 1-seaClamp((impact-wipeoutRest)/wipeoutRise,0,1);
}
function drawVillageWipeout(p,w){
  const {age,height,fall,side}=w;
  const t=Math.min(1,age/fall),impact=age-fall;
  const rise=seaClamp((impact-wipeoutRest)/wipeoutRise,0,1);
  const down=t*(1-rise*rise*(3-2*rise));
  const machine=snow.sled||snow.ride==='snowcat';
  const lift=height*(1-t*t);
  if(w.rollover){
    const roll=sledRoll(w);
    ellipse(p.x,p.y,15,7,'#34598145');
    snowMachine(p.x,p.y,'snowmobile',true);
    // Separate the rider from the rotating chassis, then return to the seat.
    const rider={x:p.x+side*24*roll,y:p.y+6*roll-9*(1-roll)};
    drawExplorerFall(rider,{...w,age:age<fall?age:fall+impact*faceplantRecovery/(wipeoutRest+wipeoutRise)});
  }else if(w.faceplant)drawExplorerFall(p,w);
  else{
    ellipse(p.x,p.y+1,machine?21:11,3,'#34598145');
    ctx.save();
    ctx.translate(p.x,p.y-lift);
    ctx.rotate(side*down*(machine ? .62 : 1.49));
    ctx.translate(-p.x,-p.y);
    drawVillageExplorer(p);
    ctx.restore();
  }
  if(impact>=0&&impact<420){
    const burst=impact/420;
    for(let i=0;i<18;i++){
      const dx=(seaNoise(i+41)-.5)*(machine?65:42);
      const arc=4*burst*(1-burst)*(5+seaNoise(i+93)*13);
      const r=(1-burst)*(2+seaNoise(i+25)*4);
      ellipse(p.x+dx*burst,p.y-arc,r,r*.8,i%3?'#fff':'#c6e4f7');
    }
  }
}
function drawVillage(){
  if(snow.ski&&snow.ski.phase!=='lift')return drawSlope(snow.ski);
  if(snow.sled)updateSpeedGauge(snow.sled.speed,snowmobileTopSpeed);
  frame++;
  const p=state.village,air=snow.sled?.air;
  // Ease into the zoom over 24 units, reserving space for the standing rider and tricks.
  const lift=air?sledAirLift(air):0;
  const excess=air?Math.max(0,lift+64-WORLD.viewHeight/2):0;
  const extra=excess<24?excess*excess/48:excess-12;
  const rideZoom=snow.ski?1+.58*skiEase(snow.ski.lift*5):1;
  const h=(WORLD.viewHeight+1.5*extra)/rideZoom,scale=WORLD.viewHeight/h,w=WORLD.viewWidth/scale;
  snow.view={viewWidth:w,viewHeight:h};
  camera.x=Math.max(VILLAGE.west,Math.min(VILLAGE.west+VILLAGE.width-w,p.x-w/2));

  const lookNorth=seaClamp((395-p.y)/180,0,1)*h*.25;
  camera.y=Math.max(0,Math.min(VILLAGE.height-h,p.y-h/2-lookNorth));
  if(snow.ski){
    const [x,y]=liftPoint(snow.ski.lift);
    const follow=skiEase(snow.ski.lift*8);
    camera.x+=(x-w/2-camera.x)*follow;
    camera.y+=(y+16-h*.54-camera.y)*follow;
  }
  // Northern ramps can carry the rider above the map boundary.
  if(air)camera.y=Math.min(camera.y-extra*.5,p.y-lift-48-extra*.25);
  ctx.save();ctx.scale(scale,scale);ctx.translate(-camera.x,-camera.y);
  const {atDepth,paint}=groundLayer();
  villageTerrain(atDepth);
  for(const man of snowmen)atDepth(man[1],()=>villageSnowman(...man,snow.fallen.get(man)));
  for(const sections of fenceSections){
    for(const rail of sections){
      const hit=snow.brokenRails.get(rail);
      if(hit)drawFallenRails(rail,hit);
    }
    atDepth(sections[0].y,()=>villageFence(sections));
  }
  for(const s of villageSites){
    if(!snowVisible(s.x,s.y,150))continue;
    if(friendship(s))atDepth(s.y+7,()=>drawFriendFlag(s));
    if(s.w)drawVillageIce(s,atDepth);
    else{
      atDepth(s.y,()=>snowChalet(s));
      if(['snowcat','snowmobile'].includes(s.kind)&&s.kind!==snow.ride)
        atDepth(s.y+19,()=>snowMachine(s.x+37,s.y+19,s.kind,false));
    }
  }
  for(const sign of villageSigns){
    if(snowVisible(sign.x,sign.y))atDepth(sign.y,()=>drawVillageSign(sign));
  }
  for(const plow of snow.plows??[]){
    if(plow.next<plow.path.length&&snowVisible(plow.x,plow.y))
      atDepth(plow.y,()=>drawRoadPlow(plow));
  }
  if(snow.sled)for(const flake of snow.sled.spray){
    const {x,y,age,life,vx,vy,height,radius}=flake;
    const t=age/life,r=radius*(1-t*t);
    const ground=y+vy*age;
    atDepth(ground,()=>{
      const top=ground-(meadowSurface(x+vx*age,ground)?.lift??0)-height*4*t*(1-t);
      ellipse(x+vx*age,top+1,r*1.25,r,'#a6cfea80');
      ellipse(x+vx*age,top,r*1.25,r,'#ffffffed');
    });
  }
  const farFall=snow.wipeout?.side===-1&&!snow.wipeout.rollover;
  const headY=p.y-(air?lift:meadowSurface(p.x,p.y)?.lift??0)-(snow.sled?25:snow.ride==='snowcat'?22:16);
  if(!snow.ski&&!farFall)atDepth(p.y,()=>{
    if(snow.wipeout)return drawVillageWipeout(p,snow.wipeout);
    drawVillageExplorer(p);
  },snow.wipeout?null:{x:p.x,y:headY});
  paint();
  if(farFall)drawExplorerPointer(p.x,headY);
  if(!snow.ski&&snow.target){
    ctx.save();ctx.translate(p.x,p.y-12);ctx.rotate(Math.atan2(snow.target.y-p.y+12,snow.target.x-p.x));
    polygon([[48,0],[33,-9],[36,0],[33,9]],'#704c24');
    polygon([[45,0],[35,-6],[38,0],[35,6]],'#ffce41');ctx.restore();
  }
  ctx.restore();
  // Keep flakes over the same ground as the camera follows the rider.
  // Wrap both axes, including negative coordinates west of the village.
  const wrap=(v,size)=>v-Math.floor(v/size)*size;
  const extraFlakes=snow.snowfall?520:0;
  for(let i=0;i<85+extraFlakes;i++){
    const elapsed=i<85?0:snowfallDuration-snow.snowfall;
    const drift=elapsed*.024+Math.sin(elapsed*.002+i)*Math.min(9,elapsed*.02);
    const x=wrap(seaNoise(i)*WORLD.viewWidth+drift-camera.x*scale,WORLD.viewWidth);
    const y=wrap(seaNoise(i+1)*WORLD.viewHeight+frame*(.16+seaNoise(i)*.28)+elapsed*(.045+seaNoise(i+4)*.07)-camera.y*scale,WORLD.viewHeight);
    const r=i<85?1:1.2+seaNoise(i+3);
    ellipse(x,y,r,r*.9,'#ffffffbd');
  }
  if(!snow.ski)villageMap();
}
function villageSnowman(x,y,hit){
  ctx.save();ctx.translate(x,y);ellipse(5,0,15,4,'#6899c34f');
  const t=hit?hit.age/800:0,dx=hit?.dx??0,dy=hit?.dy??0;
  // Separate the pieces along and across the impact, with independent landing times.
  function piece(height,forward,side,arc,spin,rate){
    const u=Math.min(1,t*rate),travel=u*(2-u);
    ctx.save();
    ctx.translate((dx*forward-dy*side)*travel,
      (dy*forward+dx*side)*travel*.65-height*(1-u*u)-4*arc*u*(1-u));
    ctx.rotate(spin*travel);
  }
  for(const side of [-1,1]){
    piece(11,8,side*17,6,side*1.2,1.6);
    characterLimb([[0,0],[side*16,-10]],'#794637',1.8);
    characterLimb([[side*12,-7],[side*12,-12]],'#794637',1.3);
    ctx.restore();
  }
  piece(7,6,-6,2,.4,2);
  ctx.scale(1+t*.32,1-t*.55);
  ellipse(0,0,10,10,'#a7c9e4');ellipse(-1,-1,9,9,'#fff');
  for(const a of [-3,1,5])ellipse(-1,a,1,1,'#20374a');
  ctx.restore();
  piece(14,-6,10,4,-.7,1.5);
  rect(-7,-2,14,3,'#b6302a');rect(3,-2,4,10,'#de4536');
  ctx.restore();
  piece(21,25,9,7,dx<0?-2:2,1.25);
  ellipse(0,0,8,8,'#a7c9e4');ellipse(-1,-1,7,7,'#fff');
  for(const a of [-4,2])ellipse(a,-2,1,1,'#20374a');
  polygon([[-1,-1],[-11,2],[0,2]],'#f28524');
  ctx.restore();
  piece(28,33,-19,14,-4.8,1);
  rect(-6,-9,12,9,'#263957');rect(-6,-4,12,3,'#389981');rect(-10,-1,20,2,'#1b3249');
  ctx.restore();
  if(t>0&&t<1)for(let i=0;i<16;i++){
    const r=(1-t)*(2+i%3),a=i*2.4;
    ellipse(t*(dx*16+Math.cos(a)*38),t*Math.sin(a)*17-(1-t)*(9+t*(40+i%5*12)),r,r,'#fff');
  }
  ctx.restore();
}
function drawFallenRails({x,y},{age,dir}){
  for(const upper of [false,true]){
    const t=Math.min(1,age/(upper?360:250)),arc=4*t*(1-t);
    const start=upper?-9:-3,end=dir*(upper?8:1);
    const cy=y+start+(end-start)*t-(upper?9:5)*arc;
    const tilt=dir*(upper?1:-1)*(t+arc*5);
    const a=[x,cy-tilt],b=[x+23,cy+tilt];
    characterLimb([[x,y+end+2],[x+23,y+end+2]],'#39577555',5);
    characterLimb([a,b],'#603b2c',4);
    characterLimb([a,b],upper?'#ac7042':'#cd925a',2.5);
    ellipse(...b,1.3,1.7,'#f3c180');
  }
  const t=age/500;
  for(let i=0;i<10&&t<1;i++){
    const r=2*(1-t);
    ellipse(x+11+(i-4.5)*(2+3*t),y+dir*10*t-(6+i%4*3)*4*t*(1-t),r,r,'white');
  }
}
function villageFence(sections){
  const {x,y}=sections[0];
  const standing=rail=>rail&&!snow.brokenRails.has(rail);
  for(const rail of sections)if(standing(rail)){
    rect(rail.x,y-10,23,4,'#945e43');rect(rail.x,y-12,23,2,'white');rect(rail.x,y-4,23,3,'#b97d54');
  }
  for(let i=0;i<4;i++){
    if(!standing(sections[i-1])&&!standing(sections[i]))continue;
    const a=x+i*23;
    rect(a-2,y-14,5,16,'#6f4438');ellipse(a,y-14,4,2,'#fff');ellipse(a,y+1,7,2,'#f6fcff');
  }
}
