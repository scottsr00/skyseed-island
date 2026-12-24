// Baja Bonanza uses a flat driving plane. The camera compresses depth and lifts airborne riders.
function makeBajaSites(left){
  const bajaLand={id:'baja',name:'Baja Bonanza',x:left+112,y:85,color:'#d6ae74'};
  const bajaCoast=[[0,0],[262,0],[247,42],[232,56],[217,96],[182,127],[164,161],[112,174],[80,160],[42,180],[0,193]]
    .map(([x,y])=>[left+x,y]);
  const bajaQuestionHut={
    name:'Baja Learning Center',x:left+193,y:70,
    get ids(){return questions.map((_,index)=>index);}
  };
  return {bajaLand,bajaCoast,bajaQuestionHut};
}
function makeBajaTrack(name,corners,ramps,banks,paddock=[0,0],tabletopIndex=null){
  const line=[];
  for(let i=0;i<corners.length;i++){
    const corner=offset=>corners[(i+offset+corners.length)%corners.length];
    for(let step=0;step<12;step++){
      const t=step/12;
      const coord=axis=>{
        const [a,b,c,d]=[-1,0,1,2].map(offset=>corner(offset)[axis]);
        return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
      };
      line.push({x:coord(0),y:coord(1)});
    }
  }
  const wrap=index=>((index%line.length)+line.length)%line.length;
  const tabletop=tabletopIndex===null?null:makeBajaTabletop(line,tabletopIndex);
  return {
    name,line,paddock,tabletop,
    point:index=>line[wrap(index)],
    ramp:index=>ramps.includes(wrap(index)),
    bank:index=>banks.some(([from,to])=>wrap(index)>=from&&wrap(index)<=to)
  };
}
function makeBajaTabletop(line,index){
  const {x,y}=line[index],next=line[index+1],prev=line[index-1];
  const angle=Math.atan2(next.y-prev.y,next.x-prev.x);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const approach=20,deck=30,landing=49,height=9;
  return {
    x,y,angle,approach,deck,landing,height,
    distance(car){return (car.x-x)*dx+(car.y-y)*dy;},
    elevation(distance){
      return height*Math.max(0,Math.min(1,1+distance/approach,(landing-distance)/(landing-deck)));
    }
  };
}
const bajaTracks=[
  makeBajaTrack('Bonanza Circuit',
    [[300,355],[452,345],[525,275],[498,179],[410,183],[374,128],[350,65],[235,60],[187,117],[105,97],[66,162],[106,237],[173,234],[210,292],[195,344]]
      .map(([x,y])=>[300+(x-300)*1.12,210+(y-210)*1.10]),
    [16,92,145],[[17,44],[110,138]]),
  makeBajaTrack('Mesa Oval',
    [[278,367],[448,364],[550,302],[548,159],[451,66],[192,59],[68,127],[53,265],[126,354]],
    [45,96],[[19,42],[70,94]],[4,22],6),
  makeBajaTrack('Cactus Switchbacks',
    [[285,364],[452,361],[543,306],[513,241],[391,222],[389,156],[502,132],[473,69],[313,64],[237,104],[179,183],[77,172],[51,253],[113,333],[187,367]],
    [9,68,148],[[21,39],[74,93],[133,158]],[-46,61]),
  makeBajaTrack('Copper Canyon',
    [[263,363],[450,364],[546,313],[530,229],[555,151],[518,73],[370,69],[291,137],[207,70],[98,95],[60,174],[114,243],[91,333],[174,365]],
    [54,127],[[22,41],[48,63],[102,124]],[9,34],6),
  makeBajaTrack('Dust Devil',
    [[312,366],[463,363],[540,308],[473,242],[530,176],[509,97],[400,58],[301,74],[223,69],[109,90],[63,160],[88,225],[192,233],[204,306],[139,345],[195,371]],
    [6,73,134],[[19,40],[54,77],[108,135]],[36,18])
];
const BAJA_REAR_AXLE=-5.9,BAJA_FRONT_AXLE=6.3;
const BAJA_TAKEOFF_TIME=.064,BAJA_LANDING_TIME=.14;
const BAJA_ACCELERATION=118,BAJA_GAS_DRAG=.8;
let bajaRace=null;
function nearBajaBuilding(site){
  return !bajaRace&&!swimming&&!boating&&!dragonFlight&&!shoreClimb&&!shoreRecovery&&!diveAnimation&&
    inside(player.x,player.y,bajaCoast)&&Math.hypot(player.x-site.x,player.y-site.y-9)<33;
}
function nearBajaHut(){return nearBajaBuilding(bajaLand);}
function nearBajaQuestionHut(){return nearBajaBuilding(bajaQuestionHut);}
function visitBajaQuestionHut(){
  if(!nearBajaQuestionHut()||document.querySelector('dialog[open]'))return;
  openDiscoverySite(bajaQuestionHut);
}
function drawBajaQuestionHut(){
  if(!islandInView(bajaLand))return;
  const {x,y}=bajaQuestionHut;
  drawIslandTrail(x,y,25,15);
  ellipse(x+3,y+2,24,5,'#b08a61');
  drawRoadsideBuilding(x,y,20,true);
  drawSiteSign({x,y:y-14},'LEARNING CENTER');
  drawCrystalCluster(x-26,y+7,'violet',.65);
}
function drawBajaHut(){
  if(!islandInView(bajaLand))return;
  const {x,y}=bajaLand;
  for(const [dx,dy,h] of [[-62,19,15],[52,-54,18],[-81,-37,21],[23,47,12]]){
    ctx.save();ctx.translate(x+dx,y+dy);
    ellipse(2,1,9,2.6,'#99613975');
    for(const [color,width] of [['#355b46',5],['#65924b',3.4],['#bbce63',1]]){
      characterLimb([[0,-2],[0,2-h]],color,width);
      characterLimb([[-7,6-h],[-7,9-h],[-5,11-h],[0,11-h]],color,width*.74);
      characterLimb([[0,-5],[5,-5],[7,-7],[7,-10]],color,width*.73);
    }
    drawBlossom(0,-h,1,.64);drawOutcrop(5,1,.5,true);
    ctx.restore();
  }
  ellipse(x,y+2,31,7,'#aa8964');
  drawRoadsideBuilding(x,y,22,false);
  drawSiteSign({x,y:y-14},'BAJA BONANZA');
  drawSiteSign({x:x+38,y:y+12},'QUADS');
}
function startBajaRace(){
  if(!nearBajaHut()||!requireActivityPower())return;
  if(!currentProfile().quad){
    if(state.crystals<50){toast('A permanent quad costs 50 crystals.');return;}
    state.crystals-=50;
    currentProfile().quad=true;
  }
  const track=bajaTracks[Math.floor(Math.random()*bajaTracks.length)];
  const colors=[paintUnlocked()?'#0dd9bc':'#f67438','#32abca','#b690f2','#f0cd49'];
  const cars=colors.map((color,id)=>{
    const index=id<2?0:-3,p=track.point(index),next=track.point(index+1);
    const heading=Math.atan2(next.y-p.y,next.x-p.x),lane=id%2?10:-10;
    return {id,color,x:p.x-Math.sin(heading)*lane,y:p.y+Math.cos(heading)*lane,heading,vx:0,vy:0,index,progress:index,z:0,lift:0,pitch:0,takeoff:0,landing:0,airborne:false,finished:0};
  });
  bajaRace={track,cars,countdown:2.6,time:0,finishers:0,result:'',dust:[]};
  $('#bajaTrackTitle').textContent=track.name;
  keys.clear();closeMapPanel();$('.map-stage').inert=true;$('#bajaScreen').hidden=false;$('#bajaLeave').focus();update();
}
function leaveBaja(){
  bajaRace=null;keys.clear();$('#bajaScreen').hidden=true;$('.map-stage').inert=false;
}
function bajaKey(e){
  if(!bajaRace||document.querySelector('dialog[open]'))return false;
  const key=e.key.toLowerCase();
  if(key==='tab'||key==='enter'||key===' '&&e.target?.tagName==='BUTTON')return false;
  e.preventDefault();
  if(key==='escape'||key==='x'){leaveBaja();canvas.focus();}
  else keys.add(key);
  return true;
}
function bajaDrive(car,dt){
  const {track}=bajaRace;
  const table=track.tabletop,fromTable=table?.distance(car);
  const prev=track.point(car.index),next=track.point(car.index+1);
  const tangent=Math.atan2(next.y-prev.y,next.x-prev.x);
  const speed=Math.hypot(car.vx,car.vy);
  let steer,gas,brake,course;
  if(car.id){
    const target=track.point(car.index+4+Math.round(speed/45));
    const lane=(car.id-2)*8;
    const aim=Math.atan2(target.y+Math.cos(tangent)*lane-car.y,target.x-Math.sin(tangent)*lane-car.x)-car.heading;
    steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(aim),Math.cos(aim))*2.7));
    gas=speed<(110+car.id*3-28*Math.abs(steer));brake=false;
  }else{
    const held=(...names)=>names.some(n=>keys.has(n));
    course=stickCourse(car.heading,bajaDepthScale);
    steer=course?.steer??steeringInput();
    brake=held('bajaBrake','arrowdown','s')||(!course&&held('down'));
    gas=!brake&&(held('bajaGas','arrowup','w')||(course?course.power>.01:held('up')));
  }
  const turnLimit=dt*(car.airborne?1.1:2.95);
  car.heading+=course?seaClamp(course.error,-turnLimit,turnLimit):steer*turnLimit*Math.min(1,.38+speed/35);
  const cx=Math.cos(car.heading),sy=Math.sin(car.heading);
  const lateral=-car.vx*sy+car.vy*cx;
  const grip=Math.min(1,dt*(car.airborne?.35:track.bank(car.index)?6.4:4.4));
  const drag=Math.max(0,1-dt*(brake?3.8:gas?BAJA_GAS_DRAG:1.25));
  car.vx=(car.vx+sy*lateral*grip)*drag+cx*(gas?BAJA_ACCELERATION:0)*dt;
  car.vy=(car.vy-cx*lateral*grip)*drag+sy*(gas?BAJA_ACCELERATION:0)*dt;
  car.x+=car.vx*dt;car.y+=car.vy*dt;
  let nearest=car.index,distance=Infinity;
  for(let offset=-4;offset<=4;offset++){
    const i=car.index+offset,p=track.point(i),d=Math.hypot(car.x-p.x,car.y-p.y);
    if(d<distance){nearest=i;distance=d;}
  }
  const center=track.point(nearest);
  if(distance>21){
    const nx=(car.x-center.x)/distance,ny=(car.y-center.y)/distance;
    car.x=center.x+21*nx;car.y=center.y+21*ny;
    const outward=Math.max(0,car.vx*nx+car.vy*ny);
    car.vx=(car.vx-outward*nx)*Math.exp(-dt*1.3);car.vy=(car.vy-outward*ny)*Math.exp(-dt*1.3);
  }
  const atTable=table?.distance(car);
  const onTable=table&&Math.hypot(car.x-table.x,car.y-table.y)<62;
  const ground=onTable?table.elevation(atTable):0;
  let launch=0;
  if(!car.airborne&&!car.takeoff&&!car.landing){
    if(onTable&&fromTable<0&&atTable>=0&&speed>65)launch=speed*.36;
    for(let i=car.index+1;i<=nearest;i++){
      if(speed>45&&track.ramp(i))launch=speed*.8;
    }
  }
  car.index=nearest;car.progress=nearest;
  advanceBajaJump(car,dt,onTable?table:null,atTable,launch);
  if(speed>45&&!car.airborne&&bajaRace.time-(car.lastDust??-1)>.10){
    bajaRace.dust.push({x:car.x-cx*7,y:car.y-sy*7,z:ground,age:0});car.lastDust=bajaRace.time;
  }
  if(car.index>=3*track.line.length&&!car.finished)car.finished=++bajaRace.finishers;
}
function advanceBajaJump(car,dt,table,along,launch){
  const headingProjection=table?Math.cos(car.heading-table.angle):0;
  const rearGround=table?table.elevation(along+BAJA_REAR_AXLE*headingProjection):0;
  const frontGround=table?table.elevation(along+BAJA_FRONT_AXLE*headingProjection):0;
  const groundTilt=(frontGround-rearGround)/(BAJA_FRONT_AXLE-BAJA_REAR_AXLE);

  if(launch){
    car.lift=launch;
    car.launchLift=launch;
    car.takeoff=BAJA_TAKEOFF_TIME;
  }
  if(car.takeoff>0){
    car.takeoff=Math.max(0,car.takeoff-dt);
    const phase=1-car.takeoff/BAJA_TAKEOFF_TIME;
    // Rotate around the rear tires while they still carry the quad.
    car.pitch=Math.asin(groundTilt+(Math.sin(.38)-groundTilt)*phase);
    car.z=rearGround-BAJA_REAR_AXLE*Math.sin(car.pitch);
    car.airborne=car.takeoff===0;
    return;
  }
  if(car.airborne){
    car.z+=car.lift*dt;
    car.lift-=250*dt;
    const tip=Math.max(0,Math.min(1,(.85-car.lift/car.launchLift)/1.35));
    car.pitch=.38-1.02*tip;
    const frontContact=frontGround-BAJA_FRONT_AXLE*Math.sin(car.pitch);
    if(car.lift<0&&car.z<=frontContact){
      car.z=frontContact;
      car.lift=0;
      car.airborne=false;
      car.landing=BAJA_LANDING_TIME;
      car.touchdownTilt=Math.sin(car.pitch);
    }
    return;
  }

  // Keep the front tires planted as the rear settles onto the track.
  car.landing=Math.max(0,car.landing-dt);
  const settle=(car.landing/BAJA_LANDING_TIME)**2;
  const tilt=groundTilt+((car.touchdownTilt??groundTilt)-groundTilt)*settle;
  car.pitch=Math.asin(tilt);
  car.z=frontGround-BAJA_FRONT_AXLE*tilt;
}
function advanceBaja(ms){
  const race=bajaRace;
  if(race.result)return;
  const dt=ms/1000;
  if(race.countdown>0){race.countdown-=dt;return;}
  race.time+=dt;
  for(const car of race.cars)if(!car.finished)bajaDrive(car,dt);
  for(let i=0;i<race.cars.length;i++)for(const b of race.cars.slice(i+1)){
    const a=race.cars[i],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
    if(d>0&&d<10&&Math.abs(a.z-b.z)<4&&!a.finished&&!b.finished){
      const push=(10-d)/2/d;
      a.x+=dx*push;a.y+=dy*push;b.x-=dx*push;b.y-=dy*push;
    }
  }
  race.dust=race.dust.filter(p=>(p.age+=dt)<.48);
  const place=race.cars[0].finished;
  if(place){
    race.result=['','1st place · +10 crystals','2nd place','3rd place','4th place'][place];
    if(place===1){state.crystals+=10;state.earnedCrystals+=10;}
    $('#bajaStatus').textContent=race.result;update();
  }
}
const bajaDepthScale=.68;
const bajaScreenY=y=>46+y*bajaDepthScale;
function bajaShape(g,points,color){
  g.fillStyle=color;g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.closePath();g.fill();
}
function bajaOval(g,x,y,rx,ry,color){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
}
function bajaStroke(g,points,color,width){
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function bajaCactus(g,x,y,size){
  g.save();g.translate(x,y);g.scale(size,size);
  bajaOval(g,4,0,6,1.5,'#a58156');
  g.lineCap='round';g.lineJoin='round';
  bajaStroke(g,[[0,0],[0,-15]],'#35584a',3.7);
  bajaStroke(g,[[-.7,-1],[-.7,-15]],'#76a175',1.1);
  for(const s of [-1,1]){
    const h=s===1?9:6;
    bajaStroke(g,[[s,-h],[s*3.2,-h],[s*4.2,-h-1],[s*4.2,-h-6]],'#527c5c',2.5);
    bajaStroke(g,[[s*4.2-.4,-h-5],[s*4.2-.4,-h-2]],'#93ac75',.7);
  }
  g.restore();
}
function bajaGrandstand(g,x,y){
  g.save();g.translate(x,y);
  bajaShape(g,[[-2,0],[62,0],[70,5],[4,5]],'#ba926b');
  for(let row=0;row<3;row++){
    const top=-11+row*4;
    g.fillStyle='#526064';g.fillRect(0,top,62,3);
    g.fillStyle='#bdac90';g.fillRect(0,top+3,62,1.3);
    for(let k=0;k<13;k++){
      const xx=2+k*4.7,yy=top+Math.sin(k*4+row)*.6;
      g.fillStyle=['#a84f38','#eadcb3','#2e7776','#d5a54b','#485877'][(k+row*3)%5];g.fillRect(xx,yy-1.6,2.8,2.4);
      bajaOval(g,xx+1.4,yy-2.4,1.15,1.18,k%3?'#c99772':'#855d49');
    }
  }
  for(const px of [0,30,61]){g.fillStyle='#5e5148';g.fillRect(px,-17,1,20);}
  bajaShape(g,[[-4,-16],[2,-21],[62,-21],[67,-16]],'#397d7d');
  g.fillStyle='#a3c8b6';g.fillRect(-4,-16,71,1.3);
  g.restore();
}
function bajaPaddock(g){
  // A mechanic's awning, trailers and stacked tires occupy the infield.
  for(const [x,y,color] of [[271,169,'#c35434'],[304,169,'#327e80']]){
    g.fillStyle='#b59268';g.fillRect(x-1,y+1,32,4);
    g.fillStyle='#594f45';g.fillRect(x,y-16,1.3,17);g.fillRect(x+25,y-16,1.3,17);
    g.fillStyle='#826952';g.fillRect(x+2,y-8,21,6);
    bajaShape(g,[[x-3,y-13],[x+4,y-22],[x+21,y-22],[x+29,y-13]],color);
    for(let n=0;n<3;n++)bajaShape(g,[[x+n*9-1,y-13],[x+5+n*6,y-22],[x+8+n*6,y-22],[x+n*9+4,y-13]],'#eedcb6');
    g.fillStyle='#795343';g.fillRect(x-3,y-13,32,2);
  }
  for(let i=0;i<5;i++){
    const x=269+i*8,y=178+Math.sin(i)*1.8;
    bajaOval(g,x,y+1,4,1.8,'#705e4d');bajaOval(g,x,y,3.8,1.8,'#373e3d');
    bajaOval(g,x,y-.6,1.7,.65,'#b39571');
  }
  for(let i=0;i<2;i++){
    const x=333+i*13,y=162+i*2;
    g.fillStyle='#3e4141';g.fillRect(x-1,y-3,2.3,5);g.fillRect(x+7,y-3,2.3,5);
    g.fillStyle='#a49376';g.fillRect(x,y-14,8,14);g.fillStyle='#e9ddbb';g.fillRect(x,y-16,8,13);
    g.fillStyle='#647877';g.fillRect(x+1,y-13,6,3);g.fillStyle='#b36245';g.fillRect(x,y-7,8,1.3);
  }
}
function drawBajaTabletop(g,table,random){
  const {x,y,angle,approach,deck,landing,height}=table;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const project=(along,side,z)=>[
    x+along*dx-side*dy,
    bajaScreenY(y+along*dy+side*dx)-z*.58
  ];
  const profile=[-approach,0,deck,landing];
  const edge=(along,side)=>project(along,side,table.elevation(along));
  for(const side of [-22,22]){
    bajaShape(g,[...profile.map(along=>edge(along,side)),
      project(landing,side,0),project(-approach,side,0)],'#a56d49');
  }
  const start=edge(-approach,0),end=edge(landing,0);
  const clay=g.createLinearGradient(...start,...end);
  for(const [offset,color] of [[0,'#be855b'],[.29,'#c99467'],[.34,'#c58d60'],
    [.67,'#c28a5e'],[.74,'#ae784f'],[1,'#be855b']])clay.addColorStop(offset,color);
  bajaShape(g,[...profile.map(along=>edge(along,-22)),
    ...profile.slice().reverse().map(along=>edge(along,22))],clay);
  for(const side of [-16,-12,-7,5,10,14]){
    bajaStroke(g,profile.map(along=>edge(along,side)),'#935f4448',.63);
  }
  for(let i=0;i<520;i++){
    const along=-approach+random()*(landing+approach),side=random()*43-21.5;
    const [px,py]=edge(along,side);
    g.fillStyle=i%3?'#895c4645':'#edb47c9a';
    g.fillRect(px,py,.35+random()*.9,.38);
  }
  for(const lip of [0,deck]){
    for(let side=-21;side<20;side+=2.5){
      const shift=(random()-.5)*1.6;
      bajaStroke(g,[edge(lip+shift,side),edge(lip+shift,side+1.6)],'#e1ae7955',.75);
    }
  }
}
function drawBajaTerrain(g,track){
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  let seed=14857;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const sand=g.createLinearGradient(0,20,0,330);
  sand.addColorStop(0,'#ebc798');sand.addColorStop(.52,'#e0b17b');sand.addColorStop(1,'#edc38b');
  box(0,0,600,330,sand);
  const sky=g.createLinearGradient(0,0,0,24);
  sky.addColorStop(0,'#9ac8c8');sky.addColorStop(1,'#e1dbc2');box(0,0,600,24,sky);
  bajaShape(g,[[0,15],[42,11],[48,5],[86,4],[93,9],[111,10],[128,15],[160,10],[202,13],[238,6],[263,9],[291,13],[331,10],[359,13],[386,6],[422,4],[430,10],[454,11],[473,15],[509,8],[532,9],[553,14],[580,9],[600,11],[600,24],[0,24]],'#bc9c8e');
  bajaShape(g,[[0,21],[27,15],[68,19],[106,14],[152,21],[219,16],[280,20],[346,15],[396,19],[451,13],[495,20],[540,16],[600,20],[600,26],[0,26]],'#d4ac84');
  for(const [x,y,w] of [[13,15,31],[72,17,18],[195,12,45],[407,14,28],[503,16,39]]){
    bajaShape(g,[[x,y+5],[x+w*.17,y],[x+w*.24,y-5],[x+w*.68,y-5],[x+w*.72,y-1],[x+w,y+4]],'#bf917a');
    bajaShape(g,[[x+w*.24,y-5],[x+w*.68,y-5],[x+w*.72,y-1],[x+w*.48,y-2],[x+w*.34,y+1]],'#d5a285');
    bajaStroke(g,[[x+w*.56,y-4],[x+w*.58,y-2],[x+w*.65,y-.8]],'#ae826e',.6);
  }
  for(let i=0;i<4700;i++){
    const x=random()*600,y=24+random()*306;
    box(x,y,.35+random()*1.35,.3+random()*.42,i%3?'#a677502f':'#fff0bb70');
  }
  for(let i=0;i<170;i++){
    const x=random()*600,y=27+random()*302,r=.55+random()*1.6;
    bajaOval(g,x+.8,y+.7,r*1.4,r*.4,'#b88f64');
    bajaShape(g,[[x-r,y+.1],[x-r*.2,y-r],[x+r*.6,y-r*.65],[x+r,y+.2]],'#c09b79');
  }
  g.save();g.translate(0,46);g.scale(1,.68);g.lineJoin='round';
  function circuit(width,color,drop=0,offset=0){
    g.beginPath();
    track.line.forEach((p,i)=>{
      const q=track.point(i+1),angle=Math.atan2(q.y-p.y,q.x-p.x);
      const x=p.x-offset*Math.sin(angle),y=p.y+offset*Math.cos(angle)+drop;
      if(i)g.lineTo(x,y);else g.moveTo(x,y);
    });
    g.closePath();g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  circuit(62,'#b2865f',4);circuit(60,'#f1c894');circuit(54,'#b37c51');
  circuit(49,'#bb8359');circuit(38,'#c28b60');circuit(28,'#be855b');
  for(const offset of [-16,-12,-7,5,10,14])circuit(.8,'#935f443f',0,offset);
  for(let i=0;i<track.line.length;i++){
    const p=track.point(i),q=track.point(i+1),angle=Math.atan2(q.y-p.y,q.x-p.x),length=Math.hypot(q.x-p.x,q.y-p.y);
    g.save();g.translate(p.x,p.y);g.rotate(angle);
    for(let j=0;j<28;j++)box(random()*length,random()*48-24,.35+random(),.36,j%3?'#895c463d':'#edb47c94');
    if(track.bank(i)){
      box(0,18,length+.3,5,'#cf996a');box(0,23,length+.3,2,'#e2af79');
      for(let j=0;j<3;j++)box(random()*length,18+random()*6,1.4,.4,'#966c4d');
    }
    if(i%2===0){box(-2,-27,4.7,2.2,i%4?'#f2dbad':'#a4513e');box(-2,-25,4.7,.9,'#916647');}
    if(track.ramp(i)){
      const slope=g.createLinearGradient(-11,0,8,0);
      slope.addColorStop(0,'#b27a52');slope.addColorStop(.64,'#d8a774');slope.addColorStop(.72,'#edbf91');slope.addColorStop(.8,'#a16b4b');slope.addColorStop(1,'#b57a52');
      box(-11,-22,20,44,slope);
      for(let j=0;j<90;j++)box(-10+random()*18,-21+random()*42,.7,.45,'#895c474d');
      for(const side of [-1,1]){box(0,side*24,2,4,'#a54130');box(0,side*24,2,1.2,'#fff1bd');}
    }
    g.restore();
  }
  const start=track.point(0),next=track.point(1);
  g.translate(start.x,start.y);g.rotate(Math.atan2(next.y-start.y,next.x-start.x));
  for(let y=-24;y<24;y+=3)for(let x=0;x<6;x+=3)box(x,y,3,3,(x+y)%6?'#463e37':'#fff3d6');
  for(const x of [-34,-17,8])for(const y of [-15,5]){
    bajaStroke(g,[[x-5,y],[x,y],[x,y+9]],'#f2d9ab',.9);
  }
  g.restore();
  if(track.tabletop)drawBajaTabletop(g,track.tabletop,random);
  for(const [x,y,s] of [[18,94,.8],[564,105,.9],[590,207,1],[247,158,.83],[229,175,.56],[124,245,.9],[394,221,.82],[48,290,1.2],[150,315,.75],[492,52,.75]]){
    if(track.line.every(p=>Math.hypot(x-p.x,(y-6-bajaScreenY(p.y))/.68)>38))bajaCactus(g,x,y,s);
  }
  for(const x of [205,273,341])bajaGrandstand(g,x,50);
  g.save();g.translate(...track.paddock);
  bajaPaddock(g);
  // Race control board beside the mechanic bays, with a checkered end panel.
  box(266,194,1.4,9,'#78634d');box(317,194,1.4,9,'#78634d');
  box(262,182,61,14,'#815943');box(261,180,61,14,'#285e60');
  box(262,181,59,.8,'#b9d6be');g.font='700 7px "Barlow Condensed",sans-serif';g.fillStyle='#fff1cf';g.fillText('BAJA BONANZA',266,190);
  for(let i=0;i<28;i++){const x=264+i*2,y=192;box(x,y,1.9,1,(i%2)?'#e8d9b9':'#3b5450');}
  g.restore();
}
function drawBajaQuad(g,car){
  const ground=bajaScreenY(car.y),lift=car.z*.58;
  const dx=Math.cos(car.heading),dy=Math.sin(car.heading);
  const sinPitch=Math.sin(car.pitch),cosPitch=Math.cos(car.pitch);
  const point=(x,y,z=0)=>{
    const forward=x*cosPitch-z*sinPitch;
    const height=z*cosPitch+x*sinPitch*.58;
    return [car.x+forward*dx-y*dy,ground+(forward*dy+y*dx)*.68-height-lift];
  };
  const panel=(points,color)=>bajaShape(g,points.map(([x,y,z])=>point(x,y,z)),color);
  bajaOval(g,car.x+1+lift*.18,ground+1,10,4.5,car.z>4?'#775c454d':'#70523d91');
  const wheels=[[BAJA_REAR_AXLE,-5.9],[BAJA_REAR_AXLE,5.9],[BAJA_FRONT_AXLE,-5.3],[BAJA_FRONT_AXLE,5.3]].sort((a,b)=>point(...a)[1]-point(...b)[1]);
  function wheel([x,y]){
    const [px,py]=point(x,y,1.8);
    g.save();g.translate(px,py);g.scale(1,.76);g.rotate(car.heading);
    bajaOval(g,0,0,3.65,2.65,'#292d30');
    for(let k=-2;k<=2;k++)bajaStroke(g,[[k*1.15-.5,-1.8],[k*1.15+.12,-.95]],'#666361',.6);
    bajaOval(g,0,1.3,1.7,.72,'#798383');g.restore();
  }
  wheels.slice(0,2).forEach(wheel);
  panel([[-8,-3,2],[7,-3,2],[9,0,2],[7,3,2],[-8,3,2]],'#41444a');
  wheels.slice(2).forEach(wheel);
  for(const [rear,front] of [[-8.4,-3.1],[2.6,8.8]]){
    panel([[rear,-5.3,3],[front,-5.2,3],[front,5.2,3],[rear,5.3,3]],car.color);
    panel([[rear,5.3,3],[front,5.2,3],[front-1,5.1,1.8],[rear,5.1,2]],'#604238');
    bajaStroke(g,[point(rear+.7,-4.5,3.1),point(front-.7,-4.5,3.1)],'#fff1c5',.7);
  }
  panel([[-6,-2.1,3.7],[1,-2,4.7],[4,-1.4,4],[4,1.4,4],[-6,2.1,3.7]],'#303c40');
  panel([[3,-2.2,4.1],[8,-1.6,3.3],[8,1.6,3.3],[3,2.2,4.1]],'#f6dfb3');
  for(const side of [-1,1]){
    bajaStroke(g,[point(-2,side*1.4,5.4),point(-.6,side*3.2,3.2),point(-2,side*3.6,2)],'#334556',1.6);
    bajaStroke(g,[point(-1.8,side*1.5,7),point(1.5,side*2.7,5.4),point(3,side*2.4,5.6)],car.color,1.35);
  }
  const [hx,hy]=point(-1.5,0,8);
  bajaOval(g,hx,hy+2.2,2.9,2.4,'#324654');
  bajaOval(g,hx,hy,2.85,2.6,car.id?car.color:'#fff1d9');
  bajaStroke(g,[point(-1.3,-2.3,8.1),point(.55,-1.7,7.9),point(.8,1.3,7.9)],'#354853',1);
  if(!car.id)bajaShape(g,[[hx-2.6,hy-7],[hx+2.6,hy-7],[hx,hy-4]],'#fff7d9');
}
let bajaBackdrop=null;
let bajaBackdropTrack=null;
function drawBajaRace(){
  const surface=$('#bajaCanvas'),g=surface.getContext('2d'),race=bajaRace;
  const {track}=race;
  const density=Math.min(3,window.devicePixelRatio||1);
  const width=Math.max(600,Math.round((surface.clientWidth||600)*density));
  const height=Math.round(width*330/600);
  if(surface.width!==width||surface.height!==height){surface.width=width;surface.height=height;}
  if(!bajaBackdrop||bajaBackdrop.width!==width||bajaBackdropTrack!==track){
    bajaBackdropTrack=track;
    bajaBackdrop=document.createElement('canvas');
    bajaBackdrop.width=width;bajaBackdrop.height=height;
    const terrain=bajaBackdrop.getContext('2d');terrain.setTransform(width/600,0,0,height/330,0,0);
    drawBajaTerrain(terrain,track);
  }
  g.setTransform(1,0,0,1,0,0);g.drawImage(bajaBackdrop,0,0);
  g.setTransform(width/600,0,0,height/330,0,0);
  for(const p of race.dust){
    const fade=1-p.age/.48;
    g.globalAlpha=fade*.54;
    bajaOval(g,p.x+1,bajaScreenY(p.y)-p.z*.58-p.age*7,1.5+p.age*8,1+p.age*4,'#f8d3a0');
    bajaOval(g,p.x-1,bajaScreenY(p.y)-p.z*.58-p.age*9,1+p.age*5,.7+p.age*3,'#edd0ad');
  }
  g.globalAlpha=1;
  for(const car of [...race.cars].sort((a,b)=>a.y-b.y))drawBajaQuad(g,car);
  updateBajaInstruments(race);
}
function bajaRaceProgress(track,car){
  const center=track.point(car.index),next=track.point(car.index+1),prev=track.point(car.index-1);
  const dx=next.x-center.x,dy=next.y-center.y,spacing=Math.hypot(dx,dy);
  const along=((car.x-center.x)*dx+(car.y-center.y)*dy)/spacing;
  const step=along<0?Math.hypot(center.x-prev.x,center.y-prev.y):spacing;
  return car.index+Math.max(-.5,Math.min(.5,along/step));
}
function updateBajaInstruments(race){
  const {track,cars}=race,car=cars[0],progress=bajaRaceProgress(track,car);
  const place=car.finished||1+cars.slice(1).filter(other=>other.finished||bajaRaceProgress(track,other)>progress).length;
  const speed=race.result?0:Math.round(100*Math.hypot(car.vx,car.vy)*BAJA_GAS_DRAG/BAJA_ACCELERATION);
  const lap=Math.min(3,1+Math.floor(Math.max(0,car.progress)/track.line.length));
  const status=race.result||(race.countdown>0?'Starting in '+Math.ceil(race.countdown):'Lap '+lap+' / 3');
  for(const [id,value] of [['#bajaSpeed',speed+'%'],['#bajaPlace',place+' / '+cars.length],['#bajaStatus',status]]){
    const readout=$(id);
    if(readout.textContent!==value)readout.textContent=value;
  }
}
