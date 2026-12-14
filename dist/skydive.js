'use strict';
// Skydiving after a cockpit bailout. The camera rides behind the skydiver; the
// arrows steer, Space opens the canopy, and every landing is safe. Soft landings
// near the target ring earn spendable crystals.
const SKYDIVE_RINGS=[[6,5,'#fff6d8'],[14,4,'#e4573d'],[24,3,'#fff6d8'],[36,2,'#e4573d'],[50,1,'#fff6d8']];
const SKYDIVE_FREEFALL_SINK=-19, SKYDIVE_CANOPY_SINK=-6, SKYDIVE_OPEN_SECONDS=1.1;
const SKYDIVE_HARD_SINK=-11, SKYDIVE_HARD_SPEED=38, SKYDIVE_PITCH=.42;
const SKYDIVE_CELLS=['#153e56','#12a4a5','#fff2c7','#ffb622','#fa5032','#ffb622','#fff2c7','#12a4a5','#153e56'];
let skydive=null,waterChute=null;

function startSkydive(p){
  const side=p.bailout?.side||-1,{x,y}=player;
  waterChute=null;
  launchPlaneGhost(p,side);
  resetFlight(false);keys.clear();boating=false;swimming=false;diveAnimation=null;state.boatIsland=null;
  skydive={time:0,alt:Math.max(4,p.alt),heading:p.heading,camHeading:p.heading+side*1.45,bank:0,trim:0,
    vx:p.speed*Math.cos(p.heading),vy:p.speed*Math.sin(p.heading),vz:Math.min(0,p.climb),chute:0,
    reserve:false,target:skydiveTarget(x,y,p.heading)};
  player.x=x;player.y=y;
  $('.map-stage').setAttribute('data-plane','active');$('.map-stage').planeMode='active';
  $('#planeControls').hidden=false;
  $('#planeExit').hidden=$('#planeHome').hidden=$('#planeThrottle').hidden=true;
  $('#planeStatus').hidden=$('#planeActions').hidden=$('#planePad').hidden=false;
  updateSkydiveControls();save();canvas.focus({preventScroll:true});
  toast('Skydiving! ← → steer · ↑ track forward · ↓ slow down · Space opens the chute. Land on the target ring!');
}
// Open land with room for the rings, ahead of the jump and within glide range.
function skydiveTarget(x,y,heading){
  const clear=(tx,ty)=>skydiveOpenLand(tx,ty)&&
    [[0,0],...Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*24,Math.sin(i*Math.PI/4)*24])].every(([dx,dy])=>canWalk(tx+dx,ty+dy));
  for(const distance of [260,200,320,150,380,110,440])for(const turn of [0,.35,-.35,.7,-.7,1.1,-1.1]){
    const tx=x+Math.cos(heading+turn)*distance,ty=y+Math.sin(heading+turn)*distance;
    if(clear(tx,ty))return {x:tx,y:ty};
  }
  let best=null,score=Infinity;
  for(let tx=x-900;tx<=x+900;tx+=30)for(let ty=Math.max(30,y-900);ty<=Math.min(WORLD.height-30,y+900);ty+=30){
    const d=Math.hypot(tx-x,ty-y),s=Math.abs(d-260);
    if(s<score&&clear(tx,ty)){best={x:tx,y:ty};score=s;}
  }
  return best||{...nearestWalkableSpot(x,y)};
}
function skydiveOpenLand(x,y){
  if(!canWalk(x,y))return false;
  for(const tree of burnableTrees.values())if(tree.burnAge===null&&Math.hypot(x-tree.x,y-tree.y)<22)return false;
  return !flightBuildings().some(([bx,by,r])=>Math.hypot(x-bx,y-by)<r+14);
}
// Island grass stands 4 ft above the sea; beaches and the mainland sit at sea level.
function skydiveGroundHeight(x,y){
  for(let i=0;i<islandPolys.length;i++){
    const poly=islandPolys[i],l=allIslands[i];
    if(!inside(x,y,poly))continue;
    if(l.mainland)return 0;
    return inside(x,y,poly.map(([px,py])=>[l.x+(px-l.x)*.9,l.y+(py-l.y)*.9]))?4:1;
  }
  return 0;
}
function skydiveOverLand(x,y){return islandPolys.some(poly=>inside(x,y,poly))||canWalk(x,y);}
function skydiveEnergyActivity(){return skydive.reserve?null:'skydiving';}
function openSkydiveChute(){
  if(!skydive||skydive.chute>0)return;
  skydive.chute=.01;updateSkydiveControls();
}
// Energy ran out: the reserve opens itself and the rest of the descent is free.
function exhaustSkydive(){
  const s=skydive;s.reserve=true;keys.clear();
  if(!s.chute)s.chute=.01;
  updateSkydiveControls();toast('Out of energy! Your reserve chute opened automatically. Glide down safely.');
}
function skydiveKey(e){
  if(!skydive||document.querySelector('dialog[open]'))return false;
  const k=e.key.toLowerCase();
  if(k==='tab'||(e.target?.tagName==='BUTTON'&&['enter',' '].includes(k)))return true;
  e.preventDefault();
  if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k))keys.add(k);
  if(!e.repeat&&(k===' '||k==='e'))openSkydiveChute();
  return true;
}
function advanceSkydive(dt){
  const s=skydive;
  if(!s)return false;
  if(document.querySelector('dialog[open]'))return true;
  const seconds=dt/1000,turn=planeAxis('right','left','d','a'),up=planeAxis('up','down','w','s');
  s.time+=dt;
  if(s.chute>0)s.chute=Math.min(1,s.chute+seconds/SKYDIVE_OPEN_SECONDS);
  const open=s.chute,canopy=open>0;
  s.trim+=(up-s.trim)*(1-Math.exp(-seconds*5));
  s.bank+=(turn*(canopy?.45:.7)-s.bank)*(1-Math.exp(-seconds*4));
  s.heading+=turn*seconds*(canopy?1.05:1.5);
  // Tracking (Up) glides forward in free fall; under canopy Down pulls the brakes.
  const fallForward=up>0?44:up<0?10:24,canopyForward=up>0?32:up<0?9:24;
  const fallSink=up>0?-21:up<0?-16:SKYDIVE_FREEFALL_SINK,canopySink=up<0?-3.5:SKYDIVE_CANOPY_SINK;
  const forward=fallForward+(canopyForward-fallForward)*open,sink=fallSink+(canopySink-fallSink)*open;
  s.vz+=(sink-s.vz)*(1-Math.exp(-seconds*(canopy?2.6:1.3)));
  const grip=1-Math.exp(-seconds*(canopy?2:1.1));
  s.vx+=(Math.cos(s.heading)*forward-s.vx)*grip;
  s.vy+=(Math.sin(s.heading)*forward-s.vy)*grip;
  player.x=Math.max(WORLD.left+20,Math.min(WORLD.right-20,player.x+s.vx*seconds));
  player.y=Math.max(20,Math.min(WORLD.height-20,player.y+s.vy*seconds));
  s.alt+=s.vz*seconds;
  let turnLeft=s.heading-s.camHeading;
  turnLeft=Math.atan2(Math.sin(turnLeft),Math.cos(turnLeft));
  s.camHeading+=turnLeft*(1-Math.exp(-seconds*2.4));
  if(s.alt<=skydiveGroundHeight(player.x,player.y)){landSkydive();return true;}
  updateSkydiveControls();
  return true;
}
function skydiveScore(x,y){
  const d=Math.hypot(x-skydive.target.x,y-skydive.target.y);
  return SKYDIVE_RINGS.find(([radius])=>d<=radius)?.[1]||0;
}
function landSkydive(){
  const s=skydive,{x,y}=player,speed=Math.hypot(s.vx,s.vy);
  const finish=()=>{
    skydive=null;keys.clear();
    $('.map-stage').setAttribute('data-plane','');$('.map-stage').planeMode='';
    $('#planeControls').hidden=true;$('#planeChute').hidden=true;
  };
  if(!skydiveOverLand(x,y)){
    finish();
    if(!hasSwimPower()){returnToShoreWithoutPower();update();return;}
    resetSwimMotion();swimming=true;diveAnimation=null;
    waterEntrySplash={x,y,elapsed:0,owner:profileId,level:ageLevel,scale:2.2};
    if(s.chute>0)startWaterChute(s);
    update();save();canvas.focus({preventScroll:true});
    toast(waterChute?'Splashdown! Swim ashore or board your boat to pull in the chute.':'Splashdown! You landed in the sea. Swim to shore.');
    return;
  }
  const tree=[...burnableTrees.values()].some(t=>t.burnAge===null&&Math.hypot(x-t.x,y-t.y)<14);
  const roof=flightBuildings().some(([bx,by,r])=>Math.hypot(x-bx,y-by)<r+4);
  const hard=s.vz<SKYDIVE_HARD_SINK||speed>SKYDIVE_HARD_SPEED||s.chute<1;
  const crystals=tree||roof||hard?0:skydiveScore(x,y);
  const spot=nearestWalkableSpot(x,y);
  finish();
  swimming=false;diveAnimation=null;player.x=spot.x;player.y=spot.y;recordIslandArrival();
  if(tree||roof||hard)shoreRecovery={elapsed:0,heading:s.heading};
  // Skydiving crystals are spendable only; lifetime crystals come from learning.
  state.crystals+=crystals;
  update();save();canvas.focus({preventScroll:true});
  toast(tree?'You bounced off a tree, stumbled and got right back up! Land softly in the open to score.':
    roof?'You slid off a roof, stumbled and got right back up! Land softly in the open to score.':
    hard?'Hard landing! You tumbled and got right back up. Open the chute higher to land softly and score.':
    crystals?'Soft landing on the target! +'+crystals+' crystal'+(crystals===1?'':'s')+'.':
    'Soft landing! Land inside the target rings to earn crystals.');
}
function updateSkydiveControls(){
  const s=skydive,dx=s.target.x-player.x,dy=s.target.y-player.y,d=Math.hypot(dx,dy);
  let bearing=Math.atan2(dy,dx)-s.heading;bearing=Math.atan2(Math.sin(bearing),Math.cos(bearing));
  const way=d<20?'below you':Math.abs(bearing)<.4?'ahead':Math.abs(bearing)>2.6?'behind':bearing>0?'to the right':'to the left';
  const action=s.chute?(s.reserve?'Reserve chute':s.chute<1?'Opening chute…':'Canopy open')+' · ← → steer · ↓ brake':'Space opens the chute · ← → steer · ↑ track · ↓ slow';
  const text='SKYDIVE · Alt '+Math.max(0,Math.round(s.alt))+' ft · Target '+Math.round(d)+' ft '+way+' · '+action;
  if($('#planeStatus').textContent!==text)$('#planeStatus').textContent=text;
  $('#planeChute').hidden=s.chute>0;
}
function initSkydive(){$('#planeChute').onclick=()=>{openSkydiveChute();canvas.focus({preventScroll:true});};}

function drawSkydiveView(){
  const s=skydive,w=WORLD.viewWidth,h=WORLD.viewHeight,span=Math.hypot(w,h);
  const f=Math.min(w*.64,h*1.12),size=Math.min(w/480,h/300);
  const away=flightProgress(s.time,0,850),open=flightProgress(s.chute,.05,.82);
  // Match the door's horizon at release, then look down and pull back as
  // the lines extend. Keep space above the wing for the status strip.
  const startPitch=Math.atan((h*.135-14*size)/f);
  const pitch=startPitch+(SKYDIVE_PITCH-startPitch)*away*away;
  const back=24+10*open,rise=3+6*flightProgress(s.time,480,1850)+14*open;
  const c=Math.cos(s.camHeading),sn=Math.sin(s.camHeading),cx=player.x-c*back,cy=player.y-sn*back,camAlt=s.alt+rise;
  const pc=Math.cos(pitch),ps=Math.sin(pitch),lift=f*Math.tan(pitch);
  // The camera looks down at the skydiver; horizontal faces are clipped in ground depth.
  const project=(u,z,height)=>{
    const down=camAlt-height,depth=Math.max(.5,z*pc+down*ps);
    return [u*f/depth,(down*pc-z*ps)*f/depth];
  };
  const view={span,f,relative:(x,y)=>[-sn*(x-cx)+c*(y-cy),c*(x-cx)+sn*(y-cy)],project};
  const look={heading:s.camHeading,alt:camAlt,time:s.time};
  ctx.save();
  const [,sy]=project(0,back,s.alt),center=h*.5+size*(-14+60*open);
  ctx.save();ctx.translate(w/2,center);ctx.rotate(-s.bank*.3);ctx.translate(0,-sy*away);
  // The sky gradient is drawn about the horizon, which sits above the view centre.
  ctx.save();ctx.translate(0,-lift);
  drawFlightSky(look,{...view,project:(u,z,height)=>{const [x,y]=project(u,z,height);return [x,y+lift];}});
  ctx.restore();
  drawFlightCoasts(view);drawSkydiveTarget(s,view);drawFlightObjects(look,view);
  ctx.translate(0,sy*away);
  // Short wind trails rush past the jumper and subside as the lines tighten.
  const wind=(1-open)*flightProgress(s.time,0,230);
  if(wind>0){
    const speed=Math.min(1,Math.hypot(s.vx,s.vy,s.vz)/80);
    for(let i=0;i<14;i++){
      const t=(s.time/(270+i*17)+i*.38)%1,side=i%2?1:-1;
      const y=(.5-t)*h,dx=side*(68+i*43%(w*.42));
      const x=dx*(1+t*.25)+s.bank*y*.32;
      const length=wind*(9+speed*32),drift=length*(side*.12-s.bank*.32);
      ctx.globalAlpha=.38*wind*Math.sin(t*Math.PI);
      polygon([[x-1,y],[x+1,y],[x+drift,y-length]],'#e5fcff');
    }
    ctx.globalAlpha=1;
  }
  drawSkydiver(s,0,0,size*(2.15-.68*open));
  ctx.restore();
  planeDial(w-42,h-42,'ALT FT',Math.max(0,s.alt),300,!s.chute&&s.alt<60);
  // In short landscape layouts the touch pad occupies the lower left.
  const shortScreen=window.matchMedia?.('(max-height:470px)').matches;
  drawSkydiveCompass(s,shortScreen?w-112:42,h-42);
  ctx.restore();
}
function drawSkydiveTarget(s,view){
  const {x,y}=s.target,height=skydiveGroundHeight(x,y)+.2;
  for(const [radius,,color] of [...SKYDIVE_RINGS].reverse()){
    flightFace(Array.from({length:28},(_,i)=>[x+Math.cos(i*Math.PI/14)*radius,y+Math.sin(i*Math.PI/14)*radius]),height,color,view);
  }
}
// The target arrow points where the target lies relative to the skydiver.
function drawSkydiveCompass(s,x,y){
  ctx.save();ctx.translate(x,y);
  for(const [radius,color] of [[29,'#10212a'],[26,'#132a34']])ellipse(0,0,radius,radius,color);
  const bearing=Math.atan2(s.target.y-player.y,s.target.x-player.x)-s.heading;
  ctx.save();ctx.rotate(bearing);polygon([[-4,6],[0,-20],[4,6]],'#ff9459');ctx.restore();
  ctx.textAlign='center';ctx.fillStyle='#e6e4cb';ctx.font='bold 5px monospace';ctx.fillText('TARGET',0,17);
  ctx.restore();
}
// One skeleton from the door to touchdown. A brief asymmetric kick opens
// into a belly-down arch. Line tension pulls the shoulders up before the
// legs swing through, then the hands follow the steering toggles.
function skydiverPose(s,grip=0){
  const t=s.time*.001,open=s.chute,trim=s.trim||0;
  const spread=flightProgress(t,-.1,.66),hang=flightProgress(open,.28,.86);
  const kick=Math.sin(Math.PI*spread)*(1-hang),fall=(1-grip)*(1-hang);
  const pull=Math.sin(Math.PI*flightProgress(open,0,.25));
  const snap=Math.sin(Math.PI*flightProgress(open,.48,1));
  const lean=s.bank*.75+kick*.52+hang*.028*Math.sin(t*2.8);
  const limbs=[-1,1].map(side=>{
    const air=Math.sin(t*7+side*1.6),brake=Math.max(0,-trim)+side*s.bank*1.5;
    const shoulder=[side*6,-6-hang*2];
    const elbow=[side*(14+3*fall-3*hang),-2+grip*4+fall*(-5+air+trim*4)-hang*3];
    const hand=[side*(23*grip+fall*(19+3*spread-4*trim)+hang*9),
      -3*grip+fall*(-15+air*1.7+trim*10+side*(kick*7+s.bank*6))+hang*(-18+brake*6-snap*2)];
    if(side===1){
      hand[0]+=(6-hand[0])*pull;hand[1]+=(3-hand[1])*pull;
      elbow[1]+=9*pull;
    }
    const knee=[side*(4+grip*5+fall*(7+spread*2-trim*3)),14+side*kick*4+snap*2];
    const boot=[side*(3+grip*5+fall*(7+8*spread-trim*5))+hang*Math.sin(t*3)*1.5,
      23-3*grip+fall*(-8+air*1.6+trim*5+side*kick*6)+hang*(1+side*1.5-snap*4)];
    return {side,shoulder,elbow,hand,knee,boot};
  });
  return {limbs,lean,hang,fall,snap};
}
function drawSkydiver(s,x,y,scale,grip=0){
  const pose=skydiverPose(s,grip),{limbs,lean,fall,hang,snap}=pose;
  const ink='#192e40',suit='#f35432',gold='#ffbd32',ivory='#fff3cd';
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(lean);
  if(s.chute>0)drawSkydiveCanopy(s,pose);
  for(const {side,knee,boot,shoulder,elbow,hand} of limbs){
    const hip=[side*3,5],arm=[shoulder,elbow,hand];
    characterLimb([hip,knee,boot],ink,7.3);
    characterLimb([hip,knee],suit,5.3);
    characterLimb([knee,boot],'#36536a',4.8);
    characterLimb([[hip[0]+side,6],[knee[0]+side,knee[1]-1]],gold,1.4);
    characterEllipse(...knee,3.1,2.8,'#a6352c');
    ctx.save();ctx.translate(...boot);ctx.rotate(-side*(.23+fall*.5));
    characterEllipse(0,0,3.6,4.6,ink);characterEllipse(0,.8,2.5,3.1,'#536574');
    for(const yy of [-.4,1.6])characterRect(-1.7,yy,3.4,.8,ivory);
    ctx.restore();
    characterLimb(arm,ink,6.6);characterLimb(arm,suit,5);
    characterLimb([shoulder,elbow],gold,2);
    characterLimb([[(elbow[0]+hand[0])/2,(elbow[1]+hand[1])/2],hand],ivory,4.9);
    characterEllipse(...hand,3.2,3.5,ink);characterEllipse(hand[0]-side*2.3,hand[1]+1,1.6,1.9,'#354d60');
    characterEllipse(hand[0]-.4,hand[1]-1,2,1.2,'#587282');
  }
  // Suit, leg loops, webbing and pack with a gold chevron.
  characterLimb([[0,-5],[0,4]],ink,16);characterLimb([[0,-5],[0,4]],suit,14);
  for(const side of [-1,1]){
    characterLimb([[side*7,7],[side*2,10]],ink,2.4);
    characterLimb([[side*6,-8],[side*6,5]],'#2c4659',2.8);
    characterRect(side*6-1.3,2,2.6,2,ivory);
  }
  characterLimb([[0,-6],[0,3]],ink,11);
  characterLimb([[0,-5],[0,2]],'#397182',9);
  characterLimb([[-3.4,-1],[0,1.4],[3.4,-1]],gold,1.7);
  characterRect(-3,4,6,1.3,'#163146');
  // Rounded helmet, visor strap, earpieces and painted centre stripe.
  ctx.save();ctx.translate(s.bank*2,-13-1.2*hang+fall*1.8-snap);
  characterEllipse(0,0,7.5,7.1,ink);characterEllipse(0,-.5,6.6,6.1,'#e58420');
  characterEllipse(-.3,-1.4,6.2,5.2,gold);
  characterLimb([[0,-6.4],[0,3]],ivory,2.6);
  characterLimb([[-6,.4],[0,1.4],[6,.4]],ink,2);
  for(const side of [-1,1])characterEllipse(side*6,1.4,1.6,2.4,'#395569');
  characterEllipse(-3,-4,1.4,.8,'#fff8ce');
  ctx.restore();ctx.restore();
}

// A packed bundle streams out on a bridle before the cells fill. The
// suspension fan and fabric use the same seam endpoints, even in a turn.
function drawSkydiveCanopy(s,{limbs,hang,snap}){
  const open=s.chute,draw=flightProgress(open,.13,.51),fill=flightProgress(open,.26,.92);
  // The pilot chute trails from the pack until the wing overtakes it.
  if(open>.06&&open<.52){
    const pull=flightProgress(open,.07,.36),radius=7*flightProgress(open,.06,.19)*(1-flightProgress(open,.37,.52));
    const x=9+Math.sin(open*14)*5,y=1-54*pull;
    characterLimb([[4,2],[x,y]],'#fff1c8',.9);
    characterEllipse(x,y,radius,radius*.72,'#ffbc2f');
    characterEllipse(x,y+radius*.32,radius*.93,radius*.37,'#b53e2a');
    characterLimb([[x,y-radius*.65],[x,y]],'#fff1c8',radius*.36);
  }
  if(!draw)return;
  const span=draw*(6+fill*63+snap*4),height=draw*(46+fill*24+snap*5);
  const brake=Math.max(0,-(s.trim||0)),ink='#243b50';
  const seam=i=>{
    const u=i/4.5-1,bend=u*u;
    const x=span*Math.sin(u*1.28)/Math.sin(1.28);
    const fold=fill*(bend*(19+brake*4)+u*s.bank*10+Math.sin(s.time*.006+i*.8)*.65);
    const y=-height+fold;
    return {x,y,top:y-draw*(12+fill*(11-bend*11))};
  };
  const ribs=Array.from({length:10},(_,i)=>seam(i));
  for(const {side,shoulder,hand} of limbs){
    const riser=[side*(5+4*hang),-7-16*hang];
    const lines=side<0?ribs.slice(0,5):ribs.slice(5);
    for(const {x,y} of lines){
      characterLimb([riser,[x,y]],'#16384d80',1.25);
      characterLimb([riser,[x,y]],'#fffadb',.7);
    }
    characterLimb([shoulder,riser],ink,1.9);
    characterLimb([shoulder,riser],'#b5d1c8',.7);
    if(hang>0){
      const tip=side<0?ribs[0]:ribs[9];
      characterLimb([[tip.x,tip.y],[hand[0]*hang+riser[0]*(1-hang),hand[1]*hang+riser[1]*(1-hang)]],'#ffcc54',1);
    }
  }
  // Inflated tubes have a rounded crown, a scalloped trailing edge and
  // a shadowed underside. Draw over the lines to bury their ends in the hem.
  for(let i=0;i<9;i++){
    const a=ribs[i],b=ribs[i+1],mid=(a.x+b.x)/2,top=(a.top+b.top)/2,bottom=(a.y+b.y)/2;
    const puff=draw*(1+fill*4);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x,a.top);
    ctx.quadraticCurveTo(mid,top-puff,b.x,b.top);ctx.lineTo(b.x,b.y);
    ctx.quadraticCurveTo(mid,bottom+puff,a.x,a.y);
    ctx.fillStyle=SKYDIVE_CELLS[i];ctx.fill();ctx.lineWidth=.85*draw;ctx.strokeStyle=ink;ctx.stroke();
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(mid,bottom-puff*1.55,b.x,b.y);
    ctx.quadraticCurveTo(mid,bottom+puff,a.x,a.y);ctx.fillStyle='#142b47a6';ctx.fill();
    ctx.beginPath();ctx.moveTo(a.x,a.top+draw*3);ctx.quadraticCurveTo(mid,top-puff+draw*3,b.x,b.top+draw*3);
    ctx.strokeStyle='#fffad680';ctx.lineWidth=draw*1.8;ctx.stroke();
  }
}

// A wet canopy belongs to this swim only. Store its footprint in world space
// so the impact spray stays put when the swimmer starts pulling the lines.
const CHUTE_CONTACT_MS=560,CHUTE_BOARD_MS=540,CHUTE_HAUL_MS=1550;
function startWaterChute(s){
  swimMotion.heading=swimMotion.targetHeading=s.heading;
  const {x,y}=player;
  let heading=s.heading;
  // Prefer the water aft of the jumper, even close to a beach.
  for(const turn of [0,.7,-.7,1.4,-1.4,2.1,-2.1,Math.PI]){
    const a=s.heading+turn;
    if(sharkWater(x-40*Math.cos(a),y-40*Math.sin(a))){heading=a;break;}
  }
  waterChute={x,y,origin:{x,y},heading,age:0,spread:s.chute,impact:null,haul:null};
}
function startChuteHaul(water){
  const c=waterChute;
  if(!c||c.haul)return;
  c.haul={elapsed:0,water,boat:boating,angle:Math.atan2(c.y-player.y,c.x-player.x)};
  keys.clear();
}
function advanceWaterChute(dt){
  const c=waterChute;
  if(!c||document.querySelector('dialog[open]'))return;
  if(c.haul?c.haul.boat!==boating:!swimming){waterChute=null;return;}
  c.age+=dt;
  if(!c.impact){
    const distance=40*flightProgress(c.age,0,CHUTE_CONTACT_MS);
    const from=c.haul?.water||player;
    c.x=c.origin.x+(from.x-c.origin.x)*.7-distance*Math.cos(c.heading);
    c.y=c.origin.y+(from.y-c.origin.y)*.7-distance*Math.sin(c.heading);
    if(c.age>=CHUTE_CONTACT_MS){
      c.impact={x:c.x,y:c.y,heading:c.heading};
      if(c.haul)c.haul.angle=Math.atan2(c.y-player.y,c.x-player.x);
    }
    return;
  }
  if(c.haul){
    if(shoreRecovery)return;
    c.haul.elapsed+=dt;
    if(c.haul.elapsed>=CHUTE_HAUL_MS+(c.haul.boat?CHUTE_BOARD_MS:0)){
      waterChute=null;
      if(!c.haul.boat)startGoggleToss(c.haul.water);
    }
    return;
  }
  if(shoreClimb||sharkRide?.landing)return;
  // Let the wet fabric lag a turn and drift closer on slack lines. Limit
  // the stretch, including when a sea creature takes the swimmer for a ride.
  const target=sharkRide?.heading??swimMotion.heading;
  const turn=Math.atan2(Math.sin(target-c.heading),Math.cos(target-c.heading));
  c.heading+=turn*(1-Math.exp(-dt/245));
  const length=36+10*(sharkRide?1:swimMotion.effort),drag=1-Math.exp(-dt/150);
  const dx=(c.x-player.x)*(1-drag)-Math.cos(c.heading)*length*drag;
  const dy=(c.y-player.y)*(1-drag)-Math.sin(c.heading)*length*drag;
  const limit=Math.min(1,52/Math.max(1,Math.hypot(dx,dy)));
  const x=player.x+dx*limit,y=player.y+dy*limit;
  if(sharkWater(x,y)||Math.hypot(c.x-player.x,c.y-player.y)>54){c.x=x;c.y=y;}
}

// Alternate reaching and drawing a fist to the chest. Each tug shortens the
// lines. Gather the last folds between both hands before standing back up.
function chuteHaulFrame(c){
  const {angle,boat,water}=c.haul,normal={x:Math.cos(angle),y:Math.sin(angle)};
  const board=boat?flightProgress(c.haul.elapsed,0,CHUTE_BOARD_MS):1;
  const elapsed=c.haul.elapsed-(boat?CHUTE_BOARD_MS:0);
  const beat=Math.min(4,Math.max(0,(elapsed-100)/270)),stroke=Math.floor(beat);
  const pull=flightProgress(beat-stroke,.1,.85),progress=(stroke+pull)/4;
  const pack=flightProgress(elapsed,1160,1480);
  const bend=flightProgress(elapsed,0,135)*(1-pack);
  const reach=[0,1].map(i=>i===stroke%2?1-pull:pull);
  const arms=(x,y)=>reach.map(r=>[x+r*4,y-r*3]);
  const crouch=shorePoseFrame([2+2*Math.abs(reach[0]-.5),13],[2,7],[0,2],[[2,1],[0,1]],[[3,0],[-2,0]],arms(1,6),arms(4,8),.86);
  let pose=blendShorePose(standingShorePose(),crouch,bend);
  // Boarding commits the boat position immediately. Animate from the last
  // swim stroke to the deck without moving the hull or duplicating the rider.
  const dx=boat?(water.x-player.x)*(1-board):0,dy=boat?(water.y-player.y)*(1-board)-7*board:0;
  if(board<1){
    const reachRail=shorePoseFrame([-3,4],[0,1],[4,0],[[6,-1],[6,-1]],[[8,-2],[8,-2]],[[-4,3],[-4,3]],[[-7,5],[-7,5]]);
    const kneeUp=shorePoseFrame([-2,11],[-1,6],[1,2],[[0,3],[4,1]],[[-1,0],[7,-1]],[[-3,4],[-3,4]],[[-5,2],[-5,2]]);
    pose=shorePoseTrack([[0,reachRail],[.58,kneeUp],[1,pose]],board);
  }
  const hands=[pose.hand0,pose.hand1].map(p=>{
    const [x,y]=shoreScreenPoint(p,normal);return [x+dx,y+dy];
  });
  return {pose,normal,hands,dx,dy,progress,pack};
}
function drawWaterChute(){
  const c=waterChute,haul=c.haul&&!shoreRecovery?chuteHaulFrame(c):null;
  const progress=haul?.progress||0,pack=haul?.pack||0;
  const drop=Math.min(1,c.age/CHUTE_CONTACT_MS),wet=flightProgress(c.age,420,960);
  const lift=42*(1-drop*drop);
  const effort=swimMotion.effort,clock=c.age*.005;
  const grip=haul?haul.hands:[[player.x-2,player.y-2],[player.x+2,player.y-2]];
  const x=c.x+((grip[0][0]+grip[1][0])/2-c.x)*progress;
  const y=c.y+((grip[0][1]+grip[1][1])/2-c.y)*progress-lift;
  const scale=(.4+.6*c.spread)*(1-progress*.76)*(1-pack);
  const span=(32-wet*(10+effort*6))*scale;
  const depth=(10+wet*effort*5+progress*11)*scale;
  // Turn the inflated wing onto the surface. Wrinkles fan out from the
  // middle cell, with the outer cells streaming back at swimming speed.
  const angle=Math.atan2(Math.cos(c.heading),-Math.sin(c.heading))*flightProgress(c.age,210,730);
  const across=Math.cos(angle),down=Math.sin(angle);
  function rib(i,back){
    const u=i/4.5-1,wave=Math.sin(clock+i*1.9+back*.7);
    const a=span*u,b=depth*(back-.5+wet*(.23*wave+u*u*(.28+.48*effort)));
    return [x+across*a-down*b,y+down*a+across*b+(1-wet)*u*u*9*scale];
  }
  ctx.save();
  if(progress<.65){
    ctx.save();ctx.translate(x,y+lift);ctx.rotate(angle);
    characterEllipse(0,0,span+2,depth*.64,'#12395855');ctx.restore();
  }
  if(progress<1)for(const i of [0,2,4,5,7,9]){
    const from=grip[i<5?0:1],to=rib(i,0);
    const slack=(1-progress)*wet*(1-effort)*3;
    const middle=[(from[0]+to[0])/2,(from[1]+to[1])/2+slack];
    characterLimb([from,middle,to],'#16374680',1.2);
    characterLimb([from,middle,to],'#fff5d5',.57);
  }
  if(scale>0)for(let i=0;i<9;i++){
    const a=rib(i,0),b=rib(i+1,0),d=rib(i,1),e=rib(i+1,1);
    const arc=(p,q,k)=>ctx.quadraticCurveTo((p[0]+q[0])/2-down*k,(p[1]+q[1])/2+across*k,...q);
    ctx.beginPath();ctx.moveTo(...a);arc(a,b,-3*scale);ctx.lineTo(...e);arc(e,d,3*scale);ctx.closePath();
    ctx.fillStyle=SKYDIVE_CELLS[i];ctx.fill();ctx.strokeStyle='#193f50';ctx.lineWidth=.65*scale;ctx.stroke();
    polygon([rib(i,.7),rib(i+1,.7),e,d],'#102e5059');
    characterLimb([rib(i,.14),rib(i+1,.14)],'#fff8df99',.8*scale);
    if(wet)polygon([rib(i,.23),rib(i+.48,.36),rib(i+.15,.87)],'#fff9d849');
    if(wet&&progress<.55&&i%2===0){
      characterLimb([d,e],'#c5f6edaa',1);
      if(effort>.3)characterLimb([e,[e[0]-down*effort*6,e[1]+across*effort*6]],'#dcfafca0',.8);
    }
  }
  if(c.impact&&c.age<CHUTE_CONTACT_MS+900){
    const hit=c.impact,age=c.age-CHUTE_CONTACT_MS;
    for(const side of [-1,0,1]){
      const distance=side*16;
      drawWaterSplash(hit.x-distance*Math.sin(hit.heading),hit.y+distance*Math.cos(hit.heading),(age-Math.abs(side)*65)/1150,side?1.2:1.55);
    }
  }
  if(haul){
    ctx.translate(haul.dx,haul.dy);
    drawShoreExplorer(haul.pose,haul.normal,0,null,!c.haul.boat);
  }
  ctx.restore();
}
