// Sites are resolved lazily because the classic scripts share app.js bindings.
const islandHosts=[
  ['Pip','🐰','I’m getting the cottage ready for company.'],
  ['Reed','🦆','My pond ferry leaves at sundown.'],
  ['Clover','🐝','The garden crew is here for planting day.'],
  ['Fern','🦊','I’m marking a path through the woods.'],
  ['Onyx','🦇','We’re lighting the deepest tunnel tonight.'],
  ['Pearl','🦪','Our new ship exhibit opens today.'],
  ['Chip','🐹','The lunch crowd is here already!'],
  ['Bubbles','🐠','It’s feeding time in the big tank.'],
  ['Axel','🦎','The quad team is waiting in the pits.'],
  ['Dash','🐆','We’ve got one lap before the bikes come in.'],
  ['Skye','🦅','I’m getting the floatplane ready.'],
  ['Nova','🦉','The launch crew needs a hand.']
];
const winterHosts=[
  ['Lumi','🐇','I’m fitting skis for the morning group.'],
  ['Maple','🐻','The cocoa line goes all the way outside!'],
  ['Puck','🐧','My team takes the ice in a minute.'],
  ['Scout','🐐','I’m opening the summit trail.'],
  ['Skip','🦭','We’re getting the ice ready for curling.'],
  ['Lyra','🦉','The stars will be out soon.'],
  ['Page','🐿️','The book sled just arrived.'],
  ['Flurry','🐺','I’m getting ready for the next snowfall.'],
  ['Tuck','🦌','The village needs a courier.']
];
const portNames='Sunny Reef Moss Sol Tango Dot Luna Bao Ash Dawn Shelly Finn'.split(' ');
function resident(site){
  const winter=villageLessons.findIndex(s=>s.name===site.name);
  if(winter>=0)return winterHosts[winter];
  if(site.name==='Frostpine Village')return winterHosts.at(-1);
  const port=boatIslands.findIndex(s=>s.name===site.name);
  if(port>=0)return [portNames[port],['🐬','🦀','🐢','🐙'][port%4],'The supply boat just pulled in at '+site.name+'.'];
  const index=[...locations,...BEACH_DISCOVERIES,bajaQuestionHut,redlineSchool,{name:'Flight School'},{name:'Space Museum'}].findIndex(s=>s.name===site.name);
  return islandHosts[index]??islandHosts[0];
}
function friendship(site){return state.friends?.[site.name]||0;}
function paintUnlocked(){return Object.values(state.friends??{}).some(n=>n>=5);}
function drawFriendFlag(site){
  if(!friendship(site))return;
  const x=site.x+19,y=site.y+6;
  rect(x,y-21,2,21,'#694534');
  rect(x+2,y-21,11,8,friendship(site)>=5?'#ffbc26':'#dc4260');
  rect(x+6,y-20,3,6,'#fff8cd');rect(x+4,y-18,7,2,'#fff8cd');
}
function speaker(site){
  return friendship(site)%4===3?['Juno','🦝','I’m visiting '+resident(site)[0]+' on my mail route.']:resident(site);
}
function chat(site,line){
  const [name,face]=speaker(site),n=friendship(site);
  return `<div class="neighbor ${snow?'winter':''}"><span aria-hidden="true">${face}</span><div><strong>${name}</strong> · ${name==='Juno'?'Visiting courier':n>=5?'Best friends':n?'Friends':'Neighbor'}<p>${line}</p></div></div>`;
}
function recordHelp(site){
  state.friends??={};
  const n=state.friends[site.name]=friendship(site)+1;
  if(n===2)return snow?'I learned to ski with a mailbag on my back. One more favor and I’ll teach you Parcel Run.':'My first job was delivering island mail by canoe. One more favor and I’ll teach you Parcel Run.';
  return [null,'I put up a friendship flag for us!',null,'Parcel Run is ready! Try it on your next visit.','One more favor for a new paint job!','Gold flag! Your quad, dirt bike and snowmobile now have turquoise trim.'][n]??'Thanks for coming back, friend!';
}
function adaptSkill(skill,success){
  state.practice??={};
  const old=state.practice[skill]||0;
  state.practice[skill]=Math.max(-2,Math.min(3,old+(success?1:-2)));
}
function selectRequest(site,skip){
  const pool=site.ids.filter(i=>i!==skip),available=pool.filter(i=>!state.solved.includes(i));
  const ids=available.length?available:pool;
  if(!ids.length)return site.ids[0];
  const skill=questions[ids[0]].skill,level=state.practice?.[skill]||0;
  // Stay inside the selected age bank. Favor shorter, smaller-number
  // examples after difficulty and more complex examples after fluent work.
  if(level<0||level>=2){
    const weight=i=>questions[i].q.length+10*(questions[i].q.match(/\d/g)||[]).length;
    return ids.filter(i=>questions[i].skill===skill).sort((a,b)=>Math.sign(level)*(weight(b)-weight(a)))[0];
  }
  return available.length?ids[0]:ids[friendship(site)%ids.length];
}
// Keep misses with the task, even when a child visits another hut or reloads.
function taskReward(key){
  const misses=state.answerMisses?.[key]??0;
  const energy=POWER_PER_ANSWER*(2-misses)/2;
  const crystals=[5,2,0][misses];
  return {misses,energy,crystals};
}
function missTask(key,skill){
  const {misses}=taskReward(key);
  if(!misses&&skill)adaptSkill(skill,false);
  state.answerMisses??={};
  state.answerMisses[key]=Math.min(2,misses+1);
  save();
}
function completeTask(key,skill){
  const reward=taskReward(key);
  if(!reward.misses&&skill)adaptSkill(skill,true);
  if(state.answerMisses)delete state.answerMisses[key];
  restorePower(reward.energy);
  return reward;
}
function retryMessage(key,crystalEligible=false){
  const {energy,crystals}=taskReward(key);
  if(!energy)return 'Keep practicing! This round earns no energy or crystals.';
  return `Still available · +${energy} energy${crystalEligible?' · +'+crystals+' crystals':''}`;
}
function energyResult(energy){
  return energy?`+${energy} energy · up to 100`:'Practice complete · no energy earned';
}
function offerRequest(site,skip){
  activeDiscoverySite=site;
  active=selectRequest(site,skip);
  answerComplete=false;
  const n=friendship(site),q=site.lesson?{skill:site.lesson}:questions[active],host=speaker(site);
  const dialog=$('#challenge');
  dialog.onkeydown=null;
  $('#challengeCategory').textContent=site.name+' / '+q.skill;
  $('#challengeBody').innerHTML=`<h2 id="challengeTitle">${n?'Welcome back!':'Meet '+host[0]}</h2>
    ${chat(site,host[2]+' '+(site.lesson?'Can you help with the '+site.lesson.toLowerCase()+'?':jobFor(q,site)?.[4]??'I’m stuck on a puzzle. Want to solve it together?'))}
    <div class="errands"><button class="primary" id="acceptTask">Accept · ${q.skill}</button>
    <button id="readClue">Follow a written clue</button>
    ${n>=3?'<button id="parcelRun">Play Parcel Run</button>':''}
    <button id="skipTask">Maybe later</button></div>
    <p class="practice-note">♥ ${n} favors for ${resident(site)[0]} · Up to 20 energy per favor</p>`;
  $('#acceptTask').onclick=site.start??(()=>openQuestion(active,site));
  $('#skipTask').onclick=()=>dialog.close();
  $('#readClue').onclick=()=>routeGame(site,false);
  if(n>=3)$('#parcelRun').onclick=()=>routeGame(site,true);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;$('#acceptTask').focus();
}
function tryAnother(site){
  offerRequest(site,active);
}
function retryChoices(site,message,hint,alternate=()=>tryAnother(site)){
  $('#feedback').innerHTML=`${message}<div class="errands"><button id="giveHint">Hint</button><button id="differentTask">Different task</button><button id="later">Maybe later</button></div>`;
  $('#giveHint').onclick=hint;
  $('#differentTask').onclick=alternate;
  $('#later').onclick=()=>$('#challenge').close();
}
function routeGame(site,memory){
  const skill=memory?'Parcel Run':'Reading clues';
  const key=memory?"parcel":"clue";
  const level=Math.max(1,Math.min(5,AGE_LEVELS.indexOf(ageLevel)+1+(state.practice?.[skill]||0)));
  const icons=snow?['🌲','🏠','⛸️','🛷','☕','⛷️','📚','🔭','🏒']:['🌴','🏡','⚓','⛵','🌻','🐚','🗼','🌋','🏖️'];
  const names=snow?['pine','lodge','skate','sled','cocoa','skier','books','telescope','hockey stick']:['palm','cottage','anchor','boat','flower','shell','tower','volcano','beach'];
  const path=[Math.floor(Math.random()*9)],instructions=[];
  for(let i=0;i<level;i++){
    const at=path.at(-1);
    const moves=[[1,'right',at%3<2],[-1,'left',at%3>0],[3,'down',at<6],[-3,'up',at>2]]
      .filter(([d,,ok])=>ok&&at+d!==path.at(-2)&&at+d!==path[0]);
    const [d,word]=moves[Math.floor(Math.random()*moves.length)];
    path.push(at+d);instructions.push(word);
  }
  let step=0;
  const clue=memory?'Remember my delivery order. Tap each stop in order once the list disappears.':
    'Start at the '+names[path[0]]+'. Go one square '+instructions.join(', then one square ')+'. Where did I leave my parcel?';
  $('#challengeCategory').textContent=site.name+' / '+skill;
  $('#challengeBody').innerHTML=`<h2 id="challengeTitle">${skill}</h2>${chat(site,clue)}
    <p id="routeNote" role="status"></p><div class="route-grid">${icons.map((icon,i)=>`<button id="stop${i}" aria-label="${names[i]}">${icon}</button>`).join('')}</div>
    <button id="startRoute" class="primary">Ready!</button><div id="feedback"></div><div id="hint"></div>`;
  const note=$('#routeNote'),list=path.map(i=>names[i]).join(' → ');
  note.textContent=memory?list:'Choose the hiding place.';
  $('#startRoute').hidden=!memory;
  $('#startRoute').onclick=()=>{
    $('#startRoute').hidden=true;note.textContent='First delivery?';
    icons.forEach((_,i)=>$('#stop'+i).disabled=false);
  };
  icons.forEach((_,i)=>{
    const tile=$('#stop'+i);tile.disabled=memory;
    tile.onclick=()=>{
      if(answerComplete)return;
      if(i!==(memory?path[step]:path.at(-1))){
        missTask(key,skill);note.textContent='Try another stop, or ask me for a hint.';
        retryChoices(site,retryMessage(key),()=>$('#hint').textContent=list);return;
      }
      if(memory&&++step<path.length){note.textContent='Delivered '+step+' of '+path.length+'. Next stop?';return;}
      answerComplete=true;
      const {energy}=completeTask(key,skill);
      const thanks=chat(site,'You found the route! '+list+'.');
      const reward=recordHelp(site);update();chime();
      $('#challengeBody').innerHTML=`<h2 id="challengeTitle">Parcel delivered!</h2>${thanks}<p>${reward}</p><p>${energyResult(energy)}</p><div class="errands"><button id="again">Another request</button><button class="primary" id="doneRoute">Keep exploring</button></div>`;
      $('#again').onclick=()=>offerRequest(site);
      $('#doneRoute').onclick=()=>$('#challenge').close();$('#doneRoute').focus();
    };
  });
  $('#challenge').scrollTop=0;$(memory?'#startRoute':'#stop0').focus();
}

// A manifest can represent any nonnegative whole or hundredth value.
// Keep the original tools and text entry for exact fractions and pairs.
function jobFor(q,site){
  if(!Number.isFinite(q.answer)||q.answer<0||q.answer>9999||Math.abs(q.answer*100-Math.round(q.answer*100))>1e-7)return null;
  if(/money|price|coin|dollar/i.test(q.skill)||q.q.includes('$'))return ['🪙','Make change','coins','Pay','Can you help me count out the change?'];
  if(/length|area|volume|measure|perimeter|angle/i.test(q.skill))return ['🪵','Repair the steps','planks','Fit','The steps need fixing. Can you crack the lumber order code?'];
  return [
    ['📦',snow?'Pack the sled':'Load the boat','supplies','Load','A puzzle tells us how much to pack. Help me load up?'],
    null,
    ['🔩','Fix the engine','parts','Fit','I need a code to open my engine kit. Can you solve it?'],
    ['🛍️','Fill the order','items','Pack','The shop sent a puzzle order. Can you pack it?']
  ][friendship(site)%4];
}
function jobControls(job,q){
  if(!job)return '';
  const smallest=Number.isInteger(q.answer)?1:.01;
  const units=[1000,100,10,1,.1,.01].filter(x=>x>=smallest&&x<=Math.max(10,q.answer*2));
  return `<div class="manifest"><strong>${job[0]} ${job[1]}</strong><p>Use the puzzle answer as the total for ${job[2]}.</p>
    <output id="loadTotal">0</output><div class="errands">${units.map(u=>`<button id="unit${Math.round(u*100)}">${job[3]} ${u}</button>`).join('')}<button id="undoUnit">Undo</button><button id="clearUnits">Clear</button></div></div>`;
}
function wireJob(){
  const history=[];
  function load(n){
    const value=Math.round(n*100)/100;
    setAnswer(value);$('#loadTotal').textContent=value;
  }
  for(const u of [1000,100,10,1,.1,.01]){
    const button=$('#unit'+Math.round(u*100));
    if(button)button.onclick=()=>{
      const before=Number($('#answer').value)||0;
      history.push(before);load(before+u);
    };
  }
  $('#undoUnit').onclick=()=>load(history.pop()??0);
  $('#clearUnits').onclick=()=>{history.length=0;load(0);};
  $('#answer').oninput=()=>$('#loadTotal').textContent=$('#answer').value||'0';
}

function specialistRequest(flight){
  const site=flight?{...FLIGHT_SCHOOL,name:'Flight School'}:{...SPACE_MUSEUM,name:'Space Museum'};
  return {...site,ids:[0],lesson:flight?'Flight check':'Launch check',start(){
    $('#challenge').close();
    if(flight){showFlightLesson();$('#flightSchool').showModal();}
    else{renderSpaceQuestion();$('#spaceMuseum').showModal();}
  }};
}
function specialistRetry(flight){
  const prefix=flight?'flight':'space',site=specialistRequest(flight);
  const correct=flight?(3-(flightLesson.index*2+1)%3)%3:(3-museumQuestion%3)%3;
  const key=flight?'flight':'space';
  missTask(key);
  const box=$('#'+prefix+'Feedback');
  box.innerHTML=`${retryMessage(key)}<div class="errands"><button id="narrow">Hint</button><button id="swap">Different task</button><button id="returnLater">Maybe later</button></div>`;
  const close=()=>$(flight?'#flightSchool':'#spaceMuseum').close();
  $('#narrow').onclick=()=>{$('#'+prefix+(flight?'Choice':'Answer')+((correct+1)%3)).disabled=true;};
  $('#swap').onclick=()=>{close();offerRequest(site);routeGame(site,false);};
  $('#returnLater').onclick=close;
}

function replyChoices(q){
  if(!Number.isFinite(q.answer)||Math.abs(q.answer*100-Math.round(q.answer*100))>1e-7)return '';
  const step=Number.isInteger(q.answer)?1:.1;
  const values=[q.answer,q.answer+step,q.answer>=step?q.answer-step:q.answer+step*2];
  const offset=Math.floor(Math.random()*3);
  return '<div class="errands">'+values.map((_,i)=>{
    const value=Math.round(values[(i+offset)%3]*100)/100;
    return `<button type="button" data-reply="${value}">I think it’s ${value}</button>`;
  }).join('')+'</div>';
}
