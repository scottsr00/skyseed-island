// Redline Ridge's coast and activity share the world and profile state in app.js.
const redlineLand={id:'redline-ridge',name:'Redline Ridge',x:4590,y:92,color:'#cb9363'};
const redlineCoast=[[4450,0],[4728,0],[4728,196],[4680,183],[4638,197],[4592,167],[4548,154],[4531,117],[4484,81],[4474,36]];
const redlineShop={x:4666,y:104,title:'BIKE SHOP',prompt:113};
const redlineSchool={
  x:4568,y:78,title:'LEARNING CENTER',name:'Redline Learning Center',prompt:114,
  get ids(){return questions.map((_,index)=>index);}
};
const redlineSites=[redlineShop,redlineSchool];
function nearRedlineSite(){
  if(redlineRace||boating||swimming||shoreClimb||shoreRecovery||diveAnimation||dragonFlight||
     windsurfSession||surfSession||rocketSession||yachtSession||!inside(player.x,player.y,redlineCoast))return null;
  return redlineSites.find(site=>Math.abs(player.x-site.x)<29&&Math.abs(player.y-site.y-12)<22);
}
function redlineBuildingBlocks(x,y){
  return redlineSites.some(site=>Math.abs(x-site.x)<25&&y>site.y-24&&y<site.y+1);
}
function visitRedlineSite(prompt){
  const site=nearRedlineSite();
  if(site?.prompt!==prompt||document.querySelector('dialog[open]'))return;
  if(site===redlineSchool)openDiscoverySite(site);
  else startRedlineRace();
}
function drawRedlineCoast(){
  if(!islandInView(redlineLand))return;
  for(const [x,y,r] of [[4498,44,13],[4531,70,11],[4618,35,20],[4701,74,15],[4692,151,14],[4608,123,10]]){
    ctx.save();ctx.translate(x,y);ctx.scale(r/15,r/15);
    ellipse(1,1,16,4,'#84483166');
    // Sandstone ledges step back toward a sunlit mesa cap.
    for(let i=0;i<3;i++){
      const w=14-i*3,v=-i*5;
      polygon([[-w,v],[-w+3,v-6],[w-3,v-7],[w,v],[2,v+2]],'#873f31');
      polygon([[-w,v],[-w+3,v-6],[0,v-5],[2,v+1]],'#cc6a3c');
      polygon([[-w+1,v-2],[-w+3,v-6],[w-3,v-7],[w-1,v-4],[1,v-2]],'#efab61');
      rect(2-w,v-5,w-2,1,'#ffd690');
    }
    drawOutcrop(-10,1,.85,true);drawOutcrop(8,2,.58,true);
    ctx.restore();
  }
  for(const site of redlineSites){
    const {x,y}=site,school=site===redlineSchool;
    drawIslandTrail(x,y,25,17);ellipse(x+2,y+2,29,6,'#ad7954');
    drawRoadsideBuilding(x,y,24,school);
    drawSiteSign({x,y:y-13},site.title);
  }
  drawSiteSign({x:4622,y:151},'REDLINE RIDGE');
}

// Track features are laid out in course order. Width and crest height vary by obstacle.
const redlineFeatures={
  kicker:[[0,0],[35,17],[65,0]],
  tabletop:[[0,0],[47,26],[90,26],[125,0]],
  roller:[[0,0],[26,9],[52,0]],
  step:[[0,0],[40,12],[67,12],[106,29],[142,0]]
};
const REDLINE_START_X=56,REDLINE_TOP_SPEED=202,REDLINE_BOOST_SPEED=265;
function makeRedlineTrack(name,features,rough,color){
  const ground=[[0,0]],gravel=[];
  const split=Math.ceil(features.length/2);
  const sections=[features,[...features].reverse(),features.slice(split).concat(features.slice(0,split))];
  let finish=REDLINE_START_X;
  for(const [section,sequence] of sections.entries()){
    const offset=finish-REDLINE_START_X;
    let cursor=finish+59;
    for(const [gap,type] of sequence){
      cursor+=gap;
      const profile=redlineFeatures[type];
      for(const [x,y] of profile)ground.push([cursor+x,y]);
      cursor+=profile.at(-1)[0];
    }
    for(const [lane,x] of rough)gravel.push([(lane+section)%4,x+offset]);
    finish=cursor+155;
  }
  ground.push([finish+650,0]);
  return {name,ground,finish,rough:gravel,color};
}
const redlineTracks=[
  makeRedlineTrack('Juniper Run',[[75,'roller'],[120,'kicker'],[160,'tabletop'],[145,'roller'],[55,'roller'],[170,'step'],[120,'roller'],[105,'kicker'],[145,'tabletop'],[70,'roller']],[[1,540],[3,1020],[0,1320],[2,1740],[1,2030]],'#bb7954'),
  makeRedlineTrack('Ember Gulch',[[105,'kicker'],[120,'kicker'],[160,'step'],[142,'tabletop'],[100,'kicker'],[140,'roller'],[130,'step'],[120,'kicker'],[115,'tabletop']],[[0,380],[2,740],[3,1170],[1,1730],[0,2050]],'#be734f'),
  makeRedlineTrack('Sagebrush Sprint',[[65,'roller'],[32,'roller'],[32,'roller'],[145,'tabletop'],[140,'tabletop'],[90,'kicker'],[100,'roller'],[40,'roller'],[150,'kicker'],[140,'step'],[105,'roller']],[[2,410],[0,880],[1,1210],[3,1690],[0,1990]],'#b98460'),
  makeRedlineTrack('Ironwood Climb',[[120,'step'],[140,'roller'],[55,'kicker'],[162,'step'],[115,'tabletop'],[105,'roller'],[92,'step'],[85,'roller'],[118,'step'],[90,'kicker']],[[3,490],[1,800],[2,1360],[0,1720],[3,2070]],'#a86c55'),
  makeRedlineTrack('Sunset Scramble',[[140,'tabletop'],[90,'kicker'],[105,'roller'],[43,'roller'],[112,'kicker'],[130,'step'],[140,'tabletop'],[105,'kicker'],[90,'roller'],[124,'step']],[[0,415],[2,850],[3,1250],[1,1550],[0,1800],[2,2140]],'#c17e59')
];
let redlineRace=null;
function redlineGround(track,x){
  for(let i=1;i<track.ground.length;i++){
    const [end,height]=track.ground[i];
    if(x>end)continue;
    const [start,base]=track.ground[i-1],slope=(height-base)/(end-start);
    return {height:base+slope*(x-start),slope};
  }
  return {height:0,slope:0};
}
function startRedlineRace(){
  if(nearRedlineSite()!==redlineShop||!requireActivityPower())return;
  if(!currentProfile().dirtBike){
    if(state.crystals<50){toast('A permanent dirt bike costs 50 crystals.');return;}
    state.crystals-=50;
    currentProfile().dirtBike=true;
  }
  const track=redlineTracks[Math.floor(Math.random()*redlineTracks.length)];
  const riders=[paintUnlocked()?'#0dd9bc':'#ef662f','#31a9ae','#e2b847','#ad87e3'].map((color,index)=>({
    skids:[],trail:[],trailBreak:true,color,x:REDLINE_START_X-index%2*13,lane:index,targetLane:index,speed:0,z:0,vy:0,pitch:0,
    boosting:false,throttleOpen:false,bog:0,exhaust:null,airborne:false,wiped:false,pitchRate:0,frontShock:{travel:0,rate:0},rearShock:{travel:0,rate:0},pumpTime:0,heat:0,overheated:false,finish:0
  }));
  redlineRace={track,riders,lap:1,overheats:0,blastAge:null,heatSmoke:[],countdown:3,time:0,result:''};
  $('#redlineTitle').textContent=track.name;
  $('#redlineRemount').hidden=true;keys.clear();closeMapPanel();$('.map-stage').inert=true;$('#redlineScreen').hidden=false;
  $('#redlineLeave').focus();update();
}
function leaveRedlineRace(){
  if(!redlineRace)return;
  redlineRace=null;keys.clear();$('#redlineScreen').hidden=true;$('.map-stage').inert=false;
}
function redlineKey(e){
  if(!redlineRace||document.querySelector('dialog[open]'))return false;
  const key=e.key.toLowerCase();
  if(key==='escape'){e.preventDefault();leaveRedlineRace();canvas.focus();return true;}
  if(key==='e'){e.preventDefault();if(!e.repeat)remountRedline();return true;}
  if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))return false;
  e.preventDefault();keys.add(key);return true;
}
const redlineHeld=(...names)=>names.some(name=>keys.has(name));
const redlineLimit=(value,min,max)=>Math.max(min,Math.min(max,value));
function remountRedline(){
  const rider=redlineRace?.riders[0];
  if(!rider?.wiped)return;
  rider.crash.remount=true;
  keys.clear();$('#redlineRemount').hidden=true;
}
const REDLINE_FALL_END=1.05,REDLINE_WALK_START=1.65,REDLINE_MOUNT_END=2.95;
function redlineRecoveryPoseTime(crash){
  return crash.time-redlineLimit(crash.time-REDLINE_WALK_START,0,crash.walkDuration);
}
function advanceRedlineCrash(rider,dt,track){
  const crash=rider.crash;
  crash.time=Math.min(crash.remount?REDLINE_MOUNT_END+crash.walkDuration:REDLINE_FALL_END,crash.time+dt);
  const coast=Math.min(1,crash.time/.72);
  const slide=1-(1-coast)**2;
  rider.x=Math.min(track.finish-.01,crash.startX+crash.slide*slide);
  rider.lane=crash.startLane+crash.sideways*slide*slide;
  rider.targetLane=Math.round(rider.lane);
  const slope=redlineGround(track,rider.x);
  const fall=Math.min(1,crash.time/.65);
  rider.pitch=crash.impactPitch+(Math.atan(slope.slope)-crash.impactPitch)*fall;
  rider.z=slope.height+Math.abs(Math.sin(rider.pitch-Math.atan(slope.slope)))*12.87;
  const mark=rider.skids.at(-1),y=redlineLaneY(rider.lane)-slope.height;
  const last=mark.at(-1);
  if(!last||Math.hypot(rider.x-last[0],y-last[1])>=1)mark.push([rider.x,y]);
  if(crash.time>=REDLINE_MOUNT_END+crash.walkDuration){
    rider.wiped=false;rider.crash=null;rider.pitchRate=0;rider.pumpTime=0;
  }
}
function advanceRedlineShock(shock,load,dt){
  // Damped springs compress under load and rebound when a wheel unloads.
  shock.rate+=((load-shock.travel)*165-shock.rate*13)*dt;
  shock.travel=redlineLimit(shock.travel+shock.rate*dt,-1.5,3.4);
}
function advanceRedlineRider(rider,index,dt,race){
  const track=race.track;
  if(rider.wiped){advanceRedlineCrash(rider,dt,track);return;}
  if(rider.finish){
    rider.heat=Math.max(0,rider.heat-.48*dt);
    if(rider.heat<=.33)rider.overheated=false;
    if(!rider.speed)return;
    const coastTime=Math.min(dt,rider.speed/150);
    rider.x+=(rider.speed-75*coastTime)*coastTime;
    rider.speed=Math.max(0,rider.speed-150*dt);
    recordRedlineTread(rider,track,rider.x,rider.lane,rider.pitch,race.time);
    return;
  }
  const playerBike=index===0;
  const gas=playerBike?redlineHeld('right','d','arrowright'):true;
  const boost=playerBike&&redlineHeld(' ','redlineBoost')&&!rider.overheated;
  rider.heat=redlineLimit(rider.heat+(boost?.55:-.48)*dt,0,1);
  if(rider.heat>=1&&!rider.overheated){
    rider.overheated=true;
    race.overheats++;
    if(race.overheats===3){
      rider.boosting=false;rider.speed=0;
      race.blastAge=0;
      race.result='Bike exploded · Race over';
      return;
    }
  }
  if(rider.heat<=.33)rider.overheated=false;
  rider.boosting=boost&&!rider.overheated;
  rider.pumpTime=Math.max(0,rider.pumpTime-dt);
  const slowed=track.rough.some(([lane,start])=>Math.abs(rider.lane-lane)<.45&&rider.x>=start&&rider.x<start+76);
  const top=slowed&&!rider.airborne?76:playerBike?(rider.overheated?72:boost?REDLINE_BOOST_SPEED:REDLINE_TOP_SPEED):176+index*10;
  const driving=gas||boost;
  if(driving&&!rider.throttleOpen&&!rider.airborne){
    rider.bog=.08+.17*Math.max(0,1-rider.speed/75);
    if(rider.speed<2)rider.exhaust={age:0,x:rider.x,lane:rider.lane};
  }
  rider.throttleOpen=driving;
  if(!driving)rider.bog=0;
  if(!rider.airborne){
    // The motor stumbles briefly at throttle pickup, then pulls hard through the range.
    const bogTime=Math.min(dt,rider.bog);
    rider.speed+=(Math.min(9,top)-rider.speed)*(1-Math.exp(-1.3*bogTime));
    const response=driving?3.1:2.6;
    rider.speed+=((driving?top:0)-rider.speed)*(1-Math.exp(-response*(dt-bogTime)));
  }
  rider.bog=Math.max(0,rider.bog-dt);
  if(rider.exhaust){
    rider.exhaust.age+=dt;
    if(rider.exhaust.age>=.65)rider.exhaust=null;
  }

  const previousLane=rider.lane,previousPitch=rider.pitch,wasAirborne=rider.airborne;
  if(playerBike){
    const direction=Number(redlineHeld('down','s','arrowdown'))-Number(redlineHeld('up','w','arrowup'));
    if(direction!==rider.lastDirection&&direction&&!rider.airborne)rider.targetLane=redlineLimit(rider.targetLane+direction,0,3);
    rider.lastDirection=direction;
  }else if(!rider.airborne){
    const patch=track.rough.find(([lane,start])=>lane===rider.targetLane&&rider.x>=start-70&&rider.x<start);
    if(patch)rider.targetLane+=rider.targetLane===3?-1:1;
  }
  if(!rider.airborne)rider.lane+=redlineLimit(rider.targetLane-rider.lane,-3.6*dt,3.6*dt);
  const start=rider.x,previous=redlineGround(track,start);
  rider.x+=rider.speed*dt;
  const ground=redlineGround(track,rider.x);
  if(!rider.airborne&&previous.slope>.17&&previous.slope-ground.slope>.16&&rider.speed>82){
    rider.airborne=true;
    rider.z=Math.max(previous.height,ground.height);
    rider.vy=rider.speed*previous.slope*.87;
  }
  const axle=12.87,span=axle*Math.cos(rider.pitch);
  const front=redlineGround(track,rider.x+span),rear=redlineGround(track,rider.x-span);
  const groundPitch=Math.atan2(front.height-rear.height,2*span);
  if(rider.airborne){
    const leanBack=playerBike&&redlineHeld('left','a','arrowleft');
    const lean=playerBike?Number(leanBack)-Number(gas):redlineLimit((groundPitch+.12-rider.pitch)*2,-1,1);
    rider.pitchRate+=(lean*8.5-rider.pitchRate*2.8)*dt;
    rider.pitch=redlineLimit(rider.pitch+rider.pitchRate*dt,-1.22,1.32);
    rider.z+=rider.vy*dt;rider.vy-=255*dt;
    const offset=axle*Math.sin(rider.pitch);
    const rearGap=rider.z-offset-rear.height,frontGap=rider.z+offset-front.height;
    if(rider.vy<0&&Math.min(frontGap,rearGap)<=0){
      const rearFirst=rearGap<frontGap,angle=rider.pitch-groundPitch;
      const impact=redlineLimit(Math.abs(rider.vy)*.58,9,72);
      (rearFirst?rider.rearShock:rider.frontShock).rate+=impact;
      rider.airborne=false;rider.vy=0;rider.pitchRate=0;
      const tailHeavy=rearFirst&&(rider.pitch>1.02||angle>1&&rider.pitch>.5);
      const noseHeavy=!rearFirst&&(rider.pitch< -1.02||angle< -1&&rider.pitch< -.5);
      if(playerBike&&(tailHeavy||noseHeavy)){
        rider.crash={time:0,remount:false,startX:rider.x,impactPitch:rider.pitch,
          forward:noseHeavy,startLane:rider.lane,slide:rider.speed*(noseHeavy?.21:.32),
          throwDistance:rider.speed*(noseHeavy?.53:.14),
          sideways:(rider.lane<1.5?1:-1)*Math.min(.8,rider.speed/265*.8)};
        const crash=rider.crash;
        const stoppedX=Math.min(track.finish-.01,crash.startX+crash.slide);
        const walkX=stoppedX-12-(crash.startX+crash.throwDistance);
        const distance=Math.hypot(walkX,crash.sideways*31);
        crash.steps=Math.max(2,Math.ceil(distance/7));
        crash.walkDuration=crash.steps*.16;
        rider.skids.push([]);rider.boosting=false;
        rider.wiped=true;rider.speed=0;rider.throttleOpen=false;rider.bog=0;rider.exhaust=null;advanceRedlineCrash(rider,0,track);
        $('#redlineRemount').hidden=false;
      }else if(rearFirst&&rear.slope<-.14&&angle>.07&&angle<.9){
        rider.speed=Math.min(REDLINE_BOOST_SPEED+28,rider.speed+14+impact*.22);rider.pumpTime=.8;
      }else if(Math.abs(angle)>.67)rider.speed*=.68;
    }
  }
  if(!rider.airborne&&!rider.wiped){
    rider.pitch+=(groundPitch-rider.pitch)*Math.min(1,dt*13);
    const offset=axle*Math.sin(rider.pitch);
    rider.z=Math.max(front.height-offset,rear.height+offset);
  }
  if(rider.airborne||rider.wiped)rider.trailBreak=true;
  else{
    if(rider.trailBreak&&!wasAirborne){
      recordRedlineTread(rider,track,start,previousLane,previousPitch,race.time-dt);
    }
    recordRedlineTread(rider,track,rider.x,rider.lane,rider.pitch,race.time);
  }
  const bumps=slowed?Math.sin(rider.x*.38)*.8:0;
  advanceRedlineShock(rider.frontShock,rider.airborne?-1:1+bumps,dt);
  advanceRedlineShock(rider.rearShock,rider.airborne?-1:1-bumps+(gas?.45:0),dt);
  if(rider.x>=track.finish){
    rider.finish=race.time-dt*(rider.x-track.finish)/(rider.x-start);
    rider.boosting=false;rider.throttleOpen=false;rider.exhaust=null;
  }
}
function recordRedlineTread(rider,track,center,lane,pitch,time){
  const x=center-12.87*Math.cos(pitch),y=redlineLaneY(lane)-redlineGround(track,x).height;
  const last=rider.trail.at(-1);
  if(!rider.trailBreak&&Math.hypot(x-last.x,y-last.y)<3)return;
  const surface=x+lane*37;
  const wander=.85*Math.sin(surface*.079)+.5*Math.sin(surface*.19)+.25*Math.sin(surface*.41);
  rider.trail.push({x,y:y+wander,time,speed:rider.speed,start:rider.trailBreak});
  rider.trailBreak=false;
}
function advanceRedline(ms){
  const race=redlineRace;
  const dt=ms/1000;
  if(race.blastAge!==null){race.blastAge=Math.min(2,race.blastAge+dt);return;}
  if(race.countdown>0){race.countdown-=dt;return;}
  race.time+=dt;
  race.riders.forEach((rider,index)=>advanceRedlineRider(rider,index,dt,race));
  const bike=race.riders[0],smoke=race.heatSmoke;
  if(race.blastAge!==null)return;
  const lap=Math.min(3,1+Math.floor(3*(bike.x-REDLINE_START_X)/(race.track.finish-REDLINE_START_X)));
  if(lap>race.lap){race.lap=lap;race.overheats=0;}
  while(smoke.length&&race.time-smoke[0].born>=.75)smoke.shift();
  const lastPuff=smoke.at(-1);
  if(bike.overheated&&!bike.wiped&&!bike.finish&&(!lastPuff||race.time-lastPuff.born>.055+.09*(1-bike.heat))){
    const x=bike.x-13*Math.cos(bike.pitch)-5*Math.sin(bike.pitch);
    const y=redlineLaneY(bike.lane)-bike.z-6.4+13*Math.sin(bike.pitch)-5*Math.cos(bike.pitch);
    smoke.push({x,y,born:race.time,heat:bike.heat});
  }
  if(!bike.finish||race.result)return;
  const place=1+race.riders.slice(1).filter(rider=>rider.finish&&
    rider.finish<race.riders[0].finish).length;
  race.result=['','1st place · +10 crystals','2nd place','3rd place','4th place'][place];
  race.place=place;
  if(place===1){state.crystals+=10;state.earnedCrystals+=10;}
  update();
}

function redlineRect(g,x,y,w,h,color){
  g.fillStyle=color;g.fillRect(x,y,w,h);
}
function redlineShape(g,points,color){
  g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.closePath();g.fillStyle=color;g.fill();
}
function redlineLine(g,points,color,width){
  g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function redlineOval(g,x,y,rx,ry,color){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function drawRedlineBackdrop(g,cameraX){
  const sky=g.createLinearGradient(0,0,0,190);
  sky.addColorStop(0,'#6c969f');sky.addColorStop(.65,'#eebc8b');sky.addColorStop(1,'#f6d19b');
  redlineRect(g,0,0,720,350,sky);
  redlineOval(g,578,62,28,28,'#ffe3ae');
  for(const [factor,base,color] of [[.08,151,'#b98578'],[.21,173,'#9c6c60'],[.36,208,'#b78260']]){
    const points=[];
    const offset=cameraX*factor;
    for(let i=-1;i<12;i++){
      const x=i*80-offset%80,seed=i+Math.floor(offset/80);
      const y=base-22-Math.sin(seed*2.13)*24;
      points.push([x,y+18],[x+19,y],[x+48,y-1],[x+71,y+20]);
    }
    redlineShape(g,[...points,[820,350],[-200,350]],color);
  }
  // Geological strata and sunlit cliff faces move with the middle ridge.
  const offset=cameraX*.21;
  for(let i=Math.floor(offset/155)-1;i<=Math.floor((offset+720)/155);i++){
    const x=i*155-offset,top=117+Math.sin(i*3.1)*12;
    redlineShape(g,[[x,181],[x+17,top+15],[x+27,top+12],[x+31,top],[x+82,top-1],[x+87,top+10],[x+98,top+13],[x+116,181]],'#bb8066');
    redlineShape(g,[[x+68,top],[x+82,top-1],[x+87,top+10],[x+98,top+13],[x+116,181],[x+75,175]],'#a46e5c');
    for(let j=0;j<3;j++)redlineLine(g,[[x+25-j*3,top+13+j*7],[x+51,top+14+j*7],[x+70,top+11+j*7]],'#dc9b754e',1.5);
  }
  redlineShape(g,[[0,185],[155,178],[340,187],[520,182],[720,177],[720,350],[0,350]],'#bc8a63');
  const scrubOffset=cameraX*.52;
  for(let i=Math.floor(scrubOffset/44)-1;i<=(scrubOffset+720)/44;i++){
    const x=i*44-scrubOffset,y=191+Math.sin(i*3.4)*6;
    redlineOval(g,x+3,y+3,10,1.8,'#886446');
    redlineShape(g,[[x-6,y+2],[x-4,y-5],[x,y-2],[x+1,y-10],[x+4,y-4],[x+8,y-6],[x+6,y+2]],'#6f7856');
    redlineLine(g,[[x+1,y-7],[x+2,y+1]],'#a6a171',1);
  }
}
const redlineLaneY=lane=>216+lane*31;
function drawRedlineLane(g,track,cameraX,lane){
  const y=redlineLaneY(lane);
  const profile=[[cameraX,redlineGround(track,cameraX).height],
    ...track.ground.filter(([x])=>x>cameraX&&x<cameraX+720),
    [cameraX+720,redlineGround(track,cameraX+720).height]];
  const edge=drop=>profile.map(([x,h])=>[x-cameraX,y-h+drop]);
  redlineShape(g,[...edge(-11),...edge(22).reverse()],track.color);
  if(lane===3)redlineShape(g,[...edge(13),...edge(22).reverse()],'#98654c');
  for(let i=1;i<profile.length;i++){
    const [x,h]=profile[i-1],[end,k]=profile[i];
    if(k===h)continue;
    const tint=k>h?'#ffcc892d':'#61392f28';
    redlineShape(g,[[x-cameraX,y-h-11],[end-cameraX,y-k-11],[end-cameraX,y-k+9],[x-cameraX,y-h+9]],tint);
  }
  if(lane===0||lane===3)redlineLine(g,edge(lane===0?-11:13),'#edbb88',1.2);
  if(lane>0){
    g.setLineDash([9,16]);g.lineDashOffset=cameraX%25;
    redlineLine(g,edge(-11),'#f2c28f75',1);
    g.setLineDash([]);g.lineDashOffset=0;
  }
  for(const offset of [-4,3,15])redlineLine(g,edge(offset),'#69423749',.85);
  for(let i=Math.floor(cameraX/3);i<=(cameraX+720)/3;i++){
    const seed=(Math.imul(i+lane*731,2654435761)>>>8);
    const world=i*3+seed%3;
    const h=redlineGround(track,world).height;
    redlineRect(g,world-cameraX,y-h+(seed%24)-9,.6+(seed%4)*.45,.45+(seed%3)*.18,
      seed%3?'#7947375e':'#ffcca071');
  }
  for(const [row,start] of track.rough){
    if(row!==lane||start<cameraX-76||start>cameraX+720)continue;
    // Loose gravel fills the same stretch of lane that slows the tires.
    const patchPoint=(offset,side)=>[start+offset-cameraX,y-redlineGround(track,start+offset).height+side];
    const rim=[[0,-1],[7,-7],[23,-9],[39,-7],[56,-10],[72,-5],[76,1],[68,7],[51,9],[32,7],[16,9],[4,5]];
    redlineShape(g,rim.map(([offset,side])=>patchPoint(offset,side)),'#80553f99');
    let seed=start+row;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<78;i++){
      const [x,rockY]=patchPoint(5+random()*65,(random()-.5)*12);
      const size=.6+random()*1.5;
      redlineRect(g,x,rockY,size,size*.55,i%3?'#c89b72':'#694c3f');
    }
  }
  const finish=track.finish-cameraX;
  for(let j=-10;j<10;j+=3)for(let i=0;i<6;i+=3){
    redlineRect(g,finish+i,y+j,3,3,((j+10+i)/3)%2?'#403532':'#fae5b4');
  }
}
// Side-view poses use joint angles so the arms and legs retain their lengths.
// Each key gives time, hip offset from bike, hip height, torso lean, then
// thigh/shin angles for each leg and upper/lower arm angles (degrees).
const redlineCrashPoses=[
  [0,   -12,23,-45, 75,0,   64,-10, 60,75],
  [.20, -18,24,-62, 85,8,   69,-14, 40,62],
  [.43, -23,9,-76,  89,42,  75,28, -34,4],
  [.68, -23,4,-47,  86,75,  70,37, -31,-16],
  [1.05,-21,5,-14,  88,43,  85,64, -39,-15],
  [1.36,-19,8, 42,  67,-56, 88,-45, 15,-6],
  [1.65,-12,14,32,  41,-52, 22,-25, 46,70],
  [1.92,-6,17,38,  30,-19,-16,4,   55,77],
  [2.20,-6, 17,40,  16,-14, 82,-68, 48,76],
  [2.52,-2, 20,32,  72,-35, 76,-64, 46,76],
  [2.95,-1, 19,19,  48,-28, 46,-30, 45,64]
];
function drawRedlineWalk(g,rider,track,cameraX){
  const crash=rider.crash,startX=crash.startX+crash.throwDistance;
  const dx=rider.x-12-startX,dy=redlineLaneY(rider.lane)-redlineLaneY(crash.startLane);
  const stepTime=(crash.time-REDLINE_WALK_START)/.16;
  const step=Math.min(crash.steps-1,Math.floor(stepTime)),phase=stepTime-step;
  const progress=stepTime/crash.steps,facing=dx<0?-1:1;
  const floor=t=>redlineLaneY(crash.startLane)+dy*t-redlineGround(track,startX+dx*t).height;
  const feet=[0,1].map(side=>{
    // One boot holds its foothold while the other passes it and lands ahead.
    const swing=side===step%2;
    const from=Math.max(0,step-1),to=Math.min(crash.steps,step+1);
    const smooth=phase*phase*(3-2*phase);
    const t=(swing?from+(to-from)*smooth:step)/crash.steps;
    return [facing*dx*(t-progress),floor(t)-1.3-(swing?4*Math.sin(Math.PI*phase):0)];
  });
  const hipY=Math.max(floor(progress)-12.5-.65*Math.sin(Math.PI*phase),
    ...feet.map(([x,y])=>y-Math.sqrt(Math.max(0,14*14-x*x))));
  g.save();g.translate(startX+dx*progress-cameraX,hipY);g.scale(facing,1);
  g.lineJoin='round';g.lineCap='round';
  for(const [side,[x,y]] of feet.entries()){
    const boot=[x,y-hipY],length=Math.max(.01,Math.hypot(...boot));
    const bend=Math.sqrt(Math.max(0,49-length*length/4));
    const knee=[x/2+bend*boot[1]/length,boot[1]/2-bend*x/length];
    redlineLine(g,[[0,0],knee,boot],side?'#293d48':'#63717a',3);
    redlineLine(g,[boot,[x+2.7,boot[1]]],side?'#604d40':'#887563',2.6);
  }
  const swing=Math.cos(Math.PI*stepTime)*3;
  redlineLine(g,[[1,-7],[1-swing,-3],[-swing,0]],'#93573e',2.6);
  redlineLine(g,[[0,0],[1,-7]],rider.color,5.4);
  redlineLine(g,[[1,-7],[1+swing,-3],[3+swing,-1]],rider.color,2.8);
  redlineOval(g,3+swing,-1,1.4,1.2,'#35454a');
  g.translate(1.5,-11);drawRedlineHelmet(g,rider.color);g.restore();
}
function drawRedlineCrashRider(g,rider,track,cameraX){
  const crash=rider.crash,time=redlineRecoveryPoseTime(crash);
  if(crash.time>=REDLINE_WALK_START&&crash.time<REDLINE_WALK_START+crash.walkDuration){
    drawRedlineWalk(g,rider,track,cameraX);return;
  }
  const end=redlineCrashPoses.findIndex(p=>p[0]>=time);
  const b=redlineCrashPoses[Math.max(0,end)],a=redlineCrashPoses[Math.max(0,end-1)];
  const t=b===a?0:(time-a[0])/(b[0]-a[0]);
  const blend=t*t*(3-2*t);
  const [,poseOffset,height,poseLean,thigh,shin,farThigh,farShin,arm,forearm]=a.map((v,i)=>v+(b[i]-v)*blend);
  const returnToBike=crash.time>=REDLINE_WALK_START+crash.walkDuration?1:0;
  const travel=1-(1-Math.min(time/.72,1))**2;
  const thrownX=crash.startX+crash.throwDistance*travel;
  const worldX=thrownX+(rider.x+poseOffset-thrownX)*returnToBike;
  const offset=worldX-rider.x;
  const lane=crash.startLane+(rider.lane-crash.startLane)*returnToBike;
  const lean=crash.forward?poseLean*(2*returnToBike-1):poseLean;
  const joint=([x,y],length,degrees)=>{
    const angle=degrees*Math.PI/180;
    return [x+Math.sin(angle)*length,y+Math.cos(angle)*length];
  };
  const hip=[0,0],shoulder=joint(hip,8,180-lean),head=joint(shoulder,4,180-lean);
  const knee=joint(hip,7,thigh),boot=joint(knee,7,shin);
  const farKnee=joint(hip,7,farThigh),farBoot=joint(farKnee,7,farShin);
  let elbow=joint(shoulder,6,arm),hand=joint(elbow,6,forearm);
  const farElbow=joint(shoulder,6,arm-16),farHand=joint(farElbow,6,forearm-12);
  const floor=dx=>redlineLaneY(lane)-redlineGround(track,worldX+dx).height;
  const clearance=Math.min(...[boot,farBoot,knee,farKnee,hand,farHand,hip].map(([x,y])=>floor(x)-y-1.5),floor(head[0])-head[1]-4);
  const hipY=Math.min(floor(0)-height,clearance);
  if(returnToBike&&time>1.60){
    // Reach for the rising handlebar, bending the elbow while preserving both arm lengths.
    const grip=redlineLimit((time-1.60)/.28,0,1);
    const lay=redlineLimit((2.22-time)/.55,0,1);
    const bx=(8-12*.28*lay)*1.17,by=(-12*(1-.57*lay))*1.17+4*lay;
    const angle=-rider.pitch;
    const barX=-offset+bx*Math.cos(angle)-by*Math.sin(angle);
    const barY=redlineLaneY(rider.lane)-rider.z-6.4-hipY+bx*Math.sin(angle)+by*Math.cos(angle);
    const dx=hand[0]+(barX-hand[0])*grip-shoulder[0],dy=hand[1]+(barY-hand[1])*grip-shoulder[1];
    const distance=Math.max(.001,Math.hypot(dx,dy)),reach=Math.min(12,distance),nx=dx/distance,ny=dy/distance;
    const bend=Math.sqrt(36-reach*reach/4);
    hand=[shoulder[0]+nx*reach,shoulder[1]+ny*reach];
    elbow=[shoulder[0]+nx*reach/2-ny*bend,shoulder[1]+ny*reach/2+nx*bend];
  }
  g.save();g.translate(worldX-cameraX,hipY);
  g.lineCap='round';g.lineJoin='round';
  redlineLine(g,[hip,farKnee,farBoot],'#46515a',3);
  redlineLine(g,[shoulder,farElbow,farHand],'#93573e',2.7);
  redlineLine(g,[hip,knee,boot],'#293d48',3.6);
  for(const foot of [farBoot,boot])redlineLine(g,[foot,[foot[0]+2.7,foot[1]]],'#594a42',2.7);
  redlineLine(g,[hip,shoulder],rider.color,5.5);
  redlineLine(g,[shoulder,elbow,hand],rider.color,3);
  redlineOval(g,...hand,1.6,1.4,'#35454a');
  g.translate(...head);g.rotate(lean*Math.PI/180*.7);
  drawRedlineHelmet(g,rider.color);
  g.restore();
}
function drawRedlineHelmet(g,color){
  // The peak, goggle opening and projecting chin bar define the full-face profile.
  redlineShape(g,[[-4,-1],[-3,-3.5],[0,-4.4],[3.2,-3.4],[4,-1.5],[3,.3],
    [4.6,1],[4.1,2.9],[1,3.8],[-2.8,2.4],[-4,1]],'#f6e9cf');
  redlineShape(g,[[-3.6,-1.8],[-1.5,-3.7],[1,-3.9],[3,-3],[6.6,-2.4],[5.7,-1.6],[2,-2]],color);
  redlineShape(g,[[-3.8,-.6],[.3,-1],[1,-1.8],[4.1,-1.6],[3.5,.2],[.8,.7],[0,0],[-3.7,.6]],'#243945');
  redlineLine(g,[[1.3,-1],[3.3,-1.2]],'#94d0d7',.7);
  redlineShape(g,[[-1,1],[1,1.7],[4.4,1],[4,2.6],[1.7,3.4]],color);
}
function drawRedlineLaunchSmoke(g,exhaust,track,cameraX){
  const tailX=exhaust.x-cameraX-13;
  const tailY=redlineLaneY(exhaust.lane)-redlineGround(track,exhaust.x).height-12;
  g.save();
  for(let i=0;i<5;i++){
    const t=exhaust.age-i*.045;
    if(t<0||t>.47)continue;
    g.globalAlpha=.58*(1-t/.47);
    const size=1.6+t*10;
    redlineOval(g,tailX-t*(25+i*4),tailY-t*(14+i*3)+Math.sin(i*2)*1.2,size,size*.76,i%2?'#68625e':'#aca69b');
  }
  g.restore();
}
function drawRedlineHeatSmoke(g,puffs,time,cameraX){
  g.save();
  for(const puff of puffs){
    const age=time-puff.born,drift=Math.sin(puff.born*27);
    const x=puff.x-cameraX-age*(24+5*drift);
    const y=puff.y-age*(16+10*age+4*drift);
    const size=2.6+age*(9+3*puff.heat);
    g.globalAlpha=(1-age/.75)*(.48+.42*puff.heat);
    redlineOval(g,x,y,size*1.2,size,'#514e50');
    redlineOval(g,x-size*.48,y-size*.34,size*.83,size*.75,'#777478');
  }
  g.restore();
}
function drawRedlineExplosion(g,bike,track,cameraX,age){
  const x=bike.x-cameraX,laneY=redlineLaneY(bike.lane),y=laneY-bike.z-7;
  g.save();
  const spread=12+47*(1-Math.exp(-age*5)),rise=age*28;
  g.globalAlpha=Math.max(0,1-age/2);
  for(let i=0;i<11;i++){
    const angle=i*2.4,size=.55+(i*7%11)*.105;
    const radius=(16+age*12)*size;
    const drift=spread*(1.28-.28*size);
    const dx=Math.cos(angle)*drift,dy=Math.sin(angle)*drift*.67-rise;
    redlineOval(g,x+dx,y+dy,radius,radius*.91,i%2?'#625454':'#51494a');
  }
  const burn=Math.max(0,1-age/.85);
  if(burn>0){
    g.globalAlpha=1;
    for(let i=0;i<11;i++){
      const angle=i*2.4,radius=(13+16*Math.sin(Math.PI*burn))*burn;
      const dx=Math.cos(angle)*spread*.79,dy=Math.sin(angle)*spread*.57-rise;
      redlineOval(g,x+dx,y+dy,radius,radius*.92,'#ee602c');
      redlineOval(g,x+dx*.86,y+dy+2,radius*.8,radius*.73,'#ffac41');
    }
    redlineOval(g,x,y-rise,32*burn,24*burn,'#ffe6a0');
  }
  g.globalAlpha=1;
  for(let i=0;i<7;i++){
    const vx=Math.sin(i*2.4+1)*84,vy=57+i%3*15;
    const t=Math.min(age,.85),dx=vx*t;
    const floor=laneY-redlineGround(track,bike.x+dx).height;
    const debrisY=Math.min(floor-2,y-vy*age+105*age*age);
    g.save();g.translate(x+dx,debrisY);g.rotate(t*(i+2));
    if(i<2){
      redlineOval(g,0,0,5,5,'#303033');redlineOval(g,0,0,2.7,2.7,'#82766a');
    }else redlineRect(g,-3,-1.5,6,3,i%2?bike.color:'#524a46');
    g.restore();
  }
  g.restore();
}
function drawRedlineExhaustFlame(g,rider,time){
  const age=rider.exhaust?.age??1;
  const launch=Math.max(0,1-Math.abs(age-.09)/.1,1-Math.abs(age-.24)/.11,
    .72-Math.abs(age-.39)/.12);
  const boost=rider.boosting?.57+.12*Math.sin(time*47):0;
  const power=Math.max(launch,boost);
  if(!power||rider.wiped||rider.finish)return;
  const flicker=Math.sin(time*65),length=24*power,spread=3.3*power;
  g.save();g.translate(-11,-4.3);
  redlineShape(g,[[0,-.8],[-length*.46,-1-spread],[-length*.73,-spread*.65],
    [-length,-2+flicker],[-length*.61,.4],[-length*.83,1.6+flicker],
    [-length*.35,spread],[0,.7]],'#f77731');
  redlineShape(g,[[0,-.65],[-length*.34,-1-spread*.44],[-length*.75,-1+flicker*.5],
    [-length*.45,.1],[-length*.53,spread*.46],[0,.6]],'#ffbc55');
  redlineShape(g,[[0,-.5],[-length*.38,-.8],[0,.5]],'#fff3c0');
  g.restore();
}
function drawRedlineRider(g,rider,track,cameraX,time){
  const x=rider.x-cameraX,y=redlineLaneY(rider.lane),floor=redlineGround(track,rider.x).height;
  if(rider.exhaust)drawRedlineLaunchSmoke(g,rider.exhaust,track,cameraX);
  if(x<-35||x>755)return;
  const clearance=Math.max(0,rider.z-floor);
  redlineOval(g,x+1+clearance*.12,y-floor+2,16+clearance*.05,3+clearance*.035,
    clearance>8?'#5a392e42':'#5a392e88');
  const compression=(rider.frontShock.travel+rider.rearShock.travel)/2;
  const chassisPitch=rider.pitch+Math.atan2(rider.rearShock.travel-rider.frontShock.travel,22);
  g.save();g.translate(x,y-rider.z-6.4+compression*1.17);g.rotate(-chassisPitch);
  if(rider.wiped){
    // Foreshorten the bike as it falls onto its side and is lifted by the bars.
    const lay=Math.min(1,rider.crash.time/.65)*redlineLimit((2.22-redlineRecoveryPoseTime(rider.crash))/.55,0,1);
    g.translate(0,4*lay);g.rotate(lay*Math.sign(rider.crash.sideways)*.31);g.transform(1,0,.28*lay,1-.57*lay,0,0);
  }
  g.scale(1.17,1.17);
  drawRedlineExhaustFlame(g,rider,time);
  for(const dx of [-11,11]){
    g.save();g.translate(0,-(dx<0?rider.rearShock:rider.frontShock).travel);
    const spin=rider.x/5.6;
    for(let lug=0;lug<12;lug++){
      const angle=spin+lug*Math.PI/6;
      g.save();g.translate(dx+5.35*Math.cos(angle),5.35*Math.sin(angle));g.rotate(angle);
      redlineRect(g,-.65,-1,.95,1.8,'#282829');g.restore();
    }
    redlineOval(g,dx,0,5.45,5.45,'#303133');
    g.beginPath();g.arc(dx,0,3.7,0,Math.PI*2);g.strokeStyle='#c8bfab';g.lineWidth=.7;g.stroke();
    for(let spoke=0;spoke<6;spoke++){
      const angle=spin+spoke*Math.PI/3;
      redlineLine(g,[[dx,0],[dx+3.6*Math.cos(angle),3.6*Math.sin(angle)]],'#978e81',.52);
    }
    redlineOval(g,dx,0,1.25,1.25,'#ddd1af');g.restore();
  }
  const rearAxle=[-11,-rider.rearShock.travel],frontAxle=[11,-rider.frontShock.travel];
  redlineLine(g,[rearAxle,[0,-2.2]],'#aca795',1.8);
  redlineLine(g,[[-8,-7.7],[0,-2.2],[4,-1.5],[7,-9],[-2,-7.5]],'#e3d6b6',1.45);
  redlineLine(g,[frontAxle,[6.6,-10.6]],'#c6c7bd',1.35);
  redlineLine(g,[[9,-4.4],[6.4,-11]],'#cc984a',1.9);
  redlineLine(g,[[6.5,-10.5],[7.2,-13],[9.4,-13]],'#363c40',1.1);
  // Leave daylight above each tire and between the separate front and rear plastics.
  redlineShape(g,[[-17,-11.6],[-12,-11],[-6,-9.7],[-2,-8.4],[-5,-6.7],[-11,-9.1]],rider.color);
  redlineShape(g,[[7,-9.8],[12,-10.6],[16,-10.1],[17,-8.8],[11,-9],[7.2,-8]],rider.color);
  redlineShape(g,[[-3,-6.7],[1,-7.3],[3.6,-5],[2.6,-1.7],[-.6,-1.1],[-3.4,-3.2]],'#635e57');
  redlineLine(g,[[-1.9,-5.7],[1.4,-6]],'#c7bdac',.8);
  redlineLine(g,[[2.4,-5],[4.7,-3.9],[4,-2.6],[-3,-2.5],[-9,-4.6]],'#9f8c73',1);
  redlineLine(g,[[-6.5,-4.8],[-11.6,-5.5]],'#555c5e',1.9);
  redlineShape(g,[[-8,-9.2],[-2,-8.8],[1,-10.3],[6,-10.8],[7.1,-8.7],[4.2,-5.2],
    [1,-5.6],[2,-8],[-3,-6.1],[-7,-7]],rider.color);
  redlineShape(g,[[-8.4,-10.9],[-6.6,-10.9],[-2.2,-9.2],[.4,-9.9],[-.6,-8.2],[-3.4,-7.9],[-8.5,-9.9]],'#2c3438');
  redlineShape(g,[[-8.4,-8.5],[-4.1,-7.9],[-5.8,-5.6],[-9.7,-7]],'#eee4c9');
  redlineShape(g,[[6.1,-12],[8,-11.8],[8.6,-9.5],[7.3,-9.2]],'#fff0d4');
  if(rider.wiped){
    g.restore();drawRedlineCrashRider(g,rider,track,cameraX);return;
  }
  const lift=rider.airborne?2.1:Math.min(1,rider.speed/170)*(.8+.45*Math.sin(rider.x*.12));
  const hip=[-3,-10.7-lift],shoulder=[.5,-17.8-lift],knee=[2.4,-7.1-lift*.4];
  g.lineJoin='round';g.lineCap='round';
  redlineLine(g,[hip,[-.5,-6.4],[-2.7,-2.1]],'#3c4449',2.4);
  redlineShape(g,[[hip[0]-1.3,hip[1]],[-4.6,-14.3-lift],[-1.6,-18.7-lift],
    [1.7,-18.4-lift],[2,-16.5-lift],[-1.5,-12.4-lift],[-1.6,hip[1]+.5]],rider.color);
  redlineLine(g,[[-3.7,-15.5-lift],[-1.2,-17.7-lift]],'#f4dfb5',1.2);
  redlineLine(g,[hip,knee,[-.8,-2.4]],'#303e49',3.1);
  redlineLine(g,[[1.4,-6.1],[-.8,-2.2],[1.8,-2]],'#e3ccb0',2.1);
  redlineLine(g,[[-1.4,-1.4],[2.5,-1.4]],'#403e3b',.9);
  const elbow=[3.1,-15.7-lift],hand=[8.8,-13];
  redlineLine(g,[shoulder,elbow],rider.color,3);
  redlineLine(g,[elbow,hand],'#c8ae92',1.9);
  redlineOval(g,...hand,1.45,1,'#35424a');
  g.save();g.translate(1.3,-21.5-lift);drawRedlineHelmet(g,rider.color);g.restore();
  if(rider===redlineRace.riders[0])redlineShape(g,[[-3,-32-lift],[3,-32-lift],[0,-28-lift]],'#fff1bd');
  g.restore();
}
function drawRedlineTrack(g,race,cameraX,scale){
  const tileWidth=320,first=Math.floor(cameraX/tileWidth),last=Math.floor((cameraX+720)/tileWidth);
  if(race.terrainScale!==scale){
    race.terrainScale=scale;race.terrainTiles=new Map();
  }
  for(const key of race.terrainTiles.keys())if(key<first||key>last)race.terrainTiles.delete(key);
  for(let i=first;i<=last;i++){
    let tile=race.terrainTiles.get(i);
    if(!tile){
      tile=document.createElement('canvas');tile.width=Math.ceil(tileWidth*scale);tile.height=Math.ceil(200*scale);
      const paint=tile.getContext('2d');
      paint.setTransform(tile.width/tileWidth,0,0,tile.height/200,0,-150*tile.height/200);
      for(let lane=0;lane<4;lane++)drawRedlineLane(paint,race.track,i*tileWidth,lane);
      race.terrainTiles.set(i,tile);
    }
    g.drawImage(tile,i*tileWidth-cameraX,150,tileWidth,200);
  }
}
function drawRedlineTread(g,rider,cameraX){
  g.save();g.translate(-cameraX,0);g.beginPath();
  let visible=false;
  for(const mark of rider.trail){
    if(mark.x<cameraX-16){visible=false;continue;}
    if(mark.x>cameraX+736)break;
    if(!visible||mark.start)g.moveTo(mark.x,mark.y);
    else g.lineTo(mark.x,mark.y);
    visible=true;
  }
  g.lineJoin='round';g.strokeStyle='#70432c76';g.lineWidth=2.7;g.stroke();
  g.strokeStyle='#71432fb0';g.lineWidth=1.15;g.stroke();
  g.restore();
}
function drawRedlineDirt(g,rider,cameraX,time){
  g.save();
  for(let i=rider.trail.length-1;i>=0;i--){
    const mark=rider.trail[i],age=time-mark.time;
    if(age>.62)break;
    if(mark.speed<8||mark.start||i%2)continue;
    const strength=Math.min(1,mark.speed/170),scatter=Math.sin(i*17.3);
    const x=mark.x-cameraX-age*(18+28*strength);
    if(x<-15||x>735)continue;
    const y=mark.y-age*(16+10*scatter)*strength;
    const size=(2+age*12)*(.5+.65*strength);
    g.globalAlpha=.68*(1-age/.62);
    redlineOval(g,x,y-size*.4,size*1.35,size*.75,i%4?'#e8b17e':'#cf925f');
    if(age<.38){
      g.globalAlpha=.85*(1-age/.38);
      redlineOval(g,x-age*(12+scatter*9),mark.y-age*(45+scatter*15)+90*age*age,1.6,.95,'#804b32');
    }
  }
  g.restore();
}
function drawRedlineRace(){
  const surface=$('#redlineCanvas'),g=surface.getContext('2d'),race=redlineRace;
  const width=Math.max(720,Math.round((surface.clientWidth||720)*Math.min(3,window.devicePixelRatio||1)));
  const height=Math.round(width*350/720);
  if(surface.width!==width||surface.height!==height){surface.width=width;surface.height=height;}
  g.setTransform(width/720,0,0,height/350,0,0);
  const playerBike=race.riders[0],cameraX=Math.max(0,Math.min(playerBike.x-196,race.track.finish-215));
  drawRedlineBackdrop(g,cameraX);
  // Stakes and short pennants mark jump approaches at the far edge of the course.
  for(let i=1;i<race.track.ground.length;i++){
    const [at,crest]=race.track.ground[i],[before,base]=race.track.ground[i-1];
    const x=before-cameraX-7,y=redlineLaneY(0)-base-11;
    if(crest-base<15||x<-12||x>720)continue;
    redlineLine(g,[[x,y+1],[x,y-15]],'#624b3c',1.5);
    const flutter=Math.sin(race.time*5+i)*1.3;
    redlineShape(g,[[x,y-15],[x+10,y-14+flutter],[x+7,y-10+flutter],[x,y-11]],'#cf553a');
  }
  drawRedlineTrack(g,race,cameraX,width/720);
  for(const rider of race.riders)drawRedlineTread(g,rider,cameraX);
  g.save();g.translate(-cameraX,0);g.lineCap='round';g.lineJoin='round';
  for(const skid of playerBike.skids){
    if(skid.length<2||skid.at(-1)[0]<cameraX-6||skid[0][0]>cameraX+726)continue;
    redlineLine(g,skid,'#814e398f',5.5);
    redlineLine(g,skid,'#633e32b3',2.6);
  }
  g.restore();
  for(const rider of [...race.riders].sort((a,b)=>a.lane-b.lane)){
    if(rider===playerBike&&race.blastAge!==null){
      drawRedlineExplosion(g,rider,race.track,cameraX,race.blastAge);continue;
    }
    drawRedlineDirt(g,rider,cameraX,race.time);
    if(rider===playerBike)drawRedlineHeatSmoke(g,race.heatSmoke,race.time,cameraX);
    drawRedlineRider(g,rider,race.track,cameraX,race.time);
  }

  const place=race.place??(1+race.riders.slice(1).filter(rider=>rider.x>playerBike.x).length);
  const status=race.result||(race.countdown>0?'':
    playerBike.wiped?(playerBike.crash.remount?'Returning to bike…':'Wipeout · E to remount'):playerBike.pumpTime>0?'Downslope momentum!':playerBike.overheated?'Engine cooling…':
    Math.min(100,Math.max(0,Math.round((playerBike.x-REDLINE_START_X)/(race.track.finish-REDLINE_START_X)*100)))+'% complete');
  const heat=Math.round(playerBike.heat*100),speed=Math.round(playerBike.speed/REDLINE_TOP_SPEED*100);
  for(const [id,value] of [['redlineSpeed',speed+'%'],['redlineHeatValue',heat+'%'],
    ['redlineHeatLabel','Lap '+race.lap+' · Overheats '+race.overheats+'/3'],
    ['redlinePlace',race.blastAge!==null?'DNF':place+' / 4'],['redlineStatus',status]]){
    const node=$('#'+id);
    if(node.textContent!==value)node.textContent=value;
  }
  $('#redlineOverheats').setAttribute('aria-valuenow',String(race.overheats));
  $('#redlineHeat').setAttribute('aria-valuenow',String(heat));
  $('#redlineHeat > div').style.width=heat+'%';
  $('#redlineSpeedGauge').setAttribute('aria-valuenow',String(speed));
  $('#redlineSpeedGauge > div').style.width=(speed/145*100)+'%';
  const countdown=$('#redlineCountdown'),number=Math.ceil(race.countdown);
  const cue=number>0?String(number):race.time<.65?'GO!':'';
  if(countdown.textContent!==cue)countdown.textContent=cue;
  const elapsed=number>0?number-race.countdown:race.time/.65;
  countdown.style.opacity=String(redlineLimit((1-elapsed)/.62,0,1));
}
