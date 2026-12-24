const {test}=require('node:test');const assert=require('node:assert/strict');const {game}=require('./game-harness.cjs');const fs=require('node:fs');
test('discovery results lead with the headline and answer, then reward and keyboard actions',()=>{
const g=game();g.run('openQuestion(0)');
g.node('#answer').value=g.run('String(questions[0].answer)');g.run('checkAnswer()');
const html=g.node('#challengeBody').innerHTML;
assert.ok(html.indexOf('Discovery made!')<html.indexOf('discovery-answer'));
assert.ok(html.indexOf('discovery-answer')<html.indexOf('crystal-reward'));
assert.ok(html.indexOf('crystal-reward')<html.indexOf('discovery-actions'));
assert.match(html,/Next discovery<\/span><kbd>Enter<\/kbd>/);
assert.match(html,/Keep exploring<\/span><kbd>Esc<\/kbd>/);
let prevented=0;const press=(key,repeat=false,target={tagName:'BUTTON',id:'nextQuestion'})=>g.node('#challenge').onkeydown({key,repeat,target,preventDefault(){prevented++;}});
press('Enter',true);assert.equal(g.run('active'),0);
press('Enter',false,{tagName:'BUTTON',id:'backIsland'});assert.equal(g.run('active'),0);
press('Enter');assert.equal(g.run('active'),1);assert.equal(g.run('answerComplete'),false);
press('Enter');assert.equal(g.run('active'),1);
g.node('#answer').value=g.run('String(questions[1].answer)');g.run('checkAnswer()');
press('Escape');assert.equal(g.node('#challenge').open,false);assert.ok(prevented>=2);
});
test('next discovery stays on the current island after its last unsolved question',()=>{
const g=game();g.run('state.solved=locations[0].ids.slice(0,-1);openQuestion(locations[0].ids.at(-1))');
g.node('#answer').value=g.run('String(questions[active].answer)');g.run('checkAnswer()');
g.node('#nextQuestion').onclick();assert.equal(g.run('active'),g.run('locations[0].ids[0]'));assert.equal(g.node('#challenge').open,true);
g.node('#answer').value=g.run('String(questions[active].answer)');g.run('checkAnswer()');
assert.match(g.node('#challengeBody').innerHTML,/Practice complete!/);
assert.doesNotMatch(g.node('#challengeBody').innerHTML,/reward-gain/);
g.node('#backIsland').onclick();assert.equal(g.node('#challenge').open,false);
});
test('all 200 challenges award once; upgrades cost 60',()=>{const g=game();for(let i=0;i<200;i++){g.run(`openQuestion(${i})`);g.node('#answer').value=g.run(`Array.isArray(questions[${i}].answer)?questions[${i}].answer.join(','):String(questions[${i}].answer)`);g.run('checkAnswer()');}assert.equal(g.run('state.solved.length'),200);assert.equal(g.run('state.crystals'),1000);g.run('openQuestion(0)');g.node('#answer').value='252';g.run('checkAnswer()');assert.equal(g.run('state.crystals'),1005);g.run("buy('cottage');buy('garden');buy('bridge')");assert.equal(g.run('state.crystals'),945);assert.equal(g.run('state.upgrades.length'),3);g.run("buy('bridge')");assert.equal(g.run('state.crystals'),945);});
test('wrong answers, equivalent fractions, percentages, ordered pairs',()=>{const g=game();g.run('openQuestion(4)');g.node('#answer').value='3/4';g.run('checkAnswer()');assert.equal(g.run('state.crystals'),0);g.node('#answer').value='14/16';g.run('checkAnswer()');assert.equal(g.run('state.crystals'),2);assert.equal(g.run("parseNumber('62%')"),.62);assert.equal(g.run("parseNumber('−4')"),-4);assert.ok(Number.isNaN(g.run("parseNumber('1/0')")));g.run('openQuestion(17)');g.node('#answer').value='30,54';g.run('checkAnswer()');assert.equal(g.run('state.solved.length'),1);g.node('#answer').value='54,30';g.run('checkAnswer()');assert.equal(g.run('state.solved.length'),2);});
test('a 25-crystal ferry ticket starts one timed ride and allows reboarding while time remains',()=>{
const g=game();g.run('buyFerryTicket()');assert.equal(g.run('state.ferryTicket'),false);
g.run('state.crystals=75;state.earnedCrystals=75;buyFerryTicket()');assert.equal(g.run('state.crystals'),50);assert.equal(g.run('state.earnedCrystals'),75);
g.run('buyFerryTicket()');assert.equal(g.run('state.crystals'),50);
g.run('boardFerry()');assert.equal(g.run('boating'),true);assert.equal(g.run('state.ferryTicket'),false);assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION'));
g.run('advanceSwimming(1000);player.x=farDock.x+43;player.y=farDock.y+15;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('boating'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
const remaining=g.run('state.ferryRemaining');g.run('openFerry();boardFerry()');assert.equal(g.run('boating'),true);assert.equal(g.run('state.ferryRemaining'),remaining);assert.equal(g.run('state.crystals'),50);
g.run('returnBoat();boardFerry()');assert.equal(g.run('boating'),true);assert.equal(g.run('state.ferryTicket'),false);
});
test('canvas renders without exceptions',()=>{const g=game();g.run('draw();state.solved=[0,1,2,3,4,5,6,7];state.upgrades=["cottage","garden","bridge"];draw()');});
test('island scenery renders across the map without changing progress or coastlines',()=>{
const g=game();
const before=g.run('JSON.stringify([state,islandPolys])');
g.run(`
for(const island of allIslands){
  player.x=island.x;player.y=island.y+20;
  draw();
}
flightSprite('peak',32,56,'#788e7b',1);
`);
assert.equal(g.run('JSON.stringify([state,islandPolys])'),before);
});
test('Sunseed blooms only after restoration and keeps its flowers on reload',()=>{
const g=game();
function flowering(session){
  return session.run(`(()=>{
    player.x=760;player.y=185;
    const paint=drawBlossom;
    let flowers=0;
    drawBlossom=(...args)=>{flowers++;paint(...args)};
    try{draw();return flowers}finally{drawBlossom=paint}
  })()`);
}
const original=flowering(g);
g.run("state.crystals=20;buy('garden')");
const restored=flowering(g);
assert.ok(restored>original);
assert.equal(flowering(game(null,g.snapshot())),restored);
});
test('every destination places the explorer on walkable land',()=>{const g=game();for(let i=0;i<4;i++){g.run(`visit(${i})`);assert.equal(g.run('canWalk(player.x,player.y)'),true,`destination ${i}`);}g.run('state.crystals=50;openFerry();buyFerryTicket();boardFerry();player.x=farDock.x+43;player.y=farDock.y+15;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);visit(4)');assert.equal(g.run('canWalk(player.x,player.y)'),true);});

test('squishies unlock in order through lifetime earnings and survive spending and reload',()=>{
const g=game();
for(let i=0;i<20;i++){g.run(`openQuestion(${i})`);g.node('#answer').value=g.run(`String(questions[${i}].answer)`);g.run('checkAnswer()');}
assert.equal(g.run('earnedSquishies()'),2);
g.run("buy('cottage');buy('garden');buy('bridge')");
assert.equal(g.run('state.earnedCrystals'),100);
assert.equal(g.run('earnedSquishies()'),2);
for(let i=20;i<70;i++){g.run(`openQuestion(${i})`);g.node('#answer').value=g.run(`String(questions[${i}].answer)`);g.run('checkAnswer();checkAnswer()');}
assert.equal(g.run('state.earnedCrystals'),350);
assert.equal(g.run('earnedSquishies()'),7);
assert.match(g.node('#challengeBody').innerHTML,/NeeDoh Skull Cat/);
assert.match(g.node('#squishyProgress').textContent,/Classic NeeDoh/);
assert.equal(g.run('JSON.parse(localStorage.getItem(KEY)).earnedCrystals'),350);
assert.equal(g.run('squishies[1].detail'),'Pink glow-in-the-dark edition');
});
test('early repeat practice does not duplicate discovery rewards',()=>{
const g=game();for(let i=0;i<2;i++){g.run('openQuestion(0)');g.node('#answer').value='252';g.run('checkAnswer()');}
assert.equal(g.run('state.earnedCrystals'),5);assert.equal(g.run('state.crystals'),5);
});

test('200 unique questions are assigned exactly once across five destinations',()=>{
const g=game();assert.equal(g.run('questions.length'),200);
assert.equal(g.run('new Set(questions.map(q=>q.q)).size'),200);
assert.equal(g.run('locations.every(l=>l.ids.length===40)'),true);
assert.equal(g.run('new Set(locations.flatMap(l=>l.ids)).size'),200);
assert.equal(g.run('questions.every(q=>q.hint.length===3&&q.explain&&q.title)'),true);
g.run('journal()');assert.match(g.node('#journalList').innerHTML,/0 \/ 40/);
});
test('saved progress preserves both original and expanded question IDs',()=>{
const g=game({solved:[0,19,20,69,99,199,200,-1],upgrades:[],crystals:35});
assert.equal(g.run('JSON.stringify(state.solved)'), '[0,19,20,69,99,199]');
assert.equal(g.run('state.earnedCrystals'),30);
assert.match(g.node('#solvedCount').textContent,/6 \/ 200/);
});

test('ages 9–10 has 200 unique guided questions and every answer awards correctly',()=>{
const g=game();g.run("switchAge('9-10')");
assert.equal(g.run('questions.length'),200);
assert.equal(g.run('new Set(questions.map(q=>q.q)).size'),200);
assert.equal(g.run('questions.every(q=>q.kind==="guided"&&q.hint.length===3&&q.steps.length===3&&Number.isFinite(q.answer))'),true);
for(let i=0;i<200;i++){
g.run(`openQuestion(${i})`);g.node('#answer').value='999999';g.run('checkAnswer()');assert.equal(g.run('state.solved.length'),i);
g.node('#answer').value=g.run(`String(questions[${i}].answer)`);g.run('checkAnswer();checkAnswer()');assert.equal(g.run('state.solved.length'),i+1);
}
assert.equal(g.run('state.crystals'),400);assert.equal(g.run('earnedSquishies()'),8);
assert.match(g.node('#challengeBody').innerHTML,/All 200 discoveries/);
});
test('age switching preserves independent rewards, progress, upgrades, and stash',()=>{
const g=game({solved:[0,1,2,3,4,5,6,7,8,9],upgrades:['cottage'],crystals:35,earnedCrystals:50});
g.run("switchAge('9-10')");assert.equal(g.run('state.crystals'),0);assert.equal(g.run('earnedSquishies()'),0);
g.run('openQuestion(0)');g.node('#answer').value=g.run('String(questions[0].answer)');g.run('checkAnswer()');
g.run("switchAge('11-12')");assert.equal(g.run('state.solved.length'),10);assert.equal(g.run('state.crystals'),35);assert.equal(g.run('earnedSquishies()'),1);assert.equal(g.run('state.upgrades[0]'),'cottage');
g.run("switchAge('9-10')");assert.equal(g.run('state.solved.length'),1);assert.equal(g.run('state.crystals'),5);assert.equal(g.run('localStorage.getItem("skyseed-age")'),'9-10');
g.run("switchAge('invalid')");assert.equal(g.run('ageLevel'),'9-10');
});

test('world has seventeen islands plus Mainland Beach, Baja Bonanza, and Redline Ridge and allows cavern access without a permanent pass',()=>{
const g=game();assert.equal(g.run('WORLD.width*WORLD.height'),960*600*24);assert.equal(g.run('islandPolys.length'),20);
assert.equal(g.run('canWalk(740,483)'),true);g.run('state.ferryTicket=true');assert.equal(g.run('canWalk(740,483)'),true);
assert.equal(g.run('canWalk(600,350)'),false);
// Trace the eastern island walkways and the shorter southern ferry pier.
for(let x=310;x<=760;x+=2)assert.equal(g.run(`canWalk(${x},162)`),true,`east route ${x}`);
for(let y=230;y<=310;y+=2)assert.equal(g.run(`canWalk(232,${y})`),true,`south route ${y}`);
g.run('player.x=740;player.y=483;draw()');assert.equal(g.run('camera.x'),500);assert.equal(g.run('camera.y'),333);
});

test('fishing purchases charge the right prices and give exactly five attempts',()=>{
const g=game();g.run('openFishing();buyRod();buyLure()');assert.equal(g.run('state.bait'),0);assert.equal(g.run('state.fishingLure'),false);
g.run('state.crystals=50;state.earnedCrystals=50;buyRod();buyRod()');assert.equal(g.run('state.crystals'),45);assert.equal(g.run('state.bait'),5);assert.equal(g.run('canWalk(player.x,player.y)'),true);
for(let i=0;i<5;i++)g.run('castFishing(10,40);castFishing(10,40);advanceFishing(FISH_CAST_DURATION)');
assert.equal(g.run('state.bait'),0);assert.equal(g.run('Object.values(state.catches).reduce((a,b)=>a+b,0)'),0);
g.run('castFishing(10,40)');assert.equal(g.run('pendingCast'),null);
g.run('buyRod();buyLure();buyLure()');assert.equal(g.run('state.bait'),5);assert.equal(g.run('state.crystals'),20);assert.equal(g.run('state.earnedCrystals'),50);assert.equal(g.run('state.fishingLure'),true);
});
test('shore lures catch the same small fish without consuming bait and survive reload',()=>{
const g=game();g.run('state.crystals=100;openFishing();buyRod()');
for(let i=0;i<3;i++)g.run(`{const fish=fishingTargets(fishingTime+FISH_CAST_DURATION)[${i}];castFishing(fish.x,fish.y);advanceFishing(FISH_CAST_DURATION);for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}}`);
for(const id of ['bass','salmon','catfish'])assert.equal(g.run(`state.catches.${id}`),1);
g.run('buyLure();updateFishing()');
assert.equal(g.node('#buyRod').hidden,true);
for(let i=0;i<3;i++){g.run(`{const fish=fishingTargets(fishingTime+FISH_CAST_DURATION)[${i}];castFishing(fish.x,fish.y);advanceFishing(FISH_CAST_DURATION);for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}}`);g.node('#sponsorship').close();}
for(const id of ['bass','salmon','catfish'])assert.equal(g.run(`state.catches.${id}`),2);
for(const id of ['snook','redfish','trout'])assert.equal(g.run(`state.catches.${id}`)||0,0);
g.run('{const fish=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(fish.x,fish.y);advanceFishing(FISH_CAST_DURATION);for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}}');assert.equal(g.run('state.catches.bass'),3);assert.match(g.node('#fishBadges').innerHTML,/Lifetime × 3/);
const saved=g.run('JSON.parse(localStorage.getItem(KEY))');const restored=game(saved);assert.equal(restored.run('state.catches.bass'),3);assert.equal(restored.run('state.fishingLure'),true);assert.equal(restored.run('state.bait'),2);
g.run("switchAge('9-10')");assert.equal(g.run('state.bait'),0);assert.equal(g.run('state.fishingLure'),false);assert.equal(g.run('state.catches.bass'),0);
g.run("switchAge('11-12')");assert.equal(g.run('state.catches.bass'),3);
});
test('automatic lures allow repeated casts with no bait before sponsorship',()=>{
const g=game();g.run('state.crystals=20;openFishing();buyLure()');
for(let i=0;i<7;i++){
g.run('castFishing(10,40)');assert.equal(g.run('pendingCast.lure'),true);
g.run('advanceFishing(FISH_CAST_DURATION)');
}
assert.equal(g.run('state.bait'),0);assert.equal(g.run('totalCatches()'),0);
assert.equal(g.run('state.crystals'),0);assert.match(g.node('#fishingFeedback').textContent,/Lures ready/);
const restored=game(undefined,g.snapshot());restored.run('openFishing();castFishing(10,40)');
assert.equal(restored.run('pendingCast.lure'),true);
});
test('hooked fish struggle and escape after exactly two seconds without reeling',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod();{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);}');
assert.equal(g.run('totalCatches()'),0);assert.equal(g.node('#mapFishingReel').hidden,false);
const first=g.run('hookedFishingPose().fish.x');g.run('advanceFishing(150);draw()');assert.notEqual(g.run('hookedFishingPose().fish.x'),first);
g.run('advanceFishing(1849)');assert.equal(g.run('!!hookedFish'),true);
g.run('advanceFishing(1);reelFishing()');assert.equal(g.run('hookedFish'),null);assert.equal(g.run('totalCatches()'),0);assert.equal(g.node('#mapFishingReel').hidden,true);assert.match(g.node('#fishingFeedback').textContent,/shook free/);
});
test('reeling resets the escape timer, bends the rod, and rewards only a landed fish',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod();{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);}advanceFishing(1900)');
const tip=g.run('hookedFishingPose().tip.y'),lean=g.run('hookedFishingPose().lean');
g.node('#mapFishingReel').onclick();assert.ok(g.run('hookedFishingPose().tip.y')<tip);assert.ok(g.run('hookedFishingPose().lean')>lean);
const target=g.run('hookedFish.target');g.run('reelFishing()');assert.equal(g.run('hookedFish.target'),target);
g.run('advanceFishing(1800);draw()');assert.equal(g.run('!!hookedFish'),true);assert.equal(g.run('totalCatches()'),0);
g.run('for(let r=0;r<5;r++){reelFishing();advanceFishing(180);draw();}');assert.equal(g.run('hookedFish'),null);assert.equal(g.run('totalCatches()'),1);
g.run('reelFishing();advanceFishing(3000)');assert.equal(g.run('totalCatches()'),1);
});
test('stopping or switching profiles releases a hooked fish without a reward',()=>{
const g=game();
for(const end of ['stopFishing()','switchAge("9-10")']){
g.run('state.crystals=5;openFishing();buyRod();{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);}');
assert.equal(g.run('!!hookedFish'),true);g.run(end);assert.equal(g.run('hookedFish'),null);assert.equal(g.run('totalCatches()'),0);
}
});
test('closing the fishing dock cancels the hook without granting a catch',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod();castFishing(10,40);stopFishing();advanceFishing(FISH_CAST_DURATION)');assert.equal(g.run('state.bait'),4);assert.equal(g.run('pendingCast'),null);assert.equal(g.run('Object.values(state.catches).reduce((a,b)=>a+b,0)'),0);
});

test('fifth catch announces sponsorship once and unlocks unlimited bait',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod()');
for(let i=0;i<5;i++){g.run('{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}}');if(i<4)assert.equal(g.run('sponsored()'),false);}
assert.equal(g.run('sponsored()'),true);assert.equal(g.node('#sponsorship').open,true);assert.equal(g.node('#sponsorName').textContent,'Skyseed Angling Co.');assert.equal(g.run('state.bait'),0);
g.node('#sponsorship').close();
for(let i=0;i<8;i++)g.run('castFishing(10,40);advanceFishing(FISH_CAST_DURATION)');
assert.equal(g.run('state.bait'),0);assert.equal(g.run('state.crystals'),0);assert.equal(g.node('#sponsorship').open,false);assert.equal(g.node('#buyRod').hidden,true);
g.run('buyRod()');assert.equal(g.run('state.crystals'),0);
const restored=game(g.run('JSON.parse(localStorage.getItem(KEY))'));assert.equal(restored.run('sponsored()'),true);assert.equal(restored.node('#sponsorship').open,undefined);
});
test('sponsored boat launches, supports fishing, and returns safely to the fishing dock',()=>{
const g=game();g.run('launchBoat()');assert.equal(g.run('boating'),false);
g.run('state.catches={barracuda:5};checkSponsorship();$("#sponsorship").close();openFerry();launchBoat()');assert.equal(g.run('boating'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('canWalk(218,170)'),false);
g.run('player.x=430;player.y=310;openFishing()');assert.equal(g.run('player.x'),430);assert.equal(g.run('player.y'),310);g.run('save();draw()');assert.equal(g.run('state.x'),g.run('fishingDock.x'));assert.equal(g.run('state.y'),g.run('fishingDock.y-8'));
g.run('returnBoat()');assert.equal(g.run('boating'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
assert.equal(g.run('state.ferryTicket'),false);g.run('visit(4)');assert.equal(g.run('voyage'),null);
g.run("switchAge('9-10')");assert.equal(g.run('sponsored()'),false);
});
test('existing five-fish saves receive the sponsorship announcement',()=>{
const g=game({solved:[],upgrades:[],crystals:0,catches:{barracuda:3,stingray:2}});assert.equal(g.node('#sponsorship').open,true);assert.equal(g.run('state.sponsorshipAnnounced'),true);assert.equal(g.run('sponsored()'),true);
});

test('first touch enables fullscreen when startup did not detect a touchscreen',async()=>{
  const g=game(),button=g.node('#fullscreenBtn');
  button.hidden=true;
  g.run(`
    document.documentElement={requestFullscreen(){document.fullscreenElement=this}};
    document.exitFullscreen=()=>{document.fullscreenElement=null};
    window.listeners.touchstart.forEach(l=>l.handler());
  `);
  assert.equal(button.hidden,false);
  await button.onclick();
  assert.equal(g.run('document.fullscreenElement===document.documentElement'),true);
  await button.onclick();
  assert.equal(g.run('document.fullscreenElement'),null);
});

function touchStick(g,horizontal=false){
  const pad=g.node('.joystick');
  pad.hasAttribute=name=>horizontal&&name==='data-horizontal';
  pad.getBoundingClientRect=()=>({left:100,top:200,width:120});
  pad.setPointerCapture=id=>{pad.captured=id;};
  pad.style.setProperty=(k,v)=>pad.style[k]=v;
  pad.style.removeProperty=k=>delete pad.style[k];
  g.run("initJoystick($('.joystick'))");
  return (event,x=0,y=0,pointerId=1,isPrimary=pointerId===1)=>{
    if(event==='pointerup'||event==='pointercancel'){
      g.run(`window.listeners.${event}.forEach(l=>l.handler({pointerId:${pointerId}}))`);
      return;
    }
    pad['on'+event]({
      pointerId,pointerType:'touch',isPrimary,button:0,clientX:160+x,clientY:260+y,preventDefault(){}
    });
  };
}

test('joystick holds, drags outside the pad, centers and ignores a second finger',()=>{
  const g=game(),touch=touchStick(g);
  touch('pointerdown',4,-5);
  assert.equal(g.node('.joystick').captured,1);
  assert.equal(g.run('keys.size'),0);
  touch('pointermove',45,5);
  const start=g.run('player.x');
  g.run('tick(16);tick(32);tick(48)');
  assert.ok(g.run('player.x')>start);
  touch('pointerdown',-40,0,2);
  touch('pointerup',0,0,2);
  assert.equal(g.run('[...keys].join()'),'right');
  touch('pointermove',-150,-160);
  assert.equal(g.run('[...keys].sort().join()'),'left,up');
  const style=g.node('.joystick').style;
  assert.ok(Math.hypot(parseFloat(style['--dx']),parseFloat(style['--dy']))<36);
  touch('pointermove');
  assert.equal(g.run('keys.size'),0);
  touch('pointermove',0,50);
  assert.equal(g.run('[...keys].join()'),'down');
  touch('pointerup');
  assert.equal(g.run('keys.size'),0);
  assert.equal(style['--dx'],undefined);
});

test('touch travel follows the drag angle and ramps from a slow walk to full speed',()=>{
  const g=game(),touch=touchStick(g);
  touch('pointerdown',18,0);
  assert.ok(g.run('travelInput().dx>0 && travelInput().dx<.4'));
  touch('pointermove',50,15);
  const {dx,dy}=g.run('travelInput()');
  assert.ok(Math.abs(dy/dx-.3)<1e-6);
  assert.ok(Math.abs(Math.hypot(dx,dy)-1)<1e-6);
  g.run('keys.clear()');
  assert.equal(g.run('travelInput().dx'),0);
  touch('pointerup');
  g.run("keys.add('w');keys.add('d')");
  assert.equal(g.run('travelInput().dx'),1/Math.SQRT2);
});

test('touch driving turns to the pointed map heading and holds it without circling',()=>{
  const g=game(),touch=touchStick(g);
  g.run(`boating=true;activeVessel='fishing';player.x=1100;player.y=1400;
    boatPosition={x:1100,y:1400};resetBoatMotion();boatMotion.heading=Math.PI;
    function steerFrames(n){
      for(let i=0;i<n;i++){
        const {dx,dy,error}=travelInput(true);
        driveBoat(20,-dy,dx,error);
      }
    }`);
  touch('pointerdown',50,0);
  for(const [x,y] of [[50,0],[0,50],[-50,0],[0,-50],[36,36]]){
    touch('pointermove',x,y);
    g.run('steerFrames(55)');
    const heading=g.run('boatMotion.heading');
    assert.ok(Math.cos(heading-Math.atan2(y,x))>.999);
    assert.ok(g.run('boatMotion.velocity>0'));
    g.run('steerFrames(5)');
    assert.ok(Math.abs(g.run('boatMotion.heading')-heading)<1e-6);
  }
  g.run("keys.add('reverse')");
  assert.equal(g.run('travelInput(true).dy'),1);
  g.run('keys.clear()');
  assert.equal(g.run('travelInput(true).dy'),0);
  touch('pointercancel');
  g.run("keys.add('arrowright')");
  assert.equal(g.run('travelInput(true).dy'),0);
});

test('touch snowmobile faces down the screen and applies forward throttle',()=>{
  const g=frostpine(),touch=touchStick(g);
  g.run("villageTrees=[];state.village={x:-500,y:500};villageRide('snowmobile')");
  touch('pointerdown',0,50);
  g.run('for(let i=0;i<32;i++){const {dx,dy,error}=travelInput(true);advanceVillage(20,dx,dy,error)}');
  assert.ok(g.run('snow.dy>.99&&snow.sled.speed>0&&state.village.y>500'));
  touch('pointerup');
  assert.equal(g.run('travelInput(true).dy'),0);
});

test('Baja steering alone drives the quad and the brake overrides automatic gas',()=>{
  const g=game(),touch=touchStick(g);
  g.run('player.x=bajaLand.x;player.y=bajaLand.y+12;state.crystals=50;startBajaRace();bajaRace.countdown=0;const quad=bajaRace.cars[0];quad.heading=0');
  touch('pointerdown',50,0);
  g.run('advanceBaja(40);const speed=Math.hypot(quad.vx,quad.vy)');
  assert.ok(g.run('speed>0&&quad.heading===0'));
  touch('pointermove',0,50);
  g.run("keys.add('bajaBrake');advanceBaja(40)");
  assert.ok(g.run('quad.heading>0&&Math.hypot(quad.vx,quad.vy)<speed'));
  touch('pointerup');
  assert.ok(g.run("keys.has('bajaBrake')"));
});

test('a fresh primary touch recovers a joystick after a missing release or failed capture',()=>{
  const g=game(),touch=touchStick(g);
  touch('pointerdown',50);
  touch('pointerdown',-50,0,3,true);
  touch('pointerup');
  assert.equal(g.run('[...keys].join()'),'left');
  touch('pointerup',0,0,3);
  const pad=g.node('.joystick'),capture=pad.setPointerCapture;
  pad.setPointerCapture=()=>{throw new Error('Contact ended');};
  touch('pointerdown',50);
  pad.setPointerCapture=capture;
  touch('pointerdown',-50,0,4,false);
  assert.equal(g.run('[...keys].join()'),'left');
});

test('joystick cancellation and loss of capture preserve separate action and keyboard inputs',()=>{
  const g=game(),touch=touchStick(g,true);
  g.run("keys.add('up');keys.add('arrowleft')");
  for(const event of ['pointercancel','lostpointercapture','resize']){
    touch('pointerdown',35,55);
    assert.equal(g.run('[...keys].sort().join()'),'arrowleft,right,up');
    if(event==='resize')g.run("window.listeners.resize.forEach(l=>l.handler())");
    else touch(event);
    touch('pointermove',-40,0);
    assert.equal(g.run('[...keys].sort().join()'),'arrowleft,up');
  }
});

test('an unchanged nearby action keeps its tap target across game frames',()=>{
  const g=game(),interaction=g.node('#interaction');
  let writes=0;
  Object.defineProperty(interaction,'innerHTML',{set(){writes++;}});
  g.run('tick(16);tick(32);tick(48)');
  assert.equal(writes,1);
  g.run('player.x=fishingDock.x;player.y=fishingDock.y-8;tick(64)');
  assert.equal(writes,2);
});

test('fishing dock commands use F to fish, E to launch, and X to dive',()=>{
const g=game({solved:[],upgrades:[],catches:{bass:5},sponsorshipAnnounced:true});
g.run('const dockQuery=document.querySelector;document.querySelector=selector=>selector==="#interactBtn"?null:dockQuery(selector);player.x=fishingDock.x;player.y=fishingDock.y-8;tick(16)');
assert.equal(g.node('#mapDockFishing').hidden,false);assert.equal(g.node('#mapFishingBoat').hidden,false);
assert.equal(g.node('#mapDive').hidden,false);assert.equal(g.node('#interaction').innerHTML,'');
g.run('const dockKey=(key,repeat=false)=>window.listeners.keydown.find(l=>!l.capture).handler({key,repeat,target:{tagName:"CANVAS"},preventDefault(){}})');
g.run('dockKey("f",true)');assert.equal(g.run('fishingActive'),false);
g.run('dockKey("f")');assert.equal(g.run('fishingActive'),true);assert.equal(g.run('boating'),false);
g.run('dockKey("e")');assert.equal(g.run('boating'),true);assert.equal(g.run('fishingActive'),false);
g.run('returnBoat();dockKey("x")');assert.equal(g.run('swimming'),true);assert.ok(g.run('diveAnimation'));
const h=game();h.run('player.x=fishingDock.x;player.y=fishingDock.y-8;tick(16)');
assert.equal(h.node('#mapDockFishing').hidden,false);assert.equal(h.node('#mapFishingBoat').hidden,true);
h.node('#mapDockFishing').onclick();assert.equal(h.run('fishingActive'),true);
});
test('fishing uses the main map and stops cleanly without a popup',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod()');
assert.equal(g.run('fishingActive'),true);assert.equal(g.node('#stopFishing').hidden,false);assert.equal(g.node('#fishingFeedback').hidden,false);
assert.equal(g.run('fishingTargets().every(f=>!islandPolys.some(p=>inside(f.x,f.y,p)))'),true);
g.run('{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[1];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}draw();}');assert.equal(g.run('state.catches.salmon'),1);
g.run('castFishing(10,40);stopFishing();advanceFishing(FISH_CAST_DURATION)');assert.equal(g.run('pendingCast'),null);assert.equal(g.node('#fishingFeedback').hidden,true);assert.equal(g.node('#stopFishing').hidden,true);
const html=fs.readFileSync('dist/index.html','utf8');assert.doesNotMatch(html,/<dialog id="fishing"/);assert.doesNotMatch(html,/id="fishingWater"/);assert.doesNotMatch(html,/id="fishing"/);assert.doesNotMatch(html,/id="reelFish"/);
});

test('fishing supplies work from the travel submenu without starting fishing',()=>{
const g=game();g.run('state.crystals=30;update();toggleSubmenu("water")');
assert.equal(g.node('#waterSubmenu').hidden,false);
g.node('#buyRod').onclick();assert.equal(g.run('state.bait'),5);assert.equal(g.run('state.crystals'),25);
g.node('#buyLure').onclick();assert.equal(g.run('state.fishingLure'),true);assert.equal(g.run('state.crystals'),5);
assert.equal(g.run('fishingActive'),false);assert.equal(g.node('#buyRod').hidden,true);
g.node('#mapDockFishing').onclick();assert.equal(g.node('#waterSubmenu').hidden,true);assert.equal(g.run('fishingActive'),true);
g.node('#stopFishing').onclick();assert.equal(g.run('fishingActive'),false);
});
test('inline ferry pass purchases stay in travel and reflect ownership and expiry',()=>{
const g=game();g.run('toggleSubmenu("water");updateWaterControls()');
assert.equal(g.node('#buyFerryPass').disabled,true);assert.equal(g.node('#useFerryPass').hidden,true);
const start=g.run('JSON.stringify([player.x,player.y])');
g.run('state.crystals=50;update()');g.node('#buyFerryPass').onclick();
assert.equal(g.run('state.crystals'),25);assert.equal(g.run('state.ferryTicket'),true);assert.equal(g.run('state.ferryRemaining'),0);
assert.equal(g.run('JSON.stringify([player.x,player.y])'),start);assert.equal(g.run('activeSubmenu'),'water');assert.equal(g.run('activeMapPanel'),null);
assert.equal(g.node('#buyFerryPass').hidden,true);assert.equal(g.node('#useFerryPass').hidden,false);
g.node('#buyFerryPass').onclick();assert.equal(g.run('state.crystals'),25);
g.node('#useFerryPass').onclick();assert.equal(g.run('boating'),true);assert.equal(g.run('activeMapPanel'),null);
g.run('advanceSwimming(1000);updateWaterControls()');assert.equal(g.run('formatRideTime(state.ferryRemaining)'), '4:59');
const restored=game(null,g.snapshot());assert.equal(restored.node('#useFerryPass').hidden,false);
g.run('state.ferryRemaining=1;advanceSwimming(1);updateWaterControls()');assert.equal(g.node('#buyFerryPass').hidden,false);
});
test('permanent catch history opens lifetime totals and follows the selected explorer',()=>{
const g=game({catches:{bass:2,snook:1},sponsorshipAnnounced:true});
g.node('#catchHistoryBtn').onclick();assert.equal(g.run('activeMapPanel'),'catchHistory');
assert.equal(g.node('#catchHistory').hidden,false);
assert.match(g.node('#fishCatchTotal').textContent,/3 fish caught/);assert.match(g.node('#fishBadges').innerHTML,/Snook/);
g.run("switchAge('9-10')");g.node('#catchHistoryBtn').onclick();assert.match(g.node('#fishCatchTotal').textContent,/3 fish caught/);
g.run('closeMapPanel()');assert.equal(g.node('#catchHistory').hidden,true);
g.node('#profileName').value='New angler';g.run('createProfile()');g.node('#catchHistoryBtn').onclick();
assert.match(g.node('#fishCatchTotal').textContent,/0 fish caught/);assert.doesNotMatch(g.node('#fishBadges').innerHTML,/Lifetime ×/);
});
test('full-window map preserves proportions on desktop, portrait, and landscape screens',()=>{
const g=game();for(const [width,height] of [[1440,900],[390,844],[844,390],[2560,1080]]){
g.run(`window.innerWidth=${width};window.innerHeight=${height};window.devicePixelRatio=2;resizeMap()`);
assert.ok(Math.abs(g.run('WORLD.viewWidth/WORLD.viewHeight')-width/height)<.000001);
assert.equal(g.node('#world').width,width*2);assert.equal(g.node('#world').height,height*2);
assert.equal(g.run('WORLD.viewWidth<=WORLD.width&&WORLD.viewHeight<=WORLD.height'),true);
}
});
test('map menus hand off to activities and fishing clicks use the resized viewport',()=>{
const g=game();g.node('#settingsBtn').onclick();assert.equal(g.node('#settingsPanel').hidden,false);
g.node('#mapDockFishing').onclick();assert.equal(g.node('#settingsPanel').hidden,true);assert.equal(g.run('fishingActive'),true);
g.run('window.innerWidth=390;window.innerHeight=844;resizeMap();state.crystals=5;buyRod()');
g.node('#world').getBoundingClientRect=()=>({left:0,top:0,width:390,height:844});
const point=g.run('({x:(10-camera.x)/WORLD.viewWidth*390,y:(40-camera.y)/WORLD.viewHeight*844})');
g.node('#world').onclick({clientX:point.x,clientY:point.y});assert.ok(Math.abs(g.run('pendingCast.x')-10)<.000001);assert.ok(Math.abs(g.run('pendingCast.y')-40)<.000001);
});

test('exit at the fishing dock steps onto walkable land without diving',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');
assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),false);assert.equal(g.run('diveAnimation'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.node('#mapBoatExit').hidden,true);
});
test('offshore exit animates a dive, leaves the boat, and permits reboarding',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;openFishing();exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');
assert.equal(g.run('fishingActive'),false);assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),true);assert.equal(g.run('boatPosition.x'),430);assert.equal(g.run('diveAnimation!==null'),true);
g.run('advanceSwimming(350);draw()');assert.equal(g.run('diveAnimation.elapsed'),350);g.run('boardOwnBoat()');assert.equal(g.run('boating'),false);
g.run('advanceSwimming(350);draw()');assert.equal(g.run('diveAnimation'),null);assert.equal(g.run('canWalk(600,350)'),true);assert.match(g.node('#waterControls').textContent,/E beside your boat/);assert.equal(g.node('#mapBoatBoard').hidden,false);
g.run('boardOwnBoat()');assert.equal(g.run('boating'),true);assert.equal(g.run('swimming'),false);assert.equal(g.run('player.x'),430);assert.equal(g.run('player.y'),310);assert.match(g.node('#waterControls').textContent,/X or Exit boat/);
});
test('swimmers walk onto shore, allow cavern access without a pass, and save safely',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(700);save()');
assert.equal(g.run('state.x'),g.run('fishingDock.x'));assert.equal(g.run('state.y'),g.run('fishingDock.y-8'));assert.equal(g.run('canWalk(740,483)'),true);
g.run('player.x=217;player.y=247;advanceSwimming(0)');assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
const html=fs.readFileSync('dist/index.html','utf8');assert.match(html,/id="waterControls"/);assert.match(html,/id="mapBoatExit"/);
});

test('shark fins randomly surface in open water while swimming and clear on reboarding',()=>{
const g=game();g.run("Math.random=()=>.25");g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);nextSharkFin=0;advanceSwimming(350)');assert.equal(g.run('sharkFins.length'),0);
g.run('advanceSwimming(350)');assert.ok(g.run('sharkFins.length')>0);
assert.equal(g.run('sharkFins.every(f=>!islandPolys.some(p=>inside(f.x,f.y,p)))'),true);
g.run('advanceSwimming(500);draw()');assert.equal(g.run('sharkFins.some(f=>f.age>0)'),true);
g.run('boardOwnBoat()');assert.equal(g.run('sharkFins.length'),0);
});
test('shared fish projection keeps raised fins upright and headings aligned in every direction',()=>{
const g=game();
for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*1.75]){
g.run(`{
const base=seaFishPoint(430,310,${heading},-2,0),tip=seaFishPoint(430,310,${heading},-2,0,12);
if(Math.abs(tip.x-base.x)>1e-9||Math.abs(tip.y-base.y+12)>1e-9)throw Error('Fin height rotated');
const nose=seaFishPoint(430,310,${heading},25,0);
if(Math.abs(Math.atan2(Math.sin(Math.atan2(nose.y-310,nose.x-430)-${heading}),Math.cos(Math.atan2(nose.y-310,nose.x-430)-${heading})))>1e-9)throw Error('Body misaligned');
drawSeaFishBody(430,310,${heading},1,1,'shark');drawSeaFishBody(430,310,${heading},1,1,'marlin');
}`);
}
});
test('fish wakes retain world positions through turns and expire; body flex grows toward the tail',()=>{
const g=game();
g.run('let fishMotion={x:600,y:350,heading:0};advanceSeaFishSwim(fishMotion,16,6);let oldWake={...fishMotion.wake[0]};fishMotion.x+=4;fishMotion.heading=Math.PI/2;advanceSeaFishSwim(fishMotion,16,4)');
assert.equal(g.run('fishMotion.wake[0].x===oldWake.x&&fishMotion.wake[0].y===oldWake.y&&fishMotion.wake[0].heading===oldWake.heading'),true);
assert.equal(g.run('fishMotion.wake.length'),2);
assert.equal(g.run('seaFishBend(24,1)'),0);
assert.ok(g.run('Math.abs(seaFishBend(-30,1))>Math.abs(seaFishBend(8,1))'));
g.run('const stillPhase=fishMotion.phase;advanceSeaFishSwim(fishMotion,1600,0)');
assert.equal(g.run('fishMotion.wake.length'),0);assert.equal(g.run('fishMotion.phase===stillPhase'),true);
});
test('shark fins expire, stay capped, and never appear on foot',()=>{
const g=game();g.run('advanceSharkFins(10000)');assert.equal(g.run('sharkFins.length'),0);
g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(700)');
for(let i=0;i<8;i++){g.run('nextSharkFin=0;advanceSharkFins(100)');assert.ok(g.run('sharkFins.length')<=3);}
g.run('nextSharkFin=100000;advanceSharkFins(10000)');assert.equal(g.run('sharkFins.length'),0);
g.run('returnBoat();advanceSharkFins(10000)');assert.equal(g.run('sharkFins.length'),0);
});


test('all six tiers are earnable and legacy collections migrate without losing treasures',()=>{
const g=game({solved:[],upgrades:[],crystals:10,earnedCrystals:350});
assert.equal(g.run('state.squishyInventory.length'),7);
assert.equal(g.run('state.squishyInventory[6]'),'skull-cat');
assert.equal(g.run('squishyTiers.length'),6);
assert.equal(g.run('squishies.length'),29);
assert.equal(g.run('squishies.every(s=>squishyTiers.some(t=>t.id===s.tier))'),true);
g.run('state.earnedCrystals=1450;update()');
assert.equal(g.run('state.squishyInventory.length'),29);
assert.equal(g.run('state.squishyInventory.includes("gold-cube")'),true);
assert.match(g.node('#squishyCatalog').innerHTML,/50th Anniversary Gold Nice Cube/);
assert.match(g.node('#squishyProgress').textContent,/All collection rewards/);
});
test('trades require a ticket and matching tiers, swap one item, and persist without regranting',()=>{
const g=game({solved:[],upgrades:[],crystals:0,earnedCrystals:50});
g.node('#tradeGive').value='0';g.node('#tradeReceive').value='nice-cube';g.run('tradeSquishy()');
assert.equal(g.run('state.squishyInventory[0]'),'gummy-bear');
g.run('state.tradingTickets=2');g.node('#tradeReceive').value='gold-cube';g.run('tradeSquishy()');
assert.equal(g.run('state.tradingTickets'),2);
g.node('#tradeReceive').value='gummy-bear';g.run('tradeSquishy()');assert.equal(g.run('state.tradingTickets'),2);
g.node('#tradeReceive').value='nice-cube';g.run('tradeSquishy()');
assert.equal(g.run('state.squishyInventory[0]'),'nice-cube');assert.equal(g.run('state.tradingTickets'),1);
assert.equal(g.run('state.squishyInventory.length'),1);
const restored=game(g.run('JSON.parse(localStorage.getItem(KEY))'));
assert.equal(restored.run('state.squishyInventory[0]'),'nice-cube');assert.equal(restored.run('state.tradingTickets'),1);
restored.run('state.earnedCrystals=100;update();update()');assert.equal(restored.run('state.squishyInventory.length'),2);
assert.equal(restored.run('state.squishyInventory.includes("gummy-bear")'),false);
restored.run("switchAge('9-10')");assert.equal(restored.run('state.tradingTickets'),0);assert.equal(restored.run('state.squishyInventory.length'),0);
restored.run("switchAge('11-12')");assert.equal(restored.run('state.tradingTickets'),1);assert.equal(restored.run('state.squishyInventory[0]'),'nice-cube');
});
test('ten consecutive flash answers earn exactly one saved ticket and no crystals or discoveries',()=>{
for(const age of ['9-10','11-12']){
const g=game();g.run(`switchAge('${age}');startFlash()`);
for(let i=0;i<10;i++){
g.node('#flashAnswer').value=g.run('String(flashRun.question.answer)');g.run('submitFlash()');
assert.equal(g.run('state.tradingTickets'),i===9?1:0);
if(i<9){assert.equal(g.run('flashRun.correct'),i+1);assert.ok(g.run('flashRun.deadline-Date.now()')>14900);}
}
g.run('submitFlash()');assert.equal(g.run('state.tradingTickets'),1);
assert.equal(g.run('state.crystals'),0);assert.equal(g.run('state.solved.length'),0);
assert.equal(g.run('JSON.parse(localStorage.getItem(KEY)).tradingTickets'),1);
}
});
test('wrong, invalid, or timed-out answers end the streak and retries start at zero',()=>{
const g=game();
for(const answer of ['999999','not a number','']){
g.run('startFlash()');g.node('#flashAnswer').value=g.run('String(flashRun.question.answer)');g.run('submitFlash()');
g.node('#flashAnswer').value=answer;g.run('submitFlash()');assert.equal(g.run('flashRun'),null);assert.equal(g.run('state.tradingTickets'),0);
g.run('startFlash()');assert.equal(g.run('flashRun.correct'),0);
}
g.node('#flashAnswer').value=g.run('String(flashRun.question.answer)');g.run('flashRun.deadline=Date.now()-1;submitFlash()');assert.equal(g.run('flashRun'),null);assert.equal(g.run('state.tradingTickets'),0);
g.run('startFlash();flashRun.deadline=Date.now()-1;updateFlashClock()');assert.equal(g.run('flashRun'),null);assert.match(g.node('#flashBody').innerHTML,/Time’s up/);
g.run("startFlash();switchAge('9-10')");assert.equal(g.run('flashRun'),null);assert.equal(g.run('state.tradingTickets'),0);
g.run('startFlash();cancelFlash();submitFlash()');assert.equal(g.run('state.tradingTickets'),0);
});
test('trade selector only offers the same tier and mythic has no alternative swap',()=>{
const g=game({solved:[],upgrades:[],earnedCrystals:1450});g.run('state.tradingTickets=1');
g.node('#tradeGive').value='0';g.run('updateTradeOptions()');assert.match(g.node('#tradeReceive').innerHTML,/nice-cube/);assert.doesNotMatch(g.node('#tradeReceive').innerHTML,/gold-cube|gummy-bear/);
g.node('#tradeGive').value='28';g.run('updateTradeOptions()');assert.equal(g.node('#tradeReceive').innerHTML,'');assert.equal(g.node('#tradeSubmit').disabled,true);
});

test('left icon rail toggles nonmodal panels and preserves map actions',()=>{
const g=game();g.node('#settingsBtn').onclick();assert.equal(g.run('activeMapPanel'),'settingsPanel');assert.equal(g.node('#settingsPanel').hidden,false);
g.node('#upgradesBtn').onclick();assert.equal(g.node('#settingsPanel').hidden,true);assert.equal(g.node('#upgradesPanel').hidden,false);
g.node('#upgradesBtn').onclick();assert.equal(g.node('#upgradesPanel').hidden,true);assert.equal(g.run('activeMapPanel'),null);
g.run('toggleSubmenu("water");state.crystals=50;buyFerryTicket()');assert.equal(g.run('activeMapPanel'),null);assert.equal(g.run('activeSubmenu'),'water');assert.equal(g.run('state.ferryTicket'),true);
g.node('#mapDockFishing').onclick();assert.equal(g.node('#waterSubmenu').hidden,true);assert.equal(g.run('fishingActive'),true);
const html=fs.readFileSync('dist/index.html','utf8');assert.match(html,/map-icon-rail/);assert.doesNotMatch(html,/id="islandMenu"/);assert.doesNotMatch(html,/<dialog id="(?:journal|stash|ferry|welcome)"/);
});

test('pixel icon groups expand submenus and hand off to map controls',()=>{
const g=game();g.node('#exploreMenuBtn').onclick();assert.equal(g.run('activeSubmenu'),'explore');assert.equal(g.node('#exploreSubmenu').hidden,false);
g.node('#waterMenuBtn').onclick();assert.equal(g.node('#exploreSubmenu').hidden,true);assert.equal(g.node('#waterSubmenu').hidden,false);
g.node('#waterMenuBtn').onclick();assert.equal(g.node('#waterSubmenu').hidden,true);assert.equal(g.run('activeSubmenu'),null);
g.node('#settingsMenuBtn').onclick();g.node('#settingsBtn').onclick();assert.equal(g.node('#settingsSubmenu').hidden,true);assert.equal(g.node('#settingsPanel').hidden,false);
g.node('#waterMenuBtn').onclick();assert.equal(g.node('#settingsPanel').hidden,true);g.node('#mapDockFishing').onclick();assert.equal(g.run('activeSubmenu'),null);assert.equal(g.run('fishingActive'),true);
g.node('#soundBtn').onclick();assert.match(g.node('#soundBtn').innerHTML,/<svg/);assert.match(g.node('#soundBtn').innerHTML,/Sound on/);
const html=fs.readFileSync('dist/index.html','utf8');assert.match(html,/shape-rendering="crispEdges"/);assert.match(html,/class="submenu-action"/);
});

test('every island shoreline supports the shared dive without a boat or sponsorship',()=>{
const g=game();g.run('state.ferryTicket=true');
for(let island=0;island<5;island++){
g.run(`swimming=false;diveAnimation=null;{
const poly=islandPolys[${island}],center=locations[${island}];let found=false;
for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,len=Math.hypot(center.x-x,center.y-y);player.x=x+(center.x-x)/len*3;player.y=y+(center.y-y)/len*3;if(shoreDiveTarget()){found=true;break;}}
if(!found)throw Error('No shoreline for island ${island}');
}updateWaterControls()`);
assert.equal(g.node('#mapDive').hidden,!g.run('!!walkableTimberAt(player.x,player.y)'));
g.node('#mapDive').onclick();assert.equal(g.run('swimming'),true);assert.equal(g.run('diveAnimation.elapsed'),0);
const start=g.run('({x:player.x,y:player.y})');g.run('advanceSwimming(350);draw()');assert.notEqual(g.run('player.x===diveAnimation.to.x&&player.y===diveAnimation.to.y'),true);
g.run('advanceSwimming(350);draw()');assert.equal(g.run('diveAnimation'),null);assert.equal(g.run('islandPolys.some(p=>inside(player.x,player.y,p))'),false);
assert.equal(g.run('sponsored()'),false);g.run('boardOwnBoat()');assert.equal(g.run('boating'),false);assert.equal(g.node('#mapBoatBoard').hidden,true);
g.run(`player.x=${start.x};player.y=${start.y};advanceSwimming(0)`);assert.equal(g.run('swimming'),false);
}
});
test('walking off shore dives automatically while inland obstacles do not',()=>{
const g=game();
g.run('player.x=230;player.y=176;moveExplorer(2,0)');assert.equal(g.run('swimming'),false);assert.equal(g.run('player.x'),232);
g.run('player.x=186;player.y=120;moveExplorer(3,0)');assert.equal(g.run('swimming'),false);assert.equal(g.run('player.x'),186);
g.run('diveFromIsland()');assert.equal(g.run('swimming'),false);
g.run(`{
let found=false;
for(let y=60;y<270&&!found;y+=2)for(let x=65;x<330&&!found;x+=2){if(canWalk(x,y)&&!islandPolys.some(p=>inside(x+3,y,p))&&!canWalk(x+3,y)){player.x=x;player.y=y;found=true;}}
if(!found)throw Error('No east-facing shoreline found');
}moveExplorer(3,0)`);
assert.equal(g.run('swimming'),true);assert.equal(g.run('diveAnimation.elapsed'),0);
g.run('advanceSwimming(700)');assert.equal(g.run('canWalk(740,483)'),true);
g.run('save()');const restored=game(g.run('JSON.parse(localStorage.getItem(KEY))'));assert.equal(restored.run('canWalk(player.x,player.y)'),true);
g.run('returnBoat()');assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});

test('casting unfurls a curved line, lands exactly on aim, and waits for the full flight',()=>{
const g=game();g.run('state.crystals=5;openFishing();buyRod();{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);}');
assert.equal(g.run('pendingCast.lure'),false);g.run('advanceFishing(200);draw()');assert.equal(g.run('totalCatches()'),0);assert.equal(g.run('pendingCast!==null'),true);
assert.equal(g.run('fishingCastPose(pendingCast).line.length'),33);
g.run('advanceFishing(250);draw()');assert.equal(g.run('fishingCastPose(pendingCast).line.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))'),true);
const pose=g.run('fishingCastPose({...pendingCast,elapsed:FISH_CAST_DURATION})');assert.ok(Math.abs(pose.bait.x-g.run('pendingCast.x'))<.00001);assert.ok(Math.abs(pose.bait.y-g.run('pendingCast.y'))<.00001);
g.run('advanceFishing(FISH_CAST_DURATION-450)');assert.equal(g.run('totalCatches()'),0);assert.equal(g.run('!!hookedFish'),true);g.run('for(let r=0;r<6;r++){reelFishing();advanceFishing(180);}');assert.equal(g.run('totalCatches()'),1);g.run('advanceFishing(1000)');assert.equal(g.run('fishingSplash'),null);
});
test('fish swim smoothly and only surface intermittently with bait or automatic lures',()=>{
const g=game();g.run('openFishing()');
for(const lure of [false,true]){
g.run(`state.fishingLure=${lure}`);
assert.equal(g.run('fishingTargets(800).some(f=>f.surface>0)'),true);
assert.equal(g.run('fishingTargets(4000)[0].surface'),0);assert.equal(g.run('fishingTargets(4000)[0].nearSurface'),false);
for(const time of [0,500,1500,3000,6500,9000])g.run(`fishingTime=${time};draw()`);
assert.equal(g.run('fishingTargets().every(f=>Math.abs(f.tail)<=1&&f.surface>=0&&f.surface<=1)'),true);
}
g.run('state.fishingLure=true;state.crystals=5;buyRod();castFishing(10,40)');assert.equal(g.run('pendingCast.lure'),true);
});


test('named profiles preserve legacy progress and isolate progress across profiles and both ages',()=>{
const g=game({solved:[0,1],upgrades:['cottage'],crystals:35,earnedCrystals:50,tradingTickets:2,catches:{shark:3}});
g.node('#profileName').value='Alex';g.node('#characterChoice').value='boy';g.run('editProfile()');
assert.equal(g.run('currentProfile().name'),'Alex');assert.equal(g.run('state.crystals'),35);
g.run("switchAge('9-10');state.crystals=20;state.earnedCrystals=20;save();switchAge('11-12')");
g.node('#profileName').value='Maya';g.node('#characterChoice').value='girl';g.run('createProfile()');
assert.equal(g.run('currentProfile().name'),'Maya');assert.equal(g.run('currentProfile().character'),'girl');assert.equal(g.run('state.crystals'),0);
assert.equal(g.run('state.tradingTickets'),0);assert.equal(g.run('state.catches.shark'),0);assert.equal(g.run('state.squishyInventory.length'),0);
g.run('state.crystals=100;state.earnedCrystals=100;state.tradingTickets=4;update()');
g.run("switchAge('9-10');state.crystals=10;save();switchProfile('legacy')");
assert.equal(g.run('ageLevel'),'11-12');assert.equal(g.run('state.crystals'),35);assert.equal(g.run('state.tradingTickets'),2);assert.equal(g.run('state.upgrades[0]'),'cottage');assert.equal(g.run('state.squishyInventory[0]'),'gummy-bear');
assert.equal(g.run('currentProfile().character'),'boy');
g.run("switchAge('9-10')");assert.equal(g.run('state.crystals'),20);
g.run("switchProfile('p1')");assert.equal(g.run('ageLevel'),'9-10');assert.equal(g.run('state.crystals'),10);
g.run("switchAge('11-12')");assert.equal(g.run('state.crystals'),100);assert.equal(g.run('state.tradingTickets'),4);
const restored=game(null,g.snapshot());assert.equal(restored.run('currentProfile().name'),'Maya');assert.equal(restored.run('currentProfile().character'),'girl');assert.equal(restored.run('state.crystals'),100);assert.equal(restored.run('ageLevel'),'11-12');
restored.run("switchProfile('legacy')");assert.equal(restored.run('state.crystals'),20);assert.equal(restored.run('ageLevel'),'9-10');
});
test('profile names are unique, safely displayed, and renaming keeps the same save',()=>{
const g=game();g.node('#profileName').value='  Sam  ';g.node('#characterChoice').value='girl';g.run('editProfile()');
assert.equal(g.run('currentProfile().name'),'Sam');assert.equal(g.run('currentProfile().character'),'girl');
g.run('state.crystals=55;save()');
for(const name of ['sam','  SAM  ','','x'.repeat(25)]){g.node('#profileName').value=name;g.run('createProfile()');assert.equal(g.run('profiles.length'),1);}
g.node('#profileName').value='<A & B>';g.run('editProfile()');assert.equal(g.run('state.crystals'),55);assert.equal(g.run('profileId'),'legacy');
assert.match(g.node('#profileSelect').innerHTML,/&lt;A &amp; B&gt;/);assert.doesNotMatch(g.node('#profileSelect').innerHTML,/<A/);
assert.equal(g.node('#profileBadge').textContent,'<A & B>');
const restored=game(null,g.snapshot());assert.equal(restored.run('currentProfile().name'),'<A & B>');assert.equal(restored.run('state.crystals'),55);
});
test('character preview remains a draft until saved and both characters render on land and in water',()=>{
const g=game();g.node('#characterChoice').value='girl';g.node('#characterChoice').onchange();assert.equal(g.run('currentProfile().character'),'boy');assert.match(g.node('#characterPreview').innerHTML,/Girl explorer preview/);
g.node('#profileName').value='Zoe';g.run('editProfile()');assert.equal(g.run('currentProfile().character'),'girl');
g.run('draw();swimming=true;player.x=430;player.y=310;draw();diveAnimation={elapsed:200,from:{x:430,y:310},to:{x:454,y:320}};draw()');
g.run('swimming=false;diveAnimation=null');g.node('#characterChoice').value='boy';g.run('editProfile();draw()');assert.equal(g.run('currentProfile().character'),'boy');assert.match(g.node('#characterPreview').innerHTML,/Boy explorer preview/);
});
test('profile switches cancel flash streaks, fishing, and swimming; reset affects only the active profile',()=>{
const g=game();g.run('state.crystals=80;state.earnedCrystals=100;save()');g.node('#profileName').value='New player';g.run('createProfile()');
g.run('state.crystals=20;startFlash();switchProfile("legacy")');assert.equal(g.run('flashRun'),null);assert.equal(g.node('#flash').open,false);assert.equal(g.run('state.crystals'),80);
g.run('openFishing();switchProfile("p1")');assert.equal(g.run('fishingActive'),false);assert.equal(g.run('state.crystals'),20);
g.node('#resetBtn').onclick();assert.equal(g.node('#resetConfirm').open,true);g.node('#confirmReset').onclick();assert.equal(g.run('state.crystals'),0);assert.equal(g.run('currentProfile().name'),'New player');
g.run('switchProfile("legacy")');assert.equal(g.run('state.crystals'),80);assert.equal(g.run('state.squishyInventory.length'),2);
g.run('state.crystals=100;buyFerryTicket();boardFerry()');assert.equal(g.run('activeVessel'),'ferry');assert.equal(g.run('boating'),true);
g.run('switchProfile("p1")');assert.equal(g.run('profileId'),'p1');assert.equal(g.run('boating'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});

test('swimming close to a surfaced shark latches automatically, speeds up, and leaves a trailing wake',()=>{
const g=game();g.run('swimming=true;player.x=430;player.y=310;sharkFins=[{x:442,y:310,vx:.02,vy:0,age:500,duration:4000}];advanceSwimming(0)');
assert.equal(g.run('sharkRide!==null'),true);assert.equal(g.run('sharkFins.length'),0);assert.equal(g.node('#mapSharkExit').hidden,false);assert.match(g.node('#waterControls').textContent,/SHARK RIDE/);
const start=g.run('player.x');g.run('advanceSwimming(200);draw()');assert.ok(g.run('player.x')-start>.065*200);assert.ok(g.run('player.x')-start<.11*200);
assert.ok(g.run('sharkWake.length')>0);assert.equal(g.run('sharkWake.every(w=>w.x<player.x&&Math.abs(w.y-player.y)<.001)'),true);
g.run('advanceSwimming(4500);draw()');assert.equal(g.run('sharkRide!==null'),true);assert.equal(g.run('sharkWater(player.x,player.y)'),true);
assert.equal(g.run('sharkWake.every(w=>w.age<900)&&sharkWake.length<=32'),true);
});
test('sharks dive under every bridge in either direction without dismounting',()=>{
const g=game();g.run('state.upgrades=["bridge"];nextSharkFin=1e9;nextLochDragon=1e9');
const bridges=JSON.parse(g.run('JSON.stringify([...crossings,woodlandBridge])'));
for(const kind of [undefined,'marlin','dragon'])for(const [index,b] of bridges.entries())for(const direction of [-1,1]){
const horizontal=b.w>b.h,heading=horizontal?direction*Math.PI/2:(direction>0?0:Math.PI);
const distance=(horizontal?b.h:b.w)+144;
const x=horizontal?b.x+b.w/2:(direction>0?b.x-72:b.x+b.w+72);
const y=horizontal?(direction>0?b.y-72:b.y+b.h+72):b.y+b.h/2;
g.run(`state.upgrades=${index===bridges.length-1?'["bridge"]':'[]'};swimming=true;shoreRecovery=null;keys.clear();player.x=${x};player.y=${y};sharkRide={kind:${JSON.stringify(kind)},x:player.x,y:player.y,heading:${heading},distance:0,phase:0,diveElapsed:0}`);
let passedUnder=false;
for(let step=0;step<Math.ceil(distance/(.095*16));step++){
g.run('advanceSwimming(16)');assert.equal(g.run('!!sharkRide&&!sharkRide.landing'),true,`bridge ${index}, direction ${direction}`);assert.equal(g.run('swimming'),true);
if(g.run('underSharkBridge(player.x,player.y)')){passedUnder=true;assert.equal(g.run('sharkDiveDepth()'),1);g.run('draw()');}
}
assert.equal(passedUnder,true);assert.equal(g.run('shoreRecovery'),null);
assert.ok(g.run('sharkDiveDepth()')<.01);
}
});
test('bridge timber hides the snorkel overhead and restored bridge detection needs its upgrade',()=>{
const g=game();g.run('const bridge=crossings[0];swimming=true;player.x=bridge.x+bridge.w/2;player.y=bridge.y+bridge.h/2;sharkRide={x:player.x,y:player.y,heading:Math.PI/2,phase:0,diveElapsed:0};const originalSnorkel=swimSnorkel;let snorkels=0;swimSnorkel=(...args)=>{snorkels++;originalSnorkel(...args)};drawSharkRide()');
assert.equal(g.run('snorkels'),0);assert.equal(g.run('sharkDiveDepth()'),1);
assert.equal(g.run('underSharkBridge(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),false);
g.run('state.upgrades=["bridge"]');assert.equal(g.run('underSharkBridge(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),true);
});

test('shark and marlin submerge and resurface head first in every heading',()=>{
const g=game();
for(const x of [-35,-15,0,15,25]){
assert.equal(g.run(`sharkSegmentOpacity(${x},0)`),1);assert.equal(g.run(`sharkSegmentOpacity(${x},1)`),0);
}
assert.ok(g.run('sharkSegmentOpacity(-30,.5)>sharkSegmentOpacity(20,.5)'));
assert.ok(g.run('sharkSegmentOpacity(20,.5,true)>sharkSegmentOpacity(-30,.5,true)'));
for(const depth of [0,1])for(const x of [-35,0,25])assert.equal(g.run(`sharkSegmentOpacity(${x},${depth},true)`),1-depth);
for(const x of [-30,0,20])assert.ok(g.run(`sharkSegmentOpacity(${x},.3)>=sharkSegmentOpacity(${x},.6)`));
g.run('swimming=true;player.x=600;player.y=310;sharkRide={x:600,y:310,heading:0,phase:0,diveElapsed:5400};const originalBody=drawSeaFishBody;let slices=[];drawSeaFishBody=(x,y,heading,phase,opacity,kind)=>{slices.push(opacity);originalBody(x,y,heading,phase,opacity,kind)}');
for(const kind of ['shark','marlin'])for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
g.run(`sharkRide.kind='${kind}';sharkRide.heading=${heading};sharkRide.diveElapsed=5400;slices=[];drawSharkRide()`);
const diving=g.run('JSON.stringify(slices)');assert.ok(g.run('slices.length>1&&slices.some(a=>a>0&&a<1)'));
g.run('sharkRide.diveElapsed=8000;slices=[];drawSharkRide()');assert.notEqual(g.run('JSON.stringify(slices)'),diving);
assert.ok(g.run('slices.length>1&&slices[0]<slices[slices.length-1]'));
g.run('sharkRide.diveElapsed=5400;sharkRide.resurfacing=true;slices=[];drawSharkRide()');
assert.ok(g.run('slices.length>1&&slices[0]<slices[slices.length-1]'));
g.run('sharkRide.resurfacing=false');
}
});
test('shark dives ease underwater periodically and resurface with only the snorkel visible at depth',()=>{
const g=game();
assert.equal(g.run('sharkDiveDepth()'),0);
for(const [elapsed,depth] of [[0,0],[5000,0],[5400,.5],[5800,1],[7000,1],[7600,1],[8000,.5],[8400,0],[10000,0],[15400,.5]]){
assert.equal(g.run(`sharkDiveDepth({diveElapsed:${elapsed}})`),depth);
}
g.run(`swimming=true;player.x=600;player.y=310;sharkFins=[{x:605,y:310,vx:.02,vy:0,age:500,duration:4000}];latchShark();
const originalCharacter=character,originalSnorkel=swimSnorkel;let riderDraws=0,snorkelDraws=0;
character=(...args)=>{riderDraws++;originalCharacter(...args)};swimSnorkel=(...args)=>{snorkelDraws++;originalSnorkel(...args)};
sharkRide.diveElapsed=6500;drawSharkRide()`);
assert.equal(g.run('riderDraws'),0);assert.equal(g.run('snorkelDraws'),1);
const start=g.run('player.x');g.run('keys.add("down");advanceSwimming(100)');assert.ok(g.run('player.x')>start);assert.ok(g.run('sharkRide.heading')>0);assert.equal(g.run('sharkDiveDepth()'),1);
g.run('sharkRide.diveElapsed=8300;advanceSwimming(100);drawSharkRide()');assert.equal(g.run('sharkDiveDepth()'),0);assert.equal(g.run('riderDraws'),1);assert.equal(g.run('snorkelDraws'),2);
g.run('dismountShark()');assert.equal(g.run('sharkDiveDepth()'),0);
});
test('descending riders leave body wakes and submerged riders trail a smaller snorkel wake',()=>{
const g=game();g.run(`swimming=true;player.x=600;player.y=310;sharkFins=[{x:605,y:310,vx:.02,vy:0,age:500,duration:4000}];latchShark();sharkRide.diveElapsed=5300;advanceSwimming(100);draw()`);
assert.ok(g.run('sharkRide.surfaceWake.some(w=>w.kind==="body")'));
assert.ok(g.run('sharkRide.surfaceWake.some(w=>w.kind==="snorkel")'));
const origin=g.run('({x:sharkRide.surfaceWake[0].x,y:sharkRide.surfaceWake[0].y})');
g.run('sharkRide.diveElapsed=6400;advanceSwimming(100);draw()');
assert.equal(g.run('sharkDiveDepth()'),1);
assert.equal(g.run('sharkRide.surfaceWake[0].x'),origin.x);assert.equal(g.run('sharkRide.surfaceWake[0].y'),origin.y);
assert.equal(g.run('sharkRide.surfaceWake.at(-1).kind'),'snorkel');assert.equal(g.run('sharkRide.surfaceWake.at(-1).y'),g.run('player.y-1'));
g.run('sharkRide.diveElapsed=6400;advanceSwimming(1100);draw()');assert.equal(g.run('sharkRide.surfaceWake.some(w=>w.kind==="body")'),false);
assert.ok(g.run('sharkRide.surfaceWake.length>0&&sharkRide.surfaceWake.length<=64&&sharkRide.surfaceWake.every(w=>w.age<1100)'));
g.run('dismountShark();draw()');assert.equal(g.run('sharkRide'),null);
});
test('walking and swimming face all four directions and keep their view when stopped',()=>{
const g=game();
for(const swimming of [false,true])for(const [dx,dy,facing] of [[0,-2,'up'],[0,2,'down'],[-2,0,'left'],[2,0,'right']]){
g.run(`swimming=${swimming};player.x=${swimming?430:230};player.y=${swimming?310:176};moveExplorer(${dx},${dy});draw()`);
assert.equal(g.run('player.facing'),facing);g.run('moveExplorer(0,0)');assert.equal(g.run('player.facing'),facing);
}
g.run('faceMovement(-1,0);faceMovement(-1,-1)');assert.equal(g.run('player.facing'),'left');
g.run('faceMovement(0,-1);faceMovement(1,-1)');assert.equal(g.run('player.facing'),'up');
});
test('front, back, and profile sprites have distinct faces for both characters',()=>{
const g=game();g.run('const originalRect=characterRect;let pixels=[];characterRect=(...args)=>{pixels.push(args);originalRect(...args)}');
for(const characterChoice of ['boy','girl'])for(const [facing,eyes] of [['up',0],['down',2],['left',1],['right',1]]){
g.run(`currentProfile().character='${characterChoice}';player.facing='${facing}';pixels=[];character(0,0)`);
assert.equal(g.run('pixels.filter(p=>p[4]==="#354744").length'),eyes,`${characterChoice} facing ${facing}`);
g.run('swimming=true;swimmerArt()');
}
});
test('boat riders follow movement and shark riders follow the shark heading',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();player.x=3000;player.y=1500;moveExplorer(-2,0);draw()');assert.equal(g.run('player.facing'),'left');
for(const [heading,facing] of [[0,'right'],[Math.PI/2,'down'],[Math.PI,'left'],[-Math.PI/2,'up']]){
g.run(`boating=false;swimming=true;player.x=600;player.y=310;sharkRide={x:600,y:310,heading:${heading},distance:0,phase:0,diveElapsed:0};advanceSwimming(16);draw()`);
assert.equal(g.run('player.facing'),facing);
}
});
test('characters have no hats in water, on land, or in profile previews',()=>{
const g=game();g.run('const originalRect=rect;let pixels=[];rect=(...args)=>{pixels.push(args);originalRect(...args)}');
for(const choice of ['boy','girl']){
g.run(`currentProfile().character='${choice}';swimming=true`);
for(const facing of ['up','down','left','right'])for(const drawing of ['character(0,0)','swimmerArt()','rollingCharacter(0,0,1,.8)','divingCharacter(0,0,1)']){
g.run(`player.facing='${facing}';pixels=[];${drawing}`);assert.equal(g.run('pixels.some(p=>["#b9a0ce","#dfb568","#a87a49"].includes(p[4]))'),false);
}
g.run('swimming=false;pixels=[];character(0,0);renderCharacterPreview(currentProfile().character)');assert.equal(g.run('pixels.some(p=>["#b9a0ce","#dfb568","#a87a49"].includes(p[4]))'),false);assert.doesNotMatch(g.node('#characterPreview').innerHTML,/#b9a0ce|#dfb568/);
}
});
test('ordinary swimmers wear a snorkel with either character choice',()=>{
const g=game();g.run('const originalSnorkel=swimSnorkel;let snorkelDraws=0;swimSnorkel=(...args)=>{snorkelDraws++;originalSnorkel(...args)};swimming=true;player.x=430;player.y=310;swimmerArt()');
assert.equal(g.run('snorkelDraws'),1);
g.node('#characterChoice').value='girl';g.run('editProfile();swimming=true;snorkelDraws=0;swimmerArt()');assert.equal(g.run('snorkelDraws'),1);
});
test('sharks can be steered, stay in water, and allow cavern access without a pass',()=>{
const g=game();g.run('swimming=true;player.x=600;player.y=310;sharkFins=[{x:605,y:310,vx:.02,vy:0,age:500,duration:4000}];latchShark();keys.add("down");advanceSwimming(100)');assert.ok(g.run('player.y')>310);assert.ok(g.run('player.x')>600);assert.ok(g.run('sharkRide.heading')>0&&g.run('sharkRide.heading')<Math.PI/2);
g.run('keys.clear();player.x=20;player.y=20;sharkRide.heading=Math.PI;advanceSwimming(100)');assert.equal(g.run('sharkWater(player.x,player.y)'),true);
g.run('player.x=740;player.y=325;keys.add("down")');
for(let i=0;i<150;i++){g.run('advanceSwimming(40)');assert.equal(g.run('sharkWater(player.x,player.y)'),true);}
assert.equal(g.run('canWalk(740,483)'),true);g.run('save()');const restored=game(null,g.snapshot());assert.equal(restored.run('sharkRide'),null);assert.equal(restored.run('swimming'),false);assert.equal(restored.run('canWalk(player.x,player.y)'),true);
});
test('hop off returns to swimming without immediately latching again',()=>{
const g=game();g.run('swimming=true;player.x=430;player.y=310;sharkFins=[{x:435,y:310,vx:.02,vy:0,age:500,duration:4000}];latchShark();advanceSwimming(100)');
g.node('#mapSharkExit').onclick();assert.equal(g.run('sharkRide'),null);assert.equal(g.run('swimming'),true);assert.equal(g.run('sharkWake.length'),0);assert.equal(g.node('#mapSharkExit').hidden,true);
g.run('advanceSwimming(200)');assert.equal(g.run('sharkRide'),null);
g.run('sharkLatchCooldown=0;sharkFins=[{x:player.x+5,y:player.y,vx:.02,vy:0,age:500,duration:4000}];advanceSwimming(0)');assert.equal(g.run('sharkRide!==null'),true);
g.run('returnBoat()');assert.equal(g.run('sharkRide'),null);assert.equal(g.run('sharkWake.length'),0);assert.equal(g.run('swimming'),false);
});
test('shark rides require swimming and end cleanly on profile, age, or boat changes',()=>{
const g=game();const shark='sharkFins=[{x:player.x+5,y:player.y,vx:.02,vy:0,age:500,duration:4000}]';
g.run(`${shark};latchShark()`);assert.equal(g.run('sharkRide'),null);
g.run(`swimming=true;player.x=430;player.y=310;${shark};diveAnimation={elapsed:0,from:{x:430,y:310},to:{x:454,y:320}};latchShark()`);assert.equal(g.run('sharkRide'),null);
g.run('diveAnimation=null;latchShark();advanceSwimming(100)');assert.equal(g.run('sharkRide!==null'),true);
g.node('#profileName').value='Shark explorer';g.run('createProfile()');assert.equal(g.run('sharkRide'),null);assert.equal(g.run('sharkWake.length'),0);
g.run(`swimming=true;player.x=430;player.y=310;${shark};latchShark();switchAge('9-10')`);assert.equal(g.run('sharkRide'),null);
g.run(`state.catches={barracuda:5};swimming=true;player.x=boatPosition.x;player.y=boatPosition.y;${shark};latchShark();boardOwnBoat()`);assert.equal(g.run('sharkRide'),null);assert.equal(g.run('boating'),true);
});

test('reset confirmation preserves progress when cancelled',()=>{
const g=game();g.run('state.crystals=35;state.earnedCrystals=50;state.solved=[0]');
g.node('#resetBtn').onclick();assert.equal(g.node('#resetConfirm').open,true);
assert.equal(g.run('state.crystals'),35);g.node('#cancelReset').onclick();
assert.equal(g.node('#resetConfirm').open,false);g.node('#confirmReset').onclick();
assert.equal(g.run('state.crystals'),35);assert.equal(g.run('state.solved.length'),1);
});

test('education help opens a complete 12 by 12 multiplication reference',()=>{
const g=game();g.node('#educationMenuBtn').onclick();
assert.equal(g.run('activeSubmenu'),'education');assert.equal(g.node('#educationSubmenu').hidden,false);
g.node('#timesTablesBtn').onclick();assert.equal(g.run('activeSubmenu'),null);
assert.equal(g.node('#educationSubmenu').hidden,true);assert.equal(g.node('#timesTables').open,true);
const html=g.node('#timesTableGrid').innerHTML;
const products=[...html.matchAll(/<td>(\d+)<\/td>/g)].map(match=>Number(match[1]));
assert.equal(products.length,144);
for(let row=1;row<=12;row++)for(let col=1;col<=12;col++)assert.equal(products[(row-1)*12+col-1],row*col);
assert.equal((html.match(/scope="col"/g)||[]).length,13);assert.equal((html.match(/scope="row"/g)||[]).length,12);
g.run("closeSurface('timesTables')");assert.equal(g.node('#timesTables').open,false);
g.node('#educationMenuBtn').onclick();g.node('#settingsMenuBtn').onclick();assert.equal(g.node('#educationSubmenu').hidden,true);
});

test('shark dives offshore before the rider rolls onto walkable land',()=>{
const g=game();
g.run(`swimming=true;player.y=176;
const shoreX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));
player.x=shoreX-28;sharkFins=[{x:player.x+2,y:176,vx:.02,vy:0,age:500,duration:4000}];latchShark();advanceSwimming(16)`);
assert.equal(g.run('!!sharkRide.landing'),true);
assert.equal(g.run('sharkWater(sharkRide.x+Math.cos(sharkRide.heading)*25,sharkRide.y+Math.sin(sharkRide.heading)*25)'),true);
const sharkX=g.run('sharkRide.x'),start=g.run('player.x');
assert.ok(g.run('Math.hypot(sharkRide.landing.to.x-sharkRide.landing.from.x,sharkRide.landing.to.y-sharkRide.landing.from.y)')<=36);
assert.ok(g.run('sharkRide.landing.to.x-shoreX')<=6);
g.run('advanceSwimming(16);draw()');assert.ok(g.run('player.x')>start);assert.ok(g.run('sharkRide.x')>sharkX);
g.run('advanceSwimming(200);draw()');assert.ok(g.run('player.x')>start);
assert.equal(g.node('#mapSharkExit').hidden,true);
g.run('dismountShark()');assert.equal(g.run('!!sharkRide.landing'),true);
g.run('advanceSwimming(500);draw()');assert.equal(g.run('sharkRide'),null);assert.equal(g.run('swimming'),false);
assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('sharkWake.length'),0);
const restored=game(null,g.snapshot());assert.equal(restored.run('player.x'),g.run('player.x'));
});

test('swimmers reach for the shoreline from offshore before their body moves onto land',()=>{
const g=game();
g.run(`const xs=Array.from({length:400},(_,i)=>i).filter(x=>inside(x,176,mainPoly));
const ys=Array.from({length:300},(_,i)=>i).filter(y=>inside(280,y,mainPoly));
const approaches=[{x:xs[0]-11,y:176,dx:1,dy:0},{x:xs.at(-1)+11,y:176,dx:-1,dy:0},{x:280,y:ys[0]-11,dx:0,dy:1},{x:280,y:ys.at(-1)+11,dx:0,dy:-1}];`);
for(let i=0;i<4;i++){
g.run(`shoreClimb=null;swimming=true;player.x=approaches[${i}].x;player.y=approaches[${i}].y;moveExplorer(approaches[${i}].dx,approaches[${i}].dy)`);
assert.equal(g.run('!!shoreClimb'),true);assert.equal(g.run('inside(player.x,player.y,mainPoly)'),false);
assert.ok(g.run('Math.hypot(shoreClimb.edge.x-player.x,shoreClimb.edge.y-player.y)>=10'));
const start=g.run('JSON.stringify([player.x,player.y])');
g.run('advanceSwimming(150);draw()');assert.equal(g.run('JSON.stringify([player.x,player.y])'),start);
assert.equal(g.run('inside(shoreClimb.edge.x,shoreClimb.edge.y,mainPoly)'),true);
g.run('advanceSwimming(250);draw()');assert.notEqual(g.run('JSON.stringify([player.x,player.y])'),start);
g.run('advanceSwimming(250);draw()');assert.equal(g.run('shoreClimb'),null);assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
}
g.run('swimming=true;player.x=740;player.y=325;moveExplorer(0,1)');assert.equal(g.run('!!shoreClimb'),true);
});
test('swimming onto shore pulls the explorer up before walking resumes',()=>{
const g=game();g.run(`swimming=true;player.y=176;
const beachX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));player.x=beachX-1;moveExplorer(2,0)`);
assert.equal(g.run('!!shoreClimb'),true);assert.equal(g.run('swimming'),true);assert.equal(g.run('sharkRide'),null);
const start=g.run('player.x');g.run('moveExplorer(20,0)');assert.equal(g.run('player.x'),start);
for(const elapsed of [100,150,150])g.run(`advanceSwimming(${elapsed});draw()`);
assert.ok(g.run('player.x')>start);assert.equal(g.run('!!shoreClimb'),true);
g.run('advanceSwimming(250);draw()');assert.equal(g.run('shoreClimb'),null);assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('swimming=true;player.x=beachX-1;moveExplorer(2,0);switchAge("9-10")');assert.equal(g.run('shoreClimb'),null);
});

test('water entries randomly choose a stable roll, backflip, or dive and finish swimming',()=>{
const g=game();
for(const [random,style] of [[0,'roll'],[.5,'backflip'],[.999,'dive']]){
g.run(`Math.random=()=>${random};player.x=430;player.y=310;startDive({x:454,y:320})`);
assert.equal(g.run('diveAnimation.style'),style);
for(const elapsed of [0,80,200,350,430,500,699]){
g.run(`diveAnimation.elapsed=${elapsed};draw()`);
assert.equal(g.run('diveAnimation.style'),style);
}
g.run('advanceSwimming(1)');
assert.equal(g.run('diveAnimation'),null);assert.equal(g.run('swimming'),true);
assert.equal(g.run('player.x'),454);assert.equal(g.run('player.y'),320);
}
});

test('unused single-ride tickets persist on reload but confer no permanent ownership',()=>{
const g=game();g.run('state.crystals=75;buyFerryTicket()');assert.equal(g.run('state.crystals'),50);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.ferryTicket'),true);assert.equal(restored.run('currentProfile().ferryTicket'),undefined);
g.run("switchAge('9-10')");assert.equal(g.run('state.ferryTicket'),false);
g.run("switchAge('11-12')");assert.equal(g.run('state.ferryTicket'),true);
g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('state.ferryTicket'),false);
});

test('legacy permanent ferry passes are removed from every age level',()=>{
const g=game(null,{'skyseed-v1-9-10':JSON.stringify({solved:[],upgrades:[],ferryTicket:true})});
assert.equal(g.run('state.ferryTicket'),false);assert.equal(g.run('currentProfile().ferryTicket'),undefined);
g.run("switchAge('9-10')");assert.equal(g.run('state.ferryTicket'),false);
});

for(const level of ['5-6','7-8']){
test(`ages ${level} has 200 distinct, correct problems and rewards every answer`,()=>{
const g=game();g.run(`switchAge('${level}')`);
const bank=JSON.parse(g.run('JSON.stringify(questions.slice(0,100))'));
assert.equal(bank.length,100);assert.equal(new Set(bank.map(q=>q.q)).size,100);
const shapeSides={triangle:3,square:4,rectangle:4,circle:0,hexagon:6};
for(const q of bank){
assert.equal(q.kind,'guided');assert.equal(q.hint.length,3);assert.equal(q.steps.length,3);assert.ok(q.title&&q.explain);
const ns=(q.q.match(/\d+/g)||[]).map(Number);let expected;
switch(q.skill){
case 'Counting':expected=(q.visual.match(/●/g)||[]).length;break;
case 'Number order':expected=ns[0]+1;break;
case 'Addition within 10':case 'Addition within 100':case 'Time':case 'Reading data':expected=ns.reduce((a,b)=>a+b,0);break;
case 'Subtraction within 10':case 'Subtraction within 100':expected=ns[0]-ns[1];break;
case 'Comparing numbers':expected=Math.max(...ns);break;
case 'Shapes':expected=shapeSides[Object.keys(shapeSides).find(shape=>q.q.includes(shape))];break;
case 'Number bonds to 10':expected=10-ns[0];break;
case 'Number patterns':expected=ns[2]+(ns[1]-ns[0]);break;
case 'Place value':expected=ns.length===1?Math.floor(ns[0]/10):10*ns[0]+ns[1];break;
case 'Multiplication':expected=ns[0]*ns[1];break;
case 'Equal sharing':expected=ns[0]/ns[1];break;
case 'Money':expected=ns[1]-ns[0];break;
case 'Halves':expected=ns[0]/2;break;
case 'Quarters':expected=ns[0]/4;break;
case 'Perimeter':expected=2*(ns[0]+ns[1]);break;
default:assert.fail(`Unhandled skill ${q.skill}`);
}
assert.equal(q.answer,expected,q.q);assert.ok(Number.isInteger(q.answer)&&q.answer>=0);
}
assert.equal(g.run('new Set(locations.flatMap(l=>l.ids)).size'),200);
for(let i=0;i<200;i++){
g.run(`openQuestion(${i})`);g.node('#answer').value=g.run(`String(questions[${i}].answer)`);g.run('checkAnswer();checkAnswer()');
assert.equal(g.run('state.solved.length'),i+1);
}
assert.equal(g.run('state.crystals'),1000);assert.match(g.node('#challengeBody').innerHTML,/All 200 discoveries/);
});
}

test('four age brackets preserve independent progress while retired selected brackets upgrade on reload',()=>{
const g=game({solved:[0],upgrades:['cottage'],crystals:15});
for(const [index,level] of ['5-6','7-8','9-10'].entries()){
g.node('#ageLevel').onchange({target:{value:level}});assert.equal(g.run('ageLevel'),level);
assert.equal(g.run('state.solved.length'),0);g.run(`state.crystals=${25+index};state.solved=[${index+1}];save()`);
}
for(const [index,level] of ['5-6','7-8','9-10'].entries()){
g.run(`switchAge('${level}')`);assert.equal(g.run('state.crystals'),25+index);assert.equal(g.run('state.solved[0]'),index+1);
}
g.run("switchAge('11-12')");assert.equal(g.run('state.crystals'),15);assert.equal(g.run('state.upgrades[0]'),'cottage');
g.run("switchAge('5-6')");g.node('#profileName').value='Little explorer';g.run('createProfile()');
assert.equal(g.run('ageLevel'),'5-6');assert.equal(g.run('state.crystals'),0);
g.run("switchAge('7-8');state.crystals=45;save()");const restored=game(null,g.snapshot());
assert.equal(restored.run('ageLevel'),'9-10');assert.equal(restored.run('state.crystals'),0);
restored.run("switchProfile('legacy')");assert.equal(restored.run('ageLevel'),'9-10');assert.equal(restored.run('state.crystals'),27);
restored.run("switchAge('7-8')");assert.equal(restored.run('state.crystals'),26);
const html=fs.readFileSync('dist/index.html','utf8');
for(const level of ['5-6','7-8'])assert.ok(html.includes(`<option value="${level}" disabled>`));
for(const level of ['9-10','11-12'])assert.ok(html.includes(`<option value="${level}">`));
});

test('legacy younger age preferences upgrade without copying or deleting age progress',()=>{
for(const level of ['5-6','7-8']){
const younger=JSON.stringify({solved:[0,1],upgrades:['cottage'],crystals:35});
const g=game(null,{'skyseed-age':level,[`skyseed-v1-${level}`]:younger});
assert.equal(g.run('ageLevel'),'9-10');assert.equal(g.run('KEY'),'skyseed-v1-9-10');
assert.equal(g.run('questions===questionsByAge["9-10"]'),true);
assert.equal(g.node('#ageLevel').value,'9-10');
assert.equal(g.run('state.solved.length'),0);assert.equal(g.run('state.crystals'),0);
const snapshot=g.snapshot();
assert.equal(snapshot[`skyseed-v1-${level}`],younger);
assert.equal(JSON.parse(snapshot['skyseed-profiles-v1']).profiles[0].age,'9-10');
assert.equal(game(null,snapshot).run('ageLevel'),'9-10');
}
});

test('all saved profiles upgrade younger ages and preserve existing older progress on reload',()=>{
const profiles=['5-6','7-8','9-10','11-12'].map((age,i)=>({id:`p${i+1}`,name:`Player ${i+1}`,character:'girl',age}));
const stored={'skyseed-profiles-v1':JSON.stringify({active:'p1',profiles})};
for(const [i,p] of profiles.entries()){
stored[`skyseed-profile-${p.id}-${p.age}`]=JSON.stringify({solved:[i],upgrades:[],crystals:20+i});
if(i<2)stored[`skyseed-profile-${p.id}-9-10`]=JSON.stringify({solved:[10+i],upgrades:[],crystals:50+i});
}
const g=game(null,stored);
assert.equal(g.run('JSON.stringify(profiles.map(p=>p.age))'),JSON.stringify(['9-10','9-10','9-10','11-12']));
for(const [i,p] of profiles.entries()){
g.run(`switchProfile('${p.id}')`);
assert.equal(g.run('ageLevel'),i===3?'11-12':'9-10');
assert.equal(g.run('state.crystals'),i<2?50+i:20+i);
assert.equal(g.run('state.solved[0]'),i<2?10+i:i);
assert.equal(g.run('currentProfile().character'),'girl');
}
const snapshot=g.snapshot();
for(const p of profiles.slice(0,2))assert.equal(snapshot[`skyseed-profile-${p.id}-${p.age}`],stored[`skyseed-profile-${p.id}-${p.age}`]);
assert.deepEqual(JSON.parse(snapshot['skyseed-profiles-v1']).profiles.map(p=>p.age),['9-10','9-10','9-10','11-12']);
const restored=game(null,snapshot);restored.run("switchProfile('p1')");
assert.equal(restored.run('ageLevel'),'9-10');assert.equal(restored.run('state.crystals'),50);
});

test('new age brackets use suitable flash arithmetic and keep single-ride tickets separate',()=>{
const g=game();g.run('state.crystals=50;buyFerryTicket()');
for(const level of ['5-6','7-8']){
g.run(`switchAge('${level}')`);assert.equal(g.run('state.ferryTicket'),false);
for(let i=0;i<100;i++){
const q=JSON.parse(g.run('JSON.stringify(flashQuestion())'));const [left,op,right]=q.q.split(' '),a=Number(left),b=Number(right);
const expected=op==='+'?a+b:op==='−'?a-b:op==='×'?a*b:a/b;
assert.equal(q.answer,expected);assert.ok(q.answer>=0&&Number.isInteger(q.answer));
if(level==='5-6'){assert.ok(['+','−'].includes(op));assert.ok(a<=10&&b<=10&&q.answer<=10);}
else assert.ok(Math.max(a,b,q.answer)<=100);
}
}
});

test('early-age workbenches render counting pictures and shape references',()=>{
const g=game(null,null,true);
for(const level of ['5-6','7-8']){
g.run(`switchAge('${level}')`);
for(let i=0;i<200;i++){
g.run(`openQuestion(${i})`);assert.match(g.node('#workbench').innerHTML,/visual-result/);
if(g.run(`!!questions[${i}].visual`))assert.match(g.node('#workbench').innerHTML,/math-picture/);
}
}
});

test('Loch Ness encounters are disabled while swimming',()=>{
const g=game();g.run('player.x=430;player.y=310;swimming=true;Math.random=()=>0;nextLochDragon=0');
for(let i=0;i<10;i++)g.run('advanceLochDragon(60000)');
assert.equal(g.run('lochDragon'),null);
g.run('lochDragon={x:435,y:310,heading:0,age:1000,duration:18000};latchLochDragon()');
assert.equal(g.run('sharkRide'),null);
g.run('let monsterDraws=0;drawLochDragonBody=()=>monsterDraws++;drawLochDragon()');
assert.equal(g.run('monsterDraws'),0);
g.run('advanceSwimming(0);draw()');
assert.equal(g.run('lochDragon'),null);assert.equal(g.run('sharkRide'),null);
assert.doesNotMatch(g.node('#waterControls').textContent,/LOCH NESS MONSTER/);
});

test('idle swimmers tread with only their head and gear visible, then resume full strokes',()=>{
const g=game();g.run(`swimming=true;player.x=430;player.y=310;nextSharkFin=1e9;nextLochDragon=1e9;
const originalEllipse=ellipse,originalPolygon=polygon,originalSnorkel=swimSnorkel;let drawnColors=[],snorkels=0;
ellipse=(x,y,rx,ry,color)=>{drawnColors.push(color);originalEllipse(x,y,rx,ry,color)};
polygon=(points,color,dy)=>{drawnColors.push(color);originalPolygon(points,color,dy)};
swimSnorkel=(...args)=>{snorkels++;originalSnorkel(...args)};
drawSwimmingCharacter(player.x,player.y)`);
assert.equal(g.run('drawnColors.includes(characterColors().shirt)'),false);assert.equal(g.run('drawnColors.includes("#3e5555")'),false);assert.equal(g.run('drawnColors.includes("#f2c992")'),true);assert.equal(g.run('snorkels'),1);
for(let i=0;i<12;i++)g.run('moveExplorer(2.6,0);advanceSwimming(40)');
g.run('drawnColors=[];drawSwimmingCharacter(player.x,player.y)');assert.equal(g.run('drawnColors.includes(characterColors().shirt)'),true);assert.equal(g.run('drawnColors.includes("#3e5555")'),true);
const position=g.run('JSON.stringify([player.x,player.y])');g.run('advanceSwimming(1200);drawnColors=[];drawSwimmingCharacter(player.x,player.y)');
assert.equal(g.run('JSON.stringify([player.x,player.y])'),position);assert.equal(g.run('drawnColors.includes(characterColors().shirt)'),false);assert.equal(g.run('drawnColors.includes("#3e5555")'),false);assert.equal(g.run('drawnColors.includes("#f2c992")'),true);
g.run('moveExplorer(2.6,0);advanceSwimming(40);drawnColors=[];drawSwimmingCharacter(player.x,player.y)');assert.equal(g.run('drawnColors.includes(characterColors().shirt)'),true);
});

test('swimmer wake follows actual movement, preserves turns, and fades while resting',()=>{
const g=game();g.run('swimming=true;player.x=430;player.y=310;nextSharkFin=1e9;nextLochDragon=1e9');
for(let i=0;i<12;i++)g.run('advanceSwimming(40);moveExplorer(2.6,0)');
assert.ok(g.run('swimMotion.wake.length')>0);assert.ok(g.run('swimMotion.effort')>.5);
assert.equal(g.run('swimMotion.wake.every(w=>w.x<player.x&&Math.abs(w.y-310)<.001)'),true);
const original=JSON.parse(g.run('JSON.stringify(swimMotion.wake[0])'));
for(let i=0;i<6;i++)g.run('advanceSwimming(40);moveExplorer(0,2.6)');
assert.equal(g.run('swimMotion.wake[0].x'),original.x);assert.equal(g.run('swimMotion.wake[0].y'),original.y);
assert.ok(g.run('swimMotion.wake.some(w=>Math.abs(w.heading-Math.PI/2)<.001)'));
const phase=g.run('swimMotion.phase');g.run('draw();draw();draw()');assert.equal(g.run('swimMotion.phase'),phase);
g.run('advanceSwimming(1600);draw()');assert.equal(g.run('swimMotion.wake.length'),0);assert.ok(g.run('swimMotion.effort')<.01);
g.run('moveExplorer(2.6,0);moveExplorer(2.6,0)');assert.ok(g.run('swimMotion.wake.length')>0);
g.run('returnBoat()');assert.equal(g.run('swimMotion.wake.length'),0);
});

test('swimmer stroke and wake reset when mounting a sea creature or changing players',()=>{
const g=game();g.run('swimming=true;player.x=430;player.y=310;moveExplorer(10,0);advanceSwimMotion(40)');
assert.ok(g.run('swimMotion.wake.length')>0);
g.run('sharkFins=[{x:player.x+2,y:player.y,vx:.02,vy:0,age:500,duration:4000}];latchShark();advanceSwimming(40)');
assert.equal(g.run('swimMotion.wake.length'),0);g.run('draw();dismountShark()');
g.node('#profileName').value='Swim friend';g.run('createProfile()');assert.equal(g.run('swimMotion.effort'),0);assert.equal(g.run('swimMotion.wake.length'),0);
});

test('bridge and dock entrances animate one step up and step down without blocking walking',()=>{
const g=game();g.run('const bridge=crossings[0];player.x=bridge.x-.5;player.y=bridge.y+bridge.h/2;moveExplorer(1,0)');
assert.equal(g.run('timberStep.from'),0);assert.equal(g.run('timberStep.to'),3);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('const originalCharacter=character;let kneeLift=0;character=(x,y,pet,lift)=>{kneeLift=lift||0;originalCharacter(x,y,pet,lift)};advanceSwimming(140);drawWalkingExplorer()');
assert.ok(g.run('kneeLift')>3.9);
const before=g.run('player.x');g.run('moveExplorer(1,0)');assert.ok(g.run('player.x')>before);
g.run('advanceSwimming(140);drawWalkingExplorer()');assert.equal(g.run('timberStep'),null);assert.equal(g.run('kneeLift'),0);
g.run('moveExplorer(-3,0)');assert.equal(g.run('timberStep.from'),3);assert.equal(g.run('timberStep.to'),0);
g.run('advanceSwimming(280);const pier=piers[0];player.x=pier.x+pier.w/2;player.y=pier.y-.5;moveExplorer(0,1)');
assert.equal(g.run('timberStep.to'),3);g.run('advanceSwimming(140);draw()');assert.ok(g.run('kneeLift')>3.9);
g.run('switchAge("9-10")');assert.equal(g.run('timberStep'),null);
assert.equal(g.run('!!walkableTimberAt(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),false);
g.run('state.upgrades=["bridge"]');assert.equal(g.run('!!walkableTimberAt(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),true);
});
test('dock signs span the shore piles and let walkers pass underneath',()=>{
const g=game();
g.run(`state.speedboat=true;
const signedPiers=activePiers().filter(p=>p.sign),order=[];
let pier;
drawWalkingExplorer=()=>order.push('walker');
drawSignBoard=(x,bottom,title)=>{if(x===pier.dock.x&&title===pier.sign)order.push(pier.y+4-bottom)};`);
assert.equal(g.run('signedPiers.length'),9);
for(let i=0;i<9;i++){
g.run(`pier=signedPiers[${i}];player.x=pier.dock.x;player.y=pier.y-6;order.length=0;draw()`);
assert.deepEqual([...g.run('order')],['walker',32],g.run('pier.sign'));
g.run('order.length=0;moveExplorer(0,16);draw()');
assert.equal(g.run('player.y-pier.y'),10);
assert.deepEqual([...g.run('order')],[32,'walker'],g.run('pier.sign'));
}
});
test('single timber treads are drawn only at ends that connect to a beach',()=>{
const g=game();g.run('const originalRect=rect;let treads=[];rect=(...args)=>{if(args[4]==="#d2b780")treads.push(args);originalRect(...args)};drawTimberEntranceSteps(crossings[0])');
assert.equal(g.run('treads.length'),2);g.run('treads=[];drawTimberEntranceSteps(piers[0])');assert.equal(g.run('treads.length'),1);
g.run('treads=[];drawTimberEntranceSteps({x:600,y:300,w:40,h:14})');assert.equal(g.run('treads.length'),0);
});
test('timber spans touch the beach without long inland overlaps and remain walkable',()=>{
const g=game();g.run('state.ferryTicket=true;state.upgrades=["bridge"]');
const spans=JSON.parse(g.run('JSON.stringify([...crossings,woodlandBridge,...piers])'));
for(const span of spans){
if(span.dock?.islandId)g.run(`state.boatIsland=${JSON.stringify(span.dock.islandId)}`);else g.run('state.boatIsland=null');
const horizontal=span.w>span.h,length=horizontal?span.w:span.h;let leadingLand=0,trailingLand=0;
const at=along=>({x:span.x+(horizontal?along:span.w/2),y:span.y+(horizontal?span.h/2:along)});
const onLand=along=>{const p=at(along);return g.run(`islandPolys.some(poly=>inside(${p.x},${p.y},poly))`);};
for(let along=0;along<=length;along++){
const p=at(along);assert.equal(g.run(`canWalk(${p.x},${p.y})`),true,JSON.stringify(p));
}
while(leadingLand<length&&onLand(leadingLand))leadingLand++;
while(trailingLand<length&&onLand(length-trailingLand))trailingLand++;
assert.ok(leadingLand<=4,`inland start: ${leadingLand}`);assert.ok(trailingLand<=4,`inland end: ${trailingLand}`);
}
g.run('draw()');
});

test('shark crashes tumble quickly, pause prone for a second, shake, and stand before walking',()=>{
const g=game();g.run(`swimming=true;player.y=176;
const shoreX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));
player.x=shoreX-28;sharkFins=[{x:player.x+2,y:176,vx:.02,vy:0,age:500,duration:4000}];latchShark();advanceSwimming(16)`);
assert.equal(g.run('sharkRide.landing.duration'),280);
g.run('advanceSwimming(300);draw()');assert.equal(g.run('sharkRide'),null);assert.equal(g.run('swimming'),false);
assert.equal(g.run('!!shoreRecovery'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);
const x=g.run('player.x'),y=g.run('player.y');
g.run('moveExplorer(5,0);diveFromIsland();openFishing();openFerry();visit(0)');assert.equal(g.run('player.x'),x);assert.equal(g.run('player.y'),y);
assert.equal(g.run('swimming'),false);assert.equal(g.run('nearby()'),-1);
g.run('advanceSwimming(999-shoreRecovery.elapsed);draw()');assert.match(g.node('#waterControls').textContent,/Catching your breath/);
g.run('advanceSwimming(1);draw()');assert.match(g.node('#waterControls').textContent,/Shaking it off/);
g.run('advanceSwimming(450);draw()');assert.match(g.node('#waterControls').textContent,/Getting back up/);
g.run('advanceSwimming(450);draw()');assert.equal(g.run('shoreRecovery'),null);
g.run('moveExplorer(1,0)');assert.ok(g.run('player.x')>x);
g.run('shoreRecovery={elapsed:0,heading:0}');g.node('#profileName').value='Recovered explorer';g.run('createProfile()');assert.equal(g.run('shoreRecovery'),null);
});

test('motorboat follows actual travel, trails a wake through turns, and stops churning when blocked',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;nextLochDragon=1e9');
for(let i=0;i<8;i++)g.run('advanceSwimming(40);moveExplorer(5,0)');
assert.equal(g.run('boatMotion.heading'),0);assert.ok(g.run('boatMotion.power')>.5);assert.ok(g.run('boatMotion.wake.length')>0);
assert.equal(g.run('boatMotion.wake.every(w=>w.x<player.x&&Math.abs(w.y-310)===6)'),true);
const first=JSON.parse(g.run('JSON.stringify(boatMotion.wake[0])'));
g.run('moveExplorer(0,8);advanceSwimming(40);draw()');assert.equal(g.run('boatMotion.heading'),Math.PI/2);
assert.equal(g.run('boatMotion.wake[0].x'),first.x);assert.equal(g.run('boatMotion.wake[0].y'),first.y);
g.run('moveExplorer(-8,0)');assert.equal(g.run('boatMotion.heading'),Math.PI);
g.run('moveExplorer(0,-8)');assert.equal(g.run('boatMotion.heading'),-Math.PI/2);
g.run('moveExplorer(5,5)');assert.equal(g.run('boatMotion.heading'),Math.PI/4);
const count=g.run('boatMotion.wake.length');g.run('player.x=25;player.y=25;moveExplorer(-5,0)');
assert.equal(g.run('player.x'),25);assert.equal(g.run('boatMotion.wake.length'),count);assert.equal(g.run('boatMotion.heading'),Math.PI/4);
g.run('advanceSwimming(2000);draw()');assert.equal(g.run('boatMotion.wake.length'),0);assert.ok(g.run('boatMotion.power')<.01);
});

test('parked motorboat keeps its heading on reboarding and clears its trail on returning to dock',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();player.x=430;player.y=310;moveExplorer(0,10);advanceSwimming(40);exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');
assert.equal(g.run('boatMotion.heading'),Math.PI/2);
g.run('advanceSwimming(700);player.x=boatPosition.x;player.y=boatPosition.y;boardOwnBoat();draw()');assert.equal(g.run('boating'),true);assert.equal(g.run('boatMotion.heading'),Math.PI/2);
g.run('moveExplorer(8,0)');assert.ok(g.run('boatMotion.wake.length')>0);
g.run('returnBoat()');assert.equal(g.run('boatMotion.wake.length'),0);assert.equal(g.run('boatMotion.power'),0);
});

test('blue marlin surface in open water while swimming and clear after leaving the water',()=>{
const g=game();g.run('swimming=true;player.x=430;player.y=310;Math.random=()=>0;nextBlueMarlin=1;advanceBlueMarlin(1);draw()');
assert.equal(g.run('blueMarlins.length'),1);assert.equal(g.run('blueMarlins.every(f=>sharkWater(f.x,f.y))'),true);
g.run('advanceBlueMarlin(600);draw()');assert.ok(g.run('blueMarlins[0].age')>=600);
g.run('advanceBlueMarlin(21000)');assert.equal(g.run('blueMarlins.length'),1); // A new timed visitor may replace the expired one.
g.run('swimming=false;advanceBlueMarlin(40)');assert.equal(g.run('blueMarlins.length'),0);
});

test('swimming close to a blue marlin catches a steerable ride without awarding a fishing catch',()=>{
const g=game();g.run('player.x=430;player.y=310;blueMarlins=[{x:435,y:310,heading:0,age:600,duration:20000}];latchBlueMarlin()');
assert.equal(g.run('sharkRide'),null);g.run('swimming=true;advanceSwimming(0);draw()');
assert.equal(g.run('sharkRide.kind'),'marlin');assert.equal(g.run('blueMarlins.length'),0);
assert.match(g.node('#waterControls').textContent,/BLUE MARLIN/);assert.match(g.node('#mapSharkExit').textContent,/Hop off marlin/);
g.run('keys.add("down");advanceSwimming(100);draw()');assert.ok(g.run('player.y')>310);assert.ok(g.run('sharkRide.heading')>0);
assert.equal(g.run('totalCatches()'),0);assert.equal(g.run('state.crystals'),0);
const fins=g.run('sharkFins.length');g.node('#mapSharkExit').onclick();assert.equal(g.run('sharkRide'),null);assert.equal(g.run('swimming'),true);assert.equal(g.run('sharkFins.length'),fins);
g.run('blueMarlins=[{x:player.x+2,y:player.y,heading:0,age:600,duration:20000}];latchBlueMarlin()');assert.equal(g.run('sharkRide'),null);
});

test('marlin rides use shark shore recovery and clear on player changes',()=>{
const g=game();g.run(`swimming=true;player.y=176;
const shoreX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));
player.x=shoreX-28;blueMarlins=[{x:player.x+2,y:176,heading:0,age:600,duration:20000}];latchBlueMarlin();advanceSwimming(16);draw()`);
assert.equal(g.run('!!sharkRide.landing'),true);g.run('advanceSwimming(1500);draw()');
assert.equal(g.run('sharkRide'),null);assert.equal(g.run('!!shoreRecovery'),true);assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);g.run('advanceSwimming(1000)');
g.run('swimming=true;player.x=740;player.y=325');assert.ok(g.run('sharkShoreLanding(Math.PI/2)'));
g.run("blueMarlins=[{x:430,y:310,heading:0,age:600,duration:20000}];switchAge('5-6')");assert.equal(g.run('blueMarlins.length'),0);
g.run('swimming=true;player.x=430;player.y=310;blueMarlins=[{x:435,y:310,heading:0,age:600,duration:20000}];latchBlueMarlin()');
g.node('#profileName').value='Marlin rider';g.run('createProfile()');assert.equal(g.run('sharkRide'),null);assert.equal(g.run('blueMarlins.length'),0);
});

test('jump splash begins at water contact and stays at the impact as the swimmer moves away',()=>{
const g=game();
g.run('startDive({x:430,y:310});diveAnimation.style="backflip";nextSharkFin=1e9;nextBlueMarlin=1e9;nextLochDragon=1e9;advanceSwimming(433);draw()');
assert.equal(g.run('waterEntrySplash'),null);
g.run('advanceSwimming(1);draw()');
assert.equal(g.run('player.x'),430);assert.equal(g.run('player.y'),310);
assert.equal(g.run('waterEntrySplash.elapsed'),0);assert.equal(g.run('waterEntrySplash.scale'),2.2);
g.run('advanceSwimming(266);moveExplorer(8,0);draw()');
assert.equal(g.run('diveAnimation'),null);assert.ok(g.run('player.x')>430);
assert.equal(g.run('waterEntrySplash.x'),430);assert.equal(g.run('waterEntrySplash.y'),310);
g.run('advanceSwimming(500);draw()');assert.equal(g.run('waterEntrySplash.elapsed'),766);
g.run('advanceSwimming(284);draw()');assert.equal(g.run('waterEntrySplash'),null);
g.run('startDive({x:440,y:310});diveAnimation.style="dive";advanceSwimming(500);draw()');
assert.equal(g.run('waterEntrySplash.scale'),1.7);
g.run('returnBoat();advanceSwimming(1);draw()');assert.equal(g.run('waterEntrySplash'),null);
});

test('returning from a swim tosses goggles back into open water once, then splashes and fades',()=>{
const g=game();g.run(`swimming=true;player.y=176;nextSharkFin=1e9;nextBlueMarlin=1e9;nextLochDragon=1e9;
const shoreX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));
player.x=shoreX-8;moveExplorer(2,0)`);
assert.equal(g.run('goggleToss'),null);assert.equal(g.run('!!shoreClimb'),true);
g.run('advanceSwimming(650);draw()');assert.equal(g.run('swimming'),false);assert.equal(g.run('!!goggleToss'),true);
assert.equal(g.run('openSea(goggleToss.to.x,goggleToss.to.y)'),true);assert.ok(g.run('goggleToss.to.x')<g.run('player.x'));
const target=JSON.parse(g.run('JSON.stringify(goggleToss.to)'));
g.run('advanceSwimming(300);moveExplorer(1,0);draw()');assert.equal(g.run('goggleToss.elapsed'),300);
assert.equal(g.run('goggleToss.to.x'),target.x);assert.equal(g.run('goggleToss.to.y'),target.y);
g.run('advanceSwimming(300);draw()');assert.equal(g.run('goggleToss.elapsed'),600);
g.run('advanceSwimming(700);draw()');assert.equal(g.run('goggleToss'),null);
});

test('goggles toss also accompanies mount landings and swimming returns, and clears on profile changes',()=>{
const g=game();g.run(`swimming=true;player.y=176;
const shoreX=Array.from({length:320},(_,i)=>i+20).find(x=>inside(x,176,islandPolys[0]));
player.x=shoreX-28;sharkFins=[{x:player.x+2,y:176,vx:.02,vy:0,age:500,duration:4000}];latchShark();advanceSwimming(320);draw()`);
assert.equal(g.run('!!shoreRecovery'),true);assert.equal(g.run('!!goggleToss'),true);assert.equal(g.run('openSea(goggleToss.to.x,goggleToss.to.y)'),true);
g.run('shoreRecovery=null;swimming=true;player.x=430;player.y=310;returnBoat();draw()');assert.equal(g.run('!!goggleToss'),true);assert.equal(g.run('openSea(goggleToss.to.x,goggleToss.to.y)'),true);
g.node('#profileName').value='Dry explorer';g.run('createProfile()');assert.equal(g.run('goggleToss'),null);
});

test('enabled power shows the meter and correct discovery or flash answers restore it',()=>{
const g=game();assert.equal(g.run('POWER_ENABLED'),true);assert.equal(g.node('#powerMeter').hidden,false);
g.run('state.power=0;openQuestion(0)');g.node('#answer').value='-999';g.run('checkAnswer()');assert.equal(g.run('state.power'),0);
g.node('#answer').value=g.run('String(questions[0].answer)');g.run('checkAnswer()');assert.equal(g.run('state.power'),10);assert.equal(g.run('state.crystals'),2);g.run('checkAnswer()');assert.equal(g.run('state.power'),10);
assert.match(g.node('#challengeBody').innerHTML,/\+10 energy/);
assert.match(g.node('#powerHelp').textContent,/\+20 energy/);
g.node('#challenge').close();g.run('state.power=75;startFlash()');g.node('#flashAnswer').value=g.run('String(flashRun.question.answer)');g.run('submitFlash()');assert.equal(g.run('state.power'),95);
});
test('power drains in water, returns exhausted swimmers to land, and allows free boat launches',()=>{
const g=game({power:0,solved:[],upgrades:[]});assert.equal(g.run('hasSwimPower()'),false);
g.run('startDive({x:430,y:310});state.catches={barracuda:5};launchBoat()');assert.equal(g.run('swimming'),false);assert.equal(g.run('boating'),true);
g.run('boating=false;state.power=1;swimming=true;player.x=600;player.y=350;nextSharkFin=1e9;nextLochDragon=1e9;nextBlueMarlin=1e9;advanceSwimming(1000)');assert.ok(Math.abs(g.run('state.power')-5/6)<1e-9);assert.equal(g.run('swimming'),true);
g.run('advanceSwimming(5000)');assert.equal(g.run('swimming'),false);assert.equal(g.run('state.power'),0);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.match(g.node('#powerHelp').textContent,/Rest or help/);
});
test('energy lasts ten minutes across all activities',()=>{
const activities=[['frisbeeGame={}',600],['fishingActive=true',600],['swimming=true;sharkRide={kind:"shark"}',600],['swimming=true;sharkRide={kind:"marlin"}',600],['swimming=true;sharkRide={kind:"dragon"}',600],['dragonFlight={stage:"swimming"}',600],['dragonFlight={stage:"flying"}',600],['swimming=true',600],['volleyball={}',600],['surfSession={phase:"paddling"}',600],['wakeboardRide={equipment:"wakeboard"}',600],['wakeboardRide={equipment:"waterskis"}',600]];
for(const [setup,seconds] of activities){
const g=game();g.run(`${setup};if(frisbeeGame)frisbeeGame.exit={x:230,y:176};if(volleyball)volleyball.exit={x:230,y:176};if(surfSession){surfSession.safe={x:230,y:176};surfSession.score=0;}if(dragonFlight)dragonFlight.safe={x:230,y:176};if(wakeboardRide)wakeboardRide.safe={x:230,y:176};advancePower(10000)`);
assert.ok(Math.abs(g.run('state.power')-(100-1000/seconds))<1e-9,setup);
assert.equal(g.run('currentProfile().power'),g.run('state.power'));
}
});

test('activity dispatcher drains once before game and ride early returns and exhausts on schedule',()=>{
const cases=[['player.x=frisbeeHost(0).x;player.y=1737;startFrisbee(0)',600],['player.x=500;player.y=1770;startVolleyball(0)',600],['player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;state.surfRental=true;startSurfing()',600],['mountPetDragon();advanceSwimming(650)',600],['state.wakeboard=true;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;startWakeboarding()',600]];
for(const [setup,seconds] of cases){
const g=game();g.run(`state.beachPass=true;${setup};state.power=100;advanceSwimming(1000)`);
assert.ok(Math.abs(g.run('state.power')-(100-100/seconds))<1e-9,setup);
g.run(`advancePower(${(seconds-1)*1000})`);assert.equal(g.run('state.power'),0,setup);assert.equal(!!g.run('currentEnergyActivity()'),/Frisbee|Volleyball|Surfing/.test(setup),setup);
}
});

test('empty energy allows ferry, speedboat, island reboarding and anchored boat transfers',()=>{
const g=game();g.run('state.power=0;state.ferryTicket=true;boardFerry()');assert.equal(g.run('boating'),true);
g.run('returnBoat();state.speedboat=true;currentProfile().speedboat=true;launchSpeedboat()');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),'speedboat');
g.run('boating=false;state.boatIsland=boatIslands[0].id;player.x=boatIslands[0].dock.x;player.y=boatIslands[0].dock.y-18;boatPosition={x:player.x+40,y:player.y+30};boardOwnBoat()');assert.equal(g.run('boating'),true);
g.run('boating=false;state.boatIsland=null;state.beachPass=true;player.x=1120;player.y=1762;state.beachAnchor={x:1120,y:1650,landing:{x:1120,y:1762}};returnToAnchoredBoat()');assert.equal(g.run('beachTransfer.boarding'),true);assert.equal(g.run('state.power'),0);
});

test('energy pauses for dialogs, paused surfing, results, idle land and boat travel',()=>{
const g=game();
for(const setup of ['keys.add("right");moveExplorer(2,0)','boating=true','boating=false;surfSession={phase:"riding",paused:true}','surfSession={phase:"results"}']){
g.run(`${setup};advancePower(10000)`);assert.equal(g.run('state.power'),100);
}
g.run('surfSession=null;fishingActive=true');g.node('#challenge').showModal();g.run('advancePower(10000)');assert.equal(g.run('state.power'),100);
g.node('#challenge').close();g.run('adminMode=true;advancePower(10000)');assert.equal(g.run('state.power'),100);
});

test('energy exhaustion stops fishing on a boat and leaves boat travel available',()=>{
const g=game();g.run('state.catches={barracuda:5};launchBoat();openFishing();advanceSwimming(600000)');
assert.equal(g.run('state.power'),0);assert.equal(g.run('fishingActive'),false);assert.equal(g.run('boating'),true);
g.run('openFishing();advanceSwimming(1000)');assert.equal(g.run('fishingActive'),false);assert.equal(g.run('state.power'),1/15);
g.run('restorePower();openFishing()');assert.equal(g.run('fishingActive'),true);
});

test('energy exhaustion lets matches and heats finish and ends open-ended rides safely',()=>{
for(const activity of ['frisbee','volleyball','surfing','dragon','watersports']){
const g=game();
const setup={frisbee:'frisbeeGame={exit:{x:240,y:1721}}',volleyball:'volleyball={exit:{x:500,y:1740}}',surfing:'surfSession={phase:"paddling",safe:{x:1120,y:1777},score:0}',dragon:'dragonFlight={stage:"flying",safe:{x:230,y:176}}',watersports:'state.wakeboard=true;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;startWakeboarding()'}[activity];
g.run('state.beachPass=true');g.run(setup);assert.notEqual(g.run('currentEnergyActivity()'),null,activity);
g.run('state.power=.01;advancePower(1000)');assert.equal(g.run('state.power'),0);
if(['volleyball','surfing'].includes(activity)){assert.equal(g.run('currentEnergyActivity()'),activity);continue;}
assert.equal(g.run('currentEnergyActivity()'),null,activity);if(['volleyball','surfing'].includes(activity)){assert.equal(g.run('currentEnergyActivity()'),activity);continue;}
assert.equal(g.run('canWalk(player.x,player.y)'),true,activity);
}
});

test('zero energy blocks recreational activity entry',()=>{
const g=game();g.run('state.power=0;mountPetDragon();openFishing();startWakeboarding();startFrisbee();startVolleyball(0);startSurfing()');
assert.equal(g.run('currentEnergyActivity()'),null);assert.equal(g.run('state.power'),0);
});

test('legacy power values remain compatible across age changes, resets, and reloads',()=>{
const g=game({power:37,solved:[],upgrades:[]});assert.equal(g.run('state.power'),37);
g.run('save();switchAge("9-10")');assert.equal(g.run('state.power'),37);g.run('state.power=0;save();switchAge("11-12")');assert.equal(g.run('state.power'),0);
g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('state.power'),0);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.power'),0);
g.node('#profileName').value='Power Explorer';g.run('createProfile()');assert.equal(g.run('state.power'),100);g.run('state.power=12;save();switchProfile("legacy")');assert.equal(g.run('state.power'),0);g.run('switchProfile("p1")');assert.equal(g.run('state.power'),12);
});

test('swimmers can land on all twelve outer islands and still pass underneath their piers',()=>{
const g=game();assert.equal(g.run('boatIslands.length'),12);assert.equal(g.run('WORLD.width*WORLD.height'),960*600*24);
const start=g.run('JSON.stringify([player.x,player.y])');g.run('visit(5);visitBoatIsland(0)');assert.equal(g.run('JSON.stringify([player.x,player.y])'),start);
for(let i=0;i<12;i++){
g.run(`state.boatIsland=null;swimming=true;player.x=boatIslands[${i}].dock.x;player.y=boatIslands[${i}].dock.y+12`);
assert.equal(g.run('swimShoreContact(0,-1)'),null);
g.run(`player.x=boatIslands[${i}].x;player.y=boatIslands[${i}].y-130;
for(let step=0;step<65&&!shoreClimb;step++)moveExplorer(0,2)`);
assert.ok(g.run('shoreClimb'));
g.run('advanceSwimming(650)');
assert.equal(g.run('swimming'),false);
assert.equal(g.run('state.boatIsland'),g.run(`boatIslands[${i}].id`));
assert.ok(g.run('canWalk(player.x,player.y)'));
}
assert.equal(g.run('state.boatIslandsVisited.length'),12);
const restored=game(null,g.snapshot());
assert.ok(restored.run('canWalk(player.x,player.y)'));
});

test('marlin tumble and pet dragon touchdown record first visits to outer islands',()=>{
const g=game();
g.run(`player.x=boatIslands[0].x;player.y=boatIslands[0].y-130;
while(!sharkShoreLanding(Math.PI/2)&&player.y<boatIslands[0].y)player.y+=2;
swimming=true;sharkRide={kind:'marlin',heading:Math.PI/2};advanceSwimming(280)`);
assert.equal(g.run('swimming'),false);
assert.ok(g.run('shoreRecovery'));
assert.equal(g.run('state.boatIsland'),'palm-cove');
g.run('advanceSwimming(1800);player.x=boatIslands[1].x;player.y=boatIslands[1].y+28;dragonFlight={stage:"flying",altitude:30,safe:{...player}};landPetDragon();advanceSwimming(500)');
assert.equal(g.run('dragonFlight'),null);
assert.equal(g.run('state.boatIsland'),'coral-key');
assert.equal(g.run('state.boatIslandsVisited.length'),2);
});

test('a boat can step directly onto an outer shore at zero energy and reboard after reload',()=>{
const g=game();
g.run(`state.catches={barracuda:5};state.power=0;boating=true;boatMotion.heading=.25;
player.x=boatIslands[0].x;player.y=boatIslands[0].y-145;
while(!nearbyBoatShore()&&player.y<boatIslands[0].y)player.y+=2;
boatPosition={x:player.x,y:player.y};updateWaterControls()`);
assert.ok(g.run('nearbyBoatShore()&&boatPoseClear(player.x,player.y,boatMotion.heading)'));
assert.match(g.node('#mapBoatExit').textContent,/Step onto Palm Cove/);
g.node('#mapBoatExit').onclick();
assert.equal(g.run('boating||swimming'),false);
assert.ok(g.run('canWalk(player.x,player.y)'));
assert.equal(g.run('state.boatIsland'),'palm-cove');
const restored=game(null,g.snapshot());
assert.equal(restored.run('boatMotion.heading'),.25);
assert.ok(restored.run('canBoardIslandBoat()'));
restored.run('boardOwnBoat()');
assert.equal(restored.run('boating'),true);
});
test('all twelve outer islands support docking, practice, and reboarding',()=>{
const g=game();g.run('state.catches={barracuda:5};state.sponsorshipAnnounced=true');
for(let i=0;i<12;i++){
g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;swimming=false;player.x=boatIslands[${i}].dock.x+43;player.y=boatIslands[${i}].dock.y+15;boatPosition={x:player.x,y:player.y};exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)`);
assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),false);assert.equal(g.run('state.boatIsland'),g.run(`boatIslands[${i}].id`));assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('canBoardIslandBoat()'),true);
g.run(`player.x=boatIslands[${i}].x;player.y=boatIslands[${i}].y+30;visitBoatIsland(${i})`);assert.equal(g.node('#challenge').open,true);assert.match(g.node('#challengeCategory').textContent,new RegExp(g.run(`boatIslands[${i}].name`)));g.node('#challenge').close();
g.run(`player.x=boatIslands[${i}].dock.x;player.y=boatIslands[${i}].dock.y-18;boardOwnBoat()`);assert.equal(g.run('boating'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);
}
assert.equal(g.run('state.boatIslandsVisited.length'),12);g.run('journal()');assert.match(g.node('#journalList').innerHTML,/Palm Cove/);assert.match(g.node('#journalList').innerHTML,/Driftwood Isle/);
});
test('outer island arrival and the parked boat survive reloads without stranding the explorer',()=>{
const g=game();g.run('state.catches={barracuda:5};boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=boatIslands[0].dock.x+43;player.y=boatIslands[0].dock.y+15;boatMotion.heading=.75;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');
const parked=g.run('JSON.stringify(boatPosition)'),restored=game(null,g.snapshot());
assert.equal(restored.run('state.boatIsland'),'palm-cove');assert.equal(restored.run('canWalk(player.x,player.y)'),true);assert.equal(restored.run('JSON.stringify(boatPosition)'),parked);assert.equal(restored.run('boatMotion.heading'),Math.PI/2);
restored.run('boardOwnBoat()');assert.equal(restored.run('boating'),true);
});
test('map ripples travel with the sailing wind and stay in world coordinates when panning',()=>{
const g=game();
g.run(`function rippleCenters(time,left){
  camera.x=left;camera.y=300;
  const points=[];
  ctx.translate=(x,y)=>{if(x>-350&&x<-100&&y>350&&y<550)points.push([x,y]);};
  drawWindRipples(time);
  return points;
}`);
const first=g.run('rippleCenters(2,-450)');
assert.ok(first.length>20);
assert.deepEqual(g.run('rippleCenters(2,-390)'),first);
const next=g.run('rippleCenters(2.05,-450)'),wind=g.run('SAILING_WIND');
const moved=first.filter(([x,y])=>next.some(([nx,ny])=>{
const dx=nx-x,dy=ny-y;
return dx*wind.x+dy*wind.y>0&&Math.abs(dx*wind.y-dy*wind.x)<1e-8;
}));
assert.ok(moved.length>first.length*.9,'crests drift downwind until they fade or leave the view');
});
test('expanded ocean supports camera movement, creatures, and fishing beyond the old boundaries',()=>{
const g=game();g.run('state.catches={barracuda:5};state.sponsorshipAnnounced=true;boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=3000;player.y=1500;draw()');assert.equal(g.run('canWalk(3100,1620)'),true);assert.equal(g.run('canWalk(3200,1800)'),false);assert.ok(g.run('camera.x')>960);assert.ok(g.run('camera.y')>600);
g.run('player.x=WORLD.right-10;player.y=1790;draw()');assert.equal(g.run('camera.x+WORLD.viewWidth'),g.run('WORLD.right'));assert.equal(g.run('camera.y+WORLD.viewHeight'),1800);
g.run('activeVessel="speedboat";player.x=4500;player.y=1500;openFishing();{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y);advanceFishing(FISH_CAST_DURATION);}');assert.equal(g.run('!!hookedFish'),true);
g.run('for(let i=0;i<6;i++){reelFishing();advanceFishing(180)}');assert.equal(g.run('state.catches.tuna'),1);
g.run('stopFishing();boating=false;swimming=true;player.x=4500;player.y=1500;sharkFins=[{x:4540,y:1500,vx:.02,vy:0,age:500,duration:4000}];nextSharkFin=1e9;advanceSharkFins(100)');assert.equal(g.run('sharkFins.length'),1);assert.equal(g.run('sharkWater(4600,1600)'),true);
assert.equal(g.run("sharkWater(4500,900)&&boatPoseClear(4500,900,0,'speedboat')"),true);
assert.equal(g.run('sharkWater(WORLD.right,900)'),false);g.run('player.x=4500;player.y=900;draw()');
});

test('the resting pet dragon blocks long walks from every side but can be walked around and mounted',()=>{
const g=game();
for(const [x,y,dx,dy] of [[230,176,76,0],[302,174,-70,0],[268,140,0,60],[268,210,0,-70]]){
g.run(`player.x=${x};player.y=${y};moveExplorer(${dx},${dy})`);
assert.ok(g.run(`(player.x-PET_DRAGON_HOME.x)*${dx}+(player.y-PET_DRAGON_HOME.y)*${dy}<0`));
assert.ok(g.run('canWalk(player.x,player.y)&&canMountPetDragon()&&!walkingHop'));
}
g.run('player.x=230;player.y=176;moveExplorer(0,20);moveExplorer(72,0);moveExplorer(0,-22)');
assert.equal(g.run('player.x'),302);
assert.equal(g.run('near=nearby()'),100);
g.run('interact();advanceSwimming(650)');
assert.ok(g.run('canWalk(PET_DRAGON_HOME.x,PET_DRAGON_HOME.y)'));
g.run('player.x=500;player.y=150;landPetDragon();advanceSwimming(500)');
assert.ok(g.run('canWalk(PET_DRAGON_HOME.x,PET_DRAGON_HOME.y)&&!canWalk(500,150,true)'));
assert.ok(g.run('canWalk(player.x,player.y)&&canMountPetDragon()'));
g.run('moveExplorer(0,44)');
assert.ok(g.run('player.y<petDragonPosition.y&&canMountPetDragon()'));
});

test('cottage pet dragon takes off, flies over water, and lands with its rider',()=>{
const g=game();assert.equal(g.run('canMountPetDragon()'),true);assert.equal(g.node('#mapDragonMount').hidden,false);
g.run('near=100;interact();draw()');assert.equal(g.run('dragonFlight.stage'),'takeoff');
const launchX=g.run('player.x');g.run('moveExplorer(10,0)');assert.equal(g.run('player.x'),launchX);
g.run('advanceSwimming(650);draw()');assert.equal(g.run('dragonFlight.stage'),'flying');assert.equal(g.run('dragonFlight.altitude'),30);
assert.equal(g.node('#mapDragonLand').hidden,false);assert.equal(g.node('#mapDragonLand').disabled,false);
g.run('moveExplorer(50,60)');assert.equal(g.run('player.x'),launchX+50);assert.ok(g.run('dragonFlight.heading')>0);
g.run('player.x=430;player.y=310;advanceSwimming(1000);draw()');assert.equal(g.run('swimming'),false);assert.equal(g.run('boating'),false);assert.ok(g.run('state.power')<100);
g.node('#mapDragonLand').onclick();assert.equal(g.run('dragonFlight.stage'),'splashdown');
g.run('advanceSwimming(500);landPetDragon();advanceSwimming(650);player.x=500;player.y=150;landPetDragon();draw()');assert.equal(g.run('dragonFlight.stage'),'landing');
g.run('advanceSwimming(500);draw()');assert.equal(g.run('dragonFlight'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);
assert.equal(g.run('canWalk(petDragonPosition.x,petDragonPosition.y)'),false);assert.equal(g.run('canMountPetDragon()'),true);
});

test('flying dragon can land on outer islands and return to the cottage',()=>{
const g=game();g.run('mountPetDragon();advanceSwimming(650);player.x=740;player.y=483;landPetDragon()');
assert.equal(g.run('dragonFlight.stage'),'landing');
g.run('advanceSwimming(500)');assert.equal(g.run('dragonFlight'),null);
g.run('mountPetDragon();advanceSwimming(650);player.x=boatIslands[0].x;player.y=boatIslands[0].y;landPetDragon()');assert.equal(g.run('dragonFlight.stage'),'landing');
g.run('advanceSwimming(500)');assert.equal(g.run('state.boatIsland'),'palm-cove');
g.run('mountPetDragon();advanceSwimming(650);moveExplorer(-100000,-100000)');assert.ok(g.run('player.x')>=g.run('WORLD.left+32'));assert.ok(g.run('player.y')>=50);
g.node('#mapDragonHome').onclick();g.run('advanceSwimming(500);draw()');assert.equal(g.run('dragonFlight'),null);
assert.equal(g.run('petDragonPosition.x'),g.run('PET_DRAGON_HOME.x'));assert.equal(g.run('petDragonPosition.y'),g.run('PET_DRAGON_HOME.y'));
assert.ok(g.run('canMountPetDragon()&&canWalk(player.x,player.y)'));
const restored=game(null,g.snapshot());
assert.ok(restored.run('canMountPetDragon()&&canWalk(player.x,player.y)'));
});

test('dragon flight saves safe ground and clears cleanly on age or profile changes',()=>{
const g=game();const x=g.run('player.x'),y=g.run('player.y');
g.run('mountPetDragon();advanceSwimming(650);player.x=1200;player.y=600;save()');
assert.equal(g.run('state.x'),x);assert.equal(g.run('state.y'),y);
const restored=game(null,g.snapshot());assert.equal(restored.run('dragonFlight'),null);assert.equal(restored.run('player.x'),x);assert.equal(restored.run('player.y'),y);
const airX=g.run('player.x');g.run('openFerry();openFishing();visit(1);launchBoat()');assert.equal(g.run('player.x'),airX);assert.equal(g.run('dragonFlight.stage'),'flying');
g.run("switchAge('7-8')");assert.equal(g.run('dragonFlight'),null);assert.equal(g.run('petDragonPosition.x'),g.run('PET_DRAGON_HOME.x'));
g.run('mountPetDragon();advanceSwimming(650)');g.node('#profileName').value='Dragon pilot';g.run('createProfile()');assert.equal(g.run('dragonFlight'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});

test('pet dragon breathes short sporadic fire bursts on the ground and in flight',()=>{
const g=game();g.run('Math.random=()=>.5;nextPetDragonFire=2000;advancePetDragon(1999)');assert.equal(g.run('petDragonFire'),null);
g.run('advancePetDragon(1)');assert.equal(g.run('petDragonFire.elapsed'),0);
g.run('advancePetDragon(200);draw()');assert.equal(g.run('petDragonFire.elapsed'),200);
g.run('draw();draw()');assert.equal(g.run('petDragonFire.elapsed'),200);
g.node('#challenge').open=true;g.run('advancePetDragonFire(100)');assert.equal(g.run('petDragonFire.elapsed'),200);g.node('#challenge').open=false;
g.run('advancePetDragon(650)');assert.equal(g.run('petDragonFire'),null);assert.ok(g.run('nextPetDragonFire')>=2000&&g.run('nextPetDragonFire')<=5000);
g.run('mountPetDragon();advanceSwimming(650);nextPetDragonFire=1;advanceSwimming(1);advanceSwimming(200);dragonFlight.heading=Math.PI/2;draw()');assert.equal(g.run('petDragonFire.elapsed'),200);
g.run("switchAge('5-6')");assert.equal(g.run('petDragonFire'),null);assert.ok(g.run('nextPetDragonFire')>=2000&&g.run('nextPetDragonFire')<=5000);
});

test('ferry and fishing boat share steering speed, turns, collision handling, and wake dynamics',()=>{
const ferry=game(),fishing=game();ferry.run('state.ferryTicket=true;boardFerry()');fishing.run('state.catches={barracuda:5};launchBoat()');
for(const g of [ferry,fishing]){
g.run('advanceSwimming(600);player.x=3000;player.y=1500;keys.add("up")');for(let t=16;t<=640;t+=16)g.run(`tick(${t})`);
g.run('keys.clear();keys.add("down")');for(let t=656;t<=800;t+=16)g.run(`tick(${t})`);
}
const motion='JSON.stringify({x:player.x,y:player.y,heading:boatMotion.heading,power:boatMotion.power,wake:boatMotion.wake.map(w=>({heading:w.heading,age:w.age}))})';assert.equal(ferry.run(motion),fishing.run(motion));assert.ok(ferry.run('boatMotion.wake.length')>0);
for(const g of [ferry,fishing]){const before=g.run('JSON.stringify([player.x,player.y])');g.run('keys.clear();advanceSwimming(1200)');assert.equal(g.run('JSON.stringify([player.x,player.y])'),before);assert.ok(g.run('boatMotion.power')<.01);g.run('player.x=188;player.y=170;moveExplorer(5,-10)');assert.equal(g.run('player.x'),188);}
});
test('the ferry is manually driven and supports casting and reeling without fishing sponsorship',()=>{
const g=game();g.run('state.ferryTicket=true;state.crystals=5;boardFerry()');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),'ferry');assert.equal(g.run('sponsored()'),false);
const start=g.run('JSON.stringify([player.x,player.y])');g.run('advanceSwimming(3500)');assert.equal(g.run('JSON.stringify([player.x,player.y])'),start);
g.run('player.x=600;player.y=350;openFishing();buyRod()');assert.equal(g.run('player.x'),600);assert.equal(g.run('player.y'),350);assert.equal(g.run('fishingActive'),true);assert.match(g.node('#mapBoatFish').textContent,/ferry/);
g.run('{const f=fishingTargets(fishingTime+FISH_CAST_DURATION)[0];castFishing(f.x,f.y)}');assert.equal(g.run('pendingCast.origin.x'),g.run('fishingAngler().x+4'));
g.run('advanceFishing(FISH_CAST_DURATION);for(let i=0;i<6;i++){reelFishing();advanceFishing(180);draw()}');assert.equal(g.run('state.catches.tarpon'),1);assert.equal(g.run('activeVessel'),'ferry');assert.equal(g.run('boating'),true);
g.run('stopFishing();moveExplorer(2,0)');assert.equal(g.run('player.x'),602);
});
test('ferry offshore exits and reboarding work with a ferry pass and no sponsorship',()=>{
const g=game();g.run('state.ferryTicket=true;boardFerry();player.x=1200;player.y=1200;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('swimming'),true);assert.equal(g.run('activeVessel'),'ferry');assert.equal(g.run('sponsored()'),false);
g.run('advanceSwimming(700)');assert.equal(g.node('#mapBoatBoard').hidden,false);g.run('boardOwnBoat()');assert.equal(g.run('boating'),true);assert.equal(g.run('swimming'),false);assert.equal(g.run('player.x'),1200);
});
test('ferry outer-island docking and its vessel type survive reloads and permit reboarding',()=>{
const g=game();g.run('state.ferryTicket=true;boardFerry();player.x=boatIslands[1].dock.x+43;player.y=boatIslands[1].dock.y+15;boatMotion.heading=.9;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('state.boatIsland'),'coral-key');assert.equal(g.run('canBoardIslandBoat()'),true);assert.equal(g.run('state.parkedBoat.vessel'),'ferry');
const restored=game(null,g.snapshot());assert.equal(restored.run('activeVessel'),'ferry');assert.equal(restored.run('sponsored()'),false);assert.equal(restored.run('canBoardIslandBoat()'),true);assert.equal(restored.run('boatMotion.heading'),Math.PI/2);restored.run('boardOwnBoat();draw()');assert.equal(restored.run('boating'),true);
});

test('pet dragon splashes down, swims with a wake, then takes off again',()=>{
const g=game();g.run('mountPetDragon();advanceSwimming(650);player.x=430;player.y=310');
g.node('#mapDragonLand').onclick();assert.equal(g.run('dragonFlight.stage'),'splashdown');
g.run('advanceSwimming(500);draw()');assert.equal(g.run('dragonFlight.stage'),'swimming');assert.equal(g.run('dragonFlight.altitude'),0);
assert.match(g.node('#mapDragonLand').textContent,/Take off/);assert.match(g.node('#waterControls').textContent,/DRAGON SWIM/);
const x=g.run('player.x');g.run('moveExplorer(18,0);advanceSwimming(100);draw()');assert.ok(g.run('player.x')>x);assert.ok(g.run('dragonFlight.swimWake.length')>0);assert.ok(g.run('state.power')<100);
g.run('moveExplorer(0,8)');assert.equal(g.run('dragonFlight.heading'),Math.PI/2);
g.node('#mapDragonLand').onclick();assert.equal(g.run('dragonFlight.stage'),'takeoff');g.run('advanceSwimming(650);draw()');assert.equal(g.run('dragonFlight.stage'),'flying');
});

test('swimming pet dragon climbs onto main and outer island beaches',()=>{
const g=game();g.run(`mountPetDragon();advanceSwimming(650);
player.x=217;player.y=300;dragonFlight.heading=-Math.PI/2;landPetDragon();advanceSwimming(500);moveExplorer(0,-16);draw()`);
assert.equal(g.run('dragonFlight.stage'),'landing');g.run('advanceSwimming(500);draw()');assert.equal(g.run('dragonFlight'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('!!goggleToss'),true);
g.run("mountPetDragon();advanceSwimming(650);player.x=740;player.y=483;landPetDragon()");assert.equal(g.run('dragonFlight.stage'),'landing');g.run('advanceSwimming(500);mountPetDragon();advanceSwimming(650)');
g.run('player.x=boatIslands[0].x;player.y=boatIslands[0].y-145;dragonFlight.heading=Math.PI/2;landPetDragon();advanceSwimming(500)');
assert.equal(g.run('dragonFlight.stage'),'swimming');
g.run('moveExplorer(0,60)');assert.equal(g.run('dragonFlight.stage'),'landing');
g.run('advanceSwimming(500)');assert.equal(g.run('state.boatIsland'),'palm-cove');
});

test('dragon swimming requires power and exhaustion returns its rider safely to land',()=>{
const g=game();const x=g.run('player.x'),y=g.run('player.y');
g.run('mountPetDragon();advanceSwimming(650);player.x=430;player.y=310;state.power=0;landPetDragon()');assert.equal(g.run('dragonFlight.stage'),'flying');
g.run('state.power=1;landPetDragon();advanceSwimming(500);save()');assert.equal(g.run('state.x'),x);assert.equal(g.run('state.y'),y);g.run('state.power=.1');
g.run('advanceSwimming(1000);draw()');assert.equal(g.run('dragonFlight'),null);assert.equal(g.run('state.power'),0);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});
test('wakeboard costs exactly 25 crystals, cannot be bought twice, and saves per explorer and age',()=>{
const g=game();g.run('state.crystals=24;buyWakeboard()');assert.equal(g.run('state.wakeboard'),false);assert.equal(g.run('state.crystals'),24);
g.run('state.crystals=40;buyWakeboard();buyWakeboard()');assert.equal(g.run('state.wakeboard'),true);assert.equal(g.run('state.crystals'),15);
assert.equal(g.node('#buyWakeboardDock').disabled,true);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.wakeboard'),true);assert.equal(restored.run('state.crystals'),15);
g.run("switchAge('7-8')");assert.equal(g.run('state.wakeboard'),false);g.run("switchAge('11-12')");assert.equal(g.run('state.wakeboard'),true);
g.node('#profileName').value='Board friend';g.run('createProfile()');assert.equal(g.run('state.wakeboard'),false);
});

test('watersports dock is on Moonwater Island and requires a wakeboard before towing',()=>{
const g=game();g.run('visitWatersportsDock()');
assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('inside(player.x,player.y,islandPolys[1])'),true);
assert.equal(g.run('nearby()'),101);g.node('#mapWakeboardStart').onclick();assert.equal(g.run('wakeboardRide'),null);
g.run('state.crystals=25;buyWakeboard()');g.node('#mapWakeboardStart').onclick();
assert.equal(g.run('!!wakeboardRide'),true);assert.equal(g.node('#mapWakeboardStop').hidden,false);assert.match(g.node('#waterControls').textContent,/WAKEBOARD/);
assert.equal(g.run('swimming'),false);assert.equal(g.run('boating'),false);assert.equal(g.run('sponsored()'),false);
g.run('draw()');
});

test('wakeboarding follows the course, constrains the tow rope, and saves safe ground',()=>{
const g=game();g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');assert.equal(g.run('!!wakeboardRide'),true);
const start=g.run('wakeboardRide.boat.x');g.run('advanceSwimming(600);draw()');assert.ok(g.run('wakeboardRide.boat.x')<start);assert.ok(g.run('wakeboardRide.wake.length')>0);
for(let i=0;i<20;i++){
g.run('advanceSwimming(40)');assert.equal(g.run('wakeboardHullClear(wakeboardRide.boat,wakeboardRide.heading)'),true);
assert.ok(g.run('Math.hypot(player.x-wakeboardTowPoint(wakeboardRide.boat,wakeboardRide.heading).x,player.y-wakeboardTowPoint(wakeboardRide.boat,wakeboardRide.heading).y)')<=g.run('WAKEBOARD_ROPE+WAKEBOARD_HANDLE')+1e-6);
}
g.run('save()');const restored=game(null,g.snapshot());assert.equal(restored.run('wakeboardRide'),null);assert.equal(restored.run('state.wakeboard'),true);assert.equal(restored.run('canWalk(player.x,player.y)'),true);
const position=g.run('JSON.stringify({x:player.x,y:player.y})');
g.node('#mapWakeboardStop').onclick();assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('!!wakeboardBoatTrip'),true);assert.equal(g.run('JSON.stringify({x:player.x,y:player.y})'),position);assert.equal(g.run('swimming'),false);assert.equal(g.run('wakeboardCrash.kind'),'release');
assert.equal(g.node('#mapWakeboardStop').hidden,true);assert.match(g.node('#waterControls').textContent,/Dropping the rope/);
g.run('advanceSwimming(350);draw();moveExplorer(0,2)');assert.equal(g.run('JSON.stringify({x:player.x,y:player.y})'),position);assert.equal(g.run('swimming'),false);
g.node('#challenge').showModal();g.run('advanceSwimming(200)');assert.equal(g.run('wakeboardCrash.elapsed'),350);g.node('#challenge').close();
g.run('advanceSwimming(350);draw()');assert.equal(g.run('wakeboardCrash'),null);assert.equal(g.run('swimming'),true);assert.equal(g.run('JSON.stringify({x:player.x,y:player.y})'),position);assert.match(g.node('#waterControls').textContent,/SWIMMING/);
g.run('moveExplorer(0,2);draw()');assert.notEqual(g.run('JSON.stringify({x:player.x,y:player.y})'),position);
});

test('wakeboarding pauses for dialogs and clears on profile, age, or adventure reset',()=>{
const g=game();g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');const x=g.run('wakeboardRide.boat.x');
g.node('#challenge').showModal();g.run('advanceSwimming(100)');assert.equal(g.run('wakeboardRide.boat.x'),x);g.node('#challenge').close();
g.run('moveExplorer(50,0);visit(0);openFerry();openFishing();mountPetDragon()');assert.equal(g.run('wakeboardRide.boat.x'),x);assert.equal(g.run('dragonFlight'),null);
g.run("switchAge('5-6')");assert.equal(g.run('wakeboardRide'),null);
g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');g.node('#profileName').value='Tow friend';g.run('createProfile()');assert.equal(g.run('wakeboardRide'),null);
g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('state.wakeboard'),false);
});

test('tow course, return and pickup leave room for the rider and wake before the first beach swell',()=>{
const g=straightWakeboardRun();
g.run(`const clearance=p=>beachShoreY(p.x)-SURF_SWELL_START-p.y;
let closestSwell=Infinity;
for(let d=0;d<WAKEBOARD_COURSE.length;d+=3){
 const pose=wakeboardCoursePose(d);
 closestSwell=Math.min(closestSwell,clearance(pose));
}
// A fall on the beach side of the boat would send a full pickup circle into the break.
player.y=ride.boat.y+115;
beginWakeboardPickup(ride);
for(let i=0;i<=192;i++)closestSwell=Math.min(closestSwell,clearance(pickupBoatPose(ride.pickup,i/192)))`);
assert.ok(g.run('closestSwell>=200'));
});

test('programmed tow course and docking approach keep the whole boat clear of islands and timber',()=>{
const g=game();
for(let distance=0;distance<g.run('WAKEBOARD_COURSE.length');distance+=3){
assert.equal(g.run(`(()=>{const p=wakeboardCoursePose(${distance});return wakeboardHullClear(p,p.heading);})()`),true,`course distance ${distance}`);
}
// Follow the real curved docking maneuver. A straight pivot cuts across the pier.
g.run("wakeboardBoatTrip={stage:'docking',elapsed:0,boat:{x:590,y:299},heading:Math.PI,velocity:0,phase:0}");
for(let i=0;i<150;i++){
g.run('advanceReturningWakeboardBoat(16)');
assert.ok(g.run('!wakeboardBoatTrip||wakeboardHullClear(wakeboardBoatTrip.boat,wakeboardBoatTrip.heading)'));
}
assert.equal(g.run('wakeboardBoatTrip'),null);
});

test('tow wake stays in world space and follows the unoccupied boat back after release',()=>{
const g=game();g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');
for(let i=0;i<30;i++)g.run('advanceSwimming(40)');assert.ok(g.run('wakeboardRide.wake.length')>5);
const first=JSON.parse(g.run('JSON.stringify(wakeboardRide.wake[0])'));g.run('finishWakeboarding();advanceSwimming(240);draw()');
assert.equal(g.run('wakeboardBoatTrip.wake[0].x'),first.x);assert.equal(g.run('wakeboardBoatTrip.wake[0].y'),first.y);assert.ok(g.run('wakeboardBoatTrip.wake[0].age')>first.age);
for(let i=0;i<90;i++)g.run('advanceSwimming(40)');
assert.equal(g.run(`wakeboardBoatTrip.wake.some(w=>w.serial===${first.serial})`),false);assert.equal(g.run('wakeboardBoatTrip.wake.every(w=>w.age<1800)&&wakeboardBoatTrip.wake.length<=112'),true);
});

test('the rope starts at the ski bar pin through hull roll and pitch',()=>{
const g=straightWakeboardRun();
g.run(`let pin,origin;
const limb=characterLimb;
characterLimb=(points,color,...args)=>{
 if(color==='#ff723b')pin=points.at(-1);
 limb(points,color,...args);
};
for(const roll of [-.16,0,.16])for(const heading of [0,.9,Math.PI,4.8]){
 Object.assign(ride,{roll,heading,velocity:roll?140:0});
 drawWatersportsBoat();
 ctx.moveTo=(x,y)=>{origin=[x,y]};
 drawTowRope(ride,wakeboardHandle(ride));
 if(!pin||pin.some((v,i)=>Math.abs(v-origin[i])>1e-6))throw Error('rope detached from tower');
}`);
});

test('long tow rope attaches at the raised ski bar and constrains the handle without pushing a slack rider',()=>{
const g=game();g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');
assert.ok(g.run('WAKEBOARD_ROPE')>70);
assert.equal(g.run('wakeboardTowPoint(wakeboardRide.boat,0).x'),g.run('wakeboardRide.boat.x+TOW_BAR'));
assert.ok(Math.abs(g.run('(()=>{const a=wakeboardTowPoint(wakeboardRide.boat,wakeboardRide.heading),h=wakeboardHandle(wakeboardRide);return Math.hypot(h.x-a.x,h.y+6-a.y,TOW_PIN-6);})()')-g.run('WAKEBOARD_ROPE'))<1e-6);
const slack=JSON.parse(g.run(`(()=>{const boat={x:500,y:800},rider=initialWakeboardRider(boat,0),next=predictWakeboardRider(rider,boat,boat,0,0,16),anchor=wakeboardTowPoint(boat,0);return JSON.stringify({forward:next.x-rider.x,reach:Math.hypot(next.x-anchor.x,next.y-anchor.y)});})()`));
assert.ok(slack.forward>0);assert.ok(slack.reach<g.run('WAKEBOARD_ROPE+WAKEBOARD_HANDLE'));
});

test('wakeboard glides on slack without being pushed and slows until the boat pulls again',()=>{
const g=game();
for(const heading of [0,Math.PI/2,Math.PI,-.73]){
g.run(`(()=>{
 const heading=${heading},c=Math.cos(heading),s=Math.sin(heading);
 const boat={x:500,y:800},eye=wakeboardTowPoint(boat,heading);
 const reach=towSpan()+WAKEBOARD_HANDLE;
 const ride={boat,heading,lift:0,taut:true};
 const step=(along,travel)=>{
  const from={x:eye.x+c*along,y:eye.y+s*along,vx:c*150,vy:s*150};
  ride.boat={x:boat.x+c*travel,y:boat.y+s*travel};
  const rider=predictWakeboardRider(from,boat,ride.boat,heading,heading,16,{board:true,x:0,y:0});
  tensionWakeboardLine(ride,from,rider,16);
  return rider.vx*c+rider.vy*s;
 };
 for(const [along,travel] of [[reach,2.4],[-reach/2,2.4],[-reach,0]]){
  const glide=step(along,travel);
  if(glide<=130||glide>=150||ride.taut)throw Error('expected decaying glide');
 }
 let rider={x:eye.x,y:eye.y,vx:150*c,vy:150*s};
 ride.boat=boat;
 for(let i=0;i<80;i++){
  const from=rider;
  rider=predictWakeboardRider(from,boat,boat,heading,heading,16,{board:true,x:0,y:0,slack:ride.slack});
  tensionWakeboardLine(ride,from,rider,16);
 }
 if(ride.sink<.85||Math.hypot(rider.vx,rider.vy)>10)throw Error('board still planing');
 for(let i=0;i<30;i++)step(-reach,2.4);
 if(ride.sink>.05)throw Error('board did not rise');
 if(Math.abs(step(-reach,2.4)-150)>1e-6||!ride.taut)throw Error('lost tow');
})()`);
}
});

test('wakeboarder carries momentum to the outside of right and left turns, with a bounded rope',()=>{
const g=game(),results=[];
for(const direction of [1,-1]){
results.push(JSON.parse(g.run(`(()=>{let boat={x:500,y:800},heading=0,rider=initialWakeboardRider(boat,0),maxReach=0;
for(let i=0;i<50;i++){const nextHeading=heading+${direction}*.015,next={x:boat.x+Math.cos(nextHeading)*1.5,y:boat.y+Math.sin(nextHeading)*1.5};rider=predictWakeboardRider(rider,boat,next,heading,nextHeading,10);boat=next;heading=nextHeading;const anchor=wakeboardTowPoint(boat,heading);maxReach=Math.max(maxReach,Math.hypot(rider.x-anchor.x,rider.y-anchor.y));}
return JSON.stringify({boat,rider,maxReach});})()`)));
}
assert.ok(results[0].boat.y>800);assert.ok(results[0].rider.y<790,'right turn carries the rider left, rather than locking to the boat heading');
assert.ok(results[1].boat.y<800);assert.ok(results[1].rider.y>810,'left turn carries the rider right');
assert.ok(Math.abs(results[0].rider.y+results[1].rider.y-1600)<1e-6);
for(const result of results)assert.ok(result.maxReach<=g.run('WAKEBOARD_ROPE+WAKEBOARD_HANDLE')+1e-6);
});

test('rope physics stays stable across different time steps',()=>{
const g=game(),simulate=step=>JSON.parse(g.run(`(()=>{let boat={x:500,y:800},heading=0,rider=initialWakeboardRider(boat,0);
for(let t=0;t<800;){const dt=Math.min(${step},800-t),nextHeading=heading+dt*.001,next={x:boat.x+Math.cos(nextHeading)*dt*.15,y:boat.y+Math.sin(nextHeading)*dt*.15};rider=predictWakeboardRider(rider,boat,next,heading,nextHeading,dt);boat=next;heading=nextHeading;t+=dt;}
return JSON.stringify(rider);})()`));
const a=simulate(8),b=simulate(16);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<3);
});

test('mainland beach spans the southern world edge, blocks boats, and renders beach life',()=>{
const g=game({beachPass:true});
for(const x of [20,320,1050,2100,3180]){assert.equal(g.run(`canWalk(${x},1760)`),true);assert.ok(g.run(`beachShoreY(${x})`)<1720);}
assert.equal(g.run('canWalk(1100,1760)'),false,'inside the surf shack');
g.run('boating=true');assert.equal(g.run('canWalk(1200,1750)'),false);g.run('boating=false;player.x=500;player.y=1740;draw()');
g.run('const originalUmbrella=beachUmbrella,originalPerson=beachPerson,originalVolley=drawBeachVolleyball,originalEllipse=ellipse;let umbrellas=0,people=0,courts=0,balls=[];beachUmbrella=(...a)=>{umbrellas++;originalUmbrella(...a)};beachPerson=(...a)=>{people++;originalPerson(...a)};drawBeachVolleyball=(...a)=>{courts++;originalVolley(...a)};ellipse=(...a)=>{if(a[4]==="#f9efcf")balls.push(a.slice(0,2));originalEllipse(...a)};frame=0;drawMainlandBeach()');
assert.ok(g.run('umbrellas')>0);assert.ok(g.run('people')>=4);assert.ok(g.run('courts')>0);const ball=g.run('JSON.stringify(balls[0])');g.run('balls=[];frame=25;drawMainlandBeach()');assert.notEqual(g.run('JSON.stringify(balls[0])'),ball);
});
test('island walkers pass behind tree crowns and in front of their roots',()=>{
const g=game();
g.run(`const order=[];
let target;
drawWalkingExplorer=()=>order.push('walker');
drawTreeSprite=drawPalmSprite=drawPineSprite=(x,y)=>{if(x===target.x&&y===target.y)order.push('tree')}`);
for(const kind of ['tree','orchard','palm','pine']){
g.run(`target=[...burnableTrees.values()].find(t=>t.kind==='${kind}');
var root=target.y+target.scale*(target.kind==='palm'?18:13)`);
for(const [dx,dy] of [[0,-7],[10,-2],[0,7]]){
g.run(`order.length=0;player.x=target.x+${dx};player.y=root+${dy};draw()`);
assert.ok(g.run('canWalk(player.x,player.y)'),kind);
assert.deepEqual([...g.run('order')],dy<0?['walker','tree']:['tree','walker'],kind);
}
}
});

test('a regrowing palm draws over the explorer with no follower after eight discoveries',()=>{
const g=game();
g.run(`const order=[],palm=[...burnableTrees.values()].find(t=>t.kind==='palm');
state.solved=[0,1,2,3,4,5,6,7];
character=(x,y,pet)=>order.push(pet?'pet':'walker');
drawPalmSprite=(x,y)=>{if(x===palm.x&&y===palm.y)order.push('palm')};
palm.burnAge=TREE_BURN_DURATION;palm.regrowAge=TREE_REGROW_DURATION/2;
player.x=palm.x+10;player.y=palm.y+16;draw()`);
assert.deepEqual([...g.run('order')],['walker','palm']);
assert.equal(g.run('fixedWalkingObstacleAt(palm.x,palm.y+18)'),true);
assert.equal(g.run('fixedWalkingObstacleAt(palm.x,palm.y+9)'),false);
});

test('beach walkers pass behind and in front of buildings, people and raised scenery',()=>{
const g=game({beachPass:true});
g.run(`const order=[];
drawWalkingExplorer=()=>order.push('walker');
drawBeachBuilding=b=>{if(b.x===player.x)order.push('building')};
drawSurfShack=()=>order.push('shack');
drawStrollingVisitor=p=>{if(p.index===1)order.push('visitor')};
drawVolleyNet=()=>order.push('net');
beachPerson=(x,y)=>{if(x<550&&y<1750)order.push('athlete')};
drawLifeguardChair=()=>order.push('chair');
beachUmbrella=x=>{if(x===player.x)order.push('umbrella')}`);
for(const [target,x,behind,front] of [
['building',900,1712,1750],['building',1950,1712,1752],['building',3000,1712,1752],
['shack',1120,1729,1771],['visitor',773,1714,1726],['net',552,1749,1760],
['athlete',514,1730,1740],['chair',248,1737,1759],['umbrella',119,1736,1756]
]){
for(const y of [behind,front]){
g.run(`order.length=0;player.x=${x};player.y=${y};draw()`);
assert.ok(g.run('canWalk(player.x,player.y)'),target);
const actual=[...g.run('order')].filter(item=>item===target||item==='walker');
assert.deepEqual(actual,y===behind?['walker',target]:[target,'walker'],target);
}
}
});
test('beach visitors draw in depth order and a walking hop stays above a reclining sunbather',()=>{
const g=game({beachPass:true});
g.run(`state.solved=[0,1,2,3,4,5,6,7];const order=[];
character=(x,y,pet)=>order.push(pet?'pet':'walker');
drawStrollingVisitor=p=>{if(p.index===1)order.push('visitor')};
drawSunbather=p=>{if(p.i===0)order.push('sunbather')};
player.x=773;player.y=1718;draw()`);
assert.deepEqual([...g.run('order')],['walker','visitor']);
g.run('order.length=0;player.x=90;player.y=1724;moveExplorer(0,20);advanceSwimming(walkingHop.duration/2);draw()');
assert.deepEqual([...g.run('order')],['sunbather','walker']);
});
test('beach pass gates swimming ashore while ordinary boat anchors remain included',()=>{
const g=game();g.run('swimming=true');
assert.equal(g.run('canWalk(1200,1750)'),false);
g.run('state.crystals=50;buyBeachPass()');assert.equal(g.run('canWalk(1200,1750)'),true);
const fresh=game();fresh.run('state.ferryTicket=true;boardFerry();player.x=1200;player.y=1200;exitBoat()');
assert.equal(fresh.run('boatAnchorCasting()'),true);assert.equal(fresh.run('state.beachPass'),false);
});
test('legacy profile anchor purchases become beach passes without another charge',()=>{
const g=game(null,{'skyseed-profiles-v1':JSON.stringify({active:'legacy',profiles:[{id:'legacy',name:'Explorer',age:'11-12',anchor:true}]})});
assert.equal(g.run('state.beachPass'),true);g.run('state.crystals=60;buyBeachPass()');assert.equal(g.run('state.crystals'),60);
const restored=game(null,g.snapshot());assert.equal(restored.run('currentProfile().beachPass'),true);assert.equal(restored.run('"anchor" in state'),false);
});
test('six lifeguard stations cover the whole beach at even intervals',()=>{
const g=game();const stations=JSON.parse(g.run('JSON.stringify(BEACH_LIFEGUARDS)'));
assert.equal(stations.length,6);
const spacing=g.run('WORLD.width/6');
for(let i=0;i<stations.length;i++){
assert.equal(stations[i].y,g.run(`beachShoreY(${stations[i].x})+65`));
assert.equal(stations[i].x,g.run(`WORLD.left+WORLD.width*(${i}+.5)/6`));
if(i)assert.equal(stations[i].x-stations[i-1].x,spacing);
}
g.run('player.x=BEACH_LIFEGUARDS[2].x;player.y=1750;draw()');
});
test('unpassed swimmers summon the nearest lifeguard, get a hint, and remain offshore',()=>{
const g=game();g.run('swimming=true;player.x=BEACH_LIFEGUARDS[2].x+50;player.y=beachShoreY(player.x)-10;advanceBeachLifeguards(16);updateBeachControls()');
assert.match(g.node('#toast').textContent,/50 crystals.*Fishing & travel/);
assert.equal(g.node('#mapBeachPass').hidden,false);assert.equal(g.run('beachLifeguards[2].phase'),'descending');
assert.equal(g.run('beachLifeguards.filter(g=>g.phase!=="seated").length'),1);
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION)');assert.equal(g.run('beachLifeguards[2].phase'),'running');
g.run('advanceBeachLifeguards(1000);draw()');assert.equal(g.run('beachLifeguards[2].phase'),'waving');
assert.equal(g.run('beachLifeguards[2].y'),g.run('beachShoreY(beachLifeguards[2].x)+12'));
g.run('moveExplorer(0,20)');assert.equal(g.run('swimming'),true);assert.equal(g.run('shoreClimb'),null);assert.equal(g.run('onMainlandBeach()'),false);
g.node('#toast').textContent='unchanged';g.run('advanceBeachLifeguards(16)');assert.equal(g.node('#toast').textContent,'unchanged');
g.node('#mapBeachPass').onclick();assert.equal(g.run('activeSubmenu'),'water');
g.run('state.crystals=50;buyBeachPass();advanceBeachLifeguards(16);updateBeachControls()');
assert.equal(g.node('#mapBeachPass').hidden,true);assert.equal(g.run('beachLifeguards[2].phase'),'returning');
g.run('advanceBeachLifeguards(1000);advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION)');assert.equal(g.run('beachLifeguards[2].phase'),'seated');
});
test('lifeguards face all four travel directions and animate their actual stride',()=>{
const g=game({beachPass:true});
for(const [dx,dy,facing] of [[60,0,'left'],[-60,0,'right'],[0,30,'up'],[0,-30,'down']]){
g.run(`resetBeachLifeguards();const foot${facing}=lifeguardLadderPose(BEACH_LIFEGUARDS[2],1);Object.assign(beachLifeguards[2],{x:foot${facing}.x+${dx},y:foot${facing}.y+${dy},phase:'returning'});advanceBeachLifeguards(16)`);
assert.equal(g.run('beachLifeguards[2].facing'),facing);assert.ok(g.run('beachLifeguards[2].gait')>0);
}
// Each direction has its own visible sprite geometry, including a back without sunglasses.
const poses=g.run(`(()=>{const originalRect=ctx.fillRect,poses=[];for(const face of ['up','down','left','right']){const calls=[];ctx.fillRect=(...a)=>calls.push(a);drawLifeguardSprite(0,0,'skin',face,8);poses.push(JSON.stringify(calls));}ctx.fillRect=originalRect;return poses;})()`);
assert.equal(new Set(poses).size,4);
});
test('lifeguards descend along their ladders and return to the foot before climbing up',()=>{
const g=game();g.run('swimming=true;player.x=BEACH_LIFEGUARDS[2].x+50;player.y=beachShoreY(player.x)-10;advanceBeachLifeguards(16)');
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION/2);draw()');assert.equal(g.run('beachLifeguards[2].phase'),'descending');
const poses=JSON.parse(g.run('JSON.stringify([0,.5,1].map(t=>lifeguardLadderPose(BEACH_LIFEGUARDS[2],t)))'));
assert.ok(poses[0].x<poses[1].x&&poses[1].x<poses[2].x);assert.ok(poses[0].y<poses[1].y&&poses[1].y<poses[2].y);
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION/2)');assert.equal(g.run('beachLifeguards[2].phase'),'running');assert.equal(g.run('beachLifeguards[2].x'),poses[2].x);assert.equal(g.run('beachLifeguards[2].y'),poses[2].y);
g.run('advanceBeachLifeguards(1000);state.beachPass=true;advanceBeachLifeguards(1000)');assert.equal(g.run('beachLifeguards[2].phase'),'ascending');assert.equal(g.run('beachLifeguards[2].x'),poses[2].x);
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION/2);draw()');assert.equal(g.run('beachLifeguards[2].phase'),'ascending');
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION/2)');assert.equal(g.run('beachLifeguards[2].phase'),'seated');assert.equal(g.run('beachLifeguards[2].x'),g.run('BEACH_LIFEGUARDS[2].x'));
});
test('real maximum-trim rooster tails can splash seated lifeguards from every boat',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=game({beachPass:true});g.run(`boating=true;activeVessel='${vessel}';player.x=BEACH_LIFEGUARDS[2].x;player.y=beachShoreY(player.x)-50;resetBoatMotion();Object.assign(boatMotion,{heading:-Math.PI/2,trimStep:5,engineStage:'running',throttle:1,velocity:0,power:1});for(let i=0;i<100;i++)advanceBoatSpray(20);`);
assert.equal(g.run('!!beachLifeguards[2].sprayReaction'),true,`${vessel} should splash the seated guard with emitted droplets`);
}
});
test('boat spray summons a seated lifeguard even with a beach pass and does not restart the reaction',()=>{
const g=game({beachPass:true});g.run(`boating=true;activeVessel='speedboat';player.x=BEACH_LIFEGUARDS[2].x+50;player.y=beachShoreY(player.x)-50;
boatMotion.spray=[{x:BEACH_LIFEGUARDS[2].x,y:BEACH_LIFEGUARDS[2].y,vx:0,vy:0,vz:80,gravity:0,age:0,life:1}];advanceBoatSpray(500);`);
assert.match(g.node('#toast').textContent,/splashed a lifeguard/);
assert.equal(g.run('!!beachLifeguards[2].sprayReaction'),true);assert.equal(g.run('beachLifeguards.filter(g=>g.sprayReaction).length'),1);
g.run('advanceBeachLifeguards(16)');assert.equal(g.run('beachLifeguards[2].phase'),'descending');
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION);advanceBeachLifeguards(1000);draw()');assert.equal(g.run('beachLifeguards[2].phase'),'waving');assert.equal(g.run('beachLifeguards[2].warning'),'spray');
const before=g.run('JSON.stringify(beachLifeguards[2])');g.run('sprayBeachLifeguards([{x:beachLifeguards[2].x,y:beachLifeguards[2].y,vx:0,vy:0,vz:20,gravity:0,age:.5,life:1}])');assert.equal(g.run('JSON.stringify(beachLifeguards[2])'),before);
g.run('advanceBeachLifeguards(12000)');assert.equal(g.run('beachLifeguards[2].sprayReaction'),undefined);assert.equal(g.run('beachLifeguards[2].phase'),'ascending');
g.run('advanceBeachLifeguards(LIFEGUARD_LADDER_DURATION)');assert.equal(g.run('beachLifeguards[2].phase'),'seated');
});
test('lifeguard spray checks reject missed heights and positions and clear on departure or profile changes',()=>{
const g=game({beachPass:true});g.run(`boating=true;activeVessel='speedboat';player.x=BEACH_LIFEGUARDS[2].x;player.y=beachShoreY(player.x)-50;
const lifeguardDrop=(dx=0,vz=80,start=0)=>({x:BEACH_LIFEGUARDS[2].x+dx,y:BEACH_LIFEGUARDS[2].y,vx:0,vy:0,vz,gravity:0,age:.5,life:1,lifeguardCheckedAge:start});
sprayBeachLifeguards([lifeguardDrop(40),lifeguardDrop(0,10),lifeguardDrop(0,200,.4)]);`);
assert.equal(g.run('beachLifeguards.some(g=>g.sprayReaction)'),false);
g.node('#challenge').showModal();g.run('sprayBeachLifeguards([lifeguardDrop()])');assert.equal(g.run('beachLifeguards.some(g=>g.sprayReaction)'),false);g.node('#challenge').close();
g.run('sprayBeachLifeguards([lifeguardDrop()]);advanceBeachLifeguards(16)');const before=g.run('JSON.stringify(beachLifeguards)');
g.node('#challenge').showModal();g.run('advanceBeachLifeguards(1000)');assert.equal(g.run('JSON.stringify(beachLifeguards)'),before);g.node('#challenge').close();
g.run('player.y-=400;advanceBeachLifeguards(16)');assert.equal(g.run('beachLifeguards.some(g=>g.sprayReaction)'),false);
g.run('player.y+=400;sprayBeachLifeguards([lifeguardDrop()]);switchAge("9-10")');assert.equal(g.run('beachLifeguards.some(g=>g.sprayReaction)'),false);
});
test('lifeguard reminders rearm after leaving, respect passes and boats, pause, and reset',()=>{
const g=game();g.run('boating=true;player.x=BEACH_LIFEGUARDS[0].x;player.y=beachShoreY(player.x)-60;advanceBeachLifeguards(16)');
assert.equal(g.run('beachPassHintShown'),true);assert.equal(g.run('beachLifeguards.every(g=>g.phase==="seated")'),true);
g.run('player.y-=300;advanceBeachLifeguards(16)');assert.equal(g.run('beachPassHintShown'),false);
g.run('boating=false;swimming=true;player.y=beachShoreY(player.x)-10;advanceBeachLifeguards(16)');
const before=g.run('JSON.stringify(beachLifeguards)');g.node('#challenge').showModal();g.run('advanceBeachLifeguards(1000)');assert.equal(g.run('JSON.stringify(beachLifeguards)'),before);g.node('#challenge').close();
g.run('switchAge("9-10")');assert.equal(g.run('beachPassHintShown'),false);assert.equal(g.run('beachLifeguards.every(g=>g.phase==="seated")'),true);
g.run('state.beachPass=true;swimming=true;player.x=BEACH_LIFEGUARDS[1].x;player.y=beachShoreY(player.x)-10;advanceBeachLifeguards(1000)');assert.equal(g.run('beachPassHintShown'),false);assert.equal(g.run('beachLifeguards.every(g=>g.phase==="seated")'),true);
});
test('beach pass costs 50 crystals once and remains owned across ages, resets, and reloads',()=>{
const g=game();g.run('state.crystals=49;buyBeachPass()');assert.equal(g.run('state.beachPass'),false);assert.equal(g.run('state.crystals'),49);
g.run('state.crystals=75;state.earnedCrystals=75;buyBeachPass();buyBeachPass()');assert.equal(g.run('state.beachPass'),true);assert.equal(g.run('state.crystals'),25);assert.equal(g.run('state.earnedCrystals'),75);
g.run('switchAge("9-10")');assert.equal(g.run('state.beachPass'),true);g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('state.beachPass'),true);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.beachPass'),true);
g.node('#profileName').value='Beach Guest';g.run('createProfile()');assert.equal(g.run('state.beachPass'),false);
});
test('ferry and fishing boat can anchor near the beach, enter it, and return to the same vessel',()=>{
for(const vessel of ['fishing','ferry']){
const g=game();g.run(`state.crystals=50;buyBeachPass();state.catches={barracuda:5};state.ferryTicket=true;${vessel==='ferry'?'boardFerry()':'launchBoat()'};player.x=1200;player.y=beachShoreY(1200)-70;boatMotion.heading=.8;updateWaterControls()`);
assert.equal(g.node('#mapAnchor').hidden,false);const parked=g.run('JSON.stringify([player.x,player.y])');g.run('anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('boating'),false);assert.equal(g.run('!!beachTransfer'),true);assert.equal(g.run('state.beachAnchor.vessel'),vessel);
g.run('advanceSwimming(450);draw()');const midway=g.run('JSON.stringify([player.x,player.y])');g.run('moveExplorer(50,0)');assert.equal(g.run('JSON.stringify([player.x,player.y])'),midway);
g.run('advanceSwimming(450);draw()');assert.equal(g.run('beachTransfer'),null);assert.equal(g.run('onMainlandBeach()'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('canReturnToAnchoredBoat()'),true);assert.equal(g.node('#mapBeachBoat').hidden,false);assert.equal(g.run('JSON.stringify([boatPosition.x,boatPosition.y])'),parked);
g.run('returnToAnchoredBoat();advanceSwimming(900);draw()');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),vessel);assert.equal(g.run('state.beachAnchor'),null);assert.equal(g.run('boatMotion.heading'),.8);assert.equal(g.run('JSON.stringify([player.x,player.y])'),parked);
}
});
test('beach anchoring needs a beach pass and a nearby coastline, and survives reload mid-transfer',()=>{
const g=game();g.run('state.ferryTicket=true;boardFerry();player.x=1200;player.y=beachShoreY(1200)-60;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('boating'),true);assert.equal(g.run('beachTransfer'),null);assert.equal(g.run('activeSubmenu'),'water');
g.run('state.crystals=50;buyBeachPass();player.y=1000;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('beachTransfer'),null);
g.run('player.y=beachShoreY(1200)-60;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(200);save()');
const restored=game(null,g.snapshot());assert.equal(restored.run('onMainlandBeach()'),true);assert.equal(restored.run('activeVessel'),'ferry');assert.equal(restored.run('canReturnToAnchoredBoat()'),true);assert.equal(restored.run('state.beachPass'),true);
restored.run('returnToAnchoredBoat();advanceSwimming(900)');assert.equal(restored.run('boating'),true);
});

test('an anchor from any older age save becomes a permanent profile beach pass and cannot be charged twice',()=>{
const g=game(null,{'skyseed-v1-5-6':JSON.stringify({solved:[],upgrades:[],anchor:true})});
assert.equal(g.run('state.beachPass'),true);assert.equal(g.run('currentProfile().beachPass'),true);
for(const age of ['5-6','7-8','9-10','11-12']){
g.run(`switchAge('${age}');state.crystals=60;buyBeachPass()`);assert.equal(g.run('state.beachPass'),true);assert.equal(g.run('state.crystals'),60);
}
g.run('state.beachPass=false;save()');assert.equal(g.run('state.beachPass'),true);
g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('state.beachPass'),true);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.beachPass'),true);assert.match(restored.node('#buyBeachPass').textContent,/Beach pass owned/);
g.node('#profileName').value='New sailor';g.run('createProfile()');assert.equal(g.run('state.beachPass'),false);g.run("switchProfile('legacy')");assert.equal(g.run('state.beachPass'),true);
});

test('all three beach courts let the selected character join a bounded doubles match',()=>{
const g=game({beachPass:true});g.run('startVolleyball(0)');assert.equal(g.run('volleyball'),null);
for(let index=0;index<3;index++){
g.run(`player.x=VOLLEYBALL_COURTS[${index}].x+20;player.y=VOLLEYBALL_COURTS[${index}].y+50;tick(16)`);
assert.equal(g.run('near'),200+index);assert.match(g.node('#interaction').innerHTML,/Play beach volleyball/);
g.run('interact();draw()');assert.equal(g.run('volleyball.index'),index);assert.equal(g.run('volleyball.opponents.length'),2);assert.ok(g.run('!!volleyball.teammate'));
assert.equal(g.node('#volleyballHud').hidden,false);assert.equal(g.node('#waterControls').hidden,true);
g.run('moveExplorer(-1000,-1000)');assert.equal(g.run('player.x'),g.run('volleyball.court.x+9'));assert.equal(g.run('player.y'),g.run('volleyball.court.y+volleyball.court.h/2+8'));
g.run('moveExplorer(1000,1000)');assert.equal(g.run('player.x'),g.run('volleyball.court.x+volleyball.court.w-9'));
g.node('#mapVolleyLeave').onclick();assert.equal(g.run('volleyball'),null);assert.equal(g.node('#volleyballHud').hidden,true);assert.equal(g.run('canWalk(player.x,player.y)'),true);
}
});

test('volleyball serves arc across the net, opponents return, and the player can hit back',()=>{
const g=game();g.run('Math.random=()=>.5;player.x=500;player.y=1770;startVolleyball(0);hitVolleyball()');assert.equal(g.run('volleyball.phase'),'rally');assert.equal(g.run('volleyball.ball.lastTeam'),0);
g.run('advanceSwimming(1000);draw()');assert.equal(g.run('volleyball.ball.lastTeam'),1);
g.run('player.x=volleyball.ball.target.x;player.y=volleyball.ball.target.y');
for(let i=0;i<30&&!g.run('volleyCanHit(player,0)');i++)g.run('advanceSwimming(32)');
assert.equal(g.run('volleyCanHit(player,0)'),true);g.node('#mapVolleyHit').onclick();assert.equal(g.run('volleyball.ball.lastTeam'),0);assert.ok(g.run('volleyball.hitAnim')>0);
const elapsed=g.run('volleyball.ball.age');g.node('#challenge').showModal();g.run('advanceSwimming(500)');assert.equal(g.run('volleyball.ball.age'),elapsed);g.node('#challenge').close();
});

test('volleyball teammate returns nearby balls and ground faults award points to the proper team',()=>{
const g=game();g.run(`Math.random=()=>.5;player.x=500;player.y=1770;startVolleyball(0);volleyball.phase='rally';
volleyball.ball={x:volleyball.teammate.x,y:volleyball.teammate.y,z:10,vx:0,vy:0,vz:-1,lastTeam:1,age:600,target:{x:volleyball.teammate.x,y:volleyball.teammate.y},trail:[]};advanceSwimming(16)`);
assert.equal(g.run('volleyball.ball.lastTeam'),0);assert.ok(g.run('volleyball.teammate.hit')>0);
g.run(`volleyball.ball={x:player.x,y:player.y,z:.01,vx:0,vy:0,vz:-1,lastTeam:1,age:600,target:{x:player.x,y:player.y},trail:[]};advanceSwimming(16)`);
assert.equal(g.run('volleyball.score[1]'),1);assert.equal(g.run('volleyball.phase'),'point');
g.run(`advanceSwimming(950);advanceSwimming(650);volleyball.score=[4,1];volleyball.phase='rally';volleyball.ball={x:520,y:1735,z:.01,vx:0,vy:0,vz:-1,lastTeam:0,age:600,target:{x:520,y:1735},trail:[]};advanceSwimming(16);draw()`);
assert.equal(g.run('volleyball.score[0]'),5);assert.equal(g.run('volleyball.phase'),'finished');assert.match(g.node('#volleyStatus').textContent,/You and Pip win/);
g.run('hitVolleyball()');assert.equal(g.run('volleyball.phase'),'serve');assert.equal(g.run('volleyball.score[0]'),0);
});

test('volleyball keeps anchored-boat access, saves safely, and clears on profile changes',()=>{
const g=game();g.run('state.crystals=50;buyBeachPass();state.ferryTicket=true;boardFerry();player.x=500;player.y=beachShoreY(500)-60;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(900);startVolleyball(0);draw()');
assert.equal(g.run('!!volleyball'),true);assert.equal(g.run('canReturnToAnchoredBoat()'),false);
const x=g.run('player.x');g.run('returnToAnchoredBoat();visit(0);openFishing();openFerry()');assert.equal(g.run('player.x'),x);
g.run('save()');const restored=game(null,g.snapshot());assert.equal(restored.run('volleyball'),null);assert.equal(restored.run('canReturnToAnchoredBoat()'),true);
g.run('leaveVolleyball()');assert.equal(g.run('canReturnToAnchoredBoat()'),true);
g.run('startVolleyball(0)');g.node('#profileName').value='Beach teammate';g.run('createProfile()');assert.equal(g.run('volleyball'),null);assert.equal(g.node('#volleyballHud').hidden,true);
});

function surfGame(){const g=game({beachPass:true});g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y+15;state.crystals=20;rentSurfboard();startSurfing();function setSurfTestRide(){Object.assign(surfSession,{phase:"riding",x:.43,y:.48,speed:.4,angle:Math.PI-.12})}');return g;}
function surfTakeoffGame(){const g=surfGame();g.run('surfClock=1000;surfSession.paddleTime=500;surfSession.paddleHeading=Math.PI/2;player.x=beachWaveProfile(player.x,1,surfClock,true).front;player.y=beachWaveSurfaceY(player.x,1,surfClock);catchSurfWave()');assert.equal(g.run('surfSession.phase'),'takeoff');return g;}
test('surf beach paddle-out retains momentum and requires a nearby curling lip before takeoff',()=>{
const g=surfGame();assert.equal(g.run('catchSurfWave()'),false);assert.match(g.node('#surfAction').textContent,/Catch wave/);
const start=g.run('player.y');g.run('keys.add("up");advanceSurfing(1000);draw()');assert.ok(g.run('player.y')<start-65);assert.ok(g.run('surfSession.vy')<0);
assert.equal(g.run('surfSession.phase'),'paddling');assert.equal(g.run('surfSession.remaining'),89000);
g.run('player.x=beachWaveProfile(player.x,1,surfClock,true).front;player.y=beachWaveSurfaceY(player.x,1,surfClock);handleSurfKey(" ",{repeat:false,preventDefault(){}})');
assert.equal(g.run('surfSession.phase'),'paddling');assert.match(g.run('surfSession.message'),/toward the beach/);
g.run('keys.clear();keys.add("down");advanceSurfing(220);player.x=beachWaveProfile(player.x,1,surfClock,true).front;player.y=beachWaveSurfaceY(player.x,1,surfClock);handleSurfKey(" ",{repeat:false,preventDefault(){}})');
assert.equal(g.run('surfSession.phase'),'takeoff');assert.equal(g.run('surfSession.paddleStrokes'),0);assert.equal(g.run('keys.size'),0);assert.match(g.node('#surfAction').textContent,/Paddle/);
g.run('handleSurfKey(" ",{repeat:true,preventDefault(){}})');assert.equal(g.run('surfSession.paddleStrokes'),0);
g.run('handleSurfKey(" ",{repeat:false,preventDefault(){}})');assert.equal(g.run('surfSession.paddleStrokes'),1);
});
test('surf beach catch follows moving curling lips, proximity, and shore-break limits',()=>{
for(const [time,index,section,dx,dy,expected] of [[1000,1,0,0,0,true],[1000,1,-1,20,10,true],[4000,0,0,0,0,true],[7000,2,0,0,0,true],[1000,1,0,30,0,false],[1000,1,0,25,25,false],[1000,1,0,90,0,false]]){
const g=surfGame();g.run(`surfClock=${time};surfSession.paddleTime=500;surfSession.paddleHeading=Math.PI/2;const lip=beachWaveProfile(player.x,${index},surfClock,true).front+${section}*600;player.x=lip+${dx};player.y=beachWaveSurfaceY(lip,${index},surfClock)+${dy}`);
assert.equal(g.run('catchSurfWave()'),expected);assert.equal(g.run('surfSession.phase'),expected?'takeoff':'paddling');
}
for(const [distance,paddleTime] of [[12,1000],[581,1000],[170,0]]){const g=surfGame();g.run(`player.y=beachShoreY(player.x)-${distance};surfSession.paddleTime=${paddleTime}`);assert.equal(g.run('catchSurfWave()'),false);}
});
test('surf beach catches require the board to face shoreward for keyboard and touch',()=>{
for(const [heading,expected] of [[Math.PI/2,true],[Math.PI/4,true],[Math.PI*3/4,true],[Math.PI*2.5,true],[0,false],[Math.PI,false],[-Math.PI/2,false],[Math.PI/4-.01,false],[Math.PI*3/4+.01,false]]){
const g=surfGame();g.run(`surfClock=1000;surfSession.paddleTime=500;surfSession.paddleHeading=${heading};player.x=beachWaveProfile(player.x,1,surfClock,true).front;player.y=beachWaveSurfaceY(player.x,1,surfClock)`);
assert.equal(g.run('catchSurfWave()'),expected,String(heading));if(!expected)assert.match(g.run('surfSession.message'),/toward the beach/);
}
const touch=surfGame();touch.run(`surfClock=1000;surfSession.paddleTime=500;surfSession.paddleHeading=0;player.x=beachWaveProfile(player.x,1,surfClock,true).front;player.y=beachWaveSurfaceY(player.x,1,surfClock)`);
touch.node('#surfAction').onpointerdown({preventDefault(){},pointerId:1});assert.equal(touch.run('surfSession.phase'),'paddling');
touch.run('surfSession.paddleHeading=Math.PI/2');touch.node('#surfAction').onpointerdown({preventDefault(){},pointerId:2});assert.equal(touch.run('surfSession.phase'),'takeoff');
});

test('large surf sets grow only in the farthest part of the paddle out',()=>{
const g=surfGame();
for(const distance of [280,476,518,560,580]){
const size=g.run(`coastalWaveSize(2,${distance},(1/3+(SURF_SWELL_START-${distance})/SURF_SWELL_TRAVEL)*SURF_SWELL_PERIOD)`);
const base=g.run(`surfWaveSize(${distance})`);
const boost=distance<=476?0:distance===518?.225:.45;
assert.ok(Math.abs(size-base*(1+boost))<1e-9);
}
});

test('surf beach catches preserve selected wave size through takeoff, pop-up, and riding',()=>{
for(const distance of [65,110,170,280,420,560,580]){
const g=surfGame();g.run(`surfClock=(SURF_SWELL_START-${distance})/SURF_SWELL_TRAVEL*SURF_SWELL_PERIOD;player.x=beachWaveProfile(player.x,0,surfClock,true).front;player.y=beachShoreY(player.x)-${distance};surfSession.paddleTime=500;surfSession.paddleHeading=Math.PI/2`);
assert.equal(g.run('catchSurfWave()'),true);const size=g.run('surfSession.waveSize');assert.equal(size,g.run(`surfWaveSize(${distance})`));
g.run('for(let i=0;i<24&&surfSession.phase==="takeoff";i++){paddleSurfStroke();advanceSurfing(280)};advanceSurfing(1200);draw()');assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfSession.waveSize'),size);
}
});
test('surf shack rents one board for exactly 20 crystals and requires returning it before charging again',()=>{
const g=game();g.run('state.crystals=25;rentSurfboard()');assert.equal(g.run('state.surfRental'),false);
g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;state.crystals=19;rentSurfboard()');assert.equal(g.run('state.surfRental'),false);
g.run('state.crystals=25;rentSurfboard();rentSurfboard()');assert.equal(g.run('state.surfRental'),true);assert.equal(g.run('state.crystals'),5);assert.equal(g.run('nearby()'),103);
g.run('tick(16)');assert.match(g.node('#interaction').innerHTML,/Go surfing/);
g.run('returnSurfboard()');assert.equal(g.run('state.surfRental'),false);assert.equal(g.run('state.crystals'),5);
});
test('surf shack command starts surfing directly and reuses the rental without a panel',()=>{
const g=game();g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;state.crystals=25;updateSurfUI()');
assert.equal(g.node('#mapSurfShack .suggestion-label').textContent,'Go surfing · 20 ◆');
g.run('near=nearby();interact()');
assert.equal(g.run('surfSession.phase'),'paddling');assert.equal(g.run('activeMapPanel'),null);assert.equal(g.run('state.crystals'),5);
g.run('stopSurfing();updateSurfUI()');assert.equal(g.node('#mapSurfShack .suggestion-label').textContent,'Go surfing');assert.equal(g.node('#returnSurfboard').hidden,false);
g.node('#mapSurfShack').onclick();assert.equal(g.run('surfSession.phase'),'paddling');assert.equal(g.run('state.crystals'),5);
g.run('stopSurfing()');g.node('#returnSurfboard').onclick();assert.equal(g.run('state.surfRental'),false);
});
test('surf shack command stays ashore without enough crystals or energy',()=>{
const g=game();g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;state.crystals=19;openSurfShack()');
assert.equal(g.run('surfSession'),null);assert.equal(g.run('state.crystals'),19);assert.equal(g.run('activeMapPanel'),null);
g.run('state.crystals=20;state.power=0;openSurfShack()');assert.equal(g.run('surfSession'),null);assert.equal(g.run('state.surfRental'),false);assert.equal(g.run('state.crystals'),20);
});
test('surf takeoff starts at the lip facing the camera and repeated strokes trigger a pop-up and drop',()=>{
const g=surfTakeoffGame();assert.equal(g.run('surfSession.phase'),'takeoff');
assert.ok(g.run('surfSession.y')<.05);assert.equal(g.run('surfSession.angle'),Math.PI/2);
assert.ok(g.run('surfLipCrown(surfRideView())-surfRideView().riderX')>100);
g.run('for(let i=0;i<24&&surfSession.phase==="takeoff";i++){paddleSurfStroke();advanceSurfing(280)}');
assert.equal(g.run('surfSession.phase'),'popup');assert.ok(g.run('surfSession.paddleStrokes')>=6);
const y=g.run('surfSession.y');g.run('advanceSurfing(1200);draw()');
assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.y')>y+.3);assert.ok(g.run('surfSession.speed')>.6);
assert.equal(g.run('nearby()'),-1);
});
test('surf delayed catches drift deeper toward the curl and preserve that position through the drop',()=>{
const early=surfTakeoffGame(),late=surfTakeoffGame();
const startGap=late.run('surfRideView().breakX-surfRideView().riderX');
late.run('advanceSurfing(3000)');assert.equal(late.run('surfSession.phase'),'takeoff');assert.ok(late.run('surfRideView().breakX-surfRideView().riderX')<startGap);
late.run('surfSession.paused=true');const x=late.run('surfSession.x');late.run('advanceSurfing(500)');assert.equal(late.run('surfSession.x'),x);late.run('surfSession.paused=false');
for(const g of [early,late]){
g.run(`for(let i=0;i<24&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280)}`);assert.equal(g.run('surfSession.phase'),'popup');
const caughtX=g.run('surfSession.popStartX');assert.ok(Math.abs(g.run('surfSession.x')-caughtX)<.01,'no position reset on catch');
g.run('advanceSurfing(1150-surfSession.popTime)');assert.equal(g.run('surfSession.phase'),'riding');
assert.ok(Math.abs(g.run('surfSession.x')-(caughtX-.08))<1e-6);
}
assert.ok(late.run('surfSession.x')>early.run('surfSession.x')+.08);
assert.ok(late.run('surfRideView().breakX-surfRideView().riderX')<early.run('surfRideView().breakX-surfRideView().riderX'));
});

test('surf paddles flat across the crest and pitches down only after catching the wave',()=>{
const g=surfTakeoffGame();
g.run(`let maxPaddleY=surfSession.y;for(let i=0;i<24&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280);if(surfSession.phase==='takeoff'){maxPaddleY=Math.max(maxPaddleY,surfSession.y);if(surfTakeoffPose().pitch!==0)throw new Error('Pitched before catch');}}`);
assert.ok(g.run('maxPaddleY<.03'));
assert.equal(g.run('surfSession.phase'),'popup');
g.run(`const earlyPitch=surfTakeoffPose().pitch,earlyY=surfSession.y;advanceSurfing(240)`);
assert.ok(g.run('surfTakeoffPose().pitch>earlyPitch'));
assert.ok(g.run('surfSession.y>earlyY'));
g.run('advanceSurfing(900)');assert.equal(g.run('surfSession.phase'),'riding');
});
test('surf larger waves need more paddle strokes and time to drop in at the same cadence',()=>{
let previousStrokes=0,previousTime=0;
for(const size of [.32,.48,.7,1,1.45]){
const g=surfTakeoffGame();g.run(`prepareSurfTakeoff(${size});for(let i=0;i<30&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280)}`);
assert.equal(g.run('surfSession.phase'),'popup',String(size));
const strokes=g.run('surfSession.paddleStrokes'),time=g.run('surfSession.paddleTime');
assert.ok(strokes>previousStrokes,`wave ${size} requires more strokes`);assert.ok(time>previousTime,`wave ${size} requires more time`);
assert.ok(time<9500);previousStrokes=strokes;previousTime=time;
}
const large=surfTakeoffGame();large.run(`prepareSurfTakeoff(1);advanceSurfing(3000);for(let i=0;i<30&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280)}`);
assert.equal(large.run('surfSession.phase'),'popup','large wave is catchable after the learning grace');
});

test('surf takeoff allows two extra seconds before the first paddle stroke',()=>{
const g=surfTakeoffGame();g.run('advanceSurfing(3500);draw()');assert.equal(g.run('surfSession.phase'),'takeoff');
g.run('advanceSurfing(60)');assert.equal(g.run('surfSession.phase'),'wipeout');
const ready=surfTakeoffGame();ready.run('advanceSurfing(3000);paddleSurfStroke();advanceSurfing(1500)');assert.equal(ready.run('surfSession.phase'),'takeoff');
ready.run('advanceSurfing(60)');assert.equal(ready.run('surfSession.phase'),'wipeout');
});
test('surf paddling uses the shared boat and wakeboard wake, scaled to board and wave size',()=>{
for(const size of [.5,1]){
const g=surfTakeoffGame();g.run(`surfSession.waveSize=${size};let surfWakeCalls=[];const sharedSurfRecord=recordHullWake;recordHullWake=(...args)=>{surfWakeCalls.push(args);sharedSurfRecord(...args)};for(let i=0;i<7;i++){paddleSurfStroke();advanceSurfing(280)}`);
assert.ok(g.run('surfSession.hullWake.bowWake.length')>0);assert.ok(g.run('surfSession.hullWake.wake.length')>0);
assert.equal(g.run(`surfWakeCalls.every(args=>args[0]===surfSession.hullWake&&args[4]==='board'&&args[7]===.55*${size})`),true);
assert.equal(g.run('surfSession.hullWake.bowWake.every(mark=>mark.heading===Math.PI/2&&Number.isFinite(mark.y))'),true);
assert.ok(g.run('surfSession.hullWake.bowWake.at(-1).x')<g.run('surfSession.hullWake.bowWake[0].x'));
assert.ok(g.run('surfSession.y<.03')); // Prone hull stays on the crest until the catch.
g.run('surfSession.paused=true');const wake=g.run('JSON.stringify(surfSession.hullWake)');g.run('advanceSurfing(900);draw();draw()');assert.equal(g.run('JSON.stringify(surfSession.hullWake)'),wake);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(900)');assert.equal(g.run('JSON.stringify(surfSession.hullWake)'),wake);g.node('#challenge').close();
g.run('for(let i=0;i<24&&surfSession.phase==="takeoff";i++){paddleSurfStroke();advanceSurfing(280)};advanceSurfing(600)');assert.equal(g.run('surfSession.phase'),'popup');assert.ok(g.run('surfSession.hullWake.bowWake.some(mark=>mark.heading>Math.PI/2)'));
g.run('advanceSurfing(900);let surfWakeDraws=0;const sharedSurfDraw=drawBoatWake;drawBoatWake=motion=>{if(motion===surfSession.hullWake)surfWakeDraws++;sharedSurfDraw(motion)};drawSurfBoardWake()');assert.ok(g.run('surfWakeDraws')>0);
const count=g.run('surfSession.hullWake.bowWake.length');assert.ok(count>0);
g.run('surfSession.phase="airborne";surfSession.airHeight=20;surfSession.airV=0;surfSession.airSpin=0;surfSession.x=.43;surfSession.y=.012;advanceSurfing(3700)');assert.equal(g.run('surfSession.hullWake.bowWake.length+surfSession.hullWake.wake.length'),0);
g.run('prepareSurfTakeoff()');assert.equal(g.run('surfSession.hullWake.bowWake.length+surfSession.hullWake.wake.length'),0);
}
});
test('surf takeoff loses the wave without strokes, with a held Space, or with sparse taps',()=>{
for(const mode of ['idle','held','sparse']){
const g=surfTakeoffGame();
g.run(`handleSurfKey(' ',{repeat:false,preventDefault(){}});keys.add(' ');for(let i=0;i<7;i++){if('${mode}'==='held')handleSurfKey(' ',{repeat:true,preventDefault(){}});if('${mode}'==='sparse')paddleSurfStroke();advanceSurfing('${mode}'==='sparse'?1400:240);if(surfSession.phase!=='takeoff')break;}`);
assert.equal(g.run('surfSession.phase'),'wipeout',mode);assert.equal(g.run('surfSession.wipeouts'),1);
g.run('advanceSurfing(SURF_WIPEOUT_TIME)');assert.equal(g.run('surfSession.phase'),'paddling');assert.ok(g.run('player.y')<g.run('beachShoreY(player.x)')-90);
}
});
test('surf paddle and pop-up animation freeze for pause and dialogs and accept touch strokes',()=>{
const g=surfTakeoffGame();g.node('#surfAction').onpointerdown({preventDefault(){},pointerId:1});
assert.equal(g.run('surfSession.paddleStrokes'),1);assert.equal(g.run('paddleSurfStroke()'),false);
g.run('advanceSurfing(300);surfSession.paused=true');
const pose=g.run('JSON.stringify([surfSession,surfClock])');g.run('advanceSurfing(1000);draw();draw()');assert.equal(g.run('JSON.stringify([surfSession,surfClock])'),pose);
g.run('surfSession.paused=false');g.node('#challenge').showModal();const count=g.run('surfSession.paddleStrokes');assert.equal(g.run('paddleSurfStroke()'),false);assert.equal(g.run('surfSession.paddleStrokes'),count);g.node('#challenge').close();
g.run('for(let i=0;i<24&&surfSession.phase==="takeoff";i++){paddleSurfStroke();advanceSurfing(280)}');assert.equal(g.run('surfSession.phase'),'popup');
g.run('surfSession.paused=true');const pop=g.run('surfSession.popTime');g.run('advanceSurfing(1000);draw()');assert.equal(g.run('surfSession.popTime'),pop);
});
test('surf wave bonuses scale with size, bank once after pop-up, and accumulate across waves',()=>{
for(const [size,bonus] of [[.48,500],[.7,800],[1,1200]]){
const g=surfGame();
g.run(`prepareSurfTakeoff(${size});for(let i=0;i<30&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280)}`);
assert.equal(g.run('surfSession.phase'),'popup');assert.equal(g.run('surfSession.score'),0);
g.run('advanceSurfing(1150-surfSession.popTime)');
assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfSession.score'),bonus);
assert.equal(g.node('#surfScore').textContent,bonus.toLocaleString('en-US'));
g.run('surfSession.angle=Math.PI;surfSession.x=.3;advanceSurfing(100)');
assert.ok(g.run('surfSession.score')<bonus+1,'bonus is not repeated while riding');
g.run(`prepareSurfPaddleOut(true);prepareSurfTakeoff(${size});for(let i=0;i<30&&surfSession.phase==='takeoff';i++){paddleSurfStroke();advanceSurfing(280)};advanceSurfing(1150-surfSession.popTime)`);
assert.ok(g.run('surfSession.score')>=bonus*2);assert.ok(g.run('surfSession.score')<bonus*2+1);
}
const failed=surfTakeoffGame();failed.run('advanceSurfing(3600)');
assert.equal(failed.run('surfSession.phase'),'wipeout');assert.equal(failed.run('surfSession.score'),0);
});
test('surf ordinary riding earns only a few points per second without face-band bonuses',()=>{
const g=surfGame();g.run('setSurfTestRide();surfSession.x=.3;surfSession.y=.4;surfSession.angle=Math.PI;surfSession.speed=.65;advanceSurfing(1000)');
assert.equal(g.run('surfSession.phase'),'riding');
assert.ok(g.run('surfSession.score')>2);assert.ok(g.run('surfSession.score')<6);
assert.equal(g.run('surfSession.tricks.length'),0);
});
test('linked up and down carves build speed and deeper tube rides earn higher line points',()=>{
const pumped=surfGame(),coast=surfGame();
for(const g of [pumped,coast])g.run(`setSurfTestRide();surfSession.angle=Math.PI;surfSession.y=.45`);
for(const key of ['down','up','down','up'])pumped.run(`keys.clear();keys.add('${key}');advanceSurfing(750)`);
coast.run('advanceSurfing(3000)');
assert.equal(pumped.run('surfSession.phase'),'riding');
assert.ok(pumped.run('surfSession.speed')>coast.run('surfSession.speed')+.2);
assert.ok(pumped.run('surfSession.score')>coast.run('surfSession.score')+35);
const half=surfGame(),inside=surfGame(),open=surfGame();
for(const [g,x] of [[half,.80],[inside,.835],[open,.35]])g.run(`setSurfTestRide();surfSession.x=${x};surfSession.y=.4;surfSession.speed=.55;surfSession.angle=Math.PI`);
assert.equal(half.run('surfBarrelState().half'),true);assert.ok(inside.run('surfBarrelState().coverage')>.75);
for(const g of [half,inside,open])g.run('advanceSurfing(100)');
assert.ok(inside.run('surfSession.score')>half.run('surfSession.score'));
assert.ok(inside.run('surfSession.score')>open.run('surfSession.score'));
assert.match(half.node('#surfLine').textContent,new RegExp(half.run('surfBarrelState().lineMultiplier')+'×'));
});
test('surf tube points rise from 10x at entry to 50x deep inside, including fully hidden rides',()=>{
for(const size of [.48,.7,1]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.y=.4;surfSession.angle=Math.PI;surfSession.speed=.55;
function setTubeDistance(target){for(let i=0;i<20;i++)surfSession.x+=(target-surfBarrelState().distance)/440;}`);
for(const [distance,expected] of [[-46.9,10],[-24,20],[0,30],[23,40],[45,50],[54,50]]){
g.run(`setTubeDistance(${distance});updateSurfUI()`);
assert.ok(Math.abs(g.run('surfBarrelState().distance')-distance)<1e-6);
assert.equal(g.run('surfBarrelState().lineMultiplier'),expected);
assert.match(g.node('#surfLine').textContent,new RegExp(expected+'×'));
}
g.run('setTubeDistance(-60)');assert.equal(g.run('surfBarrelState().lineMultiplier'),1);
g.run('setTubeDistance(560)');assert.equal(g.run('surfBarrelState().lineMultiplier'),50);
for(const distance of [23,45]){
g.run(`setTubeDistance(${distance});surfSession.score=0;advanceSurfing(1)`);
assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfBarrelState().coverage'),1);
assert.equal(g.run('surfBarrelState().hidden'),true);
const expected=distance===23?40:50;
assert.ok(Math.abs(g.run('surfSession.score')-.0042*expected)<.0001);
assert.match(g.run('surfSession.message'),new RegExp(expected+'× LINE POINTS'));
}
g.run('surfSession.y=.95;setTubeDistance(45)');assert.equal(g.run('surfBarrelState().lineMultiplier'),1);
}
});
test('surf launch heights rise distinctly across the 90 to 100 percent speed band',()=>{
const peaks=[],times=[];
for(const percent of [90,92.5,95,97.5,100]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=.3;surfSession.y=.025;surfSession.angle=Math.PI+.6;surfSession.speed=.85*${percent}/100;requestSurfAir();advanceSurfing(16);keys.add('down');var peakAir=0,airDuration=0;while(surfSession.phase==='airborne'&&airDuration<4000){advanceSurfing(16);peakAir=Math.max(peakAir,surfSession.airHeight);airDuration+=16;}`);
assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfSession.lastTrick.name'),'Air');
peaks.push(g.run('peakAir'));times.push(g.run('airDuration'));
}
for(let i=1;i<peaks.length;i++){assert.ok(peaks[i]>peaks[i-1]+.12);assert.ok(times[i]>times[i-1]+100);}
assert.ok(peaks[4]>peaks[0]*2);assert.ok(peaks[4]<peaks[0]*2.4);
const g=surfGame();assert.ok(Math.abs(g.run('surfAirLaunchVelocity(.765)')-g.run('surfAirLaunchVelocity(.765-1e-6)'))<.0001,'no jump at 90 percent');
assert.equal(g.run('surfAirLaunchVelocity(.7)'),1.4+.7*.65);assert.equal(g.run('surfAirLaunchVelocity(1)'),g.run('surfAirLaunchVelocity(.85)'));
});
test('surf big-air camera keeps the spinning rider in frame and follows an aerial wipeout',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfSession.x=.8;surfSession.waveSize=1;surfSession.y=.012;surfSession.airHeight=1.6;surfSession.airSpin=Math.PI;var bigAirView=surfRideView();var bigAirCrest=surfRideCrest(bigAirView.riderX);var bigAirY=bigAirCrest+surfSession.y*(279-bigAirCrest)-surfSession.airHeight*85;var airOffset=surfAirCameraOffset();drawSurfGame()`);
assert.ok(g.run('airOffset')>0);assert.ok(Math.abs(g.run('bigAirY+airOffset')-42)<1e-8);
g.run("surfWipeout('Test aerial fall')");assert.ok(Math.abs(g.run('surfAirCameraOffset()')-g.run('airOffset'))<1e-8);
g.run('surfSession.phase="riding"');assert.equal(g.run('surfAirCameraOffset()'),0);
});
test('surf airs require Space, climbing at the crest, and enough speed; spins bank on a clean landing',()=>{
for(const [y,speed,angle,space] of [[.002,.65,Math.PI+.6,false],[.5,.65,Math.PI+.6,true],[.002,.3,Math.PI+.6,true],[.002,.65,Math.PI-.6,true]]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.y=${y};surfSession.angle=${angle};surfSession.speed=${speed};${space?"requestSurfAir();":''}advanceSurfing(32)`);
assert.equal(g.run('surfSession.phase'),'riding');
}
const g=surfGame();g.run(`setSurfTestRide();surfSession.y=.025;surfSession.angle=Math.PI+.6;surfSession.speed=.7;requestSurfAir();advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'airborne');
g.run(`keys.add('right');keys.add('down');advanceSurfing(1000*Math.PI*2/6.5);keys.delete('right');advanceSurfing(600);draw()`);
assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.score')>=500);assert.match(g.run('surfSession.message'),/Single Backflip/);
g.run('keys.clear();surfSession.phase="airborne";surfSession.airHeight=.001;surfSession.airV=-1;surfSession.airSpin=Math.PI;surfSession.angle=Math.PI-.5;advanceSurfing(16)');
assert.equal(g.run('surfSession.phase'),'wipeout');assert.equal(g.run('surfSession.wipeouts'),1);
});
test('three surf wipeouts or 90 seconds finish a heat, save a best score, and retain the rental',()=>{
const g=surfGame();g.run('surfSession.score=500');for(let i=0;i<3;i++){
g.run('setSurfTestRide();surfSession.y=1.02;surfSession.speed=.7;surfSession.angle=Math.PI/2;advanceSurfing(100);draw()');assert.equal(g.run('surfSession.phase'),'wipeout');assert.equal(g.run('surfSession.wipeouts'),i+1);g.run('advanceSurfing(SURF_WIPEOUT_TIME)');
}
assert.equal(g.run('surfSession.phase'),'results');assert.equal(g.run('state.surfRental'),true);assert.equal(g.run('state.crystals'),0);assert.equal(g.run('state.surfBest'),g.run('Math.floor(surfSession.score)'));assert.ok(g.run('state.surfBest')>=500);g.run('draw()');
g.run('stopSurfing();startSurfing();setSurfTestRide();surfSession.remaining=10;advanceSurfing(16)');assert.equal(g.run('surfSession.phase'),'results');assert.equal(g.run('surfSession.remaining'),0);
});
test('surf pausing and problem dialogs freeze the heat clock and wave motion',()=>{
const g=surfGame();g.run('setSurfTestRide();surfSession.paused=true');const clock=g.run('JSON.stringify([surfClock,surfSession.remaining,surfSession.x,surfSession.y])');g.run('advanceSurfing(3000)');assert.equal(g.run('JSON.stringify([surfClock,surfSession.remaining,surfSession.x,surfSession.y])'),clock);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(3000)');assert.equal(g.run('JSON.stringify([surfClock,surfSession.remaining,surfSession.x,surfSession.y])'),clock);g.node('#challenge').close();g.run('advanceSurfing(100)');assert.ok(g.run('surfSession.remaining')<90000);
});
test('surf rentals reload on safe beach ground and sessions clear on age and player changes',()=>{
const g=surfGame();g.run('keys.add("up");advanceSurfing(1000);save()');const restored=game(null,g.snapshot());assert.equal(restored.run('state.surfRental'),true);assert.equal(restored.run('onMainlandBeach()'),true);assert.equal(restored.run('surfSession'),null);
g.run('switchAge("9-10")');assert.equal(g.run('surfSession'),null);assert.equal(g.run('state.surfRental'),false);g.run('switchAge("11-12")');assert.equal(g.run('state.surfRental'),true);
g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;startSurfing()');g.node('#profileName').value='New Surfer';g.run('createProfile()');assert.equal(g.run('surfSession'),null);assert.equal(g.run('state.surfRental'),false);
});
test('surfing leaves an anchored ferry and the return-to-boat route intact',()=>{
const g=game();g.run('state.ferryTicket=true;state.crystals=70;buyBeachPass();boardFerry();player.x=SURF_SHACK.x;player.y=beachShoreY(player.x)-50;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(900);rentSurfboard();startSurfing();keys.add("up");advanceSurfing(1000);stopSurfing()');assert.equal(g.run('onMainlandBeach()'),true);assert.equal(g.run('canReturnToAnchoredBoat()'),true);assert.equal(g.run('state.surfRental'),true);g.run('returnToAnchoredBoat();advanceSwimming(900)');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),'ferry');
});

test('authenticated admin unlock sets the crystal balance and grants every purchase',()=>{
const g=game({crystals:30,earnedCrystals:50,solved:[],upgrades:['cottage']});
for(const password of ['', '11111', '1234', '12345', 'admin ']){
g.node('#adminPassword').value=password;g.run('applyAdminOverride()');
assert.equal(g.run('adminMode'),false);assert.equal(g.run('state.crystals'),30);
assert.equal(g.run('state.upgrades.length'),1);assert.equal(g.run('rocketAccess()'),false);
assert.match(g.node('#adminFeedback').textContent,/Incorrect password/);
}
const position=g.run('JSON.stringify([player.x,player.y])');
let prevented=false;g.node('#adminPassword').value='admin';
g.node('#adminOverrideForm').onsubmit({preventDefault(){prevented=true;}});
assert.equal(prevented,true);assert.equal(g.node('#adminPassword').value,'');
assert.equal(g.node('#adminOverrideForm').hidden,true);
assert.doesNotMatch(fs.readFileSync('dist/index.html','utf8'),/adminCrystalsForm|adminCrystalAmount/);
const checkPurchases=session=>{
assert.equal(session.run('state.crystals'),100000);
assert.equal(session.run('state.upgrades.join(",")'),'cottage,garden,bridge');
for(const key of ['beachPass','jetski','windsurfer','wakeboard','waterskis','surfRental','ferryTicket','fishingLure']){
assert.equal(session.run(`state.${key}`),true,key);
}
assert.equal(session.run('state.bait'),5);
assert.equal(session.run('speedboatUnlocked() && rocketAccess() && currentProfile().yachtPass'),true);
assert.equal(session.run('state.earnedCrystals'),50);
assert.equal(session.run('state.solved.length'),0);
assert.equal(session.run('totalCatches()'),0);
assert.equal(session.run('currentProfile().rocketFuel'),0);
assert.equal(session.run('state.ferryRemaining'),0);
};
checkPurchases(g);
assert.equal(g.run('JSON.stringify([player.x,player.y])'),position);
assert.equal(g.run('Boolean(boating||surfSession||rocketSession||yachtSession)'),false);
assert.match(g.node('#adminFeedback').textContent,/100,000 crystals/);
g.node('#exitAdminMode').onclick();
assert.equal(g.node('#adminOverrideForm').hidden,false);
checkPurchases(g);
const restored=game(null,g.snapshot());
assert.equal(restored.run('adminMode'),false);
checkPurchases(restored);
});

test('admin balance and rentals belong to the selected age while permanent gear follows the explorer',()=>{
const g=game();g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');
g.node('#adminPassword').value='admin';g.run("switchAge('9-10')");
assert.equal(g.node('#adminPassword').value,'');assert.equal(g.node('#adminOverrideForm').hidden,false);
assert.equal(g.run('state.crystals'),0);
assert.equal(g.run('state.surfRental||state.ferryTicket||state.windsurfer||state.wakeboard||state.waterskis||state.fishingLure'),false);
assert.equal(g.run('state.beachPass&&state.jetski&&speedboatUnlocked()&&rocketAccess()&&currentProfile().yachtPass'),true);
g.node('#profileName').value='Another explorer';g.run('createProfile()');
assert.equal(g.run('state.crystals'),0);assert.equal(g.node('#adminPassword').value,'');
assert.equal(g.run('Boolean(state.beachPass||state.jetski||speedboatUnlocked()||rocketAccess()||currentProfile().yachtPass)'),false);
g.run("switchProfile('legacy');switchAge('11-12')");
assert.equal(g.run('state.crystals'),100000);
assert.equal(g.run('state.surfRental&&state.ferryTicket'),true);
});

test('surf keyboard input catches waves, carves, pauses, and exits before normal map shortcuts run',()=>{
const g=surfTakeoffGame();g.run('let captured=false;const surfKey=key=>window.listeners.keydown.find(l=>l.capture).handler({key,target:{tagName:"CANVAS"},repeat:false,preventDefault(){},stopImmediatePropagation(){captured=true}});for(let i=0;i<24&&surfSession.phase==="takeoff";i++){surfKey(" ");advanceSurfing(280)};advanceSurfing(1200)');assert.equal(g.run('captured'),true);assert.equal(g.run('surfSession.phase'),'riding');
g.run('surfKey("ArrowLeft");surfKey(" ")');assert.equal(g.run('keys.has("arrowleft")&&keys.has(" ")'),true);g.run('surfKey("p")');assert.equal(g.run('surfSession.paused'),true);assert.equal(g.run('keys.size'),0);g.run('surfKey("p");surfKey("x")');assert.equal(g.run('surfSession'),null);assert.equal(g.run('onMainlandBeach()'),true);
});
test('surf view renders face, aerial, wipeout, and results across portrait and landscape proportions',()=>{
const g=surfTakeoffGame();for(const [width,height] of [[480,300],[480,900],[800,300]])for(const phase of ['paddling','takeoff','popup','riding','airborne','wipeout','results'])g.run(`WORLD.viewWidth=${width};WORLD.viewHeight=${height};surfSession.phase='${phase}';surfSession.popStartY=.13;surfSession.popTime=500;surfSession.airHeight=.4;surfSession.airSpin=Math.PI;surfSession.wipeoutTime=600;draw()`);
});

test('walking passes alternate the lifted shoe and settle both feet at rest',()=>{
const g=game();
for(const facing of ['up','down','left','right']){
const feet=phase=>Array.from(g.run(`walkingPose('${facing}',${phase}).legs`),leg=>leg.foot[1]);
const rest=feet(null),a=feet(0),b=feet(Math.PI);
assert.equal(rest[0],rest[1]);
assert.equal(a[0],rest[0]);assert.ok(a[1]<rest[1]);
assert.ok(Math.abs(b[1]-rest[1])<1e-9);assert.ok(b[0]<rest[0]);
}
});
test('mounted poses follow the tail beat and keep goggles and snorkel together during dives',()=>{
const g=game();
g.run(`swimming=true;player.x=600;player.y=310;
let mask,tube;directionalSwimGear=(x,y)=>mask=[x,y];swimSnorkel=(x,y)=>tube=[x,y]`);
for(const kind of ['shark','marlin'])for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
g.run(`sharkRide={kind:'${kind}',x:600,y:310,heading:${heading},phase:0,diveElapsed:0};
faceMovement(Math.cos(sharkRide.heading),Math.sin(sharkRide.heading));drawSharkRide()`);
const first=g.run('mask');
g.run('sharkRide.phase=2;drawSharkRide()');
assert.notDeepEqual(g.run('mask'),first);
g.run('sharkRide.diveElapsed=5400;drawSharkRide()');
assert.deepEqual(g.run('mask'),g.run('tube'));
g.run('sharkRide.diveElapsed=6500;mask=null;drawSharkRide()');
assert.equal(g.run('mask'),null);
assert.deepEqual([...g.run('tube')],[600,307]);
}
});
test('frisbee follow-through belongs to the thrower and the disc moves to the catching hand',()=>{
const g=game();
g.run(`Math.random=()=>.5;player.x=frisbeeHost(0).x;player.y=1737;startFrisbee(0);
const thrower=partner=>frisbeePose(frisbeeGame,partner);advanceFrisbee(650)`);
assert.ok(g.run('thrower(true).lean>0&&thrower(false).lean===0'));
g.run('advanceFrisbee(frisbeeGame.disc.duration*.85)');
assert.ok(g.run('thrower(false).arms[1].hand[0]>6'));
g.run('frisbeeAction()');
assert.equal(g.run('thrower(false).disc'),g.run('frisbeeGame.partner.color'));
g.run('frisbeeAction()');
assert.ok(g.run('thrower(false).lean>0&&thrower(true).lean===0'));
g.run('advanceFrisbee(220)');
assert.equal(g.run('thrower(false).lean'),0);
});
test('court players set with both hands and wind up toward each soccer pass',()=>{
const g=game();
for(const facing of ['up','down']){
const hit=g.run(`volleyPose('${facing}',null,1)`),ready=g.run(`volleyPose('${facing}',null,0)`);
assert.ok(hit.jump>ready.jump);
assert.ok(hit.arms.every(arm=>arm.hand[1]<-19));
assert.ok(ready.arms.every(arm=>arm.hand[1]>-10));
}
for(let i=0;i<4;i++){
g.run(`var court=VOLLEYBALL_COURTS[0],squad=beachSoccerPlayers(court,${i}*1450),passTime=${i}*1450`);
const kick=t=>g.run(`soccerKick(squad,${i},${t})`);
assert.ok(kick(-.12).swing<0&&kick(.06).swing>0);
assert.equal(kick(.35),null);
assert.equal(kick(0).direction,g.run(`Math.sign(squad[${(i+1)%4}].x-squad[${i}].x)`));
if(i)assert.ok(g.run('Math.abs(beachSoccerBall(court,passTime-.01).x-beachSoccerBall(court,passTime).x)<.01'));
}
});
test('drivers look into the actual hull turn in forward and reverse',()=>{
const g=game();
g.run(`let gaze;drawBoatDriverFace=(x,y,hair,girl,heading)=>gaze=heading;
boating=true;activeVessel='fishing';`);
for(const side of [-1,1])for(const direction of [-1,1]){
g.run(`player.x=1100;player.y=1400;boatPosition={x:1100,y:1400};resetBoatMotion();
boatMotion.velocity=${direction}*60;driveBoat(160,${direction},${side});
drawSeatedBoatRider(100,200,boatMotion.heading,boatMotion.roll)`);
assert.equal(Math.sign(g.run('gaze-boatMotion.heading')),side*direction);
}
});
test('casting grips mirror about the explorer through windup and release',()=>{
const g=game();
g.run(`player.x=600;player.y=350;const castGrip=(side,elapsed)=>fishingCastPose({x:600+side*90,y:341,elapsed}).hand`);
for(const time of [0,125,198,310,600,900]){
const a=g.run(`castGrip(-1,${time})`),b=g.run(`castGrip(1,${time})`);
assert.ok(Math.abs(a.x+b.x-1200)<1e-8&&Math.abs(a.y-b.y)<1e-8);
}
});
test('walking gait follows distance at any movement pace and does not advance while rendering',()=>{
const small=game(),large=game(),slower=game();for(const g of [small,large,slower])g.run('player.x=250;player.y=196');
for(let i=0;i<10;i++)small.run('moveExplorer(1,0)');for(let i=0;i<5;i++){large.run('moveExplorer(2,0)');slower.run('moveExplorer(1,0)');}
assert.ok(Math.abs(small.run('walkMotion.phase')-large.run('walkMotion.phase'))<1e-9);assert.ok(slower.run('walkMotion.phase')<small.run('walkMotion.phase'));assert.ok(small.run('walkingStep()')>0);
const phase=small.run('walkMotion.phase');small.run('for(let i=0;i<25;i++)draw()');assert.equal(small.run('walkMotion.phase'),phase);small.run('moveExplorer(0,0)');assert.equal(small.run('walkingStep()'),0);assert.equal(small.run('walkMotion.phase'),phase);
});
test('blocked walking stops the gait while diagonal slides animate only the distance actually moved',()=>{
const blocked=game(),free=game();for(const g of [blocked,free])g.run('player.x=250;player.y=196;moveExplorer(2,0)');const phase=blocked.run('walkMotion.phase');
blocked.run('player.x=186;player.y=140;keys.add("arrowright");moveExplorer(4,0)');assert.equal(blocked.run('player.x'),186);assert.equal(blocked.run('walkMotion.phase'),phase);assert.equal(blocked.run('walkingStep()'),0);
blocked.run('moveExplorer(4,3)');free.run('moveExplorer(0,3)');assert.equal(blocked.run('player.x'),186);assert.equal(blocked.run('player.y'),143);assert.ok(Math.abs(blocked.run('walkMotion.phase')-free.run('walkMotion.phase'))<1e-9);
});
test('walking phase stays still on boats and in water, and tracks court movement within bounds',()=>{
const g=game();g.run('player.x=250;player.y=196;moveExplorer(2,0)');const phase=g.run('walkMotion.phase');
g.run('state.catches={barracuda:5};launchBoat();moveExplorer(2,0)');assert.equal(g.run('walkMotion.phase'),phase);assert.equal(g.run('walkingStep()'),0);
g.run('boating=false;swimming=true;player.x=600;player.y=310;moveExplorer(2,0)');assert.equal(g.run('walkMotion.phase'),phase);assert.equal(g.run('walkingStep()'),0);
g.run('swimming=false;player.x=VOLLEYBALL_COURTS[0].x+50;player.y=VOLLEYBALL_COURTS[0].y+50;startVolleyball(0);moveExplorer(2,0)');assert.ok(g.run('walkMotion.phase')>phase);
g.run('player.x=volleyball.court.x+volleyball.court.w-9;moveExplorer(5,0)');assert.equal(g.run('walkingStep()'),0);
});

test('three frisbee-holding beachgoers invite play with X without triggering a dive',()=>{
const g=game();g.run('let frisbeePrevented=false;const frisbeeKey=(key,repeat=false)=>window.listeners.keydown.find(l=>!l.capture).handler({key,repeat,target:{tagName:"CANVAS"},preventDefault(){frisbeePrevented=true;}})');
for(const host of [0,3,5]){
g.run(`player.x=frisbeeHost(${host}).x;player.y=frisbeeHost(${host}).y+16;updateWaterControls();draw()`);
assert.equal(g.run('nearbyFrisbeeHost()'),host);assert.equal(g.node('#mapFrisbeeAction').hidden,false);
g.run('frisbeeKey("x",true)');assert.equal(g.run('frisbeeGame'),null);
g.run('frisbeeKey("x")');assert.equal(g.run('frisbeeGame.hostIndex'),host);assert.equal(g.run('frisbeePrevented'),true);assert.equal(g.run('swimming'),false);assert.equal(g.run('diveAnimation'),null);
assert.equal(g.node('#frisbeeHud').hidden,false);g.run('draw();frisbeeKey("Escape")');assert.equal(g.run('frisbeeGame'),null);assert.equal(g.node('#frisbeeHud').hidden,true);
}
});

test('frisbee partner throws, player catches and throws back, and catch streak increases',()=>{
const g=game();g.run('Math.random=()=>.5;player.x=frisbeeHost(0).x;player.y=1737;startFrisbee(0);advanceSwimming(650);draw()');
assert.equal(g.run('frisbeeGame.phase'),'incoming');g.run('advanceSwimming(frisbeeGame.disc.duration*.85)');assert.equal(g.run('canCatchFrisbee()'),true);
g.node('#mapFrisbeeAction').onclick();assert.equal(g.run('frisbeeGame.phase'),'holding');assert.equal(g.run('frisbeeGame.streak'),1);
g.node('#mapFrisbeeAction').onclick();assert.equal(g.run('frisbeeGame.phase'),'outgoing');
g.run('advanceSwimming(frisbeeGame.disc.duration+700);draw()');assert.equal(g.run('frisbeeGame.phase'),'incoming');
g.run('advanceSwimming(frisbeeGame.disc.duration*.85);frisbeeAction();draw()');assert.equal(g.run('frisbeeGame.streak'),2);assert.equal(g.run('frisbeeGame.best'),2);assert.equal(g.run('state.crystals'),0);
});

test('missed frisbee lands on reachable sand, can be picked up, and dialogs pause flight',()=>{
const g=game();g.run('Math.random=()=>.5;player.x=frisbeeHost(0).x;player.y=1737;startFrisbee(0);advanceSwimming(650);frisbeeGame.streak=2;frisbeeGame.best=2');
const elapsed=g.run('frisbeeGame.disc.elapsed');g.node('#challenge').showModal();g.run('advanceSwimming(500)');assert.equal(g.run('frisbeeGame.disc.elapsed'),elapsed);g.node('#challenge').close();
g.run('advanceSwimming(frisbeeGame.disc.duration+300);draw()');assert.equal(g.run('frisbeeGame.phase'),'missed');assert.equal(g.run('frisbeeGame.streak'),0);assert.equal(g.run('frisbeeGame.best'),2);
g.run('moveExplorer(1000,-1000);frisbeeAction()');assert.equal(g.run('frisbeeGame.phase'),'missed');assert.match(g.node('#frisbeeStatus').textContent,/Walk up/);
g.run('moveFrisbeePlayer(frisbeeGame.disc.to.x-player.x,frisbeeGame.disc.to.y-player.y);frisbeeAction();draw()');assert.equal(g.run('frisbeeGame.phase'),'holding');assert.equal(g.run('frisbeeGame.catches'),0);
});

test('frisbee sessions preserve anchored-boat access and clear on reload or player changes',()=>{
const g=game();g.run('state.crystals=50;buyBeachPass();state.ferryTicket=true;boardFerry();player.x=240;player.y=beachShoreY(240)-60;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(900);startFrisbee(0);draw()');
assert.equal(g.run('!!frisbeeGame'),true);assert.equal(g.run('canReturnToAnchoredBoat()'),false);
const x=g.run('player.x');g.run('returnToAnchoredBoat();visit(0);openFerry();openFishing()');assert.equal(g.run('player.x'),x);
g.run('save()');const restored=game(null,g.snapshot());assert.equal(restored.run('frisbeeGame'),null);assert.equal(restored.run('canReturnToAnchoredBoat()'),true);
g.run('leaveFrisbee()');assert.equal(g.run('canReturnToAnchoredBoat()'),true);
g.run('startFrisbee(0)');g.node('#profileName').value='Frisbee friend';g.run('createProfile()');assert.equal(g.run('frisbeeGame'),null);assert.equal(g.node('#frisbeeHud').hidden,true);
});

test('power refilled by admin activation survives an immediate refresh',()=>{
const g=game({power:0,solved:[],upgrades:[]});
g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');
const restored=game(null,g.snapshot());
assert.equal(restored.run('adminMode'),false);
assert.equal(restored.run('state.power'),100);
assert.equal(restored.run('currentProfile().power'),100);
assert.equal(restored.node('#powerValue').textContent,'100 / 100');
});

test('earned and partially drained power survive refresh for the active explorer',()=>{
const g=game({power:0,solved:[],upgrades:[]});
g.run('openQuestion(0)');g.node('#answer').value=g.run('String(questions[0].answer)');g.run('checkAnswer()');
assert.equal(game(null,g.snapshot()).run('state.power'),20);
g.node('#challenge').close();g.run('swimming=true;player.x=600;player.y=350;advancePower(2000)');
const restored=game(null,g.snapshot());assert.ok(Math.abs(restored.run('state.power')-(20-1/3))<1e-9);
g.node('#profileName').value='Refresh explorer';g.run('createProfile();state.power=42;save()');
const named=game(null,g.snapshot());assert.equal(named.run('profileId'),'p1');assert.equal(named.run('state.power'),42);
});

test('authenticated admin mode refills saved power and does not consume it',()=>{
const g=game({power:0,solved:[],upgrades:[]});g.node('#adminPassword').value='wrong';g.run('applyAdminOverride()');assert.equal(g.run('adminMode'),false);assert.equal(g.run('hasSwimPower()'),false);
g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');assert.equal(g.run('adminMode'),true);assert.equal(g.run('hasSwimPower()'),true);assert.equal(g.node('#powerValue').textContent,'100%');assert.equal(g.node('#powerBar').style.width,'100%');assert.equal(g.node('#exitAdminMode').hidden,false);
g.run('startDive({x:600,y:350});advanceSwimming(700);advancePower(180000)');assert.equal(g.run('swimming'),true);assert.equal(g.run('state.power'),100);assert.equal(g.run('currentProfile().power'),100);
g.run('returnBoat();state.catches={barracuda:5};launchBoat()');assert.equal(g.run('boating'),true);
});
test('authenticated admin surfing preserves energy through paddling, wave phases, retries and swimming exits',()=>{
const g=game({beachPass:true,power:12,crystals:20,solved:[],upgrades:[]});
g.node('#adminPassword').value='admin';g.node('#adminOverrideForm').onsubmit({preventDefault(){}});
g.run('player.x=SURF_SHACK.x;player.y=SURF_SHACK.y;openSurfShack()');
assert.equal(g.run('surfSession.phase'),'paddling');
const unchanged=()=>{
assert.equal(g.run('adminMode'),true);
assert.equal(g.run('state.power'),100);
assert.equal(g.run('currentProfile().power'),100);
assert.equal(g.node('#powerValue').textContent,'100%');
};
g.run('keys.add("up");for(let i=0;i<1500;i++)advanceSwimming(40);keys.clear()');unchanged();
for(const phase of ['takeoff','popup','riding','airborne','wipeout']){
g.run(`prepareSurfTakeoff();Object.assign(surfSession,{phase:${JSON.stringify(phase)},popTime:0,wipeoutTime:0,airHeight:1,airV:1});for(let i=0;i<25;i++)advanceSwimming(40)`);
unchanged();
}
g.run('finishSurfHeat()');g.node('#surfRetry').onclick();
assert.equal(g.run('surfSession.phase'),'paddling');unchanged();
g.run('exitSurfing();advanceSwimming(1000)');assert.equal(g.run('swimming'),true);unchanged();
g.run('exitAdminMode();advanceSwimming(1000)');assert.ok(g.run('state.power')<100);
});

test('exiting admin mode restores normal limits and safely lands a zero-power swimmer',()=>{
const g=game({power:0,solved:[],upgrades:[]});g.node('#adminPassword').value='admin';g.run('applyAdminOverride();state.power=0;swimming=true;player.x=600;player.y=350');g.node('#exitAdminMode').onclick();assert.equal(g.run('adminMode'),false);assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('hasSwimPower()'),false);assert.equal(g.node('#powerValue').textContent,'0 / 100');assert.equal(g.node('#exitAdminMode').hidden,true);
});
test('admin unlimited power ends on reload or changing players, levels, or adventure progress',()=>{
const g=game({power:12,solved:[],upgrades:[]});const enable=()=>{g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');};
enable();const restored=game(null,g.snapshot());assert.equal(restored.run('adminMode'),false);assert.equal(restored.run('state.power'),100);
g.run('switchAge("9-10")');assert.equal(g.run('adminMode'),false);enable();g.node('#profileName').value='Normal Power Player';g.run('createProfile()');assert.equal(g.run('adminMode'),false);
enable();g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('adminMode'),false);
});

test('dragon fire touching a standing player creates a small hair flame that follows the head',()=>{
const g=game();g.run('player.x=PET_DRAGON_HOME.x+50;player.y=PET_DRAGON_HOME.y;state.power=37;petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)');assert.equal(g.run('!!playerHairEffect'),true);assert.equal(g.run('petDragonFire.hitPlayer'),true);assert.equal(g.run('state.power'),37);
g.run('const originalPolygon=polygon;let flameShapes=[];polygon=(points,color,dy)=>{if(color==="#e88437")flameShapes.push(points);originalPolygon(points,color,dy)};drawPlayerHairEffect()');const before=g.run('JSON.stringify(flameShapes[0][0])');assert.notEqual(before,undefined);
g.run('player.x+=8;player.y+=3;drawPlayerHairEffect()');assert.equal(g.run('flameShapes[1][0][0]-flameShapes[0][0][0]'),8);assert.equal(g.run('flameShapes[1][0][1]-flameShapes[0][0][1]'),3);
g.run('advancePlayerHairEffect(100);advancePetDragonFire(16)');assert.equal(g.run('playerHairEffect.elapsed'),100);
});
test('hair flame becomes smoke and clears without retriggering during the same breath',()=>{
const g=game();g.run('player.x=PET_DRAGON_HOME.x+50;player.y=PET_DRAGON_HOME.y;petDragonFire={elapsed:200,duration:850};checkPlayerDragonFireHit();const originalEllipse=ellipse,originalPolygon=polygon;let effects=[];ellipse=(...args)=>{effects.push(args[4]);originalEllipse(...args)};polygon=(points,color,dy)=>{effects.push(color);originalPolygon(points,color,dy)};drawPlayerHairEffect()');assert.equal(g.run('effects.includes("#e88437")'),true);assert.equal(g.run('effects.includes("#92938b")'),false);
g.run('advancePlayerHairEffect(750);effects=[];drawPlayerHairEffect()');assert.equal(g.run('effects.includes("#e88437")'),false);assert.equal(g.run('effects.includes("#92938b")'),true);
g.run('advancePlayerHairEffect(950);checkPlayerDragonFireHit()');assert.equal(g.run('playerHairEffect'),null);
});
test('dragon fire misses players outside the plume and never ignites its mounted rider',()=>{
const g=game();for(const [dx,dy] of [[-40,0],[120,0],[50,-50],[50,50]]){g.run(`playerHairEffect=null;petDragonFire={elapsed:200,duration:850};player.x=PET_DRAGON_HOME.x+${dx};player.y=PET_DRAGON_HOME.y+${dy};checkPlayerDragonFireHit()`);assert.equal(g.run('playerHairEffect'),null);}
g.run('player.x=PET_DRAGON_HOME.x+50;player.y=PET_DRAGON_HOME.y;dragonFlight={stage:"flying"};checkPlayerDragonFireHit()');assert.equal(g.run('playerHairEffect'),null);
});
test('hair fire pauses with dialogs and clears when changing math levels or explorers',()=>{
const g=game();g.run('playerHairEffect={elapsed:250}');g.node('#challenge').showModal();g.run('advancePlayerHairEffect(1000)');assert.equal(g.run('playerHairEffect.elapsed'),250);g.node('#challenge').close();g.run('switchAge("9-10")');assert.equal(g.run('playerHairEffect'),null);
g.run('playerHairEffect={elapsed:100}');g.node('#profileName').value='Smoke-free explorer';g.run('createProfile()');assert.equal(g.run('playerHairEffect'),null);
});

test('wakeboard controls carve the rider while the tow boat follows identical programmed positions',()=>{
const a=game(),b=game();
for(const g of [a,b])g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding()');
a.run('keys.add("up")');b.run('keys.add("down")');
for(let i=0;i<10;i++){a.run('advanceSwimming(20)');b.run('advanceSwimming(20)');}
assert.equal(a.run('JSON.stringify(wakeboardRide.boat)'),b.run('JSON.stringify(wakeboardRide.boat)'));
assert.ok(b.run('player.y')-a.run('player.y')>6);assert.equal(a.run('wakeboardRide.heading'),b.run('wakeboardRide.heading'));
});

function straightWakeboardRun(){
const g=game();
g.run(`state.wakeboard=true;visitWatersportsDock();startWakeboarding();
const ride=wakeboardRide,start=WAKEBOARD_COURSE.loopStart,pose=wakeboardCoursePose(start);
Object.assign(ride,{boat:{x:pose.x,y:pose.y},heading:pose.heading,courseDistance:start,velocity:140,rider:initialWakeboardRider(pose,pose.heading)});
syncWakeboardRider(ride);
advanceWakeboarding(1600)`);
return g;
}

test('a hard cut carries speed past the tow speed before the line reloads',()=>{
const g=straightWakeboardRun();
g.run(`keys.add('up');advanceWakeboarding(800);keys.clear();keys.add('down');
const forward=()=>ride.rider.vx*Math.cos(ride.heading)+ride.rider.vy*Math.sin(ride.heading);
advanceWakeboarding(16);const exitSpeed=forward()`);
assert.ok(g.run('!ride.taut&&exitSpeed>WAKEBOARD_SPEED*1000'));
g.run('advanceWakeboarding(320)');
assert.ok(g.run('!ride.taut&&forward()>0&&forward()<exitSpeed'));
g.run('for(let i=0;i<60&&!ride.taut;i++)advanceWakeboarding(16)');
assert.ok(g.run('ride.taut&&ride.sink<.1'));
});

test('Space gives a small flat-water hop and a taut arc under the raised ski bar',()=>{
const g=straightWakeboardRun();
g.run(`const pressSpace=repeat=>window.listeners.keydown.find(l=>!l.capture).handler({key:' ',repeat,target:canvas,preventDefault(){}});
const reach=()=>{const a=wakeboardTowPoint(ride.boat,ride.heading);return Math.hypot(player.x-a.x,player.y-a.y)};
const initial=reach();
pressSpace(true)`);
assert.ok(!g.run('ride.airborne'));
g.run('pressSpace(false);const launchSpeed=ride.verticalSpeed;advanceWakeboarding(128);const speed=ride.verticalSpeed;pressSpace(true)');
assert.ok(g.run('!ride.spin'));

assert.ok(g.run('launchSpeed>65&&ride.airborne&&ride.verticalSpeed===speed&&ride.lift>5&&ride.lift<10&&reach()>initial'));
assert.ok(g.run(`(()=>{
 for(let i=0;i<28&&ride.airborne;i++){
  advanceWakeboarding(16);
  const length=Math.hypot(reach()-WAKEBOARD_HANDLE,TOW_PIN-6-ride.lift);
  if(length>WAKEBOARD_ROPE+1e-6||WAKEBOARD_ROPE-length>(ride.airborne?1e-6:.5))return false;
 }
 return !ride.airborne&&!ride.spin&&ride.landing>0;
})()`));
});

test('a clean wake launch adds hang time for a late roll at the same peak height',()=>{
const g=straightWakeboardRun();
g.run(`ride.wave={crest:10,offset:0};jumpWakeboard();
advanceWakeboarding(672);jumpWakeboard('f');advanceWakeboarding(400)`);
assert.ok(g.run('ride.airborne&&ride.spin.progress>=.96'));
assert.ok(g.run('Math.abs(ride.peak-29)<.5'));
g.run('advanceWakeboarding(80)');
assert.ok(g.run('!ride.airborne&&!ride.pickup&&ride.heat.tricks===150'));
});

test('airborne 360 passes the taut handle behind the back once and resets on landing',()=>{
const g=straightWakeboardRun();
g.run(`ride.wave={crest:10,offset:0};jumpWakeboard();advanceWakeboarding(32)`);
const button=g.node('#mapWakeboardJump');
assert.match(button.textContent,/360/);
button.onclick();
g.run(`const spin=ride.spin,quarter=spin.duration/4;
const spinPose=()=>watersportsRiderPose(ride);
advanceWakeboarding(quarter)`);
assert.ok(g.run('ride.spin===spin&&spinPose().release.join()==="0,1"'));
g.run('advanceWakeboarding(quarter);const back=spinPose(),bar=wakeboardHandle(ride)');
assert.ok(g.run('back.release.every(x=>x===0)&&back.facing[0]*bar.dx+back.facing[1]*bar.dy<-.99'));
assert.ok(g.run('(bar.x-back.chest[0])*back.facing[0]+(bar.y-back.chest[1])*back.facing[1]<0'));
g.run('advanceWakeboarding(quarter)');
assert.ok(g.run('spinPose().release.join()==="1,0"'));
g.run('advanceWakeboarding(quarter)');
assert.ok(g.run('ride.spin===spin&&spin.progress===1&&spinPose().release.every(x=>x===0)'));
g.run('advanceWakeboarding(100)');
assert.ok(g.run('ride.airborne&&ride.spin.progress===1'));
g.run('advanceWakeboarding(100)');
assert.ok(g.run('!ride.airborne&&!ride.spin&&!ride.pickup'));
assert.match(button.textContent,/Jump/);
assert.equal(button.disabled,false);
});

function wakeboardKeys(){
const g=straightWakeboardRun();
g.run(`const press=(key,repeat=false)=>window.listeners.keydown.find(l=>!l.capture).handler({key,repeat,target:canvas,preventDefault(){}});
const release=key=>window.listeners.keyup[0].handler({key});
const lowJump=key=>{press(' ');advanceWakeboarding(64);press(key);advanceWakeboarding(480);};`);
return g;
}

function wakeboardTrickRun(cut=640){
const g=wakeboardKeys();
g.run(`keys.add('up');advanceWakeboarding(${cut});keys.clear();keys.add('down');
for(let i=0;i<90;i++){
 advanceWakeboarding(16);
 if(ride.wave?.offset<=0){press(' ');break;}
}
keys.clear();
const land=()=>{for(let i=0;i<110&&ride.airborne;i++)advanceWakeboarding(16);};`);
assert.ok(g.run('ride.airborne'));
return g;
}

test('wakeboard Space taps extend a continuous 360 to 540 or 720 and score only the final spin',()=>{
for(const taps of [1,2,3]){
const g=wakeboardTrickRun();
g.run("press(' ');advanceWakeboarding(96);press(' ',true)");
assert.equal(g.run('ride.spin.trick'),'360');
for(let i=1;i<taps;i++){
 const button=g.node('#mapWakeboardJump');
 assert.match(button.textContent,i===1?/540/:/720/);
 const heading=g.run('watersportsRiderPose(ride).heading');
 if(taps===2)button.onclick();else g.run("press(' ')");
 assert.ok(Math.abs(g.run('watersportsRiderPose(ride).heading')-heading)<1e-8);
 g.run('advanceWakeboarding(96);drawWatersports()');
}
if(taps===3)g.run("press(' ')");
g.run('land()');
assert.ok(g.run('!ride.pickup&&!ride.spin&&!ride.combo&&ride.heat.falls===0'));
assert.equal(g.run('ride.heat.lastTrick'),String(180+taps*180));
assert.equal(g.run('ride.heat.tricks'),100*taps);
assert.equal(g.run('!!ride.switchStance'),taps===2);
}
});

test('wakeboard combinations play in order and award both tricks on one landing',()=>{
const g=wakeboardTrickRun();
g.run("press(' ');advanceWakeboarding(128);press('f');advanceWakeboarding(420)");
assert.ok(g.run("ride.spin.trick==='f'&&ride.heat.score===0"));
g.run('land()');
assert.equal(g.run('ride.heat.lastTrick'),'360 + Front roll');
assert.ok(g.run('ride.heat.tricks===250&&ride.heat.height===Math.round(ride.peak*4)&&!ride.pickup'));
const held=wakeboardTrickRun();
held.run("press('b');press('r');release('r');land()");
assert.equal(held.run('ride.heat.lastTrick'),'Back roll + Superman');
});

test('wakeboard spins and combinations require both enough height and enough time',()=>{
const medium=wakeboardTrickRun(528);
medium.run("press(' ');press(' ');land()");
assert.equal(medium.run('ride.heat.lastTrick'),'540');
for(const moves of ["press(' ');press(' ');press(' ')","press(' ');press('f')","advanceWakeboarding(860);press(' ');press(' ');press(' ')"]){
const g=wakeboardTrickRun(moves.startsWith('advance')?640:528);
g.run(moves+';land()');
assert.ok(g.run('ride.pickup&&ride.heat.falls===1&&ride.heat.score===0&&!ride.combo'));
}
});

test('wakeboard jumps get full lip boost slightly early or late, tapering to a flat hop',()=>{
const g=straightWakeboardRun();
g.run(`const approach={...ride.rider};
const launch=offset=>{
 ride.rider={...approach};ride.airborne=false;
 ride.wave=offset===null?null:{crest:10,offset};
 jumpWakeboard();
 return ride.verticalSpeed**2/(2*ride.jumpGravity);
};
const full=launch(0),flat=launch(null)`);
for(const side of [-1,1]){
 assert.equal(g.run(`launch(${side*3})`),g.run('full'));
 assert.ok(g.run(`launch(${side*8})<full&&launch(${side*8})>flat`));
 assert.equal(g.run(`launch(${side*15})`),g.run('flat'));
}
});

test('wakeboard heat scores a real cross-wake 360 once and saves the age record',()=>{
const g=wakeboardTrickRun(624);
g.run(`press(' ');land();
const heat=ride.heat,points=heat.score;
advanceSwimming(80)`);
assert.ok(g.run('heat.height===Math.round(ride.peak*4)&&heat.tricks===100&&heat.landings>150'));
assert.ok(g.run('points===heat.height+heat.tricks+heat.landings&&heat.score===points'));
assert.match(g.node('#wakeBonus').textContent,/PERFECT CREST/);
const restored=game(null,g.snapshot());
assert.equal(restored.run('state.wakeboardBest'),g.run('points'));
assert.equal(restored.run('wakeboardRide'),null);
assert.equal(restored.run("switchAge('7-8');state.wakeboardBest"),0);
});

test('wakeboard heat rewards difficulty, softer impact and the opposite crest most',()=>{
const g=straightWakeboardRun();
g.run(`function award(trick,speed,side,height){
 const sample={peak:40,launchSide:1,wave:{side,crest:10,height},touchdown:{},heat:{score:0,height:0,tricks:0,landings:0}};
 scoreWakeboardJump(sample,{combo:trick?[{trick}]:[],speed});
 return sample.heat.score;
}`);
assert.ok(g.run("award('r',120,1,10)>award('b',120,1,10)&&award('f',120,1,10)>award('360',120,1,10)"));
assert.ok(g.run('award(null,80,1,10)>award(null,140,1,10)'));
assert.ok(g.run('award(null,140,-1,10)>award(null,140,-1,5)&&award(null,140,-1,5)>award(null,140,1,10)'));
});

test('wakeboard heat ignores missed pickups and ends on the fifth wipeout',()=>{
const g=wakeboardKeys();
g.run("lowJump('f');advanceSwimming(ride.pickup.duration+100)");
assert.ok(g.run('ride.pickup.missed&&ride.heat.falls===1&&ride.heat.score===0'));
assert.equal(g.node('#wakeFalls').textContent,'4 wipeouts left');
for(let fall=2;fall<=5;fall++){
g.run(`for(let i=0;i<1200&&ride.pickup;i++){
 advanceWakeboarding(16);
 if(ride.pickup&&!ride.pickup.grabbed&&pickupLine(ride).close)press('e');
}
advanceWakeboarding(400);lowJump('f')`);
assert.equal(g.run('ride.heat.falls'),fall);
if(fall===4)assert.equal(g.node('#wakeFalls').textContent,'1 wipeout left');
}
assert.ok(g.run('ride.heat.falls===5&&!wakeboardRide&&!wakeboardBoatTrip&&nearWatersportsDock()'));
assert.equal(g.node('#wakeResults').open,true);
assert.equal(g.node('#wakeReason').textContent,'5 wipeouts!');
g.node('#wakeAgain').onclick();
assert.ok(g.run('!wakeboardRide.heat.falls&&!wakeboardRide.heat.score'));
assert.equal(g.node('#wakeFalls').textContent,'5 wipeouts left');
});

test('waterskis leave the wakeboard scoreboard hidden',()=>{
const g=game();
g.run('visitWatersportsDock()');
g.run("state.waterskis=true;startWakeboarding('waterskis')");
assert.ok(g.run('wakeboardRide&&!wakeboardRide.heat'));
assert.equal(g.node('#wakeHeat').hidden,true);
});

test('front roll, back roll and Superman need air, accept a single press and land from a high wake',()=>{
for(const key of ['f','b','r']){
const g=wakeboardKeys();
g.run(`press('${key}');ride.wave={crest:10,offset:0};press(' ');advanceWakeboarding(64);press('${key}',true)`);
assert.ok(g.run('ride.airborne&&!ride.spin'));
g.run(`press('${key}');release('${key}');advanceWakeboarding(400);drawWatersports()`);
assert.equal(g.run('ride.spin.trick'),key);
g.run('advanceWakeboarding(700)');
assert.ok(g.run('ride.landing>0&&!ride.pickup&&!ride.airborne'));
}
});

test('holding Superman pauses extension but leaves a fixed recovery before touchdown',()=>{
for(const held of [480,700,760,1000]){
const g=wakeboardKeys();
g.run(`ride.wave={crest:10,offset:0};press(' ');advanceWakeboarding(64);press('r');
advanceWakeboarding(360);const apexPose=ride.spin.progress;
press('r',true);advanceWakeboarding(120);`);
assert.ok(g.run('apexPose===.5&&ride.spin.progress===.5'));
g.run(`advanceWakeboarding(${held}-480);release('r');advanceWakeboarding(1120-${held})`);
assert.equal(g.run('!!ride.pickup'),held>700);
assert.ok(g.run('!ride.spin&&!ride.airborne'));
}
});

test('pickup holds a straight offshore heading before the first U-turn',()=>{
const g=wakeboardKeys();
g.run(`lowJump('b');const p=ride.pickup;
const straight=pickupBoatPose(p,160/p.length)`);
assert.ok(g.run('p.circle&&p.run>=160&&deepWater(straight.x,straight.y)'));
assert.ok(g.run('straight.heading===p.heading&&Math.abs(straight.y-p.origin.y)<1e-6'));
assert.ok(g.run('Math.abs(straight.x-p.origin.x+160)<1e-6'));
});

test('the swimmer is inside the return turn when the rope sweeps within reach',()=>{
for(const bank of [-1,1]){
const g=wakeboardKeys();
g.run(`lowJump('b');const p=ride.pickup;p.bank=${bank};
advanceWakeboarding(.75*p.duration-p.elapsed);
const line=pickupLine(ride),dx=player.x-ride.boat.x,dy=player.y-ride.boat.y;
const insideTurn=(x,y)=>p.bank*(y*Math.cos(ride.heading)-x*Math.sin(ride.heading));
const mid=line.points[12];`);
assert.ok(g.run('p.circle&&line.close&&!line.handle'));
assert.ok(g.run('Math.abs(insideTurn(dx,dy)-p.radius)<.01'));
assert.ok(g.run('insideTurn(mid.x-line.a.x,mid.y-line.a.y)>30'));
}
});

test('pickup rope trails both turns, reaches the hand and straightens under pull',()=>{
for(const bank of [-1,1]){
const g=wakeboardKeys();
g.run(`lowJump('f');const p=ride.pickup;p.bank=${bank};
const curve=()=>{
 const {points}=pickupLine(ride),a=points[0],m=points[12],b=points.at(-1);
 return Math.hypot(m.x-(a.x+b.x)/2,m.y-(a.y+b.y)/2);
};
advanceWakeboarding(.24*p.duration-p.elapsed);
const arc=pickupLine(ride),length=arc.points.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q.x-arc.points[i].x,q.y-arc.points[i].y),0);`);
assert.ok(g.run('curve()>10&&Math.abs(length-WAKEBOARD_ROPE)<.1'));
g.run("advanceWakeboarding(.62*p.duration);press('e');const loose=curve()");
assert.ok(g.run('p.grabbed&&!p.held&&loose>5'));
g.run('advanceWakeboarding(.09*p.duration)');
assert.ok(g.run('curve()<loose&&pickupLine(ride).points.some(q=>Math.hypot(q.x-player.x,q.y-player.y)<3)'));
}
});

test('low tricks wipe out, circle safely and offer the rope again after a missed pass',()=>{
for(const key of ['f','b','r',' ']){
const g=wakeboardKeys();
g.run(`lowJump('${key}');const p=ride.pickup,at={x:player.x,y:player.y};press('e');drawWatersports()`);
assert.ok(g.run('p.radius>0&&!p.grabbed'));
g.node('#challenge').showModal();
const paused=g.run('p.elapsed');
g.run("advanceWakeboarding(500);press('e')");
assert.equal(g.run('p.elapsed'),paused);
g.node('#challenge').close();
g.run(`for(let i=0;i<2*p.duration;i+=16){
 advanceWakeboarding(16);
 if(!wakeboardHullClear(ride.boat,ride.heading)||Math.hypot(player.x-ride.boat.x,player.y-ride.boat.y)<55)throw Error('unsafe circle');
 if(p.missed&&pickupLine(ride).close)break;
}
drawWatersports();press('e',true)`);
assert.ok(g.run('p.missed&&!p.grabbed&&pickupLine(ride).close&&!pickupLine(ride).handle'));
g.run("press('e');const startDistance=pickupLine(ride).d;advanceWakeboarding(480);drawWatersports()");
assert.ok(g.run('p.grabbed&&!p.held&&pickupLine(ride).d>startDistance&&player.x===at.x&&player.y===at.y'));
g.run('advanceWakeboarding(p.duration-p.elapsed+300)');
assert.ok(g.run('p.held&&!ride.pickup&&wakeboardRide===ride&&ride.taut&&!wakeboardBoatTrip'));
}
});

test('loose tow handle skips, splashes and settles on grab without moving the pickup target',()=>{
const g=wakeboardKeys();
g.run(`lowJump('b');const p=ride.pickup;
let airborneTip=false,impact=false;
for(let i=0;i<100;i++){
 advanceWakeboarding(16);
 airborneTip||=p.skip?.height>0;
 impact||=!!p.skip?.splash;
}
const beforeDraw=JSON.stringify(p.skip),target=JSON.stringify(pickupLine(ride));
drawWatersports();drawWatersports();`);
assert.ok(g.run('airborneTip&&impact&&JSON.stringify(p.skip)===beforeDraw'));
assert.ok(g.run('JSON.stringify(pickupLine(ride))===target'));
g.run("advanceWakeboarding(.75*p.duration-p.elapsed);press('e')");
assert.ok(g.run('p.grabbed&&!p.skip'));
});

test('the returning boat drags a bouncing handle until docking',()=>{
const g=straightWakeboardRun();
g.run(`finishWakeboarding();const trip=wakeboardBoatTrip,h=trip.loose;
let landed=false,bounced=false;
for(let i=0;i<120;i++){
 advanceReturningWakeboardBoat(16);
 if(h.splash)landed=true;
 if(landed&&h.height>0)bounced=true;
 const a=wakeboardTowPoint(trip.boat,trip.heading);
 if(h.height<0||Math.hypot(h.x-a.x,h.y-a.y)>WAKEBOARD_ROPE+.001)throw Error('loose handle escaped line');
}
drawWatersports();`);
assert.ok(g.run('landed&&bounced'));
g.node('#challenge').showModal();
g.run('const pausedHandle=JSON.stringify(h);advanceReturningWakeboardBoat(300)');
assert.ok(g.run('JSON.stringify(h)===pausedHandle'));
g.node('#challenge').close();
g.run('advanceReturningWakeboardBoat(70000)');
assert.ok(g.run('!wakeboardBoatTrip'));
});

test('a late handle grab resumes towing without launching the rider into the boat',()=>{
const g=wakeboardKeys();
g.run(`lowJump('b');const p=ride.pickup;
advanceWakeboarding(p.duration-p.elapsed);
press('e');`);
assert.ok(g.run('p.held'));
g.run(`for(let i=0;i<90;i++){
 const x=player.x,y=player.y;
 // A short remainder after the fixed 16 ms step must not amplify pickup corrections.
 advanceWakeboarding(16.1);
 if(Math.hypot(player.x-x,player.y-y)>3||Math.hypot(ride.rider.vx,ride.rider.vy)>160)throw Error('pickup speed spike');
 if(Math.hypot(player.x-ride.boat.x,player.y-ride.boat.y)<WAKEBOARD_ROPE)throw Error('rider rushed the stern');
}`);
assert.ok(g.run('wakeboardRide===ride&&!ride.pickup&&ride.taut&&ride.velocity>60'));
});

test('a clear water fall cancels the trick and offers a pickup after a wide cut',()=>{
const g=wakeboardKeys();
g.run(`const eye=wakeboardTowPoint(ride.boat,ride.heading),angle=ride.heading+.58;
const from={x:eye.x-(towSpan()+WAKEBOARD_HANDLE)*Math.cos(angle),y:eye.y-(towSpan()+WAKEBOARD_HANDLE)*Math.sin(angle),vx:-110,vy:100};
press(' ');press('f');crashWakeboarder(ride,{kind:'boat'},from,from);
const path=ride.pickup;
advanceWakeboarding(path.duration-260);drawWatersports()`);
assert.ok(g.run('!ride.airborne&&!ride.spin&&pickupLine(ride).close'));
g.run("press('e');advanceWakeboarding(1400)");
assert.ok(g.run('wakeboardRide===ride&&!ride.pickup&&ride.taut'));
});

test('pickup accepts the passing handle directly and X can abandon the circle',()=>{
const g=wakeboardKeys();
g.run(`lowJump('b');const p=ride.pickup;
for(let i=0;i<p.duration;i+=16){advanceWakeboarding(16);const l=pickupLine(ride);if(l.close&&l.handle)break;}
updateWaterControls()`);
assert.equal(g.node('#wakeGrab').disabled,false);
g.node('#wakeGrab').onclick();
assert.ok(g.run('p.held'));
g.run('advanceWakeboarding(1400)');
assert.ok(g.run('!ride.pickup&&ride.taut'));
g.run("lowJump('r');advanceWakeboarding(850);press('x')");
assert.ok(g.run('swimming&&!wakeboardRide&&wakeboardBoatTrip'));
g.run('advanceReturningWakeboardBoat(70000)');
assert.ok(g.run('!wakeboardBoatTrip'));
});

test('wakeboard cuts load either ramp, clear the wash and land with a new trail',()=>{
for(const direction of ['up','down']){
const g=straightWakeboardRun();
assert.equal(g.run('ride.lift'),0,'coasting in the wash stays grounded');
g.run(`keys.add('${direction}');advanceWakeboarding(800);keys.clear();keys.add('${direction==='up'?'down':'up'}');
let climbed=false;
for(let i=0;i<80;i++){
 advanceWakeboarding(16);
 if(!ride.airborne&&ride.wave?.offset>0&&ride.lift>1)climbed=true;
 if(climbed&&ride.wave?.offset<=0){
 if(ride.airborne)throw Error('automatic jump');
 jumpWakeboard();break;
 }
}`);
assert.ok(g.run('climbed&&ride.airborne&&ride.wave.offset<=0'));
g.run('const launchY=player.y,lastSpray=watersportsRiderWake.wakeSerial;advanceWakeboarding(300)');
assert.ok(g.run('ride.lift>25&&ride.airborne'));
assert.equal(g.run('watersportsRiderWake.wakeSerial'),g.run('lastSpray'));
assert.ok(g.run(`(()=>{const a=wakeboardTowPoint(ride.boat,ride.heading),h=wakeboardHandle(ride);
return Math.abs(Math.hypot(h.x-a.x,h.y+6+ride.lift-a.y,TOW_PIN-6-ride.lift)-WAKEBOARD_ROPE)<1e-6})()`));
const frozen=g.run('JSON.stringify(ride)');
g.node('#challenge').showModal();g.run('advanceSwimming(400);drawWakeboardWake();drawWatersports()');g.node('#challenge').close();
assert.equal(g.run('JSON.stringify(ride)'),frozen);
g.run('jumpWakeboard();advanceWakeboarding(600)');
assert.ok(g.run('ride.airborne&&ride.lift>25&&ride.spin.progress<.8'));
g.run('for(let i=0;i<40&&ride.airborne;i++)advanceWakeboarding(16);advanceWakeboarding(48);drawWatersports()');
assert.ok(g.run('ride.landing>0&&!ride.airborne&&wakeboardRide===ride'));
assert.ok(g.run('(launchY-ride.boat.y)*(player.y-ride.boat.y)<0'));
assert.ok(g.run('watersportsRiderWake.wakeSerial>lastSpray&&watersportsRiderWake.bowWake.some(w=>w.breakBefore)'));
}
});

test('wakeboard can carve back immediately after landing and jump the return wake',()=>{
for(const direction of ['up','down']){
const g=straightWakeboardRun();
g.run(`const out='${direction}',back=out==='up'?'down':'up';
keys.add(out);advanceWakeboarding(640);keys.clear();keys.add(back);
for(let i=0;i<90;i++){
 advanceWakeboarding(16);
 if(ride.wave?.offset<=0){jumpWakeboard();break;}
}
jumpWakeboard();
for(let i=0;i<110&&ride.airborne;i++)advanceWakeboarding(16);
const side=Math.sign(player.y-ride.boat.y);
keys.clear();keys.add(out);advanceWakeboarding(96)`);
assert.ok(g.run('ride.landing>0&&ride.rider.vy*side < -20'));
g.run(`for(let i=0;i<40;i++){
 advanceWakeboarding(16);
 if(ride.wave?.offset<=0&&ride.taut){jumpWakeboard();break;}
}`);
assert.ok(g.run('ride.airborne&&ride.verticalSpeed>120&&ride.heat.falls===0'));
}
});

test('wakeboard steers across two long straights and through the turns without overtaking the tow boat',()=>{
const g=straightWakeboardRun();
g.run(`let closest=Infinity,longest=[0,0],straight=0,jumps=0;
for(let i=0;i<2400&&wakeboardRide;i++){
 keys.clear();keys.add(Math.floor(i/60)%2?'up':'down');
 const flying=ride.airborne;
 advanceWakeboarding(16);
 if(!flying&&ride.airborne)jumps++;
 closest=Math.min(closest,Math.hypot(player.x-ride.boat.x,player.y-ride.boat.y));
 straight=Math.abs(ride.turnRate)<.01?straight+16:0;
 const side=Math.cos(ride.heading)>0?1:0;
 longest[side]=Math.max(straight,longest[side]);
}`);
assert.ok(g.run('wakeboardRide===ride&&closest>60'));
assert.ok(g.run('jumps===0&&longest.every(ms=>ms>13000)'));
g.run('finishWakeboarding();advanceReturningWakeboardBoat(60000)');
assert.equal(g.run('wakeboardBoatTrip'),null);
});

test('rider collisions release the tow rope, splash into swimming, and send the boat around its course to dock',()=>{
const g=game();g.run(`state.wakeboard=true;visitWatersportsDock();startWakeboarding();
const from={x:550,y:290,vx:0,vy:-180},to={x:550,y:284,vx:0,vy:-180};
const hit=wakeboardRiderContact(wakeboardRide,from,to);if(hit?.kind!=='timber')throw Error('Expected a piling collision');crashWakeboarder(wakeboardRide,hit,from,to);draw()`);
assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('wakeboardCrash.kind'),'water');assert.equal(g.run('!!wakeboardBoatTrip'),true);
const x=g.run('wakeboardBoatTrip.boat.x');g.run('advanceSwimming(450);draw()');assert.equal(g.run('wakeboardCrash'),null);assert.equal(g.run('swimming'),true);assert.notEqual(g.run('wakeboardBoatTrip.boat.x'),x);
assert.equal(g.run('state.wakeboard'),true);g.run('nextSharkFin=1e9;nextBlueMarlin=1e9;nextLochDragon=1e9');
for(let i=0;i<800&&g.run('!!wakeboardBoatTrip');i++){g.run('advanceSwimming(40)');if(g.run('wakeboardBoatTrip'))assert.equal(g.run('wakeboardHullClear(wakeboardBoatTrip.boat,wakeboardBoatTrip.heading)'),true);}
assert.equal(g.run('wakeboardBoatTrip'),null);g.run('swimming=false;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;startWakeboarding()');assert.equal(g.run('!!wakeboardRide'),true);
});

test('wakeboard land collisions use the shark tumble, prone pause, head shake, and get-up sequence',()=>{
const g=game();g.run(`state.wakeboard=true;visitWatersportsDock();startWakeboarding();
const shoreX=Array.from({length:500},(_,i)=>i).filter(x=>inside(x,470,islandPolys[3])).at(-1);
const from={x:shoreX+19,y:470,vx:-180,vy:0},to={x:shoreX+12,y:470,vx:-180,vy:0};
const hit=wakeboardRiderContact(wakeboardRide,from,to);if(hit?.kind!=='land')throw Error('Expected a land collision');crashWakeboarder(wakeboardRide,hit,from,to);draw()`);
assert.equal(g.run('wakeboardCrash.kind'),'land');assert.equal(g.run('wakeboardCrash.duration'),280);assert.equal(g.run('wakeboardRide'),null);
g.run('advanceSwimming(280);draw()');assert.equal(g.run('wakeboardCrash'),null);assert.equal(g.run('swimming'),false);assert.equal(g.run('!!shoreRecovery'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('!!goggleToss'),true);
const x=g.run('player.x');g.run('moveExplorer(10,0);advanceSwimming(999);draw()');assert.equal(g.run('player.x'),x);assert.match(g.node('#waterControls').textContent,/Catching your breath/);
g.run('advanceSwimming(1);draw()');assert.match(g.node('#waterControls').textContent,/Shaking it off/);g.run('advanceSwimming(450);draw()');assert.match(g.node('#waterControls').textContent,/Getting back up/);
g.run('advanceSwimming(450)');assert.equal(g.run('shoreRecovery'),null);assert.equal(g.run('state.wakeboard'),true);
});


test('wakeboard transit bisects the channel and the offshore heat continues past 90 seconds',()=>{
const g=game();
for(let y=340;y<=610;y+=10){
assert.ok(g.run(`(()=>{const x=wakeboardChannelX(${y});return Math.abs(islandShoreDistance(x,${y},islandPolys[3])-islandShoreDistance(x,${y},islandPolys[4]));})()`)<.001);
}
assert.ok(g.run(`(()=>{let room=Infinity;for(let d=WAKEBOARD_COURSE.loopStart;d<=WAKEBOARD_COURSE.loopEnd;d+=4){const p=wakeboardCoursePose(d);for(const poly of islandPolys)room=Math.min(room,islandShoreDistance(p.x,p.y,poly));}return room;})()`)>200);
g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding();for(let i=0;i<2400;i++)advanceSwimming(40)');
assert.equal(g.run('!!wakeboardRide'),true);assert.equal(g.run('wakeboardCrash'),null);
assert.ok(g.run('wakeboardRide.courseDistance>=WAKEBOARD_COURSE.loopStart&&wakeboardRide.courseDistance<WAKEBOARD_COURSE.loopEnd'));
});

for(const kind of ['marlin','dragon'])test(`${kind} shares shark periodic dives, underwater steering, and snorkel rendering`,()=>{
const g=game();
g.run(`swimming=true;player.x=600;player.y=310;sharkRide={kind:'${kind}',x:600,y:310,heading:0,distance:0,phase:0,diveElapsed:0};
const originalCharacter=character,originalSnorkel=swimSnorkel;let riderDraws=0,snorkelDraws=0;
character=(...args)=>{riderDraws++;originalCharacter(...args)};swimSnorkel=(...args)=>{snorkelDraws++;originalSnorkel(...args)};`);
for(const [elapsed,depth] of [[5000,0],[5400,.5],[5800,1],[7600,1],[8000,.5],[8400,0],[15400,.5]]){
assert.equal(g.run(`sharkRide.diveElapsed=${elapsed};sharkDiveDepth()`),depth);
g.run('drawSharkRide()');
}
g.run('riderDraws=0;snorkelDraws=0;sharkRide.diveElapsed=6400;keys.add("down");advanceSwimming(100);drawSharkRide()');
assert.equal(g.run('riderDraws'),0);assert.equal(g.run('snorkelDraws'),1);
assert.ok(g.run('player.x>600&&player.y>310&&sharkRide.heading>0'));
assert.ok(g.run('sharkRide.surfaceWake.some(w=>w.kind==="snorkel")'));
g.run('sharkRide.diveElapsed=8300;advanceSwimming(100);drawSharkRide()');assert.equal(g.run('sharkDiveDepth()'),0);assert.equal(g.run('riderDraws'),1);
});


test('Escape closes every rail submenu and panel while menu controls have focus',()=>{
const g=game();
g.run('const menuKey=(key,tagName)=>window.listeners.keydown.find(l=>!l.capture).handler({key,target:{tagName},preventDefault(){},repeat:false})');
for(const tag of ['BUTTON','INPUT','SELECT','TEXTAREA','CANVAS']){
for(const group of g.run('RAIL_GROUPS')){
g.run(`toggleSubmenu('${group}');menuKey('Escape','${tag}')`);
assert.equal(g.run('activeSubmenu'),null);assert.equal(g.node('#'+group+'Submenu').hidden,true);
}
for(const panel of g.run('MAP_PANELS')){
g.run(`openMapPanel('${panel}');keys.add('w');menuKey('Escape','${tag}')`);
assert.equal(g.run('activeMapPanel'),null);assert.equal(g.node('#'+panel).hidden,true);assert.equal(g.run('keys.size'),0);
}
}
g.run("openMapPanel('settingsPanel');menuKey('w','INPUT')");assert.equal(g.run('activeMapPanel'),'settingsPanel');assert.equal(g.run('keys.size'),0);
g.node('#challenge').showModal();g.run("menuKey('Escape','INPUT')");assert.equal(g.run('activeMapPanel'),'settingsPanel');
});

test('bridges and docks block navigation into water and offer an explicit X dive',()=>{
const g=game();g.run('state.ferryTicket=true;state.upgrades=["bridge"]');
const spans=JSON.parse(g.run('JSON.stringify([...crossings,woodlandBridge,...piers])'));
for(const span of spans){
g.run(`swimming=false;diveAnimation=null;shoreClimb=null;state.boatIsland=${JSON.stringify(span.dock?.islandId||null)};
player.x=${span.x+span.w/2};player.y=${span.y+span.h/2};`);
// Find a timber edge whose outside is open sea, avoiding beach entrances.
const edge=JSON.parse(g.run(`JSON.stringify((()=>{
const b=${JSON.stringify(span)};
for(let t=.2;t<.9;t+=.2)for(const p of [
{x:b.x,y:b.y+b.h*t,dx:-3,dy:0},{x:b.x+b.w,y:b.y+b.h*t,dx:3,dy:0},
{x:b.x+b.w*t,y:b.y,dx:0,dy:-3},{x:b.x+b.w*t,y:b.y+b.h,dx:0,dy:3}]){
player.x=p.x;player.y=p.y;player.facing=p.dx<0?'left':p.dx>0?'right':p.dy<0?'up':'down';
// A closely moored hull can block an otherwise exposed sea edge.
if(openSea(p.x+p.dx,p.y+p.dy)&&dockDiveTarget())return p;
}
return null;})())`));
assert.ok(edge,'timber must have an exposed sea edge');
g.run(`player.x=${edge.x};player.y=${edge.y};moveExplorer(${edge.dx},${edge.dy});updateWaterControls()`);
assert.equal(g.run('swimming'),false);assert.equal(g.run('diveAnimation'),null);
assert.equal(g.run('player.x'),edge.x);assert.equal(g.run('player.y'),edge.y);
assert.equal(g.node('#mapDive').hidden,false);
g.run('window.listeners.keydown.find(l=>!l.capture).handler({key:"x",repeat:false,target:{tagName:"CANVAS"},preventDefault(){}})');
assert.equal(g.run('swimming'),true);assert.ok(g.run('!!diveAnimation'));
}
});
test('bridge approach buffer guides walkers across both ends and edges without diving',()=>{
const g=game();g.run('state.upgrades=["bridge"]');
const spans=JSON.parse(g.run('JSON.stringify([...crossings,woodlandBridge])'));
for(const b of spans)for(const direction of [-1,1])for(const side of [-1,1])for(const offset of [4,10]){
const horizontal=b.w>b.h,start=horizontal?b.x:b.y,length=horizontal?b.w:b.h;
const across=(horizontal?b.y:b.x)+(side<0?-offset:(horizontal?b.h:b.w)+offset);
const end=direction>0?start:start+length;
const origin=JSON.parse(g.run(`JSON.stringify((()=>{
for(let d=0;d<=12;d++){
const p=${horizontal?`{x:${end}-d*${direction},y:${across}}`:`{x:${across},y:${end}-d*${direction}}`};
if(canWalk(p.x,p.y)&&!walkableTimberAt(p.x,p.y))return p;
}return null;})())`));
assert.ok(origin,JSON.stringify({b,direction,side,offset}));
g.run(`swimming=false;diveAnimation=null;shoreRecovery=null;player.x=${origin.x};player.y=${origin.y}`);
for(let step=0;step<length+16;step++)g.run(`moveExplorer(${horizontal?direction:0},${horizontal?0:direction})`);
assert.equal(g.run('swimming'),false,JSON.stringify({b,direction,side,offset}));
assert.equal(g.run('diveAnimation'),null);
assert.ok(g.run(horizontal?`player.x*${direction}>${end*direction+length}`:`player.y*${direction}>${end*direction+length}`),JSON.stringify({b,direction,side,offset,origin,player:g.run("JSON.stringify(player)")}));
}
});
test('bridge approach buffer excludes unbuilt bridges, distant edges and sideways approaches',()=>{
const g=game();
g.run('const b=woodlandBridge');
assert.equal(g.run('bridgeApproachTarget(b.x-4,b.y-1,0,2)'),null);
g.run('state.upgrades=["bridge"]');
assert.equal(g.run('bridgeApproachTarget(b.x-13,b.y-1,0,2)'),null);
assert.equal(g.run('bridgeApproachTarget(b.x-4,b.y+b.h/2,2,0)'),null);
assert.equal(g.run('bridgeApproachTarget(b.x-4,b.y-1,0,-2)'),null);
});
test('ordinary shoreline offers no X suggestion and walking into water still dives',()=>{
const g=game();g.run(`{
let found=false;
for(let y=60;y<270&&!found;y+=2)for(let x=65;x<330&&!found;x+=2){
if(canWalk(x,y)&&!walkableTimberAt(x,y)&&openSea(x+3,y)){player.x=x;player.y=y;found=true;}
}
if(!found)throw Error('No ordinary shoreline found');
}updateWaterControls()`);
assert.equal(g.node('#mapDive').hidden,true);
g.run('moveExplorer(3,0)');assert.equal(g.run('swimming'),true);assert.ok(g.run('!!diveAnimation'));
});

for(const vessel of ['fishing','ferry'])test(`${vessel} throws an anchor and unfurls rope before an offshore jump`,()=>{
const g=game();g.run(`state.catches={barracuda:5};state.ferryTicket=true;${vessel==='ferry'?'boardFerry()':'launchBoat()'};player.x=1200;player.y=1200;`);
// Click handlers receive an event, which must not bypass the anchor animation.
g.node('#mapBoatExit').onclick({type:'click'});
assert.equal(g.run('boatAnchorCasting()'),true);assert.equal(g.run('boating'),true);
assert.equal(g.run('swimming'),false);assert.equal(g.run('diveAnimation'),null);
assert.equal(g.node('#mapBoatExit').disabled,true);
g.run('keys.add("right");moveExplorer(20,0);advanceSwimming(FISH_CAST_DURATION/2);draw()');
assert.equal(g.run('player.x'),1200);assert.equal(g.run('boatPosition.x'),1200);
const elapsed=g.run('boatAnchor.elapsed');g.run('exitBoat();advanceSwimming(0)');assert.equal(g.run('boatAnchor.elapsed'),elapsed);
assert.equal(g.run('swimming'),false);
g.run('advanceSwimming(FISH_CAST_DURATION/2);draw()');assert.equal(g.run('boatAnchorCasting()'),false);
assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),true);assert.equal(g.run('diveAnimation.elapsed'),0);
assert.equal(g.run('boatAnchor.vessel'),vessel);
g.run('advanceSwimming(700);player.x=boatPosition.x;player.y=boatPosition.y;boardOwnBoat();draw()');
assert.equal(g.run('boating'),true);assert.equal(g.run('boatAnchor.retrieving'),true);
assert.equal(g.node('#mapBoatExit').hidden,true);
g.run('keys.add("right");advanceSwimming(400);moveExplorer(20,0);draw()');assert.equal(g.run('player.x'),1200);assert.equal(g.run('boatAnchor.retrieving'),true);
g.run('advanceSwimming(ANCHOR_RETRIEVE_DURATION-400);draw()');assert.equal(g.run('boatAnchor'),null);
g.run('moveExplorer(5,0)');assert.equal(g.run('player.x'),1205);
});
test('pending anchor throws cancel safely on return, age changes, and profile changes',()=>{
const g=game();
const launch='state.catches={barracuda:5};launchBoat();player.x=1200;player.y=1200;exitBoat();advanceSwimming(200)';
for(const reset of ['returnBoat()',"switchAge('9-10')","createProfile()"]){
g.run(launch);assert.equal(g.run('boatAnchorCasting()'),true);
if(reset==='createProfile()')g.node('#profileName').value='Anchor explorer';
g.run(reset+';advanceSwimming(1200);draw()');
assert.equal(g.run('boatAnchor'),null);assert.equal(g.run('swimming'),false);assert.equal(g.run('diveAnimation'),null);
}
});

test('anchor targets clear the entire boat and nearby land in every heading',()=>{
const g=game();
for(const [x,y] of [[600,350],[20,20],[1200,1780],[3180,1000]]){
for(let i=0;i<16;i++){
const target=JSON.parse(g.run(`JSON.stringify(boatAnchorTarget(${x},${y},${i}*Math.PI/8))`));
if(!target){assert.ok(x<30||x>3170||y>1770,'only constrained edges may lack a safe clock-angle throw');continue;}
assert.ok(Math.hypot(target.x-x,target.y-y)>=71.99);
for(let j=0;j<8;j++)assert.equal(g.run(`sharkWater(${target.x}+Math.cos(${j}*Math.PI/4)*10,${target.y}+Math.sin(${j}*Math.PI/4)*10)`),true);
}
}
});
test('beach moorings preserve the offshore anchor point and automatically haul it aboard after reload',()=>{
const g=game();g.run('state.crystals=50;buyBeachPass();state.ferryTicket=true;boardFerry();player.x=1200;player.y=beachShoreY(1200)-70;anchorBoatAtBeach();advanceSwimming(FISH_CAST_DURATION);advanceSwimming(900);save()');
const point=g.run('JSON.stringify(state.beachAnchor.anchorPoint)');assert.ok(g.run('Math.hypot(boatAnchor.x-boatPosition.x,boatAnchor.y-boatPosition.y)>=72'));
const restored=game(null,g.snapshot());assert.equal(restored.run('JSON.stringify({x:boatAnchor.x,y:boatAnchor.y})'),point);
restored.run('returnToAnchoredBoat();advanceSwimming(900);draw()');assert.equal(restored.run('boatAnchor.retrieving'),true);
const x=restored.run('player.x');restored.run('moveExplorer(10,0);advanceSwimming(400);draw()');assert.equal(restored.run('player.x'),x);
restored.run('advanceSwimming(ANCHOR_RETRIEVE_DURATION-400);draw()');assert.equal(restored.run('boatAnchor'),null);assert.equal(restored.run('boating'),true);
});

for(const vessel of ['fishing','ferry']){
for(const obstacle of ['dock','bridge','boat','tow boat'])test(`${vessel} hull stops before ${obstacle}, including long moves and reversing away`,()=>{
const g=game();g.run(`state.catches={barracuda:5};state.ferryTicket=true;activeVessel='${vessel}';boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=2900;player.y=1500;boatPosition={x:2900,y:1500};boatMotion.heading=0;`);
if(obstacle==='dock')g.run('piers.push({x:3000,y:1450,w:14,h:100,dock:{x:3000,y:1500}})');
else if(obstacle==='bridge')g.run('crossings.push({x:3000,y:1450,w:14,h:100})');
else if(obstacle==='tow boat')g.run('wakeboardBoatTrip={boat:{x:3000,y:1500},heading:Math.PI/2}');
else g.run(`${vessel==='ferry'?'fishingBoatPosition':'ferryPosition'}={x:3000,y:1500};${vessel==='ferry'?'fishingBoatHeading':'ferryHeading'}=Math.PI/2`);
assert.equal(g.run('boatPoseClear(player.x,player.y,0)'),true);
g.run('moveExplorer(220,0)');assert.ok(g.run('player.x>2900&&player.x<2980'));
assert.equal(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
const x=g.run('player.x');g.run('moveExplorer(10,0)');assert.ok(g.run('player.x')<=x+2);
g.run('moveExplorer(-20,0)');assert.ok(g.run('player.x')<x-15);assert.equal(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
});
test(`${vessel} cannot rotate its hull through a nearby dock`,()=>{
const g=game();g.run(`state.catches={barracuda:5};activeVessel='${vessel}';boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=3000;player.y=1500;boatPosition={x:3000,y:1500};boatMotion.heading=0;piers.push({x:2990,y:1525,w:20,h:40,dock:{x:3000,y:1540}})`);
assert.equal(g.run('boatPoseClear(player.x,player.y,0)'),true);
g.run('moveExplorer(0,10)');assert.equal(g.run('player.y'),1500);assert.ok(g.run('boatMotion.heading<Math.PI/2'));
assert.equal(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
});
}
test('all docks and built bridges block either boat, including their hull edges',()=>{
const g=game();g.run('state.upgrades=["bridge"]');
const spans=JSON.parse(g.run('JSON.stringify([...piers,...crossings,woodlandBridge])'));
for(const vessel of ['fishing','ferry'])for(const b of spans){
assert.equal(g.run(`boatPoseClear(${b.x+b.w/2},${b.y+b.h/2},0,'${vessel}')`),false);
}
});

test('the snug Whispering ferry pier retains clear water for turning to the west',()=>{
const g=game();g.run('state.ferryTicket=true;boardFerry()');
assert.equal(g.run('dock.x'),232);assert.equal(g.run('dock.y'),285);
assert.equal(g.run('canWalk(player.x,player.y)'),true);
const x=g.run('player.x'),y=g.run('player.y');assert.ok(x<g.run('dock.x'));
assert.equal(g.run(`boatPoseClear(${x},${y},Math.PI/2,'ferry')`),true);
g.run('moveBoat(-55,0,boatMotion.heading);moveExplorer(0,100);draw()');assert.equal(g.run('player.x'),x-55);assert.equal(g.run('player.y'),y+100);
for(let i=0;i<32;i++)assert.equal(g.run(`boatPoseClear(${x-55},${y+100},${i}*Math.PI/16,'ferry')`),true,`turn ${i}`);
g.run('returnBoat()');assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('nearby()'),7);
assert.equal(g.run('canWalk(232,320)'),false);assert.equal(g.run('crossings.length'),2);
assert.equal(g.run('canWalk(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),false);
g.run('state.upgrades=["bridge"]');assert.equal(g.run('canWalk(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),true);
});

test('anchor hauling has distinct pulls and pauses, with smaller slower strokes near the boat',()=>{
const g=game();
assert.equal(g.run('anchorRetrievalMotion(0).progress'),0);
assert.equal(g.run('anchorRetrievalMotion(ANCHOR_RETRIEVE_DURATION).progress'),1);
assert.ok(g.run('anchorRetrievalMotion(50).progress>0'));
assert.equal(g.run('anchorRetrievalMotion(140).progress'),g.run('anchorRetrievalMotion(200).progress'));
const early=g.run('anchorRetrievalMotion(50).progress-anchorRetrievalMotion(0).progress');
const late=g.run('anchorRetrievalMotion(1775).progress-anchorRetrievalMotion(1725).progress');
assert.ok(early>late*5,'the last pulls bring in much less rope per second');
let previous=0;for(let elapsed=0;elapsed<=2200;elapsed+=10){const p=g.run(`anchorRetrievalMotion(${elapsed}).progress`);assert.ok(p>=previous&&p<=1);previous=p;}
});

test('open-water anchor throws use eleven or one oclock relative to every bow heading',()=>{
const g=game();
for(let i=0;i<24;i++){
const heading=i*Math.PI/12,target=JSON.parse(g.run(`JSON.stringify(boatAnchorTarget(3000,1400,${heading}))`));assert.ok(target);
const angle=Math.atan2(target.y-1400,target.x-3000),relative=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading));
assert.ok(Math.abs(Math.abs(relative)-Math.PI/6)<1e-8);
}
});
test('land ahead sends the anchor over the stern at seven or five oclock',()=>{
const g=game();
// A small island lies directly ahead, while both forward shoulders remain clear.
g.run('islandPolys.push([[3050,1395],[3060,1395],[3060,1405],[3050,1405]])');
const target=JSON.parse(g.run('JSON.stringify(boatAnchorTarget(3000,1400,0))'));assert.ok(target);
const relative=Math.atan2(target.y-1400,target.x-3000);assert.ok(Math.abs(Math.abs(relative)-5*Math.PI/6)<1e-8);
assert.ok(target.x<3000);
});
test('anchor throws avoid casting across land and choose the other forward shoulder',()=>{
const g=game();
g.run('islandPolys.push([[3030,1370],[3040,1370],[3040,1380],[3030,1380]])');
const target=JSON.parse(g.run('JSON.stringify(boatAnchorTarget(3000,1400,0))'));assert.ok(target);
assert.ok(target.x>3000&&target.y>1400);
assert.ok(Math.abs(Math.atan2(target.y-1400,target.x-3000)-Math.PI/6)<1e-8);
});

test('swimmers stay underwater beneath every bridge and dock, including outer-island docks',()=>{
const g=game();g.run('state.upgrades=["bridge"];state.ferryTicket=false;state.boatIsland=null');
const spans=JSON.parse(g.run('JSON.stringify([...crossings,woodlandBridge,...piers])'));
for(const span of spans){
g.run(`swimming=true;shoreClimb=null;player.x=${span.x+span.w/2};player.y=${span.y+span.h/2};advanceSwimming(0)`);
assert.equal(g.run('swimming'),true,JSON.stringify(span));
assert.equal(g.run('shoreClimb'),null);
g.run('moveExplorer(1,0);advanceSwimming(0);draw()');
assert.equal(g.run('swimming'),true);
assert.equal(g.run('shoreClimb'),null);
// The timber's beach overlap must also remain an underpass.
for(const y of [span.y,span.y+span.h]){
g.run(`swimming=true;shoreClimb=null;player.x=${span.x+span.w/2};player.y=${y};moveExplorer(0,-1);advanceSwimming(0)`);
if(g.run('swimmingTimberAt(player.x,player.y)')){
assert.equal(g.run('swimming'),true);
assert.equal(g.run('shoreClimb'),null);
}
}
}
});


test('twin outboard wakes originate at separate stern propellers in every heading',()=>{
for(const vessel of ['ferry','fishing'])for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel=${JSON.stringify(vessel)};player.x=3000;player.y=1400;resetBoatMotion();const from={x:player.x,y:player.y};player.x+=Math.cos(${heading})*6;player.y+=Math.sin(${heading})*6;recordBoatMovement(from,${heading})`);
const wake=JSON.parse(g.run('JSON.stringify(boatMotion.wake)'));
assert.equal(wake.length,2);
const spacing=vessel==='ferry'?8:6,stern=vessel==='ferry'?41:25;
assert.ok(Math.abs(Math.hypot(wake[0].x-wake[1].x,wake[0].y-wake[1].y)-spacing*2)<1e-8);
assert.ok(Math.abs((wake[0].x+wake[1].x)/2-(3000+Math.cos(heading)*(6-stern)))<1e-8);
assert.ok(Math.abs((wake[0].y+wake[1].y)/2-(1400+Math.sin(heading)*(6-stern)))<1e-8);
}
});
test('ferry pennant streams opposite actual travel, including reverse movement',()=>{
const g=game();g.run("boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='ferry';let flagHeading;const originalFlag=cavernFlag;cavernFlag=(x,y,h,d)=>{flagHeading=d};player.x=3000;player.y=1400;resetBoatMotion();recordBoatMovement({x:3006,y:1400},0);ferryArt(player.x,player.y)");
assert.equal(g.run('flagHeading'),Math.PI);
g.run('cavernFlag=originalFlag;let flagPoints;polygon=(points,color)=>{if(color==="#8266aa")flagPoints=points}');
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
g.run(`cavernFlag(100,100,26,${heading})`);
const points=JSON.parse(g.run('JSON.stringify(flagPoints)'));
assert.ok(Math.abs((points[1][0]-points[0][0])-Math.cos(heading+Math.PI)*19)<1e-8);
}
});


test('unridden sharks and marlins reveal and disappear head to tail in every heading',()=>{
const g=game();
g.run('swimming=true;let wildSlices=[];drawSeaFishBody=(x,y,heading,phase,opacity)=>wildSlices.push(opacity)');
for(const kind of ['shark','marlin'])for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI/2]){
const rise=kind==='marlin'?2400:2000,fall=kind==='marlin'?3200:2600;
const render=kind==='marlin'?'blueMarlins=[wildFish];drawBlueMarlins()':'sharkFins=[wildFish];drawSharkFins()';
g.run(`var wildFish={x:600,y:350,heading:${heading},age:0,duration:10000,phase:1};wildSlices=[];${render}`);
assert.equal(g.run('wildSlices.length'),0);
g.run(`wildFish.age=${rise/2};wildSlices=[];${render}`);
assert.ok(g.run('wildSlices.length>1&&wildSlices[0]<wildSlices[wildSlices.length-1]'),`${kind} head emerges first at ${heading}`);
g.run(`wildFish.age=4000;wildSlices=[];${render}`);
assert.equal(g.run('wildSlices.length'),1);
g.run(`wildFish.age=${10000-fall/2};wildSlices=[];${render}`);
assert.ok(g.run('wildSlices.length>1&&wildSlices[0]>wildSlices[wildSlices.length-1]'),`${kind} head disappears first at ${heading}`);
g.run(`wildFish.age=10000;wildSlices=[];${render}`);
assert.equal(g.run('wildSlices.length'),0);
}
});


test('free sharks and marlins steer their full silhouettes around land, timber, and boat hulls',()=>{
for(const kind of ['shark','marlin'])for(const obstacle of ['land','pier','boat']){
const g=game();
g.run(`state.upgrades=[];islandPolys.splice(0);piers.splice(0);crossings.splice(0);
const obstacleHull=[[1000,960],[1040,960],[1040,1040],[1000,1040]];
seaFishBoatObstacles=()=>${obstacle==='boat'?'[obstacleHull]':'[]'};
${obstacle==='land'?'islandPolys.push(obstacleHull);':obstacle==='pier'?'piers.push({x:1000,y:960,w:40,h:80});':''}
let avoidingFish={x:900,y:1000,heading:0,phase:0};let turned=false;let stoppedFrames=0;
for(let frame=0;frame<600;frame++){
const previous={x:avoidingFish.x,y:avoidingFish.y};
advanceSeaFishCruise(avoidingFish,16,.028,'${kind}');
if(Math.hypot(avoidingFish.x-previous.x,avoidingFish.y-previous.y)<.44)stoppedFrames++;
if(!seaFishPoseClear(avoidingFish.x,avoidingFish.y,avoidingFish.heading,'${kind}'))throw Error('Fish hit ${obstacle}');
if(Math.abs(avoidingFish.heading)>.1)turned=true;
}`);
assert.equal(g.run('turned'),true,`${kind} turns away from ${obstacle}`);
assert.equal(g.run('stoppedFrames'),0,`${kind} keeps swimming around ${obstacle}`);
assert.ok(g.run('Math.hypot(avoidingFish.x-900,avoidingFish.y-1000)>20'));
// Fin clearance stays small, and the longer marlin bill participates in collisions.
assert.equal(g.run(`seaFishPoseClear(960,1000,0,'marlin')`),false);
assert.equal(g.run(`seaFishPoseClear(960,1000,0,'shark')`),true);
}
});
test('fish obstacles include the active fishing boat, ferry, tow boat, Carnival Yacht and floatplane',()=>{
const g=game();g.run("state.catches={shark:5};activeVessel='fishing';boatPosition={x:1500,y:1400};boatMotion.heading=Math.PI/2;fishingBoatPosition={x:900,y:1400}");
assert.equal(g.run("seaFishBoatObstacles().length"),5);
assert.equal(g.run("seaFishPoseClear(PLANE_BERTH.x,PLANE_BERTH.y,0,'shark')"),false);
assert.equal(g.run("seaFishPoseClear(160,717,0,'shark')"),false);
assert.equal(g.run("seaFishPoseClear(1500,1400,0,'shark')"),false);
g.run("activeVessel='ferry';boatPosition={x:1800,y:1400};boatMotion.heading=0");
assert.equal(g.run("seaFishPoseClear(1800,1400,0,'marlin')"),false);
});

test('trapped free sharks and marlins dive head first and leave after submerging',()=>{
for(const kind of ['shark','marlin']){
const g=game();
g.run(`state.upgrades=[];islandPolys.splice(0);piers.splice(0);crossings.splice(0);seaFishBoatObstacles=()=>[];
islandPolys.push([[1048,950],[1060,950],[1060,1050],[1048,1050]],[[940,950],[952,950],[952,1050],[940,1050]],[[940,1022],[1060,1022],[1060,1035],[940,1035]],[[940,965],[1060,965],[1060,978],[940,978]]);
swimming=true;player.x=1000;player.y=1000;nextSharkFin=1e9;nextBlueMarlin=1e9;
let trappedFish={x:1000,y:1000,heading:0,vx:.028,vy:0,age:3000,duration:20000,phase:0};
${kind==='marlin'?'blueMarlins=[trappedFish];advanceBlueMarlin(16)':'sharkFins=[trappedFish];advanceSharkFins(16)'};
`);
assert.equal(g.run('!!trappedFish.escapeDive'),true,kind);
assert.equal(g.run(`seaFishPoseClear(trappedFish.x,trappedFish.y,trappedFish.heading,'${kind}')`),true);
g.run(`${kind==='marlin'?'latchBlueMarlin()':'latchShark()'}`);
assert.equal(g.run('sharkRide'),null);
g.run(`trappedFish.escapeDive.elapsed=trappedFish.escapeDive.duration/2;let diveSlices=[];drawSeaFishBody=(x,y,heading,phase,opacity)=>diveSlices.push(opacity);drawWildSeaFish(trappedFish,'${kind}')`);
assert.ok(g.run('diveSlices.length>1&&diveSlices[0]>diveSlices[diveSlices.length-1]'));
g.run(`trappedFish.escapeDive.elapsed=trappedFish.escapeDive.duration-8;${kind==='marlin'?'advanceBlueMarlin(16)':'advanceSharkFins(16)'}`);
assert.equal(g.run(kind==='marlin'?'blueMarlins.length':'sharkFins.length'),0);
}
});

for(const vessel of ['ferry','fishing'])test(`${vessel} accelerates, coasts, brakes before reverse, and steers relative to its bow`,()=>{
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel=${JSON.stringify(vessel)};player.x=2800;player.y=1400;boatPosition={x:player.x,y:player.y};resetBoatMotion();boatMotion.heading=-Math.PI/2;driveBoat(500,1,0)`);
assert.ok(g.run('player.y')<1400);assert.ok(g.run('Math.abs(player.x-2800)')<1e-6);
const speed=g.run('boatMotion.velocity');assert.ok(speed>0&&speed<140);
g.run('driveBoat(200,0,0)');assert.ok(g.run('boatMotion.velocity')>0);assert.ok(g.run('boatMotion.velocity')<speed);
const y=g.run('player.y');g.run('driveBoat(100,-1,0)');assert.ok(g.run('boatMotion.velocity')>0);assert.ok(g.run('player.y')<y);
g.run('driveBoat(600,-1,0)');assert.ok(g.run('boatMotion.velocity')<0);assert.equal(g.run('boatMotion.heading'),-Math.PI/2);
g.run('resetBoatMotion();driveBoat(500,0,1)');assert.equal(g.run('boatMotion.heading'),0);assert.equal(g.run('boatMotion.velocity'),0);
g.run('driveBoat(500,1,-1)');assert.ok(g.run('boatMotion.heading')<0);assert.ok(g.run('boatMotion.heading')>-.6);
g.run('driveBoat(500,1,1)');assert.ok(g.run('boatMotion.turnRate')>0);
});
test('boat momentum is stable across frame rates and stops at swept hull collisions',()=>{
const outcomes=[];
for(const dt of [10,20,40]){
const g=game();g.run("boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='fishing';player.x=2800;player.y=1400;resetBoatMotion()");
for(let t=0;t<1000;t+=dt)g.run(`driveBoat(${dt},1,1)`);
outcomes.push(JSON.parse(g.run('JSON.stringify([player.x,player.y,boatMotion.heading,boatMotion.velocity])')));
}
for(const result of outcomes)result.forEach((value,i)=>assert.ok(Math.abs(value-outcomes[0][i])<.01));
const g=game();g.run("boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='fishing';player.x=2800;player.y=1400;resetBoatMotion();boatMotion.velocity=140;piers.push({x:2850,y:1350,w:20,h:100,dock:{}});driveBoat(1000,1,0)");
assert.ok(g.run('player.x')<2824);assert.equal(g.run('boatMotion.velocity'),0);assert.equal(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
});

for(const vessel of ['ferry','fishing'])test(`${vessel} Space trim rises five steps then falls five steps without key repeat`,()=>{
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel=${JSON.stringify(vessel)};player.x=1100;player.y=1400;resetBoatMotion();const pressTrim=(repeat=false,target='CANVAS')=>window.listeners.keydown.find(l=>!l.capture).handler({key:' ',repeat,target:{tagName:target},preventDefault(){}})`);
assert.equal(g.run('boatTrimLevel()'),0);
for(const expected of [1,2,3,4,5,4,3,2,1,0,1]){
g.run('pressTrim()');assert.equal(g.run('boatTrimLevel()'),expected);
g.run('pressTrim(true)');assert.equal(g.run('boatTrimLevel()'),expected);
assert.match(g.node('#waterControls').textContent,new RegExp(`Space trim ${expected}/5`));
}
g.run("pressTrim(false,'INPUT')");assert.equal(g.run('boatTrimLevel()'),1);
g.run('fishingActive=true;pressTrim()');assert.equal(g.run('boatTrimLevel()'),1);
g.run('fishingActive=false;boatAnchor={casting:true};pressTrim()');assert.equal(g.run('boatTrimLevel()'),1);
g.run('resetBoatMotion()');assert.equal(g.run('boatTrimLevel()'),0);
});
test('trim 4 is fastest, trim 5 loses propulsion, and lowering trim restores speed on both boats',()=>{
for(const vessel of ['ferry','fishing']){
const speeds=[];
for(const trim of [0,3,4,5]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=1100;player.y=1400;resetBoatMotion();boatMotion.trimStep=${trim};driveBoat(3000,1,0);if(${trim}===5){player.x=-400;player.y=900;driveBoat(8000,1,0)}`);
speeds.push(g.run('boatMotion.velocity'));
assert.equal(g.run(`boatMotion.wake.every(w=>w.trim===${trim})`),true);
}
assert.equal(speeds[0],140);assert.ok(speeds[1]>speeds[0]);assert.ok(Math.abs(speeds[2]-165.2)<1e-6);assert.equal(speeds[3],105);
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=1100;player.y=1400;resetBoatMotion();boatMotion.trimStep=4;boatMotion.velocity=boatTopSpeed();cycleBoatTrim();driveBoat(40,1,0);updateWaterControls()`);
assert.ok(g.run('boatMotion.velocity')<165.2);assert.ok(g.run('boatMotion.velocity')>105);
g.run('driveBoat(1000,1,0);updateWaterControls()');assert.equal(g.run('boatMotion.velocity'),105);assert.equal(g.node('#boatSpeedValue').textContent,'64%');assert.equal(g.node('#boatTrimValue').textContent,'5 / 5');
g.run('cycleBoatTrim();driveBoat(40,1,0)');assert.ok(g.run('boatMotion.velocity')>105);
g.run('driveBoat(1000,1,0)');assert.ok(Math.abs(g.run('boatMotion.velocity')-165.2)<1e-6);
}
});
test('outboard spray is ballistic, varies within the trim range, and grows with trim',()=>{
for(const vessel of ['ferry','fishing'])for(const level of [1,3,5]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel=${JSON.stringify(vessel)};player.x=1100;player.y=1400;resetBoatMotion();boatMotion.velocity=140;boatMotion.power=1;boatMotion.trimStep=${level};advanceBoatSpray(100)`);
const drops=JSON.parse(g.run('JSON.stringify(boatMotion.spray)'));
assert.ok(drops.length>0);
const distances=drops.map(p=>p.reach);assert.ok(Math.max(...distances)-Math.min(...distances)>5);
for(const p of drops){
const reachBoost=level===5?1.8:1;
assert.ok(p.reach>=(20+level/5*80)*reachBoost);assert.ok(p.reach<=(32+level/5*114)*reachBoost);
assert.ok(p.height>=(8+level/5*6)*.65*(level===5?1.6:1));
assert.ok(p.height/p.reach<.3);
assert.ok(Math.abs(p.vz*p.life-p.gravity*p.life*p.life/2)<1e-6);
assert.ok(Math.abs(p.vz*p.life/2-p.gravity*(p.life/2)**2/2-p.height)<1e-6);
}
const first=JSON.stringify(drops[0]);
g.run('player.x+=100;advanceBoatSpray(10);drawBoatTrimSpray(player.x,player.y,0,activeVessel)');
assert.equal(g.run('boatMotion.spray[0].x'),JSON.parse(first).x);
g.run('boatMotion.velocity=0;advanceBoatSpray(5000)');assert.equal(g.run('boatMotion.spray.length'),0);
g.run('boatMotion.velocity=-65;advanceBoatSpray(100)');assert.equal(g.run('boatMotion.spray.length'),0);
}
});
test('both boats render twin outboard motors and trim lifts their lower units',()=>{
const g=game();g.run("let cowlings=0;let angles=[];let legHeights=[];const originalRect=rect;rect=(x,y,w,h,color)=>{if(color==='#4b6369')legHeights.push(h);originalRect(x,y,w,h,color)};polygon=(points,color)=>{if(color==='#34494f')cowlings++};ctx.rotate=angle=>angles.push(angle)");
for(const vessel of ['ferry','fishing']){
g.run(`resetBoatMotion();cowlings=0;angles=[];drawOutboardMotors(${JSON.stringify(vessel)},true)`);assert.equal(g.run('cowlings'),2);assert.equal(g.run('angles.every(a=>a===0)'),true);
g.run(`boatMotion.trimStep=5;angles=[];legHeights=[];drawOutboardMotors(${JSON.stringify(vessel)},true)`);assert.equal(g.run('angles.every(a=>a===0)'),true);assert.equal(g.run('legHeights.every(h=>h===3)'),true);
}
});

test('the wider western ocean supports travel and the minimap with Baja and buoys at its edge',()=>{
const g=game();
const margins=JSON.parse(g.run(`JSON.stringify((()=>{const xs=islandPolys.filter((_,i)=>!allIslands[i].mainland&&allIslands[i]!==bajaLand&&allIslands[i]!==redlineLand).flatMap(p=>p.map(v=>v[0]));return {west:Math.min(...xs)-WORLD.left,east:WORLD.right-Math.max(...xs)};})())`));
assert.equal(margins.west,margins.east+1280);
assert.ok(g.run('WORLD.right===4728&&WORLD.width===WORLD.right-WORLD.left&&WORLD.width===7680'));
assert.ok(g.run('bajaCoast[0][0]===WORLD.left&&bajaCoast.at(-1)[0]===WORLD.left&&bajaLand.x===WORLD.left+112'));
assert.ok(g.run('channelBlocked(boatHull(WORLD.left+150,WEST_CHANNEL.y,0,"tow"),"tow")'));
g.run('swimming=true;player.x=-1000;player.y=900;draw()');assert.equal(g.run('sharkWater(player.x,player.y)'),true);
assert.equal(g.run("boatPoseClear(-1000,900,0,'fishing')"),false);g.run('moveExplorer(-2,0)');assert.equal(g.run('player.x'),-1002);
g.run('player.x=WORLD.left+20;draw()');assert.equal(g.run('camera.x'),g.run('WORLD.left'));
assert.equal(g.run('sharkWater(WORLD.left,900)'),false);assert.equal(g.run('boatPoseClear(WORLD.left,900,0)'),false);
g.run('swimming=false;player.x=-1000;player.y=1750;draw()');assert.equal(g.run('onMainlandBeach()'),true);
});

for(const vessel of ['ferry','fishing','speedboat'])test(`${vessel} outboards swivel smoothly, center, and keep their steering direction in reverse`,()=>{
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel=${JSON.stringify(vessel)};player.x=1100;player.y=1400;resetBoatMotion();boatMotion.velocity=80;driveBoat(40,1,1)`);
const early=g.run('boatMotion.steering');assert.ok(early<0&&early>-.48);
g.run('driveBoat(400,1,1)');assert.ok(g.run('boatMotion.steering')<early);
g.run('let angles=[];ctx.rotate=a=>angles.push(a);drawOutboardMotors(activeVessel,true)');
assert.equal(g.run('angles.length'),vessel==='speedboat'?3:2);assert.equal(g.run('angles[0]'),g.run('angles[1]'));assert.ok(g.run('angles[0]')<0);
g.run('driveBoat(500,0,0)');assert.ok(Math.abs(g.run('boatMotion.steering'))<.01);
g.run('boatMotion.velocity=-40;driveBoat(400,-1,1)');assert.ok(g.run('boatMotion.steering')<0);
g.run('driveBoat(500,-1,-1)');assert.ok(g.run('boatMotion.steering')>0);
g.run('resetBoatMotion()');assert.equal(g.run('boatMotion.steering'),0);
});

test('boat steering keeps motor direction while the stern follows input in reverse',()=>{
for(const vessel of ['ferry','fishing','speedboat'])for(const steer of [-1,1]){
const outcomes=[];
for(const velocity of [-40,40])for(const throttle of [0,Math.sign(velocity),-Math.sign(velocity)]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=1100;player.y=1400;boatPosition={x:player.x,y:player.y};resetBoatMotion();boatMotion.velocity=${velocity};driveBoat(200,${throttle},${steer});`);
assert.equal(Math.sign(g.run('boatMotion.heading')),steer*Math.sign(velocity));
assert.equal(Math.sign(g.run('player.y-1400')),steer,'the moving end follows the steering input');
assert.equal(Math.sign(g.run('boatMotion.steering')),-steer);
outcomes.push(g.run('boatMotion.steering'));
}
for(const angle of outcomes)assert.ok(Math.abs(angle-outcomes[0])<1e-9);
}
});

test('ferry plows a broader bow wash and leaves wider spreading whitewater than smaller boats',()=>{
const g=game();
g.run("let washWidths=[],washFaces=[];ctx.stroke=()=>washWidths.push(ctx.lineWidth);polygon=(points,color)=>washFaces.push({points,color});boating=true;");
const widths={};
for(const vessel of ['ferry','fishing','speedboat']){
g.run(`activeVessel='${vessel}';boatMotion.velocity=boatTopSpeed(4,'${vessel}')*.7;washWidths=[];drawBoatBowWake(0,0,0,'${vessel}');`);
widths[vessel]=g.run('Math.max(...washWidths)');
}
assert.ok(widths.ferry>widths.fishing*1.6&&widths.ferry>widths.speedboat*1.6);
g.run("activeVessel='ferry';boatMotion.distance=0;boatMotion.bowWake=[];recordHullWake(boatMotion,{x:-400,y:900},{x:-380,y:900},0,'ferry');const ferrySamples=boatMotion.bowWake.map(w=>({...w,age:1000}));");
assert.ok(g.run('ferrySamples.length')>2);
const span=size=>g.run(`washFaces=[];drawBoatWakeArm(1,{bowWake:ferrySamples.map(w=>({...w,wakeSize:${size}}))});Math.max(...washFaces.flatMap(f=>f.points.map(p=>p[1])))-Math.max(...ferrySamples.filter(w=>w.side===1).map(w=>w.y))`);
assert.ok(span(1.7)>span(1)*1.5,'ferry trail expands farther from its recorded hull contacts');
});

for(const vessel of ['ferry','fishing','speedboat'])test(`${vessel} hull wake moves aft onto plane and returns to the bow when slowing`,()=>{
const g=game();g.run(`boating=true;activeVessel='${vessel}';resetBoatMotion();let hullWakeProfile,wakeStarts=[];const wakeHeading=.6;`);
const contacts=[];
for(const fraction of [.1,.3,.5,.8,1,.5,.1]){
g.run(`boatMotion.velocity=boatTopSpeed(4)*${fraction};hullWakeProfile=boatHullWake(activeVessel);`);
contacts.push(g.run('hullWakeProfile.point(0)[0]'));
g.run('wakeStarts=[];ctx.moveTo=(x,y)=>wakeStarts.push([x,y]);drawBoatBowWake(0,0,0,activeVessel)');
assert.equal(g.run('wakeStarts.every(([x])=>x<=hullWakeProfile.point(0)[0])'),true);
assert.ok(Math.abs(g.run('wakeStarts[0][1]'))>.5);
// Emission uses the same hull-contact geometry, rotated into world space.
g.run(`player.x=-400;player.y=900;boatMotion.distance=0;boatMotion.bowWake=[];
player.x+=Math.cos(wakeHeading)*7;player.y+=Math.sin(wakeHeading)*7;
recordBoatMovement({x:-400,y:900},wakeHeading);`);
assert.equal(g.run('boatMotion.bowWake.length'),2);
assert.ok(g.run(`boatMotion.bowWake.every(w=>{
const dx=w.x-(-400+Math.cos(wakeHeading)*6),dy=w.y-(900+Math.sin(wakeHeading)*6),[along,across]=hullWakeProfile.point(.12);
return Math.abs(dx*Math.cos(wakeHeading)+dy*Math.sin(wakeHeading)-along)<1e-8&&
Math.abs(-dx*Math.sin(wakeHeading)+dy*Math.cos(wakeHeading)-w.side*across)<1e-8;
})`));
}
assert.ok(contacts[0]>contacts[1]&&contacts[1]>contacts[2]&&contacts[2]>contacts[3]);
assert.ok(contacts[3]<0);
assert.equal(contacts[3],contacts[4]);
assert.equal(contacts[2],contacts[5]);
assert.equal(contacts[0],contacts[6]);
g.run('boatMotion.velocity=0;wakeStarts=[];drawBoatBowWake(0,0,0,activeVessel)');
assert.equal(g.run('wakeStarts.length'),0);
});

for(const vessel of ['ferry','fishing','speedboat'])test(`${vessel} bow wake stays in the water through turns and fades after stopping`,()=>{
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=-400;player.y=900;resetBoatMotion();driveBoat(700,1,0)`);
assert.ok(g.run('boatMotion.bowWake.length')>0);
assert.equal(g.run('new Set(boatMotion.bowWake.map(w=>w.side)).size'),2);
const first=g.run('JSON.stringify(boatMotion.bowWake[0])');
g.run('driveBoat(500,1,1)');
assert.equal(g.run('JSON.stringify(boatMotion.bowWake[0])'),first,'turning does not move previous wave origins');
const trail=g.run('JSON.stringify(boatMotion.bowWake)');
g.run('draw();draw()');assert.equal(g.run('JSON.stringify(boatMotion.bowWake)'),trail,'rendering does not advance wake state');
g.run('boatMotion.velocity=0;advanceBoatMotion(2200)');assert.ok(g.run('boatMotion.bowWake.length')>0);
g.run('advanceBoatMotion(1400)');assert.equal(g.run('boatMotion.bowWake.length'),0);
g.run('driveBoat(500,-1,0)');assert.equal(g.run('boatMotion.bowWake.length'),0,'reverse does not emit bow foam');
g.run('resetBoatMotion()');assert.equal(g.run('boatMotion.bowWake.length'),0);
});
for(const vessel of ['ferry','fishing'])test(`${vessel} replays exhaust when throttle resumes from rest`,()=>{
for(const direction of [1,-1]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=-400;player.y=900;resetBoatMotion();driveBoat(40,${direction},0)`);
assert.equal(g.run('boatMotion.engineAge'),0);
assert.equal(g.run('boatMotion.engineStage'),'running');
assert.ok(g.run('Math.abs(boatMotion.velocity)')>0,'restart keeps movement responsive');
g.run('let puffs=0;ellipse=()=>puffs++;drawBoatExhaust(player.x,player.y,boatMotion.heading,activeVessel)');
assert.equal(g.run('puffs'),2,'both motors emit exhaust');
g.run(`advanceBoatMotion(400);driveBoat(40,${direction},0)`);
assert.equal(g.run('boatMotion.engineAge'),400,'held throttle does not restart the puff');
g.run(`advanceBoatMotion(600);driveBoat(40,0,0);driveBoat(40,${direction},0)`);
assert.equal(g.run('boatMotion.engineAge'),1000,'throttle changes while moving do not puff');
g.run(`driveBoat(20000,0,0);driveBoat(40,${direction},0)`);
assert.equal(g.run('boatMotion.engineAge'),0,'stopping and restarting emits another puff');
g.run('advanceBoatMotion(1000);puffs=0;drawBoatExhaust(player.x,player.y,boatMotion.heading,activeVessel)');
assert.equal(g.run('puffs'),0,'restart smoke clears');
}
});
for(const vessel of ['ferry','fishing'])test(`${vessel} starts with a brief exhaust puff before engaging its engines`,()=>{
const g=game();g.run(`state.ferryTicket=true;state.catches={shark:5};${vessel==='ferry'?'boardFerry()':'launchBoat()'};player.x=1100;player.y=1400`);
assert.equal(g.run('boatMotion.engineStage'),'starting');
g.run('driveBoat(100,1,0)');assert.equal(g.run('player.x'),1100);
g.run('advanceSwimming(549)');assert.equal(g.run('boatMotion.engineStage'),'starting');
g.run('let puffs=0;ellipse=()=>puffs++;drawBoatExhaust(player.x,player.y,boatMotion.heading,activeVessel)');assert.ok(g.run('puffs')>0);
g.run('advanceSwimming(1)');assert.equal(g.run('boatMotion.engineStage'),'running');
g.run('driveBoat(100,1,0)');assert.ok(g.run('Math.hypot(player.x-1100,player.y-1400)>0'));
g.run('advanceSwimming(500);puffs=0;drawBoatExhaust(player.x,player.y,boatMotion.heading,activeVessel)');assert.equal(g.run('puffs'),0);
});
test('ferry outboards are visibly larger than fishing outboards',()=>{
const g=game();g.run('let scales=[];ctx.scale=(x,y)=>scales.push([x,y]);drawOutboardMotors("ferry",false)');
assert.equal(g.run('scales.every(([x,y])=>x===1.4&&y===1.4)'),true);
g.run('scales=[];drawOutboardMotors("fishing",false)');assert.equal(g.run('scales.every(([x,y])=>x===1&&y===1)'),true);
});

test('dragon fire ignites a touched tree, burns it down to ash, and does not restart it',()=>{
const g=game();g.run('const target=burnableTrees.values().next().value;petDragonPosition={x:target.x-60,y:target.y-8};petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)');
assert.equal(g.run('target.burnAge'),0);
assert.equal(g.run('[...burnableTrees.values()].filter(t=>t.burnAge!==null).length'),1);
g.run('advancePetDragonFire(1200);draw()');assert.equal(g.run('target.burnAge'),1200);
g.run('advancePetDragonFire(TREE_BURN_DURATION);draw()');assert.equal(g.run('target.burnAge'),g.run('TREE_BURN_DURATION'));
assert.equal(g.run('drawBurningTree(target.x,target.y)'),true);
g.run('petDragonFire={elapsed:200,duration:850};checkTreeDragonFireHits()');assert.equal(g.run('target.burnAge'),g.run('TREE_BURN_DURATION'));
});

test('burned trees gradually regrow over five minutes, pause for dialogs, and can burn again',()=>{
const g=game();g.run('const target=burnableTrees.values().next().value;target.burnAge=TREE_BURN_DURATION-100;advancePetDragonFire(1100)');
assert.equal(g.run('target.regrowAge'),1000);
g.node('#challenge').open=true;g.run('advancePetDragonFire(10000)');assert.equal(g.run('target.regrowAge'),1000);g.node('#challenge').open=false;
g.run('advancePetDragonFire(149000)');assert.equal(g.run('target.regrowAge'),150000);
// Measure the transform applied to each sprite independently of internal leaf and frond transforms.
g.run(`let growthScales=[],growthScale;ctx.scale=(x,y)=>growthScale=[x,y];let flames=0;drawDragonFlame=()=>flames++;
drawTreeSprite=drawPineSprite=drawPalmSprite=()=>{growthScales.push(growthScale);growthScale=null};
for(const kind of ['tree','pine','palm']){const t=[...burnableTrees.values()].find(t=>t.kind===kind);t.burnAge=TREE_BURN_DURATION;t.regrowAge=150000;drawBurningTree(t.x,t.y);}`);
assert.equal(g.run('growthScales.length'),3);assert.equal(g.run('growthScales.every(([x,y])=>x===.52&&y===.52)'),true);assert.equal(g.run('flames'),0);
g.run('advancePetDragonFire(149999)');assert.notEqual(g.run('target.burnAge'),null);
g.run('advancePetDragonFire(1)');assert.equal(g.run('target.burnAge'),null);assert.equal(g.run('target.regrowAge'),0);
assert.equal(g.run('drawBurningTree(target.x,target.y)'),false);
g.run('petDragonPosition={x:target.x-60,y:target.y-8};petDragonFire={elapsed:200,duration:850};checkTreeDragonFireHits()');assert.equal(g.run('target.burnAge'),0);
g.run('target.regrowAge=100000;resetPetDragon()');assert.equal(g.run('target.regrowAge'),0);assert.equal(g.run('target.burnAge'),null);
});

test('dragon fire explodes all four boats once, dispatches repairs after smoke and pauses for dialogs',()=>{
for(const vessel of ['ferry','fishing','speedboat','tow']){
const g=game();g.run(`state.catches={shark:5};state.speedboat=true;const vessel='${vessel}';
const target=vessel==='tow'?{x:WATERSPORTS_DOCK.x+40,y:WATERSPORTS_DOCK.y+18}:vessel===activeVessel?boatPosition:vessel==='ferry'?ferryPosition:vessel==='speedboat'?speedboatPosition:fishingBoatPosition;
petDragonPosition={x:target.x-60,y:target.y-8};petDragonFire={elapsed:200,duration:850};advancePetDragonFire(1)`);
assert.equal(g.run('boatExplosions.has(vessel)'),true);
g.run('boatExplosions.get(vessel).elapsed=100;checkBoatDragonFireHits()');assert.equal(g.run('boatExplosions.get(vessel).elapsed'),100);
for(const elapsed of [0,100,400,900,1800,3000])g.run(`boatExplosions.get(vessel).elapsed=${elapsed};draw()`);
g.run('boatExplosions.get(vessel).elapsed=100');g.node('#challenge').open=true;
g.run('advancePetDragonFire(500)');assert.equal(g.run('boatExplosions.get(vessel).elapsed'),100);g.node('#challenge').open=false;
g.run('petDragonFire=null;nextPetDragonFire=100000;advancePetDragonFire(BOAT_EXPLOSION_DURATION-101)');assert.equal(g.run('boatExplosions.has(vessel)'),true);
g.run('advancePetDragonFire(1)');assert.equal(g.run('boatExplosions.has(vessel)'),false);
g.run('petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits()');assert.equal(g.run('boatExplosions.has(vessel)'),false);assert.equal(g.run('boatRepairs.has(vessel)'),true);assert.equal(g.run('boatUnavailable(vessel)'),true);
g.run('resetPetDragon()');assert.equal(g.run('boatExplosions.size'),0);assert.equal(g.run('boatRepairs.size'),0);
}
});

test('dragon fire destroys the yacht and seven workers rebuild it alongside in three minutes',()=>{
const g=game();
g.run(`const berth=yachtPose(0);petDragonPosition={x:berth.x-121,y:berth.y};petDragonFire={elapsed:350,duration:850};
checkBoatDragonFireHits();const blast=boatExplosions.get('yacht');petDragonFire=null;nextPetDragonFire=1e9;
player.x=YACHT_DOCK.x;player.y=YACHT_DOCK.y;state.crystals=500;boardYacht();`);
assert.ok(g.run("blast.scale>1 && blast.debris.length>createBoatBlast({...berth,vessel:'ferry'}).debris.length"));
assert.equal(g.run('yachtSession'),null);assert.equal(g.run('state.crystals'),500);
g.run("advancePetDragonFire(BOAT_EXPLOSION_DURATION+3000);const repair=boatRepairs.get('yacht');drawBoatRepairs()");
assert.equal(g.run('repair.crewWakes.length'),7);
assert.ok(g.run("repair.crewRoutes.every((route,i)=>{const p=boatRepairCrewPose(repair,i);return route.distance>90&&p.mode==='work'&&inside(p.x,p.y,yachtWorkboatHull(repair));})"));
g.run("advancePetDragonFire(180000-BOAT_EXPLOSION_DURATION-3000-1);boardYacht()");
assert.equal(g.run('yachtSession'),null);
g.run('advancePetDragonFire(1);boardYacht()');assert.equal(g.run('yachtSession.phase'),'cruise');
g.run('advancePetDragonFire(BOAT_REPAIR_TIMING.crewSpacing*6)');
assert.equal(g.run("boatRepairCrewPose(repair,6).mode"),'jump');
assert.equal(g.run("boatRepairCrewPose(repair,5).mode"),'windsurf');
g.run('advancePetDragonFire(BOAT_REPAIR_TIMING.departure)');assert.equal(g.run("boatRepairs.has('yacht')"),false);
});

test('boat ignition preserves the hull before detonation and debris lands on both shore and sea',()=>{
const g=game();g.run(`const blast=createBoatBlast({x:dock.x+20,y:dock.y+10,heading:0,vessel:'ferry'});boatExplosions.set('ferry',blast);
let hullShapes=0;const savedPolygon=polygon;polygon=(...a)=>{hullShapes++;savedPolygon(...a)};ferryArt(blast.x,blast.y)`);
assert.ok(g.run('hullShapes')>0);assert.equal(g.run("boatIsExploding('ferry')"),false);
g.run('blast.elapsed=BOAT_IGNITION_DURATION;hullShapes=0;ferryArt(blast.x,blast.y)');assert.equal(g.run('hullShapes'),0);
assert.ok(g.run('blast.debris.some(p=>p.land)'));assert.ok(g.run('blast.debris.some(p=>!p.land)'));
assert.equal(g.run('new Set(blast.debris.map(p=>p.kind)).size'),8);
g.run(`for(const p of blast.debris){
const mid=boatDebrisPose(p,p.flight/2),impact=boatDebrisPose(p,p.flight),after=boatDebrisPose(p,p.flight+1);
if(!mid.airborne||mid.z<=0||impact.airborne||impact.z!==0||after.airborne)throw new Error('Invalid ballistic impact');
if(!p.land&&(impact.x!==after.x||impact.y!==after.y||after.z!==0))throw new Error('Water impact drifted');
}
let gradients=0;ctx.createRadialGradient=()=>{gradients++;return {addColorStop(){}}};
for(const elapsed of [0,900,1799,1800,1850,2100,2400,3000,4000,5000,7000,11000]){blast.elapsed=elapsed;drawBoatExplosions();}
const before=JSON.stringify(blast);drawBoatExplosions();if(JSON.stringify(blast)!==before)throw new Error('Rendering changed simulation');`);
assert.ok(g.run('gradients')>200);
});

test('boat fire hits follow the dragon heading and altitude and the current vessel position',()=>{
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
const g=game();g.run(`const target={x:1100,y:1400,heading:.7,vessel:'ferry'};dragonFlight={stage:'flying',heading:${heading},altitude:30};
player.x=target.x-Math.cos(${heading})*55;player.y=target.y+30-Math.sin(${heading})*55;petDragonFire={elapsed:200,duration:850}`);
assert.equal(g.run('dragonFireTouchesBoat(target)'),true);
g.run('dragonFlight.altitude=180');assert.equal(g.run('dragonFireTouchesBoat(target)'),false);
g.run('dragonFlight.altitude=30;target.x+=250');assert.equal(g.run('dragonFireTouchesBoat(target)'),false);
}
const g=game();g.run(`state.catches={shark:5};activeVessel='fishing';boatPosition={x:1100,y:1400};fishingBoatPosition={x:1300,y:1400};
petDragonPosition={x:1040,y:1392};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits()`);
assert.equal(g.run("boatExplosions.get('fishing').x"),1100);
assert.equal(g.run('canUseCurrentVessel()'),false);
g.run('boating=false;swimming=true;player.x=boatPosition.x;player.y=boatPosition.y;boardOwnBoat()');assert.equal(g.run('boating'),false);
});

test('an exploding occupied boat leaves the explorer swimming and hides its sprite',()=>{
const g=game();g.run(`state.catches={shark:5};activeVessel='fishing';boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=1100;player.y=1400;boatPosition={x:1100,y:1400};
petDragonPosition={x:1040,y:1392};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits()`);
assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),true);assert.equal(g.run('boatMotion.velocity'),0);
g.run('let boatShapes=0;polygon=()=>boatShapes++;rect=()=>boatShapes++;ellipse=()=>boatShapes++;boatExplosions.get("fishing").elapsed=BOAT_IGNITION_DURATION;fishingBoatArt(1100,1400)');assert.equal(g.run('boatShapes'),0);
g.run('launchBoat()');assert.equal(g.run('boating'),false);
});

test('tree fire hits follow flight heading, mirrored sprite and altitude, and miss distant trees',()=>{
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
const g=game();g.run(`const target=burnableTrees.values().next().value;const heading=${heading};dragonFlight={stage:'flying',heading,altitude:30};player.x=target.x-Math.cos(heading)*55;player.y=target.y-8+30-Math.sin(heading)*55;petDragonFire={elapsed:200,duration:850};checkTreeDragonFireHits()`);
assert.equal(g.run('target.burnAge'),0,`heading ${heading}`);
}
const g=game();g.run('const target=burnableTrees.values().next().value;petDragonPosition={x:target.x-150,y:target.y};petDragonFire={elapsed:200,duration:850};checkTreeDragonFireHits()');assert.equal(g.run('target.burnAge'),null);
g.run('petDragonPosition={x:target.x-55,y:target.y+100};checkTreeDragonFireHits()');assert.equal(g.run('target.burnAge'),null);
});

test('burning trees pause for dialogs and clear on explorer or age reset; all tree types render ash',()=>{
const g=game();g.run('const target=burnableTrees.values().next().value;target.burnAge=100');g.node('#challenge').open=true;
g.run('advancePetDragonFire(500)');assert.equal(g.run('target.burnAge'),100);g.node('#challenge').open=false;
g.run('advancePetDragonFire(500)');assert.equal(g.run('target.burnAge'),600);
g.run('for(const t of burnableTrees.values())t.burnAge=1500;drawIslandTrees();drawBoatIslandDetails();for(const t of burnableTrees.values())t.burnAge=TREE_BURN_DURATION;drawIslandTrees();drawBoatIslandDetails()');
g.run("switchAge('7-8')");assert.equal(g.run('[...burnableTrees.values()].every(t=>t.burnAge===null)'),true);
});

test('boat spray hits towel occupants along its path and they stand, dry off, and rest again',()=>{
const g=game();
g.run(`const sunbather=beachSunbathers()[0];
boatMotion.spray=[{x:sunbather.x,y:sunbather.y-60,vx:0,vy:120,vz:45,gravity:180,life:.5,age:0}];
advanceBoatSpray(500)`);
assert.equal(g.run('sunbatherReactions.has(sunbather.i)'),true);
assert.equal(g.run('sunbatherReactions.size'),1);
for(const elapsed of [0,325,650,1400,3500,5700,6800])g.run(`sunbatherReactions.get(sunbather.i).elapsed=${elapsed};player.x=sunbather.x;player.y=sunbather.y;draw()`);
g.run('sunbatherReactions.get(sunbather.i).elapsed=1200;advanceBoatSpray(10)');assert.equal(g.run('sunbatherReactions.get(sunbather.i).elapsed'),1200);
g.node('#challenge').showModal();g.run('advanceSunbathers(500)');assert.equal(g.run('sunbatherReactions.get(sunbather.i).elapsed'),1200);g.node('#challenge').close();
g.run('advanceSwimming(6000)');assert.equal(g.run('sunbatherReactions.size'),0);
g.run('draw()');
});

test('spray misses towels when too far away or too high and beach reactions clear on player changes',()=>{
const g=game();
g.run(`const sunbather=beachSunbathers()[0];
const drop={x:sunbather.x,y:sunbather.y-40,vx:0,vy:100,vz:150,gravity:180,life:1.6,age:0};
boatMotion.spray=[{...drop},{...drop,x:sunbather.x+30,vz:45,life:.5}];advanceBoatSpray(500)`);
assert.equal(g.run('sunbatherReactions.size'),0);
g.run('sunbatherReactions.set(sunbather.i,{elapsed:900});switchAge("9-10")');assert.equal(g.run('sunbatherReactions.size'),0);
g.run('sunbatherReactions.set(sunbather.i,{elapsed:900})');g.node('#profileName').value='Dry beachgoer';g.run('createProfile()');assert.equal(g.run('sunbatherReactions.size'),0);
});

test('boat instruments follow actual speed, reverse, trim cycling, and leaving either boat',()=>{
for(const vessel of ['ferry','fishing']){
const g=game();g.run('updateWaterControls()');assert.equal(g.node('#boatInstruments').hidden,true);
g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=1100;player.y=1400;resetBoatMotion();updateWaterControls()`);
assert.equal(g.node('#boatInstruments').hidden,false);assert.equal(g.node('#boatSpeedValue').textContent,'0%');assert.equal(g.node('#boatTrimValue').textContent,'0 / 5');
g.run('driveBoat(1000,1,0);updateWaterControls()');assert.ok(parseInt(g.node('#boatSpeedValue').textContent)>0);
g.run('boatMotion.velocity=-65;updateWaterControls()');assert.equal(g.node('#boatSpeedValue').textContent,'REV 39%');assert.equal(g.node('#boatSpeedBar').style.width,'39%');
for(const level of [1,2,3,4,5,4,3,2,1,0]){g.run('cycleBoatTrim()');assert.equal(g.node('#boatTrimValue').textContent,`${level} / 5`);assert.equal(g.node('#boatTrimBar').style.width,`${level*20}%`);}
g.run('fishingActive=true;advanceBoatMotion(16);updateWaterControls()');assert.equal(g.node('#boatSpeedValue').textContent,'0%');
g.run('boating=false;swimming=true;updateWaterControls()');assert.equal(g.node('#boatInstruments').hidden,false);assert.equal(g.node('#boatSpeedInstrument').hidden,true);
}
});


test('maximum trim struggles to accelerate from rest, while trimming down restores grip',()=>{
for(const vessel of ['ferry','fishing'])for(const direction of [1,-1]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=-400;player.y=900;resetBoatMotion();boatMotion.trimStep=5;driveBoat(3000,${direction},0)`);
const slow=Math.abs(g.run('boatMotion.velocity'));
assert.ok(slow>15&&slow<30);
g.run(`cycleBoatTrim();driveBoat(500,${direction},0)`);
assert.ok(Math.abs(g.run('boatMotion.velocity'))>slow+20);
}
for(const step of [10,40,100]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=-400;player.y=900;resetBoatMotion();boatMotion.trimStep=5;for(let elapsed=0;elapsed<11000;elapsed+=${step})driveBoat(${step},1,0)`);
assert.equal(g.run('boatMotion.velocity'),105);
}
});


test('maximum trim throws full-sized spray under throttle from rest and during slow acceleration',()=>{
for(const vessel of ['ferry','fishing']){
const bursts=[];
for(const velocity of [0,2,105]){
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=-400;player.y=900;resetBoatMotion();boatMotion.trimStep=5;boatMotion.velocity=${velocity};driveBoat(0,1,0);advanceBoatMotion(40)`);
const drops=JSON.parse(g.run('JSON.stringify(boatMotion.spray)'));assert.ok(drops.length>0);
assert.ok(drops.every(p=>p.reach>=180&&p.height>=14*.65*1.6));
bursts.push(drops.map(p=>({reach:p.reach,height:p.height,size:p.size})));
if(velocity===0){g.run('driveBoat(0,0,0);advanceBoatMotion(2000)');assert.equal(g.run('boatMotion.spray.length'),0);}
}
assert.deepEqual(bursts[0],bursts[1]);assert.deepEqual(bursts[0],bursts[2]);
const g=game();g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';player.x=-400;player.y=900;resetBoatMotion();boatMotion.trimStep=5;driveBoat(40,1,0);advanceBoatMotion(40)`);
assert.ok(g.run('boatMotion.velocity')<1);assert.ok(g.run('boatMotion.spray.length')>0);assert.ok(g.run('boatMotion.spray.every(p=>p.reach>=180)'));
g.run('fishingActive=true;advanceBoatMotion(2000)');assert.equal(g.run('boatMotion.spray.length'),0);
}
});

test('boat spray wets the pet dragon, then he shakes off visible water and dries',()=>{
const g=game();g.run(`petDragonPosition={x:1100,y:1400};boatMotion.spray=[{x:1060,y:1400,vx:160,vy:0,vz:45,gravity:180,life:.5,age:0}];advanceBoatSpray(500)`);
assert.equal(g.run('petDragonWet.elapsed'),0);
g.run(`let waterBeads=0,shakeAngles=[];const originalWaterEllipse=ellipse;ellipse=(...a)=>{if(a[4]==='#a8e9f5'||a[4]==='#c5f4ff')waterBeads++;originalWaterEllipse(...a)};ctx.rotate=a=>shakeAngles.push(a);drawPetDragon()`);
assert.ok(g.run('waterBeads')>=9);
g.run('advancePetDragonWet(950);waterBeads=0;shakeAngles=[];drawPetDragon()');assert.ok(g.run('waterBeads')>9);assert.ok(g.run('shakeAngles.some(a=>Math.abs(a)>.01)'));
g.run('advanceBoatSpray(10)');assert.equal(g.run('petDragonWet.elapsed'),950);
g.node('#challenge').showModal();g.run('advancePetDragonWet(500)');assert.equal(g.run('petDragonWet.elapsed'),950);g.node('#challenge').close();
g.run('advanceSwimming(1850);waterBeads=0;drawPetDragon()');assert.equal(g.run('petDragonWet'),null);assert.equal(g.run('waterBeads'),0);
});

test('dragon spray hits respect world position, heading, altitude, and explorer resets',()=>{
const g=game();
g.run(`petDragonPosition={x:1100,y:1400};const dragonDrop={x:1100,y:1400,vx:0,vy:0,vz:0,gravity:180,life:.5,age:.1};sprayPetDragon([{...dragonDrop,x:1200},{...dragonDrop,y:1420},{...dragonDrop,vz:300,dragonCheckedAge:.08}])`);assert.equal(g.run('petDragonWet'),null);
g.run(`player.x=1100;player.y=1400;dragonFlight={stage:'flying',heading:Math.PI/2,altitude:30};sprayPetDragon([{...dragonDrop}])`);assert.equal(g.run('petDragonWet'),null);
g.run(`sprayPetDragon([{...dragonDrop,y:1420,vz:400}])`);assert.equal(g.run('petDragonWet.elapsed'),0);
g.run('resetPetDragon()');assert.equal(g.run('petDragonWet'),null);
g.run('petDragonWet={elapsed:900};switchAge("9-10")');assert.equal(g.run('petDragonWet'),null);
g.run('petDragonWet={elapsed:900}');g.node('#profileName').value='Dragon friend';g.run('createProfile()');assert.equal(g.run('petDragonWet'),null);
});

test('igniting each tree type preserves its original sprite geometry',()=>{
const g=game();
for(const kind of ['tree','pine','palm']){
g.run(`{
const t=[...burnableTrees.values()].find(t=>t.kind==='${kind}');
const originalRect=rect,originalEllipse=ellipse,originalPolygon=polygon,originalFlame=drawDragonFlame;
let geometry=[];rect=(...a)=>geometry.push(['rect',...a]);ellipse=(...a)=>geometry.push(['ellipse',...a]);polygon=(...a)=>geometry.push(['polygon',...a]);drawDragonFlame=()=>{};
const sprite=t.kind==='pine'?drawPineSprite:t.kind==='palm'?drawPalmSprite:drawTreeSprite;
sprite(t.x,t.y,t.scale);const before=JSON.stringify(geometry);geometry=[];
t.burnAge=0;drawBurningTree(t.x,t.y);const after=JSON.stringify(geometry);
rect=originalRect;ellipse=originalEllipse;polygon=originalPolygon;drawDragonFlame=originalFlame;
if(before!==after)throw new Error('Ignition changed ${kind} geometry');
}`);
}
});

test('burning trees use the same flame renderer as dragon breath and stop flames at ash',()=>{
const g=game();g.run('const originalFlame=drawDragonFlame;let flames=[];drawDragonFlame=(...args)=>{flames.push(args);originalFlame(...args)};petDragonFire={elapsed:200,duration:850};drawPetDragonFire()');assert.equal(g.run('flames.length'),1);
g.run('flames=[];const target=burnableTrees.values().next().value;target.burnAge=900;drawBurningTree(target.x,target.y)');assert.equal(g.run('flames.length'),4);assert.equal(g.run('flames.every(f=>f[3]===-Math.PI/2)'),true);
g.run('flames=[];target.burnAge=TREE_BURN_DURATION;drawBurningTree(target.x,target.y)');assert.equal(g.run('flames.length'),0);
});

test('sprayed volleyballers throw toward the boat and fetch their floating ball before returning to court',()=>{
const g=game();
g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=520;player.y=1600;const sprayed=ambientVolleyPlayers(0)[0];sprayVolleyballers([{x:sprayed.x,y:sprayed.y,vx:0,vy:0,vz:0,gravity:180,life:.5,age:.1}]);`);
assert.equal(g.run('volleySprayReactions.size'),1);
assert.equal(g.run('volleySprayReactions.get(0).phase'),'windup');
g.run('advanceVolleySprayReactions(600)');
assert.equal(g.run('volleySprayReactions.get(0).phase'),'throw');
assert.equal(g.run('volleySprayReactions.get(0).ball.target.x'),520);
assert.equal(g.run('volleySprayReactions.get(0).ball.target.y'),1600);
g.run('player.x=700;advanceVolleySprayReactions(2200);draw()');
assert.equal(g.run('volleySprayReactions.get(0).phase'),'fetch');
assert.equal(g.run('volleySprayReactions.get(0).ball.x'),520);
g.run(`let fetchedSwimming=false,carriedHome=false;for(let i=0;i<1000&&volleySprayReactions.size;i++){advanceVolleySprayReactions(20);const r=volleySprayReactions.get(0);if(r?.swimming)fetchedSwimming=true;if(r?.phase==='return')carriedHome=true;drawVolleySprayReactions();}`);
assert.equal(g.run('fetchedSwimming'),true);
assert.equal(g.run('carriedHome'),true);
assert.equal(g.run('volleySprayReactions.size'),0);
});

test('volleyball spray sweeps fast drops, ignores high misses, pauses and resets, and keeps busy courts unavailable',()=>{
const g=game();
g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=520;player.y=1700;const npc=ambientVolleyPlayers(0)[0];sprayVolleyballers([{x:npc.x,y:npc.y,vx:0,vy:0,vz:300,gravity:180,life:1,age:.2,volleyCheckedAge:.19}])`);
assert.equal(g.run('volleySprayReactions.size'),0);
g.run(`const volleyDrop={x:npc.x-30,y:npc.y,vx:600,vy:0,vz:0,gravity:180,life:.1,age:.1};sprayVolleyballers([volleyDrop]);advanceVolleySprayReactions(200);sprayVolleyballers([{...volleyDrop,volleyCheckedAge:0}])`);
assert.equal(g.run('volleySprayReactions.get(0).elapsed'),200);
g.node('#challenge').showModal();g.run('advanceVolleySprayReactions(1000)');assert.equal(g.run('volleySprayReactions.get(0).elapsed'),200);g.node('#challenge').close();
g.run('boating=false;player.x=npc.x;player.y=npc.y');assert.equal(g.run('nearbyVolleyballCourt()'),-1);
g.run('resetVolleyball()');assert.equal(g.run('volleySprayReactions.size'),0);assert.equal(g.run('nearbyVolleyballCourt()'),0);
g.run(`boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;boatMotion.spray=[{...volleyDrop,age:0,volleyCheckedAge:0}];advanceBoatSpray(100)`);assert.equal(g.run('volleySprayReactions.size'),1);
g.run("switchAge('9-10')");assert.equal(g.run('volleySprayReactions.size'),0);
});

test('low spray draws over a low dragon and beneath a dragon flying above it, without duplicate particles',()=>{
const g=game();g.run(`petDragonPosition={x:1100,y:1400};activeVessel='fishing';boatMotion.spray=[{x:1100,y:1400,vx:0,vy:0,vz:45,gravity:180,life:.5,age:.25,trim:1,size:1}];let sprayMarks=0;const oldSprayEllipse=ellipse;ellipse=(...a)=>{if(a[4]==='#f5fffc')sprayMarks++;oldSprayEllipse(...a)};drawBoatTrimSpray(0,0,0,'fishing');`);
assert.equal(g.run('sprayMarks'),0);
g.run("drawBoatTrimSpray(0,0,0,'fishing',true)");assert.equal(g.run('sprayMarks'),1);
g.run(`dragonFlight={stage:'flying',altitude:50,heading:0};player.x=1100;player.y=1400;sprayMarks=0;drawBoatTrimSpray(0,0,0,'fishing');drawBoatTrimSpray(0,0,0,'fishing',true)`);assert.equal(g.run('sprayMarks'),1);
g.run(`dragonFlight=null;const renderOrder=[];drawPetDragon=()=>renderOrder.push('dragon');drawBoatTrimSpray=(x,y,h,v,front)=>{if(front)renderOrder.push('spray')};draw()`);
assert.ok(g.run("renderOrder.indexOf('spray')>renderOrder.indexOf('dragon')"));
});

test('beach breaks peel right to left and their visible crests match catchable waves',()=>{
const g=game();
for(const i of [0,1,2]){
const first=g.run(`beachWaveProfile(1100,${i},1000,true).front`);
const later=g.run(`beachWaveProfile(1100,${i},1400,true).front`);
assert.ok(later<first,`wave ${i} must peel left`);
assert.ok(Math.abs((first-later)-22)<.001);
g.run(`surfClock=1400`);
assert.equal(g.run(`beachWaveProfile(1100,${i},surfClock,true).y`),g.run(`surfWaveY(1100,${i})`));
const front=g.run(`beachWaveProfile(1100,${i},surfClock,true).front`);
assert.ok(g.run(`beachWaveProfile(${front},${i},surfClock,true).height`)>g.run(`beachWaveProfile(${front-160},${i},surfClock,true).height`)+12*g.run(`surfWaveSize(surfWaveDistance(${i},surfClock))`));
}
g.run('camera.y=1500;state.surfRental=false;drawBeachWaves();state.surfRental=true;surfClock=12000;drawBeachWaves()');
});

test('coastal waves mask every land polygon and break over water occupants but behind boat hulls',()=>{
const g=game();
g.run(`const waterMask={holes:0,rule:null};ctx.moveTo=()=>waterMask.holes++;ctx.clip=rule=>waterMask.rule=rule;clipBeachWaveWater()`);
assert.equal(g.run('waterMask.holes'),g.run('islandPolys.length'));
assert.equal(g.run('waterMask.rule'),'evenodd');
g.run(`const coastOrder=[];
drawBeachWaves=()=>coastOrder.push('waves');
drawLochDragon=()=>coastOrder.push('swimmer');
drawFloatingSurfboard=()=>coastOrder.push('board');
drawWatersports=()=>coastOrder.push('rider');
drawMainlandBeach=()=>coastOrder.push('beach');
ferryArt=()=>coastOrder.push('ferry');
drawWakeboardBoat=()=>coastOrder.push('tow');
draw()`);
assert.deepEqual([...g.run('coastOrder')],['swimmer','board','rider','waves','beach','ferry','tow']);
});

test('beach breakers cover drifting, crashed and parked rigs while planing across a crest lifts the rider',()=>{
const g=game();
g.run(`state.surfRental=true;surfClock=1100;player.x=beachWaveProfile(1100,0,surfClock,true).front+37;
player.y=beachWaveSurfaceY(player.x,0,surfClock);
const rigLayers=[],m={heading:-Math.PI/2,velocity:0};windsurfSession=m;
drawPlayerWindsurfer=wave=>{rigLayers.push(wave?.lift||0);};
drawBeachWaves=()=>rigLayers.push('wave');
drawBoatWake=()=>{};function layers(){rigLayers.length=0;draw();return rigLayers;}`);
for(const setup of ['','m.velocity=60','m.velocity=175;m.heading=0','m.heading=-Math.PI/2;m.crash={}','parkedWindsurfer=m;windsurfSession=null']){
assert.deepEqual([...g.run(setup+';layers()')],[0,'wave'],setup);
}
const layers=g.run('windsurfSession=m;parkedWindsurfer=null;m.crash=null;layers()');
assert.equal(layers[0],'wave');assert.ok(layers[1]>0);
assert.equal(g.run('windsurferWavePose(m,surfClock+2200)'),null,'no lift between crests');
assert.deepEqual([...g.run('m.air={height:15};layers()')],['wave',0]);
});

test('windsurf boards float on unbroken swells and pitch more steeply toward the barrel even at rest',()=>{
const g=game();
g.run(`state.surfRental=true;surfClock=1100;
const lip=beachWaveProfile(1100,0,surfClock).front,m={heading:-Math.PI/2,velocity:0};
function sample(dx,dy){
const x=lip+dx,y=beachWaveSurfaceY(x,0,surfClock)+dy;
return windsurferWavePose(m,surfClock,x,y);
}
const shoulder=sample(-170,14),face=sample(-50,14),steep=sample(-12,14);
const r=windsurferRig(0,0,m.heading,0,m,steep);`);
assert.ok(g.run('shoulder.lift>0&&shoulder.wash===0'));
assert.ok(g.run('shoulder.pitch>0&&shoulder.pitch<face.pitch&&face.pitch<steep.pitch'));
assert.ok(g.run('steep.lift>face.lift&&face.lift>shoulder.lift'));
assert.ok(g.run('r.heightAt(r.world(14,0,0))>r.heightAt(r.world(-14,0,0))+10'));
assert.ok(g.run('sample(-12,-16).pitch<0'),'tail follows the crest on the back');
assert.ok(g.run('sample(-12,0).lift>sample(-12,14).lift'));
assert.ok(g.run('sample(12,0).lift>sample(18,0).lift&&sample(18,0).lift>sample(26,0).lift'),'settle as the curl peels across the deck');
assert.ok(g.run('Math.abs(sample(-12,0).lift-sample(-612,0).lift)<1e-6'),'repeat across open sections');
assert.equal(g.run('m.air={height:15};sample(-12,0)'),null);
});

test('windsurf whitewater cuts the sail at its physical height and leaves the masthead exposed',()=>{
const g=game();
g.run(`state.surfRental=true;surfClock=1100;const m={heading:0,velocity:0};
const x=beachWaveProfile(1100,0,surfClock).front+46,y=beachWaveSurfaceY(x,0,surfClock);
const wave=windsurferWavePose(m,surfClock,x,y),rig=windsurferRig(x,y,0,0,m,wave);
const heights=[];const testRig={...rig,project:p=>{heights.push(rig.heightAt(p));return rig.project(p)}};
let rule;ctx.clip=r=>rule=r;clipWindsurferWhitewater(testRig,wave.wash);`);
assert.equal(g.run('rule'),'evenodd');
assert.ok(g.run('wave.wash>0&&wave.wash<rig.heightAt(rig.tip3)'));
assert.ok(g.run('heights.length>=3&&heights.every(h=>h>=wave.wash-1e-6)'));
assert.ok(g.run('heights.some(h=>Math.abs(h-wave.wash)<1e-6)'));
assert.ok(g.run('windsurferDrySail(rig,5).length>heights.length'));
assert.equal(g.run('windsurferDrySail(rig,100).length'),0);
});

test('windsurf spray starts at the lifted rail when the swell overtakes a stationary board tail first',()=>{
const g=game();
g.run(`state.surfRental=true;surfClock=1100;
player.x=beachWaveProfile(1100,0,surfClock).front-160;
player.y=beachWaveSurfaceY(player.x,0,surfClock)+20;
const m={heading:Math.PI/2,velocity:0,clock:0};advanceWindsurferWaves(m,16);
surfClock+=90;advanceWindsurferWaves(m,90);`);
assert.equal(g.run('m.waveSpraySweep.reverse'),true);
assert.ok(g.run('m.spray.length>0&&m.spray.every(p=>p.z>0&&p.y<player.y)'));
const count=g.run('m.spray.length');
g.run('advanceWindsurferWaves(m,16)');
assert.equal(g.run('m.spray.length'),count,'a stationary crest cannot keep emitting');
g.run('surfClock+=350;advanceWindsurferWaves(m,350)');
assert.ok(g.run('m.spray.length')>count);
});

test('idle hulls ripple in calm water until moving or airborne',()=>{
const g=game();
g.run(`camera.x=0;camera.y=0;
let radii=[];
ctx.ellipse=(x,y,rx)=>radii.push(rx);
function ripples(vessel){
radii=[];
drawIdleBoatSplash(150,150,0,vessel);
return radii;
}`);
for(const vessel of ['ferry','speedboat','fishing','jetski','tow']){
assert.ok(g.run(`ripples('${vessel}').length`)>0,vessel);
}
g.run("boating=true;activeVessel='fishing';const first=ripples('fishing')[0];frame+=20");
assert.notEqual(g.run("ripples('fishing')[0]"),g.run('first'));
assert.equal(g.run("boatMotion.velocity=12;ripples('fishing').length"),0);
assert.equal(g.run("boatMotion.velocity=0;boatMotion.waveHeight=5;ripples('fishing').length"),0);
});

test('breaking waves splash against exposed idle hulls without driving the boat or duplicating moving spray',()=>{
const g=game();
g.run(`state.surfRental=true;surfClock=1100;
const x=beachWaveProfile(1100,0,surfClock,true).front+37,y=beachWaveSurfaceY(x,0,surfClock);
camera.x=x-240;camera.y=y-150;
let drops=[];ctx.moveTo=(x,y)=>drops.push([x,y]);
function splash(v,heading=0,offset=10){drops=[];drawIdleBoatSplash(x,y+offset,heading,v);return drops;}
const before=JSON.stringify(boatMotion)`);
for(const vessel of ['ferry','speedboat','fishing','jetski','tow']){
assert.ok(g.run(`splash('${vessel}').length`)>0,vessel);
assert.equal(g.run(`splash('${vessel}',0,90).length`),0);
}
assert.ok(g.run("splash('ferry',-Math.PI/2,39).length")>0);
assert.equal(g.run('JSON.stringify(boatMotion)'),g.run('before'));
g.run("boating=true;activeVessel='ferry';boatMotion.velocity=0");
assert.ok(g.run("splash('ferry').length")>0);
assert.equal(g.run("boatMotion.velocity=25;splash('ferry').length"),0);
assert.equal(g.run("boatMotion.velocity=0;boatMotion.waveHeight=15;splash('ferry').length"),0);
});

test('Driftwood Isle breaks the swell at its exposed shore and shelters water behind it',()=>{
const g=game();
const shore=g.run('islandSwellCrossings(650)[0].north');
assert.ok(shore>1170&&shore<1190);
assert.equal(g.run('islandSwellCrossings(810).length'),0);
assert.equal(g.run("boatWaveContact(650,1320,0,'fishing',0,0,0)"),null);
assert.ok(g.run("islandSwellStrength(650,1420)>0 && islandSwellStrength(650,1420)<1"));
assert.equal(g.run("islandSwellStrength(650,beachShoreY(650)-20)"),1);
assert.ok(g.run("boatWaveContact(650,1500,0,'fishing',0,0,0)"));
assert.ok(g.run("boatWaveContact(810,1420,0,'fishing',0,0,0)"));
g.run(`camera.x=650;camera.y=1100;state.surfRental=true;
const impactTime=(islandSwellCrossings(650)[0].north-beachShoreY(650)+SURF_SWELL_START)*SURF_SWELL_PERIOD/SURF_SWELL_TRAVEL;
let fringe=[];rect=(x,y,w,h,color)=>{if(x===650&&color==='#f0fff0')fringe.push(y);};
surfClock=impactTime;drawIslandShoreBreak();`);
assert.ok(g.run('fringe.some(y=>Math.abs(y-islandSwellCrossings(650)[0].north)<8)'));
g.run('fringe=[];surfClock+=1600;drawIslandShoreBreak()');
assert.equal(g.run('fringe.length'),0);
});

test('beach shore wash advances onto sand and recedes continuously after the wave wraps',()=>{
const g=game();
assert.equal(g.run('beachWaveWashProfile(150)'),null);
assert.equal(g.run('beachWaveWashProfile(60).alpha'),0);
assert.ok(g.run('beachWaveWashProfile(30).edge')>0,'the spent wave crosses onto sand');
assert.equal(g.run('beachWaveWashProfile(11).edge'),18);
assert.equal(g.run('JSON.stringify(beachWaveWashProfile(11))'),g.run('JSON.stringify(beachWaveWashProfile(SURF_SWELL_START))'),'the wave wrap preserves the wash');
assert.ok(g.run('beachWaveWashProfile(SURF_SWELL_START-20).edge')<18,'backwash retreats');
assert.equal(g.run('beachWaveWashProfile(SURF_SWELL_START-35).alpha'),0);
g.run(`camera.x=820;camera.y=1500;const washOrder=[];
polygon=()=>washOrder.push('sand');drawBeachShoreWash=()=>washOrder.push('wash');
drawSunbatherTowel=()=>washOrder.push('towel');drawMainlandBeach()`);
assert.ok(g.run("washOrder.indexOf('wash')>washOrder.indexOf('sand')"));
assert.ok(g.run("washOrder.indexOf('towel')>washOrder.indexOf('wash')"));
});

test('whitewater alone covers swimmers and duck-diving boards, with nose-first entry and resurfacing',()=>{
const g=surfGame();
g.run(`surfClock=1000;const lipX=beachWaveProfile(1100,1,surfClock,true).front;
const waveX=lipX+50,foam=beachWaveWhitewaterProfile(waveX,1,surfClock);
const foamY=t=>foam.y+foam.bottom-t*(foam.bottom-foam.top)`);
const sample=t=>g.run(`beachWaveSubmersion(waveX,foamY(${t}))`);
assert.equal(sample(-.1),null,'visible before reaching the foam');
assert.equal(sample(.1).stage,'entering');
assert.ok(sample(.1).edge>sample(.3).edge,'entry hides the positive-X nose before the tail');
assert.equal(sample(.5).stage,'under');
assert.equal(sample(.7).stage,'emerging');
assert.ok(sample(.7).edge>sample(.9).edge,'resurfacing reveals the positive-X nose before the tail');
assert.equal(sample(1.1),null,'visible after leaving the foam');
assert.equal(g.run('beachWaveSubmersion(lipX-40,beachWaveSurfaceY(lipX-40,1,surfClock))'),null,'unbroken face ahead of the lip never hides the character');
g.run(`player.x=waveX;player.y=foamY(.5);let waveClips=[],foregroundFoam=0;
ctx.rect=(...args)=>waveClips.push(args);drawBeachWaveWhitewater=()=>foregroundFoam++;
draw()`);
assert.equal(g.run('waveClips.some(r=>r.every(v=>v===0))'),true);
assert.ok(g.run('foregroundFoam')>0,'whitewater renders over the board at the transition');
g.run(`surfSession=null;swimming=true;swimMotion.effort=1;waveClips=[];foregroundFoam=0;draw()`);
assert.equal(g.run('waveClips.some(r=>r.every(v=>v===0))'),true);
assert.ok(g.run('foregroundFoam')>0,'whitewater renders over the swimmer at the transition');
g.run('waveClips=[];drawSwimmingCharacter(player.x,player.y-400)');
assert.equal(g.run('waveClips.length'),0,'open-water swimmers stay visible away from the beach break');
g.run('swimming=false;surfSession={phase:"paddling",paused:true,paddleHeading:0};const beforeDive=JSON.stringify(surfSession);drawSurfingWorld();drawSurfingWorld()');
assert.equal(g.run('JSON.stringify(surfSession)'),g.run('beforeDive'),'rendering never advances a paused dive');
});

test('surf up and down carve across the face while a centered camera scrolls water right',()=>{
const up=surfGame(),down=surfGame();
for(const [g,key] of [[up,'up'],[down,'down']])g.run(`setSurfTestRide();surfSession.y=.5;surfSession.angle=Math.PI;keys.add('${key}');advanceSurfing(600)`);
assert.ok(up.run('surfSession.y')<.45);assert.ok(down.run('surfSession.y')>.55);
assert.ok(up.run('surfSession.speed')>down.run('surfSession.speed'));
for(const g of [up,down]){
assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.scroll')>20);
assert.ok(Math.abs(g.run('surfRideView().riderX')-224)<11);
assert.equal(g.node('#surfUp').hidden,false);assert.equal(g.node('#surfDown').hidden,false);
}
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=Math.PI;const glints=[];const scrollRect=rect;rect=(x,y,w,h,color)=>{if(color==='#77cbc5')glints.push(x);scrollRect(x,y,w,h,color)};drawSurfWaveFace();const glintStart=glints[0];glints.length=0;advanceSurfing(200);drawSurfWaveFace()`);
assert.ok(g.run('glints[0]')>g.run('glintStart'));
const scroll=g.run('surfSession.scroll');g.run('draw();draw()');assert.equal(g.run('surfSession.scroll'),scroll);
g.run('surfSession.paused=true;advanceSurfing(1000)');assert.equal(g.run('surfSession.scroll'),scroll);
});

test('surf tube riding survives a partially visible lip and fails beyond it or at the roof or trough',()=>{
for(const size of [.48,.7,1]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.98;surfSession.y=.4;surfSession.angle=Math.PI;surfSession.speed=.7;updateSurfUI()`);
assert.equal(g.run('surfBarrelState().hidden'),true);assert.equal(g.run('surfBarrelState().overrun'),false);assert.match(g.node('#surfLine').textContent,/Tube Ride!/);
g.run('advanceSurfing(100);drawSurfGame()');assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.score')>0);
g.run('advanceSurfing(1000)');assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfBarrelState().hidden'),false,'high pace brings rider out of curtain');
g.run('surfSession.x=1.1;advanceSurfing(16)');assert.equal(g.run('surfSession.phase'),'riding');
g.run('surfSession.x=1.47;advanceSurfing(1)');
assert.ok(g.run('surfLipCrown(surfRideView())<0'));assert.equal(g.run('surfSession.phase'),'riding');
assert.equal(g.run('surfBarrelState().lineMultiplier'),50);
g.run('surfSession.speed=.12;for(let t=0;t<1200&&surfSession.phase==="riding";t+=16)advanceSurfing(16)');
assert.equal(g.run('surfSession.phase'),'wipeout');assert.match(g.run('surfSession.message'),/Too deep/);
assert.equal(g.run('surfSession.wipeoutStart.inTube'),true);
g.run('setSurfTestRide();surfSession.x=1.1');
g.run('surfSession.y=.1;advanceSurfing(16)');assert.equal(g.run('surfSession.phase'),'wipeout');assert.match(g.run('surfSession.message'),/tube roof/);
g.run("setSurfTestRide();surfSession.x=3;surfSession.y=.95;advanceSurfing(16)");assert.equal(g.run('surfSession.phase'),'wipeout');assert.match(g.run('surfSession.message'),/Too low/);
}
});
test('surf faster curl gains on medium-speed coasting while a fast line opens a gap',()=>{
const slow=surfGame(),fast=surfGame();
for(const [g,speed] of [[slow,.5],[fast,.75]])g.run(`setSurfTestRide();surfSession.x=.6;surfSession.y=.5;surfSession.angle=Math.PI;surfSession.speed=${speed};var startingGap=surfRideView().breakX-surfRideView().riderX;advanceSurfing(1000)`);
assert.equal(slow.run('surfSession.phase'),'riding');assert.equal(fast.run('surfSession.phase'),'riding');
assert.ok(slow.run('surfRideView().breakX-surfRideView().riderX')<slow.run('startingGap'),'moderate coasting no longer outruns the curl');
assert.ok(fast.run('surfRideView().breakX-surfRideView().riderX')>fast.run('startingGap'),'speed still lets the rider escape');
slow.run("for(let t=0;t<12000&&surfSession.phase==='riding';t+=16)advanceSurfing(16)");
assert.equal(slow.run('surfSession.phase'),'wipeout');assert.match(slow.run('surfSession.message'),/Too deep/);
});
test('surf high lines gain speed and pull ahead of the curl while low lines lose ground',()=>{
const high=surfGame(),low=surfGame();
for(const [g,y] of [[high,.2],[low,.75]])g.run(`setSurfTestRide();surfSession.x=.8;surfSession.y=${y};surfSession.speed=.55;surfSession.angle=Math.PI;var lineGap=surfRideView().breakX-surfRideView().riderX;advanceSurfing(1800)`);
assert.equal(high.run('surfSession.phase'),'riding');assert.equal(low.run('surfSession.phase'),'riding');
assert.ok(high.run('surfSession.speed')>low.run('surfSession.speed')+.15);
assert.ok(high.run('surfRideView().breakX-surfRideView().riderX')>high.run('lineGap'));
assert.ok(low.run('surfRideView().breakX-surfRideView().riderX')<low.run('lineGap'));
});
test('surf covered rider renders a very faint silhouette while the opening remains clear',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=2;surfSession.y=.4;var silhouettePasses=[],silhouetteAlpha=[];ctx.globalAlpha=1;ctx.save=()=>silhouetteAlpha.push(ctx.globalAlpha);ctx.restore=()=>{ctx.globalAlpha=silhouetteAlpha.pop()};drawSurfTubeOccupant(()=>silhouettePasses.push(ctx.globalAlpha),false,true)`);
assert.deepEqual(Array.from(g.run('silhouettePasses')),[.08,1]);assert.equal(g.run('ctx.globalAlpha'),1);
g.run('surfSession.x=.3;silhouettePasses=[];drawSurfTubeOccupant(()=>silhouettePasses.push(ctx.globalAlpha),false,true)');assert.deepEqual(Array.from(g.run('silhouettePasses')),[1]);
});
test('surf tube curtain clips submerged occupants, with matching opening positions at every wave size',()=>{
const g=surfGame();
for(const size of [.48,.7,1]){
g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.98;surfSession.y=.4;var tubeWave=surfRideView(),tubeCrest=surfFaceCrest(tubeWave.riderX,tubeWave),tubeScreenY=279-(279-(tubeCrest+.4*(279-tubeCrest)))*${size};var tubeClips=0;ctx.clip=()=>{tubeClips++};drawSurfTubeOccupant(()=>{})`);
assert.equal(g.run('tubeClips'),1);assert.ok(g.run('Math.abs(surfTubeOpening(tubeScreenY,tubeWave)-(surfBarrelState().edge-9))<1e-8'));
g.run(`surfSession.phase='airborne';tubeClips=0;drawSurfTubeOccupant(()=>{})`);assert.equal(g.run('tubeClips'),0);
}
});

test('breaking whitewater chases from the right when slow and recedes when the surfer gains speed',()=>{
const slow=surfGame(),fast=surfGame();
for(const [g,speed] of [[slow,.14],[fast,.68]]){
g.run(`setSurfTestRide();surfSession.angle=Math.PI;surfSession.speed=${speed};const beforeChase=surfRideView();advanceSurfing(500)`);
assert.ok(Math.abs(g.run('surfRideView().riderX-beforeChase.riderX'))<5);
}
assert.ok(slow.run('surfRideView().breakX')<slow.run('beforeChase.breakX'));
assert.ok(fast.run('surfRideView().breakX')>fast.run('beforeChase.breakX'));
slow.run("surfSession.x=1.08;advanceSurfing(16)");assert.equal(slow.run('surfSession.phase'),'riding');assert.equal(slow.run('surfBarrelState().hidden'),true);
});

test('pumping keeps the lip behind the surfer while coasting enters the tube and crest-holding wipes out',()=>{
const pumped=surfGame(),coast=surfGame();
for(const g of [pumped,coast])g.run(`setSurfTestRide();surfSession.angle=Math.PI;surfSession.y=.45`);
pumped.run(`let pumpKey='down';for(let t=0;t<12000&&surfSession.phase==='riding';t+=40){if(surfSession.y>.66)pumpKey='up';if(surfSession.y<.22)pumpKey='down';keys.clear();if(t%240!==0)keys.add(pumpKey);advanceSurfing(40)}`);
assert.equal(pumped.run('surfSession.phase'),'riding');assert.ok(pumped.run('surfSession.speed')>.65);
coast.run(`for(let t=0;t<12000&&!surfBarrelState().hidden&&surfSession.phase==='riding';t+=40)advanceSurfing(40)`);
assert.equal(coast.run('surfSession.phase'),'riding');assert.equal(coast.run('surfBarrelState().hidden'),true);
const crest=surfGame();crest.run(`setSurfTestRide();surfSession.angle=Math.PI+.72;surfSession.y=.012;surfSession.speed=.5;keys.add('up');advanceSurfing(400)`);
assert.equal(crest.run('surfSession.phase'),'wipeout');assert.match(crest.run('surfSession.message'),/tail clears the lip/);
});

test('surf crest escape follows the tail, while a timely downward turn or jump saves the rider',()=>{
for(const size of [.48,.7,1]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.y=.012;surfSession.angle=Math.PI*1.5;surfSession.speed=.6;advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'riding','nose may cross crest before tail');
assert.ok(g.run('surfSession.y<.012'));
g.run(`surfSession.paused=true`);const before=g.run('surfSession.y');g.run('advanceSurfing(500)');assert.equal(g.run('surfSession.y'),before);
g.run(`surfSession.paused=false;for(let t=0;t<800&&surfSession.phase==='riding';t+=16)advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'wipeout');assert.equal(g.run('surfTailClearOfLip()'),true);assert.match(g.run('surfSession.message'),/tail clears the lip/);
const turn=surfGame();turn.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.y=.14;surfSession.angle=Math.PI+.4;surfSession.speed=.6;keys.add('down');advanceSurfing(300)`);
assert.equal(turn.run('surfSession.phase'),'riding');assert.ok(turn.run('Math.sin(surfSession.angle)>0'));assert.equal(turn.run('surfTailClearOfLip()'),false);
const jump=surfGame();jump.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.y=.012;surfSession.angle=Math.PI*1.5;surfSession.speed=.6;requestSurfAir();advanceSurfing(200)`);
assert.equal(jump.run('surfSession.phase'),'airborne');assert.equal(jump.run('surfSession.wipeouts'),0);
}
});

test('Space launches only on a fresh press at the crest and touch controls request the same air',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.speed=.7;surfSession.angle=Math.PI+.6;surfSession.y=.5;const airEvent={repeat:false,preventDefault(){}};handleSurfKey(' ',airEvent);advanceSurfing(300);surfSession.y=.025;handleSurfKey(' ',{...airEvent,repeat:true});advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'riding');
g.run(`handleSurfKey(' ',airEvent);advanceSurfing(16)`);assert.equal(g.run('surfSession.phase'),'airborne');
const touch=surfGame();touch.run(`setSurfTestRide();surfSession.speed=.7;surfSession.angle=Math.PI+.6;surfSession.y=.025;updateSurfUI()`);
assert.equal(touch.node('#surfAction').textContent,'Air - Tap Space, Snap - Hold Space');
touch.node('#surfAction').onpointerdown({preventDefault(){},pointerId:1});touch.run('advanceSurfing(16)');assert.equal(touch.run('surfSession.phase'),'airborne');
const snapshot=touch.run('JSON.stringify([surfSession.airHeight,surfSession.airSpin,surfSession.scroll,surfSession.remaining])');
touch.run(`surfSession.paused=true;keys.add('right');advanceSurfing(1000)`);assert.equal(touch.run('JSON.stringify([surfSession.airHeight,surfSession.airSpin,surfSession.scroll,surfSession.remaining])'),snapshot);
});

test('surf curling-lip proximity boosts every snap tier using its starting position',()=>{
for(const [quality,base] of [[.2,150],[.6,300],[1,500]]){
const rewards=[];
for(const x of [.3,.6,.78]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=${x};surfSession.y=.02;surfSession.angle=2.6;startSurfSnap(surfSession,1);surfSession.snap.quality=${quality};surfSession.snap.age=604;surfSession.snap.delta=0`);
const multiplier=g.run('surfSession.snap.lipMultiplier');
g.run('surfSession.x=.3;surfClock+=300;advanceSurfing(16)');
assert.equal(g.run('surfSession.phase'),'riding');
const reward=g.run('surfSession.lastTrick.bonus');rewards.push(reward);
assert.equal(reward,Math.round(base*multiplier));
assert.equal(g.node('#surfTrickBonus').textContent,`+${reward} POINTS`);
}
assert.equal(rewards[0],base);assert.ok(rewards[1]>rewards[0]);assert.ok(rewards[2]>rewards[1]);assert.ok(rewards[2]<=base*2);
}
});
test('surf curling-lip proximity boosts basic and spinning airs using launch position',()=>{
for(const [spins,base] of [[0,300],[1,900],[2,1800],[3,3000],[4,4500]]){
const rewards=[];
for(const x of [.3,.6,.78]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=${x};surfSession.y=.025;surfSession.angle=Math.PI+.6;surfSession.speed=.7;requestSurfAir();advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'airborne');const multiplier=g.run('surfSession.airLipMultiplier');
g.run(`surfSession.x=.3;surfClock+=300;surfSession.airHeight=.001;surfSession.airV=-1;surfSession.airTurns=${spins}*Math.PI*2;surfSession.airSpin=-Math.PI/2;advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'riding');const reward=g.run('surfSession.lastTrick.bonus');rewards.push(reward);
assert.equal(reward,Math.round(base*multiplier));assert.equal(g.node('#surfTrickBonus').textContent,`+${reward} POINTS`);
g.run('prepareSurfTakeoff(.7)');assert.equal(g.run('surfSession.airLipMultiplier'),1);
}
assert.equal(rewards[0],base);assert.ok(rewards[1]>rewards[0]);assert.ok(rewards[2]>rewards[1]);assert.ok(rewards[2]<=base*2);
}
const failed=surfGame();failed.run(`setSurfTestRide();surfSession.x=.78;surfSession.y=.025;surfSession.angle=Math.PI+.6;surfSession.speed=.7;requestSurfAir();advanceSurfing(16);const beforeFailedAir=surfSession.score;surfSession.airHeight=.001;surfSession.airV=-1;surfSession.airSpin=Math.PI;advanceSurfing(16)`);
assert.equal(failed.run('surfSession.phase'),'wipeout');assert.equal(failed.run('surfSession.score'),failed.run('beforeFailedAir'));
});
test('surf lip multiplier peaks at the curling crown and falls on either side at every wave size',()=>{
const g=surfGame();
for(const size of [.48,.7,1]){
g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.86+(surfLipCrown(surfRideView())-surfRideView().breakX)/440`);
assert.ok(Math.abs(g.run('surfTrickLipMultiplier()')-2)<1e-9);
g.run('surfSession.x-=90/440');assert.ok(Math.abs(g.run('surfTrickLipMultiplier()')-1.5)<1e-9);
g.run('surfSession.x+=180/440');assert.ok(Math.abs(g.run('surfTrickLipMultiplier()')-1.5)<1e-9);
}
});
test('surf completed aerials name single through quad forward alleyoops and backward backflips',()=>{
for(const [count,label,bonus] of [[1,'Single',900],[2,'Double',1800],[3,'Triple',3000],[4,'Quad',4500]])for(const [direction,name] of [[-1,'Alleyoop'],[1,'Backflip']]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfSession.airHeight=.001;surfSession.airV=-1;surfSession.airTurns=${count}*Math.PI*2;surfSession.airSpinPeak=${direction}*${count}*Math.PI*2;surfSession.airSpin=-Math.PI/2;advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfSession.lastTrick.name'),`${label} ${name}`);assert.equal(g.node('#surfTrick').textContent,`${label} ${name}`);assert.equal(g.node('#surfTrickBonus').textContent,`+${bonus} POINTS`);
}
});
test('surf HUD records named snap tiers, tube entries, points, and heat without duplicating tube tricks each frame',()=>{
for(const [quality,name,bonus] of [[.2,'Hack',150],[.6,'Slash',300],[1,'Layback Snap',500]]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.snap={age:604,quality:${quality},startAngle:2.6,delta:0};advanceSurfing(16)`);assert.equal(g.run('surfSession.lastTrick.name'),name);assert.equal(g.node('#surfTrick').textContent,name);assert.equal(g.run('surfSession.lastTrick.bonus'),bonus);assert.equal(g.node('#surfTrickBonus').textContent,`+${bonus} POINTS`);
}
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=.80;surfSession.y=.4;surfSession.speed=.55;surfSession.angle=Math.PI;advanceSurfing(64)`);
assert.equal(g.run(`surfSession.tricks.filter(trick=>trick.name==='Tube Ride!').length`),1);assert.equal(g.node('#surfTrick').textContent,'Tube Ride!');
g.run(`surfSession.score=12345;surfSession.remaining=65000;recordSurfTrick(surfSession,'Single Alleyoop',500);recordSurfTrick(surfSession,'Slash',90);updateSurfUI()`);
assert.equal(g.node('#surfScore').textContent,'12,345');assert.equal(g.node('#surfTime').textContent,'1:05');assert.equal(g.node('#surfTrick').textContent,'Slash');assert.match(g.node('#surfTrickHistory').textContent,/Single Alleyoop.*Tube Ride!/);
g.run('prepareSurfPaddleOut();updateSurfUI()');assert.equal(g.node('#surfTrick').textContent,'Slash','tricks remain through the heat');
});

test('surf aerials keep the curling lip moving forward and never reverse ocean scroll',()=>{
for(const speed of [.3,.65,.85])for(const spin of ['left','right']){
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfSession.y=.012;surfSession.airHeight=3;surfSession.airV=0;surfSession.speed=${speed};surfSession.angle=Math.PI+.5;keys.add('${spin}')`);
let edge=g.run('surfRideView().breakX'),crown=g.run('surfLipCrown(surfRideView())'),scroll=g.run('surfSession.scroll');
for(let i=0;i<12;i++){
g.run('advanceSurfing(40)');assert.equal(g.run('surfSession.phase'),'airborne');
const nextEdge=g.run('surfRideView().breakX'),nextCrown=g.run('surfLipCrown(surfRideView())'),nextScroll=g.run('surfSession.scroll');
assert.ok(nextEdge<edge,'curl keeps peeling left');assert.ok(nextCrown<crown,'visible crown cannot retreat');assert.ok(nextScroll>scroll,'ocean keeps flowing right');edge=nextEdge;crown=nextCrown;scroll=nextScroll;
}
const snapshot=g.run('JSON.stringify([surfSession.x,surfSession.scroll,surfSession.airSpin])');g.run('surfSession.paused=true;advanceSurfing(300)');assert.equal(g.run('JSON.stringify([surfSession.x,surfSession.scroll,surfSession.airSpin])'),snapshot);
}
});

test('air landings accept every downward nose angle, exclude horizontal and upward, and boost speed',()=>{
for(const degrees of [.01,30,45,89.9,90,90.01,110,135,170,179.9])for(const turns of [-2,0,2]){
const g=surfGame();g.run(`surfSession.phase='airborne';surfSession.y=.012;surfSession.x=.43;surfSession.speed=.5;surfSession.angle=0;surfSession.airSpin=${degrees}*Math.PI/180-Math.PI+${turns}*Math.PI*2;surfSession.airHeight=.001;surfSession.airV=-1;advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'riding',`landing ${degrees}° with ${turns} extra turns`);
assert.equal(g.run('surfSession.wipeouts'),0);assert.ok(g.run('surfSession.score')>=100);assert.ok(g.run('surfSession.speed')>.61);
assert.ok(Math.abs(g.run('surfSession.angle')-degrees*Math.PI/180)<1e-6);assert.match(g.run('surfSession.message'),/SPEED BOOST/);
}
for(const degrees of [0,180,180.1,225,270,359.9]){
const g=surfGame();g.run(`surfSession.phase='airborne';surfSession.y=.012;surfSession.speed=.5;surfSession.angle=Math.PI-.5;surfSession.airSpin=${degrees}*Math.PI/180-Math.PI;surfSession.airHeight=.001;surfSession.airV=-1;advanceSurfing(16)`);
assert.equal(g.run('surfSession.phase'),'wipeout',`invalid landing ${degrees}°`);
assert.equal(g.run('surfSession.score'),0);
}
});

test('map swells shrink toward shore and each riding size keeps its barrel collision aligned',()=>{
const g=surfGame();
const heights=[70,150,280].map(distance=>g.run(`beachWaveProfile(beachWaveProfile(1100,0,(SURF_SWELL_START-${distance})/SURF_SWELL_TRAVEL*SURF_SWELL_PERIOD,true).front,0,(SURF_SWELL_START-${distance})/SURF_SWELL_TRAVEL*SURF_SWELL_PERIOD,true).height`));
assert.ok(heights[0]<heights[1]);assert.ok(heights[1]<heights[2]);
for(const size of [.48,.7,1]){
g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.80;surfSession.y=.4;draw()`);
assert.equal(g.run('surfBarrelState().half'),true);
g.run('surfSession.x=1.08');assert.equal(g.run('surfBarrelState().overrun'),true);
}
});

test('surf bottom turns bank toward the face and foreshorten the visible torso in either travel direction',()=>{
for(const [heading,turn] of [[Math.PI,1],[0,-1]]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=${heading};surfSession.carveLean=0;var neutralTorso=surfRiderPose().torsoHeight;surfSession.carveLean=${turn}`);
assert.equal(g.run('surfRiderPose().intoFace'),1);
assert.ok(g.run('surfRiderPose().torsoHeight')<g.run('neutralTorso')*.4);
assert.ok(Math.abs(g.run('surfRiderPose().lean'))<1e-8,'faceward bank is not an arbitrary sideways shift');
g.run('var leaningShirt=[];const bankPolygon=polygon;polygon=(points,color,...rest)=>{if(color===characterColors().shirt)leaningShirt=points;bankPolygon(points,color,...rest)};drawSurfRider(224,140,surfBoardRotation())');
assert.ok(g.run('surfRiderPose().faceLeanOffset')>5,'away lean projects up the wave');
assert.ok(g.run('leaningShirt[0][1]-(leaningShirt[2][1]+leaningShirt[3][1])/2')>8,'shoulders move away/up the face rather than down toward the camera');
assert.ok(Math.abs(g.run('leaningShirt[2][0]-leaningShirt[3][0]'))<6,'far shoulders narrow with perspective');
g.run(`surfSession.carveLean=${-turn}`);assert.equal(g.run('surfRiderPose().intoFace'),0);assert.equal(g.run('surfRiderPose().torsoHeight'),8);
}
});
test('surf side turns lean into the inside rail and banking leaves air, wipeout, and snap poses intact',()=>{
const g=surfGame();g.run('setSurfTestRide();surfSession.angle=Math.PI/2;surfSession.carveLean=1');assert.equal(g.run('surfRiderPose().lean'),7);
g.run('surfSession.carveLean=-1');assert.equal(g.run('surfRiderPose().lean'),-7);
for(const phase of ['airborne','wipeout','popup']){g.run(`surfSession.phase='${phase}';surfSession.angle=Math.PI;surfSession.carveLean=1`);assert.equal(g.run('surfRiderPose().intoFace'),0);}
g.run("surfSession.phase='riding';surfSession.snap={age:310,quality:1}");assert.equal(g.run('surfRiderPose().intoFace'),0);
});
test('surf arms lead the nose into both turns before the rail lean catches up',()=>{
for(const [key,sign] of [['right',1],['left',-1]])for(const heading of [Math.PI-.5,Math.PI,Math.PI+.5]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=.3;surfSession.y=.4;surfSession.angle=${heading};surfSession.speed=.65;keys.add('${key}');advanceSurfing(64)`);
assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfRiderPose().armLead')*sign>0);
assert.ok(g.run('Math.abs(surfSession.armTurn)>Math.abs(surfSession.carveLean)'));
assert.ok(g.run('Math.abs(surfRiderPose().armLead)')<=.8);
assert.ok(Math.abs(g.run('surfRiderPose().armHeading-(Math.PI-surfSession.angle)+surfRiderPose().armLead'))<1e-9);
g.run('drawSurfRider(224,140,surfBoardRotation())');
}
});
test('surf arm balance settles on release, reverses smoothly, and freezes with pause and dialogs',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.x=.3;surfSession.y=.4;surfSession.angle=Math.PI;keys.add('right');advanceSurfing(160)`);
const before=g.run('surfSession.armTurn');assert.ok(before>0);
g.run('keys.clear();advanceSurfing(160)');assert.ok(g.run('surfSession.armTurn')<before*.15);
g.run("keys.add('left');advanceSurfing(160)");assert.ok(g.run('surfSession.armTurn')<0);
const pose=g.run('JSON.stringify(surfRiderPose())');g.run('surfSession.paused=true;advanceSurfing(300);drawSurfGame();drawSurfGame()');assert.equal(g.run('JSON.stringify(surfRiderPose())'),pose);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(300)');assert.equal(g.run('JSON.stringify(surfRiderPose())'),pose);g.node('#challenge').close();
g.run('prepareSurfTakeoff(.7)');assert.equal(g.run('surfSession.armTurn'),0);
g.run('surfSession.armTurn=1;prepareSurfPaddleOut(true)');assert.equal(g.run('surfSession.armTurn'),0);
});
test('surf held aerial grabs tuck the pose and boost spins in either direction without changing flight',()=>{
for(const key of ['left','right']){
const normal=surfGame(),grab=surfGame();
for(const g of [normal,grab])g.run(`setSurfTestRide();Object.assign(surfSession,{phase:'airborne',x:.2,y:.012,airHeight:3,airV:0,airSpin:0,speed:.75});keys.add('${key}')`);
grab.run("handleSurfKey(' ',{repeat:false,preventDefault(){}})");
for(const g of [normal,grab])g.run('advanceSurfing(500)');
assert.ok(grab.run('Math.abs(surfSession.airSpin)')>normal.run('Math.abs(surfSession.airSpin)')*1.45);
assert.equal(grab.run('surfSession.airHeight'),normal.run('surfSession.airHeight'));assert.equal(grab.run('surfSession.x'),normal.run('surfSession.x'));
assert.ok(grab.run('surfRiderPose().crouch')>normal.run('surfRiderPose().crouch')+6);
assert.ok(grab.run('surfRiderPose().torsoHeight')<normal.run('surfRiderPose().torsoHeight'));
grab.run('surfSession.airGrab=1;var gripPose=surfRiderPose(),gripArms=surfRiderArms(gripPose,0,-10)');
for(const [i,side] of [[0,-1],[1,1]]){
assert.equal(grab.run(`gripArms[${i}].hand[0]`),side*1.5);assert.ok(Math.abs(grab.run(`gripArms[${i}].hand[1]-(${side})*gripPose.grabRail`))<1e-9);
}
grab.run("keys.delete(' ');advanceSurfing(250)");assert.ok(grab.run('surfSession.airGrab')<.07);
grab.run('prepareSurfTakeoff(.7)');assert.equal(grab.run('surfSession.airGrab'),0);
}
});
test('surf grab must be released before landing for both keyboard and touch',()=>{
for(const touch of [false,true])for(const release of [false,true]){
const g=surfGame();g.run("setSurfTestRide();Object.assign(surfSession,{phase:'airborne',x:.3,y:.012,airHeight:.001,airV:-1,airSpin:-Math.PI/2,airGrab:1})");
if(touch)g.node('#surfAction').onpointerdown({preventDefault(){},pointerId:1});else g.run("handleSurfKey(' ',{repeat:false,preventDefault(){}})");
if(release){if(touch)g.node('#surfAction').onpointerup();else g.run("keys.delete(' ')");}
g.run('advanceSurfing(16)');assert.equal(g.run('surfSession.phase'),release?'riding':'wipeout');assert.equal(g.run('surfSession.airGrab'),0);
if(release)assert.equal(g.run('surfSession.lastTrick.name'),'Air');else{assert.equal(g.run('surfSession.score'),0);assert.match(g.run('surfSession.message'),/Release Space/);}
}
});
test('surf aerial grab animation freezes for pause and dialogs',()=>{
const g=surfGame();g.run("setSurfTestRide();Object.assign(surfSession,{phase:'airborne',x:.2,y:.012,airHeight:3,airV:0,airSpin:0,speed:.75});keys.add(' ');keys.add('right');advanceSurfing(120);surfSession.paused=true");
const before=g.run('JSON.stringify([surfSession.airGrab,surfSession.airSpin,surfRiderPose()])');g.run('advanceSurfing(400);drawSurfGame();drawSurfGame()');assert.equal(g.run('JSON.stringify([surfSession.airGrab,surfSession.airSpin,surfRiderPose()])'),before);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(400)');assert.equal(g.run('JSON.stringify([surfSession.airGrab,surfSession.airSpin,surfRiderPose()])'),before);g.node('#challenge').close();
});
test('surf aerial spins rotate the torso and planted feet together around the board',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfSession.airSpin=0;
var spinMatrix=[1,0,0,1,0,0],spinStack=[],spinShirt=[],spinFeet=[];
const spinMultiply=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=spinMatrix;spinMatrix=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
const spinPoint=(x,y)=>[spinMatrix[0]*x+spinMatrix[2]*y+spinMatrix[4],spinMatrix[1]*x+spinMatrix[3]*y+spinMatrix[5]];
ctx.save=()=>spinStack.push(spinMatrix.slice());ctx.restore=()=>{spinMatrix=spinStack.pop()};
ctx.translate=(x,y)=>spinMultiply(1,0,0,1,x,y);ctx.scale=(x,y)=>spinMultiply(x,0,0,y,0,0);ctx.rotate=a=>spinMultiply(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0);ctx.transform=spinMultiply;
const spinPolygon=polygon,spinEllipse=ellipse;
polygon=(points,color,...rest)=>{if(color===characterColors().shirt)spinShirt=points.map(p=>spinPoint(...p));spinPolygon(points,color,...rest)};
ellipse=(x,y,rx,ry,color)=>{if(color==='#f2c992'&&spinFeet.length<2)spinFeet.push(spinPoint(x,y));spinEllipse(x,y,rx,ry,color)};
drawSurfRider(0,0,surfBoardRotation());var neutralSpinPoints=[...spinShirt,...spinFeet];`);
const neutral=g.run('neutralSpinPoints');
for(const angle of [Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2,-Math.PI/2,-Math.PI]){
g.run(`surfSession.airSpin=${angle};spinFeet=[];drawSurfRider(0,0,surfBoardRotation())`);
const points=g.run('[...spinShirt,...spinFeet]');
for(let i=0;i<neutral.length;i++){
const [x,y]=neutral[i];assert.ok(Math.abs(points[i][0]-(x*Math.cos(angle)-y*Math.sin(angle)))<1e-8);assert.ok(Math.abs(points[i][1]-(x*Math.sin(angle)+y*Math.cos(angle)))<1e-8);
}
assert.equal(g.run('spinStack.length'),0);assert.equal(g.run('surfSession.airSpin'),angle,'drawing does not advance rotation');
}
});
test('surf articulated arms stay attached and render through cutbacks, airs, and wipeouts',()=>{
const g=surfGame();
for(const phase of ['riding','airborne','wipeout'])for(const heading of [0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2]){
g.run(`setSurfTestRide();surfSession.phase='${phase}';surfSession.angle=${heading};surfSession.armTurn=.85;surfSession.carveStrength=.7;var armPose=surfRiderPose();var armPoints=surfRiderArms(armPose,0,0);drawSurfRider(224,140,surfBoardRotation())`);
assert.ok(g.run('armPoints.every(a=>[...a.shoulder,...a.elbow,...a.hand].every(Number.isFinite))'));
assert.ok(g.run('armPoints.every(a=>Math.hypot(a.hand[0]-a.elbow[0],a.hand[1]-a.elbow[1])<14)'));
if(phase!=='riding')assert.equal(g.run('armPose.armLead'),0);
}
});
test('fast carving flexes the surfer and throws more spray than slow straight riding',()=>{
const slow=surfGame(),fast=surfGame();
for(const [g,speed] of [[slow,.22],[fast,.7]])g.run(`setSurfTestRide();surfSession.waveSize=1;surfSession.angle=Math.PI;surfSession.speed=${speed};surfSession.y=.5`);
slow.run('advanceSurfing(600)');fast.run(`keys.add('down');advanceSurfing(300);keys.clear();keys.add('up');advanceSurfing(300)`);
assert.ok(fast.run('surfRiderPose().crouch')>slow.run('surfRiderPose().crouch'));
assert.ok(Math.abs(fast.run('surfRiderPose().lean'))>Math.abs(slow.run('surfRiderPose().lean')));
for(const g of [slow,fast])g.run(`let sprayCount=0;const wakeStroke=ctx.stroke;ctx.stroke=function(){if(this.strokeStyle==='#f0fff1'||this.strokeStyle==='#b5e7db')sprayCount++;wakeStroke.call(this)};drawSurfBoardWake()`);
assert.ok(fast.run('sprayCount')>slow.run('sprayCount'));
assert.ok(fast.run('surfSession.wake.some(mark=>Math.abs(mark.turnRate)>1.2)'));
assert.ok(fast.run('surfSession.wake.at(-1).y!==surfSession.wake[0].y'));
});

test('surf holding Space during a crest reversal snaps the tail loose while the nose drives down',()=>{
for(const [angle,key] of [[Math.PI+.4,'down'],[Math.PI*2-.4,'right']]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=.7;surfSession.x=.2;surfSession.y=.025;surfSession.speed=.65;surfSession.angle=${angle};keys.add('${key}');handleSurfKey(' ',{repeat:false,preventDefault(){}});advanceSurfing(160)`);
assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.snap'));assert.equal(g.run('surfSession.airRequest'),0);assert.ok(g.run(`surfSession.lipSpray.some(mark=>mark.kind==='snap')`));
g.run('advanceSurfing(300)');assert.ok(g.run('surfSnapPose().tailLift')>18);assert.ok(g.run('surfSnapPose().leanBack')>8);
const snapshot=g.run('JSON.stringify([surfSession.snap,surfSession.y,surfSession.lipSpray])');g.run('surfSession.paused=true;advanceSurfing(500);drawSurfGame()');assert.equal(g.run('JSON.stringify([surfSession.snap,surfSession.y,surfSession.lipSpray])'),snapshot);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(500)');assert.equal(g.run('JSON.stringify([surfSession.snap,surfSession.y,surfSession.lipSpray])'),snapshot);g.node('#challenge').close();
g.run('keys.clear();advanceSurfing(320)');assert.equal(g.run('surfSession.snap'),null);assert.ok(g.run('Math.sin(surfSession.angle)>.6'));assert.equal(g.run('surfSession.phase'),'riding');assert.ok(g.run('surfSession.score')>=90);
}
const tap=surfGame();tap.run(`setSurfTestRide();surfSession.y=.025;surfSession.angle=Math.PI+.4;keys.add('down');handleSurfKey(' ',{repeat:false,preventDefault(){}});advanceSurfing(64);keys.delete(' ');advanceSurfing(160)`);assert.equal(tap.run('surfSession.snap'),null);
const lower=surfGame();lower.run(`setSurfTestRide();keys.add(' ');keys.add('down');advanceSurfing(400)`);assert.equal(lower.run('surfSession.snap'),null);
const touch=surfGame();touch.run(`setSurfTestRide();surfSession.y=.025;surfSession.angle=Math.PI+.4;keys.add('down')`);touch.node('#surfAction').onpointerdown({preventDefault(){},pointerId:1});touch.run('advanceSurfing(160)');assert.ok(touch.run('surfSession.snap'));touch.node('#surfAction').onpointerup();assert.equal(touch.run(`keys.has(' ')`),false);
touch.run('prepareSurfTakeoff()');assert.equal(touch.run('surfSession.snap'),null);assert.equal(touch.run('surfSession.spaceHold'),0);
});
test('surf layback snaps carry extra speed down the face even from full speed',()=>{
for(const entry of [.65,.85]){
const finishes=[];
for(const crestApproach of [.02,-.02]){
const g=surfGame();g.run(`setSurfTestRide();Object.assign(surfSession,{x:.2,y:.025,angle:Math.PI+.25,speed:${entry},crestApproach:${crestApproach}});startSurfSnap(surfSession,-1);advanceSurfing(620)`);
assert.equal(g.run('surfSession.lastTrick.name'),crestApproach<0?'Layback Snap':'Slash');
const exit=g.run('surfSession.speed');
g.run('advanceSurfing(320)');
assert.equal(g.run('surfSession.phase'),'riding');
finishes.push({exit,speed:g.run('surfSession.speed'),depth:g.run('surfSession.y')});
}
const [slash,layback]=finishes;
assert.ok(layback.exit>slash.exit+.1);
assert.ok(layback.speed>slash.speed+.08);
assert.ok(layback.depth>slash.depth+.025);
if(entry===.85)assert.ok(layback.exit<=1.02&&layback.speed<layback.exit);
}
});
test('surf snap rendering keeps the deck rigid and flat while pivoting about its nose and leaning back',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=2.6;surfSession.snap={age:0,startAngle:2.6,delta:-.3};var shirtPoints=[],boardMatrix;const snapPolygon=polygon;polygon=(points,color,...rest)=>{if(color===characterColors().shirt)shirtPoints=points;return snapPolygon(points,color,...rest)};ctx.transform=(...matrix)=>{boardMatrix=matrix};drawSurfRider(224,140,surfBoardRotation());var flatShoulder=(shirtPoints[2][0]+shirtPoints[3][0])/2;surfSession.snap.age=310;drawSurfRider(224,140,surfBoardRotation());var backShoulder=(shirtPoints[2][0]+shirtPoints[3][0])/2;var snapRotation=surfBoardRotation()`);
assert.ok(g.run('backShoulder-surfBoardFrame(snapRotation).x*.85<flatShoulder-6'));
assert.ok(g.run('Math.abs(boardMatrix[1]*21+boardMatrix[5]+Math.sin(snapRotation)*21)<1e-8'),'nose remains engaged');
assert.ok(g.run('boardMatrix[1]*(-18)+boardMatrix[5]<Math.sin(snapRotation)*18-8'),'tail released upward');
assert.ok(g.run('Math.abs(boardMatrix[0]*boardMatrix[2]+boardMatrix[1]*boardMatrix[3])<1e-9'),'deck axes remain perpendicular');
assert.ok(g.run('Math.abs(Math.hypot(boardMatrix[0],boardMatrix[1])-1)<1e-9&&Math.abs(Math.hypot(boardMatrix[2],boardMatrix[3])-1)<1e-9'),'board keeps its shape');
assert.ok(g.run('surfBoardPerspective().deck>.99'),'flat deck remains visible');
});

test('surf a well-timed crest snap slides the tail left of the fixed nose without skewing the board',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.y=.02;surfSession.angle=Math.PI+.6;surfSession.speed=.7;keys.add('left');handleSurfKey(' ',{repeat:false,preventDefault(){}});advanceSurfing(160)`);
assert.ok(g.run('surfSession.snap.quality')>.95);
g.run(`advanceSurfing(310);var slideRotation=surfBoardRotation(),slideBoard=surfBoardFrame(slideRotation);var plantedNoseX=-(slideBoard.cos*21+slideBoard.x),releasedTailX=-(slideBoard.cos*(-18)+slideBoard.x)`);
assert.ok(g.run('releasedTailX<plantedNoseX-5'),'tail crosses partly left of nose');
assert.ok(g.run('Math.abs(slideBoard.cos*21+slideBoard.x-Math.cos(slideRotation)*21)<1e-8'),'nose stays planted');
assert.ok(g.run('Math.abs(slideBoard.cos*slideBoard.cos+slideBoard.sin*slideBoard.sin-1)<1e-8'),'rigid deck');
g.run(`var fullSlide=surfSnapPose().tailSlide;surfSession.snap.quality=.45;var earlySlide=surfSnapPose().tailSlide;surfSession.snap.quality=1;surfSession.snap.age=620;var reconnected=surfBoardFrame(slideRotation)`);
assert.ok(g.run('earlySlide<fullSlide*.2'));assert.equal(g.run('surfSnapPose().tailSlide'),0);
assert.ok(g.run('Math.abs(reconnected.cos-Math.cos(slideRotation))<1e-8'),'tail returns to riding line');
});

test('surf top turns and airs throw lip spray, with later and sharper turns making bigger fans',()=>{
const early=surfGame(),late=surfGame(),low=surfGame();
for(const [g,y] of [[early,.14],[late,.025],[low,.5]])g.run(`setSurfTestRide();surfSession.y=${y};surfSession.speed=.65;surfSession.angle=Math.PI+.3;keys.add('down');advanceSurfing(220)`);
assert.ok(early.run('surfSession.lipSpray.length')>0);assert.ok(late.run('surfSession.lipSpray.length')>0);assert.equal(low.run('surfSession.lipSpray.length'),0);
assert.ok(late.run('Math.max(...surfSession.lipSpray.map(mark=>mark.power))')>early.run('Math.max(...surfSession.lipSpray.map(mark=>mark.power))')*1.5);
const air=surfGame();air.run(`setSurfTestRide();surfSession.y=.025;surfSession.angle=Math.PI+.6;surfSession.speed=.7;requestSurfAir();advanceSurfing(16)`);
assert.equal(air.run('surfSession.phase'),'airborne');assert.ok(air.run(`surfSession.lipSpray.some(mark=>mark.kind==='air')`));
const snapshot=air.run('JSON.stringify(surfSession.lipSpray)');air.run('surfSession.paused=true;advanceSurfing(300);drawSurfGame()');assert.equal(air.run('JSON.stringify(surfSession.lipSpray)'),snapshot);
air.run('surfSession.paused=false');air.node('#challenge').showModal();air.run('advanceSurfing(300)');assert.equal(air.run('JSON.stringify(surfSession.lipSpray)'),snapshot);air.node('#challenge').close();
air.run(`surfSession.airHeight=4;advanceSurfing(920)`);assert.equal(air.run('surfSession.lipSpray.length'),0);
air.run(`emitSurfLipSpray(surfSession,1,'air');prepareSurfTakeoff()`);assert.equal(air.run('surfSession.lipSpray.length'),0);
const gentle=surfGame(),sharp=surfGame();
for(const [g,rate] of [[gentle,1],[sharp,4]])g.run(`setSurfTestRide();surfSession.y=.05;surfSession.speed=.65;surfSession.angle=Math.PI;advanceSurfRidingArt(surfSession,16,Math.PI-${rate}*.016)`);
assert.ok(sharp.run('surfSession.lipSpray[0].power')>gentle.run('surfSession.lipSpray[0].power')*2);
});

test('surf board pressure displaces the visible lip locally and rebounds without changing riding geometry',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.y=.025;surfSession.speed=.7;surfSession.angle=Math.PI+.4;emitSurfLipSpray(surfSession,1.5,'carve');var lipContact=surfSession.lipSpray[0].x+surfSession.scroll,pressureWave=surfRideView(),physicalCrest=surfFaceCrest(lipContact,pressureWave);var weakDent;surfSession.lipSpray[0].power=.4;weakDent=surfBoardLipDisplacement(lipContact,pressureWave);surfSession.lipSpray[0].power=1.5`);
assert.ok(g.run('surfBoardLipDisplacement(lipContact,pressureWave)>weakDent*2'));
assert.ok(g.run('surfRenderedCrest(lipContact,pressureWave)>physicalCrest+5'));
assert.ok(g.run('surfBoardLipDisplacement(lipContact+(8+1.5*7)*1.2,pressureWave)<0'));
assert.equal(g.run('surfBoardLipDisplacement(lipContact+100,pressureWave)'),0);
assert.equal(g.run('surfFaceCrest(lipContact,pressureWave)'),g.run('physicalCrest'));
g.run(`var sprayDrops=0,spraySheets=0;const pressureDrop=surfWaterDrop,pressureFill=ctx.fill;surfWaterDrop=(...args)=>{sprayDrops++;pressureDrop(...args)};ctx.fill=(...args)=>{spraySheets++;pressureFill(...args)};surfSession.lipSpray[0].age=200;drawSurfLipSpray()`);
assert.ok(g.run('sprayDrops')>60);assert.ok(g.run('spraySheets')>=3);
g.run(`surfSession.lipSpray[0].age=650`);assert.equal(g.run('surfRenderedCrest(lipContact,pressureWave)'),g.run('physicalCrest'));
});

test('surf wipeouts tumble to the trough, separating the rider from an intact or snapped board',()=>{
for(const fromAir of [false,true]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.y=.12;surfSession.phase='${fromAir?'airborne':'riding'}';surfSession.airHeight=${fromAir?.5:0};surfSession.airSpin=.4;surfWipeout('Test fall');var wipeoutY=surfWipeoutPose().y;var fragmentSides=[];const realWipeoutBoard=drawSurfWipeoutBoard;drawSurfWipeoutBoard=(side,pose)=>{fragmentSides.push(side);realWipeoutBoard(side,pose)};drawSurfGame()`);
assert.equal(g.run('surfSession.wipeoutStart.fromAir'),fromAir);
assert.equal(g.run('JSON.stringify(fragmentSides)'),JSON.stringify(fromAir?[-1,1]:[0]));
let previous=g.run('surfWipeoutPose().y');
for(const step of [200,300,450]){
g.run(`advanceSurfing(${step});drawSurfGame()`);const y=g.run('surfWipeoutPose().y');assert.ok(y>previous);previous=y;
}
assert.equal(g.run('surfWipeoutPose().y'),268);assert.ok(g.run('surfWipeoutPose().rotation')>Math.PI*2);
const snapshot=g.run('JSON.stringify([surfSession.wipeoutTime,surfWipeoutPose()])');
g.run('surfSession.paused=true;advanceSurfing(300);drawSurfGame()');assert.equal(g.run('JSON.stringify([surfSession.wipeoutTime,surfWipeoutPose()])'),snapshot);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(300)');assert.equal(g.run('JSON.stringify([surfSession.wipeoutTime,surfWipeoutPose()])'),snapshot);g.node('#challenge').close();
g.run('advanceSurfing(300);drawSurfGame()');assert.ok(g.run('surfWipeoutPose().impact')>0);
g.run('advanceSurfing(SURF_WIPEOUT_TIME-1250)');assert.equal(g.run('surfSession.phase'),'paddling');assert.equal(g.run('surfSession.wipeoutStart'),null);assert.equal(g.run('state.surfRental'),true);
}
const air=surfGame();air.run(`setSurfTestRide();surfSession.phase='airborne';surfSession.airHeight=.001;surfSession.airV=-1;surfSession.airSpin=0;advanceSurfing(16)`);assert.equal(air.run('surfSession.phase'),'wipeout');assert.equal(air.run('surfSession.wipeoutStart.fromAir'),true);
});

test('surf wipeout submerges the rider and splash foam climbs along the wave flow',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfWipeout('Submerge');advanceSurfing(950);var impactX=surfWipeoutPose().x;var splashWave=surfRideView(),splashAnchor=surfWipeoutFoamAnchor(impactX,splashWave);var splashBottom=surfWipeoutSplashPoint(splashAnchor,0,splashWave),splashMiddle=surfWipeoutSplashPoint(splashAnchor,.5,splashWave),splashTop=surfWipeoutSplashPoint(splashAnchor,1,splashWave)`);
assert.ok(g.run('Math.abs(splashBottom.x-impactX)<.01'));assert.ok(g.run('splashTop.y<splashMiddle.y&&splashMiddle.y<splashBottom.y'));assert.ok(g.run('splashTop.x<splashMiddle.x&&splashMiddle.x<splashBottom.x'));
g.run(`advanceSurfing(300);var submergedRiders=0;const underwaterRider=drawSurfRider;drawSurfRider=(...args)=>{submergedRiders++;underwaterRider(...args)};drawSurfGame()`);
assert.equal(g.run('surfWipeoutPose().sink'),1);assert.equal(g.run('submergedRiders'),0);
g.run(`advanceSurfing(1000);var sharedFoamCalls=0;const wipeoutFlow=surfFaceFlowPoint;surfFaceFlowPoint=(...args)=>{sharedFoamCalls++;return wipeoutFlow(...args)};drawSurfGame()`);
assert.equal(g.run('surfSession.phase'),'wipeout');assert.ok(g.run('sharedFoamCalls')>0);
});

test('surf wipeout foam aligns with nearby water streaks and renders as bubbles rather than trails',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfWipeout('Foam patch');surfSession.wipeoutTime=2200;var foamWave=surfRideView()`);
for(const rise of [.2,.5,.85]){
g.run(`var expectedPoint=surfFaceFlowPoint(100,${rise},foamWave),nextPoint=surfFaceFlowPoint(100,${rise}+.001,foamWave),localFoam=surfFaceFlowTangent(expectedPoint.x,expectedPoint.y,foamWave)`);
assert.ok(g.run('Math.abs(Math.atan2(Math.sin(localFoam.angle-Math.atan2(nextPoint.y-expectedPoint.y,nextPoint.x-expectedPoint.x)),Math.cos(localFoam.angle-Math.atan2(nextPoint.y-expectedPoint.y,nextPoint.x-expectedPoint.x))))<.01'));
}
g.run(`var foamBubbles=0,foamLines=0;const foamDrop=surfWaterDrop;surfWaterDrop=(...args)=>{foamBubbles++;foamDrop(...args)};ctx.stroke=()=>{foamLines++};drawSurfWipeoutSplash(surfWipeoutPose())`);
assert.ok(g.run('foamBubbles')>100);assert.equal(g.run('foamLines'),0);
});

test('surf wipeout head resurfaces in the foam and follows the current up and over the wave',()=>{
for(const size of [.48,.7,1])for(const fromAir of [false,true]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.phase='${fromAir?'airborne':'riding'}';surfSession.airHeight=${fromAir?.5:0};surfWipeout('Resurface')`);
for(const time of [0,950,1230,1400]){g.run(`surfSession.wipeoutTime=${time}`);assert.equal(g.run('surfWipeoutHeadPose().visible'),false);}
const positions=[];
for(const time of [1500,2200,2900,3300]){
g.run(`surfSession.wipeoutTime=${time};drawSurfGame()`);assert.equal(g.run('surfWipeoutHeadPose().visible'),true);positions.push(g.run('surfWipeoutHeadPose().y'));
}
for(let i=1;i<positions.length;i++)assert.ok(positions[i]<positions[i-1],'head travels up the face');
assert.equal(g.run('surfWipeoutHeadPose().behind'),true,'head wraps onto the back');
g.run('surfSession.wipeoutTime=3500');assert.ok(g.run('surfWipeoutHeadPose().y')>positions[3],'head rolls down the far side');
g.run('surfSession.wipeoutTime=3599');assert.equal(g.run('surfWipeoutHeadPose().visible'),false);
}
});
test('surf tube wipeouts show through the curtain and pitch the head forward into the curl',()=>{
for(const size of [.48,.7,1]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.98;surfSession.y=.4;surfWipeout('Tube fall')`);
assert.equal(g.run('surfSession.wipeoutStart.inTube'),true);
g.run(`var tubePasses=[],tubeClips=0,tubeAlphaStack=[];ctx.save=()=>tubeAlphaStack.push(ctx.globalAlpha);ctx.restore=()=>{ctx.globalAlpha=tubeAlphaStack.pop()};const tubeClip=ctx.clip;ctx.clip=()=>{tubeClips++;tubeClip()};ctx.globalAlpha=1;drawSurfWipeoutOccupant(()=>tubePasses.push(ctx.globalAlpha));`);
assert.deepEqual(Array.from(g.run('tubePasses')),[.3,1]);assert.ok(g.run('tubeClips')>0);
g.run('surfSession.wipeoutTime=2200');assert.equal(g.run('surfWipeoutHeadPose().front'),false);
const forward=[];
for(const time of [3100,4200,5750]){
g.run(`surfSession.wipeoutTime=${time};drawSurfGame()`);
assert.equal(g.run('surfWipeoutHeadPose().front'),true);assert.equal(g.run('surfWipeoutHeadPose().behind'),false);assert.equal(g.run('surfWipeoutHeadPose().visible'),true);
forward.push(g.run('surfWipeoutHeadPose()'));
}
assert.ok(forward[2].y>forward[0].y+50,'head falls down into the curl toward the camera');assert.ok(forward[2].scale>forward[0].scale);
g.run(`var fullHeadMasks=0;drawSurfWipeoutOccupant=()=>{fullHeadMasks++};drawSurfWipeoutHead()`);assert.equal(g.run('fullHeadMasks'),0,'full head clears foreground water on the forward fall');
}
const open=surfGame();open.run("setSurfTestRide();surfSession.x=.3;surfWipeout('Open face');surfSession.wipeoutTime=3500");assert.equal(open.run('surfSession.wipeoutStart.inTube'),false);assert.equal(open.run('surfWipeoutHeadPose().behind'),true);
});
test('surf tube descent waves partly submerged arms and the ascending board shares the curtain mask',()=>{
const g=surfGame();g.run("setSurfTestRide();surfSession.x=.98;surfSession.y=.4;surfWipeout('Waving in curl');surfSession.wipeoutTime=2200");
assert.equal(g.run('surfWipeoutArmPose()'),null);
g.run(`var boardMaskCalls=0,boardMask=drawSurfWipeoutOccupant;drawSurfWipeoutOccupant=draw=>{boardMaskCalls++;boardMask(draw)};drawSurfWipeoutBoard(0,surfWipeoutPose())`);assert.equal(g.run('boardMaskCalls'),1);
g.run('surfSession.wipeoutTime=4700');const first=g.run('JSON.stringify(surfWipeoutArmPose())');
assert.ok(g.run('surfWipeoutArmPose().arms.every(a=>a.shoulder[1]>surfWipeoutArmPose().waterline)'),'shoulders stay submerged');
assert.ok(g.run('surfWipeoutArmPose().arms.some(a=>a.hand[1]<surfWipeoutArmPose().waterline)'),'raised hand clears water');
assert.ok(g.run('surfWipeoutArmPose().arms.some(a=>a.hand[1]>surfWipeoutArmPose().waterline)'),'other hand dips underwater');
g.run('drawSurfGame();drawSurfGame()');assert.equal(g.run('JSON.stringify(surfWipeoutArmPose())'),first,'rendering never advances arm motion');
g.run('surfSession.wipeoutTime=4900');assert.notEqual(g.run('JSON.stringify(surfWipeoutArmPose())'),first,'arms wave over time');
g.run('surfSession.paused=true');const paused=g.run('JSON.stringify(surfWipeoutArmPose())');g.run('advanceSurfing(500)');assert.equal(g.run('JSON.stringify(surfWipeoutArmPose())'),paused);
g.run('surfSession.wipeoutStart.inTube=false;surfSession.wipeoutTime=2200;boardMaskCalls=0;drawSurfWipeoutBoard(0,surfWipeoutPose())');assert.equal(g.run('boardMaskCalls'),0,'open-face board stays clear');
});
test('surf tube head follows the foam roof, keeps moving at the apex, then falls with the curtain to the right',()=>{
for(const size of [.48,.7,1]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=${size};surfSession.x=.98;surfSession.y=.4;surfWipeout('Curl flow');var curlWave=surfRideView(),curlAnchor=surfWipeoutFoamAnchor(surfWipeoutPose().x,curlWave);var curlEntry=surfWipeoutCurlPoint(curlAnchor,0,curlWave);`);
const pts=[0,.14,.17,.18,.19,.22,.36,.7,1].map(t=>g.run(`surfWipeoutCurlPoint(curlAnchor,${t},curlWave)`));
assert.ok(pts[3].y<pts[0].y&&pts[3].y<pts[6].y,'head rounds the top of the curl');
assert.ok(pts.at(-1).x>pts[6].x&&pts[6].x>pts[0].x,'descent stays right of ascent');
assert.ok(pts.at(-1).y>pts[6].y+80,'falls with the curtain');
assert.ok(pts[4].x-pts[2].x>.9,'keeps moving around the apex without a pause');
// The drop tangent shares the rendered water curtain rather than cutting diagonally across it.
const dy=(pts.at(-1).y-pts[6].y)/size;
const expectedDx=g.run(`surfBreakEdge(94+${dy},curlWave)-surfBreakEdge(94,curlWave)`);
assert.ok(Math.abs(pts.at(-1).x-pts[6].x-expectedDx)<1e-8);
for(const t of [.1,.18,.3]){
const point=g.run(`surfWipeoutCurlPoint(curlAnchor,${t},curlWave)`);
const expected=g.run(`surfBarrelFrothFlowPoint(surfLipCrown(curlWave)-12,.76+.24*(${t}/.36),curlWave)`);
const base=g.run('surfBarrelFrothFlowPoint(surfLipCrown(curlWave)-12,.76,curlWave)');
assert.ok(Math.abs(point.x-pts[0].x-(expected.x-base.x))<1e-8);assert.ok(Math.abs(point.y-pts[0].y-(expected.y-base.y)*size)<1e-8);
}
}
});
test('surf tube rollover stays gradual and descent is slightly quicker than ascent before recovery',()=>{
const g=surfGame();g.run("setSurfTestRide();surfSession.x=.98;surfSession.y=.4;surfWipeout('Slow curl')");
const duration=g.run('surfWipeoutDuration()'),ascent=.9/.43*1000,roll=(duration-(950+ascent))*.36,fall=(duration-(950+ascent))*.64;
assert.ok(fall/ascent>.75&&fall/ascent<.95,'fall is a little quicker than the upward flow');assert.ok(roll>900&&roll<1100,'slower continuous rollover');
g.run('advanceSurfing(3600)');assert.equal(g.run('surfSession.phase'),'wipeout');assert.equal(g.run('surfWipeoutHeadPose().front'),true);
g.run('surfSession.paused=true');const before=g.run('JSON.stringify(surfWipeoutHeadPose())');g.run('advanceSurfing(1000)');assert.equal(g.run('JSON.stringify(surfWipeoutHeadPose())'),before);
g.run('surfSession.paused=false;advanceSurfing(surfWipeoutDuration()-surfSession.wipeoutTime-16)');assert.equal(g.run('surfSession.phase'),'wipeout');
g.run('advanceSurfing(16)');assert.equal(g.run('surfSession.phase'),'paddling');assert.equal(g.run('surfSession.wipeoutStart'),null);
const open=surfGame();open.run("setSurfTestRide();surfSession.x=.3;surfWipeout('Open face')");assert.equal(open.run('surfWipeoutDuration()'),3600);
});
test('surf resurfaced head freezes for pause and dialogs and drawing does not advance its pose',()=>{
const g=surfGame();g.run("setSurfTestRide();surfWipeout('Resurface');surfSession.wipeoutTime=2200;surfSession.paused=true");
const pose=g.run('JSON.stringify(surfWipeoutHeadPose())');g.run('advanceSurfing(500);drawSurfGame();drawSurfGame()');assert.equal(g.run('JSON.stringify(surfWipeoutHeadPose())'),pose);
g.run('surfSession.paused=false');g.node('#challenge').showModal();g.run('advanceSurfing(500)');assert.equal(g.run('JSON.stringify(surfWipeoutHeadPose())'),pose);g.node('#challenge').close();
g.run('advanceSurfing(200)');assert.notEqual(g.run('JSON.stringify(surfWipeoutHeadPose())'),pose);
g.run('advanceSurfing(SURF_WIPEOUT_TIME)');assert.equal(g.run('surfSession.phase'),'paddling');
});
test('surf broken board halves follow splash flow up the face and over the crest',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfWipeout('Broken board');surfSession.wipeoutTime=960;var boardNearBottom=[-1,1].map(side=>surfWipeoutBoardPose(side));surfSession.wipeoutTime=2200;var boardMidFace=[-1,1].map(side=>surfWipeoutBoardPose(side));surfSession.wipeoutTime=3200;var boardNearCrest=[-1,1].map(side=>surfWipeoutBoardPose(side));drawSurfGame()`);
for(let i=0;i<2;i++){
assert.ok(g.run(`boardNearCrest[${i}].y<boardMidFace[${i}].y&&boardMidFace[${i}].y<boardNearBottom[${i}].y`));
assert.ok(g.run(`boardNearCrest[${i}].x<boardMidFace[${i}].x&&boardMidFace[${i}].x<boardNearBottom[${i}].x`));
}
g.run(`surfSession.wipeoutTime=SURF_WIPEOUT_TIME-1;var sweptBoards=[-1,1].map(side=>surfWipeoutBoardPose(side));drawSurfGame()`);
assert.ok(g.run('sweptBoards.every(board=>board.alpha<.5)'));
});

test('surf board pieces wrap around the lip and hide behind it without fading in the air',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.phase='airborne';surfWipeout('Wrap board');var lipWave=surfRideView(),lipAnchor=surfWipeoutFoamAnchor(280,lipWave);var entry=surfWipeoutBoardFlow(lipAnchor,.9,lipWave),crestWrap=surfWipeoutBoardFlow(lipAnchor,1.01,lipWave),back=surfWipeoutBoardFlow(lipAnchor,1.11,lipWave)`);
assert.ok(g.run('crestWrap.y<entry.y&&back.y>crestWrap.y'));assert.equal(g.run('crestWrap.behind'),true);assert.equal(g.run('back.behind'),true);
for(const time of [2900,3150,3300,3500]){
g.run(`surfSession.wipeoutTime=${time};var boardWrapPose=surfWipeoutBoardPose(-1);drawSurfGame()`);
assert.ok(g.run('boardWrapPose.alpha===0||boardWrapPose.alpha===1'),'fully opaque or gone');
assert.ok(g.run('boardWrapPose.y>=surfRideCrest(boardWrapPose.x)-3'),'stays on lip');
}
});

test('surf lip draws behind every surfer pose and the pop-up rider stays opaque',()=>{
const g=surfGame();g.run(`setSurfTestRide();var surfLayers=[];const realSurfLip=drawSurfWaveLip,realSurfRider=drawSurfRider,realSurfTakeoff=drawSurfTakeoffRider;drawSurfWaveLip=(...args)=>{surfLayers.push('lip');realSurfLip(...args)};drawSurfRider=(...args)=>{surfLayers.push('rider');realSurfRider(...args)};drawSurfTakeoffRider=(...args)=>{surfLayers.push('prone');realSurfTakeoff(...args)}`);
for(const phase of ['takeoff','popup','riding','airborne','wipeout']){
g.run(`surfSession.phase='${phase}';surfSession.popTime=700;surfSession.wipeoutTime=100;surfLayers=[];drawSurfGame()`);
assert.ok(g.run(`surfLayers.indexOf('lip')<surfLayers.findIndex(layer=>layer==='rider'||layer==='prone')`),phase);
}
// Observe actual Canvas alpha writes through the end of the pop-up.
g.run(`var riderAlphas=[];Object.defineProperty(ctx,'globalAlpha',{configurable:true,get(){return 1},set(value){riderAlphas.push(value)}});surfSession.phase='popup'`);
for(const time of [0,700,950,1050,1140]){
g.run(`surfSession.popTime=${time};riderAlphas=[];drawSurfTakeoffRider(224,150)`);
assert.ok(g.run('riderAlphas.every(alpha=>alpha===1)'),String(time));
}
});

test('surf board exposes the deck up the face and at the top, narrowing onto the bottom-turn rail',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=Math.PI;surfSession.carveLean=0;const traverseDeck=surfBoardPerspective().deck;surfSession.angle=Math.PI*1.5;const climbingDeck=surfBoardPerspective().deck;surfSession.angle=Math.PI+.4;surfSession.carveLean=.95;surfSession.y=.15;const topDeck=surfBoardPerspective().deck;surfSession.y=.85;const bottomDeck=surfBoardPerspective().deck`);
assert.ok(g.run('climbingDeck>traverseDeck*1.3'));
assert.ok(g.run('bottomDeck<topDeck*.5'));
g.run('surfSession.carveLean=0');const trim=g.run('surfBoardPerspective()');
g.run('surfSession.carveLean=.3');assert.ok(g.run('surfBoardPerspective().deck')<trim.deck);
g.run('surfSession.carveLean=-.3');assert.ok(g.run('surfBoardPerspective().deck')>trim.deck);
g.run('surfSession.carveLean=-1');assert.ok(g.run('surfBoardPerspective().bank')<0);
assert.ok(g.run('surfBoardPerspective().deck')<trim.deck);
// Exercise the real rider/board drawing at each heading and both profiles, without advancing physics.
for(const character of ['boy','girl'])for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const y of [.15,.85]){
g.run(`currentProfile().character='${character}';surfSession.angle=${angle};surfSession.y=${y};var beforeBoardRender=JSON.stringify(surfSession)`);
g.run('drawSurfGame()');assert.equal(g.run('JSON.stringify(surfSession)'),g.run('beforeBoardRender'));
}
});

test('surf sustained directions tighten into full cutbacks from both edges of a medium wave',()=>{
for(const [y,key] of [[.08,'down'],[.92,'up'],[.08,'left'],[.92,'right']]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=.7;surfSession.y=${y};surfSession.speed=.65;surfSession.angle=Math.PI;keys.add('${key}');let maxY=surfSession.y,minY=surfSession.y;for(let t=0;t<1600&&surfSession.phase==='riding'&&Math.abs(surfSession.angle-Math.PI)<Math.PI;t+=16){advanceSurfing(16);maxY=Math.max(maxY,surfSession.y);minY=Math.min(minY,surfSession.y)}`);
assert.equal(g.run('surfSession.phase'),'riding',key);
assert.ok(g.run('Math.abs(surfSession.angle-Math.PI)>=Math.PI'),key);
assert.ok(g.run('Math.cos(surfSession.angle)>.98'),key+' points back at lip');
assert.ok(g.run('maxY<1.03&&minY>=.012'),key+' fits on face');
assert.match(g.run('surfSession.message'),/CUTBACK/);
const before=g.run('surfSession.x');g.run('keys.clear();advanceSurfing(32)');
assert.ok(g.run('surfSession.x')>before,key+' returns toward break');
assert.equal(g.run('surfSession.turnHold'),0);
assert.ok(g.run('Math.abs(surfBoardRotation()-(surfSession.angle-Math.PI))<1e-9'));
}
});
test('surf turns preserve speed through a full cutback in every direction',()=>{
for(const [y,key] of [[.08,'down'],[.92,'up'],[.08,'left'],[.92,'right']]){
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=.7;surfSession.y=${y};surfSession.speed=.65;surfSession.angle=Math.PI;keys.add('${key}');let minimumTurnSpeed=surfSession.speed;for(let t=0;t<1600&&surfSession.phase==='riding'&&Math.abs(surfSession.angle-Math.PI)<Math.PI;t+=16){advanceSurfing(16);minimumTurnSpeed=Math.min(minimumTurnSpeed,surfSession.speed)}`);
assert.equal(g.run('surfSession.phase'),'riding',key);
assert.ok(g.run('Math.abs(surfSession.angle-Math.PI)>=Math.PI'),key+' completes turn');
assert.ok(g.run('minimumTurnSpeed>=.65*.95'),key+' keeps at least 95% of entry speed');
}
});
test('surf holding Space tightens turns in all four directions mid-face',()=>{
for(const key of ['left','right','up','down']){
const angles=[false,true].map(held=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=Math.PI;keys.add('${key}')`);
if(held)g.run("handleSurfKey(' ',{repeat:false,preventDefault(){}})");
g.run('advanceSurfing(160)');
assert.equal(g.run('surfSession.phase'),'riding');
return g.run('surfSession.angle-Math.PI');
});
assert.ok(angles[1]/angles[0]>1.2,key);
}
});
test('surf rail pressure builds with a hold, resets on direction changes, and freezes with pause',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.angle=Math.PI;surfSession.y=.4;keys.add('right');advanceSurfing(160);const earlyRate=(surfSession.angle-Math.PI)/.16;advanceSurfing(550);const beforeAngle=surfSession.angle;advanceSurfing(160);const lateRate=(surfSession.angle-beforeAngle)/.16`);
assert.ok(g.run('lateRate>earlyRate*1.7'));
g.run('surfSession.paused=true');const snapshot=g.run('JSON.stringify([surfSession.angle,surfSession.turnHold,surfSession.hullWake])');
g.run('advanceSurfing(1000);drawSurfGame()');assert.equal(g.run('JSON.stringify([surfSession.angle,surfSession.turnHold,surfSession.hullWake])'),snapshot);
g.run(`surfSession.paused=false;keys.clear();keys.add('left');advanceSurfing(16)`);
assert.equal(g.run('surfSession.turnInput'),-2);assert.equal(g.run('surfSession.turnHold'),.016);
g.run(`prepareSurfTakeoff(.7)`);assert.equal(g.run('surfSession.turnHold'),0);assert.equal(g.run('surfSession.turnInput'),0);
});

test('surf trails freeze when paused, survive render calls, fade during an air, and reset on a new wave',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.speed=.65;surfSession.angle=Math.PI;advanceSurfing(400)`);
assert.ok(g.run('surfSession.wake.length')>0);
const trails=g.run('JSON.stringify([surfSession.wake,surfSession.carveLean,surfSession.carveStrength])');
g.run('draw();draw();surfSession.paused=true;advanceSurfing(500)');assert.equal(g.run('JSON.stringify([surfSession.wake,surfSession.carveLean,surfSession.carveStrength])'),trails);
g.run('surfSession.paused=false;surfSession.phase="airborne";surfSession.y=.012;surfSession.airHeight=2;surfSession.airV=2;surfSession.airSpin=0;advanceSurfing(1400)');
assert.equal(g.run('surfSession.wake.length'),0);
g.run('prepareSurfTakeoff();for(let i=0;i<24&&surfSession.phase==="takeoff";i++){paddleSurfStroke();advanceSurfing(280)};advanceSurfing(1150-surfSession.popTime)');
assert.equal(g.run('surfSession.phase'),'riding');assert.equal(g.run('surfSession.wake.length'),0);assert.ok(g.run('surfSession.hullWake.bowWake.length')>0);assert.equal(g.run('surfSession.carveLean'),0);
});

test('surf lip leads left at the crest and crashes farther right with crumbling impact spray',()=>{
const g=surfGame();g.run(`setSurfTestRide();surfSession.waveSize=1;surfSession.x=1.03;surfSession.y=.15;const taperView=surfRideView()`);
assert.ok(g.run('surfBreakEdge(274,taperView)-surfBreakEdge(100,taperView)')>40);
assert.equal(g.run('surfBarrelState().overrun'),true);
g.run('surfSession.y=.8');assert.equal(g.run('surfBarrelState().overrun'),false);
assert.ok(g.run('surfBarrelDepth(274)')<g.run('surfBarrelDepth(185)')/2);
g.run(`const baseSpray=[];const taperDrop=surfWaterDrop;surfWaterDrop=(...args)=>{if(args[4]==='#effcf0')baseSpray.push(args);taperDrop(...args)};drawSurfWaveLip(taperView);const impactX=surfBreakEdge(274,taperView)`);
assert.ok(g.run('baseSpray.length')>30);
assert.ok(g.run('baseSpray.some(([x,y])=>x<impactX&&y<274)'));
assert.ok(g.run('baseSpray.some(([x,y])=>x>impactX&&y<274)'));
});

test('surf face loses height progressively ahead of the curling lip at every riding size',()=>{
const g=surfGame();g.run(`setSurfTestRide();const taperView=surfRideView();const taperCrown=surfLipCrown(taperView)`);
const heights=[0,30,90,180,300].map(distance=>g.run(`279-surfFaceCrest(taperCrown-${distance},taperView)`));
assert.ok(heights.every((height,i)=>!i||height<heights[i-1]));
assert.ok(heights.at(-1)>heights[0]*.65&&heights.at(-1)<heights[0]*.8,'far shoulder stays full with a gentle taper');
for(const size of [.48,.7,1]){
g.run(`surfSession.waveSize=${size}`);
assert.ok(Math.abs(g.run('279-surfRideCrest(taperCrown-180)')-heights[3]*size)<1e-8);
g.run('drawSurfGame()');
}
});

test('face froth fans across the shoulder, steepens up the face, and reaches its crest',()=>{
const g=surfGame();g.run(`setSurfTestRide();const flowView=surfRideView();const crown=surfLipCrown(flowView)`);
let previousSlope=0;
for(const distance of [220,120,50,18]){
const anchor=g.run(`crown-${distance}`);
const points=g.run(`[0,.05,.25,.5,.75,.95,1].map(p=>surfFrothFlowPoint(${anchor},p,flowView))`);
const slopes=points.slice(1).map((p,i)=>(points[i].y-p.y)/(points[i].x-p.x));
assert.ok(points.every((p,i)=>!i||p.y<points[i-1].y));
assert.ok(slopes.every((s,i)=>!i||s>slopes[i-1]),'ribbons steepen from trough to crest');
assert.ok(slopes[2]>previousSlope,'face is steeper nearer the curl');previousSlope=slopes[2];
assert.ok(Math.abs(points.at(-1).y-g.run(`surfFaceCrest(${anchor},flowView)+2`))<1e-8);
assert.equal(points.at(-1).x,anchor);
const arc=g.run(`[.25,.5,.75].map(p=>surfFrothFlowPoint(${anchor},p,flowView))`);
const [start,mid,end]=arc,dx=end.x-start.x,dy=end.y-start.y;
const bend=Math.abs(dx*(start.y-mid.y)-(start.x-mid.x)*dy)/Math.hypot(dx,dy);
assert.ok(bend>5,'the rising ribbon has a visible arc rather than a nearly straight diagonal');
assert.ok(slopes.at(-1)<4,'even the upper face stays slanted in camera space');
}
});

test('barrel froth follows the rising wall continuously through the roof before folding down',()=>{
const g=surfGame();g.run(`setSurfTestRide();const flowView=surfRideView();const crown=surfLipCrown(flowView)`);
for(const radius of [10,12,14]){
const point=p=>g.run(`surfBarrelFrothFlowPoint(crown-${radius},${p},flowView)`);
const base=point(0),join=point(.76),top=point(.88),end=point(1);
assert.equal(base.y,279);assert.ok(Math.abs(join.y-94)<1e-8);
assert.ok(top.y<join.y&&end.y>top.y,'passes through the highest part of the curl');
assert.ok(top.x>join.x&&end.x>top.x,'folds clockwise toward the falling lip');
const before=point(.76-1e-6),after=point(.76+1e-6);
assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<.001,'continuous wall to roof');
assert.ok(join.x<before.x&&join.y<before.y,'wall retains its slant at the roof');
assert.ok(Math.abs((join.x-before.x)/(join.y-before.y)-(after.x-join.x)/(after.y-join.y))<.001,'slanted wall and roof have matching tangents');
g.run(`const roofPoints${radius}=[];ctx.moveTo=ctx.lineTo=(x,y)=>roofPoints${radius}.push({x,y});drawSurfRoofRibbon(crown-${radius},.76,1,flowView,1,1)`);
assert.ok(g.run(`Math.min(...roofPoints${radius}.map(p=>p.y))`)<=top.y+1e-8,'rendering keeps the top of the curl visible');
}
g.run('drawSurfWaveFace();surfSession.waveSize=.48;drawSurfWaveFace()');
g.run(`const roofRibbons=[];drawSurfRoofRibbon=(...args)=>roofRibbons.push(args);for(const clock of [0,600,1800]){surfClock=clock;drawSurfFaceFroth(flowView)}`);
assert.equal(g.run('roofRibbons.length'),9);
assert.ok(g.run('roofRibbons.every(args=>args[1]>=.76&&args[2]<=1)'), 'the barrel pass emits only curved roof fragments, never upward columns');
});

test('froth ribbons only leave the face after their entire length rolls over the lip',()=>{
const g=surfGame();
for(const [start,end,length] of [[0,1,.24],[.76,1,.07]]){
const span=phase=>g.run(`surfFrothRibbonSpan(${phase},${length},${start},${end})`);
const reachesLip=(end-start)/(end-start+length),atLip=span(reachesLip),exiting=span((reachesLip+1)/2),last=span(1-1e-6),next=span(0);
assert.ok(Math.abs(atLip.to-end)<1e-8);
assert.ok(Math.abs((atLip.to-atLip.from)-length)<1e-8,'whole streak survives until its head reaches the lip');
assert.equal(exiting.to,end);assert.ok(exiting.from>atLip.from&&exiting.from<end,'tail continues up after the head leaves');
assert.ok(end-last.from<.00001,'only an invisible final sliver remains before recycling');
assert.equal(next.to,start);assert.equal(next.from,start,'new streak enters at the trough with no visible reset');
}
g.run(`const driftingRibbons=[];drawSurfFoamPatch=(...args)=>driftingRibbons.push(args);surfClock=1500;drawSurfFaceFroth({...surfRideView(),breakX:180,scroll:250})`);
assert.ok(g.run('driftingRibbons.some(([anchor])=>anchor>180)&&driftingRibbons.some(([anchor])=>anchor<0)'), 'draw patches across the curl and the offscreen shoulder for surface clipping');
});

test('crest froth thickens gradually along the shoulder into the curling lip',()=>{
const g=surfGame();g.run(`setSurfTestRide();const frothView=surfRideView();const frothCrown=surfLipCrown(frothView)`);
const profiles=[320,220,140,80,40,0].map(distance=>g.run(`surfCrestFrothProfile(frothCrown-${distance},frothView)`));
for(const property of ['width','density','alpha'])assert.ok(profiles.every((p,i)=>!i||p[property]>profiles[i-1][property]),property+' builds continuously toward the curl');
assert.ok(profiles[2].width>4,'foam starts thickening well before the curl');
assert.ok(profiles.at(-1).width>profiles[0].width*4,'the crest blends into a broad curling lip');
g.run('drawSurfWaveLip(frothView);surfSession.waveSize=.48;drawSurfWaveLip(frothView)');
});

test('lip spray arcs clockwise from the back, forward and downward under gravity',()=>{
const g=surfGame();
for(const grain of [.1,.5,.9]){
const points=g.run(`[0,.25,.5,.75,1].map(age=>surfLipSprayPoint(${grain},age,350))`);
for(let i=1;i<points.length;i++)assert.ok(points[i].x>points[i-1].x);
assert.ok(points[1].y<points[0].y);assert.ok(points[4].y>points[3].y);assert.ok(points[4].y>points[0].y);
for(let i=1;i<points.length-1;i++)assert.ok(points[i+1].y-2*points[i].y+points[i-1].y>0);
const early={x:points[1].x-points[0].x,y:points[1].y-points[0].y},late={x:points[4].x-points[3].x,y:points[4].y-points[3].y};
assert.ok(early.x*late.y-early.y*late.x>0,'positive screen-space rotation is clockwise');
}
});

test('waterskis cost 100 crystals once and persist independently per explorer and age',()=>{
const g=game();g.run('state.crystals=99;buyWaterskis()');assert.equal(g.run('state.waterskis'),false);assert.equal(g.run('state.crystals'),99);
g.run('state.crystals=125;buyWaterskis();buyWaterskis()');assert.equal(g.run('state.crystals'),25);assert.equal(g.run('state.waterskis'),true);
const restored=game(null,g.snapshot());assert.equal(restored.run('state.waterskis'),true);assert.equal(restored.run('state.crystals'),25);
g.run("switchAge('7-8')");assert.equal(g.run('state.waterskis'),false);g.run("switchAge('11-12')");assert.equal(g.run('state.waterskis'),true);
g.node('#profileName').value='Skier';g.run('createProfile()');assert.equal(g.run('state.waterskis'),false);
});

test('watersports dock offers separate owned-equipment actions that launch directly',()=>{
for(const equipment of ['wakeboard','waterskis']){
const g=game();g.run('state.wakeboard=true;state.waterskis=true;visitWatersportsDock();tick(16)');
assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('activeMapPanel'),null);
assert.equal(g.node('#mapWakeboardStart').hidden,false);assert.equal(g.node('#mapWaterskisStart').hidden,false);assert.equal(g.node('#interaction').innerHTML,'');
g.node(equipment==='waterskis'?'#mapWaterskisStart':'#mapWakeboardStart').onclick();assert.equal(g.run('wakeboardRide.equipment'),equipment);
g.run('advanceSwimming(400);draw();save()');assert.equal(g.run('!!wakeboardRide'),true);assert.equal(g.run('canWalk(state.x,state.y)'),true);
g.run('finishWakeboarding();advanceSwimming(350);draw();advanceSwimming(350)');assert.equal(g.run('swimming'),true);
}
});

test('watersports rides launch and clear the dock with the Woodland Bridge built',()=>{
for(const equipment of ['wakeboard','waterskis']){
const g=game();g.run(`state.upgrades=['bridge'];state.${equipment}=true;visitWatersportsDock();startWakeboarding('${equipment}')`);
assert.equal(g.run('wakeboardRide?.equipment'),equipment);
g.run('for(let i=0;i<150;i++)advanceSwimming(40);draw()');
assert.equal(g.run('wakeboardRide?.equipment'),equipment);
assert.equal(g.run('wakeboardCrash'),null);
}
});

test('watersports menu only purchases equipment and dock shortcuts launch the matching ride',()=>{
for(const [equipment,key] of [['wakeboard','e'],['waterskis','r']]){
const g=game();g.run('state.crystals=125');g.run('openWatersports()');assert.equal(g.run('activeSubmenu'),'water');assert.equal(g.run('activeMapPanel'),null);
g.node('#buyWakeboardDock').onclick();g.node('#buyWaterskisDock').onclick();
assert.equal(g.run('state.crystals'),0);assert.equal(g.run('wakeboardRide'),null);
g.run('visitWatersportsDock();const sportKey=(key,repeat=false,tagName="BUTTON")=>window.listeners.keydown.find(l=>!l.capture).handler({key,repeat,target:{tagName},preventDefault(){}})');
g.run(`sportKey('${key}',true);sportKey('${key}',false,'INPUT')`);assert.equal(g.run('wakeboardRide'),null);
g.run(`sportKey('${key}')`);assert.equal(g.run('wakeboardRide.equipment'),equipment);
assert.equal(g.node('#mapWakeboardStart').hidden,true);assert.equal(g.node('#mapWaterskisStart').hidden,true);
g.run('finishWakeboarding();advanceSwimming(700);swimming=false;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;updateWakeboardUI()');
assert.equal(g.node('#mapWakeboardStart').disabled,true);assert.equal(g.node('#mapWaterskisStart').disabled,true);
g.run(`sportKey('${key}')`);assert.equal(g.run('wakeboardRide'),null);
}
const html=fs.readFileSync('dist/index.html','utf8');const panel=html.match(/<section id="waterSubmenu"[\s\S]*?<\/section>/)[0];assert.doesNotMatch(html,/id="watersportsPanel"/);
assert.doesNotMatch(panel,/id="(?:startWakeboard|startWaterskis|visitWatersports|watersportsChoice)"/);
});
test('waterskis alone can launch from the dock and map action, and unowned gear cannot launch',()=>{
const g=game();g.run("visitWatersportsDock();startWakeboarding('waterskis')");assert.equal(g.run('wakeboardRide'),null);
g.run('state.waterskis=true;closeMapPanel();updateWakeboardUI()');assert.equal(g.node('#mapWakeboardStart').hidden,true);assert.equal(g.node('#mapWaterskisStart').hidden,false);
g.node('#mapWaterskisStart').onclick();assert.equal(g.run('wakeboardRide.equipment'),'waterskis');assert.match(g.node('#waterControls').textContent,/WATERSKIS/);
const h=game();h.run('state.waterskis=true;visitWatersportsDock();window.listeners.keydown.find(l=>!l.capture).handler({key:"r",repeat:false,target:{tagName:"CANVAS"},preventDefault(){}})');assert.equal(h.run('wakeboardRide.equipment'),'waterskis');
});

test('speedboat dock unlocks at 100 earned crystals for free and stays with its explorer',()=>{
const g=game();g.run('state.crystals=99;state.earnedCrystals=99;update();launchSpeedboat()');
assert.equal(g.run('speedboatUnlocked()'),false);assert.equal(g.run('boating'),false);
assert.equal(g.run('activePiers().includes(speedboatPier)'),false);
g.run('state.earnedCrystals=100;update()');assert.equal(g.run('speedboatUnlocked()'),true);assert.equal(g.run('state.crystals'),99);
assert.equal(g.run('activePiers().includes(speedboatPier)'),true);
g.run('state.crystals=0;save();switchAge("7-8")');assert.equal(g.run('speedboatUnlocked()'),true);
g.node('#resetConfirm').open=true;g.node('#confirmReset').onclick();assert.equal(g.run('speedboatUnlocked()'),true);
const restored=game(undefined,g.snapshot());assert.equal(restored.run('speedboatUnlocked()'),true);
g.node('#profileName').value='New speedboat explorer';g.run('createProfile()');assert.equal(g.run('speedboatUnlocked()'),false);
});

test('speedboat unlocks on the 100th earned crystal and migrates existing completed saves',()=>{
const g=game();g.run('state.earnedCrystals=95;state.crystals=10;openQuestion(0)');g.node('#answer').value=g.run('String(questions[0].answer)');g.run('checkAnswer()');
assert.equal(g.run('state.speedboat'),true);assert.equal(g.run('state.crystals'),15);
const legacy=game({solved:Array.from({length:100},(_,i)=>i),upgrades:[],crystals:0});assert.equal(legacy.run('speedboatUnlocked()'),true);
});

test('speedboat has three outboards and reaches 297.36 pixels per second at trim 4',()=>{
const g=game();
for(let trim=0;trim<=5;trim++){
const fishingSpeed=g.run(`boatTopSpeed(${trim},'fishing')`);
const speedboatSpeed=g.run(`boatTopSpeed(${trim},'speedboat')`);
assert.ok(Math.abs(speedboatSpeed/fishingSpeed-(trim===4?1.8:1.25))<1e-12);
}
g.run("let scales=0;ctx.scale=()=>scales++;drawOutboardMotors('speedboat',false)");assert.equal(g.run('scales'),3);
const distances=[];
for(const vessel of ['fishing','speedboat']){
g.run(`activeVessel='${vessel}';boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=-400;player.y=1200;boatPosition={x:player.x,y:player.y};resetBoatMotion();boatMotion.velocity=boatTopSpeed();driveBoat(1000,1,0)`);
distances.push(g.run('player.x+400'));
}
assert.ok(Math.abs(distances[1]/distances[0]-1.25)<1e-8);
g.run('player.x=-400;player.y=1200;resetBoatMotion();for(let i=0;i<4;i++)cycleBoatTrim();driveBoat(4000,1,0);updateWaterControls()');
assert.equal(g.node('#boatTrimValue').textContent,'4 / 5');
assert.equal(g.node('#boatSpeedValue').textContent,'100%');
assert.ok(Math.abs(g.run('boatMotion.velocity')-297.36)<1e-8);
});

test('speedboat dock is accessible, launches clear of obstacles, and permits returning and reboarding',()=>{
const g=game({solved:[],upgrades:[],earnedCrystals:500});
g.run('player.x=SPEEDBOAT_DOCK.x;player.y=SPEEDBOAT_DOCK.y-18');assert.equal(g.run('canWalk(player.x,player.y)'),true);
assert.equal(g.run('nearby()'),104);g.run('near=nearby();interact()');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),'speedboat');
assert.equal(g.run('boatPoseClear(boatPosition.x,boatPosition.y,boatMotion.heading)'),true);
g.run('advanceSwimming(550);driveBoat(1000,1,0);draw();returnBoat()');assert.equal(g.run('boating'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('launchSpeedboat();exitBoat()');assert.equal(g.run('boating'),false);assert.equal(g.run('swimming'),false);
});

test('speedboat parking, island reloads, vessel switching, and dragon fire keep the correct vessel',()=>{
const g=game({solved:[],upgrades:[],earnedCrystals:500,ferryTicket:true,catches:{shark:5}});
g.run(`launchSpeedboat();boating=false;state.boatIsland=boatIslands[0].id;boatPosition={x:boatIslands[0].dock.x+50,y:boatIslands[0].dock.y+20};boatMotion.heading=.7;save()`);
const restored=game(undefined,g.snapshot());assert.equal(restored.run('activeVessel'),'speedboat');assert.equal(restored.run('boatPosition.x'),g.run('boatPosition.x'));
g.run('const parkedSpeed={...boatPosition};launchBoat()');assert.equal(g.run('activeVessel'),'fishing');assert.equal(g.run('speedboatPosition.x'),g.run('parkedSpeed.x'));
g.run(`boating=false;launchSpeedboat();boating=false;state.crystals=25;buyFerryTicket();boardFerry()`);assert.equal(g.run('activeVessel'),'ferry');
g.run(`petDragonPosition={x:speedboatPosition.x-60,y:speedboatPosition.y-8};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits()`);assert.equal(g.run("boatExplosions.has('speedboat')"),true);
g.run("boatExplosions.get('speedboat').elapsed=BOAT_IGNITION_DURATION;draw()");
});

test('speedboat anchors at the beach and reloads into the same triple-outboard vessel',()=>{
const g=game({solved:[],upgrades:[],earnedCrystals:500,anchor:true});
g.run('launchSpeedboat();player.x=1200;player.y=beachShoreY(1200)-70;boatMotion.heading=.8;anchorBoatAtBeach();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION);advanceSwimming(900);save()');
assert.equal(g.run('onMainlandBeach()'),true);assert.equal(g.run('state.beachAnchor.vessel'),'speedboat');
const restored=game(undefined,g.snapshot());assert.equal(restored.run('activeVessel'),'speedboat');assert.equal(restored.run('canReturnToAnchoredBoat()'),true);
restored.run('returnToAnchoredBoat();advanceSwimming(900)');assert.equal(restored.run('boating'),true);assert.equal(restored.run('activeVessel'),'speedboat');
restored.run('advanceSwimming(ANCHOR_RETRIEVE_DURATION);openFishing()');assert.equal(restored.run('activeVessel'),'speedboat');assert.equal(restored.node('#stopFishing').hidden,false);
});


test('existing crystal balances unlock the speedboat without changing lifetime rewards or spending crystals',()=>{
for(const balance of [100,150,500,900,1000]){
const g=game({solved:[],upgrades:[],crystals:balance,earnedCrystals:0});
assert.equal(g.run('speedboatUnlocked()'),true);assert.equal(g.run('state.crystals'),balance);assert.equal(g.run('state.earnedCrystals'),0);
assert.equal(g.run('activePiers().includes(speedboatPier)'),true);

g.run('launchSpeedboat()');assert.equal(g.run('activeVessel'),'speedboat');assert.equal(g.run('boating'),true);
g.run('state.crystals=0;save()');assert.equal(game(undefined,g.snapshot()).run('speedboatUnlocked()'),true);
}
});

test('admin crystal grants unlock the speedboat without awarding lifetime squishies',()=>{
const g=game();g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');
assert.equal(g.run('speedboatUnlocked()'),true);assert.equal(g.run('state.earnedCrystals'),0);assert.equal(g.run('earnedSquishies()'),0);

});


test('speedboat accelerates 25 percent faster and turns tighter at its own top speed',()=>{
const results={};
for(const vessel of ['fishing','speedboat']){
const g=game();g.run(`activeVessel='${vessel}';boating=true;state.ferryRemaining=FERRY_RIDE_DURATION;player.x=-400;player.y=1200;boatPosition={x:player.x,y:player.y};resetBoatMotion();driveBoat(1000,1,0)`);
results[vessel]={velocity:g.run('boatMotion.velocity'),distance:g.run('player.x+400')};
for(const direction of [-1,1]){
g.run(`player.x=-400;player.y=1200;boatPosition={x:player.x,y:player.y};resetBoatMotion();boatMotion.velocity=boatTopSpeed();driveBoat(100,1,${direction})`);
results[vessel]['response'+direction]=g.run('Math.abs(boatMotion.turnRate)');
g.run(`driveBoat(900,1,${direction})`);
results[vessel]['radius'+direction]=g.run('Math.abs(boatMotion.velocity/boatMotion.turnRate)');
assert.equal(g.run('Math.sign(boatMotion.turnRate)'),direction);
g.run('driveBoat(500,1,0)');assert.ok(g.run('Math.abs(boatMotion.turnRate)')<.08);
}
g.run('resetBoatMotion();driveBoat(500,0,1)');assert.equal(g.run('boatMotion.heading'),0);
}
assert.ok(Math.abs(results.speedboat.velocity/results.fishing.velocity-1.25)<1e-8);
assert.ok(Math.abs(results.speedboat.distance/results.fishing.distance-1.25)<1e-8);
for(const direction of [-1,1]){
assert.ok(results.speedboat['response'+direction]>results.fishing['response'+direction]*1.8);
assert.ok(results.speedboat['radius'+direction]<results.fishing['radius'+direction]*.8);
}
});


test('restoring the woodland bridge joins Sunseed and Crystal Cavern with a continuous walking route',()=>{
const g=game();g.run('const b=woodlandBridge;const bridgeX=b.x+b.w/2');
assert.equal(g.run('inside(bridgeX,b.y,islandPolys[2])'),true);
assert.equal(g.run('inside(bridgeX,b.y+b.h,islandPolys[4])'),true);
assert.equal(g.run('canWalk(bridgeX,b.y+b.h/2)'),false);
g.run('state.upgrades=["bridge"];state.ferryTicket=true;player.x=bridgeX;player.y=b.y-5');
for(const direction of [1,-1]){
for(let step=0;step<g.run('Math.ceil(woodlandBridge.h)+10');step++){
g.run(`moveExplorer(0,${direction})`);assert.equal(g.run('swimming'),false);assert.equal(g.run('!!diveAnimation'),false);
assert.equal(g.run('canWalk(player.x,player.y)'),true);
}
assert.equal(g.run(`inside(player.x,player.y,islandPolys[${direction===1?4:2}])`),true);
}
assert.equal(g.run('canWalk(297,290)'),false);
g.run('state.ferryTicket=false');assert.equal(g.run('canWalk(bridgeX,b.y+b.h)'),true);
g.run('state.ferryTicket=true;save()');const restored=game(undefined,g.snapshot());assert.equal(restored.run('state.upgrades.includes("bridge")'),true);
assert.equal(restored.run('canWalk(woodlandBridge.x+woodlandBridge.w/2,woodlandBridge.y+woodlandBridge.h/2)'),true);
g.run('draw()');
});

for(const level of ['5-6','7-8','9-10','11-12']){
test(`expanded curriculum ${level}: unique content, concept balance, correct answers and workbenches`,()=>{
const g=game(null,null,true);g.run(`switchAge('${level}')`);
const bank=JSON.parse(g.run('JSON.stringify(questions)'));
assert.equal(bank.length,200);assert.equal(new Set(bank.map(q=>q.q)).size,200);
const counts={};for(const q of bank)counts[q.skill]=(counts[q.skill]||0)+1;
assert.equal(Object.keys(counts).length,level==='5-6'?10:level==='7-8'?11:level==='11-12'?21:20,JSON.stringify(counts));
for(const count of Object.values(counts))assert.ok(level==='5-6'?count===20:level==='7-8'?count>=15&&count<=20:level==='11-12'?count>=9&&count<=10:count===10,JSON.stringify(counts));
assert.equal(g.run('locations.flatMap(l=>l.ids).length'),200);
assert.equal(g.run('locations.every(l=>l.ids.length===40)'),true);
assert.equal(g.run('JSON.stringify(locations[0].ids.slice(0,20))'),'[0,1,2,3,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35]');
for(let id=100;id<200;id++){
const q=bank[id],ns=(q.q.match(/−?\d+(?:\.\d+)?/g)||[]).map(s=>Number(s.replace('−','-')));
let expected;
if(level==='5-6'){
switch(q.skill){
case 'Counting':expected=(q.visual.match(/★/g)||[]).length;break;
case 'Number order':expected=ns[0]-1;break;
case 'Comparing numbers':expected=Math.min(...ns);break;
case 'Shapes':{const sides={triangle:3,square:4,rectangle:4,circle:0,hexagon:6};expected=sides[Object.keys(sides).find(s=>q.q.includes(s))]*(q.q.includes('two of')?2:1);break;}
case 'Number bonds to 10':expected=10-ns[0];break;
case 'Number patterns':expected=ns[3]-ns[0];break;
case 'Measuring length':expected=q.q.includes('joined')?ns[0]+ns[1]:ns[1]-ns[0];break;
case 'Reading data':expected=q.q.includes('more green')?ns[0]-ns[1]:ns[0]+ns[1];break;
default:assert.fail(q.skill);
}
}else if(level==='7-8'){
switch(q.skill){
case 'Addition within 100':case 'Money':expected=ns[0]+ns[1];break;
case 'Subtraction within 100':case 'Reading data':expected=ns[0]-ns[1];break;
case 'Multiplication':expected=ns[0]*ns[1];break;
case 'Equal sharing':case 'Halves':case 'Quarters':expected=ns[0]/ns[1];break;
case 'Time':expected=60-ns[0];break;
case 'Perimeter':expected=4*ns[0];break;
default:assert.fail(q.skill);
}
}else if(level==='9-10'){
switch(q.skill){
case 'Addition':expected=ns[0]+ns[1]+ns[2];break;
case 'Subtraction':case 'Money':expected=ns[0]-ns[1];break;
case 'Times tables':case 'Multiplication':case 'Area':expected=ns[0]*ns[1];break;
case 'Division':expected=ns[0]/ns[1];break;
case 'Adding fractions':expected=ns[0]/ns[1]+ns[2]/ns[3];break;
case 'Subtracting fractions':expected=ns[0]/ns[1]-ns[2]/ns[3];break;
case 'Unit fractions':expected=ns[1]/ns[0];break;
case 'Tenths':expected=ns[1]/ns[0];break;
case 'Perimeter':expected=2*(ns[0]+ns[1]);break;
case 'Length conversion':expected=100*ns[0]+ns[1];break;
case 'Mass conversion':expected=1000*ns[0]+ns[1];break;
case 'Number patterns':expected=(ns[1]+ns[2])/2;break;
case 'Two-step problems':expected=ns[0]*ns[1]-ns[2];break;
case 'Time conversion':expected=60*ns[0]+ns[1];break;
case 'Adding decimals':expected=ns[0]+ns[1];break;
case 'Missing numbers':expected=ns[1]/ns[0];break;
case 'Rounding':expected=Math.round(ns[0]/100)*100;break;
default:assert.fail(q.skill);
}
}else{
switch(q.skill){
case 'Multiplication':case 'Multiplying decimals':expected=ns[0]*ns[1];break;
case 'Division':expected=ns[0]/ns[1];break;
case 'Order of operations':expected=(ns[0]-ns[1])*ns[2]+ns[3];break;
case 'Negative numbers':expected=ns[0]-ns[1];break;
case 'Adding fractions':expected=ns[0]/ns[1]+ns[2]/ns[3];break;
case 'Subtracting fractions':expected=ns[0]/ns[1]-ns[2]/ns[3];break;
case 'Fractions of quantities':expected=ns[0]*ns[1]/ns[2];break;
case 'Multiplying fractions':expected=ns[0]/ns[1]/2;break;
case 'Adding decimals':expected=ns[0]+ns[1];break;
case 'Percentages':expected=ns[0]*ns[1]/100;break;
case 'Comparing values':expected=q.q.includes('smaller')?Math.min(ns[0]/100,ns[1]):Math.max(ns[0]/ns[1],ns[2]);break;
case 'Subtracting decimals':expected=ns[0]-ns[1];break;
case 'Ratios':expected=ns[2]*ns[0]/(ns[0]+ns[1]);break;
case 'Unit rates':expected=ns[0]/ns[1]*ns[2];break;
case 'One-step equations':expected=ns[0]+ns[1];break;
case 'Two-step equations':expected=(ns[2]-ns[1])/ns[0];break;
case 'Sequences':expected=ns[0]+(ns[4]-1)*(ns[1]-ns[0]);break;
case 'Area and perimeter':expected=[ns[0]*ns[1],2*(ns[0]+ns[1])];break;
case 'Volume':expected=ns[0]*ns[1]*ns[2];break;
case 'Angles':expected=180-ns[0]-ns[1];break;
default:assert.fail(q.skill);
}
}
const actual=Array.isArray(q.answer)?q.answer:[q.answer],want=Array.isArray(expected)?expected:[expected];
assert.equal(actual.length,want.length,q.q);actual.forEach((v,i)=>assert.ok(Number.isFinite(v)&&Math.abs(v-want[i])<1e-9,`${q.q}: ${v} != ${want[i]}`));
assert.equal(q.hint.length,3);assert.equal(q.steps.length,3);assert.ok(q.hint.every(h=>typeof h==='string'&&h.length>0));
g.run(`openQuestion(${id})`);assert.match(g.node('#workbench').innerHTML,/visual-result/);
g.node('#answer').value='999999';g.run('checkAnswer()');assert.equal(g.run('answerComplete'),false);
g.node('#answer').value=actual.join(',');g.run('checkAnswer();checkAnswer()');assert.equal(g.run('state.solved.length'),id-99);
}
assert.equal(g.run('state.crystals'),200);
const restored=game(null,g.snapshot());
assert.equal(restored.run('ageLevel'),['5-6','7-8'].includes(level)?'9-10':level);
restored.run(`switchAge('${level}')`);assert.equal(restored.run('state.solved.length'),100);assert.equal(restored.run('state.solved.at(-1)'),199);
});
}

test('previously completed adventures retain discoveries and unlock 100 new ones before repeat rewards',()=>{
const g=game({solved:Array.from({length:100},(_,i)=>i),upgrades:[],crystals:500,earnedCrystals:500});
assert.equal(g.run('state.solved.length'),100);assert.match(g.node('#solvedCount').textContent,/100 \/ 200/);
g.run('openQuestion(0)');g.node('#answer').value='252';g.run('checkAnswer()');assert.equal(g.run('state.crystals'),500);
g.run('visit(0)');assert.equal(g.run('active'),100);
g.node('#answer').value=g.run('String(questions[active].answer)');g.run('checkAnswer()');assert.equal(g.run('state.crystals'),505);
g.node('#nextQuestion').onclick();assert.equal(g.run('active'),101);
});


test('the fishing boat launches from normal dock actions and returns to a walkable landing',()=>{
const g=game({solved:[],upgrades:[],catches:{shark:5},sponsorshipAnnounced:true});
assert.ok(g.run('Math.hypot(fishingBoatPosition.x-fishingDock.x,fishingBoatPosition.y-fishingDock.y)')<45);
assert.equal(g.run("boatPoseClear(boatPosition.x,boatPosition.y,boatMotion.heading,'fishing')"),true);
assert.equal(g.node('#mapFishingBoat').hidden,true);
g.run('player.x=fishingDock.x;player.y=fishingDock.y-8;updateWaterControls()');
assert.equal(g.run('fishingActive'),false);assert.equal(g.node('#mapFishingBoat').hidden,false);g.node('#mapFishingBoat').onclick();
assert.equal(g.node('#mapFishingBoat').hidden,true);
assert.equal(g.run('boating'),true);assert.equal(g.run('fishingActive'),false);
assert.ok(g.run('Math.hypot(player.x-fishingDock.x,player.y-fishingDock.y)')<60);
g.run('exitBoat()');assert.equal(g.run('swimming'),false);assert.equal(g.run('player.x'),g.run('fishingDock.x'));assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('launchBoat();player.x=1100;player.y=1400;returnBoat()');
assert.equal(g.run('player.x'),g.run('fishingDock.x'));assert.equal(g.run('player.y'),g.run('fishingDock.y-8'));
assert.ok(g.run('Math.hypot(boatPosition.x-BOAT_MOORING.x,boatPosition.y-BOAT_MOORING.y)<5'));assert.equal(g.run('boatMotion.heading'),Math.PI/2);assert.equal(g.run('boatPoseClear(boatPosition.x,boatPosition.y,boatMotion.heading)'),true);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('save()');const restored=game(undefined,g.snapshot());assert.equal(restored.run('boatPosition.x'),g.run('BOAT_MOORING.x'));
g.run('state.ferryTicket=true;boardFerry();returnBoat()');assert.equal(g.run('player.x'),g.run('dock.x'));
});

test('ferry expiry stops control, survives reload aboard, and returns after disembarking',()=>{
const g=game();g.run('state.crystals=25;buyFerryTicket();boardFerry();advanceSwimming(600);player.x=600;player.y=350;boatPosition={x:600,y:350};state.ferryRemaining=1;advanceSwimming(1)');
assert.equal(g.run('state.ferryRemaining'),0);assert.equal(g.run('boating'),true);assert.equal(g.node('#ferryTimeValue').textContent,'0:00');
g.run('driveBoat(1000,1,1);moveExplorer(20,0)');assert.equal(g.run('player.x'),600);assert.equal(g.run('boatMotion.velocity'),0);
const restored=game(null,g.snapshot());assert.equal(restored.run('boating'),true);assert.equal(restored.run('player.x'),600);assert.equal(restored.run('vesselHasPower()'),false);
g.run('exitBoat();advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('boating'),false);assert.equal(g.run('boatPosition.x'),g.run('ferryBerth(dock).x'));assert.equal(g.run('canUseCurrentVessel()'),false);
});

test('ferry time pauses for fishing and dialogs, counts ashore, and recovers an abandoned ferry',()=>{
const g=game();g.run('state.crystals=25;buyFerryTicket();boardFerry();advanceSwimming(1000)');
assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION-1000'));
g.run('openFishing();advanceSwimming(2000)');assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION-1000'));
g.run('stopFishing();$("#challenge").showModal();advanceSwimming(2000);$("#challenge").close()');assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION-1000'));
g.run('player.x=boatIslands[0].dock.x+43;player.y=boatIslands[0].dock.y+15;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');assert.equal(g.run('boating'),false);
g.run('state.ferryRemaining=10;advanceSwimming(10)');assert.equal(g.run('state.parkedBoat'),null);assert.equal(g.run('canBoardIslandBoat()'),false);assert.equal(g.run('ferryPosition.x'),g.run('ferryBerth(dock).x'));
});

test('gas use scales with speed, stops during fishing, and cannot be reset by relaunching',()=>{
const g=game();g.run('state.catches={bass:5};state.sponsorshipAnnounced=true;launchBoat();advanceSwimming(600);player.x=-400;player.y=900;boatPosition={x:player.x,y:player.y};boatMotion.trimStep=4;boatMotion.velocity=boatTopSpeed();driveBoat(1000,1,0)');
assert.ok(Math.abs(g.run('currentProfile().fuel.fishing')-(100-100/300))<1e-7);
const gas=g.run('currentProfile().fuel.fishing');g.run('openFishing();advanceSwimming(5000);driveBoat(1000,1,0)');assert.equal(g.run('currentProfile().fuel.fishing'),gas);assert.equal(g.run('boatMotion.engineStage'),'off');
g.run('stopFishing();returnBoat();launchBoat()');assert.equal(g.run('currentProfile().fuel.fishing'),gas);
const restored=game(null,g.snapshot());assert.equal(restored.run('currentProfile().fuel.fishing'),gas);
g.run('switchAge("9-10")');assert.equal(g.run('currentProfile().fuel.fishing'),gas);
g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('currentProfile().fuel.fishing'),gas);
});

test('admin mode refills saved gas tanks and pauses gas use until exit',()=>{
const g=game();
g.run('Object.assign(currentProfile().fuel,{fishing:0,speedboat:23,jetski:45});state.catches={bass:5};state.sponsorshipAnnounced=true;launchBoat();currentProfile().reserveGas=12;currentProfile().rocketFuel=2;state.ferryRemaining=3000');
const tanks=session=>Array.from(session.run('Object.values(currentProfile().fuel)'));
g.node('#adminPassword').value='wrong';g.run('applyAdminOverride()');
assert.deepEqual(tanks(g),[0,23,45]);
g.node('#adminPassword').value='admin';g.node('#adminOverrideForm').onsubmit({preventDefault(){}});
assert.deepEqual(tanks(g),[100,100,100]);
assert.equal(g.run('currentProfile().reserveGas'),12);
assert.equal(g.run('currentProfile().rocketFuel'),2);
assert.equal(g.run('state.ferryRemaining'),3000);
const restored=game(null,g.snapshot());
assert.deepEqual(tanks(restored),[100,100,100]);
assert.equal(restored.run('adminMode'),false);

g.run('advanceSwimming(600);player.x=-400;player.y=900;boatPosition={x:player.x,y:player.y};boatMotion.trimStep=4;boatMotion.velocity=boatTopSpeed();driveBoat(1000,1,0);updateBoatInstruments()');
assert.equal(g.run('boatMotion.engineStage'),'running');
assert.equal(g.node('#boatFuelValue').textContent,'100%');
assert.deepEqual(tanks(g),[100,100,100]);
g.node('#exitAdminMode').onclick();
g.run('driveBoat(1000,1,0)');
assert.ok(g.run('currentProfile().fuel.fishing')<100);
});

test('empty boat stops but fishing restores its tank; ferry catches build reserve',()=>{
const g=game();g.run('state.catches={bass:5};state.sponsorshipAnnounced=true;launchBoat();advanceSwimming(600);player.x=-400;player.y=900;boatPosition={x:player.x,y:player.y};currentProfile().fuel.fishing=.001;boatMotion.velocity=140;driveBoat(1000,1,0)');
assert.equal(g.run('currentProfile().fuel.fishing'),0);assert.equal(g.run('boatMotion.engineStage'),'off');const x=g.run('player.x'),y=g.run('player.y');g.run('driveBoat(1000,1,1)');assert.equal(g.run('player.x'),x);
g.run('openFishing();hookedFish={fish:fishSpecies[6]};landHookedFish()');assert.ok(g.run('currentProfile().fuel.fishing')>=10&&g.run('currentProfile().fuel.fishing')<=15);
g.run('stopFishing();advanceSwimming(600);driveBoat(1000,1,0)');assert.ok(Math.hypot(g.run('player.x')-x,g.run('player.y')-y)>0);
g.run('returnBoat();state.crystals=25;buyFerryTicket();boardFerry();openFishing();hookedFish={fish:fishSpecies[6]};landHookedFish()');assert.ok(g.run('currentProfile().reserveGas')>=10);assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION'));
});

test('shore rewards accumulate in reserve and boarding transfers only available tank space',()=>{
const g=game();g.run('openFishing();hookedFish={fish:fishSpecies[0]};landHookedFish()');const reserve=g.run('currentProfile().reserveGas');assert.ok(reserve>=2&&reserve<=5);
g.run('state.catches={bass:5};state.sponsorshipAnnounced=true;currentProfile().fuel.fishing=99;launchBoat()');assert.equal(g.run('currentProfile().fuel.fishing'),100);assert.equal(g.run('currentProfile().reserveGas'),reserve-1);
g.run('returnBoat();state.speedboat=true;currentProfile().fuel.speedboat=10;launchSpeedboat()');assert.equal(g.run('currentProfile().fuel.speedboat'),10+reserve-1);assert.equal(g.run('currentProfile().reserveGas'),0);
});

test('fish depend on location, and only the small fishing boat is blocked from deep water',()=>{
const g=game();
for(const [setup,expected] of [
['boating=false;state.fishingLure=false',['bass','salmon','catfish']],
['boating=false;state.fishingLure=true',['bass','salmon','catfish']],
['boating=true;activeVessel="ferry";player.x=600;player.y=350',['tarpon','wahoo','kingfish']],
['boating=true;activeVessel="fishing";player.x=600;player.y=350',['tarpon','wahoo','kingfish']],
['boating=true;activeVessel="speedboat";player.x=600;player.y=350',['tarpon','wahoo','kingfish']],
['boating=true;activeVessel="ferry";player.x=-1200;player.y=900',['tuna','octopus','shark']],
['boating=true;activeVessel="jetski";player.x=-1200;player.y=900',['tuna','octopus','shark']],
['boating=true;activeVessel="speedboat";player.x=-1200;player.y=900',['tuna','octopus','shark']]]){
g.run(setup);assert.deepEqual(JSON.parse(g.run('JSON.stringify(fishingTargets().map(f=>f.id))')),expected);
}
for(const x of [-1200,4500])for(const vessel of ['ferry','fishing','speedboat','jetski','tow'])assert.equal(g.run(`boatPoseClear(${x},900,0,'${vessel}')`),vessel!=='fishing');
g.run('activeVessel="fishing";player.x=DEEP_WATER.west+40;player.y=900;state.ferryRemaining=0;boating=true;resetBoatMotion();moveExplorer(-200,0)');assert.ok(g.run('player.x')>g.run('DEEP_WATER.west'));
});

test('lifetime fish counts migrate once, survive ages and resets, and remain per explorer',()=>{
const g=game({solved:[],upgrades:[],catches:{shark:2,snook:1}});assert.equal(g.run('currentProfile().lifetimeCatches.shark'),2);
g.run('$("#sponsorship").close();openFishing();hookedFish={fish:fishSpecies[0]};landHookedFish();switchAge("9-10");hookedFish={fish:fishSpecies[0]};landHookedFish()');assert.equal(g.run('currentProfile().lifetimeCatches.bass'),2);
g.node('#resetBtn').onclick();g.node('#confirmReset').onclick();assert.equal(g.run('totalCatches()'),0);assert.equal(g.run('currentProfile().lifetimeCatches.bass'),2);
const restored=game(null,g.snapshot());assert.equal(restored.run('currentProfile().lifetimeCatches.bass'),2);assert.equal(restored.run('currentProfile().lifetimeCatches.shark'),2);assert.match(restored.node('#fishBadges').innerHTML,/Lifetime × 2/);
g.node('#profileName').value='Fresh angler';g.run('createProfile()');assert.equal(g.run('currentProfile().lifetimeCatches.bass'),undefined);assert.equal(g.run('currentProfile().fuel.fishing'),100);
});

test('coasting gas consumption is proportional to speed and stationary running engines use none',()=>{
const used=[];
for(const speed of [0,50,100]){
const g=game();g.run(`state.catches={bass:5};state.sponsorshipAnnounced=true;launchBoat();advanceSwimming(600);player.x=-400;player.y=900;boatPosition={x:player.x,y:player.y};boatMotion.velocity=${speed};driveBoat(1000,0,0)`);used.push(100-g.run('currentProfile().fuel.fishing'));
}
assert.equal(used[0],0);assert.ok(used[1]>0);assert.ok(Math.abs(used[2]/used[1]-2)<1e-8);
});

test('a live ferry parked at an ordinary dock remains reboardable after reload',()=>{
const g=game();g.run('state.crystals=25;buyFerryTicket();boardFerry();player.x=farDock.x+43;player.y=farDock.y+15;exitBoat();if(boatAnchorCasting())advanceSwimming(FISH_CAST_DURATION)');
assert.equal(g.run('boating'),false);assert.equal(g.run('state.boatIsland'),null);assert.equal(g.run('state.parkedBoat.vessel'),'ferry');
const restored=game(null,g.snapshot());assert.equal(restored.run('activeVessel'),'ferry');assert.equal(restored.run('canBoardIslandBoat()'),true);restored.run('boardOwnBoat()');assert.equal(restored.run('boating'),true);assert.equal(restored.run('state.ferryTicket'),false);
});

test('either ferry dock resumes paid time after switching boats or reloading with the ferry offshore',()=>{
for(const landing of ['dock','farDock'])for(const offshore of [false,true]){
const g=game();
g.run('state.crystals=40;buyFerryTicket();boardFerry();advanceSwimming(23000)');
if(offshore)g.run('player.x=1200;player.y=1200;boatPosition={x:1200,y:1200};exitBoat();advanceSwimming(FISH_CAST_DURATION);save()');
else g.run('returnBoat();state.catches={bass:5};launchBoat();returnBoat();save()');
const r=game(null,g.snapshot());
const remaining=r.run('state.ferryRemaining');
assert.ok(remaining>0&&remaining<r.run('FERRY_RIDE_DURATION'));
r.run(`const landing=${landing};player.x=landing.x;player.y=landing.y-12;near=nearby();interact();draw()`);
assert.ok(r.run('boating&&activeVessel==="ferry"&&state.ferryAboard&&!state.ferryTicket'));
assert.ok(r.run('boatPoseClear(player.x,player.y,boatMotion.heading)&&Math.hypot(player.x-landing.x,player.y-landing.y)<70'));
assert.equal(r.run('state.ferryRemaining'),remaining);
assert.equal(r.run('state.crystals'),15);
const aboard=game(null,r.snapshot());
assert.ok(aboard.run('boating&&activeVessel==="ferry"&&player.x===boatPosition.x&&player.y===boatPosition.y'));
assert.equal(aboard.run('state.ferryRemaining'),remaining);
assert.equal(aboard.run('player.x'),r.run('player.x'));
}
});

test('a timed ferry cannot be recalled away from the two ferry docks',()=>{
const g=game();
g.run('state.ferryTicket=true;boardFerry();returnBoat();player.x=500;player.y=180;const parked=JSON.stringify(boatPosition);openFerry(true)');
assert.ok(g.run('!boating&&JSON.stringify(boatPosition)===parked&&state.ferryRemaining===FERRY_RIDE_DURATION'));
assert.match(g.node('#toast').textContent,/either ferry dock/);
});

test('E at the ferry dock confirms ticket use with Enter or E and Escape cancels',()=>{
const g=game();g.run(`state.ferryTicket=true;player.x=dock.x;player.y=dock.y-12;near=nearby();const ferryKey=(key,repeat=false)=>window.listeners.keydown.find(l=>!l.capture).handler({key,repeat,target:{tagName:'CANVAS'},preventDefault(){}});ferryKey('e')`);
assert.equal(g.run('boating'),false);assert.equal(g.run('state.ferryTicket'),true);assert.equal(g.run('activeMapPanel'),'ferry');assert.match(g.node('#ticketInfo').textContent,/Use your ticket/);
g.run("ferryKey('e',true)");assert.equal(g.run('boating'),false);
g.run("ferryKey('Escape')");assert.equal(g.node('#ferry').hidden,true);assert.equal(g.run('state.ferryTicket'),true);
g.run("ferryKey('e');ferryKey('Enter')");assert.equal(g.run('boating'),true);assert.equal(g.run('state.ferryTicket'),false);assert.equal(g.node('#ferry').hidden,true);
const html=fs.readFileSync('dist/index.html','utf8');assert.doesNotMatch(html,/A ticket to adventure/);assert.match(html,/Enter \/ E/);assert.match(html,/class="ferry-confirmation"/);
});

test('ferry confirmation buys and boards once, with no charge on cancel or insufficient crystals',()=>{
const g=game();g.run('state.crystals=25;openFerry();closeMapPanel()');assert.equal(g.run('state.crystals'),25);assert.equal(g.run('boating'),false);
g.run('openFerry();confirmFerryBoarding();confirmFerryBoarding()');assert.equal(g.run('state.crystals'),0);assert.equal(g.run('boating'),true);assert.equal(g.run('state.ferryRemaining'),g.run('FERRY_RIDE_DURATION'));
const poor=game();poor.run('state.crystals=24;openFerry();confirmFerryBoarding()');assert.equal(poor.run('state.crystals'),24);assert.equal(poor.run('boating'),false);assert.equal(poor.node('#buyTicket').hidden,true);
});

test('the fishing boat warns once per deep-water approach on either coast',()=>{
for(const side of [-1,1]){
const g=game();g.run(`boating=true;activeVessel='fishing';player.x=${side<0?'DEEP_WATER.west+90':'DEEP_WATER.east-90'};player.y=900;boatPosition={x:player.x,y:player.y};resetBoatMotion();moveBoat(${side*10},0,${side<0?'Math.PI':'0'})`);
assert.match(g.node('#toast').textContent,/small fishing boat/);
g.node('#toast').textContent='Another hint';g.run(`moveBoat(${side*2},0,${side<0?'Math.PI':'0'})`);assert.equal(g.node('#toast').textContent,'Another hint');
g.run(`player.x=0;moveBoat(2,0,0);player.x=${side<0?'DEEP_WATER.west+90':'DEEP_WATER.east-90'};moveBoat(${side*10},0,${side<0?'Math.PI':'0'})`);assert.match(g.node('#toast').textContent,/small fishing boat/);
}
for(const vessel of ['ferry','speedboat','jetski']){
const g=game();g.run(`boating=true;activeVessel='${vessel}';state.ferryRemaining=FERRY_RIDE_DURATION;player.x=DEEP_WATER.west+80;player.y=900;resetBoatMotion();boatMotion.heading=Math.PI;moveBoat(-160,0,Math.PI)`);
assert.equal(g.run('deepWater(player.x,player.y)'),true,vessel);
assert.doesNotMatch(g.node('#toast').textContent,/Deep water ahead/);
}
});

test('boarding either owned boat at its dock hints when tank and reserve are empty',()=>{
for(const vessel of ['fishing','speedboat']){
const g=game();g.run(`state.catches={bass:5};state.sponsorshipAnnounced=true;state.speedboat=true;currentProfile().fuel.${vessel}=0;currentProfile().reserveGas=0;player.x=${vessel==='fishing'?'fishingDock':'SPEEDBOAT_DOCK'}.x;player.y=${vessel==='fishing'?'fishingDock':'SPEEDBOAT_DOCK'}.y;near=nearby();interact();${vessel==='fishing'?'$("#mapFishingBoat").onclick()':''}`);
assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),vessel);assert.equal(g.run('boatMotion.engineStage'),'off');assert.match(g.node('#toast').textContent,/^Out of gas!$/);
g.run('openFishing()');assert.equal(g.run('fishingActive'),true);
}
});

test('boarding empty boats uses reserve gas before deciding whether to show the hint',()=>{
for(const vessel of ['fishing','speedboat']){
const g=game();g.run(`state.catches={bass:5};state.sponsorshipAnnounced=true;state.speedboat=true;currentProfile().fuel.${vessel}=0;currentProfile().reserveGas=5;$("#toast").textContent="";${vessel==='fishing'?'launchBoat':'launchSpeedboat'}()`);
assert.equal(g.run(`currentProfile().fuel.${vessel}`),5);assert.equal(g.run('boatMotion.engineStage'),'starting');assert.equal(g.node('#toast').textContent,'');
}
});

test('full profile reset clears every age and permanent rewards while preserving identity and other players',()=>{
const g=game();
g.node('#profileName').value='Other player';g.run('createProfile();state.crystals=37;save();switchProfile("legacy")');
g.node('#profileName').value='Maya';g.node('#characterChoice').value='girl';g.run('editProfile()');
g.run(`for(const level of AGE_LEVELS){switchAge(level);state.solved=[0,1];state.crystals=150;state.earnedCrystals=200;state.upgrades=['cottage'];state.beachPass=true;state.speedboat=true;state.wakeboard=true;state.waterskis=true;state.surfBest=99;state.catches={shark:2};state.tradingTickets=5;save();}currentProfile().lifetimeCatches={shark:8};currentProfile().reserveGas=75;currentProfile().fuel={fishing:0,speedboat:3};state.power=0;save();adminMode=true;boating=true;swimming=true;pendingCast={};`);
g.node('#resetProfile').onclick();assert.match(g.node('#profileActionTitle').textContent,/Reset Maya to zero/);
g.node('#confirmProfileAction').onclick();
assert.equal(g.run('profileId'),'legacy');assert.equal(g.run('currentProfile().name'),'Maya');assert.equal(g.run('currentProfile().character'),'girl');assert.equal(g.run('ageLevel'),'11-12');
assert.equal(g.run('adminMode||boating||swimming'),false);assert.equal(g.run('pendingCast'),null);assert.equal(g.run('state.power'),100);
assert.equal(g.run('currentProfile().reserveGas'),0);assert.equal(g.run('currentProfile().fuel.fishing'),100);assert.equal(g.run('Object.keys(currentProfile().lifetimeCatches).length'),0);
const reloaded=game(null,g.snapshot());
for(const level of ['5-6','7-8','9-10','11-12']){
reloaded.run(`switchAge('${level}')`);
assert.equal(reloaded.run('state.crystals+state.earnedCrystals+state.solved.length+state.upgrades.length+state.tradingTickets+state.surfBest'),0);
assert.equal(reloaded.run('state.beachPass||state.speedboat||state.wakeboard||state.waterskis'),false);assert.equal(reloaded.run('state.catches.shark'),0);assert.equal(reloaded.run('state.squishyInventory.length'),0);
}
reloaded.run('switchProfile("p1")');assert.equal(reloaded.run('state.crystals'),37);
});

test('profile deletion removes all saves and survives reload without changing other profiles',()=>{
for(const deleting of ['legacy','p1']){
const g=game();g.run('state.crystals=35;save()');g.node('#profileName').value='Friend';g.run('createProfile();state.crystals=60;save()');
g.run(`switchProfile('${deleting}');for(const age of AGE_LEVELS)localStorage.setItem(progressKey(profileId,age),JSON.stringify({solved:[1],upgrades:[],crystals:10}));`);
g.node('#deleteProfile').onclick();g.node('#confirmProfileAction').onclick();
assert.equal(g.run('profiles.length'),1);assert.equal(g.run('profileId'),deleting==='legacy'?'p1':'legacy');
for(const age of ['5-6','7-8','9-10','11-12'])assert.equal(g.run(`localStorage.getItem(progressKey('${deleting}','${age}'))`),undefined);
const reloaded=game(null,g.snapshot());assert.equal(reloaded.run('profiles.length'),1);assert.equal(reloaded.run('state.crystals'),deleting==='legacy'?60:35);
}
});

test('deleting the final profile creates a fresh explorer without restoring legacy saves',()=>{
const g=game({solved:[0],upgrades:['cottage'],crystals:50,anchor:true});
g.node('#deleteProfile').onclick();assert.match(g.node('#profileActionDescription').textContent,/fresh Explorer/);g.node('#confirmProfileAction').onclick();
assert.equal(g.run('profiles.length'),1);assert.equal(g.run('currentProfile().name'),'Explorer');assert.equal(g.run('state.crystals'),0);assert.equal(g.run('state.beachPass'),false);
g.run('update();save()');const reloaded=game(null,g.snapshot());assert.equal(reloaded.run('profileId'),g.run('profileId'));assert.equal(reloaded.run('state.solved.length'),0);
});

test('profile management cancels safely, binds confirmation to the selected player, and waits for ferry arrival',()=>{
const g=game({solved:[0],upgrades:[],crystals:50});
for(const action of ['resetProfile','deleteProfile']){
const before=g.snapshot();g.node('#'+action).onclick();g.node('#cancelProfileAction').onclick();g.node('#confirmProfileAction').onclick();assert.deepEqual(g.snapshot(),before);assert.equal(g.run('state.crystals'),50);
}
g.node('#deleteProfile').onclick();g.node('#profileName').value='Friend';g.run('createProfile()');g.node('#confirmProfileAction').onclick();assert.equal(g.run('profiles.length'),2);
g.run('voyage={from:{x:230,y:176}}');g.node('#resetProfile').onclick();assert.equal(g.node('#profileActionConfirm').open,false);assert.match(g.node('#profileFeedback').textContent,/after the ferry arrives/);
});

test('profile management reports storage failure without removing the active player',()=>{
const g=game({solved:[0],upgrades:[],crystals:50});g.run('localStorage.removeItem=()=>{throw new Error("Storage blocked")};');
g.node('#deleteProfile').onclick();g.node('#confirmProfileAction').onclick();assert.equal(g.run('profiles.length'),1);assert.equal(g.run('state.crystals'),50);assert.match(g.node('#profileFeedback').textContent,/could not be changed/);
});

test('profile management restores removed age saves if writing the profile list fails',()=>{
const g=game({solved:[0],upgrades:[],crystals:50});g.run('save();localStorage.setItem("skyseed-v1-9-10",JSON.stringify({solved:[1],upgrades:[],crystals:20}));const originalSet=localStorage.setItem;let failOnce=true;localStorage.setItem=(key,value)=>{if(key===PROFILE_KEY&&failOnce){failOnce=false;throw new Error("Storage full");}return originalSet(key,value);};');
const before=g.snapshot();g.node('#resetProfile').onclick();g.node('#confirmProfileAction').onclick();assert.deepEqual(g.snapshot(),before);assert.equal(g.run('state.crystals'),50);assert.match(g.node('#profileFeedback').textContent,/could not be changed/);
});

test('boat banking follows turning force, reverses sides, and settles after steering',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=game();g.run(`boating=true;activeVessel='${vessel}';state.ferryRemaining=FERRY_RIDE_DURATION;resetBoatMotion();boatMotion.velocity=140;boatMotion.turnRate=1;for(let i=0;i<50;i++)advanceBoatMotion(20)`);
const right=g.run('boatMotion.roll');assert.ok(right>.1&&right<.5);
g.run('boatMotion.turnRate=-1;for(let i=0;i<100;i++)advanceBoatMotion(20)');
assert.ok(Math.abs(g.run('boatMotion.roll')+right)<.002);
g.run('boatMotion.turnRate=0;for(let i=0;i<150;i++)advanceBoatMotion(20)');
assert.ok(Math.abs(g.run('boatMotion.roll'))<.0001);
g.run('boatMotion.velocity=0;boatMotion.turnRate=1;for(let i=0;i<100;i++)advanceBoatMotion(20)');
assert.ok(Math.abs(g.run('boatMotion.roll'))<.0001);
assert.ok(g.run(`boatRollTarget('${vessel}',140,1)>boatRollTarget('${vessel}',20,1)`));
assert.equal(g.run(`boatRollTarget('${vessel}',-140,1)`),g.run(`-boatRollTarget('${vessel}',140,1)`));
g.run('resetBoatMotion()');assert.equal(g.run('boatMotion.roll'),0);assert.equal(g.run('boatMotion.rollVelocity'),0);
}
});

test('seated boat riders follow the full hull bank through steering reversals',()=>{
const g=game();
g.run(`let riderLimbs=[];
characterLimb=(points,color)=>riderLimbs.push({points,color});boating=true;`);
for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5])for(const roll of [-.48,0,.48])for(const turn of [-1,1]){
g.run(`riderLimbs=[];boatMotion.turnRate=${turn};boatMotion.steering=${turn}*.5;drawSeatedBoatRider(100,200,${heading},${roll});`);
const limbs=JSON.parse(g.run('JSON.stringify(riderLimbs)'));
const project=(along,across,height)=>{
const c=Math.cos(heading),s=Math.sin(heading),cr=Math.cos(roll),sr=Math.sin(roll);
const side=across*cr+height/.85*sr,z=height/.85*cr-across*sr+Math.sin(roll)**2*26;
return [100+c*along-s*side,200+s*along+c*side-z*.85];
};
const near=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-9));
for(const [index,leg] of [[1,-1],[3,1]]){
const expected=[project(0,leg*2,0),project(4,leg*2,-1),project(5,leg*2,-4)];
limbs[index].points.forEach((point,i)=>near(point,expected[i]));
}
const arms=limbs.filter(l=>l.color==='#e4bd88'&&l.points.length===3);
assert.equal(arms.length,2);
const farSide=Math.cos(heading)>=0?-1:1;
for(const [i,side] of [[0,farSide],[1,-farSide]]){
near(arms[i].points[0],project(.6,side*3.4,5.7));
near(arms[i].points[1],project(3.2,side*3.2,2.7));
const angle=(side<0?Math.PI*.75:Math.PI*.25)+turn*.15;
near(arms[i].points[2],project(5.5+Math.sin(angle)*1.2,Math.cos(angle)*3.5,5+Math.sin(angle)*2.8));
}
const mount=limbs.find(l=>l.color==='#52676c');
near(mount.points[0],project(7,0,-1));near(mount.points[1],project(5.5,0,5));
}
});

test('boat rider heads retain their size and shape while following the banked neckline',()=>{
const g=game();
g.run(`let headMatrix=[1,0,0,1,0,0],headStack=[],heads=[];
const headMultiply=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=headMatrix;headMatrix=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
ctx.save=()=>headStack.push(headMatrix.slice());ctx.restore=()=>{headMatrix=headStack.pop();};
ctx.transform=headMultiply;ctx.translate=(x,y)=>headMultiply(1,0,0,1,x,y);
ctx.scale=(x,y)=>headMultiply(x,0,0,y,0,0);
ctx.rotate=a=>headMultiply(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0);
drawBoatDriverFace=(x,y)=>heads.push({matrix:headMatrix.slice(),x,y});`);
for(const characterType of ['boy','girl'])for(let i=0;i<8;i++)for(const roll of [-.48,0,.48]){
const heading=i*Math.PI/4;
g.run(`heads=[];currentProfile().character='${characterType}';drawSeatedBoatRider(100,200,${heading},${roll});`);
const heads=JSON.parse(g.run('JSON.stringify(heads)'));
assert.equal(heads.length,1,'each rider draws one head');
const {matrix:[a,b,c,d,e,f],x,y}=heads[0];
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9);
near(a*a+b*b,1);near(c*c+d*d,1);near(a*c+b*d,0);
const vx=Math.sin(heading)*Math.sin(roll)/.85,vy=Math.cos(roll)-Math.cos(heading)*Math.sin(roll)/.85,length=Math.hypot(vx,vy);
near(a*x+c*y+e,100-8*vx-3.8*vx/length);
near(b*x+d*y+f,200-Math.sin(roll)**2*26*.85-8*vy-3.8*vy/length);
assert.equal(g.run('headStack.length'),0);
}
});

test('ferry cabin occludes the aft driver and parked wheel when the bow faces down',()=>{
const g=game();
g.run("let ferryLayers=[];drawFerryCabin=()=>ferryLayers.push('cabin');drawSeatedBoatRider=()=>ferryLayers.push('driver');drawBoatSteeringWheel=()=>ferryLayers.push('wheel');activeVessel='ferry';player.x=1100;player.y=1400;boatPosition={x:1100,y:1400};");
for(const active of [true,false])for(const roll of [-.22,0,.22])for(let i=0;i<8;i++){
const heading=i*Math.PI/4;
g.run(`ferryLayers=[];boating=${active};boatMotion.heading=${heading};boatMotion.roll=${roll};boatMotion.waveHeight=20;ferryArt(1100,1400);`);
const occupant=active?'driver':'wheel';
assert.equal(g.run('ferryLayers.join(",")'),Math.sin(heading)>0?`${occupant},cabin`:`cabin,${occupant}`,`heading ${heading}, roll ${roll}, active ${active}`);
}
});

test('map ferry keeps the bow rail behind the cabin when heading north and in front heading south',()=>{
const g=game();
g.run(`const rails=[];
characterLimb=(points,color)=>{if(color==='#fff8db')rails.push(points)};`);
for(const direction of [-1,1])for(const roll of [-.22,0,.22]){
const counts=g.run(`(()=>{
  const heading=${direction}*Math.PI/2,roll=${roll};
  const tip=boatHullProjection(heading,roll)(36,0,7);
  const bowRails=front=>{
    rails.length=0;drawFerryRails(0,0,heading,roll,front);
    return rails.filter(([,end])=>Math.hypot(end[0]-tip[0],end[1]-tip[1])<1e-6).length;
  };
  return [bowRails(true),bowRails(false)];
})()`);
assert.deepEqual([...counts],direction===1?[2,0]:[0,2]);
}
});

test('covered cabin corners follow hull heading, bank, and elevation at every viewing angle',()=>{
const g=game();g.run("let cabinFaces=[];polygon=(points,color)=>cabinFaces.push({points,color});");
for(let i=0;i<8;i++)for(const roll of [-.22,0,.22]){
const heading=i*Math.PI/4;
g.run(`cabinFaces=[];drawFerryCabin(100,200,${heading},${roll});`);
const faces=JSON.parse(g.run('JSON.stringify(cabinFaces)'));
const roof=faces.filter(f=>f.color==='#bc7056').at(-1);
assert.ok(roof,'roof top remains visible');
const expected=[[-6,-12],[26,-12],[26,12],[-6,12]].map(([along,across])=>{
const side=across*Math.cos(roll)+28*Math.sin(roll);
const z=28*Math.cos(roll)-across*Math.sin(roll)+Math.sin(roll)**2*26;
return [100+Math.cos(heading)*along-Math.sin(heading)*side,200+Math.sin(heading)*along+Math.cos(heading)*side-z*.85];
});
roof.points.forEach((p,j)=>p.forEach((v,k)=>assert.ok(Math.abs(v-expected[j][k])<1e-9)));
assert.ok(faces.some(f=>f.color==='#7bb8bc'),'visible walls have windows');
assert.ok(faces.every(f=>f.points.every(p=>p.every(Number.isFinite))));
}
});

test('map ferry shows freeboard at rest and exposes more hull on the raised side of a turn',()=>{
const g=game();
g.run(`function hullArea(heading,roll){
  let area=0;
  polygon=points=>{
    area+=points.reduce((sum,[x,y],i)=>{
      const [u,v]=points[(i+1)%points.length];
      return sum+x*v-y*u;
    },0)/2;
  };
  beginBoatHull(0,0,heading,'ferry',roll);ctx.restore();
  return area;
}`);
for(const direction of [-1,1]){
const [low,level,raised]=g.run(`[.22,0,-.22].map(r=>hullArea(${direction===1?0:Math.PI},r*${direction}))`);
assert.ok(low>0&&level>300&&low<level&&raised>level*1.4);
}
assert.ok(g.run(`hullArea(Math.PI/2,0)>0&&hullArea(-Math.PI/2,0)>0`));
});

test('boat V hull facets reveal different bottom surfaces with bank and viewing angle',()=>{
const g=game();g.run("let hullFaces=[];polygon=(points,color)=>hullFaces.push({points,color});");
const bottomArea=(heading,roll)=>g.run(`hullFaces=[];beginBoatHull(0,0,${heading},'speedboat',${roll});ctx.restore();hullFaces.filter(f=>['#c2cead','#8eafa4'].includes(f.color)).reduce((total,f)=>total+Math.abs(f.points.reduce((sum,p,i)=>{const q=f.points[(i+1)%f.points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2,0)`);
assert.equal(bottomArea(0,0),0);
assert.ok(bottomArea(0,-.48)>5);
assert.equal(bottomArea(0,.48),0);
assert.ok(bottomArea(Math.PI,.48)>5);
for(const heading of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const roll of [-.48,0,.48]){
bottomArea(heading,roll);assert.equal(g.run('hullFaces.every(f=>f.points.every(p=>p.every(Number.isFinite)))'),true);
}
g.run("boating=true;activeVessel='speedboat';boatMotion.roll=.4;draw();activeVessel='fishing';draw();activeVessel='ferry';draw()");
});

test('speedboat glass and tow tower bank with the hull and pass the rider on opposite sides',()=>{
const g=game();
g.run(`let layers=[],mount;
drawSeatedBoatRider=()=>layers.push('rider');
drawSpeedboatWindscreen=point=>{layers.push('glass');mount=point(5,0,2)};
drawTowTower=point=>{layers.push('tower');mount=point(-9,8,19)};
activeVessel='speedboat';boating=true;wakeboardBoatTrip={};`);
for(const heading of [-Math.PI/2,-.6,.6,Math.PI/2])for(const roll of [-.35,.35]){
g.run(`boatMotion.heading=${heading};boatMotion.roll=wakeboardBoatTrip.roll=${roll};layers=[];speedboatArt(100,200)`);
assert.equal(g.run('layers.join()'),heading<0?'glass,rider':'rider,glass');
assert.ok(g.run('mount.every((v,i)=>Math.abs(v-[100,200][i]-boatHullProjection(boatMotion.heading,boatMotion.roll)(5,0,2)[i])<1e-8)'));
g.run('layers=[];drawWakeboardBoat(100,200,boatMotion.heading,true)');
assert.equal(g.run('layers.join()'),heading<0?'rider,tower':'tower,rider');
assert.ok(g.run('mount.every((v,i)=>Math.abs(v-[100,200][i]-boatHullProjection(boatMotion.heading,boatMotion.roll)(-9,8,17+towDeckHeight(-9,0))[i])<1e-8)'));
}
});

test('tow boat banks through its course and preserves roll when its rider releases',()=>{
const g=game();g.run(`state.wakeboard=true;visitWatersportsDock();startWakeboarding();
const courseTurn=WAKEBOARD_COURSE.points.find(p=>p.distance>WAKEBOARD_COURSE.loopStart&&p.heading<-.5);
Object.assign(wakeboardRide,{boat:{x:courseTurn.x,y:courseTurn.y},courseDistance:courseTurn.distance,heading:courseTurn.heading,velocity:140,rider:initialWakeboardRider(courseTurn,courseTurn.heading)});
advanceWakeboarding(160)`);
const roll=g.run('wakeboardRide.roll');
assert.ok(Math.abs(roll)>0);
g.run('finishWakeboarding()');
assert.equal(g.run('wakeboardBoatTrip.roll'),roll);
g.run('advanceReturningWakeboardBoat(500);drawWatersports()');
assert.ok(Number.isFinite(g.run('wakeboardBoatTrip.roll')));
});

// Rendering resolution must not change the world coordinates used for movement and taps.
test('high-density character rendering scales backing pixels without changing the viewport',()=>{
const g=game();
for(const [width,height] of [[1280,800],[390,844]]){
g.run(`window.innerWidth=${width};window.innerHeight=${height};window.devicePixelRatio=1;resizeMap()`);
const viewport=g.run('JSON.stringify([WORLD.viewWidth,WORLD.viewHeight])');
for(const density of [2,3,4]){
g.run(`window.devicePixelRatio=${density};resizeMap()`);
assert.equal(g.run('canvas.width'),width*Math.min(density,3));
assert.equal(g.run('canvas.height'),height*Math.min(density,3));
assert.equal(g.run('JSON.stringify([WORLD.viewWidth,WORLD.viewHeight])'),viewport);
}
}
});

test('fishing hands follow mirrored casts and detailed poses replace the ordinary occupant',()=>{
const g=game();
for(const characterType of ['boy','girl'])for(const vessel of ['shore','ferry','fishing','speedboat']){
g.run(`currentProfile().character='${characterType}';boating=${vessel!='shore'};activeVessel='${vessel==='shore'?'fishing':vessel}';fishingActive=true;pendingCast=null;hookedFish=null;player.x=600;player.y=350;`);
for(const side of [-1,1]){
g.run(`fishingAim={x:fishingAngler().x+${side*120},y:fishingAngler().y-9};pendingCast={...fishingAim,elapsed:0,origin:{x:fishingAngler().x+4,y:fishingAngler().y-9}}`);
const poses=[0,100,198,400,900].map(elapsed=>g.run(`fishingCastPose({...pendingCast,elapsed:${elapsed}})`));
assert.equal(new Set(poses.map(p=>JSON.stringify(p.hand))).size,5);
assert.ok(poses[0].tip.y<poses[0].hand.y,'backswing lifts the rod on either side');
for(const pose of poses)assert.ok(Math.abs(Math.hypot(pose.tip.x-pose.hand.x,pose.tip.y-pose.hand.y)-25)<1e-9);
const before=g.run('JSON.stringify([pendingCast,fishingTime,player.facing])');
g.run(`var ordinaryCharacter=character,detailedAngler=drawFishingAngler,ordinaryDraws=0,anglerDraws=0;character=(...args)=>{if(!args[2])ordinaryDraws++;ordinaryCharacter(...args)};drawFishingAngler=(...args)=>{anglerDraws++;detailedAngler(...args)};draw();character=ordinaryCharacter;drawFishingAngler=detailedAngler;`);
assert.equal(g.run('ordinaryDraws'),0);assert.equal(g.run('anglerDraws'),1);
assert.equal(g.run('JSON.stringify([pendingCast,fishingTime,player.facing])'),before);
g.run(`pendingCast=null;hookedFish={fish:fishingTargets()[0],from:{x:fishingAngler().x+${side*120},y:380},elapsed:120,idle:120,lastPull:0,target:1/6,progress:.1};draw();`);
assert.equal(g.run('Number.isFinite(hookedFishingPose().hand.y)'),true);
}
}
});

test('swimming flutter bends knees without stretching limbs and carries splash points with the toes',()=>{
const g=game();
let kneeMotion=0,ankleMotion=0;
for(const onBoard of [false,true])for(const side of [-1,1])for(const effort of [0,.2,1]){
let previous;
for(let step=0;step<24;step++){
const phase=step*Math.PI/12;
const pose=g.run(`swimmingLegPose(${phase},${effort},${side},${onBoard})`);
assert.ok(Math.abs(Math.hypot(pose.knee.x-pose.hip.x,pose.knee.y-pose.hip.y,pose.knee.z-pose.hip.z)-6.3)<1e-9);
assert.ok(Math.abs(Math.hypot(pose.ankle.x-pose.knee.x,pose.ankle.y-pose.knee.y,pose.ankle.z-pose.knee.z)-5.8)<1e-9);
assert.ok(pose.toe.x<pose.ankle.x,'toes point back along the swimming direction');
for(const joint of ['knee','ankle','toe'])assert.equal(pose[joint].y,pose.hip.y,'flutter never splays the leg sideways');
const projected=g.run(`projectSwimmingLeg(swimmingLegPose(${phase},${effort},${side},${onBoard}))`);
for(const joint of ['knee','ankle','toe'])assert.equal(projected[joint].y,pose.hip.y,'projected kick stays behind the hip');
if(previous){kneeMotion+=Math.hypot(pose.knee.x-previous.knee.x,pose.knee.y-previous.knee.y);ankleMotion+=Math.hypot(pose.ankle.x-previous.ankle.x,pose.ankle.y-previous.ankle.y);}
previous=pose;
}
}
assert.ok(kneeMotion>0);assert.ok(ankleMotion>kneeMotion,'ankles follow the knee and add their own recovery motion');
g.run(`var originalKickSplash=drawSwimKickSplash,splashPoints=[];drawSwimKickSplash=(...args)=>splashPoints.push(args);swimMotion.phase=.7;swimMotion.effort=1;drawSwimmingCharacter(0,0);drawSwimKickSplash=originalKickSplash;`);
assert.equal(g.run('splashPoints.length'),2);
for(const [index,side] of [[0,-1],[1,1]]){
const leg=g.run(`projectSwimmingLeg(swimmingLegPose(swimMotion.phase,swimMotion.effort,${side}))`);
assert.equal(g.run(`splashPoints[${index}][0]`),leg.toe.x);
assert.equal(g.run(`splashPoints[${index}][1]`),leg.toe.y);
assert.equal(g.run(`splashPoints[${index}][3]`),leg.cycle);
}
});

test('swimming alternates six downbeats with a shorter raised leg and a trailing foot',()=>{
const g=game();
for(let beat=0;beat<6;beat++){
const side=beat%2?-1:1;
const legAt=(offset,which=side)=>g.run(`projectSwimmingLeg(swimmingLegPose(${(beat+offset)*Math.PI/3},1,${which}))`);
const raised=legAt(-.5),submerged=legAt(-.5,-side);
assert.ok(raised.toe.z>0&&submerged.toe.z<0);
assert.ok(raised.toe.x>submerged.toe.x+2,'the raised foot appears closer to its hip');
assert.ok(legAt(-.4).knee.z<raised.knee.z&&legAt(-.4).toe.z>raised.toe.z,'knee leads the foot down');
assert.ok(legAt(-.05).toe.z>0&&legAt(.05).toe.z<0,'the foot enters the water on the beat');
}
});

function assertCompactShoreLegs(pose){
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(let leg=0;leg<2;leg++){
const hip=pose['hip'+leg],knee=pose['knee'+leg],foot=pose['foot'+leg];
assert.ok(distance(hip,knee)+distance(knee,foot)<6.5,'shore legs retain compact explorer proportions');
}
}

test('shore poses hold the edge during the pull and join tumble to recovery without a pose jump',()=>{
const g=game();
g.run('var renderShoreExplorer=drawShoreExplorer,capturedShorePose,capturedGrips;drawShoreExplorer=(pose,normal,shake,grips,gear)=>{capturedShorePose=pose;capturedGrips=grips;renderShoreExplorer(pose,normal,shake,grips,gear)}');
for(const characterType of ['boy','girl'])for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
g.run(`currentProfile().character='${characterType}';player.x=300;player.y=300;var shoreNormal={x:Math.cos(${heading}),y:Math.sin(${heading})};shoreClimb={elapsed:0,normal:shoreNormal,from:{x:300-shoreNormal.x*14,y:300-shoreNormal.y*14},edge:{x:300,y:300},to:{x:300+shoreNormal.x*8,y:300+shoreNormal.y*8}};`);
for(const t of [.3,.45,.6]){
g.run(`shoreClimb.elapsed=${t*650};drawShoreClimb()`);
for(let i=0;i<2;i++){
const side=i?1:-1,hand=g.run(`capturedGrips[${i}]`);
assert.ok(Math.abs(hand[0]-(300-Math.sin(heading)*side*3))<1e-9);
assert.ok(Math.abs(hand[1]-(300+Math.cos(heading)*side*3))<1e-9);
}
}
g.run('shoreClimb=null;shoreRecovery=null');
for(const elapsed of [0,110,200,240,280]){
g.run(`drawFastShoreTumble({elapsed:${elapsed},duration:280},${heading})`);
assertCompactShoreLegs(g.run('capturedShorePose'));
}
const landing=JSON.parse(g.run('JSON.stringify(capturedShorePose)'));
g.run(`shoreRecovery={elapsed:0,heading:${heading}};drawShoreRecovery()`);
const recovery=JSON.parse(g.run('JSON.stringify(capturedShorePose)'));
for(const key of Object.keys(landing))for(let i=0;i<3;i++)assert.ok(Math.abs(landing[key][i]-recovery[key][i])<1e-9);
const before=g.run('JSON.stringify([player,shoreRecovery])');
g.run('for(let i=0;i<5;i++)drawShoreRecovery()');assert.equal(g.run('JSON.stringify([player,shoreRecovery])'),before);
for(const elapsed of [1000,1200,1450,1570,1740,1899]){
g.run(`shoreRecovery.elapsed=${elapsed};drawShoreRecovery()`);
assert.equal(g.run('Object.values(capturedShorePose).flat().every(Number.isFinite)'),true);
assertCompactShoreLegs(g.run('capturedShorePose'));
}
}
});

test('side walking bends elbows forward and counter-swings the arm against the near leg',()=>{
const g=game();
for(const characterType of ['boy','girl'])for(const facing of ['left','right']){
g.run(`currentProfile().character='${characterType}';player.facing='${facing}';player.x=0;player.y=0;walkMotion.x=0;walkMotion.y=0;walkMotion.moving=true;var originalWalkingLimb=characterLimb,limbCalls=[];characterLimb=(points,color,width)=>{limbCalls.push({points,color});originalWalkingLimb(points,color,width)};walkMotion.phase=0;character(0,0);characterLimb=originalWalkingLimb;`);
const rest=g.run('limbCalls.find(c=>c.color==="#e4bd88").points');
assert.ok(rest[1][0]>rest[0][0],'elbow bends toward the face');
assert.ok(rest[2][0]>rest[0][0],'resting hand sits ahead of the shoulder');
g.run('limbCalls=[];characterLimb=(points,color,width)=>{limbCalls.push({points,color});originalWalkingLimb(points,color,width)};walkMotion.phase=Math.PI/2;character(0,0);characterLimb=originalWalkingLimb;');
const arm=g.run('limbCalls.find(c=>c.color==="#e4bd88").points'),leg=g.run('limbCalls.find(c=>c.color==="#49656a").points');
assert.ok(arm[2][0]<rest[2][0]);assert.ok(leg[2][0]>leg[0][0]);
}
});

test('shore climbs keep both arms in reach while the hands hold the bank',()=>{
const g=game();
g.run(`const drawClimbLimb=characterLimb,climbArms=[];
characterLimb=(points,color,width)=>{
if(points.length===3&&(color==='#e4bd88'||color==='#c99e78'))climbArms.push(points);
drawClimbLimb(points,color,width);
}`);
for(const distance of [1,12])for(let direction=0;direction<8;direction++){
g.run(`var normal={x:Math.cos(${direction}*Math.PI/4),y:Math.sin(${direction}*Math.PI/4)};
player.x=300-normal.x*${distance};player.y=300-normal.y*${distance};
shoreClimb={normal,elapsed:0,from:{x:player.x,y:player.y},edge:{x:300,y:300},to:{x:300+normal.x*8,y:300+normal.y*8}}`);
for(let elapsed=0;elapsed<650;elapsed+=10){
// The last frames also draw the walking sprite as the climb fades out.
const arms=g.run(`climbArms.length=0;if(${elapsed})advanceSwimming(10);drawShoreClimb();climbArms.slice(0,2)`);
assert.equal(arms.length,2);
for(const [i,[shoulder,elbow,hand]] of arms.entries()){
for(const joint of [shoulder,hand])assert.ok(Math.hypot(joint[0]-elbow[0],joint[1]-elbow[1])<=3.51,
`arm ${i} stretched at ${elapsed} ms, direction ${direction}, distance ${distance}`);
if(elapsed>=150&&elapsed<=390){
const side=i?1:-1;
assert.ok(Math.abs(hand[0]-(300-Math.sin(direction*Math.PI/4)*side*3))<1e-9);
assert.ok(Math.abs(hand[1]-(300+Math.cos(direction*Math.PI/4)*side*3))<1e-9);
}
}
}
}
});

test('shore climbing plants one knee before the trailing leg comes onto land',()=>{
const g=game();
g.run('var originalClimbRenderer=drawShoreExplorer,climbPose;drawShoreExplorer=(pose,...args)=>{climbPose=pose;originalClimbRenderer(pose,...args)}');
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
g.run(`player.x=300;player.y=300;var climbNormal={x:Math.cos(${heading}),y:Math.sin(${heading})};shoreClimb={normal:climbNormal,from:{x:300-climbNormal.x*14,y:300-climbNormal.y*14},edge:{x:300,y:300},to:{x:300,y:300},elapsed:.46*650};drawShoreClimb()`);
assert.ok(g.run('climbPose.knee1[0]>climbPose.hip[0]'),'leading knee comes forward onto the bank');
assert.ok(g.run('climbPose.knee1[2]>climbPose.hip[2]'),'leading knee lifts before planting');
assert.ok(g.run('climbPose.foot0[0]<climbPose.hip[0]-4'),'trailing leg stays extended');
assert.ok(g.run('climbPose.foot0[2]<0'),'trailing foot remains in the water');
g.run('shoreClimb.elapsed=.64*650;drawShoreClimb()');
assert.equal(g.run('climbPose.foot1[2]'),0,'leading foot plants on the bank');
const trailing=g.run('climbPose.foot0[0]');
g.run('shoreClimb.elapsed=.82*650;drawShoreClimb()');
assert.ok(g.run('climbPose.foot0[0]')>trailing,'trailing leg comes through after the leading foot plants');
assert.ok(g.run('climbPose.foot0[2]')>0);
for(let frame=0;frame<=30;frame++){
g.run(`shoreClimb.elapsed=${frame/30*650};drawShoreClimb()`);
assertCompactShoreLegs(g.run('climbPose'));
}
}
});

test('detailed water entries tuck and extend, meet the splash surface, and submerge without changing state while drawing',()=>{
const g=game();
const dive=g.run("airborneExplorerPose('dive',1)");
assert.ok(dive.hand0[2]>dive.head[2]+10,'hands lead the straight dive');
assert.ok(Math.abs(dive.hand0[1]-dive.hand1[1])<2,'hands join for a narrow entry');
const tuck=g.run("airborneExplorerPose('roll',1)");
assert.ok(tuck.knee0[2]>tuck.hip[2],'tucked knee draws toward the chest');
for(const style of ['dive','roll','backflip'])for(let frame=0;frame<=30;frame++){
const pose=g.run(`airborneExplorerPose('${style}',${frame/30})`);
for(let leg=0;leg<2;leg++){
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
assert.ok(distance(pose['hip'+leg],pose['knee'+leg])+distance(pose['knee'+leg],pose['foot'+leg])<6.5,'airborne legs retain compact explorer proportions while extending and tucking');
}
}

for(const characterType of ['boy','girl'])for(const style of ['dive','roll','backflip'])for(const [facing,dx,dy] of [['right',-30,0],['left',30,0],['up',0,30],['down',0,-30]]){
g.run(`currentProfile().character='${characterType}';player.x=600;player.y=350;player.facing='${facing}';diveAnimation={elapsed:0,style:'${style}',from:{x:600+${dx},y:350+${dy}},to:{x:600,y:350}}`);
let previousSink=-Infinity;
for(const elapsed of [0,80,220,433,434,500,560,614]){
const frame=g.run(`waterEntryFrame({...diveAnimation,elapsed:${elapsed}})`);
assert.equal(Object.values(frame.pose).flat().every(Number.isFinite),true);
if(elapsed<434)assert.ok(frame.y+frame.bottom<=350+1e-9,'airborne silhouette stays on or above the contact surface');
if(elapsed===434)assert.ok(Math.abs(frame.y+frame.bottom-350)<1e-9,'first contact matches the impact splash');
if(elapsed>=434){assert.ok(frame.y>=previousSink,'entry continues down through the waterline');previousSink=frame.y;}
if(elapsed===614)assert.ok(frame.y+frame.top>350,'the airborne body has fully submerged before resurfacing');
}
g.run('diveAnimation.elapsed=300');const before=g.run('JSON.stringify([player,diveAnimation,swimMotion])');
g.run('drawWaterEntry();drawWaterEntry()');assert.equal(g.run('JSON.stringify([player,diveAnimation,swimMotion])'),before);
}
});

test('dock jumps follow facing, clear the deck, and choose an unobstructed side when land blocks ahead',()=>{
const g=game();
g.run(`crossings.splice(0);piers.splice(0,piers.length,{x:100,y:90,w:18,h:90,dock:{x:109,y:90}});islandPolys.splice(0,islandPolys.length,[[50,0],[170,0],[170,100],[50,100]]);boatObstacles=()=>[];player.x=109;player.y=145;`);
for(const [facing,dx,dy] of [['down',0,1],['right',1,0],['left',-1,0]]){
g.run(`player.facing='${facing}'`);const to=g.run('shoreDiveTarget()');assert.ok(to);
assert.ok((to.x-109)*dx+(to.y-145)*dy>=32);
assert.equal((to.x-109)*dy-(to.y-145)*dx,0,'jump follows facing exactly');
for(let i=0;i<8;i++)assert.equal(g.run(`openSea(${to.x+Math.cos(i*Math.PI/4)*8},${to.y+Math.sin(i*Math.PI/4)*8})`),true,'landing clears the deck and land');
}
g.run("player.facing='up';boatObstacles=()=>[[[65,125],[99,125],[99,165],[65,165]]]");
const right=g.run('shoreDiveTarget()');assert.ok(right.x>109);assert.equal(right.y,145,'blocked left side sends the jumper right');
g.run('boatObstacles=()=>[[[119,125],[155,125],[155,165],[119,165]]]');
const left=g.run('shoreDiveTarget()');assert.ok(left.x<109);assert.equal(left.y,145,'blocked right side sends the jumper left');
g.run('diveFromIsland()');assert.equal(g.run('player.facing'),'left');assert.equal(g.run('diveAnimation.to.x'),left.x);
g.run('advanceSwimming(434)');assert.equal(g.run('player.x'),left.x);assert.equal(g.run('player.y'),left.y);assert.equal(g.run('!!waterEntrySplash'),true);
g.run(`swimming=false;diveAnimation=null;player.x=109;player.y=145;player.facing='up';boatObstacles=()=>[[[65,125],[99,125],[99,165],[65,165]],[[119,125],[155,125],[155,165],[119,165]]]`);
assert.equal(g.run('shoreDiveTarget()'),null);g.run('diveFromIsland()');assert.equal(g.run('swimming'),false);
});

test('dock jump draws above timber while airborne and below timber after water contact',()=>{
const g=game();
g.run(`swimming=true;player.x=600;player.y=350;diveAnimation={elapsed:100,from:{x:580,y:350},to:{x:610,y:350},style:'dive'};var entryLayers=[],realRaisedTimber=drawRaisedTimber,realEntryDrawing=drawWaterEntry;drawRaisedTimber=(...args)=>{entryLayers.push('deck');realRaisedTimber(...args)};drawWaterEntry=()=>{entryLayers.push('entry');realEntryDrawing()};draw()`);
assert.ok(g.run("entryLayers.indexOf('entry')>entryLayers.lastIndexOf('deck')"));
g.run('diveAnimation.elapsed=450;entryLayers=[];draw()');
assert.ok(g.run("entryLayers.indexOf('entry')<entryLayers.indexOf('deck')"));
assert.equal(g.run("entryLayers.filter(layer=>layer==='entry').length"),1);
});

test('gear removal reaches the head, pushes up, then releases from the hand independently of walking',()=>{
const g=game();
for(const characterType of ['boy','girl'])for(const facing of ['down','up','left','right'])for(const prone of [false,true]){
g.run(`currentProfile().character='${characterType}';player.x=600;player.y=350;player.facing='${facing}';shoreRecovery=${prone?'{elapsed:0,heading:0}':'null'};goggleToss={elapsed:0,from:{x:600,y:334},to:{x:570,y:380},owner:profileId,armSide:-1}`);
const contact=g.run('goggleRemovalPose(goggleToss,100)'),lift=g.run('goggleRemovalPose(goggleToss,180)');
assert.equal(contact.hand[1],contact.head[1],'hand reaches the strap at head height');
assert.equal(contact.gear.x,contact.head[0]);assert.equal(contact.gear.y,contact.head[1]);
assert.ok(lift.gear.y<lift.head[1]-4,'gear is pushed up off the head');
assert.equal(lift.hand[1],lift.gear.y,'gear stays in the hand during removal');
g.run('advanceGoggleToss(280)');const release=g.run('JSON.stringify(goggleToss.releaseFrom)');
assert.ok(g.run('Number.isFinite(goggleToss.releaseFrom.x)&&Number.isFinite(goggleToss.releaseFrom.y)'));
g.run('player.x+=3;player.y+=2;advanceGoggleToss(80)');assert.equal(g.run('JSON.stringify(goggleToss.releaseFrom)'),release);
const before=g.run('JSON.stringify([player,goggleToss])');g.run('drawGoggleToss();drawGoggleToss()');assert.equal(g.run('JSON.stringify([player,goggleToss])'),before);
g.run('advanceGoggleToss(100)');assert.equal(g.run('goggleArmActive()'),false,'ordinary arm returns after follow-through');
}
});

function watersportsCallGame(){
const g=game();g.run("state.wakeboard=true;state.waterskis=true;visitWatersportsDock();startWakeboarding();advanceWakeboarding(4000);releaseWakeboardBoat(wakeboardRide);wakeboardRide=null;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;updateWaterControls();");return g;
}
test('watersports dock offers a call command while the empty boat is away and restores both ride choices',()=>{
for(const input of ['button','keyboard','interact']){
const g=watersportsCallGame();
assert.equal(g.node('#mapWatersportsCall').hidden,false);
assert.equal(g.node('#mapWakeboardStart').hidden,true);
g.run('const callResources=JSON.stringify([state.crystals,currentProfile().power,boatMotion]);');
if(input==='button')g.node('#mapWatersportsCall').onclick();
else if(input==='keyboard')g.run('window.listeners.keydown.find(l=>!l.capture).handler({key:"e",repeat:false,target:{tagName:"BUTTON"},preventDefault(){}})');
else g.run('near=101;interact()');
assert.equal(g.run('wakeboardBoatTrip'),null,input);
assert.equal(g.run('wakeboardDockHeading'),Math.PI*1.5);
assert.equal(g.run('wakeboardRide'),null,'calling does not start a ride');
assert.equal(g.run('JSON.stringify([state.crystals,currentProfile().power,boatMotion])'),g.run('callResources'));
assert.equal(g.node('#mapWatersportsCall').hidden,true);
assert.equal(g.node('#mapWakeboardStart').hidden,false);
assert.equal(g.node('#mapWaterskisStart').hidden,false);
g.run("startWakeboarding('waterskis')");assert.equal(g.run('wakeboardRide.equipment'),'waterskis');
}
});
test('watersports boat call respects location, dialogs, recovery, repairs, and berth collisions',()=>{
for(const setup of ['player.x=1000','swimming=true','wakeboardCrash={elapsed:0}',"boatRepairs.set('tow',{vessel:'tow',elapsed:0})",'ferryPosition={x:590,y:265};ferryHeading=Math.PI/2',"$('#challenge').showModal()"]){
const g=watersportsCallGame();g.run(`const tripBeforeCall=JSON.stringify(wakeboardBoatTrip);${setup};callWatersportsBoat();`);
assert.equal(g.run('JSON.stringify(wakeboardBoatTrip)'),g.run('tripBeforeCall'),setup);
}
const g=game();g.run('visitWatersportsDock();updateWaterControls();callWatersportsBoat()');
assert.equal(g.node('#mapWatersportsCall').hidden,true);assert.equal(g.run('wakeboardBoatTrip'),null);
});

test('tow boat accelerates gradually with shared propulsion and keeps its motion independent',()=>{
const g=game();g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding();const ownedMotionBefore=JSON.stringify(boatMotion);advanceWakeboarding(200)');
assert.ok(Math.abs(g.run('wakeboardRide.velocity')-13)<1e-8);
assert.ok(g.run('wakeboardRide.boat.x')<590);
assert.ok(g.run('590-wakeboardRide.boat.x')<3);
g.run('for(let i=0;i<150;i++)advanceWakeboarding(40);drawWakeboardWake();drawWatersports()');
assert.equal(g.run('!!wakeboardRide'),true);
assert.ok(g.run('wakeboardRide.velocity')<=g.run("boatTopSpeed(0,'tow')"));
assert.ok(g.run('wakeboardRide.bowWake.length')>0);
assert.ok(g.run('wakeboardRide.wake.length')>0);
assert.equal(g.run('JSON.stringify(boatMotion)'),g.run('ownedMotionBefore'));
// Identical physics speed changes apply without consulting the player's selected boat.
assert.equal(g.run("boatVelocityStep(0,1,.2,'tow')"),g.run("boatVelocityStep(0,1,.2,'fishing')"));
assert.equal(g.run("boatVelocityStep(100,0,.2,'tow')"),g.run("boatVelocityStep(100,0,.2,'fishing')"));
g.run('const bend=WAKEBOARD_COURSE.points.find(p=>p.speed<.12),slowing={courseDistance:bend.distance-24,velocity:140};advanceTowBoatSpeed(slowing,100)');
assert.ok(g.run('slowing.velocity')>=133&&g.run('slowing.velocity')<140);
});

test('loaded tow stern sits low and throws a wide wake without enlarging the rider trail',()=>{
const g=game();
g.run(`const towEdge=BOAT_WAKE_HULLS.tow.edge;
const full=towWakeLoad({velocity:140}),slow=towWakeLoad({velocity:25});
function trail(vessel,velocity,scale=1){
const m={velocity};
recordHullWake(m,{x:440,y:800},{x:500,y:800},0,vessel,0,0,scale,()=>true);
return m;
}
const fastTow=trail('tow',140),slowTow=trail('tow',25),boardTrail=trail('board',140,.45);`);
assert.ok(g.run('towEdge[0][0]-towEdge.at(-1)[0]>=60'));
assert.ok(g.run('towDeckHeight(-TOW_TRANSOM,full)<.5 && towDeckHeight(-TOW_TRANSOM,full)<towDeckHeight(-TOW_TRANSOM,slow)'));
assert.ok(g.run('towDeckHeight(TOW_BOW,full)>towDeckHeight(TOW_BOW,slow)+4'));
assert.ok(g.run('fastTow.bowWake[0].wakeSize>2*slowTow.bowWake[0].wakeSize'));
assert.ok(g.run('fastTow.wake[0].scale>2*slowTow.wake[0].scale'));
assert.equal(g.run('fastTow.wake.at(-1).x'),g.run('500-TOW_PROP'));
assert.ok(g.run('boardTrail.bowWake.every(w=>w.wakeSize===1&&!w.towLoad)&&boardTrail.wake.every(w=>w.scale===.45)'));
g.run('fastTow.velocity=0;ageBoatWake(fastTow,300);let faces=0;const face=drawTowWakeFace;drawTowWakeFace=(a,b)=>{faces++;face(a,b)};drawBoatWake(fastTow)');
assert.ok(g.run('faces>0'),'already emitted waves keep breaking when the boat slows down');
});

test('tow wake curls and breaks about a hull length behind the transom',()=>{
const g=game();
g.run(`for(const velocity of [90,115,150]){
 const motion={velocity};
 recordHullWake(motion,{x:0,y:0},{x:6,y:0},0,'tow',0,0,1,()=>true);
 for(const sample of motion.bowWake){
  const section=aft=>towWakeSection({...sample,age:1000*(sample.x-6+TOW_TRANSOM+aft)/velocity});
  if(section(0).curl||section(50).foam)throw Error('breaking at the hull');
  const lip=section(62);
  if(!(lip.curl>0&&lip.foam>0&&lip.foam<1&&section(80).foam===1))throw Error('misplaced lip');
 }
}`);
});

test('tow hull shares planing contact, wake spray, and fading samples through release and docking',()=>{
const g=game();g.run("const towSlow=boatHullWake('tow',{velocity:20}),towFast=boatHullWake('tow',{velocity:140});");
assert.ok(g.run('towFast.point(0)[0]')<g.run('towSlow.point(0)[0]'));
g.run("let towSamples={velocity:140,distance:0,steering:.2,wake:[],bowWake:[]};recordHullWake(towSamples,{x:440,y:800},{x:500,y:800},0,'tow');");
assert.equal(g.run('towSamples.wake.length'),10);
assert.equal(g.run('towSamples.bowWake.length'),20);
assert.equal(g.run('towSamples.wake.every(w=>w.y===800&&w.heading===.2)'),true);
assert.ok(g.run('towSamples.bowWake.every(w=>w.velocity===140&&w.speed>0)'));
g.run('let towSpray=0;ctx.stroke=()=>towSpray++;towSamples.bowWake.forEach(w=>w.age=100);drawBoatWake(towSamples)');
assert.ok(g.run('towSpray')>10);
g.run('state.wakeboard=true;visitWatersportsDock();startWakeboarding();for(let i=0;i<50;i++)advanceWakeboarding(40);const beforeRelease=wakeboardRide;releaseWakeboardBoat(beforeRelease);wakeboardRide=null');
assert.equal(g.run('wakeboardBoatTrip.velocity'),g.run('beforeRelease.velocity'));
assert.equal(g.run('JSON.stringify(wakeboardBoatTrip.bowWake)'),g.run('JSON.stringify(beforeRelease.bowWake)'));
g.run('const fixedSample={...wakeboardBoatTrip.bowWake[0]};advanceReturningWakeboardBoat(40)');
assert.equal(g.run('beforeRelease.bowWake[0].age'),g.run('fixedSample.age'));
assert.equal(g.run('wakeboardBoatTrip.bowWake[0].x'),g.run('fixedSample.x'));
assert.ok(g.run('wakeboardBoatTrip.bowWake[0].age')>g.run('fixedSample.age'));
g.run('for(let i=0;i<1500&&wakeboardBoatTrip;i++)advanceReturningWakeboardBoat(40)');
assert.equal(g.run('wakeboardBoatTrip'),null);
assert.equal(g.run('!!wakeboardDockWake'),true);
g.run('const dockWakeBefore=JSON.stringify(wakeboardDockWake)');g.node('#challenge').showModal();
g.run('advanceReturningWakeboardBoat(400)');assert.equal(g.run('JSON.stringify(wakeboardDockWake)'),g.run('dockWakeBefore'));g.node('#challenge').close();
g.run('advanceReturningWakeboardBoat(3600)');assert.equal(g.run('wakeboardDockWake'),null);
});

test('tow route sweeps the shared hull against boats and clears the return dock with the bridge built',()=>{
const g=game();g.run("state.upgrades=['bridge'];const routeStart=wakeboardCoursePose(600);let blockedTow={boat:{x:routeStart.x,y:routeStart.y},heading:routeStart.heading,courseDistance:600,velocity:100,steering:0,roll:0,rollVelocity:0,wake:[],bowWake:[]};const blockingFerry=wakeboardCoursePose(675);ferryPosition={x:blockingFerry.x,y:blockingFerry.y};ferryHeading=blockingFerry.heading;advanceTowBoatRoute(blockedTow,500)");
assert.equal(g.run('blockedTow.velocity'),0);
assert.equal(g.run('blockedTow.courseDistance'),600);
g.run('ferryPosition={x:3000,y:1500};for(let i=0;i<20;i++)advanceTowBoatRoute(blockedTow,16)');
assert.ok(g.run('blockedTow.courseDistance')>600);
assert.equal(g.run("(()=>{for(let d=WAKEBOARD_COURSE.length-220;d<WAKEBOARD_COURSE.length;d+=.1){const p=wakeboardCoursePose(d);if(!boatPoseClear(p.x,p.y,p.heading,'tow'))return false;}return true;})()"),true);
assert.equal(g.run("(()=>{for(let i=0;i<=1000;i++){const t=i/1000,e=t*t*(3-2*t);if(!boatPoseClear(590+Math.sin(t*Math.PI)**2*12,299+(WATERSPORTS_DOCK.y+18-299)*e,Math.PI+Math.PI/2*e,'tow'))return false;}return true;})()"),true);
});

test('free boat repairs time arrival, staged construction, exact completion and crew departure for every hull',()=>{
for(const vessel of ['fishing','tow','speedboat','ferry']){
const g=game();g.run(`const vessel='${vessel}';state.catches={bass:5};state.speedboat=true;state.crystals=123;state.wakeboard=true;state.waterskis=true;state.ferryTicket=true;state.ferryRemaining=90000;currentProfile().fuel={fishing:17,speedboat:23};currentProfile().reserveGas=11;
const target=boatRepairHome(vessel).berth;petDragonPosition={x:target.x-60,y:target.y-8};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits();petDragonFire=null;nextPetDragonFire=1e9;
advancePetDragonFire(BOAT_EXPLOSION_DURATION);const repair=boatRepairs.get(vessel);`);
assert.ok(g.run('repair'));assert.equal(g.run('boatRepairFrame(repair).phase'),'arriving');assert.equal(g.run('repair.elapsed'),0);
g.run('advancePetDragonFire(BOAT_REPAIR_TIMING.arrival-1)');assert.equal(g.run('boatRepairFrame(repair).phase'),'arriving');
g.run('advancePetDragonFire(1)');assert.equal(g.run('boatRepairFrame(repair).progress'),0);
for(const progress of [.1,.4,.8,.97]){
g.run(`repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]*${progress};constBefore=JSON.stringify(repair);drawBoatRepairs();draw();`);
assert.equal(g.run('JSON.stringify(repair)'),g.run('constBefore'));assert.equal(g.run('boatRepairFrame(repair).phase'),'building');
}
g.run('repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]-1;advancePetDragonFire(0)');assert.equal(g.run('boatUnavailable(vessel)'),true);
g.run('advancePetDragonFire(1)');assert.equal(g.run('boatUnavailable(vessel)'),false);assert.equal(g.run('boatRepairFrame(repair).phase'),'departing');
assert.equal(g.run('state.crystals'),123);assert.equal(g.run('JSON.stringify(currentProfile().fuel)'),'{"fishing":17,"speedboat":23}');assert.equal(g.run('currentProfile().reserveGas'),11);
assert.equal(g.run('state.ferryTicket'),true);assert.equal(g.run('state.ferryRemaining'),90000);assert.equal(g.run('state.wakeboard&&state.waterskis&&sponsored()&&speedboatUnlocked()'),true);
if(vessel!=='tow')assert.equal(g.run('JSON.stringify(vesselPose(vessel).slice(0,2))'),g.run('JSON.stringify([target.x,target.y])'));
g.run('advancePetDragonFire(BOAT_REPAIR_TIMING.departure+BOAT_REPAIR_TIMING.crewSpacing-1)');assert.equal(g.run('boatRepairs.has(vessel)'),true);
g.run('advancePetDragonFire(1)');assert.equal(g.run('boatRepairs.has(vessel)'),false);
}
const g=game();assert.equal(g.run('BOAT_REPAIR_TIMING.fishing'),20000);assert.equal(g.run('BOAT_REPAIR_TIMING.fishing<BOAT_REPAIR_TIMING.tow&&BOAT_REPAIR_TIMING.tow<BOAT_REPAIR_TIMING.speedboat&&BOAT_REPAIR_TIMING.speedboat<BOAT_REPAIR_TIMING.ferry'),true);
});

test('simultaneous repairs advance offscreen through other activity dispatch and pause all animation for modals',()=>{
const g=game();g.run(`nextPetDragonFire=1e9;const vessels=['fishing','tow','speedboat','ferry'];
for(const vessel of vessels)boatExplosions.set(vessel,createBoatBlast({...boatRepairHome(vessel).berth,heading:0,vessel}));
advancePetDragonFire(BOAT_EXPLOSION_DURATION+BOAT_REPAIR_TIMING.arrival+1000);`);
assert.equal(g.run('boatRepairs.size'),4);assert.equal(g.run('boatRepairFrame(boatRepairs.get("fishing")).progress'),.05);
g.node('#challenge').open=true;g.run('const before=JSON.stringify([...boatRepairs]);advanceSwimming(5000);draw();');assert.equal(g.run('JSON.stringify([...boatRepairs])'),g.run('before'));
g.node('#challenge').open=false;
// An anchor animation used to return before the dragon effects update.
g.run(`boating=true;boatPosition={x:1200,y:1400};player.x=1200;player.y=1400;throwBoatAnchor();advanceSwimming(1000);`);
assert.equal(g.run('boatRepairs.get("ferry").elapsed'),5000);
g.run('advancePetDragonFire(18000)');assert.equal(g.run('boatRepairs.get("fishing").complete'),true);assert.equal(g.run('boatRepairs.get("tow").complete'),false);
g.run('advancePetDragonFire(10000)');assert.equal(g.run('boatRepairs.has("fishing")'),false);assert.equal(g.run('boatRepairs.get("tow").complete'),true);
g.run('advancePetDragonFire(30000)');assert.equal(g.run('boatUnavailable("ferry")'),false);
});

test('repair availability guards dock menus, touch buttons, reboarding and watersports without spending tickets or crystals',()=>{
const g=game();g.run(`state.catches={bass:5};state.speedboat=true;state.wakeboard=true;state.waterskis=true;state.ferryTicket=true;state.crystals=200;
for(const vessel of ['fishing','tow','speedboat','ferry'])boatRepairs.set(vessel,{vessel,elapsed:4000,complete:false});
player.x=fishingDock.x;player.y=fishingDock.y;launchBoat();$('#mapFishingBoat').onclick();`);assert.equal(g.run('boating'),false);
g.run('player.x=SPEEDBOAT_DOCK.x;player.y=SPEEDBOAT_DOCK.y;launchSpeedboat()');assert.equal(g.run('boating'),false);
g.run(`player.x=dock.x;player.y=dock.y;openFerry();activeMapPanel='ferry';confirmFerryBoarding();boardFerry()`);assert.equal(g.run('boating'),false);assert.equal(g.run('state.ferryTicket'),true);assert.equal(g.run('state.crystals'),200);
g.run(`activeVessel='fishing';swimming=true;player.x=boatPosition.x;player.y=boatPosition.y;boardOwnBoat()`);assert.equal(g.run('boating'),false);
g.run(`swimming=false;player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y;startWakeboarding();startWakeboarding('waterskis');updateWakeboardUI()`);assert.equal(g.run('wakeboardRide'),null);assert.equal(g.node('#mapWakeboardStart').disabled,true);assert.equal(g.node('#mapWaterskisStart').disabled,true);
g.run(`advancePetDragonFire(BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING.ferry);player.x=fishingDock.x;player.y=fishingDock.y;launchBoat()`);assert.equal(g.run('boating'),true);
});

test('offshore occupied and beach-moored destruction clears anchors and reloads safely at one home boat',()=>{
for(const vessel of ['fishing','speedboat','ferry'])for(const anchored of [false,true]){
const g=game();g.run(`const vessel='${vessel}';state.catches={bass:5};state.speedboat=true;state.beachPass=true;state.ferryRemaining=90000;
activeVessel=vessel;boatPosition={x:1100,y:1400};player.x=1100;player.y=1400;boating=${!anchored};swimming=false;
state.boatIsland='test';state.parkedBoat={...boatPosition,vessel,heading:1};state.beachAnchor=${anchored?'{...boatPosition,vessel,heading:1,landing:{x:1100,y:1390}}':'null'};
boatAnchor={x:1080,y:1400,elapsed:900};petDragonPosition={x:1040,y:1392};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits();petDragonFire=null;nextPetDragonFire=1e9;`);
assert.equal(g.run('boatExplosions.get(vessel).x'),1100);assert.equal(g.run('state.beachAnchor'),null);assert.equal(g.run('boatAnchor'),null);assert.equal(g.run('state.boatIsland'),null);assert.equal(g.run('boating'),false);
if(!anchored)assert.equal(g.run('swimming'),true);
assert.equal(g.run('boatPosition.x'),g.run('boatRepairHome(vessel).berth.x'));
g.run('advancePetDragonFire(BOAT_EXPLOSION_DURATION+4500);save()');
const restored=game(undefined,g.snapshot());assert.equal(restored.run('boatRepairs.size+boatExplosions.size'),0);assert.equal(restored.run('boating'),false);assert.equal(restored.run('canWalk(player.x,player.y)'),true);assert.equal(restored.run('state.beachAnchor'),null);
assert.equal(restored.run(`vesselPose('${vessel}')[0]`),g.run('boatRepairHome(vessel).berth.x'));
g.run('advancePetDragonFire(BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]);draw()');assert.equal(g.run('boating'),false);assert.equal(g.run('boatUnavailable(vessel)'),false);
}
});

test('repairs clear on age, profile, adventure and full profile resets without carrying crews to another save',()=>{
for(const reset of ["switchAge('9-10')","$('#profileName').value='Repair tester';createProfile()","$('#resetConfirm').open=true;$('#confirmReset').onclick()","pendingProfileAction={action:'reset',id:profileId};$('#profileActionConfirm').open=true;confirmProfileAction()"]){
const g=game();g.run(`for(const vessel of ['fishing','tow','speedboat','ferry'])boatRepairs.set(vessel,{vessel,elapsed:7000,complete:false});${reset}`);
assert.equal(g.run('boatRepairs.size'),0,reset);assert.equal(g.run('boatExplosions.size'),0,reset);assert.equal(g.run('canWalk(player.x,player.y)'),true,reset);
}
});

test('destroyed occupied tow boat cancels the ride permanently and repair does not restart fishing or towing',()=>{
const g=game();g.run(`state.wakeboard=true;state.waterskis=true;player.x=1100;player.y=1400;
wakeboardRide={boat:{x:1150,y:1400},heading:0,safe:{x:550,y:229},wake:[],bowWake:[]};
petDragonPosition={x:1090,y:1392};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits();petDragonFire=null;nextPetDragonFire=1e9;`);
assert.equal(g.run('boatExplosions.has("tow")'),true);assert.equal(g.run('swimming'),true);assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('wakeboardBoatTrip'),null);
g.run('advancePetDragonFire(BOAT_EXPLOSION_DURATION+BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING.tow);draw()');assert.equal(g.run('wakeboardRide'),null);assert.equal(g.run('wakeboardBoatTrip'),null);assert.equal(g.run('fishingActive'),false);assert.equal(g.run('state.wakeboard&&state.waterskis'),true);
});

test('boat construction renders each feature in two steps and installs outboards individually after the wheel',()=>{
for(const vessel of ['fishing','tow','speedboat','ferry']){
const g=game();g.run(`const vessel='${vessel}',repair={vessel,elapsed:0,complete:false};boatRepairs.set(vessel,repair);const plan=boatBuildPlan(vessel);let shapes=[],strokes=[];const realPolygon=polygon,realLimb=characterLimb;polygon=(points,color,...rest)=>{shapes.push({points,color});realPolygon(points,color,...rest);};characterLimb=(points,color,...rest)=>{strokes.push({points,color});realLimb(points,color,...rest);};`);
const plan=JSON.parse(g.run('JSON.stringify(plan)'));
for(let index=0;index<plan.length;index++)for(let half=0;half<2;half++){
g.run(`repair.elapsed=BOAT_REPAIR_TIMING.arrival+(${index*2+half}+.25)/(plan.length*2)*BOAT_REPAIR_TIMING[vessel];shapes=[];strokes=[];drawBoatRepairs();`);
assert.equal(g.run('boatRepairFrame(repair).feature'),plan[index]);assert.equal(g.run('boatRepairFrame(repair).featureStep'),half+1);
const enginesFinished=plan.slice(0,index).filter(p=>p.startsWith('engine')).length+(plan[index].startsWith('engine')&&half===1?1:0);
assert.equal(g.run('shapes.filter(p=>p.color==="#34494f").length'),enginesFinished,`${vessel}: ${plan[index]} ${half+1}`);
const wheelFinished=index>plan.indexOf('wheel')||index===plan.indexOf('wheel')&&half===1;
assert.equal(g.run('strokes.some(p=>p.color==="#263e48")'),wheelFinished,`${vessel} wheel stage`);
if(plan[index]==='hull')assert.equal(g.run('shapes.some(p=>p.color==="#c7a16b")'),half===1);
if(plan[index]==='paint')assert.equal(g.run('shapes.some(p=>p.color==="#e3ddd0")'),half===0);
const finished=feature=>index>plan.indexOf(feature)||index===plan.indexOf(feature)&&half===1;
if(vessel==='speedboat')assert.equal(g.run("shapes.some(p=>p.color==='#3a9fbacf')"),finished('windscreen'),'glass follows the frame');
if(vessel==='tow')assert.equal(g.run("strokes.some(p=>p.color==='#ff723b')"),finished('tower'),'tower light follows the frame');
if(vessel==='fishing')assert.equal(g.run("strokes.some(p=>p.color==='#ff633c')"),finished('deck'),'rod tips appear with the deck');
if(vessel==='ferry'){
const deckReady=index>plan.indexOf('deck')||index===plan.indexOf('deck')&&half===1;
assert.equal(g.run("strokes.some(p=>p.color==='#fff8db')"),deckReady,'ferry rail installation');
for(const [part,color] of [['roof','#397282'],['windows','#7bb8bc'],['chimney','#142835']]){
const complete=index>plan.indexOf(part)||index===plan.indexOf(part)&&half===1;
assert.equal(g.run(`shapes.some(p=>p.color==='${color}')`),complete,part+' finishing step');
}
const flagIndex=plan.indexOf('flag');
assert.equal(g.run('shapes.some(p=>p.color==="#8266aa")'),index>=flagIndex);
if(index===flagIndex)assert.equal(g.run('shapes.find(p=>p.color==="#8266aa").points.length'),half===0?3:4);
}
}
}
});

test('repair crews parachute onto each pier, jump onto windsurfers and sail along clear water',()=>{
for(const vessel of ['fishing','speedboat','ferry','tow']){
const g=game();g.run(`const vessel='${vessel}',repair=createBoatRepair(vessel);boatRepairs.set(vessel,repair);nextPetDragonFire=1e9;`);
assert.ok(g.run('repair.crewRoutes.every(route=>route.distance>=120)'),vessel+' needs a visible sea lane');
for(const index of [0,1]){
g.run(`const crewIndex${index}=${index};`);
for(const elapsed of [0,1200,2399,2999,3000]){
g.run(`repair.elapsed=${elapsed};draw();`);
assert.equal(g.run(`boatRepairCrewPose(repair,${index}).mode`),elapsed<3000?'parachute':'work');
}
g.run('repair.elapsed=0');const initial=g.run(`boatRepairCrewPose(repair,${index}).height`);
g.run('repair.elapsed=1200');assert.ok(g.run(`boatRepairCrewPose(repair,${index}).height`)<initial);
g.run('repair.elapsed=2999');assert.equal(g.run(`boatRepairCrewPose(repair,${index}).height`),0);assert.ok(g.run(`boatRepairCrewPose(repair,${index}).canopy`)<.01);
g.run('repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]');
if(index===1){
g.run('repair.elapsed+=BOAT_REPAIR_TIMING.crewSpacing-1');
assert.equal(g.run('boatRepairCrewPose(repair,0).mode'),'windsurf');
assert.equal(g.run('boatRepairCrewPose(repair,1).mode'),'work');
g.run('repair.elapsed+=1');
}
assert.equal(g.run(`boatRepairCrewPose(repair,${index}).mode`),'jump');
g.run('repair.elapsed+=BOAT_REPAIR_TIMING.jump/2');assert.ok(g.run(`boatRepairCrewPose(repair,${index}).height`)>20);g.run('draw()');
g.run('repair.elapsed+=BOAT_REPAIR_TIMING.jump/2');assert.equal(g.run(`boatRepairCrewPose(repair,${index}).mode`),'windsurf');assert.equal(g.run(`boatRepairCrewPose(repair,${index}).height`),0);
assert.equal(g.run(`(()=>{const route=repair.crewRoutes[${index}];for(let d=0;d<=route.distance;d+=3)if(!openSea(route.from.x+Math.cos(route.heading)*d,route.from.y+Math.sin(route.heading)*d))return false;return true;})()`),true);
g.run(`repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]+BOAT_REPAIR_TIMING.departure+${index}*BOAT_REPAIR_TIMING.crewSpacing-1;draw()`);assert.ok(g.run(`boatRepairCrewPose(repair,${index}).alpha`)<.01);
}
// Simulation, not drawing, owns departure cleanup and all pause behavior.
g.run('repair.elapsed=1000;const before=JSON.stringify(repair);draw();draw()');assert.equal(g.run('JSON.stringify(repair)'),g.run('before'));
g.node('#challenge').open=true;g.run('advancePetDragonFire(1000)');assert.equal(g.run('JSON.stringify(repair)'),g.run('before'));g.node('#challenge').open=false;
g.run('repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[vessel]+BOAT_REPAIR_TIMING.departure+BOAT_REPAIR_TIMING.crewSpacing-1;advancePetDragonFire(1)');assert.equal(g.run('boatRepairs.has(vessel)'),false);
}
});

test('repair workers retain the shared character renderer with suspended, working and windsurfing poses',()=>{
const g=game();g.run(`let calls=[];const sharedSprite=drawLifeguardSprite;drawLifeguardSprite=(...args)=>{calls.push(args);sharedSprite(...args);};const repair=createBoatRepair('ferry');`);
for(const elapsed of [1000,3000,63400,65000])g.run(`repair.elapsed=${elapsed};drawBoatRepairCrew(repair,boatRepairFrame(repair),-1);`);
const calls=JSON.parse(g.run('JSON.stringify(calls)'));
assert.deepEqual(calls.map(c=>c[7].pose),['parachute','parachute','work','work','work','jump','windsurf','windsurf']);
assert.ok(calls.every(c=>c[4]===0));assert.equal(calls[2][7].work,3200);assert.equal(calls[6][7].work,null);
});


test('dragon breath burns beach umbrellas down to ash without restarting or regrowing them',()=>{
const g=game();g.run(`const umbrella=burnableUmbrellas.values().next().value;
petDragonPosition={x:umbrella.x-55,y:umbrella.y-10};petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)`);
assert.equal(g.run('umbrella.burnAge'),0);
assert.equal(g.run('[...burnableUmbrellas.values()].filter(t=>t.burnAge!==null).length'),1);
g.run(`let umbrellaSprites=0,umbrellaFlames=0;const originalUmbrellaSprite=drawBeachUmbrellaSprite;
drawBeachUmbrellaSprite=(...args)=>{umbrellaSprites++;originalUmbrellaSprite(...args)};
drawDragonFlame=()=>umbrellaFlames++;advancePetDragonFire(900);beachUmbrella(umbrella.x,umbrella.y,umbrella.color)`);
assert.equal(g.run('umbrellaSprites'),1);assert.equal(g.run('umbrellaFlames'),4);
g.run('advancePetDragonFire(TREE_BURN_DURATION);umbrellaSprites=0;umbrellaFlames=0;beachUmbrella(umbrella.x,umbrella.y,umbrella.color)');
assert.equal(g.run('umbrella.burnAge'),4200);assert.equal(g.run('umbrellaSprites'),0);assert.equal(g.run('umbrellaFlames'),0);
g.run('advancePetDragonFire(TREE_REGROW_DURATION);petDragonFire={elapsed:200,duration:850};checkDragonFireSceneryHits(burnableUmbrellas)');
assert.equal(g.run('umbrella.burnAge'),4200);assert.equal(g.run('umbrella.regrowAge'),0);
});

test('fire at the end of a volleyball net switches only that court to soccer until scenery resets',()=>{
const g=game();g.run(`const c=VOLLEYBALL_COURTS[1],net=volleyballNets[1];
player.x=c.x+20;player.y=c.y+40;startVolleyball(1);
petDragonPosition={x:c.x+c.w-20,y:net.y-65};petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)`);
assert.equal(g.run('volleyball.index'),1);assert.equal(g.run('net.burnAge'),null);
g.run('petDragonPosition={x:c.x+c.w-35,y:net.y-10};advancePetDragonFire(16)');
assert.equal(g.run('volleyball'),null);assert.equal(g.run('nearbyVolleyballCourt()'),-1);
assert.deepEqual(JSON.parse(g.run('JSON.stringify(volleyballNets.map(n=>n.burnAge))')),[null,0,null]);
g.run(`let soccerDraws=0;const drawSoccer=drawBeachSoccer;
drawBeachSoccer=(...args)=>{soccerDraws++;drawSoccer(...args)};
drawBeachVolleyball(c.x,c.y,1);advancePetDragonFire(TREE_BURN_DURATION);drawBeachVolleyball(c.x,c.y,1)`);
assert.equal(g.run('soccerDraws'),1);
g.run('resetPetDragon()');assert.equal(g.run('nearbyVolleyballCourt()'),1);
});

test('umbrella fire follows the visible plume heading and altitude, including offscreen umbrellas',()=>{
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
const g=game();g.run(`const umbrella=[...burnableUmbrellas.values()].at(-1),heading=${heading};
dragonFlight={stage:'flying',heading,altitude:30};player.x=umbrella.x-Math.cos(heading)*55;player.y=umbrella.y-10+30-Math.sin(heading)*55;
petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)`);
assert.equal(g.run('umbrella.burnAge'),0,`heading ${heading}`);
}
const g=game();g.run(`const umbrella=burnableUmbrellas.values().next().value;
petDragonPosition={x:umbrella.x-150,y:umbrella.y-10};petDragonFire={elapsed:200,duration:850};checkDragonFireSceneryHits(burnableUmbrellas)`);
assert.equal(g.run('umbrella.burnAge'),null);
g.run(`dragonFlight={stage:'flying',heading:0,altitude:100};player.x=umbrella.x-55;player.y=umbrella.y;checkDragonFireSceneryHits(burnableUmbrellas)`);
assert.equal(g.run('umbrella.burnAge'),null);
});

test('umbrella burning pauses in dialogs and clears on reload, age changes and dragon reset',()=>{
const g=game();g.run('const umbrella=burnableUmbrellas.values().next().value;umbrella.burnAge=500');
g.node('#challenge').open=true;g.run('advancePetDragonFire(500)');assert.equal(g.run('umbrella.burnAge'),500);
g.node('#challenge').open=false;g.run('advancePetDragonFire(500)');assert.equal(g.run('umbrella.burnAge'),1000);
const reloaded=game(null,g.snapshot());assert.equal(reloaded.run('[...burnableUmbrellas.values()].every(t=>t.burnAge===null)'),true);
g.run("switchAge('7-8')");assert.equal(g.run('umbrella.burnAge'),null);
g.run('umbrella.burnAge=4200;resetPetDragon()');assert.equal(g.run('umbrella.burnAge'),null);
});


test('beach discovery buildings restore energy in place, keep question context and preserve rewards on repeats',()=>{
for(const age of ['5-6','7-8','9-10','11-12']){
const g=game();g.run(`switchAge('${age}');state.beachPass=true;state.power=0`);
for(let index=0;index<3;index++){
g.run(`player.x=BEACH_DISCOVERIES[${index}].x;player.y=BEACH_DISCOVERIES[${index}].y+20;near=nearby();interact()`);
assert.equal(g.run('near'),300+index);assert.equal(g.node('#challenge').open,true);
assert.ok(g.node('#challengeCategory').textContent.startsWith(g.run(`BEACH_DISCOVERIES[${index}].name`)));
assert.equal(g.run('canWalk(player.x,player.y)'),true);
assert.equal(g.run(`canWalk(BEACH_DISCOVERIES[${index}].x,BEACH_DISCOVERIES[${index}].y-10)`),false);
const x=g.run('player.x'),y=g.run('player.y'),power=g.run('state.power');
  g.node('#acceptTask').onclick();
g.node('#answer').value='incorrect';g.run('checkAnswer()');assert.equal(g.run('state.power'),power);
g.node('#answer').value=g.run("Array.isArray(questions[active].answer)?questions[active].answer.join(','):String(questions[active].answer)");g.run('checkAnswer();checkAnswer()');
assert.equal(g.run('state.power'),Math.min(100,power+10));
const crystals=g.run('state.crystals');g.run('openQuestion(active,activeDiscoverySite)');
g.node('#answer').value=g.run("Array.isArray(questions[active].answer)?questions[active].answer.join(','):String(questions[active].answer)");g.run('checkAnswer()');
assert.equal(g.run('state.crystals'),crystals);assert.equal(g.run('state.power'),Math.min(100,power+30));
g.node('#nextQuestion').onclick();assert.equal(g.run('BEACH_DISCOVERIES.indexOf(activeDiscoverySite)'),index);
assert.equal(g.run(`BEACH_DISCOVERIES[${index}].ids.includes(active)`),true);
g.node('#challenge').close();assert.equal(g.run('player.x'),x);assert.equal(g.run('player.y'),y);
g.run('draw()');
}
const reloaded=game(null,g.snapshot());reloaded.run(`switchAge('${age}')`);assert.equal(reloaded.run('state.power'),g.run('state.power'));
assert.equal(reloaded.run('state.solved.length'),3);
}
});

test('beach discoveries require nearby land access and are separate from beach games',()=>{
const g=game();g.run('visitBeachDiscovery(0)');assert.notEqual(g.node('#challenge').open,true);
g.run('state.beachPass=true');
for(let i=0;i<3;i++){
g.run(`player.x=BEACH_DISCOVERIES[${i}].x;player.y=BEACH_DISCOVERIES[${i}].y+20`);
assert.equal(g.run('nearbyVolleyballCourt()'),-1);assert.equal(g.run('nearbyFrisbeeHost()'),-1);
for(const flag of ['swimming','boating','beachTransfer','shoreRecovery','dragonFlight','volleyball','frisbeeGame','surfSession']){
g.run(`${flag}=true;visitBeachDiscovery(${i})`);assert.notEqual(g.node('#challenge').open,true,flag);g.run(`${flag}=false`);
}
}
g.run('state.beachPass=false;visitBeachDiscovery(2)');assert.notEqual(g.node('#challenge').open,true);
assert.equal(g.run('new Set(BEACH_DISCOVERIES.flatMap(b=>b.ids)).size'),200);
assert.equal(g.run('beachSunbathers().some(p=>BEACH_DISCOVERIES.some(b=>Math.abs(p.x-b.x)<88))'),false);
});

test('beach umbrella canopy peaks above its rim',()=>{
const g=game();g.run(`const panels=[];polygon=(points)=>panels.push(points);drawBeachUmbrellaSprite(100,100,'#85adb8')`);
const panels=JSON.parse(g.run('JSON.stringify(panels)'));
assert.equal(panels.length,6);
for(const [peak,...rim] of panels){assert.equal(peak[1],78);assert.ok(rim.every(p=>p[1]>=86));}
});

test('burning umbrellas make their own sunbathers stand, wave and flee into the ocean',()=>{
const g=game();g.run(`const umbrella=[...burnableUmbrellas.values()].at(-1),owner=beachSunbathers().find(p=>p.i===umbrella.sunbather);
sunbatherReactions.set(owner.i,{elapsed:900});
petDragonPosition={x:umbrella.x-55,y:umbrella.y-10};petDragonFire={elapsed:200,duration:850};checkDragonFireSceneryHits(burnableUmbrellas)`);
assert.equal(g.run('umbrella.burnAge'),0);
assert.equal(g.run('sunbatherReactions.get(owner.i).kind'),'flee');
assert.equal(g.run('sunbatherReactions.size'),1);
assert.equal(g.run('sunbatherReactions.get(owner.i).elapsed'),0);
for(const age of [0,250,500,900,1400]){
assert.equal(g.run(`fleeingSunbatherPose(owner,${age}).y===owner.y`),true);
g.run(`drawFleeingSunbather(owner,'#f0c896','#cb8d71',${age})`);
}
assert.equal(g.run('fleeingSunbatherPose(owner,1700).y<owner.y'),true);
assert.equal(g.run('fleeingSunbatherPose(owner,10000).swimming'),true);
assert.equal(g.run('fleeingSunbatherPose(owner,10000).y<beachShoreY(owner.x)'),true);
g.run('advanceSunbathers(10000);drawSunbather(owner,"#f0c896","#cb8d71")');
assert.equal(g.run('sunbatherReactions.get(owner.i).elapsed'),10000);
g.node('#challenge').showModal();g.run('advanceSunbathers(500)');
assert.equal(g.run('sunbatherReactions.get(owner.i).elapsed'),10000);g.node('#challenge').close();
g.run('petDragonFire.elapsed=200;checkDragonFireSceneryHits(burnableUmbrellas)');
assert.equal(g.run('sunbatherReactions.get(owner.i).elapsed'),10000);
g.run('resetPetDragon()');assert.equal(g.run('sunbatherReactions.size'),0);
});

test('dragon burns a lifeguard chair and the guard builds a reusable sandcastle lookout',()=>{
const g=game();g.run(`const chair=burnableLifeguardChairs.get(2),guard=beachLifeguards[2];
camera.x=chair.x-200;petDragonPosition={x:chair.x-55,y:chair.y-35};petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)`);
assert.equal(g.run('chair.burnAge'),0);assert.equal(g.run('guard.phase'),'jumping');
assert.equal(g.run('guard.y'),g.run('chair.y-27'));
g.run('advanceBeachLifeguards(400);drawBeachLifeguards()');assert.equal(g.run('guard.phase'),'jumping');
assert.equal(g.run('guard.y<chair.y'),true);
g.run('advanceBeachLifeguards(400);drawBeachLifeguards()');assert.equal(g.run('guard.phase'),'building');
for(const dt of [500,4500,5000,9999])g.run(`advanceBeachLifeguards(${dt});drawBeachLifeguards()`);
assert.equal(g.run('guard.phase'),'building');assert.equal(g.run('guard.sandcastle===true'),false);
g.run('advanceBeachLifeguards(1);drawBeachLifeguards()');assert.equal(g.run('guard.phase'),'castleClimbing');
g.run('advanceBeachLifeguards(750);drawBeachLifeguards();advanceBeachLifeguards(750);drawBeachLifeguards()');
assert.equal(g.run('guard.phase'),'seated');assert.equal(g.run('guard.facing'),'up');
assert.equal(g.run('guard.x'),g.run('chair.x+48'));assert.equal(g.run('guard.y'),g.run('chair.y+4'));
// The sandcastle remains the home for normal warning and return behavior.
g.run(`state.beachPass=true;boating=true;activeVessel='speedboat';guard.sprayReaction={remaining:12000,vessel:activeVessel};player.x=guard.x;player.y=beachShoreY(guard.x)-30;advanceBeachLifeguards(16)`);
assert.equal(g.run('guard.phase'),'descending');
g.run('advanceBeachLifeguards(1500);boating=false;advanceBeachLifeguards(16);advanceBeachLifeguards(5000);advanceBeachLifeguards(1500);drawBeachLifeguards()');
assert.equal(g.run('guard.phase'),'seated');assert.equal(g.run('guard.x'),g.run('chair.x+48'));
g.run('advancePetDragonFire(400000);drawBeachLifeguards()');assert.equal(g.run('chair.burnAge'),4200);assert.equal(g.run('chair.regrowAge'),0);
});

test('lifeguard sandcastle construction sends an overlapping sunbather into the sea',()=>{
const g=game();
g.run(`const chair=burnableLifeguardChairs.get(4),bather=beachSunbathers().find(p=>p.i===19);
igniteLifeguardChair(chair);advanceBeachLifeguards(799)`);
assert.equal(g.run('sunbatherReactions.size'),0);
g.run('advanceBeachLifeguards(1)');
assert.equal(g.run('sunbatherReactions.size'),1);
assert.equal(g.run('sunbatherReactions.get(bather.i).kind'),'flee');
g.run('advanceSunbathers(10000);advanceBeachLifeguards(20000)');
assert.equal(g.run('fleeingSunbatherPose(bather,sunbatherReactions.get(bather.i).elapsed).swimming'),true);
assert.equal(g.run('sunbatherReactions.get(bather.i).elapsed'),10000);
g.run('resetPetDragon()');
assert.equal(g.run('sunbatherReactions.size'),0);
});

test('lifeguard construction pauses, does not restart in fire, and resets with chairs',()=>{
const g=game();g.run(`const chair=burnableLifeguardChairs.get(4);petDragonPosition={x:chair.x-55,y:chair.y-35};petDragonFire={elapsed:200,duration:850};checkDragonFireSceneryHits(burnableLifeguardChairs);advanceBeachLifeguards(1800)`);
assert.equal(g.run('beachLifeguards[4].phase'),'building');
g.node('#challenge').showModal();g.run('advanceBeachLifeguards(20000);advancePetDragonFire(20000)');
assert.equal(g.run('beachLifeguards[4].rebuild.elapsed'),1800);assert.equal(g.run('chair.burnAge'),0);g.node('#challenge').close();
g.run('checkDragonFireSceneryHits(burnableLifeguardChairs)');assert.equal(g.run('beachLifeguards[4].rebuild.elapsed'),1800);
g.run('advanceBeachLifeguards(30000)');assert.equal(g.run('beachLifeguards[4].phase'),'seated');assert.equal(g.run('beachLifeguards[4].sandcastle'),true);
g.run('resetPetDragon()');assert.equal(g.run('chair.burnAge'),null);assert.equal(g.run('beachLifeguards[4].sandcastle'),undefined);
assert.equal(g.run('beachLifeguards[4].x'),g.run('chair.x'));
g.run('chair.burnAge=500;igniteLifeguardChair(chair);switchAge("9-10")');assert.equal(g.run('chair.burnAge'),null);assert.equal(g.run('beachLifeguards[4].rebuild'),undefined);
});

test('lifeguard chair ignition jumps from the current climbing or walking position',()=>{
for(const phase of ['descending','ascending','running']){
const g=game();g.run(`const chair=burnableLifeguardChairs.get(1),guard=beachLifeguards[1];guard.phase='${phase}';guard.elapsed=750;guard.x+=40;guard.y+=10;
const expected=guard.phase==='running'?{x:guard.x,y:guard.y}:lifeguardLadderPose(chair,.5);igniteLifeguardChair(chair)`);
assert.equal(g.run('guard.rebuild.from.x'),g.run('expected.x'));assert.equal(g.run('guard.rebuild.from.y'),g.run('expected.y'));
g.run('advanceBeachLifeguards(22300)');assert.equal(g.run('guard.phase'),'seated');
}
});

test('lifeguard digging renders a continuous full-body cycle without snapping at phase changes',()=>{
const g=game();
for(const fraction of [0,.2,.34,.49,.67,.8,.9,1]){
const ms=fraction*2600;
for(const offset of [-.01,0,.01])g.run(`drawDiggingLifeguard(150,100,'#efc897',${ms+offset},.5)`);
const before=JSON.parse(g.run(`JSON.stringify(lifeguardDigPose(${ms===0?2600:ms}-.01))`));
const after=JSON.parse(g.run(`JSON.stringify(lifeguardDigPose(${ms}+.01))`));
for(const joint of ['hip','shoulder','blade'])assert.ok(Math.hypot(before[joint][0]-after[joint][0],before[joint][1]-after[joint][1])<.01,`${joint} continuity at ${fraction}`);
assert.ok(Math.abs(before.angle-after.angle)<.01);
}
// Check every animation frame, including the held scoop and released sand.
for(let ms=0;ms<=2600;ms+=16)g.run(`drawDiggingLifeguard(150,100,'#efc897',${ms},.9)`);
const press=JSON.parse(g.run('JSON.stringify(lifeguardDigPose(884))'));
const lift=JSON.parse(g.run('JSON.stringify(lifeguardDigPose(1742))'));
assert.ok(press.hip[1]>lift.hip[1]);assert.ok(press.shoulder[1]>lift.shoulder[1]);assert.ok(press.blade[1]>lift.blade[1]);
});

test('walking scenery blocks tree roots, umbrellas, chairs and the surf shack even on long moves',()=>{
const g=game({beachPass:true});
for(const target of ['[...burnableTrees.values()][0]','[...burnableUmbrellas.values()][0]','[...burnableLifeguardChairs.values()][0]']){
g.run(`var obstacle=${target};var rootY=obstacle.y+(obstacle.kind==='umbrella'?4:obstacle.kind==='lifeguardChair'?0:13*obstacle.scale)`);
assert.equal(g.run('fixedWalkingObstacleAt(obstacle.x,rootY)'),true,target);
}
g.run('player.x=SURF_SHACK.x-90;player.y=SURF_SHACK.y-10;moveExplorer(180,0)');
assert.ok(g.run('player.x<SURF_SHACK.x-35'));assert.equal(g.run('walkingHop'),null);
g.run('player.x=160;player.y=160;moveExplorer(100,-40)');assert.equal(g.run('canWalk(player.x,player.y)'),true);
});

test('walking automatically hops over sunbathers in every direction and lands on clear ground at zero energy',()=>{
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]]){
const g=game({beachPass:true,power:0});
g.run(`state.power=0;burnableUmbrellas.clear();var b=beachSunbathers()[0];player.x=b.x-(${dx})*26;player.y=b.y-(${dy})*26;moveExplorer(${dx}*20,${dy}*20)`);
assert.equal(g.run('!!walkingHop'),true,`${dx},${dy}`);
assert.equal(g.run('canWalk(walkingHop.to.x,walkingHop.to.y)'),true);
g.run('var landing={...walkingHop.to};advanceSwimming(walkingHop.duration/2);draw()');
assert.equal(g.run('!!walkingHop'),true);assert.ok(g.run('Math.abs(state.power-walkingHop.duration/30000)<1e-9'));
g.run('advanceSwimming(walkingHop.duration)');assert.equal(g.run('walkingHop'),null);
assert.equal(g.run('player.x'),g.run('landing.x'));assert.equal(g.run('player.y'),g.run('landing.y'));
assert.equal(g.run('canWalk(player.x,player.y)'),true);
}
});

test('walking hops pause, save a safe takeoff and clear when changing age or starting swimming',()=>{
const g=game({beachPass:true});g.run('var b=beachSunbathers()[0];player.x=b.x-26;player.y=b.y;moveExplorer(20,0);var takeoff={...walkingHop.from};advanceSwimming(150);save()');
assert.equal(g.run('state.x'),g.run('takeoff.x'));assert.equal(g.run('state.y'),g.run('takeoff.y'));
g.node('#challenge').showModal();g.run('advanceSwimming(500)');assert.equal(g.run('walkingHop.elapsed'),150);g.node('#challenge').close();
g.run('switchAge("9-10")');assert.equal(g.run('walkingHop'),null);
g.run('state.beachPass=true;player.x=b.x-26;player.y=b.y;moveExplorer(20,0);swimming=true;advanceSwimming(0)');assert.equal(g.run('walkingHop'),null);
});

test('walking refuses a hop with a fixed obstacle, water, locked land or a standing sunbather ahead',()=>{
const g=game({beachPass:true});g.run('var b=beachSunbathers()[0];player.x=b.x-26;player.y=b.y;burnableUmbrellas.set("test",{x:b.x+12,y:b.y-4,burnAge:null});moveExplorer(20,0)');
assert.equal(g.run('walkingHop'),null);assert.ok(g.run('player.x<b.x-10'));
g.run('burnableUmbrellas.delete("test");sunbatherReactions.set(b.i,{elapsed:1000});player.x=b.x-26;player.y=b.y+2;moveExplorer(50,0)');assert.equal(g.run('walkingHop'),null);assert.ok(g.run('player.x<b.x-9'));
g.run('sunbatherReactions.clear();player.x=b.x-26;player.y=b.y;state.beachPass=false');assert.equal(g.run('startWalkingHop(1,0)'),false);
g.run('state.beachPass=true;var actualCanWalk=canWalk;canWalk=(x,y,low)=>x>b.x+12?false:actualCanWalk(x,y,low)');assert.equal(g.run('startWalkingHop(1,0)'),false);
});


for(const vessel of ['fishing','speedboat','ferry'])test(`${vessel} exits dock approaches stern-first without throwing an anchor`,()=>{
const g=game();g.run(`state.catches={bass:5};state.speedboat=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}'`);
for(const name of ['fishingDock','dock','SPEEDBOAT_DOCK','farDock','WATERSPORTS_DOCK',...Array.from({length:12},(_,i)=>`boatIslands[${i}].dock`)]){
g.run(`(()=>{const landing=${name},berth={...boatDockBerth(landing),heading:dockedBoatPose(landing).heading};boating=true;swimming=false;player.x=berth.x+Math.cos(berth.heading)*25;player.y=berth.y+Math.sin(berth.heading)*25;boatPosition={x:player.x,y:player.y};boatMotion.heading=1.2;boatMotion.velocity=80;exitBoat();})()`);
assert.equal(g.run('boating'),false,name);assert.equal(g.run('swimming'),false,name);assert.equal(g.run('boatAnchor'),null,name);
assert.equal(g.run('boatMotion.velocity'),0);assert.equal(g.run('boatMotion.engineStage'),'off');
assert.equal(g.run('boatMotion.heading'),Math.PI/2,'parallel to the north–south pier, bow seaward');
assert.equal(g.run('boatPoseClear(boatPosition.x,boatPosition.y,boatMotion.heading)'),true,name);
assert.ok(g.run(`(boatPosition.x-${name}.x)*Math.cos(boatMotion.heading)+(boatPosition.y-${name}.y)*Math.sin(boatMotion.heading)>0`),name);
assert.equal(g.run('canWalk(player.x,player.y)'),true,name);assert.equal(g.run('player.x'),g.run(`${name}.x`));g.run('draw()');
if(name.startsWith('boatIslands')||vessel==='ferry'){assert.equal(g.run('canBoardIslandBoat()'),true,name);g.run('boardOwnBoat()');assert.equal(g.run('boating'),true,name);}
}
});
test('docks take priority over beach anchoring and offshore exits still throw anchors',()=>{
const g=game();g.run('state.catches={bass:5};state.beachPass=true;launchBoat();player.x=boatIslands[10].dock.x+80;player.y=boatIslands[10].dock.y+15;boatPosition={x:player.x,y:player.y};exitBoat()');
assert.equal(g.run('state.boatIsland'),'pearl-haven');assert.equal(g.run('state.beachAnchor'),null);assert.equal(g.run('boatAnchor'),null);
g.run('boardOwnBoat();player.x=1200;player.y=1200;boatPosition={x:player.x,y:player.y};exitBoat()');assert.equal(g.run('boatAnchorCasting()'),true);assert.equal(g.run('boating'),true);
});

test('close dock exits work from either side of the pier and choose the nearest berth',()=>{
const g=game();g.run('state.catches={bass:5};state.speedboat=true;launchBoat();player.x=fishingDock.x+40;player.y=fishingDock.y;exitBoat()');
assert.equal(g.run('player.x'),g.run('fishingDock.x'));assert.equal(g.run('boatAnchor'),null);assert.equal(g.run('boatMotion.heading'),Math.PI/2);
g.run('launchBoat();player.x=dock.x-70;player.y=dock.y+15;exitBoat()');assert.equal(g.run('player.x'),g.run('dock.x'));assert.equal(g.run('boatAnchor'),null);
});

test('parallel ferry berth at the narrow southern island survives reload and remains boardable',()=>{
const g=game();g.run('state.ferryTicket=true;boardFerry();player.x=boatIslands[10].dock.x+43;player.y=boatIslands[10].dock.y+15;exitBoat()');
const restored=game(null,g.snapshot());assert.equal(restored.run('boatMotion.heading'),Math.PI/2);assert.equal(restored.run('canBoardIslandBoat()'),true);restored.run('boardOwnBoat()');assert.equal(restored.run('boating'),true);assert.equal(restored.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
});

for(const vessel of ['fishing','speedboat','ferry'])test(`${vessel} moors tightly alongside the dock without hull contact`,()=>{
const g=game();g.run(`state.catches={bass:5};state.speedboat=true;activeVessel='${vessel}';fishingBoatPosition={x:1100,y:1300};speedboatPosition={x:1300,y:1300};ferryPosition={x:1500,y:1300}`);
for(const name of ['fishingDock','SPEEDBOAT_DOCK','dock','farDock','boatIslands[0].dock']){
const gap=g.run(`(()=>{const d=${name},p=dockedBoatPose(d),pier=activePiers().find(b=>b.dock===d),hull=boatHull(p.x,p.y,p.heading);return p.x<d.x?pier.x-Math.max(...hull.map(p=>p[0])):Math.min(...hull.map(p=>p[0]))-(pier.x+pier.w);})()`);
assert.ok(Math.abs(gap-(vessel==='ferry'?2.5:4))<1e-6,`${name}: gap ${gap}`);
assert.equal(g.run(`(()=>{const p=dockedBoatPose(${name});return boatPoseClear(p.x,p.y,p.heading);})()`),true);
}
});

test('saved docked ferries adopt the snug berth while offshore ferries keep their position',()=>{
for(const name of ['dock','farDock','boatIslands[0].dock']){
const g=game();g.run(`state.ferryTicket=true;boardFerry();boating=false;player.x=${name}.x;player.y=${name}.y-18;boatPosition={x:${name}.x+55,y:${name}.y+15};boatMotion.heading=0;state.boatIsland=${name}.islandId||null;save()`);
const restored=game(null,g.snapshot());assert.equal(restored.run('boatMotion.heading'),Math.PI/2);
assert.equal(restored.run(`JSON.stringify(boatPosition)`),restored.run(`JSON.stringify((()=>{const p=dockedBoatPose(${name},'ferry');return {x:p.x,y:p.y};})())`));assert.equal(restored.run('canBoardIslandBoat()'),true);
}
const offshore=game();offshore.run('state.ferryTicket=true;boardFerry();player.x=1200;player.y=1200;boatPosition={x:1200,y:1200};exitBoat();advanceSwimming(FISH_CAST_DURATION);advanceSwimming(700);save()');const restored=game(null,offshore.snapshot());assert.equal(restored.run('boatPosition.x'),1200);assert.equal(restored.run('boatPosition.y'),1200);
});

function boatWaveGame(vessel='fishing'){
const g=game();
g.run(`state.catches={bass:5};state.speedboat=true;state.ferryRemaining=FERRY_RIDE_DURATION;boating=true;activeVessel='${vessel}';resetBoatMotion();boatMotion.heading=-Math.PI/2;boatMotion.velocity=140;frame=60;
const waveTime=frame*16.667,lip=beachWaveProfile(1100,0,waveTime).front;
player.x=lip;player.y=beachWaveSurfaceY(lip,0,waveTime)+BOAT_WAKE_HULLS[activeVessel].edge[0][0]+2;boatPosition={x:player.x,y:player.y};`);
return g;
}
test('coastal boat jumps scale with lip proximity, offshore approach, speed and vessel size',()=>{
const g=boatWaveGame();
const lip=g.run('boatWaveContact(player.x,player.y,boatMotion.heading,activeVessel,0,waveTime).strength');
const face=g.run('boatWaveContact(player.x+180,player.y,boatMotion.heading,activeVessel,0,waveTime).strength');
assert.ok(lip>face*3);
const impulse=(strength,heading,velocity,vessel)=>g.run(`boatWaveImpulse(${strength},${heading},${velocity},'${vessel}')`);
const fishing=impulse(lip,-Math.PI/2,140,'fishing');
assert.ok(fishing>impulse(lip,-Math.PI/2,140,'speedboat'));
assert.ok(impulse(lip,-Math.PI/2,140,'speedboat')>impulse(lip,-Math.PI/2,140,'ferry'));
assert.ok(fishing>impulse(lip,Math.PI/2,140,'fishing')*2);
assert.ok(fishing>impulse(lip,0,140,'fishing'));
assert.ok(fishing>impulse(face,-Math.PI/2,140,'fishing'));
assert.ok(fishing>impulse(lip,-Math.PI/2,35,'fishing'));
});
test('every boat jumps higher over coastal crests at each higher trim level in both trim directions',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const heights=[];
for(let trimStep=0;trimStep<10;trimStep++){
const g=boatWaveGame(vessel);
g.run(`boatMotion.trimStep=${trimStep};advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16)`);
assert.ok(g.run('boatMotion.waveVelocity')>0,`${vessel}, trim step ${trimStep}: crest launches boat`);
let peak=0;
// Keep the hull at the crossing so this measures a single ballistic jump.
for(let i=0;i<200;i++){
g.run('advanceBoatWaves(16)');
peak=Math.max(peak,g.run('boatMotion.waveHeight'));
if(g.run('boatMotion.waveHeight')===0)break;
}
assert.equal(g.run('boatMotion.waveHeight'),0,'higher trim still lands');
heights.push(peak);
}
for(let level=1;level<=5;level++)assert.ok(heights[level]>heights[level-1],`${vessel}: trim ${level} jumps higher`);
for(let step=6;step<10;step++)assert.equal(heights[step],heights[10-step],`${vessel}: lowering trim restores the same jump height`);
}
});
test('trimmed coastal landings pitch bow-up and slap spray from stern to bow on every vessel',()=>{
for(const vessel of ['fishing','speedboat','ferry'])for(const trim of [1,3,5]){
const g=boatWaveGame(vessel);
g.run(`boatMotion.trimStep=${trim};advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16);advanceBoatWaves(100)`);
assert.ok(Math.abs(g.run(`boatWavePitch('${vessel}')`)-trim*.065)<1e-9);
g.run('for(let i=0;i<250&&!boatMotion.waveLanding;i++)advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.waveHeight'),0);
assert.ok(g.run('boatMotion.waveLanding'));
assert.equal(g.run('boatMotion.waveLanding.duration'),100+trim*40);
assert.equal(g.run('boatMotion.waveLanding.next'),1,'stern touches first');
assert.equal(g.run('boatMotion.spray.filter(p=>p.wave&&!p.bow).length'),5);
const pitch=g.run(`boatWavePitch('${vessel}')`);
g.run('advanceBoatWaves(boatMotion.waveLanding.duration/2)');
assert.ok(g.run(`boatWavePitch('${vessel}')`)<pitch,'bow rotates toward water');
assert.equal(g.run('boatMotion.waveLanding.next'),4);
g.run('advanceBoatWaves(400)');
assert.equal(g.run('boatMotion.waveLanding'),null);
assert.equal(g.run(`boatWavePitch('${vessel}')`),0);
assert.equal(g.run('boatMotion.spray.filter(p=>p.wave&&!p.bow).length'),40);
const positions=g.run(`boatMotion.waveSplashes.map(p=>(p.x-player.x)*Math.cos(boatMotion.heading)+(p.y-player.y)*Math.sin(boatMotion.heading))`);
assert.equal(positions.length,8);
assert.equal(positions[0],g.run('BOAT_WAKE_HULLS[activeVessel].edge.at(-1)[0]'));
assert.equal(positions[7],g.run('BOAT_WAKE_HULLS[activeVessel].edge[0][0]'));
for(let i=1;i<positions.length;i++)assert.ok(positions[i]>positions[i-1]);
}
});
test('coastal landing pose restores the canvas and clears when leaving or resetting a boat',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=boatWaveGame(vessel);
g.run(`boatMotion.waveHeight=10;boatMotion.wavePitch=.325;boatMotion.waveFlightAge=100;
let depth=0,minDepth=0;ctx.save=()=>{depth++};ctx.restore=()=>{depth--;minDepth=Math.min(minDepth,depth)};
${vessel==='fishing'?'fishingBoatArt':vessel==='ferry'?'ferryArt':'speedboatArt'}(player.x,player.y)`);
assert.equal(g.run('depth'),0,'renderer balances its canvas saves');
assert.equal(g.run('minDepth'),0,'renderer never restores beyond its own canvas saves');
g.run('boatMotion.waveHeight=.1;boatMotion.waveVelocity=-100;advanceBoatWaves(16)');
assert.ok(g.run('boatMotion.waveLanding'));
g.run('boating=false;advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.waveLanding'),null);
assert.equal(g.run(`boatWavePitch('${vessel}')`),0);
g.run('resetBoatMotion()');assert.equal(g.run(`boatWavePitch('${vessel}')`),0);
}
});
test('crossing a coastal crest throws bow spray, jumps once, and splashes at the landing position',()=>{
const g=boatWaveGame();
g.run('advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16)');
assert.ok(g.run('boatMotion.waveVelocity')>50);
assert.ok(g.run('boatMotion.spray.filter(p=>p.wave).length')>0&&g.run('boatMotion.spray.length')<96);
assert.ok(Math.abs(g.run('boatMotion.spray[0].y-player.y+25'))<.001,'impact is at the bow');
g.run('const initialSpray=boatMotion.spray.length;player.y-=20;boatPosition={x:player.x,y:player.y};advanceBoatWaves(250)');
assert.ok(g.run('boatMotion.waveHeight')>10);
assert.ok(g.run('boatMotion.spray.length')>g.run('initialSpray'));
g.run('for(let i=0;i<40;i++){player.y-=2;advanceBoatWaves(16);}for(let i=0;i<120;i++)advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.waveHeight'),0);
assert.equal(g.run('boatMotion.waveSerial'),2,'one impact and one landing');
assert.equal(g.run('boatMotion.spray.filter(p=>p.wave).length'),328);
assert.equal(g.run('boatMotion.spray.at(-1).y'),g.run('player.y'));
});
test('coastal jumps ignore stationary fishing and anchoring, clear on exit, and do not cross wave wraps',()=>{
for(const setup of ['boatMotion.velocity=0','fishingActive=true','boatAnchor={x:0,y:0,elapsed:0,casting:true}']){
const g=boatWaveGame();g.run(`advanceBoatWaves(16);${setup};player.y-=4;advanceBoatWaves(16)`);
assert.equal(g.run('boatMotion.waveHeight||0'),0,setup);
}
const g=boatWaveGame();g.run('advanceBoatWaves(16);player.y-=200;advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.waveHeight||0'),0);
g.run('boatMotion.waveHeight=20;boatMotion.waveVelocity=30;boating=false;advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.waveHeight'),0);assert.equal(g.run('boatMotion.waveContacts'),null);
g.run('resetBoatMotion()');assert.equal(g.run('boatMotion.spray.length'),0);
});
test('airborne boat render lifts the hull and rider above a water-fixed shadow without emitting wakes',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=boatWaveGame(vessel);
g.run(`boatMotion.waveHeight=20;boatMotion.waveVelocity=40;boatMotion.waveSplashes=[{x:player.x,y:player.y,age:100,impact:80}];
let hullY,shadowY,riderY;const originalHull=beginBoatHull,originalShadow=drawBoatShadow,originalRider=drawSeatedBoatRider;
beginBoatHull=(x,y,...args)=>{hullY=y;originalHull(x,y,...args);};drawBoatShadow=(x,y,...args)=>{shadowY=y;originalShadow(x,y,...args);};drawSeatedBoatRider=(x,y,...args)=>{riderY=y;originalRider(x,y,...args);};
${vessel==='fishing'?'fishingBoatArt':vessel==='ferry'?'ferryArt':'speedboatArt'}(player.x,player.y);
recordHullWake(boatMotion,{x:player.x-12,y:player.y},player,0,activeVessel);`);
assert.equal(g.run('shadowY'),g.run('player.y'));
const deckY=g.run('player.y-20')-(vessel==='ferry'?g.run('FERRY_DECK_OFFSET'):0);
assert.equal(g.run('hullY'),deckY);
assert.ok(Math.abs(g.run('riderY')-(deckY-g.run('Math.sin(boatMotion.heading)')*(vessel==='ferry'?19:vessel==='speedboat'?11:3)-2))<1e-8);
assert.equal(g.run('boatMotion.wake.length'),0);
assert.equal(g.run('boatMotion.waveHeight'),20,'rendering does not advance flight');
}
});

test('coastal flight keeps settling while an anchor is thrown or fishing starts',()=>{
for(const mode of ['anchor','fishing']){
const g=boatWaveGame();g.run('advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16)');
if(mode==='anchor')g.run("boatAnchor={x:player.x+100,y:player.y,elapsed:0,casting:true};advanceBoatAnchor(100)");
else g.run('fishingActive=true;stopBoatPropulsion();advanceBoatMotion(100)');
assert.ok(g.run('boatMotion.waveHeight')>0);
assert.equal(g.run('fishingAngler().y'),g.run('player.y-boatMotion.waveHeight'));
g.run('boatAnchor=null;for(let i=0;i<120;i++)advanceBoatMotion(16)');
assert.equal(g.run('boatMotion.waveHeight'),0);
assert.equal(g.run('boatMotion.waveSerial'),2);
}
});

test('bow wave spray renders immediately above the hull and pushes water mostly outward',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=boatWaveGame(vessel);
g.run('advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16)');
assert.ok(g.run('boatMotion.spray.filter(p=>p.bow).length')>0&&g.run('boatMotion.spray.length')<96);
assert.ok(g.run('boatMotion.spray.every(p=>p.vz>0&&p.size>=.2)'));
assert.ok(g.run('boatMotion.spray.some(p=>p.vx<0)&&boatMotion.spray.some(p=>p.vx>0)'));
assert.ok(g.run('boatMotion.spray.every(p=>Math.abs(p.vx)>Math.abs(p.vy)*2)'), 'outward spray dominates forward carry at the offshore bow');
g.run(`let drops=0;const originalEllipse=ellipse;ellipse=(...args)=>{drops++;originalEllipse(...args);};
drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,false);`);
assert.equal(g.run('drops'),0,'bow spray is not buried under the boat');
g.run('drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,true)');
assert.equal(g.run('drops'),g.run('boatMotion.spray.length'),'droplets are visible in the impact frame');
assert.equal(g.run('boatMotion.spray[0].age'),0,'rendering does not age spray');
}
});

for(const phase of ['casting','retrieving'])test(`anchor ${phase} keeps ambient animations running while the boat waits`,()=>{
const g=game();
g.run(`state.catches={bass:5};launchBoat();player.x=600;player.y=350;boatPosition={x:600,y:350};state.surfRental=true;throwBoatAnchor();`);
if(phase==='retrieving')g.run('boatAnchor.casting=false;retrieveBoatAnchor()');
const before=g.run('({surf:surfClock,dragon:petDragonPhase,frame,wave:surfWaveY(1200,0)})');
g.run('keys.add("right");advanceSwimming(200);driveBoat(200,1,1);moveExplorer(20,0);draw()');
assert.equal(g.run('surfClock'),before.surf+200);
assert.ok(g.run('petDragonPhase')>before.dragon);
assert.equal(g.run('frame'),before.frame+1);
assert.notEqual(g.run('surfWaveY(1200,0)'),before.wave);
assert.equal(g.run('boatAnchor.'+(phase==='casting'?'elapsed':'retrieveElapsed')),200);
assert.equal(g.run('player.x'),600);assert.equal(g.run('player.y'),350);
assert.equal(g.run('boatPosition.x'),600);assert.equal(g.run('boatPosition.y'),350);
});

test('bow wave spray stays mostly lateral at every heading and in reverse',()=>{
const g=boatWaveGame();
for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5])for(const velocity of [-70,35,140,206.5]){
g.run(`boatMotion.spray=[];boatMotion.velocity=${velocity};emitBoatWaveSpray(player.x,player.y,${heading},80)`);
assert.ok(g.run(`boatMotion.spray.every(p=>Math.abs(-Math.sin(${heading})*p.vx+Math.cos(${heading})*p.vy)>Math.abs(Math.cos(${heading})*p.vx+Math.sin(${heading})*p.vy)*2)`), `heading ${heading}, speed ${velocity}`);
}
});

test('wave impact spray forms a dense sheet along both sides of the full hull',()=>{
for(const vessel of ['fishing','speedboat','ferry'])for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI]){
const g=boatWaveGame(vessel);
g.run(`boatMotion.heading=${heading};emitBoatWaveSpray(player.x,player.y,boatMotion.heading,80);
const c=Math.cos(boatMotion.heading),s=Math.sin(boatMotion.heading),hull=BOAT_WAKE_HULLS[activeVessel].edge;
const along=boatMotion.spray.map(p=>(p.x-player.x)*c+(p.y-player.y)*s);
const across=boatMotion.spray.map(p=>-(p.x-player.x)*s+(p.y-player.y)*c);`);
const length=g.run('hull[0][0]-hull.at(-1)[0]');
assert.ok(g.run('boatMotion.spray.length')>=length*2);
assert.ok(Math.abs(g.run('Math.max(...along)'))<1e-8);
assert.ok(Math.abs(g.run('Math.min(...along)')+length)<1e-8);
for(let section=0;section<4;section++)for(const side of [-1,1]){
assert.ok(g.run(`along.some((a,i)=>a<=-${length*section/4}+1e-8&&a>=-${length*(section+1)/4}-1e-8&&across[i]*${side}>0)`), `${vessel}: section ${section}, side ${side}`);
}
}
});

test('outward wave spray clears the passing hull and is masked behind the raised deck',()=>{
for(const vessel of ['fishing','speedboat','ferry'])for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI]){
const g=boatWaveGame(vessel);
g.run(`boatMotion.heading=${heading};emitBoatWaveSpray(player.x,player.y,boatMotion.heading,80);
const c=Math.cos(boatMotion.heading),s=Math.sin(boatMotion.heading),edge=BOAT_WAKE_HULLS[activeVessel].edge;
const passingHullClear=t=>boatMotion.spray.every(p=>{
const along=edge[0][0]+(p.x+p.vx*t-player.x-c*140*t)*c+(p.y+p.vy*t-player.y-s*140*t)*s;
if(along<edge.at(-1)[0]||along>edge[0][0])return true;
const pair=edge.findIndex(point=>point[0]<=along),j=Math.max(1,pair),[ax,ay]=edge[j-1],[bx,by]=edge[j];
const width=ay+(by-ay)*(ax-along)/(ax-bx);
return Math.abs(-(p.x+p.vx*t-player.x-c*140*t)*s+(p.y+p.vy*t-player.y-s*140*t)*c)>=width+.39;
});`);
for(const t of [0,.01,.05,.15,.3,.5]){
assert.ok(g.run(`passingHullClear(${t})`), `${vessel}: spray stays outside as hull passes at ${t}s`);
}
g.run(`boatMotion.waveHeight=18;boatMotion.roll=.2;boatPosition={x:player.x,y:player.y};
let clipRule,outline=[],points=[];ctx.rect=()=>{};ctx.moveTo=(x,y)=>{points=[[x,y]];};ctx.lineTo=(x,y)=>points.push([x,y]);ctx.clip=rule=>{clipRule=rule;outline=points.slice();};
drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,true);`);
assert.equal(g.run('clipRule'),'evenodd');
assert.ok(g.run('inside(boatPosition.x,boatPosition.y-boatMotion.waveHeight-2,outline)'),'deck is excluded from foreground spray');
}
});

test('wave spray progresses from bow to stern with hull crossing rather than elapsed time',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=boatWaveGame(vessel);
g.run('advanceBoatWaves(16);player.y-=4;advanceBoatWaves(16)');
const first=g.run('boatMotion.spray.length');
assert.ok(first>0&&first<30);
g.run('advanceBoatWaves(40)');assert.equal(g.run('boatMotion.spray.length'),first,'no new hull section has crossed');
g.run('player.y-=12;advanceBoatWaves(16)');
const middle=g.run('boatMotion.spray.length');
assert.ok(middle>first);
assert.ok(g.run('boatMotion.waveSpraySweep.next')<g.run('Math.ceil(BOAT_WAKE_HULLS[activeVessel].edge[0][0]-BOAT_WAKE_HULLS[activeVessel].edge.at(-1)[0])'));
g.run('for(let i=0;i<45;i++){player.y-=2;advanceBoatWaves(16);}');
assert.equal(g.run('boatMotion.waveSpraySweep'),null);
assert.equal(g.run('boatMotion.spray.filter(p=>p.bow).length'),g.run('(BOAT_WAKE_HULLS[activeVessel].edge[0][0]-BOAT_WAKE_HULLS[activeVessel].edge.at(-1)[0])*6'));
assert.ok(g.run('boatMotion.spray.some(p=>!p.bow)')||g.run('boatMotion.waveHeight')>0);
}
});

test('progressive wave spray originates at the tapered hull rather than the maximum beam',()=>{
for(const vessel of ['fishing','speedboat','ferry'])for(const heading of [0,Math.PI/4,Math.PI/2,Math.PI]){
const g=boatWaveGame(vessel);
g.run(`boatMotion.heading=${heading};emitBoatWaveSpray(player.x,player.y,boatMotion.heading,80);
const edge=BOAT_WAKE_HULLS[activeVessel].edge,c=Math.cos(boatMotion.heading),s=Math.sin(boatMotion.heading);`);
assert.ok(g.run(`boatMotion.spray.every(p=>{
const along=edge[0][0]+(p.x-player.x)*c+(p.y-player.y)*s;
const j=Math.max(1,edge.findIndex(point=>point[0]<=along+1e-8));
const [ax,ay]=edge[j-1],[bx,by]=edge[j],width=ay+(by-ay)*(ax-along)/(ax-bx);
const across=Math.abs(-(p.x-player.x)*s+(p.y-player.y)*c);
return Math.abs(across-width-.4)<1e-8;
})`), `${vessel}: every spray origin follows the hull outline`);
assert.ok(g.run('Math.hypot(boatMotion.spray[0].x-player.x,boatMotion.spray[0].y-player.y)')<.5,'first spray starts at the pointed nose');
}
});

test('wave spray mixes abundant varied droplets and fading mist with shorter outward reach',()=>{
for(const vessel of ['fishing','speedboat','ferry']){
const g=boatWaveGame(vessel);
g.run('emitBoatWaveSpray(player.x,player.y,boatMotion.heading,80);const mist=boatMotion.spray.filter(p=>p.mist),drops=boatMotion.spray.filter(p=>!p.mist);');
assert.equal(g.run('boatMotion.spray.length'),g.run('(BOAT_WAKE_HULLS[activeVessel].edge[0][0]-BOAT_WAKE_HULLS[activeVessel].edge.at(-1)[0])*6'));
assert.equal(g.run('mist.length'),g.run('boatMotion.spray.length/3'));
assert.ok(g.run('drops.some(p=>p.size<.6)&&drops.some(p=>p.size>4)'),'fine drops and larger splashes');
assert.ok(g.run('mist.every(p=>p.size<.8&&p.life<.3)'),'short-lived fine mist');
assert.ok(g.run('drops.reduce((sum,p)=>sum+Math.hypot(p.vx,p.vy)*p.life,0)/drops.length')<25,'compact outward splash');
g.run(`boatMotion.spray=mist;for(const p of mist)p.age=p.life*.5;
let alphas=[];const oldEllipse=ellipse;ellipse=(...args)=>{alphas.push(ctx.globalAlpha);oldEllipse(...args);};drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,true);`);
assert.equal(g.run('alphas.length'),g.run('mist.length'));
assert.ok(g.run('alphas.every(alpha=>alpha>0&&alpha<.1)'),'mist fades as a translucent haze');
g.run('for(const p of mist)p.age=p.life;alphas=[];drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,true)');
assert.equal(g.run('alphas.length'),0,'mist disappears without a heavy landing splash');
}
});

for(const equipment of ['waterskis','wakeboard'])test(`${equipment} leaves scaled boat whitewater and spray that fades after release`,()=>{
const g=game();g.run(`state.${equipment}=true;visitWatersportsDock();startWakeboarding('${equipment}');for(let i=0;i<100;i++)advanceSwimming(40)`);
assert.equal(g.run('!!wakeboardRide'),true);
assert.ok(g.run('watersportsRiderWake.wake.length')>0);
assert.ok(g.run('watersportsRiderWake.bowWake.length')>0);
assert.equal(g.run('new Set(watersportsRiderWake.bowWake.map(w=>w.side)).size'),2);
assert.ok(g.run('watersportsRiderWake.bowWake.every(w=>w.scale>0&&w.scale<1&&Number.isFinite(w.velocity))'));
g.run('const riderWakeBefore=JSON.stringify(watersportsRiderWake);let riderSprayStrokes=0;ctx.stroke=()=>riderSprayStrokes++;drawBoatWake(watersportsRiderWake)');
assert.ok(g.run('riderSprayStrokes')>0);
assert.equal(g.run('JSON.stringify(watersportsRiderWake)'),g.run('riderWakeBefore'));
g.run('finishWakeboarding();const lingeringWake=JSON.stringify(watersportsRiderWake)');
assert.ok(g.run('watersportsRiderWake.bowWake.length')>0);
g.node('#challenge').showModal();g.run('advanceSwimming(400)');
assert.equal(g.run('JSON.stringify(watersportsRiderWake)'),g.run('lingeringWake'));
g.node('#challenge').close();g.run('advanceSwimming(3700)');
assert.equal(g.run('watersportsRiderWake.bowWake.length+watersportsRiderWake.wake.length'),0);
g.run('resetWatersports()');assert.equal(g.run('watersportsRiderWake.distance||0'),0);
});

for(const equipment of ['waterskis','wakeboard'])test(`${equipment} detailed rider animates above fixed bindings and renders every direction without advancing state`,()=>{
const g=game();g.run(`state.${equipment}=true;visitWatersportsDock();startWakeboarding('${equipment}');for(let i=0;i<80;i++)advanceSwimming(40)`);
assert.ok(g.run('wakeboardRide.riderPhase')>0);
g.run('const originalRiderPhase=wakeboardRide.riderPhase');g.node('#challenge').showModal();g.run('advanceSwimming(400)');
assert.equal(g.run('wakeboardRide.riderPhase'),g.run('originalRiderPhase'));g.node('#challenge').close();
g.run(`wakeboardRide.riderPhase=0;const firstPose=watersportsRiderPose(wakeboardRide);wakeboardRide.riderPhase=1;const secondPose=watersportsRiderPose(wakeboardRide)`);
assert.equal(g.run('JSON.stringify(firstPose.legs.map(l=>l.foot))'),g.run('JSON.stringify(secondPose.legs.map(l=>l.foot))'));
assert.notEqual(g.run('JSON.stringify(firstPose.chest)'),g.run('JSON.stringify(secondPose.chest)'));
g.run(`let riderDrawDepth=0;
ctx.save=()=>{riderDrawDepth++};ctx.restore=()=>{riderDrawDepth--;if(riderDrawDepth<0)throw Error('unbalanced rider transform')};
for(const method of ['translate','rotate','scale','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','ellipse','fillRect'])ctx[method]=(...values)=>{if(values.some(v=>typeof v==='number'&&!Number.isFinite(v)))throw Error('invalid rider geometry: '+method)};
for(const character of ['boy','girl'])for(let i=0;i<8;i++){
const heading=i*Math.PI/4;
wakeboardRide.heading=heading;
wakeboardRide.boat={x:player.x+130*Math.cos(heading),y:player.y+130*Math.sin(heading)};
const pose=watersportsRiderPose(wakeboardRide);
if(pose.shoulders.some(s=>s[1]-pose.head[1]<5))throw Error('shoulder overlaps face');
currentProfile().character=character;wakeboardRide.rider.vx=Math.cos(heading)*110;wakeboardRide.rider.vy=Math.sin(heading)*110;
for(const lean of [-1,0,1]){wakeboardRide.riderLean=lean;const beforeDraw=JSON.stringify(wakeboardRide);drawWatersports();if(JSON.stringify(wakeboardRide)!==beforeDraw)throw Error('drawing changed rider state');}
}`);
assert.equal(g.run('riderDrawDepth'),0);
g.run('finishWakeboarding();advanceSwimming(200);drawWakeboardCrash()');
assert.equal(g.run('riderDrawDepth'),0);
});

test('jet ski costs 150 once, persists across ages and resets, and isolates profiles',()=>{
const g=game();g.run('state.crystals=149;buyJetski()');assert.equal(g.run('state.jetski'),false);
g.run('state.crystals=250;buyJetski();buyJetski()');assert.equal(g.run('state.crystals'),100);assert.equal(g.run('state.jetski'),true);
let reloaded=game(null,g.snapshot());assert.equal(reloaded.run('state.jetski'),true);
g.run("switchAge('9-10')");assert.equal(g.run('state.jetski'),true);
g.run("$('#resetConfirm').showModal();$('#confirmReset').onclick()");assert.equal(g.run('state.jetski'),true);
g.node('#profileName').value='Jet Rider';g.run('createProfile()');assert.equal(g.run('state.jetski'),false);
});
test('jet ski launches at its separate island dock, renders, exits and reboards',()=>{
const g=game();g.run('state.crystals=150;buyJetski();player.x=JETSKI_DOCK.x;player.y=JETSKI_DOCK.y-18');
assert.equal(g.run('inside(player.x,player.y,mainPoly)'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.run('nearby()'),105);
g.run('launchJetski()');assert.equal(g.run('activeVessel'),'jetski');assert.equal(g.run('boating'),true);assert.equal(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'),true);
g.run('draw();advanceSwimming(600);exitBoat()');assert.equal(g.run('boating'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('boardOwnBoat()');assert.equal(g.run('boating'),true);assert.equal(g.run('activeVessel'),'jetski');
g.run('returnBoat()');assert.equal(g.run('player.x'),g.run('JETSKI_DOCK.x'));
});
test('jet ski has a fixed top speed, tighter turning, biggest beach wave impulse and no trim',()=>{
const g=game();
for(let trim=0;trim<=5;trim++)assert.equal(g.run(`boatTopSpeed(${trim},'jetski')`),250);
g.run("state.jetski=true;activeVessel='jetski';boating=true;player.x=1300;player.y=1400;boatPosition={x:1300,y:1400};resetBoatMotion();boatMotion.engineStage='running';boatMotion.velocity=200;driveBoat(500,1,1);cycleBoatTrim();updateWaterControls();updateFerryPassUI();draw()");
assert.ok(g.run('boatMotion.turnRate')>3.4);assert.equal(g.run('boatMotion.trimStep'),0);assert.equal(g.node('#mapBoatTrim').hidden,true);assert.equal(g.node('#boatTrimInstrument').hidden,true);
for(const vessel of ['ferry','fishing','speedboat'])assert.ok(g.run('boatWaveImpulse(1,-Math.PI/2,150,"jetski")')>g.run(`boatWaveImpulse(1,-Math.PI/2,150,'${vessel}')*1.6`));
assert.ok(g.run('boatMotion.wake.length')>0);assert.ok(g.run('boatMotion.wake.every(w=>w.scale===.6)'));
});
test('holding a tight jet ski turn slides the stern into a bow pivot, then releases it',()=>{
for(const steer of [-1,1]){
const g=game();
g.run("state.jetski=true;activeVessel='jetski';boating=true;resetBoatMotion();player.x=1300;player.y=1400;boatMotion.velocity=220");
g.run(`const turn=(frames,input)=>{for(let i=0;i<frames;i++)driveBoat(16,1,input)};
const bow=()=>[player.x+19*Math.cos(boatMotion.heading),player.y+19*Math.sin(boatMotion.heading)];
turn(24,${steer});`);
assert.ok(g.run('Math.abs(boatMotion.sternSlide)>.2&&Math.abs(boatMotion.sternSlide)<.3'));
g.run(`turn(80,${steer});const start=bow(),angle=boatMotion.heading;turn(40,${steer})`);
assert.ok(g.run('Math.hypot(bow()[0]-start[0],bow()[1]-start[1])<.01'));
assert.ok(g.run(`(boatMotion.heading-angle)*${steer}>2`));
g.run('turn(30,0);const release=bow();turn(10,0)');
assert.equal(g.run('boatMotion.sternSlide'),0);
assert.ok(g.run('Math.hypot(bow()[0]-release[0],bow()[1]-release[1])>30'));
}
});
test('airborne jet ski spins both ways while carrying takeoff momentum until splashdown',()=>{
for(const direction of [-1,1])for(const speed of [-50,150]){
const g=game();
g.run(`state.jetski=true;activeVessel='jetski';boating=true;resetBoatMotion();player.x=1300;player.y=1400;
boatMotion.velocity=${speed};boatMotion.waveHeight=25;driveBoat(300,-1,${direction})`);
assert.ok(g.run('boatMotion.heading')*direction>1.4);
assert.ok(Math.abs(g.run('player.x')-(1300+speed*.3))<.00001);
assert.equal(g.run('player.y'),1400);
assert.equal(g.run('boatMotion.velocity'),speed);
const alongHull=speed*Math.cos(g.run('boatMotion.heading'));
g.run('boatMotion.waveHeight=.1;boatMotion.waveVelocity=-30;advanceBoatWaves(16)');
assert.equal(g.run('boatMotion.velocity'),alongHull<0?alongHull*.4:alongHull);
assert.equal(g.run('boatMotion.flightHeading'),null);
}
});
test('a backward jet ski landing sheds most of its speed and allows a quick forward recovery',()=>{
const g=game();
g.run(`state.jetski=true;activeVessel='jetski';boating=true;resetBoatMotion();player.x=1150;player.y=1400;
boatMotion.velocity=200;boatMotion.waveHeight=25;driveBoat(550,1,1);
boatMotion.waveHeight=.1;boatMotion.waveVelocity=-30;advanceBoatWaves(16);`);
const landingX=g.run('player.x'),landingSpeed=g.run('boatMotion.velocity');
assert.ok(landingSpeed>=-80&&landingSpeed<-78,'splashdown sheds most of the speed');
g.run('driveBoat(40,0,0);driveBoat(40,-1,0);driveBoat(40,1,0)');
assert.ok(g.run('player.x')>landingX+8,'ski continues along the takeoff path');
assert.ok(g.run('boatMotion.velocity')<-65,'throttle inputs do not snap momentum to the reverse limit');
g.run('driveBoat(500,1,0)');
assert.ok(g.run('boatMotion.velocity')<0,'forward thrust is still braking');
g.run('const turnaroundX=player.x;driveBoat(400,1,0)');
assert.ok(g.run('boatMotion.velocity')>0);
assert.ok(g.run('player.x')<g.run('turnaroundX'),'the ski moves toward its bow after braking');
});
test('jet ski keeps its vessel and fuel through outer island parking and reload',()=>{
const g=game();g.run("state.crystals=150;buyJetski();player.x=JETSKI_DOCK.x;player.y=JETSKI_DOCK.y;launchJetski();advanceSwimming(600);player.x=1300;player.y=800;boatPosition={x:1300,y:800};driveBoat(1000,1,0);state.boatIsland='palm-cove';save()");
const fuel=g.run('currentProfile().fuel.jetski');assert.ok(fuel<100);const r=game(null,g.snapshot());assert.equal(r.run('activeVessel'),'jetski');assert.equal(r.run('currentProfile().fuel.jetski'),fuel);r.run('draw()');
});
test('jet ski repairs at its own dock without changing ownership or fuel, and full reset removes it',()=>{
const g=game();g.run("state.crystals=150;buyJetski();currentProfile().fuel.jetski=37;const target=boatRepairHome('jetski').berth;petDragonPosition={x:target.x-60,y:target.y-8};petDragonFire={elapsed:200,duration:850};checkBoatDragonFireHits();petDragonFire=null;nextPetDragonFire=1e9;advancePetDragonFire(BOAT_EXPLOSION_DURATION)");
assert.equal(g.run("boatRepairs.has('jetski')"),true);
g.run("advancePetDragonFire(BOAT_REPAIR_TIMING.arrival);draw();advancePetDragonFire(BOAT_REPAIR_TIMING.jetski);draw()");assert.equal(g.run("boatUnavailable('jetski')"),false);assert.equal(g.run('state.jetski'),true);assert.equal(g.run('currentProfile().fuel.jetski'),37);
g.run("requestProfileAction('reset');confirmProfileAction()");assert.equal(g.run('state.jetski'),false);assert.equal(g.run('currentProfile().fuel.jetski'),100);const r=game(null,g.snapshot());assert.equal(r.run('state.jetski'),false);
});

test('jet ski emits a constant center rooster tail without trim and a larger propulsion wake',()=>{
const g=game();g.run("state.jetski=true;activeVessel='jetski';boating=true;player.x=1300;player.y=1300;resetBoatMotion();boatMotion.engineStage='running';advanceBoatSpray(24)");
assert.ok(g.run('boatMotion.spray.filter(p=>p.jet).length')>=10,'idle engine has a continuous tail');
assert.equal(g.run('boatMotion.trimStep'),0);
g.run('boatMotion.throttle=1;boatMotion.velocity=200;advanceBoatSpray(24)');
assert.ok(g.run('boatMotion.spray.filter(p=>p.jet).every(p=>p.x===player.x-18&&p.y===player.y)'), 'one central stern nozzle');
g.run("recordHullWake(boatMotion,{x:1250,y:1300},player,0,'jetski');const before=JSON.stringify(boatMotion);jetskiArt(player.x,player.y);drawBoatTrimSpray(player.x,player.y,0,'jetski',true)");
assert.equal(g.run('JSON.stringify(boatMotion)'),g.run('before'),'rendering never emits or ages jet water');
assert.ok(g.run('boatMotion.wake.length>0&&boatMotion.wake.every(w=>w.jet&&w.scale===.6)'));
});
test('stern spray leaves the turned nozzle along its axis, including during an airborne spin',()=>{
const g=game();
g.run("boating=true;activeVessel='jetski';resetBoatMotion();boatMotion.velocity=150;boatMotion.heading=.8");
for(const steer of [-.58,.58])for(const airborne of [false,true]){
g.run(`boatMotion.steering=${steer};boatMotion.waveHeight=${airborne?12:0};boatMotion.flightHeading=${airborne?-.3:'null'};
boatMotion.jetWaterRemaining=450;boatMotion.spray=[];advanceJetskiJet(12)`);
assert.ok(g.run(`(()=>{
const nozzle=jetskiNozzlePose(player.x,player.y,boatMotion.heading,boatMotion.steering);
const travel=boatMotion.flightHeading??boatMotion.heading;
return boatMotion.spray.length>0&&boatMotion.spray.every(p=>{
const vx=p.vx-150*Math.cos(travel),vy=p.vy-150*Math.sin(travel);
return p.x===nozzle.x&&p.y===nozzle.y&&p.z===boatMotion.waveHeight+nozzle.height&&Math.abs(Math.atan2(vy*nozzle.dx-vx*nozzle.dy,vx*nozzle.dx+vy*nozzle.dy))<.08;
});
})()`));
}
});
test('jet ski briefly expels elevated water after takeoff, drains in air, and resumes on landing',()=>{
const g=game();g.run("state.jetski=true;activeVessel='jetski';boating=true;player.x=1300;player.y=1300;resetBoatMotion();boatMotion.engineStage='running';boatMotion.velocity=200;boatMotion.throttle=1;advanceBoatSpray(24);boatMotion.spray=[];boatMotion.waveHeight=30;advanceBoatSpray(24)");
assert.ok(g.run('boatMotion.spray.some(p=>p.jet&&p.z===31)'), 'airborne droplets start at the raised nozzle');
assert.ok(g.run('boatMotion.spray.every(p=>Math.abs(p.z+p.vz*p.life-p.gravity*p.life*p.life/2)<.00001)'), 'life ends at the water surface');
g.run('for(let i=0;i<30;i++)advanceBoatSpray(16)');assert.equal(g.run('boatMotion.jetWaterRemaining'),0);
const count=g.run('boatMotion.spraySerial');g.run('advanceBoatSpray(32)');assert.equal(g.run('boatMotion.spraySerial'),count);
g.run('boatMotion.waveHeight=0;advanceBoatSpray(24)');assert.ok(g.run('boatMotion.spraySerial')>count);
g.run("boatMotion.engineStage='off';advanceBoatSpray(24)");const stopped=g.run('boatMotion.spraySerial');g.run('advanceBoatSpray(24)');assert.equal(g.run('boatMotion.spraySerial'),stopped);
g.run('resetBoatMotion()');assert.equal(g.run('boatMotion.spray.length'),0);assert.equal(g.run('boatMotion.jetWaterRemaining||0'),0);
});

test('jet ski riders grip handlebars, plant both feet on the deck, and never draw a steering wheel',()=>{
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
const g=game();g.run(`state.jetski=true;activeVessel='jetski';boating=true;player.x=1300;player.y=1300;boatPosition={...player};resetBoatMotion();boatMotion.heading=${heading};boatMotion.steering=.4;
drawBoatSteeringWheel=()=>{throw Error('Jet skis use handlebars')};const shoes=[];const limb=characterLimb;characterLimb=(points,color,width)=>{if(color==='#293e43')shoes.push(points);limb(points,color,width)};
const before=JSON.stringify(boatMotion);jetskiArt(player.x,player.y);`);
assert.equal(g.run('JSON.stringify(boatMotion)'),g.run('before'));
assert.equal(g.run('shoes.length'),2);
const shoesOnDeck=g.run(`const projectDeck=boatHullProjection(boatMotion.heading,boatMotion.roll);
const deck=[[-16,-6],[0,-7],[12,-5],[19,0],[12,5],[0,7],[-16,6]].map(p=>projectDeck(...p));
shoes.every(shoe=>shoe.every(([x,y])=>deck.every(([ax,ay],i)=>{
const [bx,by]=deck[(i+1)%deck.length];
const dx=bx-ax,dy=by-ay;
return dx*(y-player.y-ay)-dy*(x-player.x-ax)>=1.4*Math.hypot(dx,dy);
})))`);
assert.ok(shoesOnDeck,'both shoes fit within the deck including their rounded ends');
g.run('boating=false;jetskiArt(player.x,player.y)');
}
});

test('surf paddling jump off uses keyboard and button to swim in place without pausing',()=>{
for(const touch of [false,true]){
const g=surfGame();g.run("player.y=beachShoreY(player.x)-140;surfSession.score=123;surfSession.paddleHeading=-Math.PI/2;keys.add('up');updateSurfUI()");
const position=g.run('JSON.stringify([player.x,player.y])');
assert.equal(g.node('#surfQuit').hidden,true);assert.equal(g.node('#surfPause').hidden,true);
g.run('handleSurfKey("p",{repeat:false,preventDefault(){}})');assert.equal(g.run('surfSession.paused'),false);
if(touch)g.node('#surfQuit').onclick();else g.run('handleSurfKey("x",{repeat:false,preventDefault(){}})');
assert.equal(g.run('surfSession'),null);assert.equal(g.run('swimming'),true);assert.equal(g.run('JSON.stringify([player.x,player.y])'),position);
assert.equal(g.run('keys.size'),0);assert.equal(g.run('state.surfRental'),true);assert.equal(g.run('state.surfBest'),123);
g.run('advanceSwimming(16);draw()');assert.equal(g.run('swimming'),true);
}
});

test('shallow water dismount leaves a nearby board and remount resumes the heat offshore',()=>{
const g=surfGame();
assert.ok(g.run('beachShoreY(player.x)-player.y>=SURF_SHALLOWS'));
g.run('surfSession.score=87;keys.add("down");advanceSurfing(500);draw()');
assert.equal(g.run('swimming&&surfSession===null&&nearby()===110'),true);
assert.ok(g.run('beachShoreY(floatingSurfboard.x)-floatingSurfboard.y>=SURF_SHALLOWS'));
g.run('player.x+=60;remountSurfboard()');assert.equal(g.run('surfSession'),null);
g.run('player.x-=60;near=nearby();interact();advanceSurfing(100)');
assert.equal(g.run('!swimming&&surfSession.phase==="paddling"&&floatingSurfboard===null'),true);
assert.equal(g.run('surfSession.score'),87);assert.equal(g.run('state.crystals'),0);
g.run('exitSurfing();resetSurfing()');assert.equal(g.run('floatingSurfboard'),null);
});

test('surf paddle-out resurfacing reveals gradually after the whitewater passes',()=>{
const g=surfGame();
g.run(`surfClock=1000;const lip=beachWaveProfile(1100,1,surfClock,true).front;
const x=lip+50,foam=beachWaveWhitewaterProfile(x,1,surfClock);
const y=t=>foam.y+foam.bottom-t*(foam.bottom-foam.top)`);
const reveal=t=>g.run(`beachWaveSubmersion(x,y(${t}),surfClock,.7)`);
assert.equal(reveal(.5).stage,'under');
assert.equal(reveal(1.1).stage,'emerging','paddler is still resurfacing beyond the foam');
assert.ok(reveal(.9).edge>0,'less than half of the board is revealed near the foam edge');
assert.ok(reveal(1.1).edge>reveal(1.6).edge);
assert.equal(reveal(1.71),null,'paddler becomes fully visible after the extended reveal');
assert.equal(g.run('beachWaveSubmersion(x,y(1.1),surfClock)'),null,'ordinary swimmers retain their reveal timing');
g.run(`player.x=x;player.y=y(1.1);const clips=[];ctx.rect=(...args)=>clips.push(args);drawSurfingWorld()`);
assert.ok(g.run('clips.some(r=>r[1]===-40&&r[3]===80&&r[2]>0&&r[2]<72)'), 'paddle-out rendering uses the extended reveal');
});

test('surf paddle-out stays visible across small unbroken wave sections',()=>{
const g=surfGame();
for(const time of [1000,4000,7000])for(const index of [0,1,2])for(const section of [-1,0,1]){
g.run(`surfClock=${time};const front${time}_${index}_${section+1}=beachWaveProfile(1100,${index},surfClock,true).front+${section}*600`);
const front=`front${time}_${index}_${section+1}`;
for(const offset of [-100,-40,180,300,450])for(const progress of [.1,.5,.9,1.3]){
g.run(`player.x=${front}+${offset};var surface=beachWaveSurfaceY(${front},${index},surfClock)+beachShoreY(player.x)-beachShoreY(${front});player.y=surface+10-${progress}*25`);
assert.equal(g.run('beachWaveSubmersion(player.x,player.y,surfClock,.7)'),null,`unbroken offset ${offset} at ${time}`);
}
}
g.run(`surfClock=1000;const breakX=beachWaveProfile(1100,1,surfClock,true).front+300;const trail=beachWaveWhitewaterProfile(breakX,1,surfClock);player.x=breakX;player.y=trail.y+(trail.top+trail.bottom)/2;let occupantClips=0;ctx.clip=()=>occupantClips++;clipBeachWaveOccupant(player.x,player.y)`);
assert.equal(g.run('occupantClips'),0,'the paddler renderer does not clip the unbroken section');
});

test('surf paddle-out speed HUD follows acceleration, coasting, and blocked movement',()=>{
const g=surfGame();assert.equal(g.node('#surfSpeed').textContent,'0%');
g.run('keys.add("up");advanceSurfing(80)');const accelerating=parseInt(g.node('#surfSpeed').textContent);
assert.ok(accelerating>0&&accelerating<100);
g.run('advanceSurfing(700)');assert.equal(g.node('#surfSpeed').textContent,'100%');
g.run('keys.clear();advanceSurfing(80)');const coasting=parseInt(g.node('#surfSpeed').textContent);assert.ok(coasting>0&&coasting<100);
g.run('advanceSurfing(900)');assert.equal(g.node('#surfSpeed').textContent,'0%');
g.run('player.y=beachShoreY(player.x)-580;keys.add("up");advanceSurfing(700)');assert.equal(g.node('#surfSpeed').textContent,'0%');
g.run('keys.clear();player.y=beachShoreY(player.x)-100;keys.add("right");keys.add("up");advanceSurfing(800)');assert.equal(g.node('#surfSpeed').textContent,'100%');
g.run('prepareSurfTakeoff();surfSession.speed=.425;updateSurfUI()');assert.equal(g.node('#surfSpeed').textContent,'50%');
});

test('surf heat counts down throughout beach paddling and ends safely at zero',()=>{
const g=surfGame();g.run('advanceSurfing(1000)');assert.equal(g.run('surfSession.remaining'),89000);assert.equal(g.node('#surfTime').textContent,'1:29');
g.run('keys.add("up");advanceSurfing(500)');assert.equal(g.run('surfSession.remaining'),88500);
g.node('#challenge').showModal();g.run('advanceSurfing(1000)');assert.equal(g.run('surfSession.remaining'),88500);g.node('#challenge').close();
g.run('prepareSurfPaddleOut(true);advanceSurfing(500)');assert.equal(g.run('surfSession.remaining'),88000,'returning to paddle-out does not reset or freeze the timer');
g.run('surfSession.remaining=20;surfSession.score=125;keys.add("up");advanceSurfing(1000)');
assert.equal(g.run('surfSession.remaining'),0);assert.equal(g.run('surfSession.phase'),'results');assert.equal(g.node('#surfTime').textContent,'0:00');
assert.equal(g.run('state.surfBest'),125);assert.equal(g.run('keys.size'),0);assert.equal(g.run('onMainlandBeach()'),true);
g.run('advanceSurfing(1000)');assert.equal(g.run('surfSession.remaining'),0);
});

test('jumping boats and jet skis cross islands while grounded hulls stop at shore',()=>{
for(const vessel of ['fishing','speedboat','ferry','jetski']){
const g=game();g.run(`state.catches={shark:5};state.speedboat=true;state.jetski=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';boating=true;resetBoatMotion();
const jumpIsland=boatIslands[1];player.x=jumpIsland.x-180;player.y=jumpIsland.y-30;boatPosition={x:player.x,y:player.y};moveBoat(360,0,0)`);
assert.ok(g.run('player.x')<g.run('jumpIsland.x-80'),`${vessel}: grounded hull stops`);
g.run('player.x=jumpIsland.x-180;boatMotion.waveHeight=70;boatMotion.waveVelocity=0;moveBoat(180,0,0)');
assert.equal(g.run('player.x'),g.run('jumpIsland.x'),`${vessel}: airborne hull enters island`);
assert.equal(g.run('boatPoseClear(player.x,player.y,0)'),false,'berth checks still reject land');
g.run('driveBoat(40,1,1)');assert.ok(g.run('boatMotion.heading')>0,'airborne steering works over land');
g.run('moveBoat(jumpIsland.x+180-player.x,jumpIsland.y-30-player.y,0);boatMotion.waveHeight=.1;boatMotion.waveVelocity=-40;advanceBoatWaves(16)');
assert.equal(g.run('boating'),true,`${vessel}: clears island and lands safely`);
assert.equal(g.run('boatExplosions.size'),0);
assert.ok(g.run('boatMotion.waveSplashes.length')>0);
}
});

test('island touchdowns explode boats and jet skis immediately and start free home repairs',()=>{
for(const vessel of ['fishing','speedboat','ferry','jetski'])for(const edge of [false,true]){
const g=game();g.run(`state.catches={shark:5};state.speedboat=true;state.jetski=true;state.ferryRemaining=FERRY_RIDE_DURATION;activeVessel='${vessel}';boating=true;resetBoatMotion();
player.x=boatIslands[1].x${edge?'-120':''};player.y=boatIslands[1].y;boatPosition={x:player.x,y:player.y};const impactPoint={...boatPosition};
boatMotion.waveHeight=.1;boatMotion.waveVelocity=-40;boatMotion.wavePitch=.2;advanceBoatWaves(16)`);
assert.equal(g.run('boating'),false,`${vessel}: hull ${edge?'edge':'center'} on land explodes`);
assert.equal(g.run(`boatIsExploding('${vessel}')`),true);
assert.equal(g.run(`boatExplosions.get('${vessel}').x`),g.run('impactPoint.x'));
assert.equal(g.run(`boatExplosions.get('${vessel}').elapsed`),g.run('BOAT_IGNITION_DURATION'));
assert.equal(g.run('swimming'),true);assert.equal(g.run('sharkWater(player.x,player.y)'),true);
assert.equal(g.run('swimmingTimberAt(player.x,player.y)'),false);
assert.equal(g.run('boatMotion.waveLanding'),undefined);
g.run('draw();petDragonFire=null;nextPetDragonFire=1e9;advancePetDragonFire(BOAT_EXPLOSION_DURATION-BOAT_IGNITION_DURATION)');
assert.equal(g.run(`boatRepairs.has('${vessel}')`),true);
g.run(`advancePetDragonFire(BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING['${vessel}'])`);
assert.equal(g.run(`boatUnavailable('${vessel}')`),false);
assert.equal(g.run(`vesselPose('${vessel}')[0]`),g.run(`boatRepairHome('${vessel}').berth.x`));
}
});

test('driven boats turn inward at map edges without losing speed',()=>{
const g=game();
g.run(`boating=true;activeVessel='ferry';state.ferryRemaining=FERRY_RIDE_DURATION;player.x=WORLD.right-52;player.y=700;
resetBoatMotion();boatMotion.engineStage='running';boatMotion.heading=0;boatMotion.velocity=140;
for(let i=0;i<20;i++)driveBoat(10,1,0);`);
assert.equal(g.run('boatMotion.velocity'),140);
assert.ok(g.run('Math.cos(boatMotion.heading)<0&&player.y!==700'));
assert.ok(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'));
g.run(`player.x=WORLD.right-52;player.y=700;boatMotion.heading=Math.PI;boatMotion.velocity=-65;
for(let i=0;i<30;i++)driveBoat(10,-1,0);`);
assert.equal(g.run('boatMotion.velocity'),-65);
assert.ok(g.run('Math.cos(boatMotion.heading)>0&&player.y!==700'));
assert.ok(g.run('boatPoseClear(player.x,player.y,boatMotion.heading)'));
});

test('airborne boat movement still respects timber, other hulls, ocean access and world edges',()=>{
const g=game();g.run('state.catches={shark:5};state.speedboat=true;state.jetski=true;activeVessel="jetski";boating=true;boatMotion.waveHeight=50');
assert.equal(g.run('boatPoseClear(dock.x,dock.y,0,"jetski",true)'),false);
assert.equal(g.run('boatPoseClear(...vesselPose("ferry"),"jetski",true)'),false);
assert.equal(g.run('boatPoseClear(WORLD.left+20,900,0,"jetski",true)'),false);
assert.equal(g.run('boatPoseClear(WORLD.right,900,0,"speedboat",true)'),false);
});

test('windsurfer costs 50 once and isolates ownership by age and explorer',()=>{
const g=game();g.run('state.crystals=49;buyWindsurfer()');assert.equal(g.run('state.windsurfer'),false);
g.run('state.crystals=80;buyWindsurfer();buyWindsurfer()');assert.equal(g.run('state.crystals'),30);
const reload=game(null,g.snapshot());assert.equal(reload.run('state.windsurfer'),true);
g.run("switchAge('9-10')");assert.equal(g.run('state.windsurfer'),false);
g.run("switchAge('11-12')");assert.equal(g.run('state.windsurfer'),true);
g.node('#profileName').value='Sailor';g.run('createProfile()');assert.equal(g.run('state.windsurfer'),false);
});
test('Sailing dock launches on the watersports island and saves a safe return',()=>{
const g=game();g.run('state.crystals=50;player.x=SAILING_DOCK.x;player.y=SAILING_DOCK.y-18;near=nearby();interact()');
assert.equal(g.run('near'),106);assert.equal(g.run('state.windsurfer'),true);assert.equal(g.run('windsurfSession'),null);
g.run('interact()');assert.equal(g.run('currentEnergyActivity()'),'windsurfing');assert.equal(g.run('windsurferClear(player.x,player.y,windsurfSession.heading)'),true);
assert.equal(g.run('inside(SAILING_DOCK.x,SAILING_DOCK.y-18,islandPolys[1])'),true);
g.run('save()');const reload=game(null,g.snapshot());assert.equal(reload.run('canWalk(player.x,player.y)'),true);assert.equal(reload.run('player.x'),440);
g.run('finishWindsurfing()');assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});
test('windsurfing accelerates forward, steers, brakes and leaves scaled boat foam without prop wash',()=>{
const g=game();g.run("state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();keys.add('w');for(let i=0;i<60;i++)advanceSwimming(16)");
assert.ok(g.run('player.y')>290);assert.ok(g.run('windsurfSession.bowWake.length')>0);assert.equal(g.run('windsurfSession.wake.length'),0);
assert.equal(g.run('windsurfSession.bowWake.every(w=>w.scale===.42)'),true);
const heading=g.run('windsurfSession.heading');g.run("keys.add('d');advanceSwimming(40)");assert.ok(g.run('windsurfSession.heading')>heading);
g.run("keys.clear();keys.add('s');for(let i=0;i<60;i++)advanceSwimming(16)");assert.equal(g.run('windsurfSession.velocity'),0);
g.run('ageBoatWake(windsurfSession,4000)');assert.equal(g.run('windsurfSession.bowWake.length'),0);
});
test('windsurfing keeps rented beach waves moving while the board is idle',()=>{
const g=game();
g.run('state.windsurfer=true;state.surfRental=true;player.x=440;player.y=212;startWindsurfing();const initialWave=surfWaveDistance(0),initialClock=surfClock');
assert.ok(g.run('windsurfSession'));
g.run('advanceSwimming(40)');
assert.equal(g.run('surfClock-initialClock'),40);
assert.ok(g.run('surfWaveDistance(0)<initialWave'));
});
test('windsurfing pauses, exits safely at exhaustion and clears on age changes',()=>{
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing()');
g.node('#challenge').open=true;g.run('advanceWindsurfing(1000);advancePower(1000)');assert.equal(g.run('windsurfSession.clock'),0);assert.equal(g.run('state.power'),100);
g.node('#challenge').open=false;g.run('state.power=.01;advanceSwimming(100)');assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('startWindsurfing()');assert.equal(g.run('windsurfSession'),null);
g.run("state.power=100;startWindsurfing();switchAge('9-10')");assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('swimming'),false);
});
test('windsurfer hull stops at shore, docks, bridges and boats',()=>{
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();windsurfSession.heading=-Math.PI/2;windsurfSession.velocity=125');
g.run("keys.add('w');for(let i=0;i<100&&!windsurfSession.crash;i++)advanceWindsurfing(16);advanceWindsurfing(100)");assert.ok(g.run('windsurfSession.crash.board.y')>215);assert.equal(g.run('windsurfSession.velocity'),0);assert.equal(g.run('windsurferClear(windsurfSession.crash.board.x,windsurfSession.crash.board.y,windsurfSession.heading)'),true);assert.ok(g.run('player.y')<g.run('windsurfSession.crash.board.y'),'rider continues forward after board stops');
assert.equal(g.run('windsurferClear(SAILING_DOCK.x,SAILING_DOCK.y,0)'),false);
assert.equal(g.run('windsurferClear(WATERSPORTS_DOCK.x+40,WATERSPORTS_DOCK.y+18,0)'),false);
g.run("state.upgrades=['bridge']");assert.equal(g.run('windsurferClear(woodlandBridge.x+7,woodlandBridge.y+60,0)'),false);
});
test('windsurfer mast stays forward and clew aft at every heading; rendering does not advance animation',()=>{
const g=game();for(let i=0;i<16;i++){
const heading=i*Math.PI/8;g.run(`globalThis.testRig=windsurferRig(0,0,${heading},1000)`);
assert.ok(g.run(`testRig.mast[0]*Math.cos(${heading})+(testRig.mast[1]+1)*Math.sin(${heading})`)>0);
assert.ok(g.run(`testRig.clew[0]*Math.cos(${heading})+(testRig.clew[1]+13)*Math.sin(${heading})`)<0);
g.run(`drawWindsurfer(300,300,${heading},1000)`);
}
g.run("state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();keys.add('w');advanceSwimming(1000)");
const before=g.run('JSON.stringify(windsurfSession)');g.run('drawPlayerWindsurfer();drawPlayerWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
});
test('repair windsurfers emit independent scaled boat wakes during simulation',()=>{
const g=game();g.run("globalThis.repair=createBoatRepair('fishing');repair.elapsed=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING.fishing+BOAT_REPAIR_TIMING.jump;for(let i=0;i<60;i++)advanceBoatRepair(repair,40)");
assert.equal(g.run('repair.crewWakes.every(m=>m.bowWake.length>0&&m.wake.length===0)'),true);
assert.notEqual(g.run('repair.crewWakes[0]'),g.run('repair.crewWakes[1]'));
const before=g.run('JSON.stringify(repair)');g.run("drawBoatRepairCrew(repair,{},1)");assert.equal(g.run('JSON.stringify(repair)'),before);
});
test('windsurfing blocks other travel entry points until returning to the dock',()=>{
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();visit(0);boardOwnBoat();launchSpeedboat();openFerry()');
assert.equal(g.run('currentEnergyActivity()'),'windsurfing');assert.equal(g.run('boating'),false);
});
test('Sailing purchase and return controls exist, and keyboard and touch share the same safe exit',()=>{
const html=fs.readFileSync('dist/index.html','utf8');assert.match(html,/id="buyWindsurfer"/);assert.match(html,/id="mapSailingStop"/);
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing()');
g.node('#mapSailingStop').onclick();assert.equal(g.run('windsurfSession'),null);
g.run('startWindsurfing();window.listeners.keydown.forEach(({handler})=>handler({key:"x",target:{tagName:"CANVAS"},preventDefault(){}}))');
assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run("startWindsurfing();$('#resetConfirm').showModal()");g.node('#confirmReset').onclick();assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('state.windsurfer'),false);
});

test('northwest wind keeps every windsurfer upwind of the rig and drives the leeward sail side',()=>{
const g=game();for(let i=0;i<32;i++){
g.run(`globalThis.rig=windsurferRig(0,0,${i*Math.PI/16},1000);globalThis.pose=windsurferRiderPose(rig,1000)`);
assert.ok(g.run('(pose.shoulder3[0]-pose.hip3[0])*SAILING_WIND.x+(pose.shoulder3[1]-pose.hip3[1])*SAILING_WIND.y')<0);
assert.equal(g.run('pose.face'),i*Math.PI/16);
// Feet stay on the upwind rail, independently of travel direction.
assert.equal(g.run('pose.feet3.every(f=>(-Math.sin(rig.heading)*f[0]+Math.cos(rig.heading)*f[1])*(-Math.sin(rig.heading)*SAILING_WIND.x+Math.cos(rig.heading)*SAILING_WIND.y)<=1e-9)'),true);
const cross=g.run('-Math.sin(rig.heading)*SAILING_WIND.x+Math.cos(rig.heading)*SAILING_WIND.y');
if(Math.abs(cross)>.12)assert.ok(g.run('rig.across')*cross>0);
}
});
test('windsurf idle balance dips the clew and releases only the aft grip on either tack',()=>{
const g=game();
for(const heading of [Math.PI*.75,Math.PI*1.75])for(const frontHand of [0,1]){
const samples=g.run(`[0,11,22,30].map(velocity=>{
const m={velocity,heading:${heading},frontHand:${frontHand}};
const r=windsurferRig(0,0,m.heading,0,m),p=windsurferRiderPose(r,0,m);
const front=p.hands[m.frontHand],back=p.hands[1-m.frontHand];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
return {height:r.clew3[2],angle:Math.abs(r.sail.angle),rise:p.shoulder3[2]-p.hip3[2],
frontHeld:front.gripping&&distance(front.hand3,r.grip3(.04))<1e-6,
backHeld:back.gripping,gap:distance(back.hand3,r.grip3(.32))};
})`);
const [idle,lifting,raised,sailing]=samples;
assert.ok(idle.height<=0&&idle.height>-1);
assert.ok(idle.angle>1.3&&idle.angle<Math.PI/2);
assert.ok(idle.gap>10&&idle.rise<sailing.rise-2);
assert.ok(samples.every(p=>p.frontHeld));
assert.ok(idle.height<lifting.height&&lifting.height<raised.height);
assert.ok(idle.angle>lifting.angle&&lifting.angle>raised.angle);
assert.ok(!idle.backHeld&&!lifting.backHeld&&!raised.backHeld);
assert.ok(sailing.backHeld&&sailing.gap<1e-6);
}
});

test('windsurf rear elbow tucks behind the bent torso and the forearm swings up to the boom',()=>{
const g=game();
for(const heading of [0,Math.PI/2,Math.PI,Math.PI*1.75])for(const frontHand of [0,1]){
const samples=g.run(`[0,16,22,26,30].map(velocity=>{
const m={velocity,heading:${heading},frontHand:${frontHand}};
const r=windsurferRig(0,0,m.heading,0,m),p=windsurferRiderPose(r,0,m);
const arm=p.hands[1-m.frontHand];
const upper=arm.elbow3.map((v,i)=>v-arm.start3[i]);
const lower=arm.hand3.map((v,i)=>v-arm.elbow3[i]);
const spine=p.shoulder3.map((v,i)=>v-p.hip3[i]);
const along=v=>v[0]*p.forward[0]+v[1]*p.forward[1];
const behind=(upper[2]*along(spine)-along(upper)*spine[2])/Math.hypot(spine[2],along(spine));
return {behind,rise:lower[2],upper:Math.hypot(...upper),lower:Math.hypot(...lower)};
})`);
assert.ok(samples[0].behind>2,'elbow sits behind the rider’s back');
assert.ok(Math.abs(samples[0].rise+6)<1e-6,'forearm hangs vertically');
for(const [i,sample] of samples.entries()){
assert.ok(Math.abs(sample.upper-6)<1e-6&&Math.abs(sample.lower-6)<1e-6);
if(i)assert.ok(sample.rise>samples[i-1].rise,'forearm swings upward throughout pickup');
}
assert.ok(samples.at(-1).rise>0,'hand reaches above the elbow at the boom');
}
});

test('windsurf launch, acceleration and braking reverse the idle pose without advancing it during drawing',()=>{
const g=game();
g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
globalThis.clewHeight=()=>{
const m=windsurfSession;
return windsurferRig(player.x,player.y,m.heading,m.clock,m).clew3[2];
};`);
assert.ok(g.run('clewHeight()')<=0);
g.run("keys.add('w');advanceWindsurfing(240)");
const height=g.run('clewHeight()');
assert.ok(height>0&&height<12);
g.run('drawPlayerWindsurfer();drawPlayerWindsurfer()');
assert.equal(g.run('clewHeight()'),height);
g.run('advanceWindsurfing(700)');
assert.ok(g.run('clewHeight()')>12);
g.run("keys.clear();keys.add('s');advanceWindsurfing(500)");
assert.equal(g.run('windsurfSession.velocity'),0);
assert.ok(g.run('clewHeight()')<=0);
});

test('windsurf back hand catches the opposite front rail before the mast hand moves aft',()=>{
const g=game();
for(const heading of [0,Math.PI/2])for(const oldFront of [0,1]){
g.run(`globalThis.m={heading:${heading},tack:-windsurferTack(${heading}),frontHand:${oldFront}};
advanceWindsurferRig(m,0);globalThis.back=m.flip.backHand;
globalThis.distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
globalThis.sample=t=>{m.flip.elapsed=t*SAIL_FLIP_DURATION;globalThis.r=windsurferRig(0,0,m.heading,0,m);
globalThis.p=windsurferRiderPose(r,0,m);return p.hands.map(h=>h.gripping)};`);
for(const [time,oldHeld,newHeld] of [[0,true,true],[.12,true,false],[.4,true,false],[.58,true,true],[.72,false,true],[.96,true,true]]){
g.run(`sample(${time})`);
assert.equal(g.run('p.hands[m.frontHand].gripping'),oldHeld);
assert.equal(g.run('p.hands[back].gripping'),newHeld);
if(time===.58){
assert.ok(g.run('distance(p.hands[m.frontHand].hand3,r.boomStart3)')<1e-6);
assert.ok(g.run('distance(p.hands[back].hand3,r.rail3(.12,m.flip.to))')<1e-6);
assert.equal(g.run('p.hands[back].front'),true);
}
}
g.run('sample(.999);globalThis.lastHands=p.hands;advanceWindsurferRig(m,SAIL_FLIP_DURATION*.001);globalThis.after=windsurferRiderPose(windsurferRig(0,0,m.heading,0,m),0,m)');
assert.equal(g.run('m.flip'),null);assert.equal(g.run('m.frontHand'),1-oldFront);
assert.ok(g.run('after.hands.every((h,i)=>distance(h.hand3,lastHands[i].hand3)<.1)'));
}
});
test('windsurf turns trigger one sail flip across either wind axis without chatter',()=>{
const g=game();for(const axis of [Math.PI/4,Math.PI*5/4]){
g.run(`globalThis.m={heading:${axis+.3},tack:windsurferTack(${axis+.3}),frontHand:0};globalThis.before=m.tack;m.heading=${axis-.3};advanceWindsurferRig(m,20)`);
assert.notEqual(g.run('m.flip'),null);assert.equal(g.run('m.flip.to'),-g.run('before'));
g.run('advanceWindsurferRig(m,SAIL_FLIP_DURATION)');assert.equal(g.run('m.tack'),-g.run('before'));
}
g.run('globalThis.m={heading:Math.PI/4,tack:1,frontHand:0};for(let i=0;i<100;i++){m.heading=Math.PI/4+Math.sin(i)*.05;advanceWindsurferRig(m,16)}');assert.equal(g.run('m.flip'),undefined);
});
test('windsurf speed responds to northwest wind and can steer out of the no-go zone at rest',()=>{
const g=game();assert.equal(g.run('windsurfDrive(Math.PI*5/4)'),0);assert.equal(g.run('windsurfDrive(Math.PI*3/4)'),1);assert.ok(g.run('windsurfDrive(Math.PI/4)')<1);
g.run("state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=420;player.y=800;windsurfSession.heading=Math.PI*5/4;keys.add('w');advanceWindsurfing(1000)");assert.equal(g.run('windsurfSession.velocity'),0);
const heading=g.run('windsurfSession.heading');g.run("keys.add('d');advanceWindsurfing(100)");assert.ok(g.run('windsurfSession.heading')>heading);
});
test('windsurf flip clocks and wind HUD pause in dialogs and clear safely on exit',()=>{
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();windsurfSession.heading=0;advanceWindsurferRig(windsurfSession,100);updateWaterControls()');
assert.equal(g.node('#sailingWindHud').hidden,false);assert.equal(g.node('#sailingWindStatus').textContent,'Release back hand');
const before=g.run('JSON.stringify(windsurfSession)');g.node('#challenge').open=true;g.run('advanceWindsurfing(1000);drawPlayerWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('advanceWindsurfing(300);updateWaterControls()');assert.equal(g.node('#sailingWindStatus').textContent,'Let the clew swing');
g.run('finishWindsurfing()');assert.equal(g.node('#sailingWindHud').hidden,true);
});
test('windsurfer uses the shared surfboard renderer for player and repair crews',()=>{
const g=game();g.run('globalThis.boards=[];const originalShortboard=drawSurfShortboard;drawSurfShortboard=(...args)=>{boards.push(args);originalShortboard(...args)};drawWindsurfer(400,500,0);drawRepairWindsurfer({board:{x:500,y:500},heading:1,alpha:1},1000,1)');
assert.equal(g.run('boards.length'),2);assert.equal(g.run('boards.every(args=>args[0]===false&&args[1]===.7)'),true);
});

test('windsurf rail shading stays below the deck through turns, wave pitch and loops',()=>{
const g=game();
const offsets=g.run(`(()=>{
const offsets=[];
let deck;
ctx.transform=(a,b,c,d)=>{deck={a,b,c,d}};
ctx.translate=(x,y)=>{
if(!deck)return;
offsets.push([deck.a*x+deck.c*y,deck.b*x+deck.d*y]);
deck=null;
};
drawWindsurferSail=()=>{};
for(let i=0;i<8;i++){
const heading=i*Math.PI/4;
drawWindsurfer(0,0,heading);
drawWindsurfer(0,0,heading,0,0,{velocity:175},{lift:9,pitch:.36});
drawWindsurfer(0,0,heading,0,0,{velocity:175,air:{height:40,flipElapsed:410,flipDuration:820}});
}
return offsets;
})()`);
assert.equal(offsets.length,24);
for(const [x,y] of offsets)assert.ok(Math.abs(x)<1e-8&&y>0,'rail projects straight down');
});

test('windsurf sail flips take the outside bow arc and keep the boom clear of the torso',()=>{
const g=game();
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const distanceToSegment=(p,a,b)=>{const d=b.map((v,i)=>v-a[i]),den=d.reduce((s,v)=>s+v*v,0);const t=Math.max(0,Math.min(1,p.reduce((s,v,i)=>s+(v-a[i])*d[i],0)/den));return Math.hypot(...p.map((v,i)=>v-a[i]-d[i]*t));};
for(const speed of [0,125,245])for(const axis of [Math.PI/4,Math.PI*5/4])for(const direction of [-1,1]){
g.run(`globalThis.m={heading:${axis-direction*.2},tack:windsurferTack(${axis+direction*.2}),frontHand:0,velocity:${speed}};advanceWindsurferRig(m,0)`);
for(let step=0;step<=100;step++){
g.run(`m.flip.elapsed=SAIL_FLIP_DURATION*${step/100};globalThis.r=windsurferRig(0,0,m.heading,0,m);globalThis.p=windsurferRiderPose(r,0,m)`);
if(step===48)assert.ok(g.run('r.along')>6,'clew passes forward of the mast, away from the aft rider');
const v=JSON.parse(g.run('JSON.stringify({mast:r.boomStart3,clew:r.clew3,hip:p.hip3,shoulder:p.shoulder3})'));
const {hip,shoulder,mast,clew}=v;
for(let body=0;body<=25;body++)assert.ok(distanceToSegment(lerp(hip,shoulder,body/25),mast,clew)>3.5,`boom crosses torso: speed ${speed}, axis ${axis}, direction ${direction}, step ${step}`);
}
}
});

test('windsurf skeleton keeps human arm lengths, planted feet and a compact balanced torso throughout flips',()=>{
const g=game();
g.run(`globalThis.bodySamples=[];
for(let i=0;i<32;i++)for(const speed of [0,70,175,245])for(const phase of [-1,0,.1,.35,.5,.7,.9,1]){
const h=i*Math.PI/16,m={heading:h,tack:windsurferTack(h),frontHand:0,velocity:speed,trim:speed>175?1:0,steering:Math.sin(h)};
if(phase>=0)m.flip={from:-m.tack,to:m.tack,elapsed:phase*SAIL_FLIP_DURATION,backHand:1};
const rig=windsurferRig(0,0,h,1000,m),p=windsurferRiderPose(rig,1000,m);
bodySamples.push(p);
}`);
const samples=JSON.parse(g.run('JSON.stringify(bodySamples)'));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(const p of samples){
assert.ok(distance(p.hip3,p.shoulder3)<10.5,'torso must not stretch to reach the boom');
for(const arm of p.hands){
assert.ok(Math.abs(distance(arm.start3,arm.elbow3)-6)<1e-6,'upper arm keeps its length');
assert.ok(Math.abs(distance(arm.elbow3,arm.hand3)-6)<1e-6,'forearm keeps its length');
assert.ok(distance(arm.hand3,arm.target)<1e-6,'held grip stays reachable without stretching');
}
for(let i=0;i<2;i++){
const leg=p.legs[i];assert.ok(distance(leg.foot3,p.feet3[i])<1e-6,'feet stay on the board');
assert.ok(Math.abs(distance(leg.hip3,leg.knee3)-5.4)<1e-6);assert.ok(Math.abs(distance(leg.knee3,leg.foot3)-5.4)<1e-6);
}
}
});
test('windsurf rider balances against sail pressure and reduces lean while handling the rig',()=>{
const g=game();g.run(`globalThis.m={heading:Math.PI*7/4,tack:windsurferTack(Math.PI*7/4),frontHand:0,velocity:125};
globalThis.loaded=windsurferRiderPose(windsurferRig(0,0,m.heading,0,m),0,m);
m.velocity=0;globalThis.idle=windsurferRiderPose(windsurferRig(0,0,m.heading,0,m),0,m);
m.velocity=125;m.flip={from:-m.tack,to:m.tack,elapsed:SAIL_FLIP_DURATION*.5,backHand:1};globalThis.handling=windsurferRiderPose(windsurferRig(0,0,m.heading,0,m),0,m);`);
assert.ok(g.run('loaded.load')>g.run('idle.load'));assert.ok(g.run('loaded.load')>g.run('handling.load'));
assert.ok(g.run('loaded.hip3[2]')<g.run('idle.hip3[2]'),'knees bend under pressure');
});
test('windsurf sail fabric, inset panel and printed details render with fully opaque colors',()=>{
const g=game();g.run('globalThis.sailPaint=[];const oldFill=ctx.fill;ctx.fill=()=>{sailPaint.push(ctx.fillStyle);oldFill()};drawWindsurferSail(windsurferRig(0,0,0));');
const paint=JSON.parse(g.run('JSON.stringify(sailPaint)'));
assert.equal(paint[0],'#ed963f');
assert.ok(paint.includes('#dbecef'));
for(const color of paint)assert.match(color,/^#[0-9a-f]{6}$/i);
});

test('windsurf sail print follows the fabric through both tacks, wave pitch and an airborne loop',()=>{
const g=game();
g.run(`let matrix;ctx.transform=(...m)=>matrix=m;
function printError(heading,air,wave){
const rig=windsurferRig(400,500,heading,320,{velocity:120,air},wave);
drawWindsurferPanels(rig);
const [a,b,c,d,x,y]=matrix;
return Math.max(...rig.outlineLocal.map(([u,h])=>{
const [px,py]=rig.project(rig.sailPoint3(u,h));
return Math.hypot(px-(x+a*u+c*h),py-(y+b*u+d*h));
}));
}`);
for(const heading of [0,.8,2.4,Math.PI,-1.6]){
assert.ok(g.run(`printError(${heading},null,{pitch:.36,lift:9})`)<1e-8);
assert.ok(g.run(`printError(${heading},{height:40,flipElapsed:350,flipDuration:820})`)<1e-8);
}
});

test('windsurf hands grip the rider-facing boom rail while sailing on either tack',()=>{
const g=game();g.run(`globalThis.railChecks=[];
for(let i=0;i<32;i++){
const h=i*Math.PI/16,m={heading:h,tack:windsurferTack(h),frontHand:0,velocity:70};
const r=windsurferRig(0,0,h,0,m),p=windsurferRiderPose(r,0,m);
const side=v=>v.reduce((n,x,j)=>n+(x-r.tack3[j])*r.sailNormal[j],0);
railChecks.push(p.hands.filter(a=>a.gripping).every(a=>side(a.hand3)*side(p.shoulder3)>0));
const rails=[r.rail3(.5,-1),r.rail3(.5,1)];railChecks.push(side(rails[0])*side(rails[1])<0);
}`);assert.equal(g.run('railChecks.every(Boolean)'),true);
});
test('windsurf fabric clips hidden arms but keeps foreground arms visible on either sail face',()=>{
const g=game();g.run(`globalThis.clips=[];ctx.clip=rule=>clips.push(rule);globalThis.r=windsurferRig(0,0,0);
globalThis.center=r.tip3.map((v,i)=>(v+r.tack3[i]+r.clew3[i])/3);
globalThis.front=center.map((v,i)=>v+(i===0?0:10));globalThis.back=center.map((v,i)=>v-(i===0?0:10));`);
assert.ok(g.run('windsurfSailSide(r,front)')>0);assert.ok(g.run('windsurfSailSide(r,back)')<0);
assert.equal(g.run('JSON.stringify(r.project(front))'),g.run('JSON.stringify(r.project(back))'));
g.run('withWindsurfSailOcclusion(r,front,()=>{});');assert.equal(g.run('clips.length'),0);
g.run('withWindsurfSailOcclusion(r,back,()=>{});');assert.deepEqual(JSON.parse(g.run('JSON.stringify(clips)')),['evenodd']);
g.run("clips=[];drawWindsurfLimb(r,back,front,'#f2c992',2)");assert.equal(g.run('clips.length'),1,'arm crossing the sail splits into clipped and visible sections');
});

test('foreground windsurf fabric masks every rider stroke and fill during a handoff',()=>{
const g=game();
g.run(`globalThis.stack=[];globalThis.masked=false;globalThis.draws=[];
ctx.save=()=>stack.push(masked);ctx.restore=()=>{masked=stack.pop()};
ctx.clip=rule=>{if(rule==='evenodd')masked=true};
ctx.fill=ctx.stroke=()=>draws.push(masked);
for(let i=0;i<16;i++){
const h=i*Math.PI/8,tack=windsurferTack(h);
const m={heading:h,tack,frontHand:0,flip:{from:tack,to:-tack,elapsed:.58*SAIL_FLIP_DURATION,backHand:1}};
const rig=windsurferRig(0,0,h,0,m);
if(windsurfSailSide(rig,rig.grip3(.5))<0)drawWindsurfRider(rig,0,m);
}`);
assert.ok(g.run('draws.length')>0);
assert.ok(g.run('draws.every(Boolean)'));
assert.equal(g.run('masked'),false);
});

test('windsurf full trim and airborne rake keep both hands on the same tack and the whole rider behind foreground fabric',()=>{
const g=game();
g.run(`globalThis.masks=[];let stack=[],masked=false;
ctx.save=()=>stack.push(masked);ctx.restore=()=>{masked=stack.pop()};
ctx.clip=rule=>{if(rule==='evenodd')masked=true};
ctx.fill=ctx.stroke=()=>masks.push(masked);`);
for(const heading of [-Math.PI/4,3*Math.PI/4])for(const airborne of [false,true]){
g.run(`globalThis.m={heading:${heading},tack:windsurferTack(${heading}),velocity:245,trim:1};
if(${airborne})m.air={height:30,velocity:0,elapsed:500,peakHeight:50,flipElapsed:null};
globalThis.r=windsurferRig(0,0,m.heading,0,m);masks.length=0;drawWindsurfRider(r,0,m);`);
assert.equal(g.run('r.riderSide'),g.run('m.tack'));
assert.ok(g.run('windsurfSailSide(r,r.grip3(.5))')<0);
assert.ok(g.run('masks.length>0&&masks.every(Boolean)'));
}
});

test('windsurf arms reaching away draw behind the rider and reverse when facing the camera',()=>{
const g=game();
g.run(`globalThis.order=[];
const originalFace=drawBoatDriverFace,originalLimb=drawWindsurfLimb,originalPose=windsurferRiderPose;
windsurferRiderPose=(...args)=>(globalThis.pose=originalPose(...args));
drawBoatDriverFace=(...args)=>{order.push('head');originalFace(...args)};
drawWindsurfLimb=(rig,a,b,color,width)=>{
const index=pose.hands.findIndex(h=>h.start3===a&&h.elbow3===b);
if(index>=0&&width===2.7)order.push('arm'+index);
originalLimb(rig,a,b,color,width);
};`);
for(const heading of [-Math.PI/2,Math.PI/2]){
g.run(`order.length=0;globalThis.r=windsurferRig(0,0,${heading});
drawWindsurfRider(r);`);
const order=JSON.parse(g.run('JSON.stringify(order)'));
assert.deepEqual([...order].sort(),['arm0','arm1','head']);
assert.equal(order.indexOf('head'),heading<0?2:0);
}
});

test('windsurf rider shoulders, face and gaze follow travel heading throughout sail flips',()=>{
const g=game();g.run('globalThis.headings=[];const originalFace=drawBoatDriverFace;drawBoatDriverFace=(...args)=>{headings.push(args[4]);originalFace(...args)};');
for(let i=0;i<16;i++){
const heading=i*Math.PI/8;g.run(`globalThis.m={heading:${heading},tack:windsurferTack(${heading}),frontHand:0,velocity:70,flip:{from:-1,to:1,elapsed:SAIL_FLIP_DURATION*.5,backHand:1}};globalThis.r=windsurferRig(0,0,m.heading,500,m);globalThis.p=windsurferRiderPose(r,500,m);drawWindsurfRider(r,500,m);`);
assert.equal(g.run('p.face'),heading);assert.equal(g.run('headings.at(-1)'),heading);
assert.ok(g.run('(p.head3[0]-p.shoulder3[0])*p.forward[0]+(p.head3[1]-p.shoulder3[1])*p.forward[1]')>0);
assert.ok(Math.abs(g.run('p.shoulderAxis[0]*p.forward[0]+p.shoulderAxis[1]*p.forward[1]'))<1e-9);
}
assert.equal(g.run('headings.length'),16);
});

test('windsurf feet switch lead roles with a planted support foot and continuous touchdown on each tack',()=>{
const g=game();for(const [oldTack,heading] of [[-1,0],[1,Math.PI/2]]){
g.run(`globalThis.m={heading:${heading},tack:${oldTack},frontHand:0,velocity:70};advanceWindsurferRig(m,0);globalThis.start=windsurferFootPose(windsurferRig(0,0,m.heading,0,m),m);`);
const oldLead=g.run('m.leadFoot');assert.equal(g.run('m.flip.leadFoot'),oldLead);
let lifted=false;let last=null;
for(let step=0;step<=100;step++){
g.run(`m.flip.elapsed=SAIL_FLIP_DURATION*${step/100};globalThis.stance=windsurferFootPose(windsurferRig(0,0,m.heading,0,m),m)`);
const stance=JSON.parse(g.run('JSON.stringify(stance)'));assert.ok(stance.planted.some(Boolean),'one foot must support the rider');
if(stance.planted.includes(false))lifted=true;
for(const f of stance.feet3){assert.ok(f[2]>=1-1e-9&&f[2]<=2.35+1e-9,'step height stays small');}
if(last)for(let foot=0;foot<2;foot++)assert.ok(Math.hypot(...stance.feet3[foot].map((v,i)=>v-last.feet3[foot][i]))<2,'feet move smoothly');
last=stance;
}
assert.equal(lifted,true);assert.equal(g.run('JSON.stringify(stance.feetLocal[0])'),g.run('JSON.stringify(start.feetLocal[1].map((v,i)=>i===1?-v:v))'));
assert.equal(g.run('JSON.stringify(stance.feetLocal[1])'),g.run('JSON.stringify(start.feetLocal[0].map((v,i)=>i===1?-v:v))'));
g.run('advanceWindsurferRig(m,1);globalThis.after=windsurferFootPose(windsurferRig(0,0,m.heading,0,m),m)');
assert.equal(g.run('m.leadFoot'),1-oldLead);assert.equal(g.run('JSON.stringify(after.feet3)'),g.run('JSON.stringify(stance.feet3)'));
}
});
test('windsurf foot switching reverses on the next turn and render calls never advance it',()=>{
const g=game();g.run('globalThis.m={heading:Math.PI/2,tack:-1,frontHand:0};advanceWindsurferRig(m,0);globalThis.originalLead=m.leadFoot;m.heading=0;advanceWindsurferRig(m,SAIL_FLIP_DURATION)');
assert.equal(g.run('m.leadFoot'),1-g.run('originalLead'));
g.run('m.heading=Math.PI/2;advanceWindsurferRig(m,SAIL_FLIP_DURATION*.5)');
const before=g.run('JSON.stringify(m)');g.run('globalThis.r=windsurferRig(0,0,m.heading,0,m);drawWindsurfRider(r,0,m);drawWindsurfRider(r,0,m)');assert.equal(g.run('JSON.stringify(m)'),before);
g.run('advanceWindsurferRig(m,SAIL_FLIP_DURATION*.5)');assert.equal(g.run('m.leadFoot'),g.run('originalLead'));
});

test('windsurfer reaches the increased 175 maximum on a beam reach and slows when running downwind',()=>{
const g=game();g.run("state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=400;player.y=800;windsurfSession.heading=Math.PI*3/4;keys.add('w');for(let i=0;i<300;i++)advanceWindsurfing(20)");
assert.equal(g.run('windsurfSession.velocity'),175);assert.equal(g.run('WINDSURFER_MAX_SPEED'),175);
g.run('windsurfSession.heading=Math.PI/4;for(let i=0;i<100;i++)advanceWindsurfing(20)');
assert.ok(g.run('windsurfSession.velocity')<125);assert.ok(g.run('windsurfSession.velocity')>100);
});

test('windsurf T trim works only on a beam reach, builds gradually, and raises maximum speed to 245',()=>{
const g=game();g.run("state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();trimWindsurfer()");assert.equal(g.run('windsurfSession.trimWanted'),false);
g.run("player.x=400;player.y=800;windsurfSession.heading=Math.PI*3/4;window.listeners.keydown.forEach(({handler})=>handler({key:'t',target:{tagName:'CANVAS'},preventDefault(){}}))");
assert.equal(g.run('windsurfSession.trimWanted'),true);assert.equal(g.run('windsurfSession.trim'),0);
g.run("keys.add('w');advanceWindsurfing(200)");assert.ok(g.run('windsurfSession.trim')>0&&g.run('windsurfSession.trim')<1);
g.run('for(let i=0;i<290;i++)advanceWindsurfing(20)');assert.ok(Math.abs(g.run('windsurfSession.velocity')-245)<1e-6);
g.run('advanceWindsurfing(20)');assert.ok(Math.abs(g.run('windsurfSession.velocity')-245)<1e-6,'full throttle holds the target without speed oscillation');
g.run('trimWindsurfer();advanceWindsurfing(200)');assert.equal(g.run('windsurfSession.trimWanted'),false);assert.ok(g.run('windsurfSession.trim')>0&&g.run('windsurfSession.trim')<1);
});
test('windsurf trim eases on a turn or brake, pauses in dialogs, and clears with the ride',()=>{
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();windsurfSession.heading=Math.PI*3/4;trimWindsurfer();advanceWindsurfing(200)');
const before=g.run('JSON.stringify(windsurfSession)');g.node('#challenge').open=true;g.run('advanceWindsurfing(500);trimWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('windsurfSession.heading=Math.PI/2;advanceWindsurfing(300)');assert.equal(g.run('windsurfSession.trimWanted'),false);assert.equal(g.run('windsurfSession.trim'),0);
g.run("windsurfSession.heading=Math.PI*3/4;trimWindsurfer();keys.add('s');advanceWindsurfing(40)");assert.equal(g.run('windsurfSession.trimWanted'),false);
g.run('finishWindsurfing();startWindsurfing()');assert.equal(g.run('windsurfSession.trim'),0);assert.equal(g.run('windsurfSession.trimWanted'),false);
});
test('windsurf speed and trim shift weight aft, rake the sail back, and pull the clew toward the rider',()=>{
const g=game();g.run(`globalThis.m={heading:Math.PI*3/4,tack:-1,frontHand:0,velocity:0,trim:0};
globalThis.slowRig=windsurferRig(0,0,m.heading,0,m);globalThis.slow=windsurferRiderPose(slowRig,0,m);
m.velocity=175;globalThis.fastRig=windsurferRig(0,0,m.heading,0,m);globalThis.fast=windsurferRiderPose(fastRig,0,m);
m.velocity=245;m.trim=1;globalThis.trimRig=windsurferRig(0,0,m.heading,0,m);globalThis.trimmed=windsurferRiderPose(trimRig,0,m);
globalThis.along=v=>v[0]*Math.cos(m.heading)+v[1]*Math.sin(m.heading);`);
assert.ok(g.run('along(fast.hip3)')<g.run('along(slow.hip3)'));assert.ok(g.run('along(trimmed.hip3)')<g.run('along(fast.hip3)'));
assert.ok(g.run('along(fastRig.tip3)')<g.run('along(slowRig.tip3)'));assert.ok(g.run('along(trimRig.tip3)')<g.run('along(fastRig.tip3)'));
assert.ok(g.run('Math.abs(trimRig.across)')<g.run('Math.abs(fastRig.across)'));
assert.ok(g.run('Math.hypot(...trimRig.clew3.map((v,i)=>v-trimmed.shoulder3[i]))')<g.run('Math.hypot(...fastRig.clew3.map((v,i)=>v-fast.shoulder3[i]))'));
});
test('windsurf trim button matches T, ignores key repeats, and releases for sail flips',()=>{
assert.match(fs.readFileSync('dist/index.html','utf8'),/id="mapSailingTrim"/);
const g=game();g.run('state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();updateWaterControls()');assert.equal(g.node('#mapSailingTrim').disabled,true);
g.run('windsurfSession.heading=Math.PI*3/4;updateWaterControls()');assert.equal(g.node('#mapSailingTrim').disabled,false);
g.node('#mapSailingTrim').onclick();assert.equal(g.run('windsurfSession.trimWanted'),true);
g.run("window.listeners.keydown.forEach(({handler})=>handler({key:'t',repeat:true,target:{tagName:'CANVAS'},preventDefault(){}}))");assert.equal(g.run('windsurfSession.trimWanted'),true);
g.run('advanceWindsurfing(100);windsurfSession.heading=0;advanceWindsurfing(20)');assert.notEqual(g.run('windsurfSession.flip'),null);assert.equal(g.run('windsurfSession.trimWanted'),false);
});

test('windsurf pelvis and knees keep each leg on its own side during either foot switch',()=>{
const g=game();g.run(`globalThis.legPairs=[];
for(let i=0;i<32;i++)for(const phase of [-1,0,.1,.25,.35,.45,.55,.65,.7,.8,.9,1]){
const h=i*Math.PI/16,m={heading:h,tack:windsurferTack(h),frontHand:0,velocity:245,trim:1};
if(phase>=0)m.flip={from:-m.tack,to:m.tack,elapsed:phase*SAIL_FLIP_DURATION,backHand:1};
legPairs.push(windsurferRiderPose(windsurferRig(0,0,h,0,m),0,m).legs);
}`);
const segmentDistance=(a,b,c,d)=>{
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),clamp=v=>Math.max(0,Math.min(1,v));
const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
let s=den>1e-8?clamp((B*E-C*D)/den):0,t=(B*s+E)/C;
if(t<0){t=0;s=clamp(-D/A)}else if(t>1){t=1;s=clamp((B-D)/A)}
return Math.hypot(...w.map((x,i)=>x+u[i]*s-v[i]*t));
};
for(const legs of JSON.parse(g.run('JSON.stringify(legPairs)'))){
const bones=legs.map(l=>[[l.hip3,l.knee3],[l.knee3,l.foot3]]);
for(const left of bones[0])for(const right of bones[1])assert.ok(segmentDistance(...left,...right)>1.4,'thighs and shins must remain separated in world space');
}
});
test('windsurf rider loads the rear leg and extends the front leg on both beam reaches',()=>{
const g=game();for(const heading of [Math.PI*3/4,Math.PI*7/4])for(const speed of [175,245]){
g.run(`globalThis.m={heading:${heading},tack:windsurferTack(${heading}),frontHand:0,velocity:${speed},trim:${speed===245?1:0}};globalThis.p=windsurferRiderPose(windsurferRig(0,0,m.heading,0,m),0,m);
globalThis.along=v=>v[0]*Math.cos(m.heading)+v[1]*Math.sin(m.heading);globalThis.com=p.hip3.map((v,i)=>v*.45+p.shoulder3[i]*.45+p.head3[i]*.1);
globalThis.ordered=[...p.legs].sort((a,b)=>along(a.foot3)-along(b.foot3));`);
assert.ok(g.run('along(com)')<-5,'body weight must sit on the rear half of the stance');
assert.ok(g.run('Math.abs(along(com)-along(ordered[0].foot3))')<g.run('Math.abs(along(com)-along(ordered[1].foot3))'));
assert.ok(g.run('Math.hypot(...ordered[1].hip3.map((v,i)=>v-ordered[1].foot3[i]))')>g.run('Math.hypot(...ordered[0].hip3.map((v,i)=>v-ordered[0].foot3[i]))'),'front leg should extend more than the loaded rear leg');
}
});

function rocketGame(){const g=game();g.run("state.boatIsland='moonstone';player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y;state.crystals=500");return g;}
function launchTestRocket(g){g.run('currentProfile().rocketPass=true;currentProfile().rocketFuel=2;useRocket();advanceRocket(2200);keys.add(" ");advanceRocket(16)');}
test('dragon fire steeply above the rocket misses, but a direct hit launches it once and the pad rebuilds',()=>{
const g=rocketGame();
g.run('dragonFlight={stage:"flying",heading:Math.PI,altitude:180};player.x=ROCKET_BASE.x+60;player.y=ROCKET_BASE.y;petDragonFire={elapsed:200,duration:850};advancePetDragonFire(16)');
assert.equal(g.run('rocketFireLaunchElapsed'),null);
g.run('dragonFlight.altitude=30;advancePetDragonFire(16);advanceRocket(1000);checkRocketDragonFireHit()');
assert.equal(g.run('rocketFireLaunchElapsed'),1000);
g.run('$("#spaceMuseum").showModal();advanceRocket(4000)');
assert.equal(g.run('rocketFireLaunchElapsed'),1000);
g.run('$("#spaceMuseum").close();dragonFlight=null;player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y;useRocket()');
assert.equal(g.run('rocketAccess()'),false);
assert.equal(g.run('rocketSession'),null);
g.run('camera.x=2700;camera.y=100;let launchLabel,rocketY,rocketTurn,directionalJets=0;ctx.fillText=text=>{launchLabel=text};rocketArt=(x,y,scale,build,turn)=>{rocketY=y;rocketTurn=turn};const drawJet=drawDragonFlame;drawDragonFlame=(...args)=>{directionalJets++;drawJet(...args)};drawRocketWorld()');
assert.equal(g.run('launchLabel'),'LAUNCH IN 2');
assert.equal(g.run('rocketY'),g.run('ROCKET_BASE.y'));
assert.equal(g.run('rocketTurn'),0);
assert.equal(g.run('directionalJets'),0);
g.run('advanceRocket(3500);drawRocketWorld()');
assert.equal(g.run('launchLabel'),'LIFTOFF!');
assert.ok(g.run('rocketY<ROCKET_BASE.y-60'));
assert.ok(g.run('directionalJets>0'));
assert.ok(g.run('rocketTurn>0&&rocketTurn<Math.PI'));
g.run('advanceRocket(400);drawRocketWorld()');
assert.equal(g.run('rocketTurn'),Math.PI);
g.run('advanceRocket(1099)');
assert.equal(g.run('rocketRepair'),null);
g.run('advanceRocket(1)');
assert.equal(g.run('rocketFireLaunchElapsed'),null);
assert.equal(g.run('rocketRepair.elapsed'),10000);
g.run('checkRocketDragonFireHit();advanceRocket(12000);useRocket()');
assert.equal(g.run('rocketRepair'),null);
assert.equal(g.run('rocketAccess()'),true);
assert.equal(g.run('currentProfile().rocketFuel'),0);
});
test('dragon fire leaves an occupied rocket alone and an active countdown is transient',()=>{
const g=rocketGame();
g.run('currentProfile().rocketPass=true;currentProfile().rocketFuel=2;useRocket();petDragonPosition={x:ROCKET_BASE.x-55,y:ROCKET_BASE.y-30};petDragonFire={elapsed:200,duration:850};checkRocketDragonFireHit()');
assert.equal(g.run('rocketFireLaunchElapsed'),null);
g.run('advanceRocket(2200);returnRocket();checkRocketDragonFireHit();save()');
assert.equal(g.run('rocketFireLaunchElapsed'),0);
const reload=game(null,g.snapshot());
assert.equal(reload.run('rocketFireLaunchElapsed'),null);
assert.equal(reload.run('currentProfile().rocketFuel'),2);
g.run('resetRocket()');
assert.equal(g.run('rocketFireLaunchElapsed'),null);
});
test('rocket permanent ticket, fuel, energy and explorer persistence',()=>{
const g=rocketGame();g.run('useRocket();useRocket()');assert.equal(g.run('rocketAccess()'),true);assert.equal(g.run('state.crystals'),250);assert.equal(g.run('rocketSession'),null);
g.run('currentProfile().rocketFuel=2;state.power=0;useRocket()');assert.equal(g.run('rocketSession'),null);
g.run('state.power=100;useRocket();advanceRocket(2200);save()');assert.equal(g.run('rocketSession.phase'),'ready');
const h=game(null,g.snapshot());assert.equal(h.run('rocketAccess()'),true);assert.equal(h.run('currentProfile().rocketFuel'),2);assert.equal(h.run('rocketSession'),null);assert.equal(h.run('canWalk(player.x,player.y)'),true);
g.run("switchAge('9-10')");assert.equal(g.run('rocketAccess()'),true);assert.equal(g.run('currentProfile().rocketFuel'),2);assert.equal(g.run('rocketSession'),null);
g.node('#profileName').value='Space friend';g.run('createProfile()');assert.equal(g.run('rocketAccess()'),false);assert.equal(g.run('currentProfile().rocketFuel'),0);
});
test('rocket museum twenty questions per older age, wrong retries, one fuel per answer and cycling',()=>{
for(const age of ['9-10','11-12']){const g=rocketGame();g.run(`switchAge('${age}');state.boatIsland='moonstone';player.x=SPACE_MUSEUM.x;player.y=SPACE_MUSEUM.y+15;state.power=10;openSpaceMuseum()`);
  g.node('#acceptTask').onclick();
assert.equal(g.run('SPACE_QUESTIONS[ageLevel].length'),20);assert.equal(g.run('new Set(SPACE_QUESTIONS[ageLevel].map(q=>q[0])).size'),20);
g.run('answerSpaceQuestion(1)');assert.equal(g.run('currentProfile().rocketFuel'),0);
for(let i=0;i<20;i++)g.run('answerSpaceQuestion(0);answerSpaceQuestion(0);nextSpaceQuestion()');
assert.equal(g.run('currentProfile().rocketFuel'),20);assert.equal(g.run('museumQuestion'),0);assert.equal(g.run('state.power'),100);assert.equal(g.run('state.solved.length'),0);
g.run("$('#spaceMuseum').close();save()");const h=game(null,g.snapshot());assert.equal(h.run('currentProfile().rocketFuel'),20);}
});
test('rocket ten-second held launch, arrow exploration and moderate energy',()=>{
const g=rocketGame();launchTestRocket(g);assert.equal(g.run('currentProfile().rocketFuel'),1);g.run('advanceRocket(9999)');assert.equal(g.run('rocketSession.phase'),'launch');g.run('advanceRocket(1)');assert.equal(g.run('rocketSession.phase'),'patrol');
g.run('keys.add("arrowright");advanceRocket(40)');assert.ok(g.run('rocketSession.patrol.x')>240);assert.equal(g.run('rocketSession.patrol.shots.length'),1);
g.run("rocketSession.patrol.wave=4;loadPatrolWave(rocketSession.patrol);rocketSession.patrol.enemies=[];advanceRocket(16);choosePatrolRoute(true)");assert.equal(g.run('rocketSession.phase'),'space');
g.run('keys.add("arrowright");keys.add("arrowup");advanceRocket(1000)');assert.ok(g.run('rocketSession.yaw')>0);assert.ok(g.run('rocketSession.pitch')<0);assert.ok(g.run('rocketSession.distance')>0);
const x=g.run('player.x');g.run('moveExplorer(50,50)');assert.equal(g.run('player.x'),x);g.run('advancePower(1000)');assert.ok(Math.abs(g.run('state.power')-(100-100/600))<1e-8);
});
test('rocket release falls, reuses explosion and crew rebuilds without another ticket',()=>{
const g=rocketGame();launchTestRocket(g);g.run('advanceRocket(4000);keys.clear();advanceRocket(16)');assert.equal(g.run('rocketSession.phase'),'fall');g.run('advanceRocket(2400)');assert.equal(g.run('rocketSession'),null);assert.ok(g.run('rocketRepair.blast.cloud.length')>0);assert.equal(g.run('boatExplosions.size'),0);assert.equal(g.run('canWalk(player.x,player.y)'),true);
g.run('player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y;useRocket()');assert.equal(g.run('rocketSession'),null);g.run('advanceRocket(22000);useRocket()');assert.equal(g.run('rocketSession.phase'),'boarding');assert.equal(g.run('currentProfile().rocketFuel'),1);
});
test('rocket exhausted recovery animates return, reentry and splashdown into water',()=>{
const g=rocketGame();launchTestRocket(g);g.run('advanceRocket(10000);state.power=.1;advancePower(1000)');
assert.equal(g.run('rocketSession.phase'),'patrol');
g.run("rocketPhase('checkpoint');choosePatrolRoute(false)");assert.equal(g.run('rocketSession.phase'),'return');g.run('advanceRocket(7000)');assert.equal(g.run('rocketSession.phase'),'reentry');g.run('advanceRocket(4500)');assert.equal(g.run('rocketSession.phase'),'splash');g.run('advanceRocket(3200)');assert.equal(g.run('rocketSession.phase'),'egress');g.run('advanceRocket(1100)');assert.equal(g.run('rocketSession'),null);assert.equal(g.run('diveAnimation.style'),'backflip');assert.equal(g.run('waterEntrySplash'),null);g.run('advanceSwimming(433)');assert.equal(g.run('waterEntrySplash'),null);g.run('advanceSwimming(1)');assert.equal(g.run('waterEntrySplash.x'),g.run('diveAnimation.to.x'));g.run('advanceSwimming(266)');assert.equal(g.run('diveAnimation'),null);assert.equal(g.run('swimming'),true);assert.equal(g.run('boating'),false);assert.equal(g.run('islandPolys.some(p=>inside(player.x,player.y,p))'),false);assert.ok(g.run('waterEntrySplash'));
});
test('rocket keyboard thrust with button focus, dialog pause, cleanup and safe cancellation',()=>{
const g=rocketGame();g.run('currentProfile().rocketPass=true;currentProfile().rocketFuel=2;useRocket();advanceRocket(2200);window.listeners.keydown.find(l=>!l.capture).handler({key:" ",target:{tagName:"BUTTON"},preventDefault(){}});advanceRocket(16)');assert.equal(g.run('rocketSession.phase'),'launch');
g.run('$("#spaceMuseum").showModal();advanceRocket(2000)');assert.equal(g.run('rocketSession.elapsed'),0);g.run('$("#spaceMuseum").close();keys.clear();advanceRocket(16);advanceRocket(2400);resetRocket()');assert.equal(g.run('rocketRepair'),null);
g.run('player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y;useRocket();advanceRocket(2200);returnRocket()');assert.equal(g.run('rocketSession'),null);assert.equal(g.run('currentProfile().rocketFuel'),1);
});
test('rocket world, explosion and every cockpit phase render',()=>{
const g=rocketGame();g.run('ctx.createLinearGradient=ctx.createRadialGradient=()=>({addColorStop(){}});currentProfile().rocketPass=true;currentProfile().rocketFuel=2;useRocket();camera.x=2700;camera.y=100;drawRocketWorld();advanceRocket(2200)');
for(const phase of ['ready','launch','fall','space','return','reentry','splash'])g.run(`rocketSession.phase='${phase}';rocketSession.elapsed=900;rocketSession.launch=.6;draw()`);
g.run('crashRocket();drawRocketWorld();advanceRocket(14000);drawRocketWorld();resetRocket();drawRocketSplash()');assert.equal(g.run('boatExplosions.size'),0);
});
test('rocket spin hides the far fin behind the hull and swaps visible body details',()=>{
const g=rocketGame();
g.run('let paint=[],farFin;polygon=(points,color)=>{paint.push(color);if(color==="#c75843")farFin=points};ellipse=(x,y,rx,ry,color)=>paint.push(color);rect=(x,y,w,h,color)=>paint.push(color);rocketArt(0,0,1,1,Math.PI/4)');
assert.ok(g.run('paint.indexOf("#c75843")<paint.indexOf("#e6e8df")'));
assert.equal(g.run('paint.includes("#8cd7dd")'),true);
assert.equal(g.run('paint.includes("#4c6375")'),false);
g.run('paint=[];rocketArt(0,0,1,1,Math.PI/2)');
assert.ok(g.run('farFin.every(([x])=>Math.abs(x)<12)&&paint.indexOf("#c75843")<paint.indexOf("#e6e8df")'));
g.run('paint=[];rocketArt(0,0,1,1,Math.PI)');
assert.equal(g.run('paint.includes("#8cd7dd")'),false);
assert.equal(g.run('paint.includes("#4c6375")'),true);
});
test('dragon lands on Moonstone on a first visit and can fly home again',()=>{
const g=game();
g.run('mountPetDragon();advanceSwimming(650);player.x=ROCKET_SAFE.x;player.y=ROCKET_SAFE.y');
g.node('#mapDragonLand').onclick();
assert.equal(g.run('dragonFlight.stage'),'landing');
assert.equal(g.run('state.boatIsland'),null);
g.run('advanceSwimming(500)');
assert.equal(g.run('nearSpaceSite()'),107);
assert.equal(g.run("state.boatIslandsVisited.filter(id=>id==='moonstone').length"),1);
const loaded=game(null,g.snapshot());
assert.equal(loaded.run('nearSpaceSite()'),107);
g.run('mountPetDragon();advanceSwimming(650);returnPetDragonHome();advanceSwimming(500)');
assert.equal(g.run('state.boatIsland'),null);
assert.equal(g.run('canWalk(player.x,player.y)'),true);
});

test('a first-time swimmer can climb onto Moonstone and visit the space museum after reload',()=>{
const g=game();g.run('swimming=true;player.x=3010;player.y=240;moveExplorer(-4,0)');
assert.equal(g.run("shoreClimb?.islandId"),'moonstone');assert.equal(g.run('state.boatIsland'),null);
g.run('advanceSwimming(650)');
assert.equal(g.run('swimming'),false);assert.equal(g.run('state.boatIsland'),'moonstone');
assert.ok(g.run("state.boatIslandsVisited.includes('moonstone')"));
const loaded=game(null,g.snapshot());assert.ok(loaded.run('canWalk(player.x,player.y)&&Math.abs(player.x-3000)<20'));
loaded.run('player.x=SPACE_MUSEUM.x;player.y=SPACE_MUSEUM.y+15;openSpaceMuseum()');
  loaded.node('#acceptTask').onclick();
assert.equal(loaded.node('#spaceMuseum').open,true);
});

test('rocket return rebuilds the pad and keeps safe shore recovery after the capsule sinks',()=>{
const g=rocketGame();launchTestRocket(g);g.run('advanceRocket(10000);returnRocket();advanceRocket(7000);advanceRocket(4500);advanceRocket(3200);advanceRocket(1100);advanceSwimming(700);advanceRocket(6200)');
assert.equal(g.run('rocketRepair.blast'),null);assert.equal(g.run('rocketRepair.elapsed'),18000);assert.equal(g.run('rocketSplash.elapsed'),8000);
g.run('advanceRocket(5000);save()');assert.equal(g.run('rocketRepair'),null);
assert.equal(g.run('rocketSplash'),null);assert.equal(g.run('rocketRecovery'),true);assert.equal(g.run('state.x'),g.run('ROCKET_SAFE.x'));
g.run('player.x=3010;player.y=240;moveExplorer(-4,0)');assert.ok(g.run('shoreClimb'));g.run('advanceSwimming(650)');assert.equal(g.run('swimming'),false);assert.equal(g.run('canWalk(player.x,player.y)'),true);
});
test('rocket adventure reset preserves permanent ticket and fuel, full profile reset clears both',()=>{
const g=rocketGame();g.run('currentProfile().rocketPass=true;currentProfile().rocketFuel=4;useRocket();$("#resetConfirm").showModal();$("#confirmReset").onclick()');assert.equal(g.run('rocketSession'),null);assert.equal(g.run('rocketAccess()'),true);assert.equal(g.run('currentProfile().rocketFuel'),4);
g.run('requestProfileAction("reset");confirmProfileAction()');assert.equal(g.run('rocketAccess()'),false);assert.equal(g.run('currentProfile().rocketFuel'),0);
});
test('rocket cockpit keeps ferry countdown and offscreen repair clocks running',()=>{
const g=rocketGame();launchTestRocket(g);g.run('state.ferryRemaining=60000;boatRepairs.set("tow",createBoatRepair("tow"));advanceSwimming(1000)');assert.equal(g.run('state.ferryRemaining'),59000);assert.equal(g.run('boatRepairs.get("tow").elapsed'),1000);assert.equal(g.run('rocketSession.phase'),'launch');
});

test('windsurf knee bends stay forward and continuous through the complete foot switch',()=>{
const g=game();g.run(`globalThis.kneeAudit={maxStep:0,minForward:100,maxFootError:0};
for(let i=0;i<16;i++){
let previous=null;const h=i*Math.PI/8,m={heading:h,tack:windsurferTack(h),frontHand:0,velocity:245,trim:1};
for(let step=0;step<=250;step++){
m.flip={from:-m.tack,to:m.tack,elapsed:step/250*SAIL_FLIP_DURATION,backHand:1};
const p=windsurferRiderPose(windsurferRig(0,0,h,0,m),0,m);
for(let leg=0;leg<2;leg++){
const l=p.legs[leg],mid=l.hip3.map((v,j)=>(v+l.foot3[j])*.5);
kneeAudit.minForward=Math.min(kneeAudit.minForward,(l.knee3[0]-mid[0])*p.forward[0]+(l.knee3[1]-mid[1])*p.forward[1]);
kneeAudit.maxFootError=Math.max(kneeAudit.maxFootError,Math.hypot(...l.foot3.map((v,j)=>v-p.feet3[leg][j])));
if(previous)kneeAudit.maxStep=Math.max(kneeAudit.maxStep,Math.hypot(...l.knee3.map((v,j)=>v-previous.legs[leg].knee3[j])));
}previous=p;
}
}`);
assert.ok(g.run('kneeAudit.minForward')>0,'knees must bend toward travel instead of sideways');
assert.ok(g.run('kneeAudit.maxStep')<.65,'knee pole must not snap to the opposite side');
assert.ok(g.run('kneeAudit.maxFootError')<1e-6,'shorter legs must still reach the planted or stepping foot');
});

test('windsurf stance starts near the mast and widens as the board planes',()=>{
const g=game();
const stances=JSON.parse(g.run(`JSON.stringify([0,70,125,175,245].map(velocity=>{
const m={velocity,leadFoot:0};
const pose=windsurferRiderPose(windsurferRig(0,0,0,0,m),0,m);
const feet=pose.stance.feetLocal.map(([along])=>along);
return {feet,grounded:pose.legs.every((leg,i)=>Math.hypot(...leg.foot3.map((v,j)=>v-pose.feet3[i][j]))<1e-6)};
}))`));
assert.deepEqual(stances.map(s=>s.feet),[[3,-3],[3,-3],[1.5,-6.5],[0,-10],[0,-10]]);
assert.ok(stances.every(s=>s.grounded));
});

test('windsurf transitions step the rear foot forward into a shoulder-width stance before the old front foot steps aft on the new rail',()=>{
const g=game();for(const from of [-1,1])for(const heading of [0,Math.PI/2,Math.PI,Math.PI*3/2]){
g.run(`globalThis.m={heading:${heading},tack:${from},frontHand:0,velocity:70,leadFoot:${from<0?0:1},flip:{from:${from},to:${-from},elapsed:0,backHand:1,leadFoot:${from<0?0:1}}};
globalThis.poseAt=t=>{m.flip.elapsed=t*SAIL_FLIP_DURATION;const rig=windsurferRig(0,0,m.heading,0,m);return {stance:windsurferFootPose(rig,m),body:windsurferRiderPose(rig,0,m)}};globalThis.initial=poseAt(0);globalThis.lift=poseAt(.32);globalThis.parallel=poseAt(.49);globalThis.aft=poseAt(.7);globalThis.landed=poseAt(1);`);
const lead=g.run('m.leadFoot'),back=1-lead;
assert.equal(g.run(`JSON.stringify(lift.stance.feetLocal[${lead}])`),g.run(`JSON.stringify(initial.stance.feetLocal[${lead}])`),'old front foot remains planted for step one');
assert.equal(g.run(`lift.stance.planted[${lead}]`),true);assert.equal(g.run(`lift.stance.planted[${back}]`),false);
assert.equal(g.run('parallel.stance.feetLocal.every(f=>f[0]===3&&f[2]===1)'),true);
assert.ok(Math.abs(g.run('Math.abs(parallel.stance.feetLocal[0][1]-parallel.stance.feetLocal[1][1])')-3.6)<1e-9);
assert.equal(g.run('parallel.stance.planted.every(Boolean)'),true);
assert.equal(g.run(`aft.stance.planted[${back}]`),true);assert.equal(g.run(`aft.stance.planted[${lead}]`),false);
assert.equal(g.run(`JSON.stringify(aft.stance.feetLocal[${back}])`),g.run(`JSON.stringify(parallel.stance.feetLocal[${back}])`),'new front foot stays forward through step two');
assert.equal(g.run(`landed.stance.feetLocal[${lead}][0]`),-3);assert.equal(g.run(`landed.stance.feetLocal[${back}][0]`),3);
assert.equal(g.run(`landed.stance.feetLocal.every(f=>f[1]===${from*1.8})`),true,'both feet finish on the new side');
assert.equal(g.run('parallel.body.legs.every(l=>{const toe=l.toe3.map((v,i)=>v-l.heel3[i]);return toe[0]*parallel.body.forward[0]+toe[1]*parallel.body.forward[1]>0&&Math.abs(toe[0]*parallel.body.forward[1]-toe[1]*parallel.body.forward[0])<1e-9})'),true,'both feet point toward the nose');
}
});


test('windsurf freeride sail has a broad swept head, curved foot and speed-driven aft rake',()=>{
const g=game();
g.run(`globalThis.slow=windsurferRig(0,0,Math.PI*.75,0,{velocity:0,trim:0});globalThis.fast=windsurferRig(0,0,Math.PI*.75,0,{velocity:245,trim:1});`);
assert.equal(g.run('fast.sailCurves.length'),4);
assert.ok(g.run('Math.max(...fast.outlineLocal.filter(p=>p[1]>42).map(p=>p[0]))')>9,'broad head above the upper batten');
assert.ok(g.run('Math.min(...fast.outlineLocal.map(p=>p[1]))')<3.5,'curved low foot');
assert.ok(g.run('fast.rakeAngle')>Math.PI/5,'full trim rakes beyond 36 degrees');
assert.ok(g.run('slow.rakeAngle')<.1,'rig stands upright at rest');
assert.ok(g.run('fast.tip3[2]')<g.run('slow.tip3[2]'),'tip lowers as the rig rakes aft');
assert.equal(g.run('JSON.stringify(fast.mast)'),g.run('JSON.stringify(fast.point(6,0,1))'),'mast foot stays attached to the planing board');
g.run(`globalThis.paths=[];ctx.bezierCurveTo=(...args)=>paths.push(args);drawWindsurferSail(fast);`);
assert.ok(g.run('paths.length')>=9,'fabric outline and mast render with curves');
// Select the hidden side without depending on the screen heading.
g.run(`paths=[];const center=fast.tack3.map((v,i)=>v-fast.sailNormal[i]*Math.sign(fast.sailNormal[1]+fast.sailNormal[2])*10);withWindsurfSailOcclusion(fast,center,()=>{});`);
assert.equal(g.run('paths.length'),4,'hidden rider clipping follows the same curved fabric');
});


test('windsurf planing lifts the nose, leaves a short tail contact and skips with the whole rig',()=>{
const g=game();
assert.equal(g.run('windsurferWaterPose(40,500).contactLength'),39);
assert.equal(g.run('windsurferWaterPose(245,500).contactLength'),3);
g.run(`globalThis.contacts=[];for(let clock=0;clock<2000;clock+=10){
const water=windsurferWaterPose(245,clock),m={velocity:245,trim:1,heading:Math.PI*.75};
const rig=windsurferRig(0,0,m.heading,clock,m),pose=windsurferRiderPose(rig,clock,m);
contacts.push(water.contact);if(water.contactLength!==3)throw Error('tail contact length');
if(rig.world(21,0,0)[2]<=rig.world(-18,0,0)[2])throw Error('nose must ride above tail');
for(let i=0;i<2;i++)if(Math.hypot(...pose.feet3[i].map((v,j)=>v-rig.world(...pose.stance.feetLocal[i])[j]))>1e-8)throw Error('feet left board');
if(water.lift>0&&rig.world(-18,0,0)[2]!==water.lift)throw Error('tail does not follow skip');
}`);
assert.equal(g.run('contacts.some(Boolean)&&contacts.some(v=>!v)'),true,'alternates contact and airborne phases');
assert.equal(g.run('windsurferWaterPose(40,500).lift'),0);
});

test('windsurf wake moves from the bow to the tail as the hull planes on either heading',()=>{
const g=game();
for(const heading of [Math.PI/4,Math.PI*1.25]){
const starts=g.run(`[40,75,105,125,150,175].map(velocity=>{
const m={velocity,clock:200},c=Math.cos(${heading}),s=Math.sin(${heading});
const to={x:900,y:900};
recordWindsurferWake(m,{x:900-c*2.6,y:900-s*2.6},to,${heading});
return m.bowWake.map(w=>({along:(w.x-900)*c+(w.y-900)*s,across:(w.y-900)*c-(w.x-900)*s}));
})`);
for(const [i,pair] of starts.entries()){
assert.equal(pair.length,2);
assert.ok(pair[0].across<0&&pair[1].across>0);
assert.ok(Math.abs(pair[0].along-pair[1].along)<1e-6);
if(i)assert.ok(pair[0].along<starts[i-1][0].along);
}
assert.ok(starts[0][0].along>10,'slow bow pushes water ahead of the mast');
assert.ok(starts.at(-1)[0].along<-15,'planing wake leaves the last three board units');
}
});

test('windsurf planing wake breaks between skips and resumes as irregular tail spray',()=>{
const g=game();g.run(`sharkWater=()=>true;
function trace(speed){const m={velocity:speed,clock:0,wake:[],bowWake:[],distance:0};
for(let i=1;i<=50;i++){m.clock=i*20;recordWindsurferWake(m,{x:(i-1)*speed*.02,y:0},{x:i*speed*.02,y:0},0);}return m;}
globalThis.slowTrace=trace(50);globalThis.fastTrace=trace(245);`);
assert.equal(g.run('slowTrace.bowWake.some(w=>w.breakBefore)'),false);
assert.equal(g.run('fastTrace.bowWake.some(w=>w.breakBefore)'),true,'foam strips restart after water contact gaps');
assert.ok(g.run('new Set(fastTrace.bowWake.map(w=>w.wakeSize.toFixed(2))).size')>10,'landing spray has varied intensity');
assert.ok(g.run('fastTrace.bowWake.every(w=>Math.abs(w.y)<2.5)'), 'spray starts at narrow tail rails');
assert.ok(g.run('fastTrace.bowWake.length')<Math.floor(245/2.52)*2,'airborne phases reduce emissions');
assert.equal(g.run('fastTrace.wake.length'),0,'no propeller wash');
const before=g.run('JSON.stringify(fastTrace)');g.run('drawBoatWake(fastTrace)');assert.equal(g.run('JSON.stringify(fastTrace)'),before);
g.run(`globalThis.stripCount=0;polygon=()=>stripCount++;const sample=fastTrace.bowWake.find(w=>w.side===-1);
globalThis.pair={bowWake:[{...sample,age:0,breakBefore:false},{...sample,x:sample.x+2,age:0,breakBefore:false}]};drawBoatWakeArm(-1,pair);`);
assert.equal(g.run('stripCount'),2,'ordinary wake samples still join in both foam layers');
g.run('stripCount=0;pair.bowWake[1].breakBefore=true;drawBoatWakeArm(-1,pair)');
assert.equal(g.run('stripCount'),0,'renderer leaves the airborne gap open');
g.run('ageBoatWake(fastTrace,4000)');assert.equal(g.run('fastTrace.bowWake.length'),0);
});


test('windsurf wave jumps require offshore travel in the beach surf and bigger crests give more airtime',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
windsurfSession.heading=7*Math.PI/4;windsurfSession.tack=windsurferTack(windsurfSession.heading);windsurfSession.velocity=175;
player.x=1100;player.y=beachShoreY(player.x)-150;globalThis.small=windsurferJumpWave();`);
assert.ok(g.run('small.impulse')>0);
g.run('windsurfSession.heading=Math.PI/2');assert.equal(g.run('windsurferJumpWave()'),null,'shoreward sailing cannot jump');
g.run('windsurfSession.heading=7*Math.PI/4;windsurfSession.velocity=59');assert.equal(g.run('windsurferJumpWave()'),null);
g.run('windsurfSession.velocity=175;player.y=700');assert.equal(g.run('windsurferJumpWave()'),null,'open flat water is outside the surf');
g.run(`globalThis.best=null;for(let t=0;t<9000;t+=100){frame=t/16.667;player.y=beachWaveSurfaceY(player.x+Math.cos(windsurfSession.heading)*10,0,t)-Math.sin(windsurfSession.heading)*10;const w=windsurferJumpWave();if(w&&(!best||w.impulse>best.impulse))best={...w,y:player.y,t};}
player.y=best.y;frame=best.t/16.667;jumpWindsurfer();`);
assert.ok(g.run('best.impulse')>g.run('small.impulse')+15);
assert.equal(g.run('windsurferCanFrontFlip()'),true);
g.run('jumpWindsurfer()');assert.equal(g.run('windsurfSession.air.flipElapsed'),0);
g.run('advanceWindsurfing(100)');assert.ok(g.run('windsurfSession.air.height')>0);
const count=g.run('windsurfSession.bowWake.length');g.run('advanceWindsurfing(100)');assert.equal(g.run('windsurfSession.bowWake.length'),count,'no hull foam while airborne');
g.run('for(let i=0;i<100;i++)advanceWindsurfing(20)');assert.equal(g.run('windsurfSession.air'),null);assert.ok(g.run('windsurfSession.bowWake.length')>0);
});

test('windsurf Space jumps then loops once, T trims, and airborne controls pause and clean up safely',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
player.x=1100;player.y=beachShoreY(1100)-100;windsurfSession.heading=7*Math.PI/4;windsurfSession.tack=windsurferTack(windsurfSession.heading);windsurfSession.velocity=245;
globalThis.key=(key,repeat=false)=>window.listeners.keydown.forEach(({handler})=>handler({key,repeat,target:{tagName:'CANVAS'},preventDefault(){}}));key(' ');`);
assert.ok(g.run('windsurfSession.air'));assert.equal(g.run('windsurfSession.trimWanted'),false);
g.run("key(' ',true)");assert.equal(g.run('windsurfSession.air.flipElapsed'),null);
g.run('windsurfSession.air.velocity=140');g.run("key(' ')");assert.equal(g.run('windsurfSession.air.flipElapsed'),0);
g.run("advanceWindsurfing(100);key(' ')");assert.equal(g.run('windsurfSession.air.flipElapsed'),100,'one loop per jump');
const before=g.run('JSON.stringify(windsurfSession)');g.node('#challenge').open=true;g.run("advanceWindsurfing(100);key(' ')");assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run("keys.add('d');advanceWindsurfing(100)");assert.equal(g.run('windsurfSession.heading'),7*Math.PI/4,'flight retains its launch direction');
g.run('windsurfSession.air={height:1,velocity:-80,flipElapsed:null}');assert.equal(g.run('windsurferCanFrontFlip()'),true);
g.run("key(' ')");assert.equal(g.run('windsurfSession.air.flipElapsed'),0,'late presses still attempt the roll');g.run('advanceWindsurfing(40)');assert.equal(g.run('windsurfSession.crash.reason'),'unfinished-roll');
g.run('finishWindsurfing()');assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);assert.equal(g.node('#mapSailingJump').hidden,true);
});

test('windsurf front loop projects board, rider and opaque sail together and lands upright without rendering side effects',()=>{
const g=game();g.run(`globalThis.m={heading:0,velocity:175,tack:1,air:{height:35,velocity:0,elapsed:400,flipElapsed:410,flipDuration:820}};
globalThis.r=windsurferRig(0,0,0,0,m);globalThis.a=r.project([0,0,0]);globalThis.b=r.project([0,0,10]);`);
assert.ok(g.run('b[1]')>g.run('a[1]'),'half loop is upside down');
for(const h of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.75])for(const t of [0,205,410,615,820]){
g.run(`m.heading=${h};m.air.flipElapsed=${t};globalThis.r=drawWindsurfer(0,0,m.heading,0,0,m);drawWindsurfRider(r,0,m);`);
assert.equal(g.run('r.sailCurves.flat(2).every(Number.isFinite)'),true);
}
const before=g.run('JSON.stringify(m)');g.run('drawWindsurfer(0,0,m.heading,0,0,m)');assert.equal(g.run('JSON.stringify(m)'),before);
g.run('m.heading=0;m.air.flipElapsed=820;globalThis.end=windsurferRig(0,0,0,0,m);m.air.flipElapsed=0;globalThis.start=windsurferRig(0,0,0,0,m)');
assert.ok(g.run('Math.hypot(...end.tip.map((v,i)=>v-start.tip[i]))')<1e-8,'360 degrees returns to the launch orientation');
});


test('windsurf touch jump shares the keyboard flight action, lands with spray, and reloads safely at the dock',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=1100;player.y=beachShoreY(1100)-100;
windsurfSession.heading=7*Math.PI/4;windsurfSession.tack=windsurferTack(windsurfSession.heading);windsurfSession.velocity=245;`);
g.node('#mapSailingJump').onclick();assert.ok(g.run('windsurfSession.air'));
g.run('windsurfSession.air.velocity=140');g.node('#mapSailingJump').onclick();assert.equal(g.run('windsurfSession.air.flipElapsed'),0);
g.run('save()');const h=game(null,g.snapshot());assert.equal(h.run('windsurfSession'),null);assert.equal(h.run('canWalk(player.x,player.y)'),true);
const x=g.run('player.x');g.run('advanceWindsurfing(20)');assert.ok(g.run('player.x')>x,'airborne momentum continues over clear water');
g.run('windsurfSession.air={height:.1,velocity:-130,elapsed:800,flipElapsed:820,flipDuration:820};advanceWindsurfing(20)');
assert.equal(g.run('windsurfSession.air'),null);assert.ok(g.run('windsurfSession.landing.impact')>.9);assert.ok(g.run('windsurfSession.bowWake.length')>=2);
g.run('drawPlayerWindsurfer();advanceWindsurfing(700)');assert.equal(g.run('windsurfSession.landing'),null);
g.run('windsurfSession.air={height:20,velocity:60,flipElapsed:null};state.power=.001;advancePower(100)');assert.equal(g.run('windsurfSession'),null,'exhaustion clears flight and returns to the dock');
});


test('windsurf wave splash sweeps from bow to tail only as the board crosses a visible crest',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=1100;
const m=windsurfSession;m.heading=-Math.PI/2;m.tack=windsurferTack(m.heading);m.velocity=175;frame=0;state.surfRental=false;
player.y=beachWaveSurfaceY(player.x,0,0)+23;advanceWindsurferWaves(m,16);player.y-=4;advanceWindsurferWaves(m,16);`);
const first=g.run('windsurfSession.spray.length');assert.ok(first>0&&first<16);
g.run('advanceWindsurferWaves(windsurfSession,20)');assert.equal(g.run('windsurfSession.spray.length'),first,'time alone does not sweep down the board');
g.run('player.y-=12;advanceWindsurferWaves(windsurfSession,16)');assert.ok(g.run('windsurfSession.spray.length')>first);
assert.ok(g.run('windsurfSession.waveSpraySweep.next')<39);
assert.equal(g.run('windsurfSession.spray.every(p=>p.wave&&p.bow)'),true);
assert.equal(g.run('windsurfSession.spray.some(p=>p.mist)&&windsurfSession.spray.some(p=>!p.mist)'),true);
g.run('windsurfSession.air={height:20,velocity:70,flipElapsed:null};player.y-=10;advanceWindsurferWaves(windsurfSession,16)');
assert.equal(g.run('windsurfSession.waveSpraySweep'),null,'high flight clears crest contact');
const count=g.run('windsurfSession.spray.length');g.run('player.y-=10;advanceWindsurferWaves(windsurfSession,16)');assert.ok(g.run('windsurfSession.spray.length')<=count,'airborne movement emits no new crest sheet');
g.run('advanceWindsurferWaves(windsurfSession,3000)');assert.equal(g.run('windsurfSession.spray.length'),0);
});

test('windsurf landing reuses boat splash particles at half scale with isolated motion and water rings',()=>{
const g=game();g.run(`activeVessel='fishing';boatMotion.spray=[];boatMotion.waveSerial=0;boatMotion.waveSplashes=[];
emitBoatWaveSpray(100,200,0,100,true);globalThis.boardMotion={velocity:175,spray:[],waveSerial:0};
emitBoatWaveSpray(100,200,0,100,true,null,windsurferSprayEffect(boardMotion));`);
assert.equal(g.run('boardMotion.spray.length'),20);assert.equal(g.run('boatMotion.spray.length'),40);
assert.equal(g.run('boardMotion.spray.every((p,i)=>p.size===boatMotion.spray[i].size*.5)'),true);
assert.equal(g.run('boardMotion.spray.every((p,i)=>Math.abs(p.vz-boatMotion.spray[i].vz*Math.SQRT1_2)<1e-8)'),true);
assert.equal(g.run('boardMotion.waveSplashes.length'),1);
const before=g.run('JSON.stringify(boatMotion)');g.run(`drawBoatWaveSplashes('windsurfer',windsurferSprayEffect(boardMotion));drawBoatTrimSpray(100,200,0,'windsurfer',false,windsurferSprayEffect(boardMotion));`);
assert.equal(g.run('JSON.stringify(boatMotion)'),before,'wind effects never change parked boat particles');
});

test('windsurf crest spray clips around the board, pauses in dialogs and clears with the ride',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
emitBoatWaveSpray(player.x+21,player.y,0,90,false,null,windsurferSprayEffect(windsurfSession));
globalThis.rule=null;ctx.clip=r=>rule=r;drawPlayerWindsurfer();`);
assert.equal(g.run('rule'),'evenodd');
const before=g.run('JSON.stringify(windsurfSession)');g.run('drawPlayerWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=true;g.run('advanceWindsurfing(100)');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('advanceWindsurfing(100)');assert.ok(g.run('windsurfSession.spray.some(p=>p.age>0)'));
g.run('finishWindsurfing()');assert.equal(g.run('windsurfSession'),null);
});


test('windsurf collisions with shore, docks, bridges and boats stop the board and throw the rider forward',()=>{
for(const kind of ['shore','dock','bridge','boat']){
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();state.upgrades=['bridge'];
const rectPoly=p=>[[p.x,p.y],[p.x+p.w,p.y],[p.x+p.w,p.y+p.h],[p.x,p.y+p.h]];
const poly=${kind==='shore'?'islandPolys[1]':kind==='dock'?'rectPoly(activePiers()[0])':kind==='bridge'?'rectPoly(woodlandBridge)':"boatObstacles('windsurfer')[0]"};
const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length,cy=poly.reduce((s,p)=>s+p[1],0)/poly.length;
globalThis.approach=null;
for(let a=0;a<64&&!approach;a++)for(let radius=20;radius<180;radius+=2){const h=a*Math.PI/32,x=cx-Math.cos(h)*radius,y=cy-Math.sin(h)*radius;
if(windsurferClear(x,y,h)&&!windsurferClear(x+Math.cos(h)*4,y+Math.sin(h)*4,h)&&boatPolygonsOverlap(windsurferHull(x+Math.cos(h)*4,y+Math.sin(h)*4,h),poly)){approach={x,y,h};break;}}
if(!approach)throw Error('No approach for ${kind}');
player.x=approach.x;player.y=approach.y;windsurfSession.heading=approach.h;windsurfSession.tack=windsurferTack(approach.h);windsurfSession.velocity=175;
for(let i=0;i<8&&!windsurfSession.crash;i++)advanceWindsurfing(20);`);
assert.ok(g.run('windsurfSession.crash'),kind);
assert.equal(g.run('windsurfSession.velocity'),0);assert.ok(g.run('windsurfSession.crash.speed')>150);
assert.ok(g.run('Math.abs(windsurfSession.crash.vx-Math.cos(windsurfSession.heading)*windsurfSession.crash.speed)')<1e-8);
const board=g.run('JSON.stringify(windsurfSession.crash.board)'),x=g.run('player.x'),y=g.run('player.y');
g.run('advanceWindsurfing(100)');assert.equal(g.run('JSON.stringify(windsurfSession.crash.board)'),board);
assert.ok(g.run(`(player.x-${x})*Math.cos(windsurfSession.heading)+(player.y-${y})*Math.sin(windsurfSession.heading)`)>10,kind+' forward momentum');
}
});

test('windsurf high jumps clear obstacles but low flight and obstructed landings cause a momentum wipeout',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
globalThis.tx=WATERSPORTS_DOCK.x+40;globalThis.ty=WATERSPORTS_DOCK.y+18;`);
assert.equal(g.run('windsurferFlightClear(tx,ty,0,35)'),true,'clears a boat at height');
assert.equal(g.run('windsurferFlightClear(tx,ty,0,5)'),false,'low flight hits the hull');
assert.equal(g.run('windsurferFlightClear(SAILING_DOCK.x,SAILING_DOCK.y,0,35)'),true,'high flight can clear the island');
for(const landing of ['boat','dock','shore']){
g.run(`{player.x=${landing==='boat'?'tx':'SAILING_DOCK.x'};player.y=${landing==='boat'?'ty':landing==='dock'?'SAILING_DOCK.y+5':'SAILING_DOCK.y-15'};
const m=windsurfSession;m.crash=null;m.heading=0;m.velocity=175;m.air={height:.1,velocity:-130,elapsed:1000,flipElapsed:null,flipDuration:820};advanceWindsurferAir(m,20);}`);
assert.ok(g.run('windsurfSession.crash'),landing);assert.equal(g.run('windsurfSession.air'),null);assert.ok(g.run('windsurfSession.crash.vx')>170);
}
});

test('windsurf wipeout pauses, ignores ride controls, preserves safe saves and recovers without losing equipment',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();windsurfSession.heading=0;windsurfSession.velocity=175;crashWindsurfer(windsurfSession);advanceWindsurfing(100);`);
const before=g.run('JSON.stringify(windsurfSession)');g.run('drawPlayerWindsurfer();jumpWindsurfer();trimWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=true;g.run('advanceWindsurfing(500)');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('save()');const h=game(null,g.snapshot());assert.equal(h.run('windsurfSession'),null);assert.equal(h.run('canWalk(player.x,player.y)'),true);
g.run('advanceWindsurfing(2500)');assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('state.windsurfer'),true);
g.run('swimming=false;shoreRecovery=null;player.x=440;player.y=212;startWindsurfing();windsurfSession.velocity=70;crashWindsurfer(windsurfSession);state.power=.001;advancePower(100)');assert.equal(g.run('windsurfSession'),null);
});


test('windsurf E waits for the rider to collect themselves, retrieves the board and remounts in place',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;windsurfSession.heading=0;windsurfSession.velocity=175;
crashWindsurfer(windsurfSession);globalThis.key=(key,repeat=false)=>window.listeners.keydown.forEach(({handler})=>handler({key,repeat,target:{tagName:'CANVAS'},preventDefault(){}}));key('e');`);
assert.equal(g.run('windsurfSession.crash.remountWanted'),true);assert.equal(g.run('windsurfSession.crash.phase'),'fall');
g.run('advanceWindsurfing(1250)');assert.equal(g.run('windsurfSession.crash.phase'),'collect');assert.ok(g.run('windsurfSession.crash.collectElapsed')<700);
g.run('advanceWindsurfing(500)');assert.equal(g.run('windsurfSession.crash.collectElapsed'),700);assert.equal(g.run('windsurfSession.crash.phase'),'return');
const elapsed=g.run('windsurfSession.crash.returnElapsed');g.run("key('e',true);key('e')");assert.equal(g.run('windsurfSession.crash.returnElapsed'),elapsed,'repeated E never restarts recovery');
g.run('advanceWindsurfing(8000)');assert.equal(g.run('windsurfSession.crash'),null);assert.equal(g.run('windsurfSession.velocity'),0);assert.equal(g.run('windsurferClear(player.x,player.y,windsurfSession.heading)'),true);
assert.ok(g.run('Math.hypot(player.x-900,player.y-900)')<10,'returns to this board rather than the dock');assert.equal(g.run('keys.size'),0);assert.equal(g.run('windsurfSession.trimWanted'),false);
assert.equal(g.node('#mapSailingRemount').hidden,true);assert.equal(g.run('state.windsurfer'),true);
});

test('windsurf recovery stays ready until E and touch remount retrieves a board stranded on a boat',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=WATERSPORTS_DOCK.x+40;player.y=WATERSPORTS_DOCK.y+18;
windsurfSession.heading=0;windsurfSession.velocity=175;crashWindsurfer(windsurfSession);advanceWindsurfing(4000);advanceSwimming(2000);updateSailingWindUI();`);
assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('parkedWindsurfer.crash.remountWanted'),false);
assert.equal(g.node('#mapSailingRemount').hidden,false);assert.equal(g.node('#mapSailingRemount').disabled,false);
const x=g.run('player.x'),y=g.run('player.y');g.run('advanceWindsurfing(4000)');assert.equal(g.run('player.x'),x);assert.equal(g.run('player.y'),y);
g.node('#mapSailingRemount').onclick();g.run('advanceWindsurfing(20)');assert.equal(g.run('windsurfSession.crash.phase'),'return');
assert.equal(g.run('windsurferClear(windsurfSession.crash.target.x,windsurfSession.crash.target.y,windsurfSession.crash.target.heading)'),true);
g.run('advanceWindsurfing(10000)');assert.equal(g.run('windsurfSession.crash'),null);assert.equal(g.run('windsurfSession.velocity'),0);assert.equal(g.run('windsurferClear(player.x,player.y,windsurfSession.heading)'),true);
assert.ok(g.run('Math.hypot(player.x-(WATERSPORTS_DOCK.x+40),player.y-(WATERSPORTS_DOCK.y+18))')<240);
});

test('windsurf remount freezes in dialogs and checks for a newly blocked board before restoring sailing',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;windsurfSession.heading=0;windsurfSession.velocity=175;crashWindsurfer(windsurfSession);remountWindsurfer();
for(let i=0;i<500&&windsurfSession.crash.phase!=='mount';i++)advanceWindsurfing(20);advanceWindsurfing(400);`);
assert.equal(g.run('windsurfSession.crash.phase'),'mount');const before=g.run('JSON.stringify(windsurfSession)');
g.node('#challenge').open=true;g.run('advanceWindsurfing(500);remountWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('globalThis.originalClear=windsurferClear;windsurferClear=()=>false;advanceWindsurfing(800)');
assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('parkedWindsurfer.crash.remountWanted'),false);
g.run('windsurferClear=originalClear;remountWindsurfer();advanceWindsurfing(10000)');assert.equal(g.run('windsurfSession.crash'),null);
g.run('crashWindsurfer(windsurfSession);finishWindsurfing()');assert.equal(g.run('windsurfSession'),null);assert.equal(g.node('#mapSailingRemount').hidden,true);
});


test('windsurf remount keeps human limb lengths and render calls never advance recovery',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;windsurfSession.heading=0;windsurfSession.velocity=175;crashWindsurfer(windsurfSession);remountWindsurfer();
globalThis.mountLengths=[];const originalRider=drawWindsurfRider;drawWindsurfRider=(rig,clock,m,u,p)=>{
if(p&&windsurfSession.crash?.phase==='mount'){
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(const arm of p.hands)mountLengths.push([distance(arm.start3,arm.elbow3),distance(arm.elbow3,arm.hand3),6]);
for(const leg of p.legs)mountLengths.push([distance(leg.hip3,leg.knee3),distance(leg.knee3,leg.foot3),5.4]);}
originalRider(rig,clock,m,u,p);};
for(let i=0;i<400&&windsurfSession.crash;i++){advanceWindsurfing(20);const before=JSON.stringify(windsurfSession);drawPlayerWindsurfer();if(JSON.stringify(windsurfSession)!==before)throw Error('render changed recovery');}`);
assert.ok(g.run('mountLengths.length')>100);
assert.equal(g.run('mountLengths.every(([a,b,length])=>Math.abs(a-length)<1e-6&&Math.abs(b-length)<1e-6)'),true);
});


test('windsurf any airborne jump allows a front roll, with a wipeout and E recovery if airtime runs out',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;
windsurfSession.heading=0;windsurfSession.velocity=175;windsurfSession.air={height:1,velocity:-80,elapsed:500,flipElapsed:null,flipDuration:820};updateSailingWindUI();`);
assert.equal(g.run('windsurferCanFrontFlip()'),true);assert.equal(g.node('#mapSailingJump').disabled,false);
g.node('#mapSailingJump').onclick();assert.equal(g.run('windsurfSession.air.flipElapsed'),0);
g.run('advanceWindsurfing(20)');assert.equal(g.run('windsurfSession.air'),null);assert.equal(g.run('windsurfSession.crash.reason'),'unfinished-roll');
assert.ok(g.run('windsurfSession.crash.vx')>170,'failed roll retains forward momentum');
g.run('remountWindsurfer();advanceWindsurfing(10000)');assert.equal(g.run('windsurfSession.crash'),null);assert.equal(g.run('windsurfSession.velocity'),0);
});

test('windsurf front roll outcome uses airtime at touchdown even when completion falls in the same update',()=>{
for(const airtime of [.81,.83]){
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;
const m=windsurfSession;m.heading=0;m.velocity=175;m.air={height:.1,velocity:90*${airtime}-.1/${airtime},elapsed:0,flipElapsed:null,flipDuration:820};
jumpWindsurfer();advanceWindsurferAir(m,1000);`);
assert.equal(g.run('!!windsurfSession.crash'),airtime<.82);
if(airtime<.82)assert.equal(g.run('windsurfSession.crash.reason'),'unfinished-roll');
else{assert.equal(g.run('windsurfSession.air'),null);assert.ok(g.run('windsurfSession.landing'));}
}
});

test('windsurf unfinished rolls keep their rotation at impact and pause with the jump',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;windsurfSession.heading=0;windsurfSession.velocity=175;
windsurfSession.air={height:1,velocity:-80,elapsed:0,flipElapsed:410,flipDuration:820};`);
const before=g.run('JSON.stringify(windsurfSession)');g.node('#challenge').open=true;g.run('advanceWindsurfing(100)');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('advanceWindsurfing(20)');assert.equal(g.run('windsurfSession.crash.reason'),'unfinished-roll');
assert.ok(g.run('Math.abs(windsurfSession.crash.roll)')>2.8,'impact begins near the inverted pose');
const crash=g.run('JSON.stringify(windsurfSession)');g.run('drawPlayerWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),crash);
});


test('windsurf jump raises the nose and touches down on the tail before the bow settles',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=100;player.y=400;
const m=windsurfSession;m.heading=0;m.velocity=175;m.air={height:.1,velocity:115,launchVelocity:115,elapsed:0,flipElapsed:null,flipDuration:820};
advanceWindsurferAir(m,150);globalThis.launchRig=windsurferRig(player.x,player.y,0,m.clock,m);`);
assert.ok(g.run('launchRig.water.pitch')>.25,'distinct nose-up takeoff');
assert.ok(g.run('launchRig.world(21,0,0)[2]-launchRig.world(-18,0,0)[2]')>9);
g.run('while(windsurfSession.air)advanceWindsurferAir(windsurfSession,20);globalThis.touchRig=windsurferRig(player.x,player.y,0,0,windsurfSession)');
assert.ok(g.run('windsurfSession.landing.pitch')>.2);assert.equal(g.run('touchRig.world(-18,0,0)[2]'),0,'tail is at the water');
assert.ok(g.run('touchRig.world(21,0,0)[2]')>8,'bow remains raised on first contact');
assert.equal(g.run('windsurfSession.landing.next'),1,'only tail section splashes first');
assert.ok(g.run('windsurfSession.spray.every(p=>p.x<player.x-15)'));
g.run('advanceWindsurferAir(windsurfSession,400)');assert.equal(g.run('windsurfSession.landing.next'),5);
assert.equal(g.run('windsurfSession.waveSplashes.every((p,i,a)=>!i||p.x>a[i-1].x)'),true,'water contact progresses tail to nose');
assert.ok(g.run('windsurferRig(player.x,player.y,0,0,windsurfSession).water.pitch')<g.run('touchRig.water.pitch')*.5);
});

test('windsurf landing splash grows with jump height and pauses with the ride',()=>{
const samples=[];
for(const peak of [5,55]){
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=100;player.y=400;
windsurfSession.heading=0;windsurfSession.velocity=175;windsurfSession.air={height:.1,velocity:-Math.sqrt(360*${peak}),peakHeight:${peak},elapsed:1000,flipElapsed:null,flipDuration:820};
advanceWindsurferAir(windsurfSession,20);`);
samples.push(JSON.parse(g.run('JSON.stringify({strength:windsurfSession.landing.strength,count:windsurfSession.spray.length,scale:windsurfSession.waveSplashes[0].scale,maxV:Math.max(...windsurfSession.spray.map(p=>p.vz))})')));
const before=g.run('JSON.stringify(windsurfSession)');g.node('#challenge').open=true;g.run('advanceWindsurfing(400)');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
g.node('#challenge').open=false;g.run('drawPlayerWindsurfer()');assert.equal(g.run('JSON.stringify(windsurfSession)'),before);
}
for(const key of ['strength','count','scale','maxV'])assert.ok(samples[1][key]>samples[0][key],key+' grows for a high jump');
});

test('windsurf rider and sail lean toward the tail in flight and carry that lean into touchdown',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
player.x=100;player.y=400;const m=windsurfSession;m.heading=0;m.velocity=150;
globalThis.pose=()=>{const r=windsurferRig(100,400,m.heading,0,m),p=windsurferRiderPose(r,0,m);
return {torso:p.shoulder3[0]-p.hip3[0],rake:r.rakeAngle,lean:r.water.aftLean||0}};
globalThis.sailing=pose();m.air={height:30,velocity:-60,elapsed:600,peakHeight:40,flipElapsed:null};
globalThis.airborne=pose();while(m.air)advanceWindsurferAir(m,20);globalThis.touch=pose();`);
assert.ok(g.run('airborne.torso<sailing.torso-2'));
assert.ok(g.run('airborne.rake>sailing.rake+.2'));
assert.equal(g.run('airborne.lean'),g.run('touch.lean'));
g.run('advanceWindsurferAir(m,500)');assert.equal(g.run('pose().lean'),0);
});

test('windsurf nose-up jump geometry keeps feet on the board and both hands within human reach',()=>{
const g=game();g.run(`globalThis.jumpFit=[];for(let i=0;i<16;i++)for(const elapsed of [0,100,400,800,1200]){
const m={heading:i*Math.PI/8,velocity:245,trim:1,tack:windsurferTack(i*Math.PI/8),frontHand:0,air:{height:30,velocity:130-elapsed*.18,launchVelocity:130,peakHeight:47,elapsed,flipElapsed:null,flipDuration:820}};
const rig=windsurferRig(0,0,m.heading,0,m),p=windsurferRiderPose(rig,0,m);
for(const [j,l] of p.legs.entries())jumpFit.push(Math.hypot(...l.foot3.map((v,k)=>v-p.feet3[j][k])));
for(const h of p.hands)jumpFit.push(Math.hypot(...h.hand3.map((v,k)=>v-h.target[k])));}
`);
assert.equal(g.run('jumpFit.every(error=>error<1e-6)'),true,'fixed-length limbs reach planted feet and boom grips');
});


test('windsurf water wipeout swings both arms and kicks both legs without stretching them',()=>{
const g=game();
g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=900;player.y=900;
const m=windsurfSession;Object.assign(m,{heading:0,velocity:175});crashWindsurfer(m);
const swings=[],lengths=[];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
drawWindsurfRider=(rig,time,m,u,p)=>{
const ends=[];
for(const h of p.hands){
lengths.push([distance(h.start3,h.elbow3),distance(h.elbow3,h.hand3),6]);
ends.push(h.hand3.map((v,i)=>v-h.start3[i]));
}
for(const l of p.legs){
lengths.push([distance(l.hip3,l.knee3),distance(l.knee3,l.foot3),5.4]);
ends.push(l.foot3.map((v,i)=>v-l.hip3[i]));
}
swings.push(ends);
};
for(let t=0;t<350;t+=20){advanceWindsurfing(20);drawPlayerWindsurfer();}`);
assert.ok(g.run('swings.length>=16'));
assert.ok(g.run('lengths.every(([a,b,n])=>Math.abs(a-n)<1e-6&&Math.abs(b-n)<1e-6)'));
for(let i=0;i<4;i++)assert.ok(g.run(`swings.slice(5).some(p=>swings.slice(5).some(q=>distance(p[${i}],q[${i}])>9))`));
});

test('windsurf rider impact throws speed-scaled spray and leaves a second splash at the torso landing',()=>{
const g=game();
g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
const m=windsurfSession;
function wipeout(velocity,x=900,y=900){
Object.assign(player,{x,y});Object.assign(m,{heading:0,velocity,crash:null,spray:[],waveSplashes:[]});
crashWindsurfer(m);advanceWindsurfing(420);
return {splash:m.crash.splash,drops:m.spray.length,first:m.waveSplashes[0],board:m.crash.board};
}
const land=wipeout(0,218,140),slow=wipeout(40),fast=wipeout(175);`);
assert.equal(g.run('land.splash'),undefined);assert.equal(g.run('land.drops'),0);
assert.ok(g.run('fast.drops>slow.drops&&slow.drops>20'));
assert.ok(g.run('fast.splash.scale>slow.splash.scale&&slow.splash.scale>1'));
assert.ok(g.run('fast.splash.x>fast.first.x&&fast.first.x>fast.board.x'));
const before=g.run('JSON.stringify(m)');
g.node('#challenge').open=true;g.run('advanceWindsurfing(300);drawPlayerWindsurfer()');
assert.equal(g.run('JSON.stringify(m)'),before);
g.node('#challenge').open=false;g.run('advanceWindsurfing(180)');
assert.ok(g.run('m.crash.splash===fast.splash&&player.x>fast.splash.x'));
});

test('windsurf water wipeout restores ordinary swimming and E remounts from the new position',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();player.x=100;player.y=400;
windsurfSession.heading=0;windsurfSession.velocity=175;crashWindsurfer(windsurfSession);advanceWindsurfing(2000);
globalThis.key=(key)=>window.listeners.keydown.forEach(({handler})=>handler({key,target:{tagName:'CANVAS'},preventDefault(){}}));`);
assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('swimming&&sharkWater(player.x,player.y)'),true);
const y=g.run('player.y'),board=g.run('JSON.stringify(parkedWindsurfer.crash.board)');
g.run("key('ArrowDown');moveExplorer(0,13);advanceSwimming(200);keys.clear()");
assert.ok(g.run('player.y')>y);assert.ok(g.run('swimMotion.phase')>0);
assert.equal(g.run('JSON.stringify(parkedWindsurfer.crash.board)'),board);
g.run("key('e');advanceWindsurfing(370);drawPlayerWindsurfer()");
assert.equal(g.run('windsurfSession.crash.phase'),'return');assert.ok(g.run('windsurfSession.crash.swim.effort')>.5);
assert.ok(g.run('windsurfSession.crash.swim.wake.length')>0);
g.run('advanceWindsurfing(10000)');assert.equal(g.run('windsurfSession.crash'),null);
});

test('windsurf land wipeout uses fish ride shore recovery and allows walking away or remounting',()=>{
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
windsurfSession.heading=-Math.PI/2;windsurfSession.velocity=125;keys.add('w');
for(let i=0;i<150&&windsurfSession;i++)advanceSwimming(16);`);
assert.equal(g.run('windsurfSession'),null);assert.equal(g.run('swimming'),false);
assert.ok(g.run('shoreRecovery'));assert.equal(g.node('#mapSailingRemount').hidden,true);
g.run('drawShoreRecovery();advanceSwimming(1900)');
assert.equal(g.run('shoreRecovery'),null);assert.equal(g.run('canWalk(player.x,player.y)'),true);
const y=g.run('player.y');g.run('moveExplorer(0,-4)');
assert.ok(g.run('player.y')<y);assert.equal(g.node('#mapSailingRemount').hidden,false);
const nearby=g.run('player.y');g.run('player.y-=200;updateSailingWindUI()');assert.equal(g.node('#mapSailingRemount').hidden,true);
g.run(`player.y=${nearby};updateSailingWindUI()`);g.node('#mapSailingRemount').onclick();
g.run('advanceWindsurfing(10000)');assert.equal(g.run('windsurfSession.crash'),null);
});

test('windsurfers sail across both deep-water boundaries, land and recover there while world edges stay blocked',()=>{
for(const direction of [-1,1]){
const g=game();g.run(`state.windsurfer=true;player.x=440;player.y=212;startWindsurfing();
const direction=${direction},boundary=direction<0?DEEP_WATER.west:DEEP_WATER.east,heading=direction<0?Math.PI:0,x=boundary-direction*30;
globalThis.lane=null;
for(let y=350;y<1600;y+=50)if(Array.from({length:12},(_,i)=>windsurferClear(x+direction*i*20,y,heading)).every(Boolean)){lane={x,y,heading};break;}
if(!lane)throw Error('No clear deep-water crossing');
player.x=lane.x;player.y=lane.y;windsurfSession.heading=lane.heading;windsurfSession.tack=windsurferTack(lane.heading);windsurfSession.velocity=175;
for(let i=0;i<40;i++)advanceWindsurfing(20);`);
assert.equal(g.run('!!windsurfSession.crash'),false,'crossing depth alone never causes a wipeout');
assert.equal(g.run('deepWater(player.x,player.y)'),true);
assert.equal(g.run('windsurferClear(player.x,player.y,windsurfSession.heading)'),true);
assert.equal(g.run('windsurferFlightClear(player.x,player.y,windsurfSession.heading,20)'),true);
g.run('windsurfSession.air={height:5,velocity:-40,elapsed:200,flipElapsed:null,flipDuration:820};advanceWindsurferAir(windsurfSession,500)');
assert.equal(g.run('windsurfSession.air'),null);assert.equal(g.run('!!windsurfSession.crash'),false,'deep-water touchdown is valid');
assert.ok(g.run('windsurfSession.landing'));
g.run('crashWindsurfer(windsurfSession);remountWindsurfer();advanceWindsurfing(10000)');
assert.equal(g.run('windsurfSession.crash'),null);assert.equal(g.run('deepWater(player.x,player.y)'),true,'recovery stays with the board in deep water');
assert.equal(g.run('windsurferClear(WORLD.left+20,700,Math.PI)'),false);
assert.equal(g.run('windsurferFlightClear(WORLD.right-20,700,0,40)'),false);
}
});

test('Carnival Yacht permanent fare, dock recovery and explorer ownership',()=>{
 const g=game();
 g.run('Object.assign(player,YACHT_DOCK);state.crystals=499;near=nearby();interact()');
 assert.equal(g.run('near'),109);
 assert.equal(g.run('yachtSession'),null);
 g.run('state.crystals=500;interact();advanceYacht(4000);save()');
 assert.equal(g.run('state.crystals'),0);
 assert.notEqual(g.run('player.x'),160);
 const reload=game(null,g.snapshot());
 assert.equal(reload.run('nearYachtDock()&&currentProfile().yachtPass'),true);
 reload.run('boardYacht()');
 assert.equal(reload.run('yachtSession.phase'),'cruise');
 g.run("switchAge('9-10');$('#resetConfirm').showModal();$('#confirmReset').onclick()");
 assert.equal(g.run('currentProfile().yachtPass'),true);
 assert.equal(g.run('yachtSession'),null);
 g.node('#profileName').value='Deckhand';g.run('createProfile()');
 assert.equal(g.run('!!currentProfile().yachtPass'),false);
 g.run("switchProfile('legacy');requestProfileAction('reset');confirmProfileAction()");
 assert.equal(g.run('!!currentProfile().yachtPass'),false);
});

test('Seagull Slingshot scores each moving gull once, finishes the last balloon and replays aboard',()=>{
 const g=game();
 g.run(`ctx.createRadialGradient=ctx.createLinearGradient=()=>({addColorStop(){}});
 Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();yachtAction('g');
 const round=yachtSession.sling,earnedBefore=state.earnedCrystals;
 function hitGull(){
   const bird=round.gulls[0];
   bird.x=.4;bird.escape=0;
   const arrival=SLING_DRAW+BALLOON_FLIGHT;
   round.aim={x:bird.x+bird.speed*arrival/1000,y:gullHeight(bird,yachtSession.elapsed+arrival)};
   yachtAction(' ');yachtAction(' ');
 }
 hitGull();advanceYacht(SLING_DRAW+BALLOON_FLIGHT-1);draw();`);
 assert.equal(g.run('round.left'),9);
 assert.equal(g.run('state.crystals'),0);
 assert.equal(g.run('round.featherBursts.length'),0);
 g.run('advanceYacht(2);draw();advanceYacht(300);draw()');
 assert.equal(g.run('round.gulls[0].escape>0'),true);
 assert.equal(g.run('round.shot===null&&round.featherBursts.length===1&&round.featherBursts[0].age===301'),true);
 assert.ok(g.run('Math.abs(round.featherBursts[0].x-round.aim.x)<1e-6'));
 assert.equal(g.run('state.crystals'),2);
 const reload=game(null,g.snapshot());
 assert.equal(reload.run('nearYachtDock()&&state.crystals===2&&!yachtSession'),true);
 g.run(`round.aim={x:.5,y:.17};
 for(let i=0;i<8;i++){yachtAction(' ');advanceYacht(1100);}
 hitGull();advanceYacht(300);`);
 assert.equal(g.run('round.left'),0);
 assert.equal(g.run('round.featherBursts.length'),0);
 assert.equal(g.run('yachtSession.phase'),'slingshot');
 g.run('advanceYacht(1000);draw()');
 assert.equal(g.run('yachtSession.phase'),'slingScore');
 assert.equal(g.run('round.featherBursts.length'),1);
 g.run('advanceSwimming(1000)');
 assert.equal(g.run('round.featherBursts.length'),0);
 assert.equal(g.run('currentEnergyActivity()'),null);
 assert.equal(g.run('state.crystals'),4);
 assert.equal(g.run('state.earnedCrystals-earnedBefore'),4);
 g.run("yachtAction('enter')");
 assert.equal(g.run('yachtSession.sling.left===10&&!yachtSession.sling.hits&&!yachtSession.sling.featherBursts.length'),true);
 g.run("yachtAction('x')");
 assert.equal(g.run("yachtSession.phase==='cruise'&&!yachtSession.sling"),true);
 g.run("yachtAction('w')");
 assert.equal(g.run('yachtSession.phase'),'slide');
});

test('Seagull Slingshot misses keep flying after reload and splash before the scorecard',()=>{
 const g=game();
 g.run(`ctx.createRadialGradient=ctx.createLinearGradient=()=>({addColorStop(){}});
 Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();yachtAction('g');
 const round=yachtSession.sling;
 round.gulls=[];round.left=2;round.aim={x:.7,y:.17};
 yachtAction(' ');advanceYacht(SLING_DRAW/2);draw();
 advanceYacht(SLING_DRAW/2+SLING_SNAP);draw();
 advanceYacht(BALLOON_FLIGHT-SLING_SNAP+300);draw();
 const high=round.misses[0];`);
 assert.equal(g.run('round.shot===null&&high.age===300&&high.age<high.waterTime'),true);
 g.run(`round.aim={x:.5,y:.63};launchBalloon(round,true);
 advanceYacht(BALLOON_FLIGHT);draw();
 const low=round.misses[1];`);
 assert.equal(g.run('round.misses.length'),2);
 assert.equal(g.run('round.featherBursts.length'),0);
 assert.equal(g.run('low.waterTime<high.waterTime'),true);
 for(const miss of ['high','low']){
  assert.equal(g.run(`balloonPosition(${miss},960,BALLOON_FLIGHT).y===${miss}.y*600`),true);
  assert.equal(g.run(`balloonPosition(${miss},960,BALLOON_FLIGHT+${miss}.waterTime-1).y<BALLOON_WATER`),true);
  assert.equal(g.run(`Math.abs(balloonPosition(${miss},960,BALLOON_FLIGHT+${miss}.waterTime).y-BALLOON_WATER)<1e-6`),true);
 }
 g.run('advanceYacht(low.waterTime+220);draw()');
 assert.equal(g.run('yachtSession.phase'),'slingshot');
 g.run('advanceYacht(SPLASH_DURATION);draw()');
 assert.equal(g.run("yachtSession.phase==='slingScore'&&!round.misses.length&&state.crystals===0"),true);
});

test('Seagull Slingshot guards entry and lets the last round finish at zero energy',()=>{
 const g=game();
 g.run(`Object.assign(player,YACHT_DOCK);state.crystals=500;state.power=0;boardYacht();yachtAction('g')`);
 assert.equal(g.run('yachtSession.phase'),'cruise');
 g.run(`state.power=100;$('#yachtSling').onclick();yachtKey({key:'ArrowRight',preventDefault(){}});advanceSwimming(2400)`);
 assert.equal(g.run('state.power'),99.6);
 assert.equal(g.run('yachtSession.sling.aim.x>.5'),true);
 g.run("yachtAction('escape');advanceSwimming(1000)");
 assert.equal(g.run("!keys.size&&state.power>99.6&&yachtSession.phase==='cruise'"),true);
 g.run("yachtAction('g');state.power=.001;advanceSwimming(40)");
 assert.ok(g.run('yachtSession.phase==="slingshot"&&state.power===0'));
 g.run('yachtSession.sling.left=1;launchBalloon(yachtSession.sling);advanceSwimming(5000);advanceSwimming(5000)');
 assert.ok(g.run('yachtSession.phase==="slingScore"'));g.run('leaveYacht(false)');
 g.run("state.power=100;boardYacht();yachtAction('g');switchAge('9-10')");
 assert.equal(g.run('yachtSession'),null);
});

test('waterslide gains speed by steering high on the outside of bends',()=>{
 const g=game();
 const ride=steering=>g.run(`(()=>{
 Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();yachtAction('w');
 let rideTime=0;
 while(yachtSession.phase==='slide'){
   keys.clear();
   const outside=slideBank(yachtSession.progress*.013)<0?'arrowright':'arrowleft';
   ${steering}
   advanceYacht(16);rideTime+=16;
 }
 const result=[rideTime,yachtSession.speed];
 leaveYacht(false);return result;})()`);
 const coast=ride('');
 const inside=ride("keys.add(outside==='arrowright'?'arrowleft':'arrowright');");
 const banked=ride('keys.add(outside);');
 assert.equal(coast[0],20000);
 assert.ok(banked[0]<inside[0]&&banked[0]<coast[0]);
 assert.ok(banked[1]>inside[1]&&banked[1]>coast[1]);
});

test('waterslide jump window, varied tricks, single payout, swim and exhaustion',()=>{
 const g=game();
 g.run("Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();yachtAction('w');advanceYacht(SLIDE_TIME-250)");
 assert.equal(g.run('yachtSession.jumped'),false);
 g.run("yachtAction(' ');advanceYacht(250);for(const key of ['arrowup','arrowup','arrowleft','arrowright'])yachtAction(key);advanceYacht(AIR_TIME);advanceYacht(YACHT_SPLASH_TIME)");
 assert.equal(g.run('yachtSession.score'),10);
 assert.equal(g.run('state.crystals'),20);
 g.run("yachtAction('x')");
 assert.equal(g.run('swimming&&yachtSwim&&!islandPolys.some(poly=>inside(player.x,player.y,poly))'),true);
 assert.equal(game(null,g.snapshot()).run('nearYachtDock()'),true);
 g.run("swimming=false;Object.assign(player,YACHT_DOCK);boardYacht();state.power=.001;yachtAction('w');advanceSwimming(40)");
 assert.equal(g.run('!yachtSession&&nearYachtDock()'),true);
 assert.equal(g.run('state.crystals'),20);
});

test('waterslide chase view renders queued rotations through a late landing',()=>{
 const g=game();
 g.run(`ctx.createRadialGradient=ctx.createLinearGradient=()=>({addColorStop(){}});
 Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();advanceYacht(3500);draw();
 yachtAction('w');advanceYacht(SLIDE_TIME-250);draw();yachtAction(' ');advanceYacht(250);draw();
 advanceYacht(AIR_TIME-300);yachtAction('arrowup');yachtAction('arrowleft');advanceYacht(230);draw();`);
 assert.equal(g.run('yachtSession.rotations[0].end===yachtSession.rotations[1].start'),true);
 g.run('advanceYacht(460);draw()');
 assert.equal(g.run('yachtSession.phase'),'air');
 g.run('advanceYacht(231);draw()');
 assert.equal(g.run('yachtSession.phase'),'splash');
 g.run('advanceYacht(YACHT_SPLASH_TIME/2);draw()');
 assert.equal(g.run('yachtSession.phase'),'splash');
 g.run('advanceYacht(YACHT_SPLASH_TIME/2);draw()');
 assert.equal(g.run('yachtSession.phase'),'score');
 assert.equal(g.run('yachtSession.score'),8);
});


test('waterslide early, late, and missed takeoffs lock out all tricks through bellyflop',()=>{
 for(const attempt of ['early','late','none']){
  const g=game();
  g.run("Object.assign(player,YACHT_DOCK);state.crystals=500;boardYacht();yachtAction('w');advanceYacht(SLIDE_TIME-JUMP_WINDOW-1)");
  if(attempt==='early')g.run("yachtAction(' ');advanceYacht(1);yachtAction(' ')");
  g.run('advanceYacht(JUMP_WINDOW+1)');
  if(attempt==='late')g.run("yachtAction(' ')");
  g.run("yachtAction('arrowup');advanceYacht(AIR_TIME);advanceYacht(YACHT_SPLASH_TIME)");
  assert.equal(g.run('yachtSession.jumped'),false);
  assert.equal(g.run('yachtSession.tricks.length'),0);
  assert.equal(g.node('#yachtHint').textContent,'Bellyflop');
 }
});

test('rocket patrol scores diving drones, saves a local best and continues after the flagship',()=>{
  const g=rocketGame();launchTestRocket(g);g.run('advanceRocket(10000);keys.clear();const patrol=rocketSession.patrol');
  g.run('patrol.enemies=patrol.enemies.slice(0,1);Object.assign(patrol.enemies[0],{mode:"dive",timer:0,fromX:120,aim:120});patrol.shots=[{x:120,y:55}];advanceRocket(1)');
  assert.equal(g.run('patrol.score'),200);assert.equal(g.run('patrol.wave'),2);
  assert.equal(game(null,g.snapshot()).run('state.patrolBest'),200);
  g.run('patrol.enemies=[];advanceRocket(1);advanceRocket(10000)');
  assert.equal(g.run('patrol.wave'),4);
  g.run('patrol.enemies=[];advanceRocket(1)');assert.equal(g.run('rocketSession.phase'),'checkpoint');
  g.run('choosePatrolRoute(false)');assert.equal(g.run('patrol.sector'),2);
  assert.equal(g.run('patrol.score'),200);assert.equal(g.run('currentProfile().rocketFuel'),1);
  g.run('patrolHit(patrol);patrolHit(patrol)');assert.equal(g.run('patrol.shields'),2);
  g.run('patrol.immune=0;patrolHit(patrol);patrol.immune=0;patrolHit(patrol)');assert.equal(g.run('rocketSession.phase'),'return');
});

test('legacy Baja landings and shoreline vehicles move west exactly once',()=>{
const old={solved:[3],upgrades:[],x:-1560,y:97,parkedPlane:{x:-1560,y:206,heading:0,shore:{x:-1560,y:162}},parkedBoat:{x:-1550,y:215,heading:0,vessel:'speedboat'}};
const g=game(old);
for(const session of [g,game(null,g.snapshot())]){
 assert.ok(session.run('nearBajaHut()&&state.solved.includes(3)'));
 assert.ok(session.run('state.parkedPlane.shore.x===bajaLand.x&&state.parkedPlane.x===bajaLand.x'));
 assert.equal(session.run('state.parkedBoat.x'),-2830);
}
const current=game({...old,worldLeft:-2952,x:230,y:176});
assert.equal(current.run('state.parkedBoat.x'),-1550);
});

test('Baja hut sells a permanent quad, pays first place once, and returns exhausted racers to land',()=>{
  const g=game();
  g.run('player.x=bajaLand.x;player.y=bajaLand.y+12;state.crystals=49;near=nearby();interact()');
  assert.equal(g.run('near'),111);
  assert.equal(g.run('bajaRace'),null);
  g.run('state.crystals=50;interact();bajaRace.countdown=0;keys.add("up");advanceSwimming(40)');
  assert.equal(g.run('state.crystals'),0);
  assert.ok(g.run('bajaRace.cars[0].vx>0'));
  g.run('const racer=bajaRace.cars[0];Object.assign(racer,bajaRace.track.point(0),{index:3*bajaRace.track.line.length-1});advanceSwimming(16);advanceSwimming(16)');
  assert.equal(g.run('state.crystals'),10);
  const loaded=game(null,g.snapshot());
  assert.equal(loaded.run('currentProfile().quad && nearBajaHut()'),true);
  loaded.run('startBajaRace();bajaRace.countdown=0;state.power=.001;advanceSwimming(40)');
  assert.equal(loaded.run('state.crystals'),10);
  assert.ok(loaded.run('bajaRace&&state.power===0'));loaded.run('leaveBaja()');
  assert.equal(loaded.run('nearBajaHut()&&canWalk(player.x,player.y)'),true);
});

test('Baja Question Hut earns a quad through ten discoveries without leaving the mainland',()=>{
  const g=game();
  g.run('player.x=bajaQuestionHut.x;player.y=bajaQuestionHut.y+12;state.power=0;near=nearby();interact()');
  assert.equal(g.node('#challenge').open,true);
  assert.ok(g.node('#challengeCategory').textContent.startsWith(g.run('bajaQuestionHut.name')));
  for(let count=1;count<=10;count++){
  g.node('#acceptTask').onclick();
    g.node('#answer').value=g.run('String(questions[active].answer)');
    g.run('checkAnswer()');
    assert.equal(g.run('state.crystals'),count*5);
    if(count<10)g.node('#nextQuestion').onclick();
  }
  assert.equal(g.run('player.x===bajaQuestionHut.x && player.y===bajaQuestionHut.y+12'),true);
  assert.equal(g.run('state.power'),100);
  g.node('#backIsland').onclick();
  g.run('player.x=bajaLand.x;player.y=bajaLand.y+12;near=nearby();interact()');
  assert.equal(g.run('!!bajaRace && currentProfile().quad && state.crystals===0'),true);
});

test('Baja selects all five circuits and rivals finish three laps on each',()=>{
  const g=game();
  g.run('currentProfile().quad=true;player.x=bajaLand.x;player.y=bajaLand.y+12');
  assert.equal(g.run('bajaTracks.length'),5);
  for(let i=0;i<5;i++){
    g.run(`Math.random=()=>${(i+.5)/5};startBajaRace();bajaRace.countdown=0`);
    assert.equal(g.run(`bajaRace.track===bajaTracks[${i}]`),true);
    assert.equal(g.node('#bajaTrackTitle').textContent,g.run('bajaRace.track.name'));
    g.run('for(let step=0;step<5000&&bajaRace.finishers<3;step++)advanceBaja(16)');
    assert.equal(g.run('bajaRace.cars.slice(1).every(rival=>rival.finished&&rival.progress>=3*bajaRace.track.line.length)'),true);
    g.run('leaveBaja()');
  }
});

test('Baja tabletops support a slow crossing and launch a faster quad',()=>{
  const g=game();
  assert.equal(g.run('bajaTracks.filter(track=>track.tabletop).map(track=>track.name).join(", ")'),'Mesa Oval, Copper Canyon');
  g.run('currentProfile().quad=true;player.x=bajaLand.x;player.y=bajaLand.y+12');
  for(const selection of [.3,.7]){
    g.run(`Math.random=()=>${selection};startBajaRace()`);
    for(const speed of [30,105]){
      const outcome=JSON.parse(g.run(`JSON.stringify((()=>{
        const car=bajaRace.cars[0],table=bajaRace.track.tabletop;
        const dx=Math.cos(table.angle),dy=Math.sin(table.angle);
        Object.assign(car,{x:table.x-24*dx,y:table.y-24*dy,heading:table.angle,
          vx:${speed}*dx,vy:${speed}*dy,index:4,z:0,lift:0,airborne:false});
        let peak=0,launched=false;
        for(let step=0;step<180;step++){
          if(${speed}>65||Math.hypot(car.vx,car.vy)<29)keys.add('up');else keys.delete('up');
          bajaDrive(car,.016);
          peak=Math.max(peak,car.z);launched||=car.airborne;
          if(table.distance(car)>table.landing+8&&!car.airborne&&!car.landing)break;
        }
        return {launched,aboveDeck:peak>table.height,landed:!car.airborne&&car.z===0&&table.distance(car)>51};
      })())`));
      assert.deepEqual(outcome,{launched:speed>65,aboveDeck:speed>65,landed:true});
    }
    g.run('leaveBaja()');
  }
});

test('Baja quad pivots on the rear at takeoff and on the front at touchdown',()=>{
  const g=game();
  const outcome=g.run(`(()=>{
    const car={z:0,pitch:0,lift:0,takeoff:0,landing:0,airborne:false};
    const wheelHeight=axle=>car.z+axle*Math.sin(car.pitch);
    advanceBajaJump(car,.016,null,0,80);
    const rearStartsPlanted=Math.abs(wheelHeight(BAJA_REAR_AXLE))<1e-9;
    const frontLiftsFirst=wheelHeight(BAJA_FRONT_AXLE)>0&&!car.airborne;
    while(car.takeoff)advanceBajaJump(car,.016,null,0,0);
    while(car.airborne)advanceBajaJump(car,.016,null,0,0);
    const frontLandsFirst=Math.abs(wheelHeight(BAJA_FRONT_AXLE))<1e-9&&wheelHeight(BAJA_REAR_AXLE)>0;
    while(car.landing)advanceBajaJump(car,.016,null,0,0);
    return rearStartsPlanted&&frontLiftsFirst&&frontLandsFirst&&car.z===0&&car.pitch===0;
  })()`);
  assert.equal(outcome,true);
});

test('Redline Ridge learning funds a permanent bike and exhaustion returns the rider to shore',()=>{
  const g=game();
  g.run('player.x=redlineShop.x;player.y=redlineShop.y+12;state.crystals=49;near=nearby();interact()');
  assert.equal(g.run('redlineRace'),null);
  g.run('player.x=redlineSchool.x;player.y=redlineSchool.y+12;state.power=0;near=nearby();interact()');
  assert.match(g.node('#challengeCategory').textContent,/Redline Learning Center/);
  g.node('#acceptTask').onclick();
  g.node('#answer').value=g.run('String(questions[active].answer)');
  g.run('checkAnswer()');
  assert.equal(g.run('state.power'),20);
  g.node('#backIsland').onclick();
  g.run('player.x=redlineShop.x;player.y=redlineShop.y+12;near=nearby();interact()');
  assert.equal(g.run('!!redlineRace&&currentProfile().dirtBike&&state.crystals===4'),true);
  const reload=game(null,g.snapshot());
  assert.equal(reload.run('redlineRace===null&&nearRedlineSite()===redlineShop'),true);
  reload.run('startRedlineRace();redlineRace.countdown=0;state.power=.001;advanceSwimming(40)');
  assert.ok(reload.run('redlineRace&&state.power===0'));reload.run('leaveRedlineRace()');
  assert.equal(reload.run('redlineRace===null&&currentProfile().dirtBike&&state.crystals===4&&canWalk(player.x,player.y)'),true);
});

test('Redline Ridge selects five courses with jumps, rivals and boost heat',()=>{
  const g=game();
  g.run('currentProfile().dirtBike=true;player.x=redlineShop.x;player.y=redlineShop.y+12');
  assert.deepEqual(Array.from(g.run('redlineTracks.map(track=>track.finish-REDLINE_START_X)')),[2161,2192,2087,2275,2178].map(distance=>3*distance));
  for(let i=0;i<5;i++){
    g.run(`Math.random=()=>${(i+.5)/5};startRedlineRace();redlineRace.countdown=0`);
    assert.equal(g.run(`redlineRace.track===redlineTracks[${i}]`),true);
    assert.ok(g.run(`(()=>{
      const bike=redlineRace.riders[0];
      keys.add('right');keys.add(' ');
      let jumped=false,overheated=false;
      for(let step=0;step<5400&&!redlineRace.result;step++){
        if(bike.airborne)keys.delete('right');else keys.add('right');
        if(bike.overheated){overheated=true;keys.delete(' ');}
        advanceRedline(16);jumped||=bike.airborne;
      }
      return jumped&&overheated&&bike.finish>0&&redlineRace.riders.slice(1).every(rider=>rider.x>redlineRace.track.finish*.7);
    })()`));
    g.run('leaveRedlineRace()');
  }
});

test('Redline finish times and payout stay fixed as all riders coast past the line',()=>{
  const g=game();
  g.run(`player.x=redlineShop.x;player.y=redlineShop.y+12;currentProfile().dirtBike=true;
    startRedlineRace();const race=redlineRace,bike=race.riders[0],balance=state.crystals;
    race.countdown=0;race.riders.forEach((r,i)=>{r.x=race.track.finish-1-10*i;r.speed=190;});
    keys.add('right');advanceRedline(16);const crossing=bike.x,stamp=bike.finish;
    advanceRedline(16);`);
  assert.equal(g.run('bike.x>crossing&&bike.speed>0&&bike.speed<190&&race.place===1'),true);
  g.run('for(let i=0;i<220;i++)advanceRedline(16)');
  assert.equal(g.run('race.riders.every(r=>r.x>race.track.finish+25&&r.speed===0&&r.finish>0)'),true);
  assert.equal(g.run('bike.finish===stamp&&state.crystals===balance+10'),true);
});

test('Redline counts separate overheats per lap and ends the race on the third',()=>{
  const g=game();
  g.run(`player.x=redlineShop.x;player.y=redlineShop.y+12;currentProfile().dirtBike=true;
    startRedlineRace();redlineRace.countdown=0;
    const race=redlineRace,bike=race.riders[0],balance=state.crystals;
    function overheat(){
      keys.add(' ');while(!bike.overheated)advanceRedline(16);
      keys.clear();
    }
    function cool(){while(bike.overheated)advanceRedline(16);}
    overheat();cool();overheat();advanceRedline(16);`);
  assert.equal(g.run('race.overheats'),2);
  g.run('bike.x=REDLINE_START_X+(race.track.finish-REDLINE_START_X)/3+1;advanceRedline(16)');
  assert.equal(g.run('race.lap===2&&race.overheats===0&&bike.overheated'),true);
  g.run('cool();overheat();cool();overheat();cool();overheat();advanceRedline(250)');
  assert.equal(g.run('race.overheats===3&&race.blastAge===.25&&!!race.result&&state.crystals===balance'),true);
  g.run('leaveRedlineRace();startRedlineRace()');
  assert.equal(g.run('redlineRace.lap===1&&redlineRace.overheats===0&&redlineRace.blastAge===null&&currentProfile().dirtBike'),true);
});

test('Redline rewards rear-wheel downslope contact and requires remount after a tail-heavy landing',()=>{
  const g=game();
  g.run(`player.x=redlineShop.x;player.y=redlineShop.y+12;currentProfile().dirtBike=true;startRedlineRace();
    const bike=redlineRace.riders[0];redlineRace.track={ground:[[0,60],[150,60],[250,20],[600,20]],finish:570,rough:[]};
    function dropBike(pitch){
      Object.assign(bike,{x:190,z:42,vy:-65,speed:120,pitch,pitchRate:0,airborne:true,wiped:false});
      keys.clear();advanceRedlineRider(bike,0,.016,redlineRace);
    }`);
  g.run('dropBike(.12)');
  assert.ok(g.run('!bike.airborne&&!bike.wiped&&bike.speed>120&&bike.rearShock.travel>bike.frontShock.travel'));
  g.run('dropBike(1.15);keys.add("right");for(let i=0;i<80;i++)advanceRedlineRider(bike,0,.016,redlineRace)');
  assert.ok(g.run('bike.wiped&&bike.speed===0'));
  g.run('redlineKey({key:"e",preventDefault(){}})');
  assert.ok(g.run('bike.wiped&&bike.crash.remount'));
  g.run('for(let i=0;i<250;i++)advanceRedlineRider(bike,0,.016,redlineRace);keys.add("right");advanceRedlineRider(bike,0,.016,redlineRace)');
  assert.ok(g.run('!bike.wiped&&bike.speed>0'));
});

test('nose-first Redline falls throw farther at speed and leave a lateral skid after remount',()=>{
  const g=game();
  g.run(`player.x=redlineShop.x;player.y=redlineShop.y+12;currentProfile().dirtBike=true;
    function drop(speed){
      startRedlineRace();
      const race=redlineRace,b=race.riders[0];
      Object.assign(b,{x:100,lane:3,targetLane:3,z:10,pitch:-1.12,speed,airborne:true,vy:-60});
      advanceRedlineRider(b,0,.016,race);
      if(!b.wiped||!b.crash.forward)throw Error('Expected a forward fall');
      advanceRedlineRider(b,0,.4,race);advanceRedlineRider(b,0,.65,race);
      const distance=b.crash.throwDistance;
      if(!(b.crash.startX+distance>b.x&&b.lane<3&&b.lane>=0))throw Error('Fall trajectory');
      remountRedline();advanceRedlineRider(b,0,2,race);
      if(!b.wiped)throw Error('Skipped walk back');
      advanceRedlineRider(b,0,b.crash.walkDuration,race);
      if(b.wiped||b.skids[0].length<3||b.skids[0][0][1]===b.skids[0].at(-1)[1])throw Error('Missing skid');
      leaveRedlineRace();return distance;
    }`);
  assert.equal(g.run('drop(200)'),2*g.run('drop(100)'));
});

test('Redline lean-back input only acts in the air',()=>{
  const g=game();
  g.run('player.x=redlineShop.x;player.y=redlineShop.y+12;currentProfile().dirtBike=true;startRedlineRace()');
  const run=(inputs,airborne=false)=>g.run(`(()=>{
    const bike=JSON.parse(JSON.stringify(redlineRace.riders[0]));
    Object.assign(bike,{speed:100,z:${airborne?50:0},airborne:${airborne}});
    keys.clear();for(const key of ${JSON.stringify(inputs)})keys.add(key);
    advanceRedlineRider(bike,0,.04,redlineRace);
    return [bike.speed,bike.pitch];
  })()`);
  for(const input of ['arrowleft','a','left']){
    for(const throttle of [[],['right'],[' ']])assert.deepEqual(run([...throttle,input]),run(throttle));
    assert.ok(run([input],true)[1]>run([],true)[1]);
  }
});

function floatplaneGame(gas=100){
  const g=game();
  g.run(`player.x=PLANE_DOCK.x;player.y=PLANE_DOCK.y;currentProfile().planeFuel=${gas};
    const flySteps=n=>{for(let i=0;i<n;i++)advanceSwimming(40);};
    function flyTo(phase){
      for(let i=0;i<400&&planeSession?.phase!==phase;i++)flySteps(1);
      if(planeSession?.phase!==phase)throw Error("Did not reach "+phase);
    }
    useFlightSite();`);
  return g;
}

test('Flight School earns gas once per lesson, cycles per age and keeps discoveries separate',()=>{
  const g=game();
  assert.equal(g.run('currentProfile().planeFuel'),0);
  for(const level of ['5-6','7-8','9-10','11-12']){
    g.run(`switchAge('${level}');player.x=FLIGHT_SCHOOL.x;player.y=FLIGHT_SCHOOL.y+12;
      currentProfile().planeFuel=0;state.power=0;near=nearby();interact();`);
    assert.equal(g.run('near'),115);
  g.node('#acceptTask').onclick();
    assert.equal(g.node('#flightSchool').open,true);
    assert.ok(g.run('FLIGHT_LESSONS[ageLevel].every(q=>q.length===5&&new Set(q.slice(1,4)).size===3)'));
    g.run('answerFlightLesson(1)');
    assert.equal(g.run('currentProfile().planeFuel'),0);
    g.run('answerFlightLesson(0);answerFlightLesson(0)');
    assert.equal(g.run('currentProfile().planeFuel'),20);
    assert.equal(g.run('state.power'),10);
    g.run('for(let i=1;i<5;i++){$("#flightNext").onclick();answerFlightLesson(0);}');
    assert.equal(g.run('currentProfile().planeFuel'),100);
    assert.equal(g.run('state.flightIndex'),5);
    assert.equal(g.run('state.crystals+state.solved.length'),0);
  }
  const loaded=game(null,g.snapshot());
  assert.equal(loaded.run('state.flightIndex'),5);
  assert.equal(loaded.run('currentProfile().planeFuel'),100);
  loaded.run('$("#profileName").value="Pilot";createProfile()');
  assert.equal(loaded.run('currentProfile().planeFuel+state.flightIndex'),0);
});

test('floatplane requires earned gas and energy, while admin can fly without spending either',()=>{
  const g=floatplaneGame(0);
  assert.ok(g.run('!planeSession&&nearby()===116'));
  g.run('currentProfile().planeFuel=20;state.power=0;useFlightSite()');
  assert.equal(g.run('planeSession'),null);
  g.run('currentProfile().planeFuel=0;$("#adminPassword").value="admin";applyAdminOverride();useFlightSite();keys.add("up");flyTo("air");draw()');
  assert.equal(g.run('planeSession.phase'),'air');
  assert.equal(g.run('currentProfile().planeFuel'),0);
  assert.equal(g.run('state.power'),100);
  assert.equal(g.run('state.crystals'),100000);
  assert.equal(game(null,g.snapshot()).run('currentProfile().planeFuel'),0);
});

test('floatplane run takes open water, pauses, banks, changes throttle, and lands on the chart',()=>{
  const g=floatplaneGame();
  assert.equal(g.run('currentEnergyActivity()'),'plane');
  g.run('keys.add("w");flySteps(290);draw()');
  assert.equal(g.run('planeSession.phase'),'taxi');
  assert.ok(g.run('player.x>PLANE_BERTH.x+500&&planeSession.speed>110&&planeSession.trail.length>0'));
  g.run('flyTo("liftoff");keys.clear();draw()');
  assert.ok(g.run('planeSession.phase==="liftoff"&&planeSession.speed===120&&player.x-PLANE_BERTH.x>550'));
  g.run('flyTo("air");draw()');
  assert.ok(g.run('planeSession.phase==="air"&&planeSession.alt>=10&&player.x-PLANE_BERTH.x>690'));
  g.run('flySteps(65);draw()');
  const paused=g.run('JSON.stringify([player,planeSession,currentProfile().planeFuel,state.power])');
  g.run('$("#challenge").showModal();flySteps(30);$("#challenge").close()');
  assert.equal(g.run('JSON.stringify([player,planeSession,currentProfile().planeFuel,state.power])'),paused);
  g.run('keys.add("a");keys.add("q");keys.add("w");flySteps(15);draw()');
  assert.ok(g.run('planeSession.heading<0&&planeSession.bank<0&&planeSession.throttle<.5&&planeSession.alt>48'));
  assert.ok(g.run('currentProfile().planeFuel<100&&state.power<100'));
  const loaded=game(null,g.snapshot());
  assert.ok(loaded.run('!planeSession&&player.x===PLANE_DOCK.x&&player.y===PLANE_DOCK.y&&canWalk(player.x,player.y)'));
  g.run('keys.clear();keys.add("down");flySteps(160);draw()');
  assert.ok(g.run('planeSession.phase==="taxi"&&planeSession.alt===0&&player.y<1300&&player.x>1400'));
});

test('floatplane acceleration increases throughout the water run at different frame rates',()=>{
  for(const dt of [16,40]){
    const g=floatplaneGame();
    const speeds=g.run(`keys.add("w");Array.from({length:6},()=>{
      for(let i=0;i<2000/${dt};i++)advanceFlight(${dt});
      return planeSession.speed;
    })`);
    assert.ok(speeds[0]<13&&speeds[5]>118&&speeds[5]<120);
    for(let i=2;i<speeds.length;i++)assert.ok(speeds[i]-speeds[i-1]>speeds[i-1]-speeds[i-2]);
    assert.ok(g.run('planeSession.phase==="taxi"&&player.x-PLANE_BERTH.x>580'));
    g.run('advanceFlight(40)');
    assert.equal(g.run('planeSession.phase'),'liftoff');
  }
});

test('floatplane prop wash builds before the run, trails the floats and fades on release',()=>{
  const g=floatplaneGame();
  g.run('flySteps(5);keys.add("up");flySteps(10)');
  assert.ok(g.run('planeSession.speed<6&&planeSession.trail.at(-1).wash>.7&&planeSession.trail.at(-1).spray<.05'));
  g.run('flySteps(280);draw()');
  assert.ok(g.run('planeSession.trail.at(-1).spray>.9&&planeSession.trail[0].x<player.x-140'));
  g.run('keys.clear();flySteps(180);draw()');
  assert.ok(g.run('planeSession.speed===0&&!planeSession.trail.length'));
});

test('floatplane keeps the map and collision checks until ten feet, and returns to the map below ten feet',()=>{
  const g=floatplaneGame();
  g.run(`let views=0;const cockpit=drawFlightView;
    drawFlightView=p=>{views++;cockpit(p);};
    keys.add("up");flyTo("liftoff");flySteps(29);draw()`);
  assert.ok(g.run('planeSession.phase==="liftoff"&&planeSession.alt>9&&planeSession.alt<10&&views===0'));
  assert.ok(g.run('planeSession.trail.some(t=>t.spray>.8)&&planeSession.trail.at(-1).wash<.25'));
  // The pilot can jump out at any speed, including during liftoff.
  assert.ok(!g.node('#mapPlaneExit').hidden&&g.node('#planeThrottle').hidden);
  assert.equal(g.node('#mapPlaneExit .suggestion-label').textContent,'Jump out');
  g.run('flySteps(1);draw()');
  assert.ok(g.run('planeSession.phase==="air"&&planeSession.alt>=10&&views===1&&!planeSession.trail.length'));
  // Descend below ten feet: the flight continues from the map view.
  g.run('Object.assign(planeSession,{alt:10.5,climb:-12,time:3000});keys.clear();keys.add("down");flySteps(2);draw()');
  assert.ok(g.run('planeSession.phase==="air"&&planeSession.alt<10&&planeSession.lowView&&views===1'));
  assert.match(g.node('#planeStatus').textContent,/Alt \d+/);
  // Hovering just above ten feet stays on the map until the plane clears the margin.
  g.run('planeSession.alt=10.5;planeSession.climb=0;keys.clear();flySteps(1);draw()');
  assert.equal(g.run('views'),1);
  g.run('planeSession.alt=12.5;flySteps(1);draw()');
  assert.ok(g.run('!planeSession.lowView&&views===2'));
  const blocked=floatplaneGame();
  blocked.run(`keys.add("up");flyTo("liftoff");flySteps(29);
    piers.push({x:player.x+23,y:player.y-10,w:18,h:20});flySteps(1)`);
  assert.equal(blocked.run('planeSession.phase'),'crash');
});

test('floatplane can park, reload and board at a remote shore without moving the boat',()=>{
  const g=floatplaneGame();
  g.run('player.x=1120;player.y=740;state.boatIsland="driftwood-isle";stepFromPlane();draw()');
  assert.ok(g.run('!planeSession&&nearby()===116&&canWalk(player.x,player.y)&&state.boatIslandsVisited.includes("turtle-lagoon")'));
  assert.equal(g.run('state.boatIsland'),'driftwood-isle');
  const loaded=game(null,g.snapshot());
  assert.ok(loaded.run('nearby()===116&&state.parkedPlane.x===1120'));
  loaded.run('useFlightSite()');
  assert.ok(loaded.run('planeSession.phase==="taxi"&&player.y===740&&!state.parkedPlane'));
});

test('floatplane takeoff collision, low terrain and hard landings explode, rescue and rebuild',()=>{
  for(const setup of [
    'player.x=1120;player.y=740;planeSession.heading=Math.PI/2;planeSession.speed=72',
    'player.x=705;player.y=1272;Object.assign(planeSession,{phase:"air",speed:90,alt:24})',
    'player.x=970;Object.assign(planeSession,{phase:"air",time:3000,speed:115,alt:.1,climb:-25})'
  ]){
    const g=floatplaneGame();
    g.run(setup+';flySteps(12);draw()');
    assert.ok(g.run('planeSession.phase==="crash"&&planeSession.blast.debris.length>0&&boatExplosions.size===0'));
    g.run('flySteps(67);useFlightSite();draw()');
    assert.ok(g.run('!planeSession&&planeRepair>0&&canWalk(player.x,player.y)'));
    g.run('flySteps(300);useFlightSite()');
    assert.equal(g.run('planeSession.phase'),'taxi');
  }
});

test('floatplane repair boat brings two workers, fits whole parts and leaves with both workers after boarding reopens',()=>{
  const g=floatplaneGame();
  g.run(`crashPlane('Hard landing');advanceFlight(2600);
    const tank=currentProfile().planeFuel, home=planeRepairFrame().x;
    const parts=[], crew=[], partArt=drawFloatplanePart, workerArt=drawBoatRepairWorker;
    drawFloatplanePart=part=>{parts.push(part);partArt(part);};
    drawBoatRepairWorker=(x,y,pose,clock,i,facing)=>{
      crew.push([i,pose.workerPose]);workerArt(x,y,pose,clock,i,facing);
    };
    function repairScene(){parts.length=crew.length=0;draw();return JSON.stringify({parts,crew});}
    advanceFlight(1500);`);
  const ride=[[0,'ride'],[1,'ride']];
  assert.deepEqual(JSON.parse(g.run('repairScene()')),{parts:[],crew:ride});
  assert.ok(g.run(`planeRepairFrame().x<home&&planeRepairFrame().x>PLANE_BERTH.x&&planeRepairWake.wake.length>0`));
  assert.ok(g.run(`boatObstacles('plane').some(hull=>inside(planeRepairFrame().x,planeRepairFrame().y,hull))`));
  const paused=g.run('JSON.stringify([planeRepair,planeRepairWake])');
  g.run('$("#challenge").showModal();advanceSwimming(1000);repairScene();$("#challenge").close()');
  assert.equal(g.run('JSON.stringify([planeRepair,planeRepairWake])'),paused);
  g.run('advanceFlight(1500)');
  const plan=['Floats','Struts','Fuselage','Tail','Left wing','Right wing','Cockpit','Propeller'];
  for(const [i,part] of plan.entries()){
    assert.equal(g.run('planeRepairFrame().part'),part);
    assert.deepEqual(JSON.parse(g.run('repairScene()')),{parts:plan.slice(0,i+1),crew:[[0,'work'],[1,'work']]});
    assert.ok(g.run('planeUnderRepair()&&planeRepairFrame().x===PLANE_BERTH.x'));
    g.run('advanceFlight(1125)');
  }
  assert.deepEqual(JSON.parse(g.run('repairScene()')),{parts:plan,crew:ride});
  assert.ok(g.run('!planeUnderRepair()&&planeRepairFrame().phase==="departing"&&currentProfile().planeFuel===tank'));
  g.run('useFlightSite();advanceFlight(1500)');
  assert.ok(g.run('planeSession.phase==="taxi"&&planeRepairFrame().x>PLANE_BERTH.x&&planeRepairWake.wake.length>0'));
  assert.deepEqual(JSON.parse(g.run('repairScene()')).crew,ride);
  g.run('stepFromPlane();advanceFlight(1500)');
  assert.ok(g.run('!planeRepair&&!planeRepairWake'));
  assert.deepEqual(JSON.parse(g.run('repairScene()')),{parts:plan,crew:[]});
});

test('floatplane repair clears the workboat and wake on reload or age change',()=>{
  const g=floatplaneGame();
  g.run('crashPlane("Collision");advanceFlight(2600);advanceFlight(1000);save()');
  assert.ok(g.run('planeUnderRepair()&&planeRepairWake.wake.length>0'));
  const loaded=game(null,g.snapshot());
  assert.ok(loaded.run('!planeRepair&&!planeRepairWake&&nearby()===116'));
  assert.ok(g.run('switchAge("9-10");!planeRepair&&!planeRepairWake'));
});

test('fast boat, floatplane and parked-plane crashes explode both vessels; gentle bumps do not',()=>{
  const boats=()=>{
    const g=game({solved:[],upgrades:[],earnedCrystals:500});
    g.run(`state.crystals=500;buyJetski();player.x=JETSKI_DOCK.x;player.y=JETSKI_DOCK.y;launchJetski();advanceSwimming(600);
      player.x=1300;player.y=800;boatPosition={x:1300,y:800};boatMotion.heading=0;speedboatHeading=Math.PI/2;`);
    return g;
  };
  const gentle=boats();
  gentle.run('speedboatPosition={x:1345,y:800};for(let i=0;i<150;i++)driveBoat(20,.15,0)');
  assert.ok(gentle.run('boating&&boatExplosions.size===0&&player.x>1300'));
  const fast=boats();
  fast.run('speedboatPosition={x:1360,y:800};for(let i=0;i<40&&boating;i++)driveBoat(50,1,0)');
  assert.deepEqual(JSON.parse(fast.run('JSON.stringify([...boatExplosions.keys()].sort())')),['jetski','speedboat']);
  assert.ok(fast.run('!boating&&swimming&&[...boatExplosions.values()].every(b=>b.elapsed===BOAT_IGNITION_DURATION)'));
  const plane=floatplaneGame();
  plane.run(`state.speedboat=true;const h=planeSession.heading;speedboatPosition={x:player.x+150*Math.cos(h),y:player.y+150*Math.sin(h)};speedboatHeading=Math.PI/2;
    keys.add('arrowup');for(let i=0;i<200&&planeSession.phase==='taxi';i++)flySteps(1);`);
  assert.ok(plane.run(`planeSession.phase==='crash'&&planeSession.reason==='Boat collision'&&boatExplosions.has('speedboat')`));
  const parked=game({solved:[],upgrades:[],earnedCrystals:500});
  parked.run(`launchSpeedboat();advanceSwimming(600);player.x=PLANE_BERTH.x+110;player.y=PLANE_BERTH.y;
    boatPosition={x:player.x,y:player.y};boatMotion.heading=Math.PI;for(let i=0;i<60&&boating;i++)driveBoat(50,1,0);draw()`);
  assert.ok(parked.run(`boatExplosions.has('speedboat')&&planeWreck&&planeUnderRepair()`));
  parked.run('advanceFlight(BOAT_EXPLOSION_DURATION)');
  assert.ok(parked.run('!planeWreck&&planeUnderRepair()'));
});

test('floatplane on the water uses the boat HUD with a throttle lever that also works in the air',()=>{
  const g=floatplaneGame();
  g.run(`var space=shiftKey=>planeKey({key:' ',shiftKey,repeat:false,preventDefault(){}});
    var shown=id=>!$(id).hidden;`);
  assert.equal(g.run('$(".map-stage").planeMode'),'water');
  assert.ok(g.run(`shown('#boatInstruments')&&shown('#boatSpeedInstrument')&&shown('#boatFuelInstrument')&&shown('#planeThrottleInstrument')
    &&!shown('#boatTrimInstrument')&&shown('#mapPlaneThrottleUp')&&shown('#mapPlaneExit')&&!shown('#planeStatus')&&!shown('#planeActions')`));
  assert.match(g.run('$("#waterControls").textContent'),/^FLOATPLANE · .*Space \/ Shift\+Space throttle/);
  g.run('space(false);space(false)');
  assert.equal(g.run('planeSession.throttle'),.5);
  assert.equal(g.run('$("#planeThrottleValue").textContent'),'50%');
  g.run('space(true)');assert.equal(g.run('planeSession.throttle'),.25);
  g.run('space(true);space(true)');assert.equal(g.run('planeSession.throttle'),0);
  // Half throttle settles at half takeoff speed without holding a key.
  g.run('space(false);space(false);player.x=1300;player.y=900;planeSession.heading=-.3;flySteps(450)');
  const half=g.run('planeSession.speed');
  assert.ok(half>55&&half<=60&&g.run('planeSession.phase')==='taxi',String(half));
  assert.equal(g.run('$("#boatSpeedValue").textContent'),Math.round(half/120*100)+'%');
  assert.equal(g.run('$("#mapPlaneExit .suggestion-label").textContent'),'Dive off','open water offers a dive instead of stepping ashore');
  // Full throttle alone takes off, and the lever keeps working in flight.
  g.run('player.x=1300;player.y=900;planeSession.speed=0;space(false);space(false);for(let i=0;i<600&&planeSession.phase!=="air";i++)flySteps(1)');
  assert.equal(g.run('planeSession.phase'),'air');
  assert.equal(g.run('$(".map-stage").planeMode'),'active');
  assert.ok(g.run('!shown("#mapPlaneThrottleUp")&&shown("#planeThrottle")&&shown("#planeStatus")'));
  const cruise=g.run('planeSession.throttle');
  g.run('space(false)');assert.equal(g.run('planeSession.throttle'),Math.min(1,Math.floor(cruise*4+1e-6)/4+.25));
  g.run('space(true);space(true)');assert.ok(g.run('planeSession.throttle')<cruise);
  g.run('returnPlane("home")');
  assert.ok(g.run('!shown("#planeThrottleInstrument")&&!shown("#mapPlaneThrottleUp")&&!shown("#boatInstruments")'));
  assert.doesNotMatch(g.run('$("#waterControls").textContent'),/FLOATPLANE/);
});

test('X on open water opens the door, walks the pilot along the wing and dives off, leaving the plane afloat',()=>{
  const g=floatplaneGame();
  g.run(`var press=key=>planeKey({key,shiftKey:false,repeat:false,preventDefault(){}});
    player.x=1300;player.y=900;planeSession.heading=-.3;planeSession.speed=10;planeSession.throttle=.5;flySteps(1);var start={x:player.x,y:player.y};`);
  assert.equal(g.run('$("#mapPlaneExit .suggestion-label").textContent'),'Dive off');
  g.run('press("x")');
  assert.ok(g.run('planeSession.egress&&planeSession.throttle===0&&$("#mapPlaneExit").hidden'));
  // Controls are ignored while the pilot climbs out; frames draw the door and pilot.
  g.run('press("arrowup");press(" ");flySteps(15);draw();flySteps(15);draw()');
  assert.ok(g.run('planeSession.egress&&planeSession.throttle===0&&planeSession.speed<10&&!keys.has("arrowup")'));
  g.run('for(let i=0;i<60&&planeSession;i++)flySteps(1)');
  assert.ok(g.run('!planeSession&&swimming&&!!diveAnimation&&state.parkedPlane.afloat&&!state.parkedPlane.shore'));
  const reach=g.run('Math.hypot(player.x-state.parkedPlane.x,player.y-state.parkedPlane.y)');
  assert.ok(reach>15&&reach<25,'the pilot starts the dive from a wing tip: '+reach);
  g.run('draw();advanceSwimming(800);draw()');
  assert.ok(g.run('!diveAnimation&&swimming&&!islandPolys.some(poly=>inside(player.x,player.y,poly))'));
  // The floating plane survives a reload, and a swimmer beside it can climb back aboard.
  const restored=game(undefined,g.snapshot());
  assert.ok(restored.run('state.parkedPlane.afloat&&state.parkedPlane.shore===null'));
  g.run('player.x=state.parkedPlane.x+30;player.y=state.parkedPlane.y;near=nearby()');
  assert.equal(g.run('near'),116);
  g.run('interact()');
  assert.ok(g.run('planeSession?.phase==="taxi"&&!swimming&&!state.parkedPlane&&Math.hypot(player.x-start.x,player.y-start.y)<40'));
  // Without energy the pilot stays aboard.
  g.run('planeSession.speed=0;state.power=0;press("x")');
  assert.ok(g.run('!!planeSession&&!planeSession.egress'));
});

test('X at speed on the water dives off; the empty plane coasts on, then floats where it stops',()=>{
  const g=floatplaneGame();
  g.run(`var press=key=>planeKey({key,shiftKey:false,repeat:false,preventDefault(){}});
    player.x=1300;player.y=900;planeSession.heading=-.3;planeSession.speed=100;planeSession.throttle=1;flySteps(1);`);
  assert.equal(g.run('$("#mapPlaneExit .suggestion-label").textContent'),'Dive off');
  g.run('press("x");for(let i=0;i<80&&planeSession;i++)flySteps(1)');
  assert.ok(g.run('!planeSession&&swimming&&!state.parkedPlane&&planeGhost?.phase==="taxi"&&planeGhost.speed>20'));
  // The berth stays empty and boarding waits for the empty plane to stop.
  assert.match(g.run('planePrompt()'),/without a pilot/);
  g.run('draw();for(let i=0;i<300&&planeGhost;i++)flySteps(1);draw()');
  assert.ok(g.run('!planeGhost&&state.parkedPlane.afloat&&!planeWreck'));
  // Fast beside a landing, X still dives off rather than stepping ashore.
  const landing=floatplaneGame();
  landing.run(`planeSession.speed=80;flySteps(1)`);
  assert.equal(landing.run('$("#mapPlaneExit .suggestion-label").textContent'),'Dive off');
});

test('jumping out low over the map leaves the empty plane gliding to a splashdown or a crash',()=>{
  const g=floatplaneGame();
  g.run(`var press=key=>planeKey({key,shiftKey:false,repeat:false,preventDefault(){}});
    player.x=1300;player.y=900;Object.assign(planeSession,{phase:'air',alt:6,lowView:true,speed:80,climb:-2,heading:-.3,time:3000,throttle:.65,trail:[]});
    flySteps(1);`);
  assert.equal(g.node('#planeExit').textContent,'Jump out · X');
  g.run('press("x")');
  assert.ok(g.run('!planeSession&&swimming&&diveAnimation?.style==="dive"&&planeGhost.phase==="air"'));
  // Boarding is blocked at the dock while the plane flies on without a pilot.
  g.run('swimming=false;diveAnimation=null;player.x=PLANE_DOCK.x;player.y=PLANE_DOCK.y;near=nearby();interact()');
  assert.ok(g.run('near===116&&!planeSession'));
  g.run('draw();for(let i=0;i<400&&planeGhost?.phase==="air";i++)flySteps(1)');
  assert.ok(g.run('planeGhost?.phase==="taxi"'),'a gentle glide splashes down on open water');
  g.run('for(let i=0;i<400&&planeGhost;i++)flySteps(1)');
  assert.ok(g.run('state.parkedPlane.afloat&&!planeRepair'));
  // Over land the pilot rolls clear and the empty plane crashes into the scenery.
  const land=floatplaneGame();
  land.run(`var press=key=>planeKey({key,shiftKey:false,repeat:false,preventDefault(){}});
    player.x=FLIGHT_SCHOOL.x-70;player.y=FLIGHT_SCHOOL.y;
    Object.assign(planeSession,{phase:'air',alt:8,lowView:true,speed:70,climb:-3,heading:0,time:3000,throttle:.5,trail:[]});
    press("x");`);
  assert.ok(land.run('!planeSession&&!swimming&&!!shoreRecovery&&canWalk(player.x,player.y)&&!!planeGhost'));
  land.run('for(let i=0;i<200&&planeGhost;i++)flySteps(1);draw()');
  assert.ok(land.run('!planeGhost&&!!planeWreck&&planeRepair>0&&!state.parkedPlane'));
  // A coasting empty plane that rams a boat blows up both.
  const boat=floatplaneGame();
  boat.run(`state.speedboat=true;returnPlane('');speedboatPosition={x:1400,y:900};speedboatHeading=Math.PI/2;
    planeGhost={x:1330,y:900,heading:0,speed:80,alt:0,climb:0,bank:0,phase:'taxi',door:-1,time:0};
    for(let i=0;i<100&&planeGhost;i++)flySteps(1);`);
  assert.ok(boat.run('!planeGhost&&!!planeWreck&&boatExplosions.has("speedboat")'));
});

// Starts a skydive from 150 ft without a plane session.
function skydiveGame(){
  const g=floatplaneGame();
  g.run(`var dropAt=(x,y,alt=150)=>{resetFlight(false);player.x=x;player.y=y;
      startSkydive({alt,heading:0,speed:80,climb:0,bank:0,phase:'air',bailout:{side:-1}});};
    var sky=key=>skydiveKey({key,repeat:false,preventDefault(){}});`);
  return g;
}
test('cockpit bailout turns to the door, jumps into a skydive with a chute, and earns target crystals',()=>{
  const g=floatplaneGame();
  g.run(`var press=key=>planeKey({key,shiftKey:false,repeat:false,preventDefault(){}});
    player.x=1300;player.y=900;Object.assign(planeSession,{phase:'air',alt:200,speed:90,climb:0,heading:-.3,time:3000,throttle:.65,trail:[]});
    flySteps(1);let views=0;const sky=drawSkydiveView;drawSkydiveView=()=>{views++;sky();};`);
  assert.ok(g.run('planeCockpitView()'));
  assert.equal(g.node('#planeExit').textContent,'Bail out · X');
  g.run('press("x");press("arrowup");flySteps(10);draw();flySteps(15);draw()');
  assert.ok(g.run('planeSession.bailout&&!keys.has("arrowup")&&!skydive'));
  assert.ok(g.node('#planePad').hidden&&g.node('#planeThrottle').hidden);
  g.run('flySteps(5);draw();flySteps(6);draw()'); // Brace on the rails, then push away.
  g.run('for(let i=0;i<40&&planeSession;i++)flySteps(1);draw()');
  assert.ok(g.run('!planeSession&&skydive&&skydive.chute===0&&planeGhost.phase==="air"&&views===1'));
  assert.equal(g.run('currentEnergyActivity()'),'skydiving');
  assert.ok(!g.node('#planeChute').hidden&&!g.node('#planeControls').hidden&&!g.node('#planePad').hidden&&g.node('#planeExit').hidden);
  assert.match(g.node('#planeStatus').textContent,/SKYDIVE · Alt \d+ ft · Target \d+ ft/);
  // The camera swings from the door to behind the skydiver; the arrows steer.
  const swing=g.run('Math.abs(skydive.camHeading-skydive.heading)');
  g.run('keys.add("arrowright");const h=skydive.heading;flySteps(20);var turned=skydive.heading-h;keys.clear();flySteps(20)');
  assert.ok(g.run('turned>.5')&&g.run('Math.abs(skydive.camHeading-skydive.heading)')<swing);
  assert.ok(g.run('skydive.vz<-12&&skydive.alt<200'),'free fall');
  g.run('skydiveKey({key:" ",repeat:false,preventDefault(){}});flySteps(40);draw()');
  assert.ok(g.run('skydive.chute===1&&skydive.vz>-8&&skydive.vz<-4'),'the canopy slows the descent');
  assert.ok(g.node('#planeChute').hidden);
  // A soft landing on the bullseye pays spendable crystals only.
  g.run(`var before=[state.crystals,state.earnedCrystals];player.x=skydive.target.x;player.y=skydive.target.y;
    Object.assign(skydive,{alt:skydiveGroundHeight(player.x,player.y)+.05,vx:0,vy:0,vz:-5});flySteps(1)`);
  assert.ok(g.run('!skydive&&!swimming&&!shoreRecovery&&canWalk(player.x,player.y)'));
  assert.deepEqual(JSON.parse(g.run('JSON.stringify([state.crystals-before[0],state.earnedCrystals-before[1]])')),[5,0]);
  assert.ok(g.node('#planeControls').hidden);
});
test('skydive poses spread after release, deploy in stages and pull the steering toggles',()=>{
  const g=skydiveGame();
  g.run(`dropAt(1300,900);const pose=()=>skydiverPose(skydive);
    const release=pose();flySteps(8);draw();const kick=pose();flySteps(15);draw();const fall=pose();`);
  assert.ok(g.run('kick.lean>release.lean&&kick.lean>fall.lean'));
  assert.ok(g.run('fall.limbs[1].boot[0]>release.limbs[1].boot[0]'));
  g.run('sky(" ");flySteps(3);draw();const pull=pose();flySteps(12);draw()');
  assert.ok(g.run('pull.limbs[1].hand[0]<fall.limbs[1].hand[0]&&pose().hang>0&&pose().hang<1'));
  assert.match(g.node('#planeStatus').textContent,/Opening chute/);
  g.run('const halfway=JSON.stringify(pose());$("#journal").showModal();flySteps(20);draw()');
  assert.ok(g.run('JSON.stringify(pose())===halfway'));
  g.run('$("#journal").close();flySteps(14);draw();const hanging=pose();sky("ArrowLeft");flySteps(14);draw()');
  assert.ok(g.run('hanging.hang===1&&pose().limbs[0].hand[1]>pose().limbs[1].hand[1]'));
  g.run('keys.clear();sky("ArrowRight");flySteps(20);draw()');
  assert.ok(g.run('pose().limbs[1].hand[1]>pose().limbs[0].hand[1]'));
  g.run('keys.clear();sky("ArrowDown");flySteps(20);draw()');
  assert.ok(g.run('pose().limbs.every((l,i)=>l.hand[1]>hanging.limbs[i].hand[1])'));
});
test('skydive landings are forgiving: hard, tree and water landings are safe and exhaustion opens the reserve',()=>{
  const g=skydiveGame();
  g.run('dropAt(1300,900);var target=skydive.target');
  assert.ok(g.run('skydiveOpenLand(target.x,target.y)&&Math.hypot(target.x-1300,target.y-900)<900'));
  // No chute: the skydiver tumbles, gets up and earns nothing.
  g.run(`var crystals=state.crystals;player.x=target.x;player.y=target.y;skydive.alt=skydiveGroundHeight(player.x,player.y)+.1;skydive.vz=-19;flySteps(1)`);
  assert.ok(g.run('!skydive&&!!shoreRecovery&&state.crystals===crystals&&canWalk(player.x,player.y)'));
  // A canopy landing in a tree also stumbles.
  g.run(`shoreRecovery=null;const skyTree=[...burnableTrees.values()].find(t=>t.burnAge===null);dropAt(skyTree.x,skyTree.y,1);
    skydive.chute=1;Object.assign(skydive,{vx:0,vy:0,vz:-5});player.x=skyTree.x;player.y=skyTree.y;flySteps(1)`);
  assert.ok(g.run('!skydive&&!!shoreRecovery&&state.crystals===crystals&&canWalk(player.x,player.y)'));
  // In the sea the skydiver splashes down and swims.
  g.run('shoreRecovery=null;dropAt(1300,900);Object.assign(skydive,{chute:1,alt:.05,vz:-5});flySteps(1)');
  assert.ok(g.run('!skydive&&swimming&&!!waterEntrySplash'));
  // Exhaustion opens the reserve and stops the energy drain.
  g.run('swimming=false;dropAt(1300,900);state.power=.001;flySteps(2)');
  assert.ok(g.run('skydive.reserve&&skydive.chute>0&&currentEnergyActivity()===null'));
  // A reload mid-jump restores the pilot at Driftwood with the plane at its berth.
  const restored=game(undefined,g.snapshot());
  assert.ok(restored.run('!skydive&&!planeGhost&&!state.parkedPlane&&player.x===PLANE_DOCK.x'));
  g.run('resetFlight()');
  assert.ok(g.run('!skydive&&!planeGhost'));
});

function splashdownGame(chute=1){
  const g=skydiveGame();
  g.run(`dropAt(1300,900);Object.assign(skydive,{chute:${chute},alt:.03,vz:-6});flySteps(1);
    const stroke=(dx,dy,n)=>{for(let i=0;i<n;i++){moveExplorer(dx,dy);flySteps(1);}};`);
  return g;
}
test('skydive splashdown separates the two impacts and tows the canopy through a turn',()=>{
  const g=splashdownGame();
  assert.ok(g.run('swimming&&waterEntrySplash&&waterChute&&!waterChute.impact'));
  g.run('flySteps(8);draw();flySteps(9);draw()');
  assert.ok(g.run('waterChute.impact.x<waterEntrySplash.x-25'));
  g.run('const hit={...waterChute.impact};stroke(2.6,0,30);draw()');
  assert.ok(g.run('!waterEntrySplash&&waterChute.x>hit.x&&player.x-waterChute.x>30'));
  g.run('stroke(0,2.6,26);draw()');
  assert.ok(g.run('player.y-waterChute.y>30&&Math.abs(player.x-waterChute.x)<15&&waterChute.impact.x===hit.x'));
  g.run('const paused=JSON.stringify(waterChute);$("#journal").showModal();flySteps(10);draw()');
  assert.ok(g.run('JSON.stringify(waterChute)===paused'));
  assert.ok(game(undefined,g.snapshot()).run('!waterChute'));
  g.run('$("#journal").close();switchAge("9-10")');
  assert.ok(g.run('!waterChute'));
  const hard=splashdownGame(0);
  assert.ok(hard.run('swimming&&waterEntrySplash&&!waterChute'));
  const exhausted=splashdownGame();
  exhausted.run('state.power=.001;flySteps(2)');
  assert.ok(exhausted.run('!swimming&&!waterChute'));
});
test('swimming ashore with a parachute pulls it in after climbing and before walking',()=>{
  const g=skydiveGame();
  g.run(`const beach=Array.from({length:400},(_,x)=>x).find(x=>inside(x,176,mainPoly));
    dropAt(beach-32,176);Object.assign(skydive,{chute:1,alt:.03,vz:-6});flySteps(25);
    for(let i=0;i<20&&!shoreClimb;i++){moveExplorer(2,0);flySteps(1);}draw()`);
  assert.ok(g.run('shoreClimb&&waterChute&&!waterChute.haul'));
  g.run('flySteps(17);draw();const landX=player.x;moveExplorer(5,0)');
  assert.ok(g.run('!swimming&&waterChute.haul&&!goggleToss&&player.x===landX'));
  g.run('flySteps(15);draw()');
  assert.ok(g.run('chuteHaulFrame(waterChute).progress>0&&chuteHaulFrame(waterChute).progress<1'));
  g.run('flySteps(28);draw();moveExplorer(3,0)');
  assert.ok(g.run('!waterChute&&goggleToss&&player.x>landX'));
});
test('boarding with a parachute finishes the haul before the driver takes control',()=>{
  const g=splashdownGame();
  g.run(`state.catches={barracuda:5};boatPosition={x:1336,y:900};boatMotion.heading=Math.PI/2;
    flySteps(30);boardOwnBoat();flySteps(6);draw();flySteps(20);draw();driveBoat(40,1,0);exitBoat()`);
  assert.ok(g.run('boating&&!swimming&&waterChute.haul.boat&&!boatMotion.velocity&&!boatAnchor'));
  g.run('flySteps(32);draw();driveBoat(40,1,0)');
  assert.ok(g.run('!waterChute&&!goggleToss&&boating&&boatMotion.velocity>0'));
});

// Taxis the floatplane north through the breaking lip (or 200 px beside it) as the wave advances.
function planeWaveRun(speed,offset=0){
  const g=floatplaneGame();
  g.run(`adminMode=true;frame=60;const t0=frame*16.667,lip=beachWaveProfile(1100,0,t0).front+${offset};
    player.x=lip;player.y=beachWaveSurfaceY(lip,0,t0)+45;
    const p=planeSession;p.heading=-Math.PI/2;
    var run={peak:0,ride:0,air:0,landings:0,spray:0};let was=false;
    for(let i=0;i<150;i++){
      frame++;p.speed=${speed};player.y-=${speed}*.016;advancePlaneWaves(p,16);
      run.peak=Math.max(run.peak,planeWaterClearance(p));run.ride=Math.max(run.ride,p.alt);
      if(planeAirborne(p))run.air+=16;if(was&&!planeAirborne(p))run.landings++;
      was=planeAirborne(p);run.spray=Math.max(run.spray,p.spray.length);
    }`);
  return g;
}
test('floatplane rides steep wave faces, catching air only above idle speed, with float spray and foam',()=>{
  const idle=JSON.parse(planeWaveRun(0).run('JSON.stringify(run)'));
  assert.ok(idle.ride>3&&idle.air===0,'idle floats ride up and over the lip: '+JSON.stringify(idle));
  const fast=planeWaveRun(70);
  const hop=JSON.parse(fast.run('JSON.stringify(run)'));
  assert.ok(hop.peak>3&&hop.air>200&&hop.landings>=1&&hop.spray>50,JSON.stringify(hop));
  assert.ok(fast.run('p.floatFoam.length===2&&p.phase==="taxi"'),'each float leaves a landing slick');
  const swell=JSON.parse(planeWaveRun(70,200).run('JSON.stringify(run)'));
  assert.ok(swell.ride>.3&&swell.air===0,'a gentle swell is ridden, not jumped: '+JSON.stringify(swell));
  const g=floatplaneGame();
  g.run('const p=planeSession;p.alt=5;p.waveVelocity=20;p.waterClearance=5;p.speed=40');
  assert.ok(g.run('planeAirborne(p)&&boatPoseClear(player.x,player.y,p.heading,"plane",planeAirborne(p))'));
  g.run('stepFromPlane()');
  assert.ok(g.run('planeSession===p'),'cannot step out mid-hop');
  g.run('draw()');
  const island=floatplaneGame();
  island.run(`const poly=islandPolys[0];player.x=poly.reduce((a,v)=>a+v[0],0)/poly.length;player.y=poly.reduce((a,v)=>a+v[1],0)/poly.length;
    Object.assign(planeSession,{alt:1,waterClearance:1,waveVelocity:-30});advancePlaneWaves(planeSession,40)`);
  assert.ok(island.run('inside(player.x,player.y,islandPolys[0])&&planeSession.phase==="crash"'));
});

test('floatplane takeoff wake slides aft to the float sterns as the floats leave the water',()=>{
  const g=floatplaneGame();
  g.run(`player.x=1300;player.y=900;planeSession.heading=-.3;planeSession.speed=110;keys.add('arrowup');
    for(let i=0;i<400&&!(planeSession.phase==='liftoff'&&planeSession.alt>4);i++)flySteps(1);draw()`);
  const contacts=JSON.parse(g.run('JSON.stringify(planeSession.trail.map(t=>t.contact))'));
  assert.ok(contacts.length>5);
  assert.ok(Math.min(...contacts)<-15&&contacts[0]>-6,JSON.stringify(contacts));
});

test('rented-board beach waves keep moving once per frame while flying, cruising or surfing',()=>{
  const g=floatplaneGame();
  g.run('state.surfRental=true;surfClock=0;advanceSwimming(500)');
  assert.ok(g.run('planeSession&&surfClock===500'));
  g.run('returnPlane("home");advanceSwimming(500)');
  assert.equal(g.run('surfClock'),1000);
  g.run('$("#challenge").showModal();advanceSwimming(500);$("#challenge").close()');
  assert.equal(g.run('surfClock'),1000);
});

function beachBlastGame(x){
  const g=floatplaneGame();
  g.run(`const blastX=${x};
    function blast(ms,power=1){
      for(let t=0;t<ms;t+=40){
        Object.assign(planeSession,{propPower:power,speed:0,heading:-Math.PI/2});
        player.x=blastX;player.y=beachShoreY(blastX)-26;advanceSwimming(40);
      }
    }`);
  return g;
}

test('floatplane propwash on the beach raises sand, topples visitors, launches umbrellas and they recover when calm',()=>{
  const g=beachBlastGame(1250);
  g.run('blast(1200,0)');
  assert.ok(g.run('!beachGust.people.size&&!beachGust.props.size&&!beachGust.dust.length&&!beachGust.complaint'));
  g.run('blast(1200)');
  assert.ok(g.run('beachGust.dust.length>40&&beachGust.people.get("sun8")?.phase==="down"'));
  assert.ok(g.run('beachGust.props.get("umb1279,1743")?.kind==="umbrella"'));
  assert.ok(g.run('beachGust.props.get("umb1279,1743").z>14'),'umbrella lifts off');
  assert.ok(g.run('!beachGust.people.has("sun1")&&beachGust.complaint.guard===3'),'only nearby visitors and the nearest guard react');
  const drawn=[];
  g.run('const sunArt=drawSunbather;drawSunbather=(p,...rest)=>{globalThis.sunDrawn.push(p.i);sunArt(p,...rest);};globalThis.sunDrawn=[];camera.x=1100;camera.y=1500;drawMainlandBeach();drawBeachGust()');
  assert.ok(!g.run('sunDrawn.includes(8)'),'the fallen sunbather leaves the towel');
  const paused=g.run('JSON.stringify([...beachGust.people.values()])');
  g.run('$("#challenge").showModal();advanceBeachGust(5000);$("#challenge").close()');
  assert.equal(g.run('JSON.stringify([...beachGust.people.values()])'),paused);
  g.run('Object.assign(planeSession,{propPower:0});for(let i=0;i<180;i++)advanceSwimming(40)');
  assert.ok(g.run('["rising","returning"].includes(beachGust.people.get("sun8")?.phase)'));
  g.run('for(let i=0;i<300;i++)advanceSwimming(40)');
  assert.ok(g.run('!beachGust.people.size&&!beachGust.props.size&&!beachGust.complaint'));
  g.run('sunDrawn.length=0;camera.x=1100;camera.y=1500;drawMainlandBeach()');
  assert.ok(g.run('sunDrawn.includes(8)'));
});

test('floatplane propwash sends the lifeguard into the headwind to yell and blows court balls away',()=>{
  const g=beachBlastGame(1600);
  g.run('blast(600)');
  assert.ok(g.run('beachGust.props.has("ball1")&&[...beachGust.people.keys()].some(k=>k.startsWith("court1:"))'));
  assert.ok(g.run('beachCourtBlown(1)&&nearbyVolleyballCourt()<0'));
  // The guard runs to the plane's tail but is slowed, and sometimes pushed back, by the blast.
  g.run(`globalThis.guardSteps=[];for(let i=0;i<150&&beachLifeguards[3].phase!=='waving';i++){
    const before=beachLifeguards[3].x;blast(40);
    if(beachLifeguards[3].phase==='running'&&beachLifeguards[3].windStrength>.5)guardSteps.push(beachLifeguards[3].x-before);
  }`);
  assert.equal(g.run('beachLifeguards[3].phase'),'waving');
  assert.ok(g.run('guardSteps.length>5&&guardSteps.every(step=>Math.abs(step)<170*.04*.5)'),'headwind slows the guard');
  assert.match(g.run('$("#toast").textContent'),/Stop blasting sand/);
  g.run('draw()');
  g.run('blast(400)');
  assert.ok(g.run('beachLifeguards[3].phase==="waving"&&Math.abs(beachLifeguards[3].windLean)>0'));
  g.run('stepFromPlane()');
  assert.ok(g.run('!planeSession&&!lifeguardComplaining(3)&&beachGust.props.has("ball1")'),'parking ends the complaint but the aftermath stays');
  g.run('for(let i=0;i<100;i++)advanceSwimming(40)');
  assert.ok(g.run('beachLifeguards[3].phase!=="waving"'));
  g.run('switchAge("9-10")');
  assert.ok(g.run('!beachGust.props.size&&!beachGust.people.size'));
});

test('floatplane soccer ball blows away too and low air passes still scour the beach',()=>{
  const g=beachBlastGame(1600);
  g.run('volleyballNets[1].burnAge=TREE_BURN_DURATION+3000;blast(600)');
  assert.equal(g.run('beachGust.props.get("ball1")?.kind'),'soccer');
  const air=floatplaneGame();
  air.run(`Object.assign(planeSession,{phase:'air',alt:15,climb:0,speed:80,throttle:.8,heading:0,time:3000,bank:0});
    player.x=1150;player.y=1760;for(let i=0;i<50;i++){planeSession.alt=15;player.y=1760;advanceBeachGust(40);player.x+=3.2;}`);
  assert.ok(air.run('beachGust.people.has("sun8")'));
  // Low passes clear the beach sand down to 3 ft, but not other land.
  air.run('Object.assign(planeSession,{alt:4,heading:0});player.x=1150;player.y=1760');
  assert.ok(air.run('!planeTerrainHit(planeSession)'));
  air.run('planeSession.alt=2.5');
  assert.ok(air.run('planeTerrainHit(planeSession)'));
  air.run('planeSession.alt=4;player.x=230;player.y=176');
  assert.ok(air.run('planeTerrainHit(planeSession)'));
  air.run('planeSession.alt=80');
  assert.equal(air.run('planeWash()'),null);
});

test('floatplane has a five-minute tank, recoverable stalls and safe fuel and energy exits',()=>{
  const g=floatplaneGame();
  g.run('keys.add("w");flyTo("air");keys.clear();Object.assign(planeSession,{alt:200,time:3000});keys.add("q");flySteps(100)');
  assert.ok(g.run('planeSession.stall&&planeSession.climb<0'));
  g.run('keys.clear();keys.add("e");flySteps(70);keys.clear()');
  assert.ok(g.run('!planeSession.stall&&planeSession.speed>70'));
  g.run('currentProfile().planeFuel=100;state.power=100;for(let i=0;i<7499;i++){advancePower(40);advanceFlight(40);}');
  assert.ok(g.run('planeSession&&state.power>0&&currentProfile().planeFuel<.02'));
  g.run('flySteps(2)');
  assert.ok(g.run('!planeSession&&currentProfile().planeFuel===0&&canWalk(player.x,player.y)'));
  g.run('currentProfile().planeFuel=100;state.power=.001;useFlightSite();flySteps(1)');
  assert.ok(g.run('!planeSession&&!planeRepair&&canWalk(player.x,player.y)'));
});

test('floatplane activity clears on age, adventure and full profile resets',()=>{
  const g=floatplaneGame(40);
  g.run('switchAge("9-10")');
  assert.ok(g.run('!planeSession&&currentProfile().planeFuel===40'));
  g.run('player.x=PLANE_DOCK.x;player.y=PLANE_DOCK.y;useFlightSite();$("#resetConfirm").showModal();$("#confirmReset").onclick()');
  assert.ok(g.run('!planeSession&&!state.parkedPlane&&currentProfile().planeFuel===40'));
  g.run('requestProfileAction("reset");confirmProfileAction()');
  assert.equal(g.run('currentProfile().planeFuel'),0);
});

function westPassage(power=100){
  const g=game();
  g.run(`state.power=${power};state.ferryTicket=true;boardFerry();
    player.x=WORLD.left+WEST_CHANNEL.inset+5;player.y=WEST_CHANNEL.y;
    resetBoatMotion();boatMotion.heading=Math.PI;boatMotion.velocity=120;
    driveBoat(60,1,0)`);
  return g;
}

test('west channel accepts only a westbound ferry between the markers',()=>{
  const g=game();
  g.run('const gate=WORLD.left+WEST_CHANNEL.inset, mid=WEST_CHANNEL.y');
  for(const vessel of ['jetski','speedboat','tow','fishing']){
    assert.equal(g.run(`boatPoseClear(gate,mid,Math.PI,'${vessel}',true)`),false);
  }
  assert.equal(g.run('boatPoseClear(gate,mid,Math.PI,"ferry")'),true);
  assert.equal(g.run('boatPoseClear(gate,mid+WEST_CHANNEL.halfWidth,Math.PI,"ferry")'),false);
  g.run(`state.ferryTicket=true;boardFerry();player.x=gate-8;player.y=mid;resetBoatMotion();
    moveBoat(20,0,0);draw()`);
  assert.equal(g.run('ferryCrossing'),null);
  g.run('player.y=mid+100;moveBoat(-40,0,Math.PI)');
  assert.equal(g.run('ferryCrossing'),null);
  g.run('player.x=gate+60;player.y=mid;moveBoat(-110,0,Math.PI);draw()');
  assert.equal(g.run('ferryCrossing.phase'),'intro');
});

test('West Passage freezes ferry time, saves an eastbound boat and safely exits at zero energy',()=>{
  const g=westPassage(1);
  g.run('advanceSwimming(2700);keys.add("right");advanceSwimming(1000);advanceFerryRide(2000);draw()');
  assert.ok(g.run('ferryCrossing.x>0&&state.power<1&&state.ferryRemaining===FERRY_RIDE_DURATION'));
  const reload=game(null,g.snapshot());
  assert.ok(reload.run('!ferryCrossing&&boating&&activeVessel==="ferry"&&player.x>WORLD.left+WEST_CHANNEL.inset&&boatMotion.heading===0&&boatPoseClear(player.x,player.y,0)'));
  g.run('advancePower(6000)');
  assert.ok(g.run('ferryCrossing&&state.power===0'));
  g.run('leaveCrossing()');
  assert.ok(g.run('!ferryCrossing&&boating&&state.power===0&&state.ferryRemaining===FERRY_RIDE_DURATION'));
  assert.equal(g.node('#crossingHud').hidden,true);
  const empty=westPassage(0);
  assert.ok(empty.run('!ferryCrossing&&boating'));
  assert.ok(empty.run('const x0=player.x;driveBoat(300,1,0);player.x>x0'));
});

test('West Passage checks hull clearance at both buoys and scores each gate once',()=>{
  const g=westPassage();
  assert.match(g.node('#crossingHint').textContent,/between buoys/);
  for(const side of [-1,1])for(const miss of [false,true]){
    g.run(`startCrossing();
      Object.assign(ferryCrossing,{phase:'sailing',z:CHANNEL_GATES[0].z-8,
        x:CHANNEL_GATES[0].x+${side}*(GATE_CLEARANCE+${miss?.5:0})});
      updateCrossingHud()`);
    assert.match(g.node('#crossingHint').textContent,/Gate 1\/7.*1 m/);
    g.run('advanceCrossing(80)');
    assert.equal(g.run('ferryCrossing.gate'),1);
    assert.equal(g.run('ferryCrossing.stability'),miss?60:100);
    assert.match(g.node('#crossingFeedback').textContent,miss?/Missed gate 1.*−40 stability/:/Gate 1 clear/);
    g.run('advanceCrossing(80)');
    assert.equal(g.run('ferryCrossing.stability'),miss?60:100);
    assert.equal(g.run('ferryCrossing.gate'),1);
  }
});

test('rough seas leave room to recover after the first missed gate and fast breaker, then retry for free at zero',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    const goTo=z=>{for(let i=0;i<400&&ship.phase==="sailing"&&ship.z<z;i++)advanceSwimming(40)};
    advanceSwimming(2700);goTo(180)`);
  assert.equal(g.node('#crossingMeter').value,60);
  assert.match(g.node('#crossingFeedback').textContent,/Missed gate 1/);
  assert.match(g.node('#crossingHint').textContent,/Big wave.*\n.*↓.*below 25 kn/);
  g.run('goTo(264);draw()');
  assert.ok(g.run('ship.phase==="sailing"&&ship.stability===25'));
  assert.match(g.node('#crossingFeedback').textContent,/Hit wave at 37 kn.*−35 stability/);
  assert.match(g.node('#crossingHint').textContent,/Steer left.*Gate 2/);
  g.run('goTo(330)');
  assert.match(g.node('#crossingFeedback').textContent,/Hold ↓ below 25 kn to recover/);
  g.run('goTo(390)');
  assert.ok(g.run('ship.phase==="capsized"&&ship.gate===2&&ship.breaker===1'));
  assert.match(g.node('#crossingFeedback').textContent,/Missed gate 2.*25% → 0%/);
  assert.match(g.node('#crossingHint').textContent,/Capsized.*\n.*between the buoys/);
  g.run('advanceSwimming(CAPSIZE_SECONDS*1000)');
  assert.ok(g.run('ferryCrossing.phase==="intro"&&!ferryCrossing.flood&&ferryCrossing.z===0&&ferryCrossing.stability===100&&!state.ferryTicket&&state.ferryRemaining===FERRY_RIDE_DURATION'));
  assert.equal(g.node('#crossingMeter').value,100);
  g.run('crossingKey({key:"Escape",preventDefault(){}});advanceSwimming(150)');
  assert.ok(g.run('!ferryCrossing&&boating&&state.ferryRemaining===FERRY_RIDE_DURATION-150'));
});

test('West Passage rewards deliberate slow travel and clean gates, with stability capped at 100',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{phase:"sailing",stability:60,speed:19});
    keys.add("s");advanceCrossing(40)`);
  assert.equal(g.run('ship.stability'),60);
  g.run('ship.speed=10;for(let i=0;i<50;i++)advanceCrossing(40)');
  assert.equal(g.node('#crossingMeter').value,62);
  assert.match(g.node('#crossingFeedback').textContent,/Recovering.*\+1 stability/);
  g.run(`keys.clear();
    const reachGate=n=>{const gate=CHANNEL_GATES[n];ship.x=gate.x;ship.z=gate.z-7;advanceCrossing(40)};
    reachGate(0)`);
  assert.equal(g.node('#crossingMeter').value,72);
  assert.match(g.node('#crossingFeedback').textContent,/Gate 1 clear.*\+10 stability/);
  g.run('ship.stability=97;ship.breaker=1;reachGate(1)');
  assert.equal(g.run('ship.stability'),100);
  assert.match(g.node('#crossingFeedback').textContent,/Gate 2 clear.*\+3 stability/);
});

test('West Passage uses the displayed wave speed for the 25 knot boundary and explains a fatal impact',()=>{
  for(const speed of [24,25]){
    const g=westPassage();
    g.run(`const ship=ferryCrossing;
      Object.assign(ship,{phase:'sailing',z:BREAKERS[0]-7.01,gate:1,speed:${speed}/1.944,stability:30});
      updateCrossingHud()`);
    assert.match(g.node('#crossingHint').textContent,speed===24?/Safe speed/:/slow below 25 kn/);
    g.run('advanceCrossing(1)');
    assert.equal(g.run('ship.stability'),speed===24?30:0);
    if(speed===25){
      assert.match(g.node('#crossingFeedback').textContent,/Hit wave at 25 kn.*30% → 0%/);
      assert.match(g.node('#crossingHint').textContent,/Take waves below 25 kn/);
    }
  }
});

test('West Passage capsizes toward the low rail, coasts and sinks bow first, leaving foam at the surface',()=>{
  for(const side of [-1,1]){
    const g=westPassage();
    g.run(`const ship=ferryCrossing;
      Object.assign(ship,{phase:'sailing',roll:${side}*.24,z:155,speed:21});
      crossingImpact(ship,'Missed the channel!',100);
      const step=n=>{for(let i=0;i<n;i++)advanceCrossing(40)};
      const pose=()=>passagePose(ship);
      keys.add("up");step(44);draw()`);
    assert.ok(g.run(`pose().roll*${side}>.75&&ship.z>155&&ship.speed<1`));
    assert.ok(g.run('pose().clearance([0,11,2])<0&&pose().clearance([0,-10,2])>0'));
    g.run('step(56);const before=JSON.stringify(ship);draw();draw()');
    assert.ok(g.run('ship.phase==="capsized"&&passageKnots(ship)===0&&ship.flood.splashes.length>0'));
    assert.ok(g.run('CAPSIZE_CONTACTS.every(p=>pose().clearance(p)<0)&&before===JSON.stringify(ship)'));
    g.run('step(11)');
    assert.ok(g.run('ferryCrossing!==ship&&!ferryCrossing.flood&&!keys.size'));
  }
});

test('West Passage can be sailed to the harbour in about two minutes with normal steering and braking',()=>{
  const g=westPassage();
  g.run(`for(let i=0;i<3400&&ferryCrossing.phase!=='arrived';i++){
    const s=ferryCrossing,gap=CHANNEL_GATES[s.gate]?.x||0,dz=BREAKERS[s.breaker]-s.z;
    keys.clear();
    if(Math.abs(gap-s.x)>4)keys.add(gap<s.x?'left':'right');
    if(dz>0&&dz<63)keys.add('down');
    advanceSwimming(40);
  }draw()`);
  assert.ok(g.run('ferryCrossing.phase==="arrived"&&ferryCrossing.gate===CHANNEL_GATES.length&&ferryCrossing.stability===100&&ferryCrossing.time>90&&ferryCrossing.time<125'));
  assert.equal(g.node('#crossingResult').hidden,false);
  g.node('#crossingReturn').onclick();
  assert.ok(g.run('!ferryCrossing&&boating&&state.ferryRemaining===FERRY_RIDE_DURATION&&keys.size===0'));
});

test('West Passage clears on profile, age and adventure changes',()=>{
  for(const action of ['switchProfile(profileId,{force:true})','switchAge("9-10")','$("#resetConfirm").showModal();$("#confirmReset").onclick()']){
    const g=westPassage();
    g.run(action);
    assert.equal(g.run('ferryCrossing'),null);
    assert.equal(g.node('#crossingHud').hidden,true);
  }
});

test('West Passage waits for alignment between the harbour lights and blocks map shortcuts',()=>{
  const g=westPassage();
  g.run(`Object.assign(ferryCrossing,{x:42,z:CROSSING_LENGTH-30,phase:'sailing',gate:CHANNEL_GATES.length,breaker:BREAKERS.length});
    for(const key of ['f','x','q',' ','e'])for(const listener of window.listeners.keydown)listener.handler({key,preventDefault(){}});
    for(let i=0;i<50;i++)advanceSwimming(40)`);
  assert.ok(g.run('boating&&!fishingActive&&!boatAnchor&&boatMotion.trimStep===0&&ferryCrossing.phase==="sailing"&&ferryCrossing.z<CROSSING_LENGTH'));
  g.run('keys.add("left");for(let i=0;i<125;i++)advanceSwimming(40)');
  assert.equal(g.run('ferryCrossing.phase'),'arrived');
});

test('West Passage closes the underside and hides deck boards when the stern lifts above the camera',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing,paints=[];
    const area={};
    polygon=(points,color)=>{
      paints.push(color);
      const twiceArea=points.reduce((sum,[x,y],i)=>{
        const [u,v]=points[(i+1)%points.length];
        return sum+x*v-y*u;
      },0);
      area[color]=(area[color]||0)+Math.abs(twiceArea)/2;
    };
    seaLine=(points,color)=>paints.push(color);
    const renderShip=()=>drawPassageFerry(ship,(x,z,y)=>[x*400/(39+z),(12-y)*400/(39+z),400/(39+z)],39,12);
    renderShip()`);
  assert.ok(g.run('paints.includes("#f3bf75")&&paints.includes("#cc8848")&&!paints.includes("#102e41")&&!paints.includes("#0a2337")'));
  for(const turn of [-1,0,1]){
    g.run(`paints.length=0;area['#102e41']=area['#0a2337']=0;
      Object.assign(ship,{pitch:-.55,roll:.18,rudder:${turn},course:${turn}});renderShip()`);
    assert.ok(g.run('!paints.includes("#f3bf75")&&!paints.includes("#cc8848")'));
    // Both faces can be exposed at the shallow stern even in a turn.
    const [left,right]=g.run('[area["#102e41"],area["#0a2337"]]');
    assert.ok(turn===0?left>0&&right>0:turn*(right-left)>0);
    assert.ok(g.run('paints.indexOf("#20516a")>Math.max(paints.lastIndexOf("#102e41"),paints.lastIndexOf("#0a2337"))'));
  }
});

test('West Passage deep V flattens toward the stern and disappears progressively under water',()=>{
  const g=westPassage();
  g.run(`const stern=PASSAGE_EDGE.at(-1),port=passageSection(stern,-1),starboard=passageSection(stern,1);
    const exposed=height=>passageDryPanel([port.chine,port.keel,starboard.chine],p=>p[2]-height)`);
  assert.ok(g.run('port.keel[0]===0&&port.keel[2]<0&&port.keel[2]===starboard.keel[2]'));
  assert.ok(g.run(`PASSAGE_BOTTOM.slice(1).every(([z,w],i,sections)=>{
    const slope=-passageSection([z,w],1).keel[2]/w;
    return (!i||slope<passageDeadrise(sections[i-1][0]))&&
      (z!==8||slope>.8)&&(z!==3||slope>.55)&&(z!==stern[0]||slope<.35);
  })`));
  assert.ok(g.run('PASSAGE_EDGE.every(station=>passageSection(station,1).chine[2]===0)&&passageSection(PASSAGE_EDGE[0],1).keel[2]===0'));
  assert.ok(g.run('exposed(-4).dry.includes(port.keel)&&exposed(1).dry.length===0'));
  assert.ok(g.run(`exposed(-1).waterline.length===2&&exposed(-1).dry.every(p=>p[2]>=-1.000001)&&
    exposed(-1).waterline.every(p=>Math.abs(p[2]+1)<1e-6)`));
});

test('West Passage twin outboards steer together around fixed transom pins',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    function motors(turn){
      ship.rudder=turn;
      const pose=passagePose(ship);
      return [-1,1].map(side=>passageOutboard(ship,pose,side));
    }
    const straight=motors(0)`);
  for(const turn of [-1,1]){
    assert.ok(g.run(`motors(${turn}).every((motor,i)=>{
      const [x,z]=motor.local(0,0,0),pin=straight[i].local(0,0,0);
      return x===pin[0]&&z===pin[1]&&
        (motor.hub[0]-x)*${turn}>0&&
        Math.abs(Math.hypot(motor.hub[0]-x,motor.hub[1]-z)-(z-straight[i].hub[1]))<1e-6;
    })`));
  }
});

test('West Passage releases the helm when a touch ends away from the joystick or misses pointerup',()=>{
  const g=westPassage(),touch=touchStick(g);
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{z:227,phase:'sailing',gate:1,x:18});
    const step=n=>{for(let i=0;i<n;i++)advanceCrossing(16)};
    const dispatch=(type,event)=>window.listeners[type]?.forEach(l=>l.handler(event))`);
  touch('pointerdown',0,50);
  g.run('step(260)');
  touch('pointermove',40,40);
  g.run('step(60);dispatch("touchend",{touches:[{}]})');
  assert.ok(g.run("keys.has('right')&&ship.rudder>.9&&passageSteeringGrip(ship)===0"));
  g.run('dispatch("touchend",{touches:[]});step(65)');
  assert.equal(g.run('keys.size'),0);
  assert.ok(g.run('ship.rudder<.02&&ship.course<.02'));
  touch('pointerdown',-50);
  assert.equal(g.run('[...keys].join()'),'left');
  g.run('dispatch("pointerup",{pointerId:1})');
  assert.equal(g.run('keys.size'),0);
  touch('pointerdown',50);
  g.run('dispatch("touchcancel",{touches:[]})');
  assert.equal(g.run('keys.size'),0);
});

test('West Passage holds course with both props clear and regains steering on landing',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{z:227,phase:'sailing',gate:1,x:18});
    const step=n=>{for(let i=0;i<n;i++)advanceCrossing(16)};
    keys.add('down');step(260);
    const takeoff=ship.z;
    keys.add('right');step(60)`);
  assert.ok(g.run(`ship.z>takeoff&&ship.rudder>.9&&passageSteeringGrip(ship)===0&&
    ship.course===0&&ship.x===18`));
  g.run('step(10)');
  assert.ok(g.run('ship.course>0&&ship.course<.2&&ship.x>18'));
  g.run('step(40)');
  assert.ok(g.run('ship.course>.9&&ship.x>22'));
});

test('West Passage preserves sideways momentum in air and turns more slowly on one prop',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{phase:'sailing',z:1750,gate:CHANNEL_GATES.length,breaker:BREAKERS.length,
      course:.5,lift:6});
    keys.add('left');advanceCrossing(40)`);
  assert.ok(g.run('ship.rudder<0&&ship.course===.5&&ship.x>0'));
  g.run(`function response(roll){
      Object.assign(ship,{roll,lift:0,pitch:0,course:0,rudder:0});
      advanceCrossing(40);
      return -ship.course;
    }
    const single=response(.8),both=response(0)`);
  assert.ok(g.run('single>0&&single<both&&Math.abs(single/both-.5)<.05'));
});

test('West Passage prop wash follows each submerged motor and fades after the stern lifts',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{phase:'sailing',z:CROSSING_LENGTH});
    function spin(dt=.04){ship.time+=dt;advancePassageOutboards(ship,dt)}
    spin();
    const firstAngle=ship.propAngle`);
  assert.ok(g.run(`ship.wake.length===2&&ship.wake.every(w=>{
    const hub=passageOutboard(ship,passagePose(ship),w.side);
    return w.x===hub.x&&w.z===hub.z&&w.power>0;
  })`));
  g.run('ship.roll=.8;spin()');
  assert.ok(g.run('ship.wake.length===3&&ship.wake.at(-1).side===-1'));
  g.run('ship.lift=6;spin()');
  assert.ok(g.run('ship.wake.length===3&&ship.propAngle>firstAngle'));
  g.run('spin(1.3);ship.phase="arrived";ship.lift=0;const stopped=ship.propAngle;spin()');
  assert.ok(g.run('!ship.wake.length&&ship.propAngle===stopped'));
});

test('West Passage spray moves aft over a breaker, then fans outward from the landing bow',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing;
    Object.assign(ship,{z:227,phase:"sailing",gate:1,x:18});
    keys.add("down");
    const step=n=>{for(let i=0;i<n;i++)advanceCrossing(16)};
    const contacts=()=>[-1,1].map(side=>ship.rails[side].contact);
    step(200)`);
  assert.ok(g.run('ship.pitch>0&&contacts().every(c=>c.at>8)'));
  g.run('step(60)');
  assert.ok(g.run('ship.pitch>0&&contacts().every(c=>c.at>0&&c.at<5)'));
  g.run('step(50)');
  assert.ok(g.run('contacts().every(c=>c.at<-5)'));
  g.run('step(10)');
  assert.ok(g.run('ship.pitch<0&&contacts().every(c=>c.at>8&&c.impact>.7)'));
  assert.ok(g.run(`[-1,1].every(side=>ship.spray.some(p=>p.impact>.7&&side*p.vx>2*p.vy))`));
  g.run('const lastSpray=JSON.stringify(ship.spray);draw();draw()');
  assert.ok(g.run('lastSpray===JSON.stringify(ship.spray)'));
  g.run('ship.lift=30;ship.time+=1;advancePassageSpray(ship,.016)');
  assert.ok(g.run('contacts().every(c=>c===null)&&!ship.spray.length'));
});

test('West Passage captain balances against roll with planted boots and hands on the wheel',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing,pose=()=>passageCaptainPose(ship);
    const feet=()=>JSON.stringify(pose().limbs.map(l=>[l.heel,l.toe]));
    const planted=feet(),neutral=pose();
    const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    const levelHead=()=>{
      const world=passagePose(ship).world;
      return Math.abs(world(...pose().head)[0]-world(...pose().hips)[0]);
    };`);
  assert.ok(g.run('neutral.limbs.every(l=>l.heel[2]===2&&l.toe[2]===2)'));
  for(const side of [-1,1]){
    g.run(`ship.roll=${side}*.31;ship.rudder=0;for(let i=0;i<45;i++)advancePassageCaptain(ship,.016)`);
    assert.ok(g.run(`pose().hips[0]*${side}>0&&levelHead()<.35`));
    g.run(`ship.rudder=${side};currentProfile().character=ship.rudder<0?'girl':'boy';draw()`);
    assert.ok(g.run('feet()===planted'));
    assert.ok(g.run(`pose().limbs.every((l,i)=>distance(l.hand,neutral.limbs[i].hand)>.4&&
      Math.abs(distance(l.elbow,l.hand)-.88)<1e-6&&Math.abs(distance(l.elbow,l.shoulder)-.91)<1e-6&&
      Math.abs(distance(l.hip,l.knee)-.85)<1e-6&&Math.abs(distance(l.ankle,l.knee)-.82)<1e-6)`));
  }
});

test('West Passage captain bends on bow impact, recovers and resets on retry',()=>{
  const g=westPassage();
  g.run(`const ship=ferryCrossing,pose=()=>passageCaptainPose(ship);
    Object.assign(ship,{z:227,phase:'sailing',gate:1,x:18});
    keys.add('down');
    const step=n=>{for(let i=0;i<n;i++)advanceCrossing(16)};
    step(224);const climb=pose();step(102);const landing=pose()`);
  assert.ok(g.run('landing.hips[2]<climb.hips[2]-.2&&landing.head[1]<climb.head[1]-.4'));
  g.run('const before=JSON.stringify(ship.balance);draw();draw()');
  assert.ok(g.run('JSON.stringify(ship.balance)===before'));
  g.run('step(40)');
  assert.ok(g.run('pose().hips[2]>landing.hips[2]+.15'));
  g.run('crossingImpact(ship,"",100);ship.elapsed=CAPSIZE_SECONDS-.01;step(1)');
  assert.ok(g.run('ferryCrossing!==ship&&Object.values(ferryCrossing.balance).every(v=>v===0)'));
});

function frostpine(){
  const g=westPassage();
  g.run(`Object.assign(ferryCrossing,{phase:'sailing',z:CROSSING_LENGTH-0.1,gate:7,breaker:7});
    advanceSwimming(40);`);
  assert.equal(g.run('ferryCrossing.phase'),'arrived');
  g.node('#crossingEnter').onclick();
  return g;
}

test('Frostpine unlocks only at the harbour and permits free trips from both piers at zero energy',()=>{
  const early=westPassage();
  early.node('#crossingEnter').onclick();
  assert.ok(early.run('ferryCrossing&&!currentProfile().villagePass&&!snow'));
  early.node('#crossingExit').onclick();
  early.run('player.x=dock.x;player.y=dock.y;boating=false;enterVillage()');
  assert.equal(early.run('snow'),null);
  const g=frostpine();
  assert.ok(g.run('!boating&&!ferryCrossing&&snow.ride==="skis"&&currentProfile().villagePass&&canWalk(player.x,player.y)'));
  g.run('state.power=0;advanceSwimming(30000);state.village={x:655,y:850};interact()');
  assert.ok(g.run('!snow&&nearbyFerryDock()===dock&&state.ferryRemaining===FERRY_RIDE_DURATION'));
  g.run('state.ferryRemaining=0;state.crystals=0;state.ferryTicket=false;update()');
  for(const pier of ['dock','farDock']){
    g.run(`player.x=${pier}.x;player.y=${pier}.y-12;updateWaterControls()`);
    assert.equal(g.node('#mapVillage').hidden,false);
    g.node('#mapVillage').onclick();
    assert.ok(g.run('snow&&state.village.y===VILLAGE.landing.y&&!state.ferryRemaining&&!state.ferryTicket'));
    g.run('state.village={x:655,y:850};interact()');
    assert.ok(g.run(`!snow&&nearbyFerryDock()===${pier}&&state.crystals===0&&state.power===2`));
  }
});

test('Frostpine discoveries share the question bank, prioritize unsolved IDs and stay at the venue',()=>{
  const g=frostpine();
  g.run(`state.power=0;state.solved=[50];state.village={x:720,y:500};tick(40);interact()`);
  assert.match(g.node('#interaction').innerHTML,/Hockey rink/);
  assert.equal(g.run('active'),51);
  assert.match(g.node('#challengeBody').innerHTML,/Meet Puck/);g.node('#acceptTask').onclick();
  g.run('advanceSwimming(5000);$("#answer").value=String(questions[active].answer);checkAnswer();checkAnswer()');
  assert.ok(g.run('state.solved.includes(51)&&state.power>=20&&state.power<21&&state.crystals===5'));
  g.node('#nextQuestion').onclick();
  assert.ok(g.run('active===52&&activeDiscoverySite.kind==="hockey"'));
  g.node('#backIsland').onclick();
  for(const kind of ['skis','cocoa','slope','curling','stars','weather','books']){
    g.run(`{const s=villageSites.find(s=>s.kind==='${kind}');state.village={x:s.x,y:s.y+17};tick(last+40);interact()}`);
    if(kind==='skis')g.node('#skiQuiz').onclick();
    if(kind==='weather')g.node('#weatherQuiz').onclick();
    assert.ok(g.run(`activeDiscoverySite.kind==='${kind}'&&!state.solved.includes(active)`));
    g.node('#challenge').close();
  }
});

test('Frostpine ski shack previews separate graphics and saves only equipped skis',()=>{
  const g=frostpine();
  g.run("state.village={x:858,y:780};villageRide('snowmobile');interact()");
  assert.ok(g.node('#skiShack').open);
  g.node('#skiSize2').onclick();
  g.node('#skiColor3').onclick();
  g.node('#skiBand0').onclick();
  g.node('#skiBand5').onclick();
  g.node('#skiEquip').onclick();
  assert.ok(g.run("snow.ride==='skis'&&!snow.sled&&currentProfile().skis.size===2"));
  g.run('interact()');
  g.node('#skiSize0').onclick();
  g.node('#skiBand0').onclick();
  g.run("closeSurface('skiShack');save()");
  const restored=game(null,g.snapshot());
  assert.ok(restored.run(`draw();const design=currentProfile().skis;
    design.size===2&&design.bands.join('')==='300003000000'`));
  assert.ok(restored.run(`!normalizeSkis({size:5,bands:design.bands})&&
    !normalizeSkis({size:1,bands:Array(12).fill(-1)})`));
});

test('Frostpine shacks lend different vehicles, drain only during play and return safely to skis',()=>{
  const g=frostpine();
  for(const kind of ['snowmobile','snowcat']){
    g.run(`{const s=villageSites.find(s=>s.kind==='${kind}');state.village={x:s.x,y:s.y+19};state.power=50;interact();draw()}`);
    assert.equal(g.run('currentEnergyActivity()'),kind);
    assert.equal(g.node('#villageSkis').hidden,false);
    g.run('advanceSwimming(9000);$("#challenge").showModal();advanceSwimming(9000);$("#challenge").close()');
    assert.equal(g.run('state.power'),48.5);
    g.node('#villageSkis').onclick();
    assert.equal(g.run('snow.ride'),'skis');
    g.run('interact();advanceSwimming(300000);interact()');
    assert.ok(g.run('state.power===0&&snow.ride==="skis"&&!currentEnergyActivity()'));
    g.run('keys.add("arrowright");tick(last+40);keys.clear()');
    assert.ok(g.run('snow.moving&&!swimming&&!boating'));
  }
});

test('Frostpine reload and profile changes restore safe skis, separate positions and explorer access',()=>{
  const first=frostpine();
  first.run('state.village={x:382,y:560};interact();for(let i=0;i<3;i++)advanceVillage(40,0,-1);save()');
  const g=game(null,first.snapshot());
  assert.ok(g.run('snow.ride==="skis"&&currentProfile().villagePass&&state.village.x<374&&state.village.y===560&&!boating'));
  g.run('switchAge("9-10")');
  assert.ok(g.run('!snow&&!state.village&&currentProfile().villagePass'));
  g.run('switchAge("11-12");$("#profileName").value="Winter";createProfile()');
  assert.ok(g.run('!snow&&!currentProfile().villagePass'));
  g.run('switchProfile("legacy");draw()');
  assert.ok(g.run('snow.ride==="skis"&&currentProfile().villagePass'));
  g.run('$("#resetConfirm").showModal();$("#confirmReset").onclick()');
  assert.ok(g.run('!snow&&!state.village&&currentProfile().villagePass'));
  g.run('requestProfileAction("reset");confirmProfileAction()');
  assert.ok(g.run('!currentProfile().villagePass&&!snow'));
});

test('Frostpine admin grant works from the pier without a crossing and persists like the earned pass',()=>{
  const g=game();
  g.run('player.x=dock.x;player.y=dock.y-18;updateWaterControls()');
  assert.equal(g.node('#mapVillage').hidden,true);
  g.node('#adminPassword').value='admin';
  g.node('#adminOverrideForm').onsubmit({preventDefault(){}});
  assert.equal(g.node('#mapVillage').hidden,false);
  g.node('#mapVillage').onclick();
  assert.ok(g.run('adminMode&&snow.ride==="skis"&&!ferryCrossing&&state.ferryTicket&&state.crystals===100000'));
  g.run('state.village={x:655,y:850};interact();exitAdminMode();save()');
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('!adminMode&&canVisitVillage()&&state.ferryTicket&&state.ferryRemaining===0'));
});

test('Frostpine skis glide on trails, stomp in powder and stop at solid scenery',()=>{
  const g=frostpine();
  g.run('advanceVillage(40,0,-1)');
  assert.ok(g.run('snow.depth===0&&state.village.y<772'));
  g.run(`state.village={x:720,y:582};
    for(let i=0;i<12;i++)advanceVillage(40,0,-1)`);
  assert.ok(g.run('state.village.y>=573&&!snow.moving&&villageSites[villageNearby()].kind==="hockey"'));
  assert.ok(g.run(`villageSites.every(s=>!villageWalkable(s.x,s.y))&&
    fences.every(([x,y])=>!villageWalkable(x+30,y))`));
  g.run(`villageTrees=[{x:820,y:215,size:1}];state.village={x:795,y:215};
    advanceVillage(40,1,0);draw()`);
  assert.ok(g.run('snow.depth===1&&state.village.x>798&&state.village.x<799&&snow.brushes.size===1'));
  g.run('for(let i=0;i<8;i++)advanceVillage(40,1,0)');
  assert.ok(g.run('state.village.x<=803&&!snow.moving&&snow.brushes.get(villageTrees[0])===320'));
  g.run('for(let i=0;i<20;i++)advanceVillage(40,-1,0)');
  assert.equal(g.run('snow.brushes.size'),0);
});

test('Frostpine climbs meadow slopes and both ramp faces in a herringbone stance',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];
    const hill=snow.jumps[0];
    state.village={x:-280,y:meadowCrest(-280)+35};
    advanceVillage(20,0,-1)`);
  assert.ok(g.run('snow.climbing'));
  g.run('advanceVillage(20,0,1)');
  assert.ok(g.run('snow.gliding&&!snow.climbing'));
  for(const dir of [-1,1]){
    g.run(`state.village={x:hill.x-40*${dir},y:hill.y};
      snow.trail=[];snow.stride=0;
      for(let i=0;i<13;i++)advanceVillage(20,${dir},0);
      drawVillage()`);
    assert.ok(g.run(`snow.climbing&&snow.trail.length>=2&&snow.trail.every(t=>t.stomp)&&
      snow.trail[0].dy*snow.trail[1].dy<0`));
    const x=g.run('state.village.x');
    g.run('advanceVillage(40,0,0)');
    assert.equal(g.run('state.village.x'),x);
    assert.ok(g.run('snow.climbing&&!snow.moving'));
    g.run(`advanceVillage(20,${-dir},0)`);
    assert.ok(g.run('!snow.climbing'));
  }
});

test('Frostpine jump walls block entry and side drops end with automatic recovery',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];
    const hill=snow.jumps[0];
    hill.height=50;hill.right+=24;`);
  for(const dir of [-1,1]){
    g.run(`state.village={x:hill.x+12,y:hill.y+37*${dir}};
      advanceVillage(40,0,${-dir})`);
    assert.ok(g.run('Math.abs(state.village.y-hill.y)===37&&!snow.moving&&!snow.wipeout'));
    g.run(`state.village.y=hill.y+35*${dir};advanceVillage(40,0,${dir});drawVillage()`);
    assert.ok(g.run('snow.wipeout.height===50&&!snow.moving&&!meadowSurface(state.village.x,state.village.y)'));
    const landing=g.run('state.village.y');
    const count=g.run('snow.imprints.length');
    g.run('advanceVillage(220,0,0);drawVillage()');
    assert.equal(g.run('snow.imprints.length'),count);
    g.run(`for(let i=0;i<15;i++)advanceVillage(40,0,${-dir});drawVillage()`);
    assert.equal(g.run('state.village.y'),landing);
    assert.ok(g.run('snow.wipeout&&!shovelAction()'));
    assert.equal(g.run('snow.imprints.length'),count+1);
    g.run(`for(const after of [480,800,1100,1500,1950]){
      advanceVillage(snow.wipeout.fall+after-snow.wipeout.age,1,0);
      drawVillage();
    }`);
    assert.ok(g.run('snow.wipeout&&!snow.moving'));
    g.run('advanceVillage(140,0,0);advanceVillage(40,1,0);drawVillage()');
    assert.equal(g.run('snow.imprints.length'),count+1);
    assert.ok(g.run('snow.imprints.at(-1).x===hill.x+12'));
    assert.equal(g.run('snow.imprints.at(-1).y'),landing);
    assert.ok(g.run('!snow.wipeout&&snow.moving&&state.village.x>hill.x+12'));
  }
  g.run(`state.village={x:hill.left-46,y:hill.y};advanceVillage(40,1,0)`);
  assert.ok(g.run('snow.climbing&&!snow.wipeout'));
  g.run(`state.village={x:hill.left-22,y:hill.y-35};advanceVillage(40,0,-1)`);
  assert.equal(g.run('snow.wipeout.height'),25);
  g.run('restoreVillage(false)');
  assert.ok(g.run('!snow.wipeout&&!snow.imprints.length&&snow.ride==="skis"&&!meadowSurface(state.village.x,state.village.y)'));
});

test('Frostpine hides far-side falls and sorts the jump in front after recovery',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0],events=[];
    villageTrees=[];
    drawVillageExplorer=()=>events.push('skier');
    drawVillageWipeout=()=>events.push('fall');
    drawExplorerPointer=()=>events.push('pointer');
    drawMeadowJump=j=>{if(j===hill)events.push('jump')};
    function crossEdge(side){
      events.length=0;snow.wipeout=null;
      state.village={x:hill.x,y:hill.y+35*side};
      advanceVillage(40,0,side);drawVillage();
      return events.join(',');
    }`);
  assert.equal(g.run('crossEdge(-1)'),'jump,pointer');
  assert.equal(g.run('events.length=0;advanceVillage(3000,0,0);drawVillage();events.join(",")'),'skier,jump');
  assert.equal(g.run('crossEdge(1)'),'jump,fall');
});

test('Ground marker responds to substantial head coverage, ignoring small overlaps',()=>{
  const g=frostpine();
  g.run(`const data=new Uint8ClampedArray(10*7*4);
    const probe={getImageData:()=>({data})};
    function coverRows(rows){
      for(let y=0;y<rows;y++)data.fill(200,y*40+20,y*40+40);
      return explorerCovered(probe);
    }`);
  assert.equal(g.run('coverRows(2)'),false);
  assert.equal(g.run('coverRows(5)'),true);
});

test('Frostpine glides downhill in powder without stepping or stamping prints',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];villageRoutes=()=>[];
    const hill=snow.jumps[0];
    state.village={x:hill.right+2,y:hill.y};snow.stride=1;
    for(let i=0;i<10;i++)advanceVillage(40,1,0);
    drawVillage()`);
  assert.ok(g.run('snow.gliding&&snow.depth===1&&snow.stride===1&&snow.moving'));
  assert.ok(g.run('snow.trail.length>2&&snow.trail.every(t=>!t.stomp)'));
  g.run('advanceVillage(40,-1,0)');
  assert.ok(g.run('snow.climbing&&!snow.gliding&&snow.stride>1'));
});

test('Frostpine skis retain their length through uphill strides and over ramp lips',()=>{
  const g=frostpine();
  g.run(`const lengths=[],hill=snow.jumps[0],paintLimb=characterLimb;
    characterLimb=(points,color,width)=>{
      if(color==='#2196a4'&&width===1.3){
        const [tail,,bend,tip]=points;
        lengths.push(Math.hypot(bend[0]-tail[0],bend[1]-tail[1])+
          Math.hypot(tip[0]-bend[0],tip[1]-bend[1]));
      }
      paintLimb(points,color,width);
    };
    hill.height=50;
    for(const dx of [-1,1])for(const offset of [1,22,43])for(let i=0;i<8;i++){
      state.village={x:hill.x-offset*dx,y:hill.y};
      Object.assign(snow,{dx,dy:0,climbing:true,moving:true,stride:i*Math.PI/4});
      drawVillageSkier(state.village.x,hill.y-meadowSurface(state.village.x,hill.y).lift);
    }`);
  assert.equal(g.run('lengths.length'),96);
  assert.ok(g.run('lengths.every(n=>Math.abs(n-24-Math.hypot(3,1.5))<1e-8)'));
});

test('Frostpine powder prints alternate at the same positions across frame rates',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];villageRoutes=()=>[];
    function skiRun(dt){
      state.village={x:740,y:215};snow.stride=0;snow.trail=[];
      for(let t=0;t<1200;t+=dt)advanceVillage(dt,1,0);
      return snow.trail;
    }
    const slowFrames=skiRun(40),fastFrames=skiRun(16)`);
  assert.ok(g.run(`slowFrames.length===4&&fastFrames.length===4&&slowFrames.every((mark,i)=>
    mark.stomp&&mark.y===215+(i%2?-2:2)&&Math.abs(mark.x-fastFrames[i].x)<1e-6)`));
  g.run('villageRoutes=()=>[[[700,215],[980,215]]];const packed=skiRun(40)');
  assert.ok(g.run('packed.length>4&&packed.every(mark=>!mark.stomp)'));
});

test('Frostpine snowmen break once on contact and leave a clear path',()=>{
  const g=frostpine();
  g.run(`state.village={x:765,y:806};
    for(let i=0;i<3;i++)advanceVillage(40,1,0);
    draw()`);
  assert.ok(g.run('snow.fallen.size===1&&snow.fallen.get(snowmen[0]).dx===1'));
  g.run('for(let i=0;i<21;i++)advanceVillage(40,0,0);draw()');
  assert.equal(g.run('snow.fallen.get(snowmen[0]).age'),800);
  g.run('for(let i=0;i<6;i++)advanceVillage(40,1,0)');
  assert.ok(g.run('state.village.x>785&&snow.fallen.get(snowmen[0]).age===800'));
  g.run('state.village={x:720,y:778};restoreVillage()');
  assert.equal(g.run('snow.fallen.size'),0);
});

test('Frostpine snowcat grooms continuous ski trails, pushes pines and toggles the blade',()=>{
  const g=frostpine();
  g.run(`state.power=100;state.village={x:1110,y:570};interact();
    const bladeKey=repeat=>window.listeners.keydown.find(l=>!l.capture).handler({
      key:' ',repeat,target:{tagName:'CANVAS'},preventDefault(){}});
    state.village={x:790,y:215};
    const pine=Object.assign(villageTrees[0],{x:816,y:215,size:1});
    villageTrees=[pine];
    for(let i=0;i<12;i++)advanceVillage(40,1,0);
    draw()`);
  assert.ok(g.run('snow.ride==="snowcat"&&state.village.x>833&&state.village.x<834&&pine.x>859'));
  assert.ok(g.run('state.groomedTrails.length===1&&state.groomedTrails[0].length===2'));
  g.run('advanceVillage(40,0,0);const resting=pine.x;bladeKey(false);bladeKey(true)');
  assert.equal(g.run('snow.raised'),true);
  g.run('for(let i=0;i<20;i++)advanceVillage(40,1,0);draw()');
  assert.ok(g.run('pine.x===resting&&state.village.x<=pine.x-17&&!snow.moving'));
  g.run('for(let i=0;i<20;i++)advanceVillage(40,-1,0)');
  assert.ok(g.run('state.groomedTrails[0][0][0]===790&&state.village.x<780'));
  g.node('#villagePlow').onclick();
  assert.equal(g.run('snow.raised'),false);
  g.run('advanceVillage(40,-1,0);villageRide("skis");state.village={x:810,y:215};advanceVillage(40,1,0);save()');
  assert.ok(g.run('snow.depth===0&&state.groomedTrails.length===2'));
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('state.groomedTrails.length===2&&villageTrees[0].x>859&&snow.ride==="skis"'));
});

test('Frostpine plow stops a pile at buildings and cannot drive through a chalet',()=>{
  const g=frostpine();
  g.run(`state.power=100;state.village={x:1110,y:570};interact();
    state.village={x:485,y:710};villageTrees=[{id:1,x:510,y:710,size:1}];
    for(let i=0;i<30;i++)advanceVillage(40,1,0)`);
  assert.ok(g.run('!snow.moving&&villageTrees[0].x<=529&&state.village.x<=504'));
  g.run('villageTrees=[];for(let i=0;i<30;i++)advanceVillage(40,1,0)');
  assert.ok(g.run('!snow.moving&&state.village.x<=529'));
});

test('Frostpine migrates older forests once and Reforestation House resets only this explorer’s trees',()=>{
  const first=frostpine();
  first.run('state.groomedTrails=[[[800,215],[830,215]]];save()');
  const stored=first.snapshot(),registry=JSON.parse(stored['skyseed-profiles-v1']);
  delete registry.profiles[0].plowedTrees;
  stored['skyseed-profiles-v1']=JSON.stringify(registry);
  const id=first.run('villageTrees[0].id');
  stored['skyseed-v1']=JSON.stringify({...JSON.parse(stored['skyseed-v1']),plowedTrees:{[id]:[810,215]}});
  stored['skyseed-v1-9-10']=JSON.stringify({solved:[],upgrades:[],plowedTrees:{[id]:[825,215]}});
  const g=game(null,stored);
  assert.ok(g.run('villageTrees[0].x===810&&!state.plowedTrees'));
  g.run('switchAge("9-10");state.village={x:720,y:778};restoreVillage()');
  assert.equal(g.run('villageTrees[0].x'),810);
  g.run('$("#profileName").value="Pine";createProfile()');
  assert.equal(g.run('Object.keys(currentProfile().plowedTrees).length'),0);
  g.run('switchProfile("legacy");switchAge("11-12");state.village={x:947,y:710};interact()');
  assert.equal(g.node('#replantConfirm').open,true);
  g.run('$("#replantConfirm").close()');
  assert.equal(g.run('villageTrees[0].x'),810);
  g.run('interact()');
  g.node('#confirmReplant').onclick();
  assert.ok(g.run('!$("#replantConfirm").open&&state.groomedTrails.length===1&&JSON.stringify(villageTrees)===JSON.stringify(villageForest())'));
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('Object.keys(currentProfile().plowedTrees).length===0&&villageTrees[0].x!==810'));
});

test('Frostpine snowmobile loads the inside ski in powder and coasts to rest',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];
    function carve(x,side,groomed){
      state.village={x,y:500};
      state.groomedTrails=groomed?[[[x-60,500],[x+100,500]]]:[];
      villageRide('snowmobile');
      for(let i=0;i<10;i++)advanceVillage(16,0,-1);
      for(let i=0;i<6;i++)advanceVillage(16,side,-1);
      draw();
      return {...snow.sled,depth:snow.depth,turn:-snow.dy};
    }
    const packed=carve(-1200,1,true),shallow=carve(-100,1,false);
    const leftCarve=carve(-1200,-1,false),deep=carve(-1200,1,false);`);
  assert.ok(g.run('packed.depth===0&&packed.lean===0&&packed.turn>deep.turn'));
  assert.ok(g.run('deep.depth>shallow.depth&&deep.speed<shallow.speed&&deep.lean>shallow.lean'));
  assert.ok(g.run('deep.bar>deep.lean&&deep.lean>0&&leftCarve.lean<0&&leftCarve.turn<0'));
  g.run('for(let i=0;i<12;i++)advanceVillage(16,1,-1)');
  assert.ok(g.run('-snow.dy>deep.turn&&snow.sled.lean>deep.lean'));
  g.run('const coastY=state.village.y;advanceVillage(16,0,0)');
  assert.ok(g.run('state.village.y<coastY'));
  g.run('for(let i=0;i<30;i++)advanceVillage(16,0,0)');
  assert.ok(g.run('!snow.moving&&!snow.sled.speed&&!snow.sled.spray.length'));
  g.run("villageRide('skis')");
  assert.ok(g.run('!snow.sled'));
});

test('Frostpine extends west with room for saved jumps and keeps the east edge fixed',()=>{
  const g=frostpine();
  g.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();
    for(let x=-2700;x<-2200;x+=10){
      state.village={x,y:510};
      if(villageWalkable(x,510)&&!newJumpAction(state.village).blocked)break;
    }
    shovelSnow();advanceVillage(shovelDuration,0,0);drawVillage();save()`);
  assert.ok(g.run('camera.x< -1440&&VILLAGE.west+VILLAGE.width===1440'));
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('state.village.x< -2200&&snow.jumps.some(j=>j.custom&&j.x===state.village.x)'));
  assert.ok(restored.run('villageGround(VILLAGE.west+70,500)&&!villageGround(VILLAGE.west+69,500)'));
});

test('Frostpine western meadow coordinates survive a reload on skis',()=>{
  const g=frostpine();
  g.run(`state.village={x:-1150,y:500};
    while(!villageWalkable(state.village.x,state.village.y)&&state.village.y<850)state.village.y+=10;
    villageRide('snowmobile');draw();save()`);
  const restored=game(null,g.snapshot());
  assert.ok(restored.run("state.village.x===-1150&&snow.ride==='skis'"));
  assert.ok(restored.run('!villageGround(VILLAGE.west,500)&&villageTrees.filter(t=>t.x<0&&t.x>-1350).length<45'));
});

test('Frostpine throttle, steering and track spray follow the snowmobile heading',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];state.village={x:-800,y:500};villageRide('snowmobile');
    for(let i=0;i<28;i++)advanceVillage(16,0,-1)`);
  assert.ok(g.run('state.village.x<-830&&state.village.y===500'));
  assert.ok(g.run('snow.sled.spray.length>0&&snow.sled.spray.every(f=>f.vx>0&&f.x>state.village.x)'));
  g.run(`for(let i=0;i<16;i++)advanceVillage(16,1,-1);
    const startY=state.village.y;
    for(let i=0;i<12;i++)advanceVillage(16,0,-1)`);
  assert.ok(g.run('state.village.y<startY&&snow.dy<-.5'));
  g.run('for(let i=0;i<24;i++)advanceVillage(16,0,1)');
  assert.ok(g.run('snow.sled.speed<0&&snow.dy<-.5'));
});

test('Frostpine speed gauge and track plume respond to powder and dismount',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];
    function straightRun(packed){
      state.village={x:-1000,y:500};
      state.groomedTrails=packed?[[[-1350,500],[-990,500]]]:[];
      villageRide('snowmobile');
      for(let i=0;i<60;i++)advanceVillage(16,0,-1);
      draw();
      return snow.sled.spray.length;
    }
    const trailSpray=straightRun(true)`);
  assert.equal(g.node('#boatInstruments').hidden,false);
  assert.equal(g.node('#boatSpeedValue').textContent,'86%');
  assert.ok(g.run('straightRun(false)>trailSpray'));
  assert.ok(parseInt(g.node('#boatSpeedValue').textContent)<60);
  g.run('for(let i=0;i<24;i++)advanceVillage(16,0,1);draw()');
  assert.match(g.node('#boatSpeedValue').textContent,/^REV /);
  g.run("villageRide('skis')");
  assert.equal(g.node('#boatInstruments').hidden,true);
});

test('Frostpine sustained steering slows with depth even at matching speed and full lean',()=>{
  const g=frostpine();
  g.run(`function fullTurn(depth){
    villageRide('snowmobile');
    snow.depth=depth;
    Object.assign(snow.sled,{speed:.18,bar:1,lean:depth});
    driveSnowmobile(40,state.village,1,1);
    return -snow.dy;
  }`);
  assert.ok(g.run('fullTurn(0)>fullTurn(.5)&&fullTurn(.5)>fullTurn(1)'));
  // Full steering for 40 ms turns roughly 7.8 degrees on hardpack and 6.5 in powder.
  assert.ok(g.run('Math.abs(Math.asin(fullTurn(0))-.136)<.001'));
  assert.ok(g.run('Math.abs(Math.asin(fullTurn(1))-.1134)<.001'));
  g.run('villageRide("snowmobile");state.village={x:VILLAGE.west+70,y:500};advanceVillage(16,0,-1);draw()');
  assert.equal(g.node('#boatSpeedValue').textContent,'0%');
});

test('Frostpine snowmobiles glance off pines head-on, off-center and in reverse',()=>{
  const g=frostpine();
  for(const offset of [0,-8,8]){
    for(const gear of [1,-1]){
      g.run(`state.village={x:-1200,y:500};villageRide('snowmobile');
        villageTrees=[{x:-1200+18*${gear},y:500+${offset},size:1}];
        snow.dx=1;snow.dy=0;snow.sled.speed=.09*${gear};
        advanceVillage(40,0,-${gear})`);
      assert.ok(g.run(`snow.moving&&snow.sled.speed*${gear}>.07&&Math.abs(snow.dy)>.3`));
      if(offset)assert.ok(g.run(`(state.village.y-500)*${offset}<0`));
      for(let i=0;i<15;i++){
        assert.ok(g.run('pineDistance(villageTrees[0],state.village.x,state.village.y)>=7&&snow.moving'));
        g.run(`advanceVillage(40,0,-${gear})`);
      }
      assert.ok(g.run('pineDistance(villageTrees[0],state.village.x,state.village.y)>30'));
    }
  }
});

test('Frostpine sled nudges off light wall contact and throws the rider on hard impacts',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];const hill=snow.jumps[0];hill.height=40;
    function approach(side,speed,angle=1){
      villageRide('snowmobile');
      state.village={x:hill.x,y:hill.y+36.2*side};
      snow.dy=-side*angle;snow.dx=Math.sqrt(1-angle*angle);
      snow.sled.speed=speed;advanceVillage(16,0,-1);drawVillage();
      return Math.abs(state.village.y-hill.y)>36.2;
    }`);
  for(const side of [-1,1]){
    assert.ok(g.run(`approach(${side},.04)&&!snow.wipeout&&!snow.sled.air`));
    assert.ok(g.run(`approach(${side},.25,.25)&&!snow.wipeout&&snow.sled.speed>0`));
    assert.ok(g.run(`approach(${side},.18)&&!snow.wipeout&&snow.sled.speed===0`));
    assert.ok(g.run(`approach(${side},.30,.8)&&!snow.wipeout&&snow.dy===0&&snow.sled.speed>0`));
    assert.ok(g.run(`hill.height=10;approach(${side},.22)&&!snow.wipeout`));
    assert.ok(g.run(`hill.height=40;approach(${side},.22)&&snow.wipeout.rollover&&snow.sled.speed===0`));
    g.run('advanceVillage(440,0,0);drawVillage()');
    assert.equal(g.run('sledRoll(snow.wipeout)'),1);
    g.run('advanceVillage(900,0,0);advanceVillage(40,0,-1)');
    assert.ok(g.run('!snow.wipeout&&snow.sled.speed>0'));
  }
});

test('Frostpine snowmobile side drops land on the front runners without ejecting the rider',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];const hill=snow.jumps[0];hill.height=50;
    function drop(side){
      villageRide('snowmobile');snow.dx=0;snow.dy=side;snow.sled.speed=.16;
      state.village={x:hill.x,y:hill.y+35*side};
      advanceVillage(16,0,-1);
      const sled=snow.sled;
      if(!sled.air?.sideDrop||sledAirLift(sled.air)!==50)return false;
      startSledTrick(sled.air);
      if(sled.air.trick)return false;
      for(let n=0;n<40&&sled.air;n++)advanceVillage(16,0,-1);
      drawVillage();
      if(!sled.noseLanding||!sled.landing||snow.wipeout||sled.air)return false;
      for(let n=0;n<24;n++)advanceVillage(16,0,-1);
      return snow.sled===sled&&!sled.landing&&sled.speed>0;
    }`);
  for(const side of [-1,1])assert.ok(g.run(`drop(${side})`));
});

test('Frostpine jumps carry momentum both ways, land tail first and recover under throttle',()=>{
  const g=frostpine();
  g.run(`function jumpRun(index,dir){
    const [x,y]=meadowJumps[index];
    state.village={x:x-90*dir,y};
    villageRide('snowmobile');snow.dx=dir;
    for(let i=0;i<100&&!snow.sled.air;i++)advanceVillage(16,0,-1);
    const sled=snow.sled;
    if(!sled.air)return false;
    const launch=sled.speed,marks=snow.trail.length;
    for(let i=0;i<10;i++)advanceVillage(16,1,0);
    draw();
    if(!sled.air||snow.dx!==dir||Math.abs(sled.speed-launch)>.001||snow.trail.length!==marks)return false;
    for(let i=0;i<60&&sled.air;i++)advanceVillage(16,0,-1);
    draw();
    const impact=sled.speed;
    if(!sled.landing||impact>=launch*.55||!sled.spray.length)return false;
    for(let i=0;i<24;i++)advanceVillage(16,0,-1);
    return !sled.landing&&!sled.air&&sled.speed>impact;
  }`);
  for(let i=0;i<g.run('meadowJumps.length');i++){
    for(const dir of [-1,1])assert.ok(g.run(`jumpRun(${i},${dir})`),`jump ${i} heading ${dir}`);
  }
});

test('Frostpine slow crossings stay grounded and returning a sled clears its jump',()=>{
  const g=frostpine();
  g.run(`state.village={x:-519.9,y:615};villageRide('snowmobile');advanceVillage(40,0,-1)`);
  assert.ok(g.run('state.village.x<-520&&!snow.sled.air'));
  g.run('state.village.x=-519;snow.sled.speed=.16;advanceVillage(16,0,-1)');
  assert.ok(g.run('snow.sled.air'));
  g.run("villageRide('skis');draw()");
  assert.ok(g.run('!snow.sled'));
});

test('Frostpine holding Space stands the rider and boosts only forward throttle',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];state.village={x:-200,y:500};
    state.groomedTrails=[[[-1300,500],[-180,500]]];villageRide('snowmobile');
    function holdSpace(){
      window.listeners.keydown.find(l=>!l.capture).handler({
        key:' ',target:{tagName:'CANVAS'},preventDefault(){}});
    }
    function runSled(throttle){
      for(let i=0;i<80;i++)advanceVillage(16,0,throttle);
      draw();
      return snow.sled.speed;
    }
    const seated=runSled(-1);holdSpace();const standing=runSled(-1)`);
  assert.ok(g.run('Math.round(seated*1000)===240&&Math.round(standing*1000)===276'));
  assert.ok(g.run('snow.sled.stance===1&&standing>seated*1.14'));
  assert.equal(g.node('#boatSpeedValue').textContent,'100%');
  g.run("window.listeners.keyup[0].handler({key:' '});const released=runSled(-1)");
  assert.ok(g.run('!snow.sled.stance&&Math.abs(released-seated)<.001'));
  g.run("holdSpace();runSled(0)");
  assert.ok(g.run('snow.sled.stance===1&&!snow.sled.speed'));
  g.run("villageRide('skis')");
  assert.ok(g.run("!keys.has(' ')&&!snow.sled"));
});

test('Frostpine tricks require a fresh airborne press and a fast groomed run for advanced moves',()=>{
  const g=frostpine();
  g.run(`function spacePress(repeat=false){
      villageKey({repeat,preventDefault(){}},' ');
    }
    function launchSled(){
      state.village={x:-760,y:615};villageRide('snowmobile');spacePress();
      for(let i=0;i<100&&!snow.sled.air;i++)advanceVillage(16,0,-1);
    }
    function chooseTrick(value){
      keys.delete(' ');
      const random=Math.random;
      try{Math.random=()=>value;spacePress();}finally{Math.random=random;}
      return snow.sled.air.trick;
    }
    launchSled();spacePress(true);spacePress();`);
  assert.ok(g.run('!snow.sled.air.advanced&&!snow.sled.air.trick'));
  assert.equal(g.run('chooseTrick(.99)'),'One leg off');
  assert.equal(g.run('chooseTrick(0)'),'One leg off');
  assert.equal(g.run('launchSled();chooseTrick(.01)'),'One arm off');
  g.run(`villageRide('snowcat');state.village={x:-740,y:615};
    for(let i=0;i<60;i++)advanceVillage(40,-1,0);
    villageRide('skis');launchSled()`);
  assert.ok(g.run('snow.sled.air.advanced'));
  assert.ok(g.run('Math.round(snow.sled.speed/snowmobileTopSpeed*100)>=95'));
  for(const [value,name] of [[.35,'Backflip'],[.65,'Superman tailgrab']]){
    assert.equal(g.run(`launchSled();chooseTrick(${value})`),name);
    g.run('for(let i=0;i<80&&snow.sled.air;i++){advanceVillage(16,0,-1);draw()}');
    assert.ok(g.run('!snow.sled.air&&snow.sled.landing'));
  }
  assert.equal(g.run('launchSled();chooseTrick(0)'),'Superman');
  assert.equal(g.run('launchSled();chooseTrick(.99)'),'Barrel roll');
  g.run('for(let i=0;i<80&&snow.sled.air;i++){advanceVillage(16,0,-1);draw()}');
  assert.ok(g.run('!snow.sled.air&&snow.sled.landing'));
  g.run(`villageRide('snowmobile');state.village={x:-865,y:615};
    for(let i=0;i<80&&!snow.sled.air;i++)advanceVillage(16,0,-1)`);
  assert.ok(g.run('!snow.sled.air.advanced'));
});

test('Frostpine keeps high snowmobile jumps in frame and restores the ground view',()=>{
  const g=frostpine();
  g.run(`villageRide('snowmobile');
    state.village={x:-585,y:300};
    snow.dx=1;snow.dy=0;snow.sled.speed=snowmobileTopSpeed;
    snow.jumps.find(j=>j.x===-585).height=50;
    advanceSledJump(16,-586,300,state.village);
    const flight=snow.sled.air,baseHeight=WORLD.viewHeight;
    drawVillage()`);
  assert.equal(g.run('snow.view.viewHeight'),g.run('baseHeight'));
  g.run('flight.age=flight.launch/flight.gravity;drawVillage()');
  assert.ok(g.run('snow.view.viewHeight>baseHeight && WORLD.viewHeight===baseHeight'));
  assert.ok(g.run('state.village.y-sledAirLift(flight)-camera.y>=47.99'));
  assert.ok(g.run('state.village.y<camera.y+snow.view.viewHeight'));
  g.run('advanceSledJump(flight.duration,-585,300,state.village);drawVillage()');
  assert.equal(g.run('snow.view.viewHeight'),g.run('baseHeight'));
});

test('Frostpine flakes stay over the same ground when the camera follows the rider',()=>{
  const g=frostpine();
  g.run(`const flakes=[],originalEllipse=ellipse;
    ellipse=(x,y,r,h,color)=>{if(color==='#ffffffbd')flakes.push(x);originalEllipse(x,y,r,h,color)};
    function flakePositions(x){
      state.village={x,y:550};flakes.length=0;drawVillage();
      const w=WORLD.viewWidth;
      return flakes.map(u=>((u+camera.x)%w+w)%w);
    }
    const east=flakePositions(760),west=flakePositions(-610)`);
  assert.ok(g.run('east.length===85&&west.every((x,i)=>Math.abs(x-east[i])<1e-8)'));
});

test('Frostpine draws the far ski spray behind the rider in both directions',()=>{
  const g=frostpine();
  g.run(`villageRide('snowmobile');snow.moving=true;snow.depth=1;snow.sled.speed=.17;
    const sprayOrder=[],paintEllipse=ellipse,paintHead=snowRiderHead;
    ellipse=(x,y,r,h,color)=>{
      if(color==='#ffffffdc')sprayOrder.push(y);
      paintEllipse(x,y,r,h,color);
    };
    snowRiderHead=(...args)=>{sprayOrder.push('head');paintHead(...args)};
    function checkSpray(dx){
      snow.dx=dx;snow.dy=0;sprayOrder.length=0;drawSnowmobile(true);
      const head=sprayOrder.indexOf('head');
      return head===18&&sprayOrder.length===37&&sprayOrder.slice(0,head).every(y=>y<0)
        &&sprayOrder.slice(head+1).some(y=>y>0);
    }`);
  assert.ok(g.run('checkSpray(-1)&&checkSpray(1)'));
});

test('Frostpine builds, edits, saves and launches from a new meadow jump',()=>{
  const g=frostpine();
  g.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();
    for(let x=-700;x<-300;x+=10){
      state.village={x,y:520};
      const action=shovelAction();
      if(action?.building&&!action.blocked)break;
    }
    const site=shovelAction().jump,initial=state.power;
    useVillageSite();advanceVillage(shovelDuration-1,0,0);drawVillage()`);
  assert.ok(g.run('snow.toss.building&&snow.jumps.length===5&&state.power===initial'));
  g.run('advanceVillage(1,0,0);drawVillage()');
  assert.ok(g.run('snow.jumps.length===6&&snow.jumps[5].height===10&&state.power<initial'));
  g.run(`shovelSnow();advanceVillage(shovelDuration,0,0);
    state.village={x:site.x+56,y:site.y};shovelSnow();advanceVillage(shovelDuration,0,0)`);
  const restored=game(null,g.snapshot());
  assert.ok(restored.run(`snow.jumps.length===6&&snow.jumps[5].custom&&snow.jumps[5].height===15&&
    snow.jumps[5].right===snow.jumps[5].x+12`));
  restored.run(`const ramp=snow.jumps[5];villageRide('snowmobile');snow.dx=1;snow.dy=0;
    snow.sled.speed=.18;state.village={x:ramp.x,y:ramp.y};
    advanceSledJump(16,ramp.x-1,ramp.y,state.village)`);
  assert.equal(restored.run('snow.sled.air.height'),15);
});

test('Frostpine rejects crowded jump sites and cancels unfinished builds for free',()=>{
  const g=frostpine();
  g.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();
    const power=state.power;villageTrees=[{x:-700,y:466,size:1}];
    state.village={x:-700,y:520};shovelSnow()`);
  assert.ok(g.run('shovelAction().blocked&&!snow.toss'));
  g.run('state.village={x:-520,y:710};shovelSnow()');
  assert.ok(g.run('shovelAction().blocked&&!snow.toss'));
  g.run('state.village={x:-700,y:520};villageTrees=[];shovelSnow()');
  assert.ok(g.run('snow.toss.building'));
  g.run("villageRide('skis');advanceVillage(1000,0,0)");
  assert.ok(g.run('snow.jumps.length===5&&state.power===power'));
});

test('Frostpine stops both ramp ends before they overlap without charging energy',()=>{
  for(const dir of [-1,1]){
    const g=frostpine();
    g.run(`const [east,west]=snow.jumps;
      state.village=shovelSpot(east);useVillageSite();
      west.right+=144;east.left-=144;
      const dir=${dir};
      state.village={x:dir>0?west.right+49:east.left-49,y:east.y};
      shovelSnow();advanceVillage(shovelDuration,0,0);
      const power=state.power;
      state.village.x=dir>0?west.right+49:east.left-49;
      shovelSnow()`);
    assert.ok(g.run('east.left-west.right===100&&shovelAction().blocked&&!snow.toss&&state.power===power'));
    assert.ok(g.run('state.village.x=west.right+5;!shovelAction().blocked'));
  }
});

test('Frostpine repairs overlapping saved ramps while preserving unrelated edits',()=>{
  const g=frostpine();
  g.run(`const shapes=normalizeJumpShapes({
    '-520,615':{left:-760,right:-496,height:45},
    '-920,615':{left:-932,right:-680,height:30},
    '-585,300':{left:-1065,right:-585,height:20}
  });
  const [east,west,upper,original]=restoreMeadowJumps({jumpShapes:shapes})`);
  assert.ok(g.run('east.left-west.right===100&&east.right===-496&&west.left===-932'));
  assert.ok(g.run('east.height===45&&west.height===30&&upper.left-original.right>=100'));
  assert.ok(g.run('JSON.stringify(normalizeJumpShapes(shapes))===JSON.stringify(shapes)'));
});

test('Frostpine shovels stay planted in level snow after ramp extensions',()=>{
  const g=frostpine();
  g.run(`for(const hill of snow.jumps){
      hill.left-=84;hill.height=50;
      state.village=shovelSpot(hill);
      const {x,y}=state.village;
      if(y<=hill.y+42||meadowSurface(x,y)||shovelAction()?.jump!==hill)
        throw Error('Shovel misplaced at '+hill.x);
    }`);
});

test('Frostpine shoveling walks for free, caps peak height and extends either lip',()=>{
  const g=frostpine();
  g.run(`const mound=snow.jumps[0],press=k=>villageKey({preventDefault(){}},k);
    state.power=100;state.village={x:mound.x-58,y:mound.y+27};
    press('e');advanceVillage(40,1,0);advancePower(1000);draw();`);
  assert.equal(g.run("snow.ride==='walking'&&state.village.x>mound.x-58&&state.power===100"),true);
  g.run(`state.village={x:mound.x,y:mound.y+52};
    for(let i=0;i<8;i++){press(' ');advanceVillage(shovelDuration,0,0);}
    const afterPeak=state.power;press(' ');`);
  assert.equal(g.run('mound.height===50&&mound.left===mound.right&&afterPeak<100&&state.power===afterPeak'),true);
  g.run(`for(const dir of [-1,1])for(let n=0;n<6;n++){
    state.village={x:(dir<0?mound.left:mound.right)+dir*56,y:mound.y};press(' ');advanceVillage(shovelDuration,0,0);
  }
  draw();press('x');`);
  assert.equal(g.run("!snow.shovel&&snow.ride==='skis'&&mound.right-mound.left===144"),true);
  for(const dir of [-1,1]){
    g.run(`villageRide('snowmobile');snow.dx=${dir};snow.sled.speed=.18;
      state.village.x=snow.dx>0?mound.left:mound.right;
      advanceSledJump(16,state.village.x-snow.dx*2,mound.y,state.village);`);
    assert.equal(g.run('snow.sled.air.height'),50);
  }
  g.run(`press('x');state.village.x=mound.x-58;state.village.y=mound.y+27;press('e');
    state.village.x=mound.left-56;state.power=.1;press(' ');press(' ');advanceVillage(shovelDuration,0,0);`);
  assert.equal(g.run("snow.ride==='skis'&&state.power===0&&mound.right-mound.left===156"),true);
});

test('Frostpine shovel builds from outside, trims from above and charges once per stroke',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];
    state.village=shovelSpot(hill);useVillageSite();state.power=100;
    function scoop(x,y){
      state.village={x:hill.x+x,y:hill.y+y};
      const before=state.power,shape=JSON.stringify(hill);
      useVillageSite();
      shovelSnow();
      for(let i=0;i<29;i++){advanceVillage(30,0,0);drawVillageExplorer(state.village);}
      if(state.power!==before||JSON.stringify(hill)!==shape)throw Error('stroke committed early');
      advanceVillage(30,0,0);
      return before>state.power;
    }`);
  assert.ok(g.run('!scoop(-22,0)&&!scoop(22,0)&&!scoop(0,90)'));
  assert.ok(g.run('scoop(0,-50)&&scoop(0,50)&&hill.height===20'));
  assert.ok(g.run('scoop(-55,0)&&scoop(55,0)&&hill.right-hill.left===24'));
  assert.ok(g.run('scoop(-9,0)&&hill.height===15&&scoop(0,0)&&hill.height===10'));
  assert.ok(g.run('scoop(-22,0)&&hill.left===hill.x&&hill.right===hill.x+12'));
  assert.ok(g.run('scoop(22,0)&&hill.right===hill.x&&!snow.toss'));
});

test('Frostpine walkers leave alternating footprints and a separate shovel scrape until falling',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];
    villageTrees=[];villageRoutes=()=>[];
    state.village=shovelSpot(hill);useVillageSite();
    const pathY=state.village.y;
    for(let i=0;i<55;i++)advanceVillage(40,1,0);
    const prints=snow.trail.filter(t=>!t.from),scrapes=snow.trail.filter(t=>t.from);
    const count=snow.trail.length;
    advanceVillage(40,0,0);drawVillage()`);
  assert.ok(g.run('prints.length===6&&prints[0].y>pathY&&prints[1].y<pathY&&prints[2].y>pathY'));
  assert.ok(g.run('scrapes.length>5&&scrapes.every(t=>t.y>pathY+3)&&snow.trail.length===count'));
  g.run(`state.village={x:hill.x,y:hill.y+35};advanceVillage(40,0,1);
    const fall=snow.wipeout.fall;
    advanceVillage(fall/2,0,0);drawVillage()`);
  assert.ok(g.run('snow.wipeout.walking&&snow.wipeout.faceplant&&!snow.drag&&!snow.imprints.length'));
  g.run('advanceVillage(fall/2+50,0,0);drawVillage()');
  assert.ok(g.run('snow.imprints.length===1&&snow.imprints[0].walking&&snow.trail.length===count'));
  g.run('advanceVillage(2100,0,0);drawVillage()');
  assert.ok(g.run('!snow.wipeout&&snow.shovel===hill&&snow.ride==="walking"'));
});

test('Frostpine holds the shovel at a fixed length over ramp lips and during falls',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];hill.height=50;
    const blades=[];
    drawDraggingShovel=(x,y,b)=>blades.push([Math.hypot(b.x-x,b.y-y),b.touching]);
    state.village=shovelSpot(hill);useVillageSite();
    for(const dir of [-1,1]){
      snow.dx=dir;snow.dy=0;
      for(let i=-64;i<=64;i+=4){
        state.village={x:hill.x+i,y:hill.y};drawVillageExplorer(state.village);
      }
    }
    snow.dy=-1;snow.dx=0;startVillageWipeout(50);
    for(const age of [0,125,280,540]){
      snow.wipeout.age=age;drawVillageWipeout(state.village,snow.wipeout);
    }`);
  assert.ok(g.run('blades.length===70&&blades.every(([d])=>Math.abs(d-shovelLength)<1e-8)'));
  assert.ok(g.run('blades.slice(0,-4).every(([,touch])=>touch)&&blades.slice(-4).every(([,touch])=>!touch)'));
});

test('Frostpine returning to skis mid-stroke cancels the edit and energy charge',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];
    state.village=shovelSpot(hill);useVillageSite();
    state.village={x:hill.x,y:hill.y+50};
    const before=state.power;
    shovelSnow();advanceVillage(650,0,0)`);
  assert.ok(g.run('snow.toss&&hill.height===10&&state.power===before'));
  g.run("villageRide('skis');advanceVillage(500,0,0)");
  assert.ok(g.run('!snow.toss&&hill.height===10&&state.power===before'));
});

test('Frostpine sled rests on both slopes and rolls level over the tabletop in either direction',()=>{
  const g=frostpine();
  g.run(`villageRide('snowmobile');
    const hill=snow.jumps[0];
    hill.right+=60;
    function onSlope(dir,height){
      hill.height=height;
      snow.dx=dir;snow.dy=0;
      for(const side of [-1,1]){
        const x=(side<0?hill.left:hill.right)+side*22;
        const {lift,pitch}=sledSupport({x,y:hill.y},dir,0);
        if(Math.abs(pitch+dir*side*Math.atan(height/44))>1e-8)return false;
        for(const f of [-18,18]){
          const surface=meadowSurface(x+dir*f*Math.cos(pitch),hill.y);
          if(Math.abs(lift+f*Math.sin(pitch)-surface.lift)>1e-8)return false;
        }
      }
      const top=sledSupport({x:hill.x+30,y:hill.y},dir,0);
      if(top.pitch!==0||top.lift!==height)return false;
      const lip=dir>0?hill.left:hill.right;
      state.village={x:lip,y:hill.y};
      snow.sled.air=null;snow.sled.speed=.18;
      advanceSledJump(16,lip-dir*2,hill.y,state.village);
      draw();
      const takeoff=snow.sled.air.takeoff;
      return takeoff.lift===height&&takeoff.pitch>0;
    }`);
  for(const height of [10,25,50])for(const dir of [-1,1])
    assert.ok(g.run(`onSlope(${dir},${height})`));
});

test('Frostpine leaves boot and ski clearance along the visible front wall',()=>{
  const g=frostpine();
  g.run(`villageTrees=[];
    const hill=snow.jumps[0];
    hill.height=50;hill.right+=24;
    function followWall(){
      state.village={x:hill.left-65,y:hill.y+37};
      for(let i=0;i<150;i++){
        advanceVillage(20,1,0);
        const {x,y}=state.village;
        if(x>=hill.left-44&&x<=hill.right+44&&y-6<=hill.y+42)return false;
      }
      return state.village.x>hill.x&&!snow.wipeout;
    }`);
  assert.ok(g.run('followWall()'));
  g.run("snow.shovel=hill;villageRide('walking')");
  assert.ok(g.run('followWall()'));
});

test('Frostpine tracks beside either jump wall stay off the ramps and tabletop',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];
    hill.right+=24;villageTrees=[];state.groomedTrails=[];
    const projected=[];
    drawSnowTracks=(_,marks)=>projected.push(...marks);
    function beside(side,packed){
      const y=hill.y+side*37;
      state.village={x:hill.x-30,y};
      villageRoutes=()=>packed?[[[hill.x-80,y],[hill.x+80,y]]]:[];
      snow.trail=[];snow.stride=0;
      for(let i=0;i<16;i++)advanceVillage(40,1,0);
      const madeTracks=snow.trail.length>0;
      // Exercise the overlap filter independently of the skier's wall clearance.
      snow.trail.push({x:hill.x,y:y-side*3,riderY:y,ride:'skis',stomp:true});
      drawJumpTracks(hill);
      return madeTracks;
    }`);
  for(const side of [-1,1])for(const packed of [true,false])
    assert.ok(g.run(`beside(${side},${packed})`));
  assert.equal(g.run('projected.length'),0);
});

test('Frostpine projects ski and vehicle tracks across both ramps and the tabletop',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];
    hill.right+=48;
    const path=[[hill.left-150,hill.y],[hill.right+150,hill.y]];
    state.groomedTrails=[path];
    const passes=[];
    let slope,offset;
    ctx.transform=(a,b,c,d,e,f)=>{slope=b;offset=f;};
    ctx.rect=(x,y,w,h)=>passes.push({x,w,slope,offset});
    drawSnowTracks=(routes,marks)=>{
      passes.at(-1).matched=routes.length===1&&routes[0][0][0]===hill.left-44&&
        routes[0][1][0]===hill.right+44&&marks.length===3;
    };
    snow.trail=['skis','snowmobile','snowcat'].map(ride=>({ride,x:hill.x,y:hill.y,dx:1,dy:0}));
    function checkTracks(height){
      hill.height=height;passes.length=0;drawJumpTracks(hill);
      return passes.every(({x,w,slope,offset,matched})=>matched&&[.1,.5,.9].every(t=>{
        const u=x+w*t;
        return Math.abs(slope*u+offset+meadowSurface(u,hill.y).lift)<1e-8;
      }))&&passes.length;
    }`);
  assert.equal(g.run('checkTracks(10)'),3);
  assert.equal(g.run('checkTracks(50)'),3);
  assert.equal(g.run('hill.right=hill.left;checkTracks(50)'),2);
});

test('Frostpine saves each scoop per explorer across reload, age changes and adventure resets',()=>{
  const g=frostpine();
  g.run(`state.village={x:-578,y:642};useVillageSite();
    for(const [x,y] of [[-520,667],[-576,615],[-464,615],[-452,615]]){
      state.village={x,y};shovelSnow();advanceVillage(shovelDuration,0,0);
    }`);
  const built='snow.jumps[0].height===15&&snow.jumps[0].left===-532&&snow.jumps[0].right===-496';
  const restored=game(null,g.snapshot());
  assert.ok(restored.run(built));
  assert.ok(restored.run("snow.ride==='skis'&&!snow.shovel&&!state.jumpShapes"));
  restored.run(`switchAge('9-10');state.village={x:720,y:778};restoreVillage()`);
  assert.ok(restored.run(built));
  restored.run(`$('#resetConfirm').open=true;$('#confirmReset').onclick();
    state.village={x:720,y:778};restoreVillage()`);
  assert.ok(restored.run(built));
  restored.run(`$('#profileName').value='Winter';createProfile();
    state.village={x:720,y:778};restoreVillage()`);
  const fresh='snow.jumps.every(j=>j.height===10&&j.left===j.x&&j.right===j.x)';
  assert.ok(restored.run(fresh));
  restored.run("switchProfile('legacy');state.village={x:720,y:778};restoreVillage()");
  assert.ok(restored.run(built));
  restored.run("requestProfileAction('reset');confirmProfileAction();state.village={x:720,y:778};restoreVillage()");
  assert.ok(restored.run(fresh));
});

test('Frostpine rejects broken jump shapes independently and saves even with unlimited energy',()=>{
  const g=frostpine();
  g.run(`adminMode=true;state.village={x:-578,y:642};useVillageSite();
    state.village={x:-520,y:667};shovelSnow();advanceVillage(shovelDuration,0,0)`);
  const stored=g.snapshot(),registry=JSON.parse(stored['skyseed-profiles-v1']);
  const shapes=registry.profiles[0].jumpShapes;
  assert.equal(shapes['-520,615'].height,15);
  shapes['-920,615']={height:100,left:-920,right:-920};
  shapes['-585,300']={height:30,left:-585,right:999999};
  stored['skyseed-profiles-v1']=JSON.stringify(registry);
  const restored=game(null,stored);
  assert.ok(restored.run('snow.jumps[0].height===15&&snow.jumps.slice(1).every(j=>j.height===10)'));
});

test('admin travel lands at each destination and closes when admin mode ends',()=>{
  const g=game();
  g.node('#jumpFrostpine').onclick();
  assert.equal(g.run('snow'),null);
  g.node('#adminPassword').value='admin';g.run('applyAdminOverride()');
  assert.equal(g.node('#adminTravel').hidden,false);
  g.run('swimming=true');
  g.node('#jumpFrostpine').onclick();
  assert.ok(g.run('snow&&!swimming&&state.village.x===VILLAGE.landing.x'));
  assert.ok(game(null,g.snapshot()).run('snow&&!adminMode'));
  for(const [id,point] of Object.entries({Beach:'mainlandBeach',Rocket:'ROCKET_SAFE',Yacht:'YACHT_DOCK',Main:'({x:230,y:176})'})){
    g.node('#jump'+id).onclick();
    assert.ok(game(null,g.snapshot()).run(`!adminMode&&!snow&&player.x===${point}.x&&player.y===${point}.y`));
    assert.ok(g.run(`!snow&&canWalk(player.x,player.y)&&player.x===${point}.x&&player.y===${point}.y`));
  }
  g.run('exitAdminMode()');
  assert.equal(g.node('#adminTravel').hidden,true);
});

test('Frostpine clears an entire tabletop on the final stroke and keeps the site open after reload',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];state.village=shovelSpot(hill);useVillageSite();
    state.village={x:hill.x+56,y:hill.y};shovelSnow();advanceVillage(shovelDuration,0,0);
    state.village.x=hill.x+9;shovelSnow();advanceVillage(shovelDuration,0,0)`);
  const r=game(null,g.snapshot());
  assert.ok(r.run('snow.jumps[0].height===5&&snow.jumps[0].right===-508'));
  r.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();state.village={x:-511,y:615}`);
  assert.equal(r.run('shovelAction().label'),'Remove jump · Space');
  r.run('shovelSnow();advanceVillage(shovelDuration-1,0,0)');
  assert.equal(r.run('snow.jumps.length'),5);
  r.run('advanceVillage(1,0,0);drawVillage()');
  assert.ok(r.run('snow.jumps.length===4&&!meadowSurface(-520,615)'));
  const cleared=game(null,r.snapshot());
  assert.ok(cleared.run('snow.jumps.length===4&&!meadowSurface(-520,615)'));
});

test('Frostpine lets an explorer rebuild after clearing every hill and remove the new jump',()=>{
  const g=frostpine();
  g.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();
    for(const {x,y} of snow.jumps){
      state.village={x,y};
      for(let i=0;i<2;i++){shovelSnow();advanceVillage(shovelDuration,0,0)}
    }`);
  const r=game(null,g.snapshot());
  assert.equal(r.run('snow.jumps.length'),0);
  r.run(`drawVillage();state.village=shovelSpot(spareShovel);useVillageSite();
    villageTrees=[];state.village={x:-512,y:669};shovelSnow();advanceVillage(shovelDuration,0,0)`);
  const rebuilt=game(null,r.snapshot());
  assert.ok(rebuilt.run('snow.jumps.length===1&&snow.jumps[0].custom'));
  rebuilt.run(`state.village=shovelSpot(snow.jumps[0]);useVillageSite();state.village={x:-512,y:615};
    for(let i=0;i<2;i++){shovelSnow();advanceVillage(shovelDuration,0,0)}`);
  assert.equal(game(null,rebuilt.snapshot()).run('snow.jumps.length'),0);
});

test('Frostpine Weather Station snowfall restores default routes and ends an active plow pass',()=>{
  const g=frostpine();
  g.run(`const station=villageSites.find(s=>s.kind==='weather');
    state.village={x:station.x,y:station.y+20};villageRide('snowcat');
    groomVillage(200,776,state.village);
    snow.trail=[{ride:'snowcat'},{ride:'skis',x:200,y:775,dx:1,dy:0}];
    const hills=snow.jumps,forest=villageTrees;
    interact()`);
  assert.equal(g.node('#weatherStation').open,true);
  g.run("closeSurface('weatherStation')");
  g.node('#requestSnowfall').onclick();
  assert.ok(g.run('state.groomedTrails.length===1&&snow.cut&&snow.snowfall===0'));
  g.run('interact()');
  g.node('#requestSnowfall').onclick();
  assert.ok(g.run(`!snow.cut&&snow.snowfall>0&&snow.trail.length===1&&snow.trail[0].ride==='skis'&&
    snow.jumps===hills&&villageTrees===forest&&!villageRoutes().length&&snow.burying.routes.length===snowRoutes.length+1`));
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('state.groomedTrails.length===0&&snow.snowfall===0'));
  assert.ok(g.run('snow.snowfall===30000&&snow.burying.marks.length===1'));
  g.run('drawVillage();advanceVillage(29999,0,0)');
  assert.equal(g.run('snow.snowfall'),1);
  g.run('advanceVillage(1,0,0);advanceVillage(40,1,0)');
  assert.ok(g.run('!snow.snowfall&&state.groomedTrails.length===1&&state.groomedTrails[0]===snow.cut'));
});

test('Frostpine snowfall gradually buries only pre-storm roads over 30 seconds',()=>{
  const g=frostpine();
  g.run(`state.village={x:234,y:778};
    state.groomedTrails=[[[-800,500],[-400,500]]];
    interact();$("#requestSnowfall").onclick();
    const opacity=[];
    function sampleStorm(){
      drawBuriedTracks(()=>opacity.push(ctx.globalAlpha));
      return villagePowder(-600,500);
    }`);
  assert.equal(g.run('sampleStorm()'),0);
  for(let i=1;i<=4;i++){
    g.run('advanceVillage(7500,0,0);drawVillage()');
    assert.equal(g.run('sampleStorm()'),i/4);
    assert.equal(g.run('villagePowder(720,745)'),i/4);
    if(i===1)g.run('groomVillage(-800,550,{x:-400,y:550})');
    assert.equal(g.run('villagePowder(-600,550)'),0);
  }
  assert.equal(g.run('JSON.stringify(opacity)'),'[1,0.75,0.5,0.25]');
  assert.ok(g.run('!snow.burying&&state.groomedTrails.length===1'));
});

test('Frostpine dispatches two plows after snowfall and clears exactly the default roads as they drive',()=>{
  const g=frostpine();
  g.run(`state.village={x:234,y:778};
    state.groomedTrails=[[[-800,500],[-400,500]]];
    interact();$("#requestSnowfall").onclick();advanceVillage(29999,0,0)`);
  assert.ok(g.run('!snow.plows&&villagePowder(234,772)>.99'));
  g.run(`advanceVillage(1,0,0);drawVillage();
    const crew=snow.plows;
    function edges(routes){
      return [...new Set(routes.flatMap(path=>path.slice(1).map((p,i)=>[p.join(),path[i].join()].sort().join('|'))))].sort().join(';');
    }`);
  assert.ok(g.run('crew.length===2&&!villageRoutes().length&&villagePowder(234,772)===1'));
  assert.ok(g.run('edges(crew.map(p=>p.path))===edges(snowRoutes)'));
  g.run('advanceVillage(500,0,0);drawVillage()');
  assert.ok(g.run('crew.every(p=>p.stride>0&&villagePowder(p.x,p.y)===0)&&villagePowder(720,745)===1'));
  g.run('advanceVillage(60000,0,0);drawVillage()');
  assert.ok(g.run(`!snow.plows&&crew.every(p=>p.next===p.path.length)&&
    edges(crew.map(p=>p.cleared))===edges(snowRoutes)&&villagePowder(-600,500)===1&&
    villagePowder(720,745)===0&&!state.groomedTrails.length`));
});

test('Frostpine road plow V-blade leads with its center on every road heading',()=>{
  const g=frostpine();
  assert.ok(g.run(`(()=>{
    const drawLine=characterLimb;
    let edge;
    characterLimb=(points,color,width)=>{
      if(color==='#ff9f16')edge.push(...points);
      drawLine(points,color,width);
    };
    for(const {path} of dispatchPlows())for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-y);
      const dx=(u-x)/d,dy=(v-y)/d;
      edge=[];
      drawRoadPlow({x,y,dx,dy,stride:0});
      if(edge.length!==4||!edge.every(([a,b],i)=>{
        const forward=(a-x)*dx+(b-y+1)*dy,side=(b-y+1)*dx-(a-x)*dy;
        return Math.abs(forward-(i%2?23:29))<1e-8&&Math.abs(side-(i%2?(i-2)*22*(dx<0?-1:1):0))<1e-8;
      }))return false;
    }
    return true;
  })()`));
});

test('Frostpine player snowcat aligns the blade with travel and keeps that heading when raised',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');villageTrees=[];
    const drawLine=characterLimb;
    let edge;
    characterLimb=(points,color,width)=>{
      if(color==='#ff9f16')edge.push(...points);
      drawLine(points,color,width);
    };
    function checkBlade(dx,dy){
      state.village={x:-700,y:500};
      snow.raised=false;advanceVillage(30,dx,dy);
      const length=Math.hypot(dx,dy);
      for(const lift of [0,9]){
        if(lift){toggleVillagePlow();advanceVillage(30,0,0);}
        edge=[];snowMachine(0,0,'snowcat',true);
        if(edge.length!==4||!edge.every(([x,y],i)=>
          Math.abs((x*dx+(y+1+lift)*dy)/length-(i%2?23:29))<1e-8))return false;
      }
      return true;
    }`);
  for(const [x,y] of [[1,1],[-1,1],[-1,-1],[1,-1],[.25,-.8],[-.9,.1]])
    assert.ok(g.run(`checkBlade(${x},${y})`));
});

test('Frostpine snowcat throws snow past both wings only when moving with the blade down',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');
    const flakes=[],paint=ellipse;
    ellipse=(x,y,r,h,color)=>{
      if(color==='#93c4df')flakes.push(x);
      paint(x,y,r,h,color);
    };
    function spray(moving,raised){
      flakes.length=0;
      Object.assign(snow,{dx:0,dy:1,moving,raised});
      snowMachine(0,0,'snowcat',true);
      return flakes.length;
    }`);
  assert.ok(g.run('spray(true,false)>0&&Math.min(...flakes)<-22&&Math.max(...flakes)>22'));
  assert.equal(g.run('spray(true,true)+spray(false,false)'),0);
});

test('Frostpine solid blade hides far spray and leaves near spray in front going east or west',()=>{
  const g=frostpine();
  g.run(`const paint=ellipse,fill=polygon,order=[];
    ellipse=(x,y,r,h,color)=>{
      if(color==='#93c4df')order.push(y<0?'far':'near');
      paint(x,y,r,h,color);
    };
    polygon=(points,color)=>{
      if(color==='#344e65')order.push('back');
      if(color==='#263f56')order.push('cap');
      fill(points,color);
    };
    function layering(dx){
      order.length=0;
      drawRoadPlow({x:0,y:0,dx,dy:0,stride:32});
      return order.filter((item,i)=>item!==order[i-1]).join(',');
    }`);
  for(const dx of [-1,1])assert.equal(g.run(`layering(${dx})`),'far,back,cap,near');
});

test('Frostpine plow wings throw more powder independently as they leave a packed road',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');state.village={x:-700,y:500};
    Object.assign(snow,{dx:0,dy:1,moving:true,stride:3.2});
    const paint=ellipse,clumps=[];
    ellipse=(x,y,r,h,color)=>{
      if(color==='#93c4df')clumps.push({x,r});
      paint(x,y,r,h,color);
    };
    function throwSize(offset,automatic=false){
      state.groomedTrails=[[[-700+offset,400],[-700+offset,600]]];
      clumps.length=0;
      if(automatic)drawRoadPlow({x:-700,y:500,dx:0,dy:1,stride:32});
      else snowMachine(-700,500,'snowcat',true);
      const left=clumps.filter(p=>p.x<(automatic?-700:0));
      return {count:left.length,size:Math.max(...left.map(p=>p.r)),right:clumps.length-left.length};
    }`);
  for(const automatic of [false,true]){
    const [road,edge,powder]=[0,10,50].map(offset=>g.run(`throwSize(${offset},${automatic})`));
    assert.ok(road.count>0&&road.count<edge.count&&edge.count<powder.count);
    assert.ok(road.size<edge.size&&edge.size<powder.size);
    assert.equal(edge.right,road.right);
    assert.equal(powder.count,powder.right);
  }
});

test('Frostpine rear groomer trails the snowcat, lifts with the blade and finishes player trails',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');state.village={x:-700,y:500};
    const teeth=[],paintLine=characterLimb;
    let grooves=0;
    characterLimb=(points,color,width)=>{
      if(color==='#7698ac')teeth.push(points[1]);
      if(color==='#cee7f6'&&width===.8)grooves++;
      paintLine(points,color,width);
    };
    snow.dx=1;snow.dy=0;
    snowMachine(-700,500,'snowcat',true)`);
  assert.ok(g.run('teeth.length===13&&teeth.every(([x])=>x===-38)&&teeth[6][1]===0'));
  g.run('teeth.length=0;toggleVillagePlow();snowMachine(-700,500,"snowcat",true)');
  assert.equal(g.run('teeth[6][1]'),-8);
  g.run(`teeth.length=0;drawRoadPlow({x:-700,y:500,dx:1,dy:0,stride:0});
    drawSnowTracks(snowRoutes,[])`);
  assert.ok(g.run('!teeth.length&&!grooves'));
  g.run('toggleVillagePlow();advanceVillage(40,1,0);drawSnowTracks(villageRoutes(),snow.trail)');
  assert.equal(g.run('grooves'),13);
});

test('Frostpine groomer beside a jump cannot pack its top, even on a route that also crosses it',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0],{x,y}=hill;
    hill.right+=48;hill.height=45;
    const beside=[[x-90,y-38],[x+110,y-38],[x+110,y+38],[x-90,y+38]];
    state.groomedTrails=[beside,[[x-45,y-70],[x-45,y+70]]];
    const projected=[];
    drawSnowTracks=routes=>projected.push(...routes);
    drawJumpTracks(hill)`);
  assert.equal(g.run('projected.length'),0);
  for(const side of [-1,1]){
    assert.equal(g.run(`villagePowder(x+10,y+${side}*38)`),0);
    assert.equal(g.run(`villagePowder(x+10,y+${side}*34)`),1);
  }
  g.run(`beside.push([x-90,y],[x+120,y]);drawJumpTracks(hill)`);
  assert.ok(g.run('projected.length===3&&projected.every(path=>path.every(p=>p[1]===y))'));
  assert.equal(g.run('villagePowder(x,y)'),0);
  assert.equal(g.run('villagePowder(x,y+34)'),1);
});

test('Frostpine snowcat clears both jump walls with the blade and rear groomer',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');villageTrees=[];
    const hill=snow.jumps[0];hill.right+=80;
    function alongWall(side,dir,height,raised){
      hill.height=height;snow.raised=raised;releasePlow();state.groomedTrails=[];
      const mid=hill.x+40;
      state.village={x:mid-190*dir,y:hill.y+side*38};
      for(let i=0;i<60&&(mid-state.village.x)*dir>0;i++)advanceVillage(40,dir,0);
      const p=state.village;
      if(Math.abs(p.x-mid)>10||snow.dx!==dir||snow.dy!==0)return false;
      const gap=hill.y-p.y;
      if(side<0&&(gap<58||gap>36+height+12))return false;
      for(let i=0;i<8;i++)advanceVillage(40,dir,-side);
      drawVillage();
      return !snow.wipeout&&!meadowSurface(p.x,p.y)&&
        (side<0?hill.y-p.y===gap&&gap>=36+height+10:p.y-38>=hill.y+42)&&
        (raised?!state.groomedTrails.length:!jumpPasses(hill,state.groomedTrails).length);
    }`);
  for(const side of [-1,1])for(const dir of [-1,1])for(const height of [10,50])
    for(const raised of [false,true])assert.ok(g.run(`alongWall(${side},${dir},${height},${raised})`));
});

test('Frostpine snowcat can line up beyond a ramp and groom straight over the crest',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');villageTrees=[];
    const hill=snow.jumps[0];hill.height=50;hill.right+=24;
    state.village={x:hill.left-75,y:hill.y+90};
    for(let i=0;i<25;i++)advanceVillage(40,0,-1);
    for(let i=0;i<24;i++)advanceVillage(40,1,0)`);
  assert.equal(g.run('meadowSurface(state.village.x,state.village.y)?.lift'),50);
  assert.ok(g.run('jumpPasses(hill,state.groomedTrails).length===1&&!snow.wipeout'));
});

test('Frostpine snowcat tips a shovel once in either direction and the fallen tool still works',()=>{
  for(const dir of [-1,1]){
    const g=frostpine();
    g.run(`const hill=snow.jumps[0],spot=shovelSpot(hill);
      villageTrees=[];villageRide('snowcat');
      state.village={x:spot.x-100*${dir},y:spot.y+25};
      for(let i=0;i<40&&!snow.fallenShovels.size;i++)advanceVillage(40,${dir},0);
      const hit=snow.fallenShovels.get(hill);drawVillage()`);
    assert.ok(g.run(`hit&&hit.age===0&&Math.sign(hit.angle)===${dir}`));
    g.run(`advanceVillage(200,0,0);drawVillage();
      for(let i=0;i<32;i++)advanceVillage(40,${dir},0);
      drawVillage()`);
    assert.ok(g.run('snow.fallenShovels.get(hill)===hit&&hit.age===shovelFallTime'));
    g.run("villageRide('skis');state.village=spot;useVillageSite()");
    assert.ok(g.run("snow.shovel===hill&&snow.ride==='walking'&&!snow.fallenShovels.size"));
    g.run("villageRide('skis')");
    assert.ok(g.run('shovelAction().jump===hill&&!snow.fallenShovels.size'));
  }
});

test('Frostpine shovels ignore skiers and snowcat near misses, and stand again on reload',()=>{
  const g=frostpine();
  g.run(`const spot=shovelSpot(snow.jumps[0]);villageTrees=[];
    state.village={...spot};advanceVillage(40,1,0);
    villageRide('snowcat');state.village={x:spot.x-60,y:spot.y+32};
    for(let i=0;i<40;i++)advanceVillage(40,1,0)`);
  assert.equal(g.run('snow.fallenShovels.size'),0);
  g.run('state.village={x:spot.x-30,y:spot.y+25};advanceVillage(40,1,0);save()');
  assert.equal(g.run('snow.fallenShovels.size'),1);
  assert.equal(game(null,g.snapshot()).run('snow.fallenShovels.size'),0);
});

test('Frostpine snowcat travels 50% faster only while the plow is raised',()=>{
  const g=frostpine();
  g.run(`villageRide('snowcat');villageTrees=[];
    function driveCat(){
      state.village={x:-800,y:450};
      for(let i=0;i<25;i++)advanceVillage(40,1,0);
      return Math.round(state.village.x+800);
    }`);
  assert.equal(g.run('driveCat()'),90);
  g.node('#villagePlow').onclick();
  assert.equal(g.run('driveCat()'),135);
  g.node('#villagePlow').onclick();
  assert.equal(g.run('driveCat()'),90);
});

test('Frostpine snowcat shadow follows the ramp and separates raised equipment from tread contact',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0],paint=characterLimb;
    hill.height=44;
    const treads=[],comb=[],soft=[];
    characterLimb=(path,color,width)=>{
      if(color==='#23446648')treads.push(path);
      if(color==='#254b7044')comb.push(path);
      if(color==='#40658911')soft.push(path);
      paint(path,color,width);
    };
    const shade=raised=>drawPlowShadow(0,0,1,0,hill.x-22,hill.y,Math.SQRT1_2,raised,true);
    shade(false)`);
  assert.ok(g.run('treads.length===2&&treads.every(path=>path[0][1]>path.at(-1)[1])'));
  assert.ok(g.run('comb.length===1&&!soft.length'));
  g.run('shade(true)');
  assert.ok(g.run('comb.length===1&&soft.length>0&&JSON.stringify(treads[0])===JSON.stringify(treads[2])'));
});

test('Frostpine vehicles knock down a fence span and ride over logs in both directions',()=>{
  for(const ride of ['snowmobile','snowcat'])for(const dir of [-1,1]){
    const g=frostpine();
    g.run(`const dir=${dir},rail=fenceSections[1][1],x=rail.x+11.5,y=rail.y;
      state.village={x,y:y-dir*50};villageTrees=[];
      villageRide('${ride}');snow.raised=!snow.sled&&dir<0;snow.dx=0;snow.dy=dir;
      const pitches=[];
      for(let i=0;i<120&&(state.village.y-y)*dir<45;i++){
        advanceVillage(16,0,snow.sled?-1:dir);
        pitches.push(sledSupport(state.village,0,dir).pitch);
      }
      drawVillage()`);
    assert.ok(g.run('(state.village.y-y)*dir>=45&&snow.brokenRails.size===1&&snow.brokenRails.has(rail)'));
    assert.ok(g.run('Math.max(...pitches)>.08&&Math.min(...pitches)<-.08&&!snow.sled?.air'));
    assert.ok(g.run('villageWalkable(x,y)&&!villageWalkable(x-23,y)&&!villageWalkable(x+23,y)'));
    g.run(`const hit=snow.brokenRails.get(rail);state.village={x,y:y-dir*5};
      advanceVillage(20,0,snow.sled?-1:dir);villageRide('skis');save()`);
    assert.ok(g.run('snow.brokenRails.get(rail)===hit&&villageWalkable(state.village.x,state.village.y)'));
    const r=game(null,g.snapshot());
    assert.ok(r.run('state.village.x===522.5&&villageWalkable(state.village.x,state.village.y)'));
    g.run('state.village={x:720,y:778};restoreVillage()');
    assert.ok(g.run('!snow.brokenRails.size&&!villageWalkable(x,y)'));
  }
});

test('neighbor requests allow skipping, practice, hints and per-age friendships',()=>{
  const g=game();
  g.run('state.power=0;visit(0)');
  assert.match(g.node('#challengeBody').innerHTML,/Meet Pip/);
  g.node('#skipTask').onclick();
  assert.equal(g.run('state.power+state.solved.length'),0);
  g.run('visit(0)');
  g.node('#acceptTask').onclick();
  g.run("$('#answer').value='1';checkAnswer();checkAnswer()");
  assert.equal(g.run('state.practice[questions[active].skill]'),-2);
  g.node('#giveHint').onclick();
  assert.match(g.node('#hint').innerHTML,/hint-box/);
  g.node('#differentTask').onclick();
  assert.notEqual(g.run('active'),0);
  for(let i=0;i<5;i++){
    g.node('#acceptTask').onclick();
    g.run("$('#answer').value=String(questions[active].answer);checkAnswer();checkAnswer()");
    g.node('#nextQuestion').onclick();
    if(i===2)assert.match(g.node('#challengeBody').innerHTML,/Juno.*Parcel Run/s);
  }
  assert.ok(g.run('paintUnlocked()&&friendship(locations[0])===5'));
  const reload=game(null,g.snapshot());
  assert.ok(reload.run('paintUnlocked()&&friendship(locations[0])===5'));
  reload.run('switchAge("7-8")');
  assert.ok(reload.run('!paintUnlocked()&&!friendship(locations[0])'));
});
test('reading and memory routes add energy without spending discovery IDs',()=>{
  const g=frostpine();
  g.run('state.power=0;Math.random=()=>0;villageQuestion(villageLessons[1]);advancePower(300000,null)');
  assert.equal(g.run('state.power'),20);
  g.node('#readClue').onclick();
  g.node('#stop0').onclick();g.node('#giveHint').onclick();
  assert.match(g.node('#hint').textContent,/pine/);
  for(let i=0;i<9;i++)g.node('#stop'+i).onclick();
  assert.ok(g.run('state.power===20&&state.solved.length===0&&friendship(villageLessons[1])===1'));
  g.run('recordHelp(villageLessons[1]);recordHelp(villageLessons[1])');
  g.node('#again').onclick();g.node('#parcelRun').onclick();
  g.node('#startRoute').onclick();
  for(const i of [0,1,2,5,4])g.node('#stop'+i).onclick();
  assert.equal(g.run('state.power'),40);
});

test('all discovery venues have a regular resident and an occasional guest',()=>{
  const g=game();
  const names=g.run(`[...locations,...boatIslands,...BEACH_DISCOVERIES,bajaQuestionHut,redlineSchool,
    ...villageLessons,specialistRequest(true),specialistRequest(false)].map(site=>resident(site)[0])`);
  assert.equal(names.length,32);
  assert.equal(new Set(names).size,names.length);
  g.run('state.friends={[locations[0].name]:3}');
  assert.equal(g.run('speaker(locations[0])[0]'),'Juno');
  g.run('recordHelp(locations[0])');
  assert.equal(g.run('speaker(locations[0])[0]'),'Pip');
});

test('a moving Frostpine driver can coast to a stop with an empty meter',()=>{
  const g=frostpine();
  g.run('villageRide("snowmobile");state.power=.01;snow.moving=true;advancePower(1000)');
  assert.ok(g.run('snow.ride==="snowmobile"&&state.power===0'));
  g.run('snow.moving=false;snow.sled.speed=.1;advancePower(40)');
  assert.equal(g.run('snow.ride'),'snowmobile');
  g.run('snow.sled.speed=0;advancePower(40)');
  assert.equal(g.run('snow.ride'),'skis');
});

test('a full five minutes of free travel restores two active minutes',()=>{
  const g=game();
  g.run('state.power=0;boating=true;advancePower(300000)');
  assert.equal(g.run('state.power'),20);
  g.run('fishingActive=true;advancePower(120000)');
  assert.ok(g.run('state.power===0&&boating&&!fishingActive'));
});

test('discovery misses follow the question across venues and reloads without reducing other payouts',()=>{
  const g=game();
  g.run('state.power=0;openQuestion(0);$("#answer").value="3";checkAnswer()');
  assert.match(g.node('#feedback').innerHTML,/10 energy.*2 crystals/);
  const h=game(null,g.snapshot());
  h.run('openQuestion(1);$("#answer").value="13";checkAnswer()');
  assert.ok(h.run('state.crystals===5&&state.power===20'));
  h.run('openQuestion(0,bajaQuestionHut);$("#answer").value="4";checkAnswer()');
  assert.match(h.node('#feedback').innerHTML,/no energy or crystals/);
  h.run('openQuestion(0);$("#answer").value="252";checkAnswer();checkAnswer()');
  assert.ok(h.run('state.crystals===5&&state.power===20&&state.solved.includes(0)'));
  assert.doesNotMatch(h.node('#challengeBody').innerHTML,/reward-gain/);
  const restored=game(null,h.snapshot());
  assert.ok(restored.run('state.earnedCrystals===5&&state.crystals===5&&state.power===20'));
  restored.run('openQuestion(0);$("#hintBtn").onclick();$("#answer").value="252";checkAnswer()');
  assert.ok(restored.run('state.crystals===5&&state.power===40'));
});
test('one miss reduces the animated and saved payout, including collection progress',()=>{
  const g=game();
  g.run('state.power=0;state.earnedCrystals=47;openQuestion(0);$("#answer").value="3";checkAnswer();$("#answer").value="252";checkAnswer()');
  assert.match(g.node('#challengeBody').innerHTML,/2 crystals collected/);
  assert.equal((g.node('#challengeBody').innerHTML.match(/class="reward-crystal"/g)||[]).length,2);
  assert.ok(g.run('state.power===10&&state.crystals===2&&state.earnedCrystals===49&&!earnedSquishies()'));
  const h=game(null,g.snapshot());
  assert.ok(h.run('state.earnedCrystals===49&&!earnedSquishies()'));
});
test('specialist misses survive reopening while the next lesson starts fresh',()=>{
  const g=game();
  g.run('state.power=0;showFlightLesson();$("#flightSchool").showModal();answerFlightLesson(2);$("#flightSchool").close()');
  const h=game(null,g.snapshot());
  h.run('showFlightLesson();$("#flightSchool").showModal();answerFlightLesson(1);answerFlightLesson(0)');
  assert.ok(h.run('state.power===0&&currentProfile().planeFuel===20'));
  h.run('showFlightLesson();answerFlightLesson(0)');
  assert.equal(h.run('state.power'),20);
});

test('Frostpine vehicles pass side pines down the middle of a jump in either direction',()=>{
  const g=frostpine();
  g.run(`const hill=snow.jumps[0];hill.right+=48;
    const sidePines=[{id:1,x:hill.left-36,y:hill.y-18,size:1.5},
      {id:2,x:hill.right+36,y:hill.y+18,size:1.5}];
    villageTrees=sidePines;
    const originalPines=JSON.stringify(sidePines);
    function passPines(ride,dir,raised){
      villageRide(ride);snow.raised=raised;snow.dx=dir;
      state.village={x:dir>0?hill.left-100:hill.right+100,y:hill.y};
      let jumped=false;
      for(let i=0;i<95;i++){
        if(snow.sled)advanceVillage(32,0,-1);
        else advanceVillage(32,dir,0);
        if(snow.sled?.air)jumped=true;
        if(dir>0?state.village.x>hill.right+65:state.village.x<hill.left-65)break;
      }
      return (dir>0?state.village.x>hill.right+65:state.village.x<hill.left-65)&&
        (!snow.sled||jumped)&&JSON.stringify(sidePines)===originalPines;
    }`);
  for(const dir of [-1,1]){
    assert.ok(g.run(`passPines('snowmobile',${dir},false)`));
    for(const raised of [false,true])assert.ok(g.run(`passPines('snowcat',${dir},${raised})`));
  }
  assert.ok(g.run('!villageWalkable(sidePines[0].x,sidePines[0].y,true)'));
  assert.ok(g.run('!villageWalkable(sidePines[1].x,sidePines[1].y,true)'));
});

test('Frostpine snowmobiles and snowcats topple lightposts and leave a safe crossing',()=>{
  for(const ride of ['snowmobile','snowcat'])for(const dir of [-1,1]){
    const g=frostpine();
    g.run(`const lamp=villageLamps.find(([x])=>x===207),[x,y]=lamp,dir=${dir};
      villageTrees=[];state.village={x:x-dir*60,y};
      villageRide('${ride}');snow.raised=!snow.sled&&dir<0;snow.dx=dir;snow.dy=0;
      function drive(){advanceVillage(16,snow.sled?0:dir,snow.sled?-1:0)}`);
    assert.ok(g.run('!villageWalkable(x,y)'));
    g.run(`for(let i=0;i<90&&!snow.fallenLamps.has(lamp);i++)drive();
      const hit=snow.fallenLamps.get(lamp);drawVillage()`);
    assert.ok(g.run('hit.dx===dir&&hit.age===0&&villageWalkable(x,y)'));
    g.run(`for(let i=0;i<90&&(state.village.x-x)*dir<30;i++)drive();
      advanceVillage(500,0,0);drawVillage()`);
    assert.ok(g.run('(state.village.x-x)*dir>=30&&snow.fallenLamps.get(lamp)===hit&&hit.age===500'));
    g.run("villageRide('skis');state.village={x,y};save()");
    const restored=game(null,g.snapshot());
    assert.ok(restored.run('state.village.x===207&&villageWalkable(207,604)'));
    g.run('state.village={...VILLAGE.landing};restoreVillage()');
    assert.ok(g.run('!snow.fallenLamps.size&&!villageWalkable(x,y)'));
  }
});

test('Frostpine road plows topple posts inside the blade width and spare near misses',()=>{
  const g=frostpine();
  g.run(`const lamp=villageLamps.find(([x])=>x===207);
    function plowBy(offset){
      const [x,y]=lamp,path=[[x-60,y+offset],[x+60,y+offset]];
      snow.plows=[{x:x-60,y:y+offset,path,next:1,cleared:[path[0]],stride:0}];
      advanceVillageWeather(1200);
    }
    plowBy(23)`);
  assert.ok(g.run('!snow.fallenLamps.has(lamp)'));
  g.run('plowBy(19)');
  assert.ok(g.run('snow.fallenLamps.get(lamp).dx===1'));
});

test('Frostpine chairlift, takeoff, exhaustion, trail records and safe reload',()=>{
  const g=frostpine();
  g.run('state.village={x:330,y:340};state.power=0;interact()');
  assert.ok(g.run('!snow.ski'));
  g.run('state.power=10;interact();advanceVillage(6000,0,0)');
  assert.ok(g.run('snow.ski.phase==="approach"&&!$("#summit").open'));
  g.run('advanceVillage(800,1,0);drawVillage();startSlope()');
  assert.ok(g.run('snow.ski.phase==="approach"&&snow.ski.time===0&&!$("#summit").open'));
  g.run('advanceVillage(800,0,0)');
  assert.ok(g.run('snow.ski.phase==="summit"&&$("#summit").open'));
  assert.ok(g.node('#skiTrail2').disabled);
  g.node('#skiTrail0').checked=false;
  g.node('#skiTrail2').checked=true;
  g.node('#skiStart').onclick();
  assert.ok(g.run('snow.ski.phase==="summit"'));
  g.node('#skiTrail2').checked=false;g.node('#skiTrail0').checked=true;
  g.node('#skiStart').onclick();
  g.run('keys.add(" ");advanceVillage(40,1,-1);keys.clear();advanceVillage(40,0,0);drawVillage()');
  assert.ok(g.run('snow.ski.y>0&&snow.ski.x>0'));
  g.run('state.power=.001;advanceSwimming(40)');
  assert.ok(g.run('state.power===0&&snow.ski.phase==="run"'));
  g.run('for(let i=0;i<3000&&snow.ski.phase==="run";i++)advanceVillage(40,0,-1)');
  assert.ok(g.run('skiRecord(0)&&state.crystals>0&&snow.ski.phase==="finish"'));
  g.node('#skiStart').onclick();
  assert.equal(g.run('snow.ski.phase'),'finish');
  g.run('state.power=10;$("#skiTrail0").checked=false;$("#skiTrail1").checked=true;startSlope();save()');
  assert.equal(g.run('snow.ski.level'),1);
  const restored=game(null,g.snapshot());
  assert.ok(restored.run('snow&&!snow.ski&&nearLift()&&skiRecord(0)'));
  g.run('leaveSlope()');
  assert.ok(g.run('!snow.ski&&nearLift()&&snow.ride==="skis"'));
});

test('Frostpine breakaway gates fold at contact and spring back independently of race penalties',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    function clipGate(z,offset,mode=0,y=0){
      const r=newSlope(0,mode,false,'run');
      Object.assign(r,{x:piste(r,z)+offset,z:z-.1,speed:16,y});
      advanceSlope(r,.02,0,0);
      return r;
    }
    const clip=clipGate(30,4.94),miss=clipGate(90,-6),clean=clipGate(30,0);
    const pennant=clipGate(60,-3.12,1);`);
  assert.ok(g.run('clip.gateHits.length===1&&clip.gateHits[0].side===1&&!clip.misses&&clip.speed===clean.speed&&!clip.fall'));
  assert.ok(g.run('miss.misses===1&&miss.gateHits[0].side===-1&&miss.gateHits[0].age<.02'));
  assert.ok(g.run('pennant.gateHits[0].jump&&pennant.gateHits[0].side===-1&&!pennant.misses'));
  assert.ok(g.run('!clean.gateHits.length&&!clipGate(30,5,0,3).gateHits.length&&!clipGate(30,5,2).gateHits.length'));
  assert.ok(g.run('gateBend(0)===0&&gateBend(.105)>1.4&&gateBend(.32)<0&&Math.abs(gateBend(1))<.01'));
  g.run('for(let i=0;i<6;i++)advanceSlope(pennant,.02,0,0);drawSlope(pennant)');
  assert.equal(g.run('pennant.gateHits.length'),1);
  g.run('for(let i=0;i<55;i++)advanceSlope(pennant,.02,0,0)');
  assert.equal(g.run('pennant.gateHits.length'),0);
});

test('Frostpine gate penalties apply once and other modes preserve race times',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const racer=snow.ski;
    Object.assign(racer,{z:29.95,x:piste(racer,30)+6});
    advanceVillage(40,0,0);advanceVillage(40,0,0)`);
  assert.ok(g.run('racer.misses===1&&Math.abs(racer.time-2.08)<.001'));
  g.run(`racer.z=499.99;advanceVillage(40,0,0);
    const record=skiRecord(0).time;
    $('#skiMode0').checked=false;$('#skiMode1').checked=true;startSlope();
    Object.assign(snow.ski,{z:59.95,x:piste(snow.ski,60)});
    advanceVillage(40,0,0)`);
  assert.ok(g.run('snow.ski.y>0'));
  g.run(`for(let i=0;i<50;i++)advanceVillage(40,i<27?1:0,0);
    snow.ski.z=499.99;advanceVillage(40,0,0)`);
  assert.ok(g.run('skiRecord(0).time===record&&skiRecord(0).score===snow.ski.score&&snow.ski.totals.tricks===100'));
  g.run(`$('#skiMode1').checked=false;$('#skiMode2').checked=true;$('#skiTrail0').checked=false;$('#skiTrail1').checked=true;startSlope();
    snow.ski.z=739.99;advanceVillage(40,0,0)`);
  assert.ok(g.run('skiRecord(1).time===null&&skiRecord(0).time===record'));
});

test('Frostpine slope pitch drives acceleration, powder clears and a fall slides before recovery',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const run=snow.ski;
    function glide(z){
      Object.assign(run,{x:piste(run,z),z,speed:10});
      advanceVillage(40,0,0);
      return run.speed;
    }`);
  assert.ok(g.run('glide(0)>glide(45)'));
  g.run('for(let i=0;i<15;i++)advanceVillage(25,1,0);drawSlope(run)');
  assert.ok(g.run('run.powder.length>20&&run.powder.length<=280'));
  g.run(`Object.assign(run,{y:.01,vy:-3,spin:Math.PI/2});
    const impact=run.x;advanceVillage(20,0,0);
    const stop=run.z;`);
  assert.ok(g.run('run.fall>1&&Math.abs(run.x-impact)<1&&run.powder.length>=155'));
  g.run('for(let i=0;i<20;i++)advanceVillage(25,0,0);drawSlope(run)');
  assert.ok(g.run('run.z>stop&&run.fall>0'));
  g.run('for(let i=0;i<47;i++)advanceVillage(25,0,0)');
  assert.ok(g.run('!run.fall&&Math.abs(run.x-piste(run,run.z))<1'));
  g.run('advancePowder(run,1)');
  assert.equal(g.run('run.powder.length'),0);
});

test('Frostpine spin coasts on release, extends for touchdown and carries rotation into a fall',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const skier=snow.ski;
    skier.charge=1;advanceVillage(20,0,0);
    for(let i=0;i<25;i++)advanceVillage(20,-1,0);
    const tuck=racerPose(skier),rate=skier.omega,angle=skier.spin;
    advanceVillage(20,0,0);drawSlope(skier);`);
  assert.ok(g.run('rate<skier.omega&&skier.omega<0&&skier.spin<angle'));
  assert.ok(g.run(`tuck.compact>.7&&tuck.legs.every(({hip,knee,ankle})=>
    Math.abs(Math.hypot(...skiAdd(knee,hip,-1))-.435)<1e-6&&
    Math.abs(Math.hypot(...skiAdd(knee,ankle,-1))-.435)<1e-6)`));
  g.run(`Object.assign(skier,{y:.04,vy:-6,spin:-1.6});
    const extension=racerPose(skier);advanceVillage(20,0,0);`);
  assert.ok(g.run('extension.compact<.02&&extension.legs[0].ankle[1]<tuck.legs[0].ankle[1]'));
  assert.ok(g.run('skier.fall>0&&skier.side===-1&&Math.sin(racerPose(skier).yaw)<-.9'));
  g.run('for(let i=0;i<85;i++)advanceVillage(20,0,0)');
  assert.ok(g.run('!skier.fall&&!skier.spin&&!skier.omega&&racerPose(skier).roll===0'));
});

test('Frostpine carves through a weight transfer and releases toward the fall line',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const skier=snow.ski;
    skier.speed=17;
    function steerFor(n,dx){for(let i=0;i<n;i++)advanceSlope(skier,.02,dx,0);}
    steerFor(6,1);
    const early=racerPose(skier);
    steerFor(18,1);
    const right=racerPose(skier),heading=skier.turn;
    const span=leg=>Math.hypot(...skiAdd(leg.ankle,leg.hip,-1));`);
  assert.ok(g.run('early.lean>.25&&early.yaw<.1&&heading>.35&&heading<.65'));
  assert.ok(g.run('right.pelvis[0]>.4&&right.head[0]>right.pelvis[0]&&span(right.legs[0])>span(right.legs[1])'));
  assert.ok(g.run('right.arms[1].wrist[1]<right.arms[0].wrist[1]'));
  g.run('const entry=skier.x;steerFor(12,-1)');
  assert.ok(g.run('skier.x>entry&&skier.turn>0&&racerPose(skier).lean<-.3'));
  g.run('steerFor(30,-1)');
  assert.ok(g.run('skier.turn<-.3&&racerPose(skier).head[0]<-.5'));
  g.run('steerFor(80,0)');
  assert.ok(g.run('!skier.fall&&Math.abs(skier.turn)<.05&&Math.abs(skier.bank)<.1'));
});

test('Frostpine edge pressure turns with distance travelled and preserves the takeoff tangent',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const run=snow.ski;
    function arc(speed,off=false){
      const r={...run,speed};
      for(let i=0;i<15;i++)carveSlope(r,.02,1,off);
      return r.turn;
    }`);
  assert.ok(g.run('arc(0)===0&&arc(4)<arc(16)&&arc(16,true)<arc(16)'));
  g.run(`run.speed=17;
    for(let i=0;i<16;i++)advanceSlope(run,.02,1,0);
    run.charge=.7;advanceSlope(run,.02,1,0);
    const launch=run.turn,bank=run.bank;
    for(let i=0;i<10;i++)advanceSlope(run,.02,-1,0);`);
  assert.ok(g.run('bank>.7&&run.bank<bank&&run.turn===launch&&run.spin<0&&run.y>0'));
});

test('Frostpine carves into deep powder on both sides and rejoins the piste without a boundary fall',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    function throughGlade(side){
      const r={...snow.ski,speed:17,x:side*12,tracks:[],powder:[]};
      let deep=false;
      for(let i=0;i<215;i++){
        advanceSlope(r,.02,i<38?side:-side,0);
        if(r.fall)return false;
        if(!deep&&powderDepth(r,r.x,r.z)===1){
          deep=true;drawSlope(r);
          if(r.speed<15)return false;
        }
        if(deep&&Math.abs(r.x-piste(r,r.z))<r.run.width)return true;
      }
      return false;
    }`);
  assert.ok(g.run('throughGlade(-1)'));
  assert.ok(g.run('throughGlade(1)'));
});

test('Frostpine tree hits animate without changing speed or steering while cabins cause falls',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski,trees=[];
    forestRow(r,24,0,60,(x,size,cabin)=>{if(!cabin)trees.push(x)});
    const tree=trees.find(x=>Math.abs(x-piste(r,24))>25);
    Object.assign(r,{x:tree,z:23.4,speed:12});
    const control={...r,tracks:[],powder:[],treeHit:{x:tree,z:24,age:0}};
    advanceSlope(control,.04,0,0);
    advanceSlope(r,.04,0,0);`);
  assert.ok(g.run('!r.fall&&r.treeHit.x===tree&&r.powder.some(p=>p.y>3)'));
  g.run('const contact=r.z;advanceSlope(r,.04,1,0);advanceSlope(control,.04,1,0);drawSlope(r)');
  assert.ok(g.run('r.z>contact&&r.speed===control.speed&&r.z===control.z&&r.x===control.x&&r.turn===control.turn&&!r.fall'));
  g.run('for(let i=0;i<95;i++)advanceSlope(r,.02,0,0)');
  assert.ok(g.run('!r.treeHit&&!r.fall&&r.z>contact&&Math.abs(r.x-piste(r,r.z))>r.run.width'));
  assert.ok(g.run(`r.x=piste(r,39)+r.run.width+7;r.z=38.2;advanceSlope(r,.04,0,0);r.fall>0&&r.obstacle.cabin`));
});

test('Frostpine sustained grades carry speed in powder while tucking and braking remain effective',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    // Isolate snow resistance from obstacles and ramps on a straight glide.
    forestHit=()=>null;
    function glideSpeed(level,depth,dy){
      const r={...snow.ski,level,run:skiRuns[level],speed:17,tracks:[],powder:[]};
      let total=0;
      for(let i=0;i<500;i++){
        r.x=piste(r,r.z)+r.run.width+(depth?10:-1);
        advanceSlope(r,.02,0,dy);
        total+=r.speed;
      }
      return total/500;
    }
    const speeds=skiRuns.map((_,i)=>glideSpeed(i,true,0));`);
  assert.ok(g.run('speeds[0]>14&&speeds[0]<speeds[1]&&speeds[1]<speeds[2]'));
  assert.ok(g.run('speeds.every((v,i)=>glideSpeed(i,false,0)>v&&glideSpeed(i,true,-1)>v&&glideSpeed(i,true,1)<4)'));
});

test('Frostpine snow jumps rise smoothly and taper the takeoff at the shoulders',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const run=snow.ski,center=piste(run,60);
    function jumpAt(offset){
      const r={...run,z:59.95,x:center+offset,speed:15,tracks:[],powder:[]};
      advanceSlope(r,.02,0,0);
      return r.vy;
    }`);
  assert.ok(g.run('skiRampHeight(run,center,55)===0&&skiRampHeight(run,center,57.5)===.25&&skiRampHeight(run,center,60)===1'));
  assert.ok(g.run('jumpAt(0)>jumpAt(2.55)&&jumpAt(-2.55)>0&&jumpAt(3.1)===0'));
});

test('Frostpine Raven Ridge mixes open-sided forest drops with full-width cliffs',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    function rideCliff(c,mode){
      const r=newSlope(2,mode,false,'run');
      Object.assign(r,{x:c.x,z:c.z-19,speed:16});
      const top=cliffElevation(r,c.z-.01,c.x);
      if(cliffElevation(r,c.z,c.x)!==top-c.h||cliffElevation(r,c.z+60,0)!==top-c.h)return false;
      if(cliffElevation(newSlope(1,mode,false,'run'),c.z,c.x)!==0)return false;
      for(const x of [-120,piste(r,c.z),120]){
        const skier=newSlope(2,mode,false,'run');
        Object.assign(skier,{x,z:c.z-.05,speed:16});
        advanceSlope(skier,.02,0,0);
        if(c.full||x*Math.sign(c.x)>31){
          if(!skier.cliffJump||Math.abs(skier.y-c.h)>.01||skier.vy>=0)return false;
        }else if(skier.cliffJump||skier.y||cliffElevation(r,c.z,x)!==top)return false;
      }
      for(let i=0;i<100&&r.z<c.z;i++){
        if(r.y||skiRampHeight(r,r.x,r.z)||cliffElevation(r,r.z,r.x)!==top)return false;
        advanceSlope(r,.02,0,0);
      }
      if(!r.cliffJump||Math.abs(r.y-c.h)>.01||r.vy>=0||r.treeHit||r.fall)return false;
      for(let i=0;i<150&&r.y;i++)advanceSlope(r,.02,0,0);
      return !r.y&&!r.fall&&!r.treeHit&&r.score>0&&r.lastTrick==='Cliff drop';
    }`);
  assert.ok(g.run('ravenCliffs.some(c=>c.full)&&ravenCliffs.some(c=>!c.full)'));
  assert.ok(g.run('ravenCliffs.every(c=>[0,1,2].every(mode=>rideCliff(c,mode)))'));
});

test('Frostpine aerial keys combine a grab with each rotation and score only clean landings',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski;
    function press(key,repeat=false){villageKey({preventDefault(){},repeat},key)}
    function trick(key,bad){
      const before=r.score;
      Object.assign(r,{x:0,z:0,y:1,vy:6,launch:0,speed:6});
      press(' ',true);if(r.grab)throw Error('Repeated Space triggered a grab');
      press(' ');press(key);
      for(let i=0;i<17;i++)advanceVillage(20,0,0);
      const pose=racerPose(r);
      drawSlope(r);
      if(bad)r.spin=Math.PI/2;
      while(r.y)advanceVillage(20,0,0);
      return [pose.flip,pose.roll,r.score-before];
    }`);
  for(const key of ['f','b','r']){
    const [flip,roll,points]=g.run(`trick('${key}',false)`);
    assert.ok(key==='f'?flip>1:key==='b'?flip< -1:roll>1);
    assert.equal(points,550);
    assert.ok(g.run('!r.grab&&!r.flip&&!r.roll&&!r.trickBonus&&!keys.has(" ")'));
  }
  assert.equal(g.run('trick("f",true)[2]'),0);
});

test('Frostpine banks landed points immediately without granting trail completion',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski;
    Object.assign(r,{jumpPeak:2,y:.01,vy:-5.804,spin:Math.PI*2,launch:0});
    advanceVillage(20,0,0);drawSlope(r)`);
  assert.ok(g.run('r.totals.height===80&&r.totals.tricks===100&&r.totals.landing===200'));
  assert.equal(g.node('#skiScore').textContent,'380');
  assert.equal(g.node('#skiBest').textContent,'380');
  assert.equal(g.node('#skiTrick').textContent,'360°');
  assert.ok(game(null,g.snapshot()).run('skiBest(0)===380&&!skiRecord(0)&&!skiBest(1)'));
  g.run('Object.assign(r,{y:.01,vy:-2,spin:Math.PI/2});advanceVillage(20,0,0);drawSlope(r)');
  assert.ok(g.run('r.fall&&r.score===380'));
  assert.equal(g.node('#skiBonus').textContent,'NO POINTS');
});

test('Frostpine half turns switch stance without reversing travel and reduce steering',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski;
    function land(angle){
      Object.assign(r,{spin:angle,y:.01,vy:-2,launch:0});
      advanceVillage(20,0,0);
    }
    function steer(backwards){
      const rider={...r,speed:16,backwards};
      for(let i=0;i<75;i++)carveSlope(rider,.02,1,0);
      return rider.turn;
    }
    land(Math.PI);`);
  assert.ok(g.run('r.backwards&&!r.fall&&r.totals.tricks===50&&r.score===282&&Math.cos(racerPose(r).yaw)<-.99'));
  assert.ok(g.run('steer(true)>0&&steer(true)<steer(false)*.7'));
  assert.ok(g.run('const z=r.z;advanceVillage(40,1,0);r.z>z&&r.x>0'));
  assert.ok(g.run('land(2*Math.PI);r.backwards&&!r.fall'));
  assert.ok(g.run('land(-Math.PI);!r.backwards&&!r.fall'));
  assert.ok(g.run('land(Math.PI/2);r.fall>0'));
});

test('Frostpine chairs follow both bullwheels and wrap continuously onto the uphill cable',()=>{
  const g=frostpine();
  assert.ok(g.run(`[0,1].every(t=>{
    const start=t?1:2+liftTurn;
    const side=t?1:-1;
    function matches(s,d){
      const {x,y}=liftPath(s);
      const [u,v]=liftPoint(t,d);
      return Math.hypot(x-u,y-v)<.001;
    }
    const middle=liftPath(start+liftTurn/2);
    const [,center]=liftPoint(t,0);
    return matches(start-.000001,side)&&matches(start+.000001,side)
      &&matches(start+liftTurn-.000001,-side)&&matches(start+liftTurn+.000001,-side)
      &&Math.abs(Math.cos(middle.heading))<.00001&&side*(center-middle.y)>10;
  })`));
  // The seat opening follows travel on both spans and around each wheel.
  assert.ok(g.run(`Array.from({length:120},(_,i)=>(i+.5)*liftLoop/120).every(s=>{
    const a=liftPath(s),b=liftPath(s+.00001);
    return (b.x-a.x)*Math.sin(a.heading)+(b.y-a.y)*Math.cos(a.heading)>0;
  })`));
  g.run(`state.village={x:330,y:340};snow.liftProgress=.99;advanceVillage(120,0,0);drawVillage()`);
  assert.ok(g.run('snow.liftProgress>1&&liftPath(snow.liftProgress).heading>Math.PI'));
});

test('Frostpine lift carries one rider behind the station and tower supports',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};snow.liftProgress=.71;interact();
    const chairs=[];
    const paintChair=liftChair,paintTower=liftTower,paintChalet=snowChalet;
    liftChair=(chair,occupied)=>{chairs.push({...chair,occupied});paintChair(chair,occupied)};
    liftTower=t=>{chairs.push({tower:t});paintTower(t)};
    snowChalet=site=>{if(site.kind==='slope')chairs.push({station:true});paintChalet(site)};
    function liftFrame(ms){
      if(ms)advanceVillage(ms,0,0);
      chairs.length=0;
      drawVillage();
      return chairs.findIndex(c=>c.occupied);
    }`);
  for(const [ms,tower] of [[0,0],[600,0],[300,0],[2280,.5],[540,.5],[240,.5],[1680,1]]){
    const rider=g.run('liftFrame('+ms+')');
    assert.equal(g.run('chairs.filter(c=>c.occupied).length'),1);
    assert.ok(g.run('chairs.some(c=>c.occupied&&c.heading===Math.PI&&c.t===snow.ski.lift)'));
    assert.ok(g.run('liftPoint(snow.ski.lift)[1]-liftCablePoint(snow.ski.lift)[1]>=12'));
    assert.ok(rider<g.run('chairs.findIndex(c=>c.tower==='+tower+')'));
    if(tower===0)assert.ok(rider<g.run('chairs.findIndex(c=>c.station)'));
  }
  assert.ok(g.run('Math.abs(camera.x+snow.view.viewWidth/2-liftPoint(snow.ski.lift)[0])<.01'));
});

test('Frostpine stacks a flip, roll, grab and steering spin with separate timing and landing credit',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski;
    function press(key){villageKey({preventDefault(){}},key)}
    Object.assign(r,{y:1,vy:7,launch:0});
    press('b');
    for(let i=0;i<6;i++)advanceVillage(20,1,0);
    press('r');press(' ');press('f');
    for(let i=0;i<12;i++)advanceVillage(20,1,0);
    const combo=racerPose(r);drawSlope(r);`);
  assert.ok(g.run('r.flip.key==="b"&&r.flip.age>r.roll.age&&r.grab&&combo.flip<0&&combo.roll>1&&r.spin>0'));
  assert.equal(g.run('r.trickLabel'),'Back flip + Roll + Grab');
  g.run('for(let i=0;i<27;i++)advanceVillage(20,i<8?1:0,0)');
  assert.ok(g.run('!r.flip&&!r.grab&&r.roll&&r.trickBonus===250&&r.score===0'));
  g.run('while(r.y)advanceVillage(20,0,0)');
  assert.ok(g.run('r.backwards&&!r.fall&&r.totals.tricks===450&&r.score===450+r.totals.height+r.totals.landing&&!r.trickBonus&&!r.roll&&!r.trickLabel'));
});

test('Frostpine wipeouts carry momentum, dig into powder and recover upright',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    function slideAt(speed,x,side){
      const r={...newSlope(0,0,false,'run'),speed,x,turn:side*.2,settle:side*Math.PI/2};
      startSkiFall(r,null,5);
      for(let i=0;i<15;i++)advanceSlope(r,.02,0,0);
      const impact=racerPose(r);
      for(let i=0;i<35;i++)advanceSlope(r,.02,0,0);
      const distance=r.z,marks=r.slide.marks.length;
      for(let i=0;i<35;i++)advanceSlope(r,.02,0,0);
      return {distance,marks,roll:impact.roll,ready:!r.fall&&!r.slide&&r.speed>0&&racerPose(r).roll===0};
    }
    const fast=slideAt(18,0,1),slow=slideAt(8,0,-1),deep=slideAt(18,50,1);`);
  assert.ok(g.run('fast.distance>slow.distance&&fast.distance>deep.distance&&fast.marks>slow.marks'));
  assert.ok(g.run('fast.roll>1&&slow.roll< -1&&fast.ready&&slow.ready&&deep.ready'));
});

test('Frostpine skier shadows meet the snow, including the curved takeoff',()=>{
  const g=frostpine();
  g.run(`state.village={x:330,y:340};interact();advanceVillage(6000,0,0);advanceVillage(1600,0,0);startSlope();
    const r=snow.ski,center=piste(r,60);
    const base=skiShadowPoint(r,center,.25,57.5);
    const [x,z,h]=skiShadowPoint(r,center,1,58);
    const high=skiShadowPoint(r,center,5,59);`);
  assert.ok(g.run('base[0]===center&&base[1]===57.5&&base[2]===.25'));
  assert.ok(g.run('x<center&&z>58&&Math.abs(h-skiRampHeight(r,x,z))<.01'));
  assert.ok(g.run('high[0]<x&&high[1]>60&&high[2]===0'));
});
