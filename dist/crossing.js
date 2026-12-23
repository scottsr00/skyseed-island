'use strict';

// The opening faces west, just beyond the deep-water approach from the ferry pier.
const WEST_CHANNEL={inset:150,y:370,halfWidth:62};
let ferryCrossing=null;
function channelBlocked(hull,vessel){
  const {inset,y,halfWidth:r}=WEST_CHANNEL,x=WORLD.left+inset;
  if(hull.every(p=>p[0]>x+10)||hull.every(p=>p[0]<x-10))return false;
  const barrier=(top,bottom,width)=>boatPolygonsOverlap(hull,[[x-width,top],[x+width,top],[x+width,bottom],[x-width,bottom]]);
  if(vessel!=='ferry')return barrier(y-r-9,y+r+9,9);
  return [-r,r].some(offset=>barrier(y+offset-9,y+offset+9,9));
}

function drawWestChannel(){
  const {inset,y,halfWidth:r}=WEST_CHANNEL,x=WORLD.left+inset;
  if(camera.x>x+120||Math.abs(camera.y+WORLD.viewHeight/2-y)>WORLD.viewHeight/2+r+45)return;
  ctx.save();ctx.translate(x,y);
  for(let i=0;i<3;i++){
    const a=20+i*17;
    ctx.globalAlpha=.44+.24*Math.sin(frame*.07+i*1.6);
    polygon([[a,-10],[a-10,0],[a,10],[a-5,10],[a-15,0],[a-5,-10]],'#eaffec');
  }
  ctx.globalAlpha=1;
  for(const side of [-1,1]){
    const color=side<0?'#fa5542':'#22db96',shade=side<0?'#a93035':'#00806b';
    ctx.save();ctx.translate(0,r*side+Math.sin(frame*.065+side)*1.5);
    ellipse(0,1,18,6,'#cefef9aa');ellipse(1,1,16,5,'#205974');
    ctx.rotate(.07*Math.sin(frame*.05+side));
    ellipse(0,-2,12,5,shade);ellipse(0,-5,12,5,color);ellipse(0,-6,9,3,'#fff5cd');
    polygon([[-7,-5],[-4,-24],[4,-24],[7,-5]],shade);
    polygon([[-6,-5],[-4,-24],[1,-24],[2,-5]],color);
    rect(-5,-16,10,5,'#fff8d9');rect(-6,-24,12,3,'#193c51');
    const pulse=Math.max(0,Math.cos(frame*.08))**4;
    ctx.globalAlpha=.2+pulse*.55;ellipse(0,-28,10+5*pulse,10+5*pulse,color);
    ctx.globalAlpha=1;ellipse(0,-28,5,5,color);ellipse(0,-28,1.6+2*pulse,1.6+2*pulse,'#fffed5');
    ctx.restore();
  }
  ctx.textAlign='center';ctx.font='bold 9px sans-serif';
  rect(-39,-r-56,78,15,'#133f52');ctx.fillStyle='#fff4ca';ctx.fillText('FERRY ONLY',0,-r-45);
  ctx.restore();
}

const CROSSING_LENGTH=1800;
const CAPSIZE_SECONDS=4.4;
// Each pair straddles the route. Distances and speeds are in metres and m/s.
const CHANNEL_GATES=[18,-23,25,-18,24,-24,15].map((x,i)=>({x,z:155+235*i}));
const BREAKERS=[270,505,740,975,1210,1445,1665];
const SEA_LIMIT=48, BUOY_OFFSET=20, HARBOUR_CLEARANCE=14;
const GATE_CLEARANCE=BUOY_OFFSET-2.2-4.8; // Float radius and ferry half-beam.
const BREAKER_LIMIT=25, BREAKER_WARNING=90;
const GATE_GAIN=10, GATE_LOSS=40, BREAKER_LOSS=35;
const passageKnots=s=>Math.round(s.speed*1.944);
const passageStability=s=>s.stability>0?Math.max(1,Math.floor(s.stability+1e-6)):0;
const seaClamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function crossWestChannel(from){
  const gate=WORLD.left+WEST_CHANNEL.inset;
  if(!boating||activeVessel!=='ferry'||from.x<=gate||player.x>gate||
    Math.abs(player.y-WEST_CHANNEL.y)>=WEST_CHANNEL.halfWidth||!vesselHasPower())return false;
  // Leave an ordinary occupied ferry pointing home for saves, exits and exhaustion.
  const berth=clearBoatBerth({x:gate+82,y:player.y},0);
  resetBoatMotion();boatPosition=berth;Object.assign(player,berth);
  closeMapPanel();keys.clear();save();
  if(!requireActivityPower())return true;
  startCrossing();
  return true;
}
function startCrossing(){
  ferryCrossing={phase:'intro',time:0,elapsed:0,z:0,x:0,speed:16,rudder:0,course:0,stability:100,
    balance:{bank:0,pitch:0,brace:0},wake:[],propAngle:0,spray:[],rails:{},gate:0,breaker:0,noticeTime:0,roll:0,pitch:0,lift:0};
  keys.clear();
  $('.map-stage').setAttribute('data-crossing','active');
  $('#crossingHud').hidden=false;
  $('#crossingProgress').max=CROSSING_LENGTH;
  $('#toast').classList.remove('show');
  canvas.focus({preventScroll:true});
  updateCrossingHud();
}
function resetCrossing(){
  if(!ferryCrossing)return;
  ferryCrossing=null;keys.clear();
  $('.map-stage').setAttribute('data-crossing','');
  $('#crossingHud').hidden=true;$('#crossingResult').hidden=true;
}
function leaveCrossing(){
  resetCrossing();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function crossingKey(e){
  if(!ferryCrossing)return false;
  const k=e.key.toLowerCase();
  if(e.target?.tagName==='BUTTON'&&['enter',' '].includes(k))return true;
  if(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
    e.preventDefault();keys.add(k);
  }else if(k==='escape'||k==='enter'&&ferryCrossing.phase==='arrived'){
    e.preventDefault();if(!e.repeat){if(k==='enter')enterVillage();else leaveCrossing();}
  }
  return true;
}
function crossingFeedback(s,message,points){
  const before=passageStability(s);
  s.stability=seaClamp(s.stability+points,0,100);
  const delta=passageStability(s)-before;
  const change=delta?(delta>0?'+':'−')+Math.abs(delta)+' stability':'';
  s.notice=message+(s.stability?(change?'  ·  '+change:''):'  ·  '+before+'% → 0%');
  s.noticeTime=points<0?3:1.8;
  s.loss=points<0;
}
function crossingImpact(s,message,damage,retryTip){
  crossingFeedback(s,message,-damage);
  s.speed*=.55;
  if(!s.stability){
    s.phase='capsized';s.elapsed=0;s.retryTip=retryTip;keys.clear();
    s.flood={side:Math.sign(s.roll||s.course)||1,level:0,slope:0,heights:[],splashes:[]};
  }
}
function advanceCrossing(dt){
  const s=ferryCrossing,t=dt/1000;
  s.elapsed+=t;
  if(s.phase==='intro'&&s.elapsed>=2.6){s.phase='sailing';s.elapsed=0;}
  if(s.phase==='capsized'){
    if(s.elapsed>=CAPSIZE_SECONDS){if(hasSwimPower())startCrossing();else leaveCrossing();return;}
    // Engines cut out. Integrate the remaining headway under water drag.
    const speed=s.speed*Math.exp(-1.6*t),travel=(s.speed-speed)/1.6;
    s.speed=speed;
    s.z+=travel*Math.cos(s.course*.45);
    s.x+=travel*Math.sin(s.course*.45);
  }
  if(s.phase==='sailing'){
    const held=dir=>keys.has(dir)||keys.has('arrow'+dir);
    const steer=Number(held('right')||keys.has('d'))-Number(held('left')||keys.has('a'));
    const braking=held('down')||keys.has('s');
    const target=braking?10:held('up')||keys.has('w')?21:19;
    // The helm and motors can still swivel in air. The hull coasts on its
    // existing course until the blades bite again, even if the helm reverses.
    const grip=passageSteeringGrip(s);
    s.rudder+=(steer-s.rudder)*(1-Math.exp(-t*4));
    s.course+=(steer-s.course)*(1-Math.exp(-t*4*grip));
    s.speed+=(target-s.speed)*(1-Math.exp(-t*1.65));
    const distance=s.speed*t;
    s.x=seaClamp(s.x+(7+s.speed*.38)*s.course*t,-SEA_LIMIT,SEA_LIMIT);
    // Hold outside the breakwater until aligned, then guide the last few metres in.
    if(s.z>CROSSING_LENGTH-25)s.x=seaClamp(s.x,-HARBOUR_CLEARANCE,HARBOUR_CLEARANCE);
    const end=Math.abs(s.x)>HARBOUR_CLEARANCE?CROSSING_LENGTH-25:CROSSING_LENGTH;
    s.z=Math.min(end,s.z+distance*(1-.18*s.course**2));
    s.noticeTime-=t;
    // A deliberate slowdown earns one point per second. The brief loss of
    // speed caused by a missed gate or a hard landing earns nothing by itself.
    const knots=passageKnots(s);
    s.recovering=braking&&knots<BREAKER_LIMIT;
    if(s.recovering)s.stability=Math.min(100,s.stability+t);
    const gate=CHANNEL_GATES[s.gate];
    if(gate&&s.z+7>=gate.z){
      s.gate++;
      if(Math.abs(s.x-gate.x)>GATE_CLEARANCE)crossingImpact(s,'Missed gate '+s.gate,GATE_LOSS,'Steer between the buoys');
      else crossingFeedback(s,'Gate '+s.gate+' clear',GATE_GAIN);
    }
    if(s.z+7>=BREAKERS[s.breaker]){
      s.breaker++;
      if(knots>=BREAKER_LIMIT)crossingImpact(s,'Hit wave at '+knots+' kn',BREAKER_LOSS,'Take waves below '+BREAKER_LIMIT+' kn');
      else crossingFeedback(s,'Safe crossing at '+knots+' kn',0);
    }
    if(s.z===CROSSING_LENGTH){
      s.phase='arrived';s.elapsed=0;s.speed=0;keys.clear();chime();
      currentProfile().villagePass=true;save();
    }
  }
  // Sample the same sea surface at keel, bow, stern and both rails.
  s.time+=t;
  const yaw=s.course*.45,cy=Math.cos(yaw),sy=Math.sin(yaw);
  const water=(x,z)=>crossingWave(s,s.x+x*cy+z*sy,s.z+z*cy-x*sy);
  const bow=water(0,7),stern=water(0,-7);
  const response=1-Math.exp(-t*5);
  s.lift+=((bow+stern+2*water(0,0))/4-s.lift)*response;
  s.pitch+=(Math.atan2(bow-stern,14)-s.pitch)*response;
  s.roll+=(Math.atan2(water(4,0)-water(-4,0),8)+s.course*.23-s.roll)*response;
  if(s.flood){
    // A common plane through the local swell keeps every flooded panel,
    // railing and fitting joined at exactly the same waterline.
    s.flood.level=(bow+stern+2*water(0,0))/8;
    s.flood.slope=(bow-stern)/28;
    advanceCapsizeWash(s,t);
  }
  advancePassageOutboards(s,t);
  advancePassageSpray(s,t);
  advancePassageCaptain(s,t);
  updateCrossingHud();
}
function updateCrossingHud(){
  const s=ferryCrossing,gate=CHANNEL_GATES[s.gate],wave=BREAKERS[s.breaker]-s.z-7;
  const arrived=s.phase==='arrived';
  $('#crossingSpeed').textContent=passageKnots(s)+' kn';
  $('#crossingDistance').textContent=Math.ceil(CROSSING_LENGTH-s.z)+' m';
  $('#crossingProgress').value=s.z;
  const stability=passageStability(s);
  $('#crossingStability').textContent=stability+'%';
  $('#crossingMeter').value=stability;
  $('#crossingMeter').setAttribute('data-level',stability<=GATE_LOSS?'low':stability<70?'mid':'high');
  $('#crossingResult').hidden=!arrived;
  $('#crossingExit').hidden=arrived;
  $('#crossingHint').hidden=arrived;
  const hazard=wave>0&&wave<=BREAKER_WARNING,fast=passageKnots(s)>=BREAKER_LIMIT;
  const failed=s.phase==='capsized';
  const feedback=$('#crossingFeedback');
  const showNotice=s.noticeTime>0||failed;
  const message=arrived?'':
    showNotice?s.notice:
    stability<100?(s.recovering?'Recovering  ·  +1 stability per second':'Hold ↓ below '+BREAKER_LIMIT+' kn to recover'):
    hazard?(fast?'Big waves at '+BREAKER_LIMIT+'+ kn  ·  −'+BREAKER_LOSS+' stability':'Speed below '+BREAKER_LIMIT+' kn'):
    gate?'Clear gate +'+GATE_GAIN+'  ·  Miss −'+GATE_LOSS:'';
  // The live region should only announce a new message once.
  if(feedback.textContent!==message)feedback.textContent=message;
  feedback.hidden=!message;
  feedback.setAttribute('data-tone',showNotice?(s.loss?'loss':'gain'):
    stability<100&&s.recovering?'gain':'guide');
  $('#crossingSpeed').setAttribute('data-speed',hazard&&!failed?(fast?'fast':'safe'):'');
  const offset=(gate?.x||0)-s.x;
  const course=Math.abs(offset)<9?'Hold course':offset<0?'← Steer left':'Steer right →';
  const hint=$('#crossingHint');
  hint.setAttribute('data-warning',hazard&&fast||failed?'yes':'no');
  hint.textContent=failed?'Capsized! Retrying…\n'+s.retryTip:
    s.phase==='intro'?'Steer between buoys\nSlow below '+BREAKER_LIMIT+' kn for big waves':
    hazard?'Big wave in '+Math.ceil(wave)+' m\n'+(fast?'Hold ↓ to slow below '+BREAKER_LIMIT+' kn':'Safe speed  ·  Keep holding ↓'):
    gate&&gate.z<BREAKERS[s.breaker]?course+'  ·  Gate '+(s.gate+1)+'/'+CHANNEL_GATES.length+'  ·  '+Math.ceil(gate.z-s.z-7)+' m':
    !gate?course+'  ·  Harbour lights':'← → Steer    ↑ Speed up    ↓ Slow down';
}

// The water, hazards and ship share one perspective projection. Positive z is
// towards the harbour. The last stretch lies inside the breakwater.
function crossingWave(s,x,z){
  const roughness=seaClamp((CROSSING_LENGTH-30-z)/110,0,1);
  const swell=Math.sin(z*.14+s.time*1.45+1.2*Math.sin(x*.08))+
    .52*Math.sin(x*.23+z*.19+s.time*1.9)+.28*Math.sin(x*.37-z*.42-s.time*2.6);
  const crest=BREAKERS.find(at=>Math.abs(at-z)<16);
  const breaker=crest===undefined?0:5.6*Math.cos((z-crest)*Math.PI/32)**4;
  return (.18+roughness*1.65)*swell+breaker;
}
function seaNoise(n){
  const v=Math.sin(n*127.1+311.7)*43758.5453;
  return v-Math.floor(v);
}
function seaGradient(y,end,colors){
  const g=ctx.createLinearGradient(0,y,0,end);
  if(!g)return colors[0];
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function seaLine(points,color,width){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function drawCrossing(){
  const s=ferryCrossing,w=WORLD.viewWidth,h=WORLD.viewHeight;
  const intro=s.phase==='intro'?(1-s.elapsed/2.6)**3:0;
  const pullback=s.flood?passageEase(s.elapsed,0,1.8):0;
  const f=Math.min(h*1.09,w*1.14),distance=39+intro*27+pullback*8;
  // Lift the chase camera with the stern as the bow dives over a crest.
  const dive=seaClamp((-s.pitch-.14)/.4,0,1)*(1-pullback);
  const horizon=h*(.347-intro*.48-dive*.13-.04*pullback)+s.pitch*9;
  const eye=(h*.39*29/f)+s.lift*.55+intro*36+dive*7;
  const project=(x,z,y=0)=>{
    const k=f/Math.max(1,z-s.z+distance);
    return [w/2+(x-s.x)*k,horizon+(eye-y)*k,k];
  };
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  drawPassageSky(s,w,h,horizon,f);
  ctx.fillStyle=seaGradient(horizon,h,['#ffdaaa','#78bac2','#23829a','#155375','#0b405e']);
  ctx.fillRect(0,horizon,w,h-horizon);
  drawSafeHarbour(s,project);
  drawPassageWater(s,project,w,h,horizon,distance,f);
  drawPassageFerry(s,project,distance,eye);
  if(s.phase==='arrived'){
    for(let i=0;i<100;i++){
      const x=seaNoise(i)*w,y=((seaNoise(i+70)+s.elapsed*.3)%1)*h;
      rect(x,y,3,5,['#ffd568','#fffcdc','#ff8466','#54eecc'][i%4]);
    }
  }
  ctx.restore();
}

function drawPassageSky(s,w,h,line,f){
  ctx.fillStyle=seaGradient(0,line,['#3478aa','#85cce0','#ffdfb1','#ff9d70']);
  ctx.fillRect(0,0,w,line+1);
  const sun=w*.29-s.x*.24,sy=line-f*.147;
  for(let i=7;i>0;i--)ellipse(sun,sy,f*(.049+i*.018),f*(.049+i*.018),'#fff3b71b');
  ellipse(sun,sy,f*.049,f*.049,'#ffffd7');
  // Layered cloud banks with warm lower rims.
  for(let i=0;i<14;i++){
    const x=(seaNoise(i+3)*w*1.3+s.time*.55)%(w*1.3)-w*.15;
    const y=line-f*(.09+seaNoise(i)*.21),r=f*(.025+.042*seaNoise(i+1));
    for(let j=0;j<6;j++){
      const u=x+r*(j-3)*.6,v=r*(.22+seaNoise(i*6+j)*.48);
      ellipse(u,y-v*.44,r*.74,v,'#fff3dc9c');
      ellipse(u,y-v*.25,r*.76,v*.78,'#e2e3ef');
    }
    ellipse(x,y+r*.12,r*2.5,r*.17,'#ffe0c3');
  }
  // Crags and snowfields recede into the warm haze above the waterline.
  for(let layer=0;layer<3;layer++){
    const step=f*(.095+layer*.034),base=line+layer*.9;
    const center=w/2-s.x*(.12+layer*.15);
    for(let i=-Math.ceil(w/step);i<=Math.ceil(w/step);i++){
      const seed=i+layer*40,x=center+(i+.24*seaNoise(seed))*step;
      const height=f*(.048+.163*seaNoise(seed+5))*Math.min(1,Math.abs(x-center)/(.31*f)+.19)*(1-layer*.27);
      const y=base-height,b=step*(1+seaNoise(seed+1)*.89);
      const ridge=[[x-b,base],[x-.71*b,base-height*.28],[x-.55*b,y+height*.56],
        [x-.37*b,y+height*.49],[x,y],[x+.25*b,y+height*.29],[x+.31*b,y+height*.25],[x+.62*b,y+height*.63],[x+b,base]];
      polygon(ridge,['#a58da1','#676c8c','#284f69'][layer]);
      polygon([...ridge.slice(0,5),[x-b*.11,y+height*.43],[x-.4*b,base]],
        ['#ffc9ab','#c2989a','#45738a'][layer]);
      if(layer<2&&height>f*.1)polygon([[x-.36*b,y+height*.48],...ridge.slice(4,7),
        [x+.46*b,y+height*.44],[x+.21*b,y+height*.32],[x+.12*b,y+height*.37],
        [x,y+height*.18],[x-.22*b,y+height*.41],[x-.19*b,y+height*.29]],'#ffeed9');
    }
  }
  for(let i=0;i<7;i++){
    const x=w*.72+Math.sin(i*12)*f*.11-s.time*.55,y=line-f*(.23+.04*Math.cos(i));
    const flap=Math.sin(s.time*4+i)*2;
    seaLine([[x-4,y-1-flap],[x-2,y-1],[x,y+1],[x+2,y-1],[x+4,y-1-flap]],'#26405c',.95);
  }
}

function drawSafeHarbour(s,project){
  // The two beacon towers frame the navigable gap. A village sits farther up the inlet.
  const [cx,base,k]=project(0,CROSSING_LENGTH+110);
  ctx.save();ctx.translate(cx,base);ctx.scale(k,k);
  polygon([[-230,2],[-195,-32],[-107,-45],[-32,-17],[34,-22],[126,-53],[240,2]],'#32616a');
  for(let i=-29;i<=29;i++){
    const x=i*6,y=-Math.abs(i)*.5,r=10+seaNoise(i)*19;
    polygon([[x-8,y],[x,y-r],[x+8,y]],'#163e4b');
  }
  rect(-150,-6,300,7,'#9d7154');
  for(let i=-7;i<=7;i++){
    const x=i*19,r=9+8*seaNoise(i);
    rect(x-8,-r,16,r,'#ffe1ab');
    polygon([[x-10,-r],[x,-r-8],[x+10,-r]],i%3?'#b14839':'#29465d');
    seaLine([[x-10,-r],[x,-r-8],[x+10,-r]],'#f4fdff',2);
    for(const dx of [-5,2])rect(x+dx,-r+3,3,5,'#ffbe63');
  }
  ctx.restore();
  for(const side of [-1,1]){
    const [x,y,scale]=project(22*side,CROSSING_LENGTH+13);
    ctx.save();ctx.translate(x,y);ctx.scale(scale*side,scale);
    polygon([[-4,1],[0,-3],[120,-4],[210,2]],'#35495a');
    for(let i=0;i<27;i++){
      const u=6+i*4,r=seaNoise(i*side)*4+2;
      polygon([[u-4,0],[u-3,-r],[u+1,-r-1],[u+6,0]],'#526774');
    }
    const color=side===1?'#c84632':'#088c7c';
    polygon([[-3,-2],[-1.5,-18],[1.5,-18],[3,-2]],'#ffffe0');
    for(const v of [6,12])rect(-2.3,-v-3,4.6,3,color);
    rect(-2.7,-19,5.4,2,'#153345');rect(-1.7,-22,3.4,3,'#ffeb87');
    polygon([[-3,-22],[0,-25],[3,-22]],color);
    ctx.restore();
    const pulse=.5+.5*Math.sin(s.time*3);
    ellipse(x,y-scale*20,5+pulse*4,5+pulse*4,'#fff29840');
    ellipse(x,y-scale*20,1.6+pulse,1.6+pulse,'#fffbd2');
  }
}

function drawPassageWater(s,project,w,h,line,distance,f){
  // Paint far to near, interleaving buoys with the swells that obscure their bases.
  const far=Math.min(CROSSING_LENGTH+12,s.z+335);
  let z=Math.floor(far/7)*7;
  while(z>s.z-distance+4){
    const depth=z-s.z+distance;
    const step=depth>160?7:depth>90?3.5:depth>55?1.75:.875;
    z-=step;
    const width=(w+.1*f)*depth/f;
    const points=[],count=54;
    const breaker=BREAKERS.some(at=>Math.abs(at-z)<4);
    for(let j=0;j<=count;j++){
      const x=s.x+width*(j/count-.5),y=crossingWave(s,x,z);
      points.push(project(x,z,y));
    }
    // The nearer strips cover the bottom of each band. Limit overdraw on phones.
    const bottom=Math.min(h+10,Math.max(...points.map(p=>p[1]))+12+step*15);
    const avg=points[count/2][1],light=seaClamp((avg-line)/(h-line),0,1);
    const shade=Math.sin(z*.14+s.time*1.45+.6);
    const palette=light<.13?['#539cb0','#79c6ce','#9fd9d4']:light<.36?
      ['#17587b','#257e99','#39aeb9']:['#0b385d','#105477','#187f93'];
    const tone=shade<-.28?0:shade<.5?1:2;
    polygon([...points,[w*1.1,bottom],[-w*.1,bottom]],breaker?'#46cacc':palette[tone]);
    if(breaker)seaLine(points,'#e3fffa',Math.min(6,.4+points[0][2]*.22));
    const row=Math.floor(z*2);
    for(let j=1;j<count;j++){
      const [px,py,k]=points[j],noise=seaNoise(row*61+j);
      const x=px+(noise-.5)*k*width/count,y=py+seaNoise(j+row)*k*.2;
      const gold=Math.abs(x/w-.29+s.x*.24/w)<.08*noise+.015;
      const foam=breaker||shade>.54&&noise>.72;
      if(!gold&&!foam&&noise<.86)continue;
      const len=(.12+seaNoise(row+j*3)*.94)*width/count*k;
      const c=foam?'#e1fffa':gold?'#ffdda1':noise>.93?'#9ce6e4ad':'#083f6180';
      const thick=Math.min(5,.25+k*(breaker?.45:foam?.13:.071)*noise);
      const tilt=(points[j+1][1]-points[j-1][1])*.19;
      seaLine([[x-len*.6,y-tilt],[x,y-thick*.4],[x+len*.54,y+tilt]],c,thick);
      if(foam&&noise>.84)ellipse(x+len*.4,y-thick*1.7,thick*.47,thick*.47,'#ffffffcf');
    }
    for(const gate of CHANNEL_GATES)if(gate.z>=z&&gate.z<z+step)drawPassageGate(s,gate,project);
  }
}

function drawPassageGate(s,gate,project){
  // Paired lights flash together. The green can and red cone match the sides
  // of the harbour entrance, with distinct silhouettes in the distance.
  const pulse=Math.max(0,Math.cos(s.time*4+gate.z))**6;
  for(const side of [-1,1]){
    const u=gate.x+side*BUOY_OFFSET;
    const [x,y,k]=project(u,gate.z,crossingWave(s,u,gate.z));
    if(x<-4*k||x>WORLD.viewWidth+4*k)continue;
    const red=side>0,paint=red?'#ff4934':'#16de89',shade=red?'#b6202c':'#007e61';
    const rim='#112f40',white='#fffbdc';
    const slope=(crossingWave(s,u-2,gate.z)-crossingWave(s,u+2,gate.z))/4;
    ctx.save();ctx.translate(x,y);ctx.scale(k/10,k/10);
    ellipse(0,1,29,5,'#e5ffff');
    ellipse(0,1,25,3,'#58c5c9');
    ctx.rotate(seaClamp(slope*.42,-.19,.19));
    // Rubber skirt, bevelled float, reflective band and tapered support.
    ellipse(0,-3,22,6,rim);
    polygon([[-22,-6],[-16,-18],[16,-18],[22,-6],[18,-3],[-18,-3]],paint);
    polygon([[9,-18],[16,-18],[22,-6],[18,-3],[12,-3]],shade);
    ellipse(0,-17,16,3,shade);
    polygon([[-12,-17],[-7,-53],[7,-53],[12,-17]],shade);
    polygon([[-12,-17],[-7,-53],[2,-53],[4,-17]],paint);
    polygon([[-11,-26],[-10,-35],[10,-35],[11,-26]],white);
    rect(-15,-51,30,4,rim);
    if(red){
      polygon([[-15,-51],[0,-80],[15,-51]],shade);
      polygon([[-15,-51],[0,-80],[6,-51]],paint);
    }else{
      rect(-12,-75,24,24,paint);
      rect(5,-75,7,24,shade);
      rect(-12,-76,24,3,shade);
    }
    rect(-6,-81,12,5,rim);
    ellipse(0,-85,6,6,paint);
    ctx.globalAlpha=.15+.5*pulse;
    ellipse(0,-85,12+7*pulse,12+7*pulse,paint);
    ctx.globalAlpha=1;
    ellipse(0,-85,3+2*pulse,3+2*pulse,white);
    ctx.restore();
  }
}

// Stations run from bow to stern, with the half-beam measured at the chine.
const PASSAGE_EDGE=[[11,0],[8,2.5],[3,4.8],[-10,4.4]];
// Deadrise increases from 16° at the transom to 34° amidships and 45°
// near the bow. Intermediate sections twist the panels without moving the chines.
function passageDeadrise(z){
  return Math.tan((z<=3?16+18*(z+10)/13:34+11*(z-3)/5)*Math.PI/180);
}
const PASSAGE_BOTTOM=PASSAGE_EDGE.flatMap(([z,width],i)=>{
  if(!i)return [[z,width]];
  const [prev,beam]=PASSAGE_EDGE[i-1],steps=Math.ceil((prev-z)/2);
  return Array.from({length:steps},(_,j)=>{
    const t=(j+1)/steps;
    return [prev+(z-prev)*t,beam+(width-beam)*t];
  });
});
// The wash under the hull follows a damped version of the open-water swell.
function passageWash(s,x,z){
  return s.flood?s.flood.level+s.flood.slope*(z-s.z):.5*crossingWave(s,x,z);
}
function passageSection([z,width],side){
  return {chine:[side*width,z,0],keel:[0,z,-width*passageDeadrise(z)]};
}
const PASSAGE_DECK=[...PASSAGE_EDGE.slice().reverse().map(([z,x])=>[x,z]),
  ...PASSAGE_EDGE.slice(1).map(([z,x])=>[-x,z])];

function passageEase(t,start,end){
  const u=seaClamp((t-start)/(end-start),0,1);
  return u*u*(3-2*u);
}

function passagePose(s){
  let {roll,pitch,lift}=s;
  if(s.flood){
    // The lower rail dips, briefly rights itself, then goes under. As the
    // bow fills, the hull loses buoyancy and the stern rises before following.
    const t=s.elapsed,settle=passageEase(t,0,1.6);
    const heel=.52*passageEase(t,0,.8)-.13*passageEase(t,.8,1.2)
      +1.36*passageEase(t,1.1,2.55)-.12*passageEase(t,2.55,3.1);
    roll=roll*(1-.85*settle)+s.flood.side*heel;
    pitch=pitch*(1-.87*settle)-.43*passageEase(t,.55,2.85);
    lift+=(s.flood.level-lift-.8)*settle-1.5*Math.max(0,t-1.25)**2;
  }
  const yaw=s.course*.45,cy=Math.cos(yaw),sy=Math.sin(yaw);
  const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
  // Use the same rigid transform for the mesh and the water-contact samples.
  function world(x,z,y){
    const beam=x*cr-y*sr,up=y*cr+x*sr,along=z*cp-up*sp;
    // Preserve the damped pitch in running seas. During the roll use the
    // full lever arm so the raised stern retains its shape.
    return [s.x+beam*cy+along*sy,s.z+along*cy-beam*sy,lift+(s.flood?z:along)*sp+up*cp];
  }
  function camera(distance,eye){
    const beam=distance*sy,up=distance*cy*sp+(eye-lift)*cp;
    return {x:beam*cr+up*sr,y:up*cr-beam*sr,z:-distance*cy*cp+(eye-lift)*sp};
  }
  function clearance(vertex){
    const [x,z,y]=world(...vertex);
    return y-passageWash(s,x,z);
  }
  return {world,camera,cy,sy,roll,pitch,clearance};
}

// Sample the deck edges, cabin roof and transom as they enter the water.
// Each impact leaves a patch of aerated water behind as the ferry drifts.
const CAPSIZE_CONTACTS=[
  ...PASSAGE_DECK.map(([x,z])=>[x,z,2]),
  ...[-1,1].flatMap(side=>[
    [4.5*side,-4,2],[4*side,6,7.36],[4*side,1,7.36],[4*side,-4,7.36],
    [4.4*side,-10,0],[2.54*side,-11,2.9]
  ]),
  [0,2,10.76],[0,-10,2],[0,-10,-1.26]
];
function advanceCapsizeWash(s,dt){
  if(!dt)return;
  const flood=s.flood,pose=passagePose(s);
  flood.splashes=flood.splashes.filter(p=>s.time-p.birth<1.6);
  CAPSIZE_CONTACTS.forEach((vertex,i)=>{
    const before=flood.heights[i],height=pose.clearance(vertex);
    flood.heights[i]=height;
    if(before>0&&height<=0){
      const [x,z]=pose.world(...vertex);
      flood.splashes.push({x,z,birth:s.time,seed:i*37,force:seaClamp((before-height)/dt/9,.3,1)});
    }
  });
}

function drawCapsizeWash(s,project,near){
  for(const p of s.flood.splashes){
    if((p.z<s.z-3)!==near)continue;
    const age=s.time-p.birth,fade=1-age/1.6;
    for(let j=0;j<24;j++){
      const seed=p.seed+j,angle=j*2.4,spread=seaNoise(seed);
      const reach=(.35+age*(2+3*p.force))*(.35+spread);
      const x=p.x+Math.cos(angle)*reach,z=p.z+Math.sin(angle)*reach;
      const rise=Math.max(0,age*((2+seaNoise(seed+41)*5)*p.force-7*age));
      const y=passageWash(s,x,z)+.12*Math.sin(s.time*8+seed);
      const [px,py,k]=project(x,z,y+rise);
      const r=k*(.12+.21*spread)*(.55+.45*fade);
      ctx.globalAlpha=.9*fade;
      if(rise>0){
        ellipse(px,py,r*.64,r,'#eaffff');
      }else{
        ellipse(px,py,r*2.4,r*.7,j%3?'#a4fcfa':'#ffffff');
        if(j%4===0)ellipse(px,py,r*1.45,r*.4,'#25899b');
      }
    }
  }
  ctx.globalAlpha=1;
}

// Find the first immersed point on each side, interpolating between stations.
// Compare the same station across frames so a descending bow hits harder than
// one rising through the same pitch. A dry rail throws no new water.
function passageContact(s,pose,side,previous,dt){
  const depths=[];
  let contact=null;
  for(let z=10;z>=-10;z--){
    const station=10-z;
    const [x,along,y]=pose.world(side*boatSprayHullWidth(PASSAGE_EDGE,z),z,0);
    const depth=crossingWave(s,x,along)-y;
    depths.push(depth);
    if(contact||depth<0)continue;
    const fraction=station?depth/(depth-depths[station-1]):0;
    const at=z+fraction;
    const [wx,wz]=pose.world(side*boatSprayHullWidth(PASSAGE_EDGE,at),at,0);
    const closing=previous&&dt>0?(depth-previous[station])/dt:0;
    const impact=seaClamp(closing/12,0,1)*seaClamp((at+1)/9,0,1);
    contact={at,x:wx,z:wz,y:crossingWave(s,wx,wz),impact};
  }
  return {depths,contact};
}

function advancePassageSpray(s,dt){
  if(dt<=0)return;
  const pose=passagePose(s);
  s.spray=s.spray.filter(p=>s.time-p.birth<.85);
  if(s.phase!=='sailing')return;
  const frame=Math.floor(s.time*50);
  for(const side of [-1,1]){
    const sample=passageContact(s,pose,side,s.rails[side]?.depths,dt);
    s.rails[side]=sample;
    const hit=sample.contact;
    if(!hit)continue;
    // World-space packets keep travelling across the water after the hull
    // pitches away. Keep the launch shallow even at the peak of an impact.
    const speed=s.speed/21,force=.27+speed*.56+hit.impact;
    for(let i=Math.max(frame-1,Math.floor((s.time-dt)*50)+1);i<=frame;i++){
      const seed=i*side*31;
      const out=side*(9+force*8),forward=-s.speed*.16;
      s.spray.push({...hit,birth:i/50,seed,force,
        vx:out*pose.cy+forward*pose.sy,vz:forward*pose.cy-out*pose.sy,
        vy:2.4+force*3.4});
    }
  }
}

function drawPassageSpray(s,project){
  for(const p of s.spray){
    const age=s.time-p.birth,fade=1-age/.85;
    const count=6+Math.floor(5*p.force);
    for(let i=0;i<count;i++){
      const seed=p.seed+3*i,spread=.35+.84*seaNoise(seed);
      const vx=p.vx*spread,vz=p.vz*spread-6*seaNoise(seed+1);
      const vy=p.vy*(.55+.56*seaNoise(seed+2));
      const x=p.x+vx*age,z=p.z+vz*age;
      const water=crossingWave(s,x,z);
      const height=p.y+vy*age-4.905*age*age;
      const [px,py,k]=project(x,z,Math.max(height,water));
      const size=k*(.13+.14*p.force)*(.5+fade*.5);
      if(height<=water){
        ctx.globalAlpha=fade*.72;
        ellipse(px,py,size*2.4,size*.65,'#c5fffa');
      }else{
        const tail=Math.max(0,age-.029);
        const from=project(p.x+vx*tail,p.z+vz*tail,p.y+vy*tail-4.905*tail*tail);
        ctx.globalAlpha=fade**.72;
        seaLine([from,[px,py]],i%3?'#f3ffff':'#9feef4',size);
        if(i%2)ellipse(px,py,size*.97,size*.74,'#edfffa');
      }
    }
  }
  ctx.globalAlpha=1;
}

// Only wetted, camera-facing parts of the hull carry a fringe of whitewater.
// Keep it low on the shell even when the ferry drives into a tall breaker.
function drawPassageWaterline(s,pose,view,project){
  if(s.phase!=='sailing'||view.y<0)return;
  for(let i=0;i<PASSAGE_DECK.length;i++){
    const a=PASSAGE_DECK[i],b=PASSAGE_DECK[(i+1)%PASSAGE_DECK.length];
    if(!passagePanelVisible(a,b,view))continue;
    const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*4);
    for(let j=0;j<=count;j++){
      const u=j/count,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;
      const [wx,wz,wy]=pose.world(x,z,0);
      const depth=passageWash(s,wx,wz)-wy;
      if(depth<=0)continue;
      const foam=Math.min(1,depth*2);
      const churn=Math.sin(j*11+s.time*14);
      const [px,py,k]=project(...pose.world(x,z,.12*churn-.06));
      const r=k*foam*(.21+.12*churn);
      ellipse(px,py,r*1.75,r*.72,j%3?'#f4fff3df':'#a2f5f6e0');
    }
  }
}

function passagePanelVisible(a,b,view){
  return (b[0]-a[0])*(view.z-a[1])<(b[1]-a[1])*(view.x-a[0]);
}

// Cut adjacent panels at the same waterline as the keel enters the wash.
function passageDryPanel(corners,clearance){
  const dry=[],waterline=[];
  let a=corners.at(-1),da=clearance(a);
  for(const b of corners){
    const db=clearance(b);
    if((da>0)!==(db>0)){
      const cut=a.map((v,i)=>v+(b[i]-v)*da/(da-db));
      dry.push(cut);waterline.push(cut);
    }
    if(db>0)dry.push(b);
    a=b;da=db;
  }
  return {dry,waterline};
}

function drawPassageBottom(view,panel){
  // The chine and keel no longer define a single plane. Test the two
  // triangles of each strip separately, sharing the diagonal from bow chine
  // to aft keel. Paint them together when both face the camera.
  for(let i=1;i<PASSAGE_BOTTOM.length;i++){
    const bow=PASSAGE_BOTTOM[i-1],aft=PASSAGE_BOTTOM[i];
    const t=(view.z-aft[0])/(bow[0]-aft[0]);
    const width=aft[1]+(bow[1]-aft[1])*t;
    for(const side of [-1,1]){
      const a=passageSection(bow,side),b=passageSection(aft,side);
      const keel=b.keel[2]+(a.keel[2]-b.keel[2])*t;
      const outer=view.y<passageDeadrise(aft[0])*(side*view.x-width);
      const inner=view.y<keel+passageDeadrise(bow[0])*side*view.x;
      if(!outer&&!inner)continue;
      const corners=[a.chine];
      if(outer)corners.push(b.chine);
      corners.push(b.keel);
      if(inner)corners.push(a.keel);
      panel(corners,side<0?'#102e41':'#0a2337');
    }
  }
  // Close the stern between the chines and keel below the outboards.
  const stern=PASSAGE_EDGE.at(-1);
  for(const side of [-1,1]){
    const {chine,keel}=passageSection(stern,side);
    panel([[0,stern[0],0],chine,keel],side<0?'#18415a':'#14364e');
  }
}

// Both motors steer about fixed transom pins. Geometry and prop wash share
// the same shaft position, even when one leg clears the water in a roll.
const PASSAGE_PROP_RADIUS=.54;
function passageOutboard(s,pose,side){
  const mount=side*2.54,angle=s.rudder*.48,c=Math.cos(angle),sn=Math.sin(angle);
  const local=(x,z,y)=>[mount+x*c-z*sn,-10.32+z*c+x*sn,y];
  const hub=local(0,-1.55,-1.16);
  const [x,z,y]=pose.world(...hub);
  const [ax,az]=pose.world(...local(0,-2.55,-1.16));
  const immersion=passageWash(s,x,z)-y;
  const grip=seaClamp(.5+immersion/(2*PASSAGE_PROP_RADIUS),0,1);
  return {side,mount,local,hub,x,z,immersion,grip,dx:ax-x,dz:az-z};
}

function passageSteeringGrip(s){
  const pose=passagePose(s);
  return (passageOutboard(s,pose,-1).grip+passageOutboard(s,pose,1).grip)/2;
}

function advancePassageOutboards(s,dt){
  if(dt<=0)return;
  const running=s.phase==='sailing'||s.phase==='intro';
  if(running)s.propAngle=(s.propAngle+dt*(5+s.speed))%(2*Math.PI);
  while(s.wake.length&&s.time-s.wake[0].time>1.2)s.wake.shift();
  if(!running||s.wake.length&&s.time-s.wake.at(-1).time<.025)return;
  const pose=passagePose(s);
  for(const side of [-1,1]){
    const {x,z,dx,dz,grip}=passageOutboard(s,pose,side);
    if(!grip)continue;
    const power=s.speed/21*grip;
    s.wake.push({x,z,dx,dz,side,power,time:s.time});
  }
}

function drawPassagePropWash(s,project){
  for(const w of s.wake){
    const age=(s.time-w.time)/1.2,fade=1-age;
    const trail=age*(3+w.power*4);
    for(let i=0;i<7;i++){
      const seed=w.time*317+i*w.side;
      const across=(seaNoise(seed)-.5)*(1.12+age*3)+age*w.side*2;
      const along=trail+seaNoise(seed+7);
      const x=w.x+w.dx*along-w.dz*across,z=w.z+w.dz*along+w.dx*across;
      const [px,py,k]=project(x,z,passageWash(s,x,z));
      const size=k*(.16+seaNoise(seed+14)*.36+age*.24)*Math.sqrt(w.power);
      ctx.globalAlpha=fade*.86;
      ellipse(px,py,size*1.5,size*.67,i%3?'#aff8ef':'#f6fffb');
    }
  }
  ctx.globalAlpha=1;
}

function drawPassageOutboard(s,pose,motor,point,face,line){
  const {side,mount,local,hub,immersion}=motor;
  const stroke=(a,b,color,width)=>line(local(...a),local(...b),color,width);
  // Stainless transom clamps and trim cylinders stay fixed to the stern.
  for(const sign of [-1,1]){
    const x=mount+sign*.44;
    line([x,-10,1.98],[x,-10.28,.54],'#142939',.26);
    line([x,-10.13,1.97],[x,-10.39,1.38],'#97b1b7',.15);
    line([x,-10.25,.61],local(sign*.25,-.82,1.08),'#668490',.17);
  }
  line([mount-.65,-10.3,1.65],[mount+.65,-10.3,1.65],'#c5d9d7',.14);

  // Clip the tapered gearcase, skeg and spinning blades at the moving wash.
  function wetFace(vertices,color){
    const {dry}=passageDryPanel(vertices.map(v=>local(...v)),pose.clearance);
    if(dry.length>=3)face(dry,color);
  }
  for(const sign of [-1,1]){
    wetFace([[0,-.35,-1.15],[sign*.17,-1.24,-1.15],[sign*.42,-1.54,.97],[sign*.44,-.42,.97]],'#263e4d');
    wetFace([[0,-1.51,-1.16],[sign*.17,-1.24,-1.15],[sign*.42,-1.54,.97],[0,-1.72,.95]],sign<0?'#526c79':'#1b303f');
  }
  wetFace([[-.49,-1.68,-.47],[.49,-1.68,-.47],[.36,-.79,-.47],[-.36,-.79,-.47]],'#526e7d');
  wetFace([[-.49,-1.68,-.47],[.49,-1.68,-.47],[.44,-1.68,-.54],[-.44,-1.68,-.54]],'#a3bdc4');
  wetFace([[-.16,-1.25,-1.16],[0,-1.48,-1.91],[.16,-1.25,-1.16]],'#172e3e');
  if(immersion<PASSAGE_PROP_RADIUS){
    for(let j=0;j<3;j++){
      const angle=s.propAngle*side+j*2*Math.PI/3;
      const blade=(radius,twist)=>[Math.cos(angle+twist*side)*radius,-1.56,hub[2]+Math.sin(angle+twist*side)*radius];
      const tip=blade(PASSAGE_PROP_RADIUS,.28);
      wetFace([blade(.09,-.42),blade(.34,-.39),blade(.49,-.12),tip,
        blade(.51,.55),blade(.37,.75),blade(.09,.48)],'#91abb7');
      wetFace([blade(.12,-.22),blade(.34,-.39),blade(.49,-.12),tip,blade(.35,.15)],'#edf6ed');
    }
    if(immersion<0){
      const [x,y,k]=point(...hub);
      characterEllipse(x,y,k*.19,k*.19,'#667f8d');
      characterEllipse(x,y,k*.11,k*.11,'#162c3b');
    }
  }
  // Bevelled rings form a rounded cowl with a sloping brow and a narrower
  // lower pan. Projected winding keeps the hidden side out of the rear view.
  function ring(y,w,rear,front){
    return [[-.68*w,rear],[.68*w,rear],[w,rear+.3],[w,front-.29],
      [.63*w,front],[-.63*w,front],[-w,front-.29],[-w,rear+.3]].map(([x,z])=>local(x,z,y));
  }
  function surface(vertices,color){
    const dry=s.flood?passageDryPanel(vertices,pose.clearance).dry:vertices;
    if(dry.length<3)return false;
    const points=dry.map(p=>point(...p));
    const area=points.reduce((sum,[x,y],i)=>{
      const next=points[(i+1)%points.length];
      return sum+x*next[1]-y*next[0];
    },0);
    if(area>=0)return false;
    polygon(points,color);
    return true;
  }
  function band(a,b,paint){
    for(let j=0;j<a.length;j++){
      const next=(j+1)%a.length;
      surface([a[j],a[next],b[next],b[j]],typeof paint==='string'?paint:paint[j]);
    }
  }
  const pan=ring(.74,.57,-1.73,-.38),rim=ring(1.02,.83,-2,-.21);
  const seam=ring(1.12,.85,-2.02,-.2),shoulder=ring(2.36,.88,-2,-.15);
  const lid=ring(2.78,.76,-1.82,-.2),top=ring(2.94,.56,-1.56,-.4);
  surface(pan.slice().reverse(),'#102230');
  band(pan,rim,'#243946');
  band(rim,seam,'#091925');
  band(seam,shoulder,['#162936','#263e4a','#182a38','#102335','#172d3d','#304e5c','#294859','#476575']);
  band(shoulder,lid,['#304c5b','#435e6b','#2d4352','#213945','#344f5e','#66828a','#6f8990','#829ca4']);
  band(lid,top,'#587684');
  if(surface(top,'#405e6c')){
    stroke([-.37,-1.51,2.96],[-.44,-.64,2.96],'#a6c5c9',.073);
    stroke([.37,-1.51,2.96],[.44,-.64,2.96],'#263e4a',.073);
  }
  // Recessed rear air intake, horizontal louvers and a swept silver accent.
  const rear=(x,y)=>[x,-2.02+Math.max(0,y-2.36)*.43,y];
  const intake=[rear(-.5,2.13),rear(.5,2.13),rear(.42,2.64),rear(-.42,2.64)];
  if(surface(intake.map(v=>local(...v)),'#091925')){
    for(const y of [2.25,2.41,2.56])stroke(rear(-.37,y),rear(.37,y),'#627e8a',.055);
  }
  for(const sign of [-1,1]){
    stroke(rear(0,1.54),rear(sign*.51,1.76),'#e3eeed',.13);
    stroke(rear(0,1.32),rear(sign*.44,1.49),'#ff603b',.075);
    const flank=(z,y)=>local(sign*.88,z,y);
    const stripe=[flank(-1.69,1.77),flank(-.5,2.23),flank(-.5,2.28),flank(-1.69,1.96)];
    surface(sign>0?stripe:stripe.reverse(),'#c1d9da');
  }
}

function drawPassageFerry(s,project,distance,eye){
  const pose=passagePose(s),view=pose.camera(distance,eye);
  const point=(x,z,y)=>project(...pose.world(x,z,y));
  const paint=(corners,color)=>polygon(corners.map(p=>point(...p)),color);
  function exposed(vertices,color){
    const {dry,waterline}=passageDryPanel(vertices,pose.clearance);
    if(dry.length>=3)paint(dry,color);
    // Draw contact foam now so the nearer hull masks it during a bank.
    if(waterline.length!==2)return;
    const [a,b]=waterline;
    const count=Math.ceil(Math.hypot(...a.map((v,i)=>v-b[i]))*5);
    for(let i=0;i<count;i++){
      const [x,y,k]=point(...a.map((v,j)=>v+(b[j]-v)*i/count));
      const r=k*(.17+.09*Math.sin(i*7+s.time*13));
      ellipse(x,y,r*1.7,r*.74,i%3?'#c8fff6d9':'#8fe3f0ba');
    }
  }
  const face=s.flood?exposed:paint;
  function line(a,b,color,width){
    if(s.flood){
      const da=pose.clearance(a),db=pose.clearance(b);
      if(da<=0&&db<=0)return;
      if(da<=0||db<=0){
        const cut=a.map((v,i)=>v+(b[i]-v)*da/(da-db));
        if(da<=0)a=cut;else b=cut;
      }
    }
    const start=point(...a);
    seaLine([start,point(...b)],color,width*start[2]);
  }
  const box=(left,right,a,b,base,top,front,side,lid)=>{
    for(const x of [left,right])if(x===left?view.x<left:view.x>right)face([[x,a,base],[x,b,base],[x,b,top],[x,a,top]],side);
    face([[left,a,base],[right,a,base],[right,a,top],[left,a,top]],front);
    if(view.y>top)face([[left,a,top],[right,a,top],[right,b,top],[left,b,top]],lid);
    if(view.y<base)face([[left,a,base],[right,a,base],[right,b,base],[left,b,base]],side);
  };
  drawPassagePropWash(s,project);
  drawPassageSpray(s,project);
  if(s.flood)drawCapsizeWash(s,project,false);
  const deck=PASSAGE_DECK;
  function drawShell(){
    // A closed bottom and only outward-facing panels. The visible transom
    // must occlude fittings farther forward when looking up at the hull.
    drawPassageBottom(view,exposed);
    for(let i=0;i<deck.length;i++){
      const a=deck[i],b=deck[(i+1)%deck.length];
      if(!passagePanelVisible(a,b,view))continue;
      const panel=(lo,hi,c)=>face([[...a,lo],[...b,lo],[...b,hi],[...a,hi]],c);
      panel(0,2,a[1]===b[1]?'#20516a':'#143750');
      panel(.4,.65,'#df5039');
      panel(1.65,2,'#fff5ce');
    }
  }
  if(view.y>2){
    drawShell();
    face(deck.map(p=>[...p,2]),'#f3bf75');
    for(let z=-9;z<10;z++){
      const width=boatSprayHullWidth(PASSAGE_EDGE,z)-.15;
      line([-width,z,2],[width,z,2],'#cc8848',.052);
    }
  }
  const rail=side=>{
    const x=side*4.22;
    for(let j=-10;j<=4;j+=2)line([x,j,2],[x,j,3.12],'#fff9da',.12);
    line([x,-10,3.12],[x,4,3.12],'#fff9da',.16);
  };
  for(const side of [-1,1])if(side*view.x<=4.22)rail(side);
  function cabin(){
    box(-3.5,3.5,-3.6,6,2,6.8,'#fff1cb','#c89c6b','#fff6cc');
    box(-3.6,3.6,-3.7,6,3.5,6.3,'#253c50','#194656','#284459');
    for(let i=-2;i<=2;i++){
      const x=i*1.37;
      face([[x-.56,-3.72,3.77],[x+.56,-3.72,3.77],[x+.56,-3.72,6],[x-.56,-3.72,6]],'#5096a8');
      face([[x-.56,-3.72,4.24],[x+.5,-3.72,6],[x-.56,-3.72,6]],'#a1dcda');
    }
    for(const side of [-1,1]){
      if(side*view.x<=3.61)continue;
      for(let i=0;i<5;i++){
        const x=side*3.61,z=i*1.88-3.45;
        face([[x,z,4],[x,z+1.54,4],[x,z+1.54,6],[x,z,6]],'#508396');
      }
    }
  }
  function roof(){
    box(-4,4,-4.2,6.3,6.6,7.36,'#ad3629','#8a3027','#ee6746');
    line([-4,-4.2,7.36],[4,-4.2,7.36],'#ffb06a',.12);
  }
  function stackAndFlag(){
    box(-.97,.97,1,3,7.36,10.5,'#20394c','#122c3f','#427083');
    box(-1,1,.98,3,8.35,9.5,'#ef573b','#b23c2f','#ec7755');
    box(-1.15,1.15,.89,3.12,10.3,10.76,'#142537','#223545','#546472');
    const smoke=s.flood?1-passageEase(s.elapsed,0,.7):1;
    for(let i=0;smoke>0&&i<9;i++){
      const a=(i/9+s.time*.48)%1,[x,y,k]=point(-a*a*3,2-a*8,10.7+a*4);
      ctx.globalAlpha=smoke*.38*(1-a);ellipse(x,y,k*(.5+a),k*(.56+a),'#fff8d9');
    }
    ctx.globalAlpha=1;
    line([-2.65,1,7.36],[-2.65,1,11.6],'#fff6cb',.14);
    const flutter=.29*Math.sin(s.time*10);
    face([[-2.65,1,11.6],[-2.65,1,10.2],[-4.9,-.3,10.2+flutter],[-4.9,-.3,11.6+flutter]],'#795798');
    face([[-3.75,.2,11.36],[-3.25,.2,10.9],[-3.75,.2,10.44],[-4.25,.2,10.9]],'#ffcd5b');
  }
  if(view.y<=7.36)stackAndFlag();
  if(view.y<6.6)roof();
  cabin();
  if(view.y>=6.6)roof();
  if(view.y>7.36)stackAndFlag();
  for(const side of [-1,1]){
    const cx=side*2.54;
    for(let i=0;i<16;i++){
      const ring=j=>[cx+.71*Math.cos(j*Math.PI/8),-3.94,3+.71*Math.sin(j*Math.PI/8)];
      line(ring(i),ring(i+1),i%4?'#ef502d':'#fffefa',.3);
    }
  }
  drawPassageCaptain(s,view,point,line,face,s.flood&&pose.clearance);
  // Split the aft rail at the centre so the driver's stance stays readable.
  for(const side of [-1,1]){
    for(const x of [1.58,2.91,4.22])line([x*side,-10,2],[x*side,-10,3.12],'#ffefc9',.12);
    line([side*1.58,-10,3.12],[side*4.25,-10,3.12],'#fffbe2',.19);
  }
  for(const side of [-1,1])if(side*view.x>4.22)rail(side);
  if(view.y<=2)drawShell();
  drawPassageWaterline(s,pose,view,project);
  // The steering tie bar travels with the two swivel arms.
  const port=passageOutboard(s,pose,-1),starboard=passageOutboard(s,pose,1);
  const left=port.local(0,-.87,1.24),right=starboard.local(0,-.87,1.24);
  line(left,right,'#102333',.19);
  line(left,right,'#a4c2c8',.085);
  line(left,[left[0]+1.43,left[1],left[2]],'#344e5b',.24);
  drawPassageOutboard(s,pose,port,point,face,line);
  drawPassageOutboard(s,pose,starboard,point,face,line);
  if(s.flood)drawCapsizeWash(s,project,true);
}

// Counter the slope in the ferry's local frame. The rider takes a moment to
// transfer weight, compresses on a landing, then straightens more slowly.
function advancePassageCaptain(s,dt){
  const b=s.balance;
  const impact=s.phase==='sailing'?Math.max(s.rails[-1]?.contact?.impact||0,s.rails[1]?.contact?.impact||0):0;
  const response=1-Math.exp(-dt*7);
  const {roll,pitch}=s.flood?passagePose(s):s;
  b.bank+=(seaClamp(roll,-.5,.5)-b.bank)*response;
  b.pitch+=(seaClamp(pitch,-.5,.5)-b.pitch)*response;
  const brace=Math.min(1,impact+.95*Math.abs(roll)+.65*Math.abs(pitch)+.18*Math.abs(s.rudder));
  b.brace+=(brace-b.brace)*(1-Math.exp(-dt*(brace>b.brace?16:3.7)));
}

function passageCaptainPose(s){
  const {bank,pitch,brace}=s.balance,turn=s.rudder;
  const shift=.83*bank+.08*turn;
  const hips=[shift,-6.54+.5*pitch-.16*brace,3.68-.46*brace];
  const chest=[shift+.82*bank,-6.17+.68*pitch,hips[2]+1.16-.14*brace];
  const head=[chest[0]+.53*bank+.08*turn,chest[1]+.12+.32*pitch,chest[2]+.81];
  const hub=[0,-5.27,4.4],radius=1.12,wheelAngle=-turn*.66;
  function rim(angle){
    const h=radius*Math.sin(angle);
    return [radius*Math.cos(angle),hub[1]+h*.27,hub[2]+h*.96];
  }
  const limbs=[-1,1].map(side=>{
    // Staggered feet stay in deck coordinates. Bend both knees toward the bow.
    const heel=[.74*side,-6.77+.18*side,2];
    const toe=[heel[0]+side*.28,heel[1]+.62,2];
    const ankle=[heel[0],heel[1]+.16,2.25];
    const hip=[hips[0]+side*.31,hips[1],hips[2]-.1*bank*side];
    const knee=windsurfJoint(hip,ankle,.85,.82,[side*.22,1,0]).joint;
    const socket=[chest[0]+side*.55,chest[1]-.11*side*turn,chest[2]-.34*bank*side];
    const hand=rim((side<0?Math.PI-.12:.12)+wheelAngle);
    // Solve from the grip inward so a hard turn brings the shoulder forward.
    const {joint:elbow,end:shoulder}=windsurfJoint(hand,socket,.88,.91,[side*.85,-.2,-1]);
    return {side,heel,toe,ankle,hip,knee,shoulder,elbow,hand};
  });
  return {hips,chest,head,limbs,hub,rim,wheelAngle};
}

function drawPassageCaptain(s,view,point,line,face,clearance){
  const {hips,chest,head,limbs,hub,rim,wheelAngle}=passageCaptainPose(s);
  const colors=characterColors(),skin='#f6c693',girl=currentProfile().character==='girl';
  const shift=([x,z,y],dx,dz,dy)=>[x+dx,z+dz,y+dy];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const dot=(p,r,c)=>{
    if(clearance&&clearance(p)<=0)return;
    const [x,y,k]=point(...p);characterEllipse(x,y,k*r,k*r,c);
  };
  // Mount the wheel on the cabin bulkhead, clear of the driver's legs.
  line([0,-3.75,4.15],hub,'#24425a',.34);
  for(let j=0;j<3;j++)line(hub,rim(j*2*Math.PI/3+wheelAngle),'#e8b554',.105);
  for(let i=0;i<28;i++)line(rim(i*Math.PI/14),rim((i+1)*Math.PI/14),'#162e42',.21);
  dot(rim(Math.PI*.5+wheelAngle),.135,'#ffc567');
  dot(hub,.22,'#ffc567');
  const [far,near]=view.x<0?[limbs[1],limbs[0]]:limbs;
  if(view.y>2){
    // Project the shadows in the deck plane, including the staggered heels.
    const shadow=(x,z,w,d,c)=>face(Array.from({length:16},(_,i)=>{
      const a=i*Math.PI/8;
      return [x+w*Math.cos(a),z+d*Math.sin(a),2];
    }),c);
    shadow(hips[0]*.65+.24,hips[1]-.15,1.48,.69,'#6c33182e');
    for(const {heel} of limbs)shadow(heel[0],heel[1]+.16,.39,.59,'#3c281861');
  }
  for(const {heel,toe,hip,knee,ankle,side} of [far,near]){
    const trouser=side<0?'#27445c':'#345773';
    line(hip,knee,trouser,.5);
    line(knee,ankle,trouser,.43);
    const cuff=mix(ankle,knee,.4);
    line(ankle,cuff,'#172f43',.45);
    line(shift(heel,0,0,.21),shift(toe,0,0,.21),'#152b3d',.44);
    line(shift(heel,-.17,-.15,.08),shift(heel,.17,-.15,.08),'#ffd27a',.11);
    line(shift(cuff,-.17,-.16,0),shift(cuff,.17,-.16,0),'#5eb6ba',.09);
  }
  function arm({shoulder,elbow,hand}){
    line(elbow,hand,skin,.25);
    line(shoulder,elbow,colors.shirt,.34);
    line(shoulder,mix(shoulder,elbow,.54),colors.accent,.42);
    dot(hand,.18,skin);
  }
  arm(far);
  // A tapered life jacket moves with the shoulders and waist.
  const back=(side,t)=>shift(mix(hips,chest,t),side*(.42+.21*t),-.31,-side*t*s.balance.bank*.34);
  const panel=(a,b,c)=>face([back(-1,a),back(1,a),back(1,b),back(-1,b)],c);
  line(mix(hips,chest,.18),chest,'#bf4321',.94);
  line(far.shoulder,near.shoulder,colors.shirt,.46);
  line(far.hip,near.hip,'#1c354d',.45);
  panel(.02,1.05,'#fa6a2f');
  panel(.11,.24,'#253e53');
  panel(.62,.78,'#ffe696');
  line(back(0,.26),back(0,.99),'#d84b21',.05);
  arm(near);
  // The cap levels with the head as the deck rolls beneath the captain.
  const tilt=s.balance.bank*.85,look=s.rudder*.22;
  const cap=(x,z,h)=>shift(head,x+h*tilt,z-look*x,h-x*tilt);
  line(shift(chest,0,0,.24),head,skin,.38);
  for(const side of [-1,1])dot(cap(side*.49,0,0),.14,skin);
  dot(head,.55,colors.hair);
  if(girl){
    const tie=cap(-.13,-.43,-.24);
    line(tie,shift(tie,-.28-s.balance.bank*.5,-.16,-.59),colors.hair,.32);
    dot(tie,.16,'#ffcd56');
  }
  line(cap(-.48,0,.22),cap(.48,0,.22),'#15344a',.31);
  line(cap(-.41,0,.44),cap(.41,0,.44),'#fffae3',.42);
  line(cap(-.16,-.47,.22),cap(.16,-.47,.22),'#ffbd48',.08);
}
