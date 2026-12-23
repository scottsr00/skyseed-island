// Island art uses world units. Only the original coastline participates in movement.
const islandGroundPlans=new WeakMap();
function islandGroundPlan(island,coast){
  if(islandGroundPlans.has(island))return islandGroundPlans.get(island);
  const {x,y}=island;
  let seed=x*131+y;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const turf=[],sand=[],patches=[];
  // Break up the inland edge of each beach without changing the waterline.
  coast.forEach(([ax,ay],i)=>{
    const [bx,by]=coast[(i+1)%coast.length],steps=Math.ceil(Math.hypot(bx-ax,by-ay)/7);
    for(let j=0;j<steps;j++){
      const px=ax+(bx-ax)*j/steps,py=ay+(by-ay)*j/steps;
      const inset=(7+random()*5)/Math.hypot(x-px,y-py);
      turf.push([px+(x-px)*inset,py+(y-py)*inset]);
      const k=inset*(.24+.42*random());
      sand.push([px+(x-px)*k,py+(y-py)*k,1+random()*2]);
    }
  });
  for(let i=0;i<210;i++){
    const px=Math.round(x+(random()-.5)*(island===locations[0]?330:230));
    const py=Math.round(y-96+random()*202);
    if(inside(px,py,turf))patches.push([px,py,random(),random()]);
  }
  const plan={turf,sand,patches};
  islandGroundPlans.set(island,plan);
  return plan;
}

function drawIslandGround(island,coast,index){
  const {turf,sand,patches}=islandGroundPlan(island,coast);
  const desert=island===bajaLand||island===redlineLand;
  const rocky=desert||index===4||island.biome==='crystal';
  const color=desert||island.biome?island.color:['#9fbe6a','#91bea0','#adca75','#80a878','#94a999'][index];
  polygon(coast,'#489798',10);
  polygon(coast,'#cfaa71',6);
  polygon(coast,'#e7c88c',4);
  polygon(coast,'#ffedb9');
  polygon(coast,'#f1d99e',1);
  for(const [x,y,w] of sand){
    rect(x,y,w,1,'#d6ad6e99');rect(x-1,y-1,1,1,'#fff5cf');
  }
  polygon(turf,rocky?'#88775d':'#779553',2);
  polygon(turf,'#fff2b28c');
  polygon(turf,color,1);
  for(const [x,y,a,b] of patches){
    if(a<.19){
      ellipse(x,y,3+b*6,1.5+b*2,a<.1?'#fff2a620':'#27463710');
      ellipse(x+6,y+2,3,1,'#fff6c31a');
    }else if(rocky||a<.69){
      rect(x,y,1+3*b,1,b<.5?'#384e433b':'#fff6b969');
      if(a>.45)rect(x-2,y+1,1,1,'#fff2bd88');
    }else{
      rect(x-1,y,3,1,'#285c3938');rect(x-2,y-1,1,1,'#325f384d');
      rect(x,y-2,1,2,'#41663466');rect(x+2,y-1,1,1,'#fcf5a79c');
      if(b>.86)rect(x,y-3,2,1.5,a>.84?'#fff6ca':'#ffcf57');
    }
  }
}

function drawIslandTrail(x,y,length,width){
  // Worn edges, alternating flat stones and a few chips in the sand.
  ctx.save();ctx.translate(x,y);
  const r=width/2;
  for(let i=0;i<length;i+=5){
    const u=Math.sin(i*.13)*1.5,v=Math.cos(i*.6);
    rect(u-r-1,i,width+2,5,'#ae915d91');rect(u-r,i,width,5,'#dfc382');
    rect(u-r+v,i,width-1,4,'#e9ce8d');
    if(i%3!==0){
      const left=u-r*.7+(i%2?2:0);
      rect(left,i+1,r+1,3,'#be9d6b');rect(left,i,r+1,3,'#f1daa2');rect(left+1,i,r-1,1,'#ffebb8');
    }
    rect(u+r*v,i+3,1.5,1,'#b79862');
  }
  ctx.restore();
}

function drawOutcrop(x,y,s=1,red=false){
  const [shade,mid,lit,edge]=red?['#794738','#ac5a3c','#d98550','#ffd28a']:['#455456','#68787a','#98a5a0','#c6cebc'];
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ellipse(1,0,8,2.5,'#30373140');
  polygon([[-7,0],[-6,-4],[-2,-7],[4,-6],[7,-2],[6,1],[0,2]],shade);
  polygon([[-7,0],[-6,-4],[-2,-7],[4,-6],[1,-2],[0,1]],mid);
  polygon([[-6,-4],[-2,-7],[4,-6],[1,-3]],lit);
  rect(-3,-6,4,1,edge);rect(3,-2,2,1,mid);
  ctx.restore();
}

const geodeColors={
  violet:['#4e387d','#8854c1','#c889fa','#f7cdff'],
  ice:['#245477','#257fa6','#41ded5','#c1ffef'],
  ember:['#852f43','#e24a31','#ff9932','#ffec87']
};
function drawCrystalCluster(x,y,kind='violet',scale=1){
  const [dark,shade,color,light]=geodeColors[kind];
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ellipse(1,0,12,3,'#36405655');
  drawOutcrop(-4,-1,.85);drawOutcrop(5,-1,.65);
  for(const [dx,dy,s,angle] of [[-4,-1,.65,-.56],[0,0,1,.09],[4,1,.57,.72]]){
    ctx.save();ctx.translate(dx,dy);ctx.rotate(angle);ctx.scale(s,s);
    polygon([[-4,-2],[-5,-14],[0,-21],[5,-15],[4,-1],[0,1]],dark);
    polygon([[-3,-2],[-4,-14],[0,-20],[4,-15],[3,-2],[0,0]],shade);
    polygon([[-4,-14],[0,-20],[1,-12],[0,0],[-3,-3]],color);
    polygon([[-4,-14],[0,-20],[1,-12]],light);
    polygon([[0,-20],[4,-15],[1,-12]],color);
    polygon([[-3,-12],[-2,-13],[-1,-5]],'#fffdec');
    ctx.restore();
  }
  const shine=Math.max(0,Math.sin(frame*.044+x+y)*5-3);
  if(shine>0){
    characterEllipse(1,-17,shine*1.4,.55,'#ffffed');
    characterEllipse(1,-17,.55,shine*1.7,'#ffffed');
  }
  ctx.restore();
}

// A broken ridge with a sunlit west face, deep clefts and snow or lava on the summit.
function drawIslandPeak(x,y,w,h,volcanic=false){
  const [dark,shade,mid,lit,rim]=volcanic?
    ['#4b393d','#714640','#97523f','#b96c46','#efac65']:
    ['#394757','#526476','#71868b','#9badab','#ccd4bd'];
  ctx.save();ctx.translate(x,y);ctx.scale(w/64,h/60);
  polygon([[-32,0],[-28,-15],[-23,-21],[-19,-35],[-13,-40],[-6,-55],[0,-60],[7,-55],[12,-42],[17,-38],[21,-25],[27,-20],[32,0],[8,3]],dark);
  polygon([[-31,-1],[-27,-15],[-22,-21],[-18,-35],[-12,-40],[-5,-54],[0,-59],[6,-54],[12,-40],[17,-36],[20,-24],[26,-19],[29,-4],[12,-11],[7,-3],[-10,0]],shade);
  polygon([[-31,-1],[-27,-15],[-22,-21],[-18,-35],[-12,-40],[-5,-54],[0,-59],[2,-37],[-4,-23],[-4,-12],[-15,-2]],mid);
  polygon([[-28,-11],[-22,-21],[-18,-35],[-12,-40],[-5,-54],[0,-59],[-4,-39],[-10,-32],[-16,-18],[-17,-28]],lit);
  polygon([[-18,-35],[-12,-40],[-5,-54],[0,-59],[-6,-45],[-8,-39]],rim);
  polygon([[-27,-4],[-19,-14],[-12,-17],[-8,-26],[-2,-31],[-9,-11],[-14,-10],[-18,-4]],shade);
  polygon([[6,-51],[11,-41],[11,-33],[18,-19],[10,-25],[6,-37],[1,-32]],dark);
  polygon([[13,-38],[17,-36],[20,-24],[26,-19],[28,-11],[20,-20]],mid);
  if(volcanic){
    polygon([[-11,-44],[-5,-54],[0,-59],[6,-54],[10,-44],[4,-47],[7,-30],[2,-36],[-2,-49],[-6,-42],[-9,-29],[-16,-18],[-10,-39]],'#e44a25');
    polygon([[-7,-50],[-2,-56],[4,-54],[8,-47],[2,-50],[4,-40],[-2,-52],[-8,-39]],'#ffbd31');
  }else{
    polygon([[-15,-37],[-6,-55],[0,-60],[7,-55],[12,-42],[6,-45],[5,-39],[0,-48],[-6,-39],[-6,-44]],'#b8d9e1');
    polygon([[-15,-37],[-6,-55],[0,-60],[4,-52],[0,-53],[-3,-47],[-6,-44]],'#fffce6');
  }
  ctx.restore();
}

function drawCrystalCavern(){
  ellipse(3,-3,43,10,'#39495352');
  drawIslandPeak(-18,-10,47,39);drawIslandPeak(20,-9,50,44);drawIslandPeak(-3,-7,61,57);
  // Keep the stone arch and the dark opening visible below the discovery badge.
  polygon([[-24,-4],[-21,-22],[-13,-34],[2,-38],[16,-32],[23,-19],[24,-3]],'#394553');
  polygon([[-16,-3],[-14,-20],[-9,-27],[1,-30],[11,-25],[15,-16],[16,-3]],'#211c39');
  polygon([[-15,-4],[-10,-12],[1,-16],[10,-12],[16,-4]],'#483664');
  polygon([[-9,-4],[-6,-12],[0,-16],[6,-10],[9,-4]],'#15192e');
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    polygon([[4,-30],[7,-36],[16,-31],[20,-24],[14,-22],[10,-27]],'#879098');
    polygon([[7,-36],[16,-31],[18,-28],[11,-31]],'#c3c7b6');
    polygon([[14,-20],[21,-23],[23,-14],[17,-11]],'#738390');
    polygon([[15,-20],[20,-22],[19,-16]],'#a6aba8');
    drawOutcrop(28,-4,1.55);drawOutcrop(39,-6,.82);
    drawCrystalCluster(19,-2,'violet',side===1?.92:.73);
    ctx.restore();
  }
  for(let i=0;i<3;i++){
    const r=10+i*2;
    rect(-r,-5+i*3,r*2,4,'#504757');rect(-r,-5+i*3,r*2,2,'#a499b6');
    rect(2-r,-5+i*3,r,1,'#e6d4dd');rect(i%2?4:-4,-5+i*3,1,2,'#74657c');
  }
}

function drawBlossom(x,y,type,size=1){
  const [shade,petal,heart]=[
    ['#b95129','#ffca31','#85432a'],['#bb3452','#ff7380','#ffeb95'],
    ['#c69873','#fffadc','#ef932e'],['#684ca5','#c59bff','#fff2a4']
  ][type];
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  for(let i=0;i<6;i++){
    ctx.rotate(Math.PI/3);
    characterEllipse(0,-2.2,1.55,2.15,shade);
    characterEllipse(0,-2.2,1.3,1.6,petal);
  }
  characterEllipse(0,0,1.8,1.8,heart);characterEllipse(-.5,-.6,.65,.55,'#ffe89d');
  ctx.restore();
}

function drawLeafFan(x,y,size=1){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  ellipse(0,0,6,1.6,'#33553555');
  for(const angle of [-1.2,.95,-.6,.35]){
    ctx.save();ctx.rotate(angle);
    polygon([[0,0],[-2,-4],[-1,-8],[1,-6],[2,-3]],'#367346');
    polygon([[-1,0],[-2,-4],[-1,-8],[0,-4]],'#9ac741');
    ctx.restore();
  }
  ctx.restore();
}

function drawSunseedGarden(blooming){
  // A climbing rose arch frames the marker at the entrance to the garden.
  ctx.save();ctx.translate(760,160);
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    ellipse(14,0,6,2,'#4f5c2f55');
    rect(12,-28,5,28,'#85482d');rect(13,-28,2,27,'#e4a55d');
    for(const y of [-22,-11,-4])rect(12,y,5,2,'#ae6737');
    polygon([[12,-19],[2,-31],[7,-31],[14,-23]],'#95572e');
    polygon([[-1,-33],[10,-33],[16,-30],[19,-30],[19,-26],[14,-26],[9,-29],[-1,-29]],'#774633');
    polygon([[-1,-33],[10,-33],[16,-30],[19,-30],[19,-28],[14,-28],[9,-31],[-1,-31]],'#ffc87d');
    drawLeafFan(14,0);
    if(blooming){
      for(let i=0;i<9;i++){
        const u=i<6?14+Math.sin(i*2)*1.7:14-(i-5)*5,v=i<6?-4-i*5:-32;
        ellipse(u,v,3.5,3.5,'#347342');ellipse(u-1,v-1,2,2,'#81ae35');
        if(i%2===1)drawBlossom(u,v,side<0?1:2,.69);
      }
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.save();ctx.translate(757,210);
  // Low rails leave the approach between the two end posts open.
  for(const x of [-35,8]){
    rect(x,-17,27,3,'#905431');rect(x,-17,27,1,'#f6c07a');
    for(const dx of [0,13,25]){
      rect(x+dx,-21,3,10,'#75462c');rect(x+dx,-21,2,9,'#c7804e');
      rect(x+dx,-21,3,2,'#ffe2a2');
    }
  }
  for(let r=0;r<3;r++){
    const y=-8+r*11;
    rect(-32,y-3,65,10,'#68613088');
    rect(-33,y-4,65,10,'#75442e');rect(-32,y-4,63,8,'#e5a661');
    rect(-31,y-3,61,6,'#764332');rect(-31,y-2,61,5,'#a2613d');
    rect(-32,y+4,63,1,'#ffe597');
    for(let c=0;c<5;c++){
      const x=-24+c*12,variant=(c*3+r)%4;
      ellipse(x,y+1,4.7,1.6,'#613726');
      rect(x-5,y-2,2,1,'#df9251');rect(x+3,y,1,1,'#ce8050');
      if(c!==4)rect(x+6,y-3,1,6,'#673c2d');
      if(blooming){
        const height=variant===0?11:7+(r+c)%3;
        rect(x-1,y-height,2,height+1,'#316341');
        drawLeafFan(x,y+1,.86);
        drawBlossom(x,y-height,variant,variant===0?1.19:.97);
      }else if((r+c)%2===0)drawLeafFan(x,y+1,.37);
      else rect(x-1,y,2,1,'#e5b370');
    }
  }
  // Enamel watering can with a curved handle, a spout and a brass rose.
  ctx.translate(1,-21);
  ellipse(40,8,8,2,'#52613277');
  characterLimb([[42,1],[46,0],[47,3],[45,5],[43,5]],'#315860',1.6);
  polygon([[38,2],[33,-2],[32,-1],[37,6]],'#467784');
  rect(31,-3,3,3,'#f1ab46');rect(36,-1,8,9,'#315860');rect(37,0,6,6,'#50adb2');
  rect(38,0,2,6,'#a4e1d7');rect(36,-1,8,1,'#d1f0d8');
  ctx.restore();
}

function drawIslandPool(x,y,kind){
  ctx.save();ctx.translate(x,y);
  const bank=[[-32,-1],[-28,-10],[-18,-14],[-13,-18],[2,-19],[12,-15],[23,-14],[31,-7],[33,1],[26,11],[17,14],[11,18],[-7,19],[-17,15],[-26,13],[-32,6]];
  for(const [sx,sy,dy,color] of [[1.05,1.05,1,'#617c52'],[1,1,1,'#ecd295'],[.94,.94,0,'#74d7c0'],[.87,.86,-1,'#36b4b4'],[.73,.7,-3,'#318c9e'],[.55,.54,-5,'#2b738b']]){
    polygon(bank.map(([u,v])=>[sx*u,sy*v+dy]),color);
  }
  for(const [u,v,s] of [[-29,-5,1],[-23,-12,.7],[-27,9,.6],[24,-10,1.1],[31,-6,.6],[20,13,.63],[14,16,.43]]){
    drawOutcrop(u,v,s);
  }
  for(const [u,v] of [[-21,-10],[18,-12],[-16,14]]){
    drawLeafFan(u,v,.83);
    for(const dx of [-2,2]){
      rect(u+dx,v-9+dx,1,9-dx,'#59812f');rect(u+dx,v-10+dx,2,4,'#8e482b');
      rect(u+dx,v-10+dx,1,2,'#edaf50');
    }
  }
  for(const [u,v] of [[-14,-2],[-6,-6],[-11,3],[18,5]]){
    ellipse(u,v+1,4.5,2.7,'#226e5d');ellipse(u,v,4.5,2.5,'#8cc954');
    polygon([[u,v],[u+4,v],[u+3,v+2]],'#317c67');
  }
  drawBlossom(-12,-4,1,.75);drawBlossom(18,4,2,.58);
  if(kind==='turtle-lagoon'){
    ellipse(4,2,8,4,'#1f536964');
    for(const dx of [-3,3])for(const dy of [-3,3])ellipse(3+dx,dy,1.7,2,'#94b640');
    ellipse(9,0,3,2.3,'#acc950');rect(10,-1,1,1,'#213f39');
    ellipse(3,0,5.6,4,'#244f44');ellipse(3,-1,4.8,3.4,'#65934e');
    polygon([[0,-2],[3,-4],[6,-2],[5,0],[2,1]],'#aac84d');
  }else if(kind==='pearl-haven'){
    ellipse(2,3,8,3,'#23556c');ellipse(2,0,8,5,'#ae7896');
    for(let i=-2;i<=2;i++)ellipse(2+i*3,-3+Math.abs(i),2,4,'#ffbdaf');
    ellipse(2,0,4,4,'#bdc4e3');ellipse(1,-1,3,3,'#fff4e4');
    ellipse(2,4,7,1.5,'#ffdba8');
  }else{
    const t=frame*.013;
    ctx.save();ctx.translate(4+9*Math.sin(t),2+5*Math.cos(t));ctx.rotate(Math.atan2(-5*Math.sin(t),9*Math.cos(t)));
    polygon([[-2,0],[-7,-2],[-6,0],[-7,2]],'#ffd58a');
    ellipse(0,0,4,1.8,'#ff8e37');ellipse(-1,0,1.5,1.65,'#ffeebc');rect(2,-1,1,1,'#794835');
    ctx.restore();
  }
  for(let i=0;i<8;i++){
    const t=frame*.025+i*3.7;
    characterEllipse(-19+(i*11)%39+2*Math.sin(t),-9+i*3,2.7+Math.cos(t),.48,'#dcfff5ab');
  }
  ctx.restore();
}

function drawWoodlandLog(x,y,driftwood=false){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.22);
  ellipse(0,2,16,3,'#354b3455');
  const bark=driftwood?'#b48d68':'#87452a',light=driftwood?'#ffe3ae':'#ce7c44';
  characterLimb([[-8,-2],[-11,-9],[-15,-10]],bark,3);
  rect(-13,-6,25,9,'#643924');rect(-13,-6,24,7,bark);
  rect(-12,-6,22,2,light);rect(-9,-2,9,1,'#6e4329');rect(3,-1,6,1,'#6e4329');
  ellipse(11,-2,3.6,5,'#603b2a');ellipse(11,-2,2.7,4,'#efc17d');ellipse(11,-2,1.6,2.6,'#b67b48');
  if(!driftwood){
    ellipse(-1,-6,6,2,'#518332');ellipse(-3,-7,4,1,'#94bf41');
    for(const [u,v] of [[-12,3],[-7,5],[5,-6]]){
      rect(u-1,v-4,2,4,'#fff1b7');ellipse(u,v-4,3,1.5,'#9f3526');
      ellipse(u,v-5,2.5,1.5,'#ee5935');rect(u-1,v-6,1,1,'#ffdfa5');
    }
  }
  ctx.restore();
}

function drawIslandFlowers(x,y,type){
  drawLeafFan(x,y,1.25);drawLeafFan(x+7,y+1,.72);drawLeafFan(x-5,y+2,.55);
  drawBlossom(x-2,y-5,type,.82);drawBlossom(x+6,y-2,type,.56);
}

function drawHomeLandmarks(){
  if(islandInView(locations[0])){
    drawIslandTrail(214,146,99,14);
    for(const [x,y] of [[173,153],[248,151],[195,223],[153,97],[79,173],[309,196]]){
      drawIslandFlowers(x,y,state.upgrades.includes('cottage')?1:2);
    }
    house();
  }
  if(islandInView(locations[1])){
    drawIslandPool(482,184,'moonwater');
    drawIslandFlowers(530,165,3);drawIslandFlowers(431,159,2);
  }
  if(islandInView(locations[2])){
    const blooming=state.upgrades.includes('garden');
    drawIslandTrail(759,155,40,9);
    for(const [x,y] of [[722,145],[795,144],[702,167],[817,168],[739,117],[783,115]]){
      if(blooming)drawIslandFlowers(x,y,x%4);else drawLeafFan(x,y);
    }
    drawSunseedGarden(blooming);
  }
  if(islandInView(locations[3])){
    drawWoodlandLog(136,576);drawWoodlandLog(202,548);
    for(const [x,y] of [[115,534],[92,583],[132,610],[196,592],[220,571],[153,527]]){
      drawLeafFan(x,y,1.4);drawLeafFan(x+7,y+1,.85);
      characterEllipse(x+3*Math.cos(frame*.023+x),y-12+3*Math.sin(frame*.032+y),1,.9,'#fffd97');
    }
  }
  if(islandInView(locations[4])){
    ctx.save();ctx.translate(locations[4].x,locations[4].y);
    drawIslandTrail(0,2,90,11);
    drawCrystalCavern();
    for(const [x,y,s] of [[-60,-20,1],[-41,-39,.81],[43,-30,.72],[62,-4,1.25],[-27,37,1.1],[34,42,.83],[69,23,.68]]){
      drawCrystalCluster(x,y,'violet',s);
    }
    ctx.restore();
  }
}

function drawShoreStar(x,y,size){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.rotate(.34);
  ellipse(1,2,6,2.5,'#7f562f55');
  for(let i=0;i<5;i++){
    ctx.rotate(Math.PI*2/5);
    polygon([[-2,-1],[0,-7],[2,-1],[0,2]],'#c55732');
    polygon([[-2,-1],[0,-7],[1,-1],[0,1]],'#ff9650');
    characterEllipse(0,-3,.65,.65,'#ffe3a2');
  }
  ctx.restore();
}

function drawRockPool(x,y,size,coral){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  ellipse(0,1,22,10,'#c3a874');ellipse(0,0,22,10,'#ffdf9d');
  ellipse(0,0,19,8,'#67d9c2');ellipse(0,-1,16,6,'#37a7ae');
  drawOutcrop(-16,-1,.76);drawOutcrop(14,5,.67);
  if(!coral){
    drawShoreStar(-7,1,1.2);drawShoreStar(6,-3,.73);
    ctx.restore();return;
  }
  drawOutcrop(1,2,1.25);
  const branches=[[[0,0],[0,-10],[-4,-14],[-4,-18]],[[0,-5],[-8,-9],[-9,-13]],
    [[0,-4],[7,-9],[7,-16]],[[6,-9],[11,-11],[12,-14]],[[0,-10],[2,-15]]];
  for(const [color,width] of [['#b4544a',3.5],['#ff8c6e',2.3],['#ffd498',.85]]){
    for(const points of branches)characterLimb(points,color,width);
  }
  ctx.restore();
}

function drawAtollHammock(){
  ctx.save();ctx.translate(-48,11);
  ellipse(1,0,21,3,'#7965394d');
  for(const u of [-20,20]){
    rect(u-2,-18,4,19,'#815134');rect(u-1,-18,1,18,'#efb66d');
    rect(u-2,-15,4,3,'#ffdf9a');
  }
  characterLimb([[-20,-14],[-9,-5],[7,-4],[20,-14]],'#704234',1.5);
  polygon([[-19,-14],[-7,-11],[8,-11],[19,-14],[9,-4],[0,-2],[-10,-4]],'#ce543d');
  characterLimb([[-16,-12],[-8,-8],[6,-7],[16,-12]],'#ffe397',2);
  drawLeafFan(-21,2,.84);drawLeafFan(21,2,.63);
  ctx.restore();
}

function drawBamboo(x,y){
  ctx.save();ctx.translate(x,y);
  for(const [u,h] of [[-3,19],[1,26],[5,15]]){
    rect(u-2,-h,3,h,'#366440');rect(u-2,-h,1.5,h,'#a6c642');
    for(let v=4;v<h;v+=6)rect(u-2,-v,3,1,'#e6de72');
    for(const d of [-1,1]){
      polygon([[u,-h+5],[u+d*5,-h],[u+d*10,-h-1],[u+d*7,-h+2]],d===1?'#287745':'#629637');
    }
  }
  drawLeafFan(0,0);ctx.restore();
}

function drawMango(x,y){
  ellipse(x,y,1.7,2.3,'#bd5329');characterEllipse(x-.4,y-.5,1.46,1.87,'#ffae27');
  rect(x-1,y-2,1,1,'#ffe589');
}

function drawOuterLandmarks(island){
  const {x,y,id}=island;
  ctx.save();ctx.translate(x,y);
  drawIslandTrail(0,24,70,9);
  for(let i=0;i<3;i++){
    const u=i%2?2:-1,v=18-i*7;
    ellipse(u,v+1,3+i*.5,2,'#927847');ellipse(u,v,3+i*.5,2,'#efd49c');
    rect(u-2,v-1,3,1,'#fff3c1');
  }
  switch(id){
    case 'palm-cove':case 'sunset-atoll':
      if(id==='sunset-atoll')drawAtollHammock();
      for(const [u,v] of [[-49,-8],[45,-18],[46,40],[-58,60]]){
        drawIslandFlowers(u,v,id==='palm-cove'?1:0);
      }
      drawShoreStar(-28,73,.78);drawShoreStar(72,-23,.65);
      break;
    case 'turtle-lagoon':case 'pearl-haven':
      drawIslandPool(-32,11,id);
      drawIslandFlowers(48,50,id==='pearl-haven'?2:1);
      drawOutcrop(42,-9,1.3);drawOutcrop(53,-5,.68);
      break;
    case 'coral-key':
      drawRockPool(-51,5,1.23,true);drawRockPool(43,51,1.15,true);
      drawRockPool(-30,57,.76,true);drawShoreStar(65,40,.76);
      break;
    case 'starfish-bay':
      drawRockPool(34,49,1.23,false);drawRockPool(-30,55,.9,false);
      for(const [u,v,s] of [[-27,70,.85],[21,63,1.16],[63,43,.92],[-67,8,1.3],[-52,14,.77]]){
        drawShoreStar(u,v,s);
      }
      break;
    case 'mango-isle':
      for(const u of [-35,36]){
        ellipse(u,38,10,3,'#50442555');
        for(let i=0;i<7;i++)drawMango(u-5+(i*3)%11,30+i%3*2);
        rect(u-7,32,14,7,'#7b4328');
        for(let j=0;j<3;j++)rect(u-7,32+j*2,14,1.5,'#e2a554');
        rect(u-6,32,1,6,'#ffdb8f');rect(u+4,32,1,6,'#ffdb8f');
      }
      break;
    case 'driftwood-isle':
      drawWoodlandLog(-35,61,true);drawWoodlandLog(-62,8,true);drawShoreStar(-50,65,.8);
      break;
    case 'bamboo-retreat':
      drawBamboo(-49,6);drawBamboo(-62,13);drawBamboo(41,40);drawBamboo(55,47);
      drawOutcrop(37,44,.8);drawOutcrop(-57,15,.72);
      break;
    case 'moonstone':
      for(const [u,v,r] of [[-41,51,13],[-70,35,7],[9,-33,9],[-64,-45,8],[61,-54,6]]){
        ellipse(u,v+1,r,r*.6,'#d8cbd7');ellipse(u,v,r,r*.6,'#797995');ellipse(u,v+1,r*.84,r*.43,'#9695ad');
      }
      drawCrystalCluster(-65,49,'violet',.64);drawCrystalCluster(4,-27,'violet',.72);
      break;
    case 'ember-island':case 'aurora-cay':{
      const hot=id==='ember-island';
      ellipse(-49,-5,37,6,'#33415144');
      drawIslandPeak(-65,-6,39,32,hot);
      drawIslandPeak(-46,-5,48,hot?46:49,hot);
      drawOutcrop(-26,-4,1,hot);drawOutcrop(-69,-2,1.4,hot);
      for(const [u,v,s] of [[-52,2,.73],[42,-13,1.4],[64,29,.92],[-43,51,1.1],[28,58,.6]]){
        drawCrystalCluster(u,v,hot?'ember':'ice',s);
      }
      break;
    }
  }
  ctx.restore();
}

function drawIslandTitle(title,x,y){
  ctx.save();ctx.font='700 7px "Barlow Condensed",sans-serif';ctx.textAlign='center';
  ctx.lineJoin='round';ctx.lineWidth=1.8;ctx.strokeStyle='#fff4c9c9';ctx.strokeText(title,x,y);
  ctx.fillStyle='#23483f';ctx.fillText(title,x,y);ctx.restore();
}

function drawIslandBadge(x,y,done){
  ctx.save();ctx.translate(x,y);
  const edge=done?'#2d5748':'#91572f',face=done?'#478253':'#fff3cc';
  polygon([[-8,-5],[-5,-8],[5,-8],[8,-5],[8,5],[5,8],[2,8],[0,11],[-2,8],[-5,8],[-8,5]],edge);
  rect(-7,-5,14,10,face);rect(-5,-7,10,14,face);
  rect(-5,-7,10,1,done?'#a8d873':'#ffffed');
  ctx.font='700 10px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillStyle=done?'#fffbd3':edge;
  ctx.fillText(done?'✓':'!',0,4);ctx.restore();
}
