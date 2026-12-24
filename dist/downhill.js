// Distances in metres, time in seconds. Keep the village position at the lift.
const skiRuns=[
  {name:'● Clover Glade',length:500,grade:.68,width:13,bend:9},
  {name:'■ Bluebird',length:740,grade:.78,width:10,bend:15},
  {name:'◆ Raven Ridge',length:960,grade:.88,width:8,bend:19}
];
function skiRecord(i){
  const r=state.downhill?.[i];
  return r?.complete===true&&Number.isFinite(r.score)&&(r.time===null||Number.isFinite(r.time)&&r.time>0)?r:null;
}
function skiBest(i){
  const score=state.downhill?.[i]?.score;
  return Number.isSafeInteger(score)&&score>0?score:0;
}
function skiCombo(r,turns){
  const names=r.moves.slice();
  if(turns)names.push((turns*360)+'°');
  return names.join(' + ')||(r.cliffJump?'Cliff drop':'Jump');
}
function scoreSkiJump(r,turns,downSpeed){
  // Count the final spin once, as on a wakeboard. Either ski end can lead.
  const spin=turns===.5?50:Math.max(0,turns*200-100);
  const height=Math.round(r.jumpPeak*40);
  const soft=Math.max(0,1-downSpeed/12);
  const alignment=Math.max(0,1-Math.abs(r.settle)/(Math.PI/3));
  const landing=Math.round(100*soft+150*alignment);
  const tricks=r.trickBonus+spin;
  const points=height+tricks+landing;
  r.totals.height+=height;r.totals.tricks+=tricks;r.totals.landing+=landing;
  r.score+=points;
  r.lastTrick=skiCombo(r,turns);
  const quality=alignment>.9?'Perfect line':soft>.5?'Smooth':'Landed';
  r.feedback=quality.toUpperCase()+' +'+points.toLocaleString('en-US');
  if(r.score>skiBest(r.level)){
    const old=skiRecord(r.level);
    state.downhill??=[];
    state.downhill[r.level]={time:old?.time??null,complete:!!old,score:r.score};
    save();
  }
}
function updateSkiScore(r){
  const spin=Math.round(Math.abs(r.spin)/Math.PI)/2;
  const trick=r.fall?'Wipeout!':r.y?skiCombo(r,spin):r.lastTrick||r.run.name;
  const bonus=r.fall?'NO POINTS':r.y?(r.trickLabel==='Too late'?'TOO LATE':'LAND TO SCORE'):r.feedback||'JUMP TO SCORE';
  const set=(id,value)=>{
    const node=$(id);
    if(node.textContent!==value)node.textContent=value;
  };
  set('#skiBest',skiBest(r.level).toLocaleString('en-US'));
  set('#skiScore',r.score.toLocaleString('en-US'));
  set('#skiTrick',trick);
  set('#skiBonus',bonus);
  set('#skiFalls',r.falls+' wipeout'+(r.falls===1?'':'s'));
  const offset=r.x-piste(r,r.z),distance=Math.ceil(Math.abs(offset)-r.run.width);
  const guide=distance>1?(offset>0?'← Trail '+distance+' m':'Trail '+distance+' m →'):'';
  const mode=[r.time.toFixed(1)+' s','Freestyle','Free ski'][r.mode];
  set('#skiStats',[Math.round(r.speed*3.6)+' km/h',mode,Math.max(0,Math.ceil(r.run.length-r.z))+' m',
    r.backwards?'Backwards':'',guide].filter(Boolean).join(' · '));
}
const skiTricks={' ':'Grab',f:'Front flip',r:'Roll',b:'Back flip'};
function skiAirControls(air){
  $('#skiJump').textContent=air?'Grab':'Jump';
  $('#skiTricks').hidden=!air;
}
function skiTrick(r,key){
  if(!r||r.phase!=='run'||!r.y||r.fall)return;
  // Pitch and roll have independent clocks. Opposite flips share pitch.
  const grab=key===' ',slot=grab?'grab':key==='r'?'roll':'flip';
  if(r[slot])return;
  const remaining=(r.vy+Math.sqrt(r.vy*r.vy+19.6*r.y))/9.8;
  if(remaining<(grab ? .18:.42)){
    if(!r.flip&&!r.roll&&!r.grab)r.trickLabel='Too late';
    return;
  }
  r[slot]={key,age:0,duration:Math.min(grab ? .7:.88,remaining*.94)};
  r.moves.push(skiTricks[key]);
  r.trickLabel=r.moves.join(' + ');
}
function advanceSkiTricks(r,t){
  for(const slot of ['grab','flip','roll']){
    const action=r[slot];
    if(!action)continue;
    action.age+=t;
    if(action.age>=action.duration){
      r.trickBonus+=slot==='grab'?100:150;
      r[slot]=null;
    }
  }
}
function clearSkiTricks(r){
  r.cliffJump=false;
  r.grab=r.flip=r.roll=null;
  r.moves=[];r.jumpPeak=0;r.trickBonus=0;r.trickLabel='';
  skiAirControls(false);
}
function boardLift(){
  if(!requireActivityPower()||snow.sled?.air||snow.wipeout)return;
  villageRide('skis');
  snow.target=null;
  snow.ski={phase:'lift',lift:0};
  $('#skiControls').hidden=false;
  $('#skiJump').hidden=true;
  $('#skiExit').onclick=$('#skiLeave').onclick=leaveSlope;
  $('#summit').oncancel=leaveSlope;
  $('#skiStart').onclick=startSlope;
  skiAirControls(false);
  for(const [id,key] of [['#skiFront','f'],['#skiRoll','r'],['#skiBack','b']]){
    $(id).onpointerdown=e=>{e.preventDefault();skiTrick(snow?.ski,key);};
  }
  const jump=$('#skiJump');
  jump.onpointerdown=e=>{
    e.preventDefault();
    if(snow?.ski?.y)return skiTrick(snow.ski,' ');
    jump.setPointerCapture(e.pointerId);keys.add('jump');
    if(snow?.ski?.phase==='run'&&!snow.ski.y)snow.ski.charge=.05;
  };
  jump.onlostpointercapture=()=>keys.delete('jump');
}
function leaveSlope(){
  $('#skiHeat').hidden=true;
  if(snow)delete snow.ski;
  keys.clear();
  $('#skiControls').hidden=true;
  $('#summit').close();
  canvas.focus({preventScroll:true});
}
function summitMenu(r){
  $('#skiHeat').hidden=true;
  keys.clear();
  $('#skiJump').hidden=true;
  skiAirControls(false);
  $('#summitTitle').textContent=r.phase==='finish'?'Finish · '+r.run.name:'Frostpine summit';
  $('#skiReport').textContent=r.report||'';
  $('#skiHelp').open=false;
  $('#skiGearLabel').hidden=!skiRecord(0);
  for(let i=0;i<skiRuns.length;i++){
    const locked=i>0&&!skiRecord(i-1);
    const button=$('#skiTrail'+i);
    button.disabled=locked;
    button.checked=i===r.level;
    if(i)$('#skiHint'+i).textContent=locked?'Finish '+skiRuns[i-1].name.slice(2):skiRuns[i].length+' m · '+(i===1?'Medium':'Expert');
  }
  $('#skiMode'+r.mode).checked=true;
  $('#skiStart').textContent=r.report?'Ride again':'Start run';
  $('#summit').showModal();
}
function newSlope(level,mode,gear,phase){
  return {level,mode,gear,run:skiRuns[level],phase,time:0,x:0,z:0,speed:5,turn:0,
    totals:{height:0,tricks:0,landing:0},gateHits:[],moves:[],jumpPeak:0,falls:0,
    backwards:false,trickBonus:0,charge:0,y:0,vy:0,spin:0,omega:0,edgeLoad:0,bank:0,transfer:0,cameraTurn:0,settle:0,impactSpin:0,impactRate:0,misses:0,score:0,longest:0,peak:0,fall:0,tracks:[],powder:[],emission:0,compression:0,tuck:0,brake:0};
}
function startSlope(){
  if(!['summit','finish'].includes(snow?.ski?.phase))return;
  const level=skiRuns.findIndex((_,i)=>$('#skiTrail'+i).checked);
  const mode=[0,1,2].find(i=>$('#skiMode'+i).checked);
  if(!skiRuns[level]||mode===undefined||level&&!skiRecord(level-1)||!requireActivityPower())return;
  $('#summit').close();
  $('#skiJump').hidden=false;
  snow.ski=newSlope(level,mode,$('#skiGear').checked,'run');
  updateSkiScore(snow.ski);
  $('#skiHeat').hidden=false;
  canvas.focus({preventScroll:true});
}
function finishSlope(r){
  r.phase='finish';
  const old=skiRecord(r.level);
  const best={time:r.mode===0?Math.min(old?.time||Infinity,r.time):old?.time||null,
    score:Math.max(skiBest(r.level),r.score),complete:true};
  const bonus=r.mode===0?Number(r.time<r.run.length/15):r.mode===1?Math.min(3,Math.floor(r.score/300)):0;
  const gain=1+r.level+bonus;
  state.downhill??=[];
  state.downhill[r.level]=best;
  state.crystals+=gain;
  state.earnedCrystals+=gain;
  r.report=(r.mode===0?r.misses+' gates missed · '+r.time.toFixed(1)+' s\n':'') +Math.round(r.peak*3.6)+' km/h · '+r.longest.toFixed(1)+' m longest jump\n'+
    'Height '+r.totals.height+' · Tricks '+r.totals.tricks+' · Landings '+r.totals.landing+'\n'+
    r.score.toLocaleString('en-US')+' points · +'+gain+' crystals\nBest · '+(best.time?best.time.toFixed(1)+' s / ':'')+best.score.toLocaleString('en-US')+' points';
  if(!old&&r.level<2)r.report+='\nUnlocked '+skiRuns[r.level+1].name+' + '+(r.level?'glacier jacket':'gold skis');
  update();
  summitMenu(r);
}
function piste(r,z){
  return r.run.bend*(Math.sin(z/44)-.35*Math.sin(z/22));
}
function kicker(r,z){
  const n=Math.round((z-60)/90);
  return {z:60+n*90,x:r.mode===1?0:Math.sin(n*4)*4};
}
// Total vertical drop including the sustained grade. Its derivative drives both
// gravity and camera pitch, so the skier accelerates on the visible steeps.
function skiDrop(r,z){
  return r.run.grade*z+(5+r.level)*Math.sin(z/26)+1.45*Math.sin(z/13)+.32*Math.sin(z/6);
}
function skiGradeAt(r,z){
  return r.run.grade+(5+r.level)/26*Math.cos(z/26)+1.45/13*Math.cos(z/13)+.32/6*Math.cos(z/6);
}
// The packed centre curves up to the lip and blends into soft shoulders.
function jumpSurface(dx,t){
  return t*t*(1-skiEase((Math.abs(dx)-2.1)/.9));
}
function drawSnowJump(r,k,project,scale,start){
  const center=piste(r,k.z)+k.x;
  const surface=(x,t)=>project(center+x,k.z-5+5*t,jumpSurface(x,t));
  const line=(x,offset=0)=>Array.from({length:13},(_,i)=>surface(x+offset*i/12,start+(1-start)*i/12));
  const band=(a,b,color)=>polygon([...line(a),...line(b).reverse()],color);
  const top=surface(0,1)[1],bottom=surface(0,start)[1];
  // A blue shadow on the lee side, a sunlit shoulder and a fresh white cap.
  band(-3.3,3.2,seaGradient(top,bottom,['#789fc8','#aac9e5','#dfeefe']));
  const edges=[2.1,2.25,2.45,2.7,2.9,3];
  for(const d of [-1,1]){
    const colors=d<0?['#dfedfa','#b9d4eb','#99bbdd','#89aed3','#99bddf']:
      ['#ffffff','#f6fcff','#e9f6ff','#c8e0f4','#b2cde7'];
    colors.forEach((color,i)=>band(d*edges[i],d*edges[i+1],color));
  }
  band(-2.1,2.1,seaGradient(top,bottom,['#ffffff','#f6fcff','#c6def3','#e8f4ff']));
  for(let j=-9;j<=9;j++){
    characterLimb(line(j*.21),'#a0c1de50',Math.max(.35,scale*.014));
  }
  const crest=Array.from({length:41},(_,i)=>surface((i-20)*.15,1));
  characterLimb(crest,'#ffffff',Math.max(1,scale*.065));
  for(const side of [-1,1])drawSkiGate(r,k.z,center,side,true,project,scale);
}
// Fixed world coordinates keep the approach and landing straight as the trail bends.
const ravenCliffs=[
  {z:90,x:43,h:4},{z:190,x:-43,h:4.5},{z:365,x:43,h:5,full:true},
  {z:465,x:-43,h:5},{z:640,x:43,h:5.5},{z:742,x:-43,h:6,full:true},{z:890,x:39,h:6}
];
// A wooded edge runs out to one horizon. The bypass loses the same
// elevation gradually, so the two routes rejoin without a second wall.
function cliffFraction(c,x){
  return c.full?1:skiEase((Math.sign(c.x)*x-31)/(Math.abs(c.x)-36));
}
function cliffElevation(r,z,x){
  if(r.level!==2)return 0;
  let elevation=0;
  for(const c of ravenCliffs){
    if(z<c.z)break;
    elevation-=c.h;
    if(!c.full&&z<c.z+48)return elevation+c.h*(1-cliffFraction(c,x))*(1-skiEase((z-c.z)/48));
  }
  return elevation;
}
function drawCliffBypass(c,z,project,w){
  const side=Math.sign(c.x);
  const line=(row,pad)=>{
    const points=[];
    for(let i=0;i<=10;i++){
      const x=side*(31+i*(Math.abs(c.x)-36)/10);
      const [u,v]=project(x,row);
      points.push([u,v+pad]);
    }
    points.unshift([side>0?0:w,points[0][1]]);
    points.push([side>0?w:0,points[11][1]]);
    return points;
  };
  polygon([...line(z,.7),...line(z+1,-.7).reverse()],ctx.fillStyle);
}
function drawRavenCliff(r,c,project,w){
  // Sample the upper snow in world metres so the broken edge stays fixed
  // through camera turns. The packed line between the poles stays low.
  const top=(x,h=0)=>project(x,c.z-.001,h);
  const [origin,y]=top(0);
  const scale=top(1)[0]-origin;
  const step=scale>5?.32:1;
  const first=Math.floor(-origin/scale/step)-3;
  const last=Math.ceil((w-origin)/scale/step)+3;
  const lip=[],cap=[],drift=[],base=[];
  for(let i=first;i<=last;i++){
    const x=i*step,amount=cliffFraction(c,x);
    if(!amount)continue;
    const wind=.5+.28*Math.sin(x*1.27+c.z)+.22*Math.cos(x*2.4);
    const grain=seaNoise(i+c.z*17);
    const height=amount*(.07+.28*wind+.09*grain);
    lip.push(top(x,height));
    cap.push(top(x,height*(.25+.42*grain)));
    drift.push(top(x,-amount*(.08+.24*wind+.19*grain)));
    base.push(top(x,-amount*(.26+.43*wind+.21*grain)));
  }
  if(lip.length<2)return;
  polygon([...lip,...base.reverse()],seaGradient(y,y+scale*.84,['#90b1d6','#deecfa00']));
  polygon([...lip,...drift.reverse()],'#dfedfa');
  polygon([...lip,...cap.reverse()],'#ffffff');
  // Clusters of exposed slate, with snow catching on their uphill faces.
  const trail=piste(r,c.z);
  if(scale>3)for(let i=Math.floor(first*step);i<=last*step;i++){
    const seed=i+31*c.z;
    const x=i+seaNoise(seed);
    if(cliffFraction(c,x)<.4||Math.abs(x-c.x)<4||Math.abs(x-trail)<r.run.width+1||seaNoise(seed+9)<.51)continue;
    const size=.35+.75*seaNoise(seed-7);
    const p=(u,v)=>top(x+u*size,v*size);
    polygon([p(-1,-.17),p(-.62,.32),p(.1,.63),p(.76,.38),p(1,-.07),p(.23,-.25)],'#475b72');
    polygon([p(-1,-.17),p(-.62,.32),p(.1,.63),p(-.19,-.08)],'#788fa6');
    polygon([p(.1,.63),p(.76,.38),p(1,-.07),p(.42,.08)],'#30455e');
    polygon([p(-.75,.23),p(-.49,.53),p(.17,.7),p(.7,.46),p(.81,.28),p(.3,.34),p(-.12,.22),p(-.34,.33)],'#f4fbff');
    polygon([p(-1.3,-.18),p(-.53,.02),p(.05,-.12),p(.49,-.04),p(1.4,-.24),p(-.32,-.38)],'#eaf6ff');
  }
  for(const d of [-1,1]){
    const pole=y=>top(c.x+4.8*d,y);
    characterLimb([pole(0),pole(1.6)],'#232c40',Math.max(1,scale*.08));
    characterLimb([pole(1),pole(1.6)],'#ffac0c',Math.max(1,scale*.1));
  }
}
function drawCliffWarning(x,z,project,scale){
  const seed=z*13+Math.round(x);
  const lean=(seaNoise(seed)-.5)*.24;
  const post=y=>project(x+lean*y,z,y);
  characterLimb([post(0),post(3)],'#493b37',Math.max(1,scale*.23));
  const [a,b]=post(2.5);
  ctx.save();
  ctx.translate(a,b);ctx.scale(scale,scale);
  ctx.rotate(lean);
  ctx.fillStyle='#997358';ctx.fillRect(-.085,-.35,.1,2.81);
  ctx.fillStyle='#c19d77';ctx.fillRect(-.065,.85,.026,1.28);
  // The board hangs a little crooked. Keep the wear fixed to each sign.
  ctx.rotate((seaNoise(seed+1)>.5?1:-1)*.095);
  polygon([[0,-2.03],[-.93,-.53],[.93,-.53]],'#503d39');
  polygon([[0,-1.94],[-.83,-.58],[.83,-.58]],'#bb202a');
  polygon([[0,-1.66],[-.54,-.76],[.54,-.76]],'#fffdf7');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#ad1521';ctx.font='900 0.79px sans-serif';ctx.fillText('!',0,-1.07);
  const board=[[-1.96,-.66],[-1.57,-.66],[-1.46,-.59],[-1.4,-.66],[1.83,-.66],
    [1.96,-.51],[1.96,.26],[1.8,.33],[1.96,.39],[1.9,.66],[-.85,.66],
    [-.98,.57],[-1.04,.66],[-1.82,.66],[-1.96,.51],[-1.96,-.16],[-1.8,-.25],[-1.96,-.28]];
  polygon(board.map(([u,v])=>[u,v+.09]),'#493d39');
  polygon(board,'#775849');
  polygon(board.map(([u,v])=>[u*.975,v*.92]),'#fffef9');
  ctx.strokeStyle='#b8262c';ctx.lineWidth=.051;
  ctx.strokeRect(-1.79,-.49,3.58,.98);
  ctx.fillStyle='#c21b25';ctx.font='900 0.89px sans-serif';
  ctx.fillText('DANGER',0,.045,3.12);
  for(const d of [-1,1]){
    ellipse(d*1.67,0,.073,.073,'#745444');
    ellipse(d*1.67,-.018,.044,.044,'#b6afa3');
  }
  for(let i=0;i<17;i++){
    const u=seaNoise(seed+i+2)*3.4-1.7,v=i%2?.56:-.56;
    const size=.05+.19*seaNoise(seed-i-1);
    polygon([[u,v],[u+size,v],[u+.04,v*(1-size*1.5)]],i%3?'#c3b5a6':'#956547');
  }
  polygon([[-1.9,-.66],[-1.52,-.75],[-.92,-.73],[-.46,-.65],[-1.39,-.6]],'#e6f4ff');
  ctx.restore();
}
function skiRampHeight(r,x,z){
  const k=kicker(r,z);
  if(z<k.z-5||z>k.z||Math.abs(x-piste(r,k.z)-k.x)>3)return 0;
  return jumpSurface(x-piste(r,k.z)-k.x,(z-k.z+5)/5);
}
// The same seeded glades feed rendering and collision checks. Generate
// only the columns in view so skiers can explore either side indefinitely.
function forestRow(r,z,center,range,visit){
  const middle=piste(r,z),edge=r.run.width;
  const cliff=r.level===2&&ravenCliffs.find(c=>z>=c.z-26&&z<=c.z+60);
  const clear=(x,margin)=>cliff&&Math.abs(x-cliff.x)<(z<=cliff.z?8:9)+margin;
  for(const side of [-1,1]){
    const cabinZ=side===1?39:93;
    if(z%103===cabinZ&&!clear(middle+side*(edge+7),4))visit(middle+side*(edge+7),1,true);
    if(z%2)continue;
    const offset=side*(center-middle)-edge;
    const first=Math.max(0,Math.floor((offset-range-2)/10));
    const last=Math.floor((offset+range)/10);
    for(let i=first;i<=last;i++){
      if((z+2*i+(side===1?0:4))%8!==0)continue;
      const seed=z*13+side*(i*251+71)+r.level*1777;
      if(seaNoise(seed)<.14)continue;
      if(!i&&Math.abs(z-cabinZ-103*Math.round((z-cabinZ)/103))<5)continue;
      const x=middle+side*(edge+4+i*10+seaNoise(seed+1)*7);
      if(clear(x,0))continue;
      visit(x,.74+seaNoise(seed+2)*.87,false);
    }
  }
}
function powderDepth(r,x,z){
  const distance=Math.abs(x-piste(r,z))-r.run.width;
  return skiEase(distance/6);
}
function forestHit(r,oldX,oldZ){
  if(Math.abs(r.x-piste(r,r.z))<r.run.width)return null;
  const dx=r.x-oldX,dz=r.z-oldZ;
  let hit=null;
  for(let z=Math.ceil(oldZ-1);z<=r.z+1;z++){
    forestRow(r,z,r.x,5,(x,size,cabin)=>{
      const t=seaClamp(((x-oldX)*dx+(z-oldZ)*dz)/(dx*dx+dz*dz||1),0,1);
      const gap=Math.abs(oldX+t*dx-x),along=Math.abs(oldZ+t*dz-z);
      if(r.y>size*6.6)return;
      if(!cabin&&r.treeHit?.x===x&&r.treeHit.z===z)return;
      const radius=cabin?3.25:.38+.17*size;
      if(cabin?gap<radius&&along<.8:Math.hypot(gap,along)<radius)hit={x,z,radius,cabin,size};
    });
  }
  return hit;
}
function bumpSlopeTree(r,tree){
  const side=Math.sign(r.x-tree.x)||Math.sign(piste(r,tree.z)-tree.x)||1;
  r.treeHit={...tree,age:0,side};
  // Shed clumps from the snowy rims of all six tiers of the fir.
  for(let i=0;i<84;i++){
    const tier=i%6,dir=Math.random()<.5?-1:1;
    const spread=(1.65-tier*.205)*tree.size;
    r.powder.push({x:tree.x+dir*spread*Math.random(),z:tree.z-Math.random()*.6,
      y:tree.size*(.9+tier*.89+Math.random()*.65),
      dx:dir*(.5+Math.random()*2),dz:-Math.random()*1.5,dy:Math.random()*1.6,
      age:0,life:1.65,size:.035+Math.random()*.08,cloud:i%4===0});
  }
}
function spraySnow(r,count,strength,burst=false){
  // Snow leaves the outside edge with a fraction of the skier's momentum.
  for(let i=0;i<count;i++){
    const d=burst||Math.random()>Math.abs(r.bank)?(Math.random()<.5?-1:1):-Math.sign(r.bank);
    const u=Math.random(),v=Math.random();
    const [x,z]=skiEdgePoint(r,d,.28);
    r.powder.push({x,z,y:.05+skiRampHeight(r,r.x,r.z),
      dx:d*(1+u*strength*1.7)+Math.sin(r.turn)*r.speed*.45,
      dz:r.speed*(.45+v*.36)-1.6,dy:(.42+Math.random())*strength*1.27,
      age:0,life:.25+v*.52,size:.012+u*.043,cloud:Math.random()<.26});
  }
  if(r.powder.length>280)r.powder.splice(0,r.powder.length-280);
}
function advancePowder(r,t){
  for(const p of r.powder){
    p.age+=t;p.x+=p.dx*t;p.z+=p.dz*t;
    p.dy-=9.8*t;p.y+=p.dy*t;
  }
  r.powder=r.powder.filter(p=>p.age<p.life&&p.y>-.03&&p.z>r.z-5);
}
const skiFallDuration=1.65;
function startSkiFall(r,obstacle,downSpeed){
  r.obstacle=obstacle;
  r.fall=skiFallDuration;
  r.falls++;r.lastTrick='Wipeout!';r.feedback='NO POINTS';
  r.impactSpin=r.settle;
  r.impactRate=r.omega;
  r.side=Math.sign(r.impactRate)||Math.sign(Math.sin(r.settle))||Math.sign(r.turn)||Math.sign(r.x-piste(r,r.z))||1;
  r.recoverTurn=-Math.sign(r.x-piste(r,r.z))*.56;
  const force=seaClamp((r.speed+downSpeed*.8)/26,.2,1);
  r.slide={force,heading:r.turn,marks:[[r.x,r.z]],contact:.31-.09*force};
  r.transfer=r.bank=r.edgeLoad=r.settle=r.omega=0;
  r.speed=Math.min(obstacle?4:16,r.speed*.76);
  r.spin=r.y=r.vy=r.charge=r.tuck=r.brake=0;
  r.compression=.95;
  spraySnow(r,155,2.3+force*2.2,true);
}
function tumble(r,t){
  const elapsed=skiFallDuration-r.fall;
  const {force,heading,contact,marks}=r.slide;
  r.fall=Math.max(0,r.fall-t);
  // Separate edge catch, shoulder contact and the smaller rebound.
  if(elapsed<contact&&elapsed+t>=contact)spraySnow(r,94,2.8+force*2,true);
  if(elapsed<contact+.29&&elapsed+t>=contact+.29)spraySnow(r,44,2.2,true);
  const friction=12+2*Math.abs(Math.sin(r.impactSpin))+powderDepth(r,r.x,r.z)*7;
  const glide=skiEase((elapsed+t-1.31)/.34);
  const speed=Math.max(3*glide,r.speed-friction*t);
  const distance=(speed+r.speed)*.5*t;
  r.speed=speed;
  r.z+=distance*Math.cos(r.turn);
  if(r.obstacle){
    const {x,radius}=r.obstacle;
    const direction=Math.sign(r.x-x)||Math.sign(r.recoverTurn)||1;
    r.x+=(x+direction*(radius+.65)-r.x)*(1-Math.exp(-7*t));
  }else r.x+=distance*Math.sin(r.turn);
  if(distance>.005&&!glide){
    marks.push([r.x,r.z]);
    spraySnow(r,Math.ceil(distance*16),1.1+speed*.12,true);
  }
  const rise=skiEase((elapsed+t-.98)/.67);
  r.turn=heading+(r.recoverTurn-heading)*rise;
  if(!r.fall){r.speed=3;r.obstacle=r.slide=null;}
}
function drawSlideMarks(r,project,h){
  const {marks}=r.slide;
  if(marks.length<2)return;
  const banks=[[],[]];
  for(let i=0;i<marks.length;i++){
    const [x,z]=marks[i];
    if(z<r.z-6)continue;
    const spread=.19+.26*skiEase(i/5)+.07*Math.sin(i*.71);
    for(const side of [-1,1]){
      const u=seaNoise(i+side*31);
      const q=project(x+side*(spread+u*.13),z);
      banks[side===1?1:0].push(q);
      ellipse(...q,h*(.007+u*.012),h*(.003+u*.006),'#ffffffaa');
    }
  }
  if(banks[0].length<2)return;
  ctx.save();
  ctx.globalAlpha=skiEase(r.fall/.32);
  polygon(banks[0].concat(banks[1].slice().reverse()),'#8eb2d14d');
  for(const bank of banks)characterLimb(bank,'#a1bfdb8a',h*.006);
  ctx.restore();
}
// The ski tips reach the poles before the boots cross the timing line.
// Keep impacts separate from race time, which includes missed-gate penalties.
function strikeSkiGates(r,oldX,prev,t){
  const check=(z,center,jump)=>{
    if(z<prev||z>r.z+.95||z>=r.run.length||r.y>(jump?1.6:2.55))return;
    const x=oldX+(r.x-oldX)*(z-prev)/(r.z-prev||1);
    const side=x<center?-1:1;
    const offset=Math.abs(x-center);
    if(jump?Math.abs(offset-3.12)>.43:offset<4.57||offset>6.93)return;
    if(r.gateHits.some(hit=>hit.z===z&&hit.jump===jump))return;
    r.gateHits.push({z,jump,side,age:t*.5});
  };
  if(r.mode===0){
    const z=30+60*Math.round((r.z-30)/60);
    check(z,piste(r,z),false);
  }
  const k=kicker(r,r.z);
  check(k.z,piste(r,k.z)+k.x,true);
}
function gateBend(age){
  // Fast compression, then a damped return about the hinge at snow level.
  const release=age-.105;
  return 1.48*(release<0?Math.sin(age/.105*Math.PI/2):
    Math.exp(-6*release)*Math.cos(13*release));
}
function drawSkiGate(r,z,center,side,jump,project,scale){
  const hit=r.gateHits?.find(h=>h.z===z&&h.side===side&&h.jump===jump);
  const angle=hit?gateBend(hit.age):0;
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const base=center+side*(jump?3.12:5);
  const top=jump?1.65:2.58;
  const red=jump||z%120===30;
  const color=red?'#ed3341':'#2266e4',dark=red?'#9c2032':'#133f94';
  const width=Math.max(1.15,scale*.082);
  const at=(u,h)=>{
    const shaft=Math.max(0,h-.12);
    const push=shaft*sin;
    return project(base+side*(u+.76*push),z+.65*push,Math.min(.12,h)+shaft*cos);
  };
  const pole=(u,a,b,paint,size=1)=>characterLimb([at(u,a),at(u,b)],paint,width*size);
  if(jump){
    polygon([at(0,1.6),at(.82,1.4),at(0,1.13)],'#ff4735');
    polygon([at(0,1.58),at(.82,1.4),at(.18,1.46)],'#ff9270');
    polygon([at(.15,1.5),at(.43,1.39),at(.15,1.29)],'#fff8ec');
  }else{
    // Reinforced sleeves and a slightly sagging cloth panel.
    const cloth=(u,v)=>at(1.5*u,2.45-1.18*v-.07*Math.sin(Math.PI*u));
    const panel=(a,b,paint)=>polygon([cloth(a,0),cloth(b,0),cloth(b,1),cloth(a,1)],paint);
    panel(0,.5,color);panel(.5,1,color);
    if(scale>5){
      panel(0,.07,dark);panel(.93,1,dark);
      polygon([cloth(.07,0),cloth(.48,0),cloth(.24,1)],'#ffffff24');
      polygon([cloth(.8,0),cloth(.93,1),cloth(.57,1)],'#111c431f');
      polygon([cloth(.16,.73),cloth(.42,.25),cloth(.56,.51),cloth(.67,.37),cloth(.86,.73),
        cloth(.63,.59),cloth(.54,.72),cloth(.4,.5)],'#fffaf3');
      for(const v of [.08,.92])characterLimb([cloth(.08,v),cloth(.5,v),cloth(.92,v)],'#ffffff83',width*.29);
    }
  }
  for(const u of jump?[0]:[0,1.5]){
    pole(u,0,top,dark,1.3);
    pole(u,.2,top,color);
    if(scale<5)continue;
    pole(u,.68,.92,'#fff');pole(u,1.04,1.11,'#fff');
    pole(u,top-.06,top,'#ffedcc',1.18);
    // The socket stays buried as the flexible collar tilts above it.
    pole(u,0,.12,'#26374d',2.15);
    pole(u,.12,.36,'#334862',1.65);
    for(const h of [.16,.25,.34]){
      characterLimb([at(u-.06,h-.015),at(u+.06,h+.015)],'#b8cedc',width*.43);
    }
  }
}
function checkSkiGate(r,prev){
  const gate=30+60*Math.floor((prev+30)/60);
  if(r.mode===0&&prev<gate&&r.z>=gate&&Math.abs(r.x-piste(r,gate))>5){
    r.time+=2;r.misses++;
  }
}
// Steering rolls the skis onto their edges. Integrate curvature per metre
// so a slow skier cannot pivot in place. Flat skis seek the fall line.
function carveSlope(r,t,steer,depth){
  const speed=r.speed;
  const release=Math.max(0,1-Math.abs(steer)*2);
  const centering=release*Math.tanh(r.turn*3.6);
  const target=steer-centering*.74;
  const oldEdge=r.edgeLoad;
  r.edgeLoad+=(target-oldEdge)*(1-Math.exp(-9*t));
  const edge=(r.edgeLoad+oldEdge)/2;
  const grip=(1-.24*depth)*(1-.29*r.brake);
  const radius=7.2+.32*speed;
  const curve=edge*grip*(r.backwards ? .6 : 1)/radius;
  // Ease off near a traverse while preserving full curvature back downhill.
  const range=r.backwards ? .65 : 1.12;
  const limit=edge*r.turn>0?Math.max(0,1-(r.turn/range)**4):1;
  const delta=t*speed*(curve*limit-.033*Math.sin(r.turn));
  r.turn+=delta;
  const load=r.edgeLoad*Math.min(1,speed/12)*grip*(r.backwards ? .6 : 1);
  r.bank+=(load-r.bank)*(1-Math.exp(-12*t));
  r.transfer+=(target-r.edgeLoad-r.transfer)*(1-Math.exp(-13*t));
  return delta;
}
const skiModelScale=1.12;
const slopeCamera={distance:9.6,height:4.62};
function skiEdgePoint(r,d,behind=0){
  // Record the contact patch under the tilted boot, including the
  // inside ski advancing slightly as its knee folds.
  const offset=(d*(.21+.1*r.brake)-.133*Math.sin(r.bank*.72))*skiModelScale;
  behind-=d*r.bank*.155*skiModelScale;
  const c=Math.cos(r.turn),s=Math.sin(r.turn);
  return [r.x+c*offset-s*behind,r.z-s*offset-c*behind];
}
function advanceSlope(r,t,dx,dy){
  if(r.phase==='lift'){
    r.lift=Math.min(1,r.lift+t/6);
    snow.liftProgress=r.lift;
    if(r.lift===1){
      Object.assign(r,newSlope(0,0,true,'approach'),{zoomTime:0});
      keys.clear();
    }
    return;
  }
  if(r.phase==='approach'){
    r.zoomTime+=t;
    if(r.zoomTime>=1.6){r.phase='summit';summitMenu(r);}
    return;
  }
  if(r.phase!=='run')return;
  r.time+=t;
  for(const hit of r.gateHits)hit.age+=t;
  if(r.gateHits[0]?.age>1.1)r.gateHits=r.gateHits.filter(hit=>hit.age<=1.1);
  advancePowder(r,t);
  r.cameraTurn+=(r.turn-r.cameraTurn)*(1-Math.exp(-5*t));
  r.compression*=Math.exp(-6*t);
  r.settle*=Math.exp(-10*t);
  if(r.treeHit&&(r.treeHit.age+=t)>1.2)r.treeHit=null;
  if(r.fall>0){
    const prev=r.z,oldX=r.x;
    tumble(r,t);
    strikeSkiGates(r,oldX,prev,t);
    checkSkiGate(r,prev);
    if(r.z>=r.run.length)finishSlope(r);
    return;
  }
  const oldX=r.x,depth=powderDepth(r,r.x,r.z);
  const held=keys.has(' ')||keys.has('jump');
  const prev=r.z;
  let sweep=0;
  if(!r.y){
    r.tuck+=(Math.max(0,-dy)-r.tuck)*Math.min(1,t*9);
    r.brake+=(Math.max(0,dy)-r.brake)*(1-Math.exp(-12*t));
    sweep=carveSlope(r,t,dx,depth);
    const gravity=10*skiGradeAt(r,prev)*Math.cos(r.turn);
    const drag=.018-.008*r.tuck+.005*r.edgeLoad*r.edgeLoad+.013*depth;
    r.speed=Math.max(2,r.speed+t*(gravity-drag*r.speed*r.speed-15*Math.max(0,dy)));
    if(held)r.charge=Math.min(1,r.charge+t*1.6);
    const force=Math.abs(r.bank)+r.brake+.68*depth;
    r.emission+=t*r.speed*(3+force*17);
    spraySnow(r,Math.floor(r.emission),.85+force*3.3);
    r.emission%=1;
    r.tracks.push([skiEdgePoint(r,-1),skiEdgePoint(r,1)]);
    if(r.tracks.length>110)r.tracks.shift();
  }else{
    r.bank*=Math.exp(-6*t);
    r.transfer*=Math.exp(-9*t);
    // Spin up through the shoulders. Opening the arms before touchdown
    // slows the rotation, while releasing steering lets it coast.
    const compact=Math.min(1,r.y*.9);
    if(dx&&!r.spinSide)r.spinSide=Math.sign(dx);
    const target=dx*(4.7+1.35*compact);
    const next=target+(r.omega-target)*Math.exp(-(dx?10:7)*t);
    r.spin+=(next+r.omega)*t*.5;
    r.omega=next;
  }
  const tangent=r.turn-sweep*.5;
  r.z+=t*r.speed*Math.cos(tangent);
  r.x+=t*r.speed*Math.sin(tangent);
  r.peak=Math.max(r.peak,r.speed);
  strikeSkiGates(r,oldX,prev,t);
  checkSkiGate(r,prev);
  const ramp=kicker(r,r.z);
  const lip=prev<ramp.z&&r.z>=ramp.z
    ?skiRampHeight(r,oldX+(r.x-oldX)*(ramp.z-prev)/(r.z-prev),ramp.z):0;
  const cliff=r.level===2&&ravenCliffs.find(c=>prev<c.z&&r.z>=c.z);
  const drop=!!cliff&&cliffFraction(cliff,oldX+(r.x-oldX)*(cliff.z-prev)/(r.z-prev))>0;
  // Air height is relative to the snow. Crossing the edge changes clearance,
  // never the rider's world position or vertical velocity.
  const flying=r.y>0;
  let crash=false,landed=false,turns=0,downSpeed=0;
  if(!flying&&(drop||lip||r.charge&&!held)){
    keys.delete(' ');keys.delete('jump');
    skiAirControls(true);
    r.edgeLoad=0;
    r.spinSide=Math.sign(dx);
    r.spin=r.settle;r.settle=0;
    const pop=drop?0:lip?7*lip:3;
    r.y=lip||skiRampHeight(r,r.x,prev);
    r.vy=pop+4*r.charge;r.charge=0;r.launch=r.z;
  }
  if(flying||drop)r.y+=cliffElevation(r,prev,oldX)-cliffElevation(r,r.z,r.x);
  if(drop)r.cliffJump=true;
  if(flying||r.y||r.vy){
    advanceSkiTricks(r,t);
    r.y+=r.vy*t-4.9*t*t;r.vy-=9.8*t;
    r.jumpPeak=Math.max(r.jumpPeak,r.y);
    if(r.y<=0){
      downSpeed=Math.max(0,-r.vy);
      landed=true;
      // Align either end of the skis with travel without reversing momentum.
      const halfTurns=Math.round(r.spin/Math.PI);
      const error=r.spin-halfTurns*Math.PI;
      crash=Math.abs(error)>Math.PI/3;
      if(!crash&&halfTurns%2)r.backwards=!r.backwards;
      turns=Math.abs(halfTurns)/2;
      r.settle=crash?Math.atan2(Math.sin(r.spin),Math.cos(r.spin)):error;
      if(!crash)r.omega=0;
      r.spin=r.y=r.vy=0;
    }
  }
  const hit=forestHit(r,oldX,prev);
  if(hit&&!hit.cabin)bumpSlopeTree(r,hit);
  const obstacle=hit?.cabin?hit:null;
  if(landed&&!crash&&!obstacle){
    r.tracks.length=0;
    r.compression=1;spraySnow(r,65,3.9,true);
    r.longest=Math.max(r.longest,r.z-r.launch);
    scoreSkiJump(r,turns,downSpeed);
  }
  if(landed||obstacle)clearSkiTricks(r);
  if(crash||obstacle)startSkiFall(r,obstacle,downSpeed);
  if(r.z>=r.run.length)finishSlope(r);
}
// Both cables sag between the same three supports. The chair, grip and
// chase camera all sample this path in village coordinates.
function liftPoint(t,side=1){
  return [312+side*16-160*t,306-258*t+4*Math.sin(2*Math.PI*t)**2];
}
// Keep the seat path fixed while leaving clearance above the winter hat.
const liftHanger=13;
function liftCablePoint(t,side){
  const [x,y]=liftPoint(t,side);
  return [x,y-liftHanger];
}
// Travel is measured in six-second straight spans. One half-turn takes a
// second. The wheel's projected fore/aft axis follows the slope of the wire.
const liftTurn=1/6,liftLoop=2+2*liftTurn;
function liftWheelOffset(angle){
  const along=Math.sin(angle);
  return [16*Math.cos(angle)-7*along,-7*258/160*along];
}
function liftPath(distance){
  const s=distance%liftLoop;
  let t,angle;
  if(s<=1){t=s;angle=0;}
  else if(s<1+liftTurn){t=1;angle=Math.PI*(s-1)/liftTurn;}
  else if(s<=2+liftTurn){t=2+liftTurn-s;angle=Math.PI;}
  else{t=0;angle=Math.PI*(1+(s-2-liftTurn)/liftTurn);}
  const [cx,cy]=liftPoint(t,0),[dx,dy]=liftWheelOffset(angle);
  // The grip angle locates the chair on the rim. The seat opens uphill
  // on the right cable and downhill on the left cable.
  return {x:cx+dx,y:cy+dy,t,heading:angle+Math.PI};
}
function liftWheel(t,progress){
  const [x,y]=liftCablePoint(t,0);
  ctx.save();ctx.translate(x,y);
  const rim=Array.from({length:49},(_,i)=>liftWheelOffset(i*Math.PI/24));
  characterLimb(rim.map(([u,v])=>[u,v+1.6]),'#25394e',2.3);
  characterLimb(rim,'#172a40',2.6);
  characterLimb(rim,'#a2b7c6',1.2);
  const phase=Math.PI*progress/liftTurn;
  for(let i=0;i<8;i++){
    const [a,b]=liftWheelOffset(phase+i*Math.PI/4);
    characterLimb([[0,0],[a*.92,b*.92]],'#607b91',1.8);
    characterLimb([[0,-.5],[a*.91,b*.91-.5]],'#bad2de',.5);
  }
  ellipse(0,0,4,3,'#25394e');ellipse(0,-1,2.6,1.9,'#e06a32');
  // Only the outside half of the bullwheel carries cable.
  characterLimb(t?rim.slice(0,25):rim.slice(24),'#344e65',1.15);
  ctx.restore();
}
function liftTower(t){
  const [x,y]=liftPoint(t,0);
  ctx.save();ctx.translate(x,y);
  ellipse(-5,34,12,3,'#729ac064');
  rect(-5,29,10,5,'#637b91');rect(-6,28,12,2,'#fff');
  polygon([[-3,29],[-1.6,-liftHanger],[1.6,-liftHanger],[3,29]],'#354a60');
  rect(0,2-liftHanger,1.5,26+liftHanger,'#8da6b8');
  rect(-3,21,6,6,'#ef6331');rect(-3,23,6,1.5,'#ffe885');
  if(t!==.5){
    ctx.restore();
    return;
  }
  ctx.translate(0,-liftHanger);
  for(const d of [-1,1]){
    characterLimb([[0,12],[d*12,2]],'#42566b',1.7);
    for(const i of [-2,2]){
      ellipse(d*16+i,1,2,2,'#172c42');
      ellipse(d*16+i,1,.82,.82,'#bbd2dd');
    }
  }
  rect(-20,-3,40,3,'#30465e');rect(-20,-4,40,1.5,'#f3fcff');
  ctx.restore();
}
function liftChair({x,y,t,heading},occupied){
  const face=Math.cos(heading),turn=Math.sin(heading);
  const swing=Math.sin(t*29+face)*.045+.065*Math.sin(t*4*Math.PI);
  ctx.save();ctx.translate(x,y-liftHanger);
  rect(-2,-1,4,2.5,'#192e42');
  ctx.rotate(swing);
  ctx.translate(0,liftHanger);
  // Rotate the frame and seat about the vertical hanger. The seat depth
  // remains visible in profile and the backrest hides the uphill rail.
  const p=(across,height,depth=0)=>[across*face+depth*turn,height+.23*(depth*face-across*turn)];
  const rail=()=>characterLimb([p(-10,15),p(-9,17,5),p(9,17,5),p(10,15)],'#182f44',1.35);
  characterLimb([[0,-liftHanger],[0,5-liftHanger],p(-10,-2),p(-10,21),p(10,21),p(10,-2),[0,5-liftHanger]],'#293e56',1.45);
  characterLimb([p(-9,11),p(-9,20),p(9,20)],'#c9e6ef',.7);
  // The vertical cushion edge is still visible when the chair is side-on.
  for(const d of [-9,9])characterLimb([p(d,14,-2),p(d,20,-2)],'#8a3038',1.5);
  if(face<0)rail();
  const back=(a,b,color)=>polygon([p(-9,a,-2),p(9,a,-2),p(9,b,-2),p(-9,b,-2)],color);
  const seat=()=>{
    polygon([p(-9,20,-2),p(9,20,-2),p(9,20,5),p(-9,20,5)],'#b63939');
    characterLimb([p(-9,21,5),p(9,21,5)],'#283f58',2.4);
    for(const d of [-9,9])characterLimb([p(d,21,-2),p(d,21,5)],'#283f58',2);
  };
  if(face<0)seat();
  if(occupied){
    const colors=characterColors(),design=currentProfile().skis||standardSkis;
    for(const d of [-1,1]){
      const kick=Math.sin(t*20+d)*.85;
      const boot=d*3.5+kick;
      characterLimb([[d*2,19],[d*3.5,22],[boot,27+kick*.5]],'#1b3552',3.2);
      rect(boot-1.8,26+kick*.5,4,2.6,'#253447');
      const paint=skiPaint[design.bands[d<0?0:6]][1];
      characterLimb([[boot+6,32+kick*.5],[boot-5,26+kick*.5],[boot-6,24+kick*.5]],paint,1.7);
    }
    rect(-4,12,8,8,colors.shirt);rect(-4,13,8,2,colors.accent);
    for(const d of [-1,1]){
      characterLimb([[d*3,14],[d*6,16],[d*5,18]],colors.shirt,2.6);
    }
    snowRiderHead(0,9+.35*Math.sin(t*16),'up');
  }
  back(14,21,face<0?'#822d39':'#d64643');
  back(14,15,'#ffb285');back(20,22,'#283f58');
  if(face>=0){seat();rail();}
  ctx.restore();
}
function queueVillageLift(atDepth){
  const riding=snow.ski?.phase==='lift';
  const progress=riding?snow.ski.lift:snow.liftProgress;
  for(const t of [0,.5,1]){
    const [,y]=liftPoint(t);
    if(t!==.5)atDepth(y-16,()=>liftWheel(t,progress));
    atDepth(y+33,()=>liftTower(t));
  }
  for(const side of [-1,1]){
    // A chair hangs up to 34 units below its anchor. Allow another
    // cable segment of clearance so the wire cannot cross the rider.
    for(let i=0;i<32;i++){
      const a=liftCablePoint(i/32,side),b=liftCablePoint((i+1)/32,side);
      atDepth(a[1]-44,()=>characterLimb([a,b],'#344e65',1.15));
    }
  }
  const count=12;
  for(let i=0;i<count;i++){
    const chair=liftPath(progress+i*liftLoop/count);
    const {x,y}=chair;
    atDepth(y-48,()=>ellipse(x-6,y+34,10,2,'#5b88ae40'));
    // Keep the suspended chair behind the station fronts and towers.
    atDepth(y,()=>liftChair(chair,riding&&i===0));
  }
}

// Layered ridgelines with a lit face, rock gullies and a hazy forest below.
function alpineSky(r,w,h,H){
  rect(0,0,w,h,seaGradient(0,H,['#1765ad','#62b9ed','#ffefd0']));
  const sun=w*.77-r.x*.52,sy=H-h*.225;
  for(let j=6;j>=1;j--)ellipse(sun,sy,h*.028*j,h*.028*j,'#fff8c41c');
  ellipse(sun,sy,h*.038,h*.038,'#fffde4');
  for(let i=0;i<32;i++){
    const x=seaNoise(i)*w-r.x*.2,y=H-h*(.08+seaNoise(i+122)*.22);
    ellipse(x,y,h*(.04+seaNoise(i+2)*.18),h*.008,'#ffffff59');
  }
  for(let layer=0;layer<3;layer++){
    const step=h*(.39+layer*.23),base=H+h*(.09+.07*layer);
    const drift=r.x*(layer+1)*.6;
    const shade=['#99bddc','#6492bc','#416e99'][layer];
    for(let i=Math.floor(drift/step)-2;i<(w+drift)/step+3;i++){
      const seed=i+30*layer+r.level*122;
      const x=i*step-drift,y=H-h*(.08+.18*seaNoise(seed)+.04-layer*.07);
      const ridge=[[x,y]];
      for(let j=1;j<=16;j++){
        const u=j/16;
        ridge.push([x+step*u*.85,y+(base-y)*u+h*.092*(seaNoise(seed*31+j)-.5)]);
        ridge.unshift([x-step*u*.9,y+(base-y)*u+h*.086*(seaNoise(seed*27-j)-.5)]);
      }
      polygon(ridge,shade);
      const spine=[[x,y],[x-step*.09,y+(base-y)*.25],[x-step*.075,y+(base-y)*.32],[x-step*.35,base]];
      polygon([...ridge.slice(16),...spine.slice().reverse()],layer===2?'#91b9d4':'#e4f6ff');
      for(let j=1;j<13;j+=2){
        const [a,b]=ridge[16+j];
        polygon([[a,b],ridge[j+17],[a-step*(.04+seaNoise(j+seed)*.22),b+(base-b)*.52],[a-step*.055,b+(base-b)*.34]],shade);
        const [c,d]=ridge[16-j];
        polygon([[c,d],ridge[15-j],[c-step*.15,d+(base-d)*.48]],'#d5eaf67a');
      }
    }
  }
  // Lower ridges and dense spruce silhouettes break up the distant snow line.
  for(let layer=0;layer<3;layer++){
    const ridge=[];
    for(let i=0;i<=100;i++){
      const a=i*.081+layer*2+r.x*.006;
      const y=H+h*(.011+layer*.041+.033*Math.sin(a)+.019*Math.sin(2.3*a)+.012*seaNoise(i));
      ridge.push([i*w/100,y]);
    }
    polygon([...ridge,[w,h],[0,h]],['#83acca','#6494b5','#497797'][layer]);
    for(const [x,y] of ridge)polygon([[x-w*.007,y+6],[x,y-h*.026*seaNoise(x)],[x+w*.008,y+6]],'#48739170');
  }
  rect(0,H,h+w,h,seaGradient(H,H+h*.32,['#e1f4ff00','#a7cde7','#cee5f5']));
}
function alpineFir(x,y,size,seed,shake=0){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  if(shake)ctx.rotate(shake);
  rect(-.15,-2,.3,2,'#453f4b');
  for(let i=0;i<6;i++){
    const a=1.65-i*.205,b=-.6-i*.89;
    const offset=(seaNoise(seed+i)-.5)*.35;
    polygon([[-a,b],[offset,b-1.95],[a,b],[a*.64,b-.1],[a*.72,b+.22],[0,b-.04],[-a*.54,b+.21],[-a*.5,b-.08]],'#14394b');
    polygon([[-a,b],[offset,b-1.95],[a,b],[a*.4,b-.35],[0,b-.19],[-a*.35,b-.46]],'#216065');
    polygon([[-a*.96,b-.09],[offset,b-2],[a,b], [a*.56,b-.24],[a*.33,b-.15],[0,b-.51],[-a*.43,b-.39]],'#a8cce1');
    polygon([[offset,b-2],[a,b],[a*.5,b-.32],[a*.2,b-.27],[0,b-.68],[-a*.33,b-.62]],'#f4fcff');
  }
  ctx.restore();
}
function slopeCabin(x,y,scale){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ellipse(-2,0,6,1,'#719ac3');
  rect(-3,-4,6,4,'#713f36');
  for(let i=0;i<8;i++)rect(-3,-4+i*.5,6,.12,'#422c30');
  rect(1,-7,1,3,'#794733');
  polygon([[-4,-3],[0,-6.7],[4,-3]],'#522932');
  characterLimb([[-4,-3],[0,-6.7],[4,-3]],'#fff',.63);
  for(const d of [-2,1]){
    rect(d,-3,1,1.5,'#ffd67a');
    rect(d,-2,1,.11,'#713f36');
  }
  rect(-.6,-2,1.2,2,'#472836');
  ellipse(0,0,4,.34,'#d4eafa');
  ctx.restore();
}
// Fine powder shears into a continuous fan before breaking into loose clumps.
function edgePlume(r,project){
  if(r.y||r.fall)return;
  for(const d of [-1,1]){
    const strength=Math.min(1,r.speed/14)*Math.min(1,Math.max(0,-d*r.bank)+r.brake+.45*powderDepth(r,r.x,r.z));
    if(strength<.06)continue;

    const lip=skiRampHeight(r,r.x,r.z);
    for(let j=0;j<4;j++){
      const path=[],base=[];
      for(let i=0;i<=18;i++){
        const u=i/18,spread=u*strength*(2.3-j*.34);
        const [a,b]=skiEdgePoint(r,d,.23+u*(2.15+.19*j));
        const x=a+d*spread*Math.cos(r.turn);
        const z=b-d*spread*Math.sin(r.turn);
        const billow=.8+.07*Math.sin(i*.94+j-r.time*15)+.04*Math.sin(i*1.4+r.time*11);
        const height=lip*(1-u)+strength*Math.sqrt(u)*(1.53-j*.18)*billow;
        path.push(project(x,z,height));
        base.unshift(project(x-d*spread*.53,z,height*.28));
      }
      const fade=ctx.createLinearGradient(...path[0],...path[18]);
      if(!fade)continue;
      fade.addColorStop(0,j?'#ffffff':'#86b5cf80');
      fade.addColorStop(.55,j?'#ffffffad':'#8bb4db58');
      fade.addColorStop(1,'#ffffff00');
      polygon([...path,...base],fade);
    }
  }
}
function drawSnowCloud(r,project,f,front){
  ctx.save();
  for(const p of r.powder){
    if((p.z<r.z)!==front)continue;
    const [x,y]=project(p.x,p.z,p.y),s=f*p.size/(p.z-r.z+slopeCamera.distance);
    const u=p.age/p.life;
    ctx.globalAlpha=(1-u)*(p.cloud ? .72 : .98);
    if(p.cloud){
      const radius=s*(4+u*8);
      const mist=ctx.createRadialGradient(x,y,0,x,y,radius);
      if(!mist)continue;
      mist.addColorStop(0,'#ffffff');
      mist.addColorStop(.45,'#ffffffab');
      mist.addColorStop(.78,'#e3f4ff52');
      mist.addColorStop(1,'#8ab9e000');
      ctx.fillStyle=mist;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }else{
      const tip=[x+p.dx*s*.38,y-p.dy*s*.55];
      characterLimb([[x,y+s*.46],tip],'#6797cb88',s*1.1);
      characterLimb([[x,y],tip],'#fff',s);
    }
  }
  ctx.restore();
}
// Wind lips and crystals are anchored in world coordinates, just like the firs.
function drawGladeSnow(r,z,scale,project,w){
  const range=w/(2*scale)+4;
  const center=piste(r,z);
  for(let i=Math.floor((r.x-range)/4);i<=(r.x+range)/4;i++){
    const seed=z*371+i*17;
    const u=i*4+seaNoise(seed)*4;
    if(Math.abs(center-u)<r.run.width+1)continue;
    const sample=z+seaNoise(seed+1);
    const [x,y]=project(u,sample);
    if(seaNoise(seed+2)>.66){
      const a=scale*(.8+seaNoise(seed+3)*2.3),b=scale*(.08+seaNoise(seed+4)*.22);
      ctx.fillStyle=seaGradient(y-b,y,['#f7fdff','#e3f2ff','#bad4eb']);
      ctx.beginPath();ctx.moveTo(x-a,y);
      ctx.bezierCurveTo(x-a*.27,y-b*.26,x-a*.18,y-b*1.65,x+a,y-b*.34);
      ctx.quadraticCurveTo(x+a*.22,y-b*.65,x-a,y);
      ctx.fill();
    }
    if(scale>5){
      ellipse(x,y,scale*.047,scale*.023,'#ffffffba');
      ellipse(x-scale*.21,y+scale*.04,scale*.08,scale*.016,'#97b4d775');
    }
  }
}
function drawSlope(r){
  const w=WORLD.viewWidth,h=WORLD.viewHeight,f=h*.84;
  const pitch=skiGradeAt(r,r.z);
  const rolling=pitch-r.run.grade;
  const H=h*(.35-rolling*.23-(r.run.grade-.5)*.2);
  // Fly from a wide view of the summit into the chase camera, then hold.
  const pullback=r.phase==='approach'?1-skiEase(r.zoomTime/1.3):0;
  const closeup=r.fall?skiEase((skiFallDuration-r.fall)/.38)*skiEase(r.fall/.66):0;
  const cameraDistance=slopeCamera.distance+pullback*18-closeup*2;
  const ground=cliffElevation(r,r.z,r.x);
  const rideHeight=ground+r.y*(r.cliffJump?1:.78);
  const drop=skiDrop(r,r.z),eye=slopeCamera.height+rideHeight+pullback*6-closeup*1.27;
  // Rotate the local slope toward the camera, keeping the skis in frame.
  const worldPoint=(x,z,y=0)=>{
    const dz=z-r.z,s=f/Math.max(.6,dz+cameraDistance);
    const height=skiDrop(r,z)-drop-(r.run.grade+rolling*.32)*dz;
    return [w/2+(x-r.x-r.cameraTurn*Math.min(2,Math.max(0,dz)*.12))*s,h*.34+(eye+height-y)*s];
  };
  const project=r.level===2?(x,z,y=0)=>worldPoint(x,z,y+cliffElevation(r,z,x)):worldPoint;
  alpineSky(r,w,h,H);
  const edge=r.run.width,finish=r.run.length;
  const tint=['#0a985a','#1668ce','#19273e'][r.level];
  const nearest=Math.ceil(r.z-6)-Math.ceil(pullback*12);
  for(let z=Math.floor(r.z)+145;z>=nearest;z--){
    const bypass=r.level===2&&ravenCliffs.find(c=>!c.full&&z>=c.z&&z<c.z+48);
    const elevation=cliffElevation(r,z,0);
    const point=(row,x,y=0)=>bypass?project(piste(r,row)+x,row,y):worldPoint(piste(r,row)+x,row,elevation+y);
    const strip=(a,b,color)=>polygon([point(z,a),point(z,b),point(z+1,b),point(z+1,a)],color);
    const distance=z-r.z,scale=f/(distance+cameraDistance);
    const light=skiGradeAt(r,z)-r.run.grade;
    const depth=point(z,0)[1],back=point(z+1,0)[1];
    if(depth>=back){
      const shade=Math.round(203+8*Math.sin(z*.39)+6*Math.cos(z*.72)-22*light);
      // Bake the cliff shadow into the snow so adjacent strips overlap
      // without dark seams. Fade toward the landing and across the bypass.
      const cliff=r.level===2&&ravenCliffs.find(c=>z>=c.z&&z<c.z+3*c.h);
      const shadow=cliff?1-skiEase((z-cliff.z)/(3*cliff.h)):0;
      const snow=(tone,green,blue,t)=>'rgb('+(tone-60*t)+','+(tone+green-48*t)+','+(blue-28*t)+')';
      ctx.fillStyle=snow(shade,19,245,shadow);
      if(bypass&&shadow){
        const side=Math.sign(bypass.x);
        const fade=ctx.createLinearGradient(...project(side*31,z),...project(bypass.x-side*5,z));
        if(fade){
          fade.addColorStop(0,snow(shade,19,245,0));
          fade.addColorStop(1,snow(shade,19,245,shadow));
          ctx.fillStyle=fade;
        }
      }
      if(bypass)drawCliffBypass(bypass,z,project,w);
      else ctx.fillRect(0,back-.4,w,depth-back+.8);
      if(distance<43)drawGladeSnow(r,z,scale,project,w);
      const tone=Math.round(224-38*light+5*Math.cos(z*.28));
      const color=snow(tone,13,254,bypass?0:shadow);
      ctx.fillStyle=color;
      const left=point(z,-edge)[0],right=point(z,edge)[0];
      polygon([[left,depth+.85],[right,depth+.85],[point(z+1,edge)[0],back-.85],[point(z+1,-edge)[0],back-.85]],color);
      if(distance<38){
        for(let j=-edge;j<edge;j+=1.65)strip(j,j+.046,'#ffffff68');
        for(let i=0;i<10;i++){
          const a=seaNoise(z*12+i);
          const [x,y]=point(z+a,(seaNoise(z*51-i)-.5)*edge*2);
          ellipse(x,y,scale*.065,scale*.014,'#92b9da50');
        }
      }
    }
    for(const d of [-1,1]){
      strip(d*edge,d*(edge+.32),'#92b9db');
      if(z%11===0){
        const [x,y]=point(z,d*(edge+2.4));
        ellipse(x,y,scale*1.45,scale*.45,'#8aafcb');
        ellipse(x,y-scale*.19,scale*1.5,scale*.46,'#eaf7ff');
      }
      if(z%18===0){
        characterLimb([point(z,d*edge),point(z,d*edge,2)],'#385779',1.5);
        polygon([point(z,d*edge,2),point(z,d*(edge-1),1.7),point(z,d*edge,1.35)],tint);
      }
    }
    forestRow(r,z,r.x,Math.min(76,w/(2*scale)+7),(worldX,size,cabin)=>{
      const [x,y]=project(worldX,z);
      const width=scale*(cabin?4:size*1.65);
      if(x<-width||x>w+width)return;
      ctx.save();
      // Clear the chase camera as it passes a tree or lodge.
      ctx.globalAlpha=skiEase((distance+3)/3);
      if(cabin)slopeCabin(x,y,scale);
      else{
        const u=size*scale;
        polygon([[x-u,y],[x+u,y],[x-u*3,y-u*.16],[x-u*5,y-u*.12]],'#557fb74d');
        const hit=r.treeHit;
        const shake=hit&&hit.x===worldX&&hit.z===z
          ?-hit.side*.16*Math.sin(hit.age*33)*Math.exp(-5*hit.age):0;
        if(u>4)alpineFir(x,y,u,z,shake);
        else{
          polygon([[x-u*1.6,y],[x,y-u*6.9],[x+u*1.6,y]],'#416c82');
          polygon([[x-u,y-u*2],[x,y-u*6.9],[x+u,y-u*2],[x,y-u*3]],'#d5eaf9');
        }
      }
      ctx.restore();
    });
    if(r.mode===0&&z%60===30&&z<finish){
      // A gate on the exact edge must be visible from uphill.
      const lip=cliffElevation(r,z-1,0)-elevation;
      const gate=(x,row,y)=>worldPoint(x,row,elevation+lip+y);
      for(const side of [-1,1])drawSkiGate(r,z,piste(r,z),side,false,gate,scale);
    }
    if(z===finish){
      for(const d of [-1,1])characterLimb([point(z,d*edge),point(z,d*edge,6)],'#bf3949',4);
      for(let j=0;j<20;j++)for(let k=0;k<2;k++){
        const x=edge*(j/10-1),b=x+edge/10,y=5+k*.5;
        polygon([point(z,x,y),point(z,b,y),point(z,b,y+.5),point(z,x,y+.5)],(j+k)%2?'#fff':'#163052');
      }
      strip(-edge,edge,'#f64655');
    }
    // Draw the lip after the snow below it to keep the ramp face visible.
    if(r.level===2){
      for(const c of ravenCliffs){
        if(z===Math.max(c.z-3,nearest)&&z<c.z)drawRavenCliff(r,c,project,w);
        if(z===c.z-14&&distance>=0){
          const side=Math.sign(c.x);
          drawCliffWarning(c.x-side*6,z,project,scale);
          if(c.full)drawCliffWarning(piste(r,z)-side*(edge-1),z,project,scale);
        }
      }
    }
    const ramp=kicker(r,z+5);
    // Continue drawing the lip and flexing pennants after the ramp base
    // has passed the near plane. Scale the shafts at the lip itself.
    if(z===Math.max(nearest,ramp.z-5)&&z<=ramp.z&&ramp.z<finish){
      drawSnowJump(r,ramp,project,f/(ramp.z-r.z+cameraDistance),1-(ramp.z-z)/5);
    }
  }
  const grooves=[];
  for(let i=1;i<r.tracks.length;i++){
    for(let j=0;j<2;j++){
      const [x,z]=r.tracks[i][j],[ax,az]=r.tracks[i-1][j];
      if(z<r.z-6||Math.hypot(x-ax,z-az)>1.5)continue;
      const path=[project(ax,az,skiRampHeight(r,ax,az)),project(x,z,skiRampHeight(r,x,z))];
      const depth=powderDepth(r,x,z);
      if(depth)characterLimb(path,'#f9fdffad',h*(.006+depth*.012));
      grooves.push({path,depth});
    }
  }
  for(const {path,depth} of grooves)characterLimb(path,'#7ca2c3',h*(.006+depth*.006));
  for(const {path} of grooves)characterLimb(path,'#d4edff',h*.002);
  if(r.slide)drawSlideMarks(r,project,h);
  // Keep the mesh rigid when its skis straddle the vertical edge.
  const riderPoint=(x,z,y)=>worldPoint(x,z,y+ground);
  // Clip the shadow to the current snow surface so its triangles cannot
  // stretch between elevations when the skier reaches the edge.
  const nextEdge=r.level===2&&ravenCliffs.find(c=>c.z>r.z&&c.z<r.z+10&&cliffFraction(c,r.x)>0);
  const shadowPoint=nextEdge?(x,z,y)=>riderPoint(x,Math.min(z,nextEdge.z),y):riderPoint;
  drawRacer(r,riderPoint,()=>{
    edgePlume(r,project);
    drawSnowCloud(r,project,f,false);
  },shadowPoint);
  const powder=powderDepth(r,r.x,r.z);
  if(powder&&!r.y&&!r.fall){
    for(const d of [-1,1]){
      for(let j=0;j<9;j++){
        const [px,pz]=skiEdgePoint(r,d,(j-4)*.17);
        const size=h*powder*(.008+.005*seaNoise(j+Math.floor(r.z*3)));
        ellipse(...project(px,pz,.026),size*1.25,size*.65,'#f8fdffab');
      }
    }
  }
  drawSnowCloud(r,project,f,true);
  if(r.phase!=='run')return;
  updateSkiScore(r);
  if(r.charge)rect(w/2-22,h*.84,44*r.charge,5,'#fa8029');
}

// Metres in the skier's frame, with +z pointing toward the ski tips.
function skiAdd(a,b,k=1){return [a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];}
function skiCross([x,y,z],[u,v,w]){return [y*w-z*v,z*u-x*w,x*v-y*u];}
function skiUnit(v){
  const n=Math.hypot(...v)||1;
  return v.map(x=>x/n);
}
function skiMix(a,b,t){return skiAdd(a,skiAdd(b,a,-1),t);}
function skiEase(t){
  const u=Math.max(0,Math.min(1,t));
  return u*u*(3-2*u);
}
function skiYaw(a){return [Math.cos(a),0,-Math.sin(a)];}
// Solve the bend in a two-bone chain while the boot stays on its binding.
function skiJoint(a,b,bend,length){
  const axis=skiAdd(b,a,-1),mid=skiMix(a,b,.5);
  const dir=skiUnit(skiCross(skiCross(axis,bend),axis));
  return skiAdd(mid,dir,Math.sqrt(Math.max(0,length*length-Math.hypot(...axis)**2/4)));
}
function racerPose(r){
  const elapsed=r.fall?skiFallDuration-r.fall:0;
  const rise=skiEase((elapsed-1.02)/.61);
  const contact=r.slide?.contact||.3;
  const fall=skiEase(elapsed/contact)*(1-rise);
  const kick=skiEase((elapsed-.08)/contact)*(1-skiEase((elapsed-contact)/.52));
  const braceUp=skiEase((elapsed-.84)/.38)*(1-skiEase((elapsed-1.26)/.38));
  const force=r.slide?.force||0;
  const side=r.side||1;
  const airborne=skiEase(r.y/.85);
  const spin=Math.min(1,Math.abs(r.omega)/5);
  const pitchProgress=r.flip?skiEase(r.flip.age/r.flip.duration):0;
  const rollProgress=r.roll?skiEase(r.roll.age/r.roll.duration):0;
  const flip=pitchProgress*2*Math.PI*(r.flip?.key==='b'?-1:1);
  const reachTime=r.grab?r.grab.age/r.grab.duration:0;
  const grab=skiEase(Math.min(reachTime,1-reachTime)*4);
  const compact=Math.max(grab,Math.sin(pitchProgress*Math.PI),Math.sin(rollProgress*Math.PI),
    airborne*(.57+.43*spin)*(.62+.38*skiEase(1-Math.abs(r.vy)/8)));
  const reach=airborne*(1-compact*.89);
  const stance=r.backwards?-1:1;
  const lean=stance*r.bank*(1-airborne)*(1-fall);
  const change=stance*r.transfer*(1-airborne)*(1-fall);
  const glance=r.backwards?(1-airborne)*.43:0;
  const twist=.34*fall*side+glance+r.omega*.071-r.turn*.49*(1-airborne)-lean*.13;
  const travel=r.impactSpin+r.impactRate*(1-Math.exp(-elapsed*5))*.21;
  // Recover by the shortest turn, even after a multi-rotation jump.
  const impact=Math.atan2(Math.sin(travel),Math.cos(travel))*(1-rise);
  const yaw=(r.backwards?Math.PI:0)+r.turn+r.spin+r.settle+(r.fall?impact:0);
  const roll=rollProgress*2*Math.PI+.14*compact*r.omega/6+side*(fall*1.47+kick*force*.48-braceUp*.29);
  const gather=kick*force;
  const vibration=(1-airborne)*(1-fall)*Math.min(1,r.speed/15)*
    (.012*Math.sin(r.z*1.8)+.008*Math.sin(r.z*3.4));
  // The outside leg carries the load. Drop the hips into the arc, then
  // extend through the edge change while the chest faces down the hill.
  const flex=Math.min(.39,.19*r.tuck+.27*r.charge+.26*r.compression+.16*compact+.085*fall+.3*braceUp+
    vibration+.165*lean*lean+.038*Math.abs(lean)+.036*Math.abs(change));
  const pelvis=[lean*.485+change*.15,.92-flex,-.105-flex*.49];
  // Flinch at the shoulders without disturbing the skis or carve.
  const flinch=r.treeHit?Math.sin(r.treeHit.age*24)*Math.exp(-8*r.treeHit.age):0;
  const pitch=.36+.18*flinch+.42*grab+flex*1.24+.13*compact-.22*fall;
  const bankAngle=lean*.32+change*.13+.22*flinch*stance*(r.treeHit?.side||0);
  const neck=skiAdd(pelvis,[.57*Math.sin(bankAngle),.57*Math.cos(pitch)*Math.cos(bankAngle),.57*Math.sin(pitch)]);
  const head=skiAdd(neck,[.028*lean-side*.1*fall,.196,.09+.045*compact]);
  const legs=[],arms=[];
  for(const d of [-1,1]){
    const inside=d*lean;
    const hip=skiAdd(pelvis,[d*.122,-.041*inside,.058*inside]);
    const stagger=d*(r.spinSide||1);
    const ankle=[d*(.21+.1*r.brake-.059*compact-.11*fall),
      .155+compact*(.17+.095*stagger)+fall*.06+kick*(.24-.17*d*side),
      stance*inside*.155+compact*(.14*stagger-.1)+fall*d*.17+gather*d*.17];
    if(d===1){
      ankle[0]+=.15*grab;
      ankle[1]+=(.59-ankle[1])*grab;
      ankle[2]+=(.04-ankle[2])*grab;
    }
    const knee=skiJoint(hip,ankle,[lean*.58+change*.26,0,1],.435);
    legs.push({d,hip,knee,ankle,pitch:airborne*(.095+.16*stagger+.026*r.vy)+gather*(d*.58+.18*Math.sin(elapsed*12)),
      yaw:-stance*d*.14*r.brake-d*.14*compact+d*gather*.07});
    const shoulder=skiAdd(neck,skiYaw(twist),d*.215);
    shoulder[1]-=.085*inside;
    const plant=Math.max(0,d*change);
    const hand=skiAdd(shoulder,[d*(.255+.28*reach-.17*spin*airborne-.09*r.tuck+.17*inside+.055*Math.abs(lean)),
      -.34+.36*reach-.15*inside-.09*compact-.11*plant,.27+.14*r.tuck-.19*inside+.21*plant]);
    const target=d===1?skiMix(hand,skiAdd(ankle,[.06,-.08,.26]),grab):hand;
    const outstretched=d*side>0;
    const catchHand=[d*(outstretched ? .32 : .56),1.04+.34*kick,.38+.17*d];
    const pushHand=[d*.39,.21,.39];
    const brace=skiMix(skiMix(target,catchHand,fall),pushHand,braceUp);
    const delta=skiAdd(brace,shoulder,-1);
    const wrist=skiAdd(shoulder,delta,Math.min(1,.632/Math.hypot(...delta)));
    const elbow=skiJoint(shoulder,wrist,[d*.85,-.45,-.95],.32);
    const basket=skiAdd(wrist,skiUnit([d*(.26+.42*reach+.18*inside),-.78+.24*airborne+.54*fall-.34*plant+.19*inside,stance*(-.94+.42*plant)]),1.26);
    arms.push({d,shoulder,elbow,wrist,basket});
  }
  return {pelvis,neck,head,legs,arms,twist,yaw,roll,flip,fall,lean,compact};
}

// Project the posed mesh along the sunlight onto the snow. Cache the
// projection on each frame's shared vertices, including both sides of skis.
function skiShadowPoint(r,x,y,z){
  const drop=Math.max(0,y);
  const sx=x-1.12*drop,sz=z+.68*drop;
  const ramp=kicker(r,z);
  if(z>ramp.z||sz<ramp.z-5)return [sx,sz,0];
  // Stop at the first intersection with packed snow.
  const center=piste(r,ramp.z)+ramp.x;
  const end=Math.min(drop,(ramp.z-z)/.68);
  const gap=t=>y-t-jumpSurface(x-1.12*t-center,Math.max(0,(z+.68*t-ramp.z+5)/5));
  if(gap(0)<=0)return [x,z,skiRampHeight(r,x,z)];
  let lo=0;
  for(let i=1;i<=4;i++){
    let hi=end*i/4;
    if(gap(hi)<=0){
      for(let j=0;j<6;j++){
        const mid=(lo+hi)/2;
        if(gap(mid)>0)lo=mid;else hi=mid;
      }
      return [x-1.12*hi,z+.68*hi,y-hi];
    }
    lo=hi;
  }
  return [sx,sz,0];
}
function drawRacerShadow(r,faces,project,ground,lift){
  function cast(v,pole){
    if(!v.shadow){
      const [x,y,z]=v;
      const h=ground+Math.max(pole?0:-Infinity,y+lift)*skiModelScale;
      v.shadow=project(...skiShadowPoint(r,r.x+x*skiModelScale,h,r.z+z*skiModelScale));
    }
    return v.shadow;
  }
  // Give every patch the same winding and fill once. Overlapping limbs
  // then read as one silhouette instead of stacked translucent shapes.
  ctx.save();
  ctx.beginPath();
  for(const {v,pole} of faces){
    const a=cast(v[0],pole),b=cast(v[1],pole),c=cast(v[2],pole),d=cast(v[3],pole);
    const forward=(c[0]-a[0])*(d[1]-b[1])>(c[1]-a[1])*(d[0]-b[0]);
    ctx.moveTo(...a);
    ctx.lineTo(...(forward?b:d));
    ctx.lineTo(...c);
    ctx.lineTo(...(forward?d:b));
    ctx.closePath();
  }
  const air=skiEase(r.y/4);
  ctx.fillStyle='#284e81';
  ctx.globalAlpha=.37-.19*air;
  ctx.shadowColor='#1e427b99';
  ctx.shadowBlur=2+air*7;
  ctx.fill();
  ctx.restore();
}

// Join elliptical cross-sections into tapered, independently lit clothing
// panels. The same mesh rotates through front, side and rear views.
// Solve the screen-space light gradient along both diagonals. Using just
// the brightest and darkest corners leaves a grid across curved fabric.
function fabricShade(points,levels,shade){
  const mean=(levels[0]+levels[1]+levels[2]+levels[3])*.25;
  const low=Math.min(...levels),high=Math.max(...levels);
  if(high-low<=.045)return shade(mean);
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
  const ax=x2-x0,ay=y2-y0,bx=x3-x1,by=y3-y1;
  const det=ax*by-ay*bx;
  if(Math.abs(det)<=2)return shade(mean);
  const da=levels[2]-levels[0],db=levels[3]-levels[1];
  const gx=(da*by-db*ay)/det,gy=(db*ax-da*bx)/det;
  const length2=gx*gx+gy*gy;
  if(length2<1e-8)return shade(mean);
  const x=(x0+x1+x2+x3)*.25,y=(y0+y1+y2+y3)*.25;
  const start=(low-mean)/length2,end=(high-mean)/length2;
  const fade=ctx.createLinearGradient(x+start*gx,y+start*gy,x+end*gx,y+end*gy);
  if(!fade)return shade(mean);
  fade.addColorStop(0,shade(low));fade.addColorStop(1,shade(high));
  return fade;
}
function racerMesh(r,pose,project){
  const faces=[];
  const {yaw,roll,flip,fall}=pose;
  const cf=Math.cos(flip),sf=Math.sin(flip);
  const c=Math.cos(yaw),s=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
  let lowest=Infinity;
  let pole=false;
  function vertex([x,y,z]){
    // Roll around the skier's forward axis before yawing the body. That keeps
    // the ski tips from levering the whole figure up as it turns sideways.
    // Pitch the entire rig around its centre of mass, including the poles.
    const forward=(y-.78)*sf+z*cf;
    y=.78+(y-.78)*cf-z*sf;
    z=forward;
    const lateral=x*cr+(y-.75)*sr;
    const v=[lateral*c+z*s,.75+(y-.75)*cr-x*sr,z*c-lateral*s];
    if(!pole)lowest=Math.min(lowest,v[1]);
    return v;
  }
  // One continuous garment from cuff to shoulder or from boot to hip.
  // Blend the two bone tangents through a quadratic curve around the joint.
  function garment(a,joint,b,sections){
    const incoming=skiAdd(joint,a,-1),outgoing=skiAdd(b,joint,-1);
    const hinge=skiCross(incoming,outgoing);
    const across=Math.hypot(...hinge)>.0001?skiUnit(hinge):[1,0,0];
    const radius=.34;
    const rings=sections.map(([t,w,h,color])=>{
      const u=seaClamp((t-1+radius)/(2*radius),0,1);
      const axis=skiUnit(skiMix(incoming,outgoing,u));
      const center=t<1-radius?skiMix(a,joint,t):t>1+radius?skiMix(joint,b,t-1):
        skiAdd(skiAdd(joint,incoming,-radius*(1-u)**2),outgoing,radius*u*u);
      return {center,axis,w,h,color};
    });
    sweep(rings,across,12,true);
  }
  function tube(a,b,sections,across=[1,0,0],n=8,smooth=false){
    const axis=skiUnit(skiAdd(b,a,-1));
    sweep(sections.map(([t,w,h,color])=>({center:skiMix(a,b,t),axis,w,h,color})),across,n,smooth);
  }
  function sweep(rings,across,n,smooth){
    let prev;
    for(const {center,axis,w,h,color} of rings){
      const forward=skiUnit(skiCross(across,axis)),right=skiCross(axis,forward);
      const ring=[];
      for(let i=0;i<n;i++){
        const u=Math.PI*2*i/n;
        const v=vertex(skiAdd(skiAdd(center,right,w*Math.cos(u)),forward,h*Math.sin(u)));
        if(smooth)v.normal=[0,0,0];
        ring.push(v);
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        const v=[prev[i],ring[i],ring[j],prev[j]];
        const normal=skiUnit(skiCross(skiAdd(v[2],v[0],-1),skiAdd(v[3],v[1],-1)));
        if(smooth)for(const p of v){
          for(let k=0;k<3;k++)p.normal[k]+=normal[k];
        }
        faces.push({v,color,pole,normal});
      }
      prev=ring;
    }
  }
  function rod(a,b,width,color){
    tube(a,b,[[0,width,width],[1,width,width,color]],Math.abs(b[0]-a[0])>.8*Math.hypot(...skiAdd(b,a,-1))?[0,1,0]:[1,0,0],5);
  }
  function paint(behindRider,surface=project){
    const ground=r.y||skiRampHeight(r,r.x,r.z);
    // Only the body and skis can bear weight. A trailing pole skims the snow.
    const lift=-lowest*skiEase(fall*5);
    drawRacerShadow(r,faces,surface,ground,lift);
    behindRider();
    const zoom=skiModelScale;
    const visible=[];
    for(const face of faces){
      const a=face.v[0],normal=face.normal;
      if(normal[1]*(slopeCamera.height-a[1])-normal[2]*(slopeCamera.distance+a[2])-normal[0]*a[0]<=0)continue;
      face.depth=0;
      face.points=face.v.map(([x,y,z])=>{
        face.depth+=z-.47*y;
        return project(r.x+x*zoom,r.z+z*zoom,ground+Math.max(face.pole?0:-Infinity,y+lift)*zoom);
      });
      const rgb=parseInt(face.color.slice(1),16);
      const shade=light=>{
        const k=.62+.52*light,shine=light**8*38;
        const channel=shift=>Math.round(((rgb>>shift)&255)*k+shine);
        return 'rgb('+channel(16)+','+channel(8)+','+(channel(0)+7)+')';
      };
      const lighting=([x,y,z])=>Math.max(0,.57*x+.78*y-.26*z);
      if(a.normal){
        // Share the light at each vertex, including across the elbow and
        // knee. Subpixel facets need only their mean colour.
        const levels=face.v.map(v=>v.light??=lighting(skiUnit(v.normal)));
        face.fill=fabricShade(face.points,levels,shade);
      }else face.fill=shade(lighting(normal));
      visible.push(face);
    }
    visible.sort((a,b)=>b.depth-a.depth);
    ctx.save();ctx.lineJoin='round';ctx.lineWidth=.36;
    for(const face of visible){
      polygon(face.points,face.fill);
      ctx.strokeStyle=face.fill;ctx.stroke();
    }
    ctx.restore();
  }
  return {tube,garment,rod,paint,setPole(value){pole=value;}};
}
function drawRacer(r,project,behindRider,surface=project){
  const pose=racerPose(r);
  const {tube,garment,rod,paint,setPole}=racerMesh(r,pose,project);
  const {pelvis,neck,head,legs,arms,twist,lean}=pose;
  const jacket=r.gear&&skiRecord(1)?'#16cddd':currentProfile().character==='girl'?'#ae64ed':'#fa4821';
  const shell='#f3fbff',ink='#101e32',slate='#344c68',gold='#ffc341',orange='#ff6926';
  const design=currentProfile().skis||standardSkis;
  for(const {d,hip,knee,ankle,pitch,yaw} of legs){
    const dir=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const normal=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
    const cant=lean*.72;
    const across=skiAdd(skiYaw(yaw).map(x=>x*Math.cos(cant)),normal,-Math.sin(cant));
    const up=skiCross(dir,across);
    const ski=(z,y)=>skiAdd(skiAdd(ankle,dir,z),up,y-.155);
    const length=skiLengths[design.size];
    const bands=Array.from({length:6},(_,j)=>r.gear&&skiRecord(0)?gold:skiPaint[design.bands[j+(d>0?6:0)]][1]);
    for(let j=0;j<6;j++){
      const a=j/3-.88,b=a+1/3;
      const A=ski(a*length,j===0 ? .065 : .022),B=ski(b*length,j===5 ? .122 : .022);
      const width=(j===0||j===5) ? .084 : .066;
      tube(A,B,[[-.025,width,.022],[.82,width,.022,bands[j]],
        [1.025,width,.022,j===0||j===5?shell:bands[j]]],across,6);
    }
    tube(ski(-.18,.066),ski(.24,.066),[[0,.001,.001],[.06,.079,.048,ink],[.95,.079,.048,ink],[1,.001,.001,slate]],across);
    tube(ski(-.115,.132),ski(.19,.132),[[0,.001,.001],[.1,.09,.09,ink],[.65,.088,.076,orange],[.95,.082,.056,ink],[1,.001,.001,shell]],across);
    garment(ankle,knee,hip,[[0,.084,.09],[.14,.095,.097,orange],[.2,.095,.1,shell],
      [.33,.105,.104,orange],[.38,.12,.118,ink],[.46,.119,.115,slate],
      [.64,.112,.109,slate],[.8,.108,.111,slate],[.93,.109,.117,slate],
      [1.06,.113,.12,slate],[1.21,.119,.123,slate],[1.4,.127,.134,slate],
      [1.72,.137,.15,slate],[1.97,.132,.146,slate],[2.1,.09,.092,slate],[2.16,.001,.001,slate]]);
  }
  const across=skiYaw(twist);
  const torso=(t,x,z)=>skiAdd(skiAdd(skiMix(pelvis,neck,t),across,x),[Math.sin(twist),0,Math.cos(twist)],z);
  tube(pelvis,neck,[[-.23,.002,.002],[-.14,.228,.16,ink],[-.04,.265,.184,ink],
    [.02,.268,.185,jacket],[.1,.264,.182,jacket],[.24,.249,.17,jacket],
    [.37,.245,.168,jacket],[.69,.266,.18,jacket],[.85,.28,.177,jacket],
    [.96,.259,.15,jacket],[1.05,.157,.14,jacket],[1.1,.002,.002,ink]],across,16,true);
  rod(torso(.12,0,.18),torso(1,0,.18),.014,ink);
  for(const {d,shoulder,elbow,wrist,basket} of arms){
    garment(shoulder,elbow,wrist,[[-.31,.001,.001],[-.24,.074,.078,jacket],
      [-.12,.109,.111,jacket],[.08,.124,.122,jacket],[.28,.121,.117,jacket],
      [.42,.114,.112,jacket],[.5,.113,.11,shell],[.61,.111,.11,gold],
      [.77,.108,.105,jacket],[.93,.104,.102,jacket],[1.08,.102,.1,jacket],
      [1.24,.103,.101,jacket],[1.45,.099,.096,jacket],[1.7,.087,.083,jacket],
      [1.82,.084,.081,ink],[2,.069,.073,ink]]);
    const grip=skiMix(wrist,basket,-.085);
    setPole(true);
    rod(grip,basket,.012,slate);
    rod(skiMix(wrist,basket,.81),basket,.013,orange);
    tube(wrist,basket,[[.93,.001,.001],[.94,.061,.061,ink],[.952,.001,.001,ink]],across);
    setPole(false);
    tube(wrist,grip,[[-.84,.001,.001],[-.34,.078,.078,ink],[.48,.079,.081,slate],[.91,.001,.001,ink]],across);
    rod(torso(.85,d*.16,.158),torso(.31,d*.125,.16),.032,ink);
  }
  // Rear avalanche pack with a separate lid, webbing and reflective tabs.
  tube(torso(.15,0,-.17),torso(.94,0,-.17),[[-.04,.001,.001],[.04,.135,.09,ink],
    [.15,.168,.104,slate],[.23,.171,.109,ink],[.28,.17,.109,gold],[.68,.17,.12,'#255479'],
    [.76,.166,.124,ink],[.84,.18,.13,'#366d8c'],[1,.144,.088,slate],[1.05,.001,.001,ink]],across);
  for(const d of [-1,1]){
    rod(torso(.27,d*.113,-.26),torso(.83,d*.113,-.269),.016,ink);
    rod(torso(.61,d*.113,-.262),torso(.69,d*.113,-.268),.017,shell);
  }
  tube(neck,head,[[-.3,.153,.16],[.1,.181,.166,gold],[.32,.142,.137,orange],[.56,.114,.124,ink]],across);
  const look=twist*1.25+lean*.24+r.transfer*.34+(r.backwards ? .45 : 0);
  const visor=skiYaw(look);
  const helmet=(x,y,z)=>skiAdd(skiAdd(head,visor,x),[Math.sin(look)*z,y,Math.cos(look)*z]);
  tube(helmet(0,-.17,0),helmet(0,.18,0),[[0,.001,.001],[.09,.104,.13,ink],[.3,.15,.167,ink],
    [.41,.158,.18,slate],[.49,.161,.185,orange],[.54,.163,.183,ink],[.73,.158,.18,shell],
    [.87,.127,.149,shell],[.96,.078,.092,shell],[1,.001,.001,shell]],visor,16,true);
  for(const d of [-1,1]){
    rod(helmet(d*.064,.157,-.078),helmet(d*.064,.167,.037),.013,slate);
    rod(helmet(d*.143,-.015,0),helmet(d*.129,-.091,-.025),.037,ink);
  }
  tube(helmet(0,-.092,.145),helmet(0,.059,.146),[[0,.001,.001],[.13,.126,.052,ink],
    [.36,.149,.068,'#1777b9'],[.71,.147,.07,'#51eaff'],[.84,.148,.064,shell],[1,.002,.002,ink]],visor,12);
  paint(behindRider,surface);
}
