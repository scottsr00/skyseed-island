'use strict';
const $=s=>document.querySelector(s), QUESTION_COUNT=200;
const MAIN_DOCK={x:232,y:285},FISHING_DOCK={x:106,y:222},BOAT_MOORING={x:FISHING_DOCK.x-25,y:FISHING_DOCK.y+36};
// Parallel berths may sit farther out to clear wide hulls and narrow shorelines.
const DOCK_BOARD_REACH=120, BOAT_SHORE_REACH=56;
const JETSKI_DOCK={x:805,y:510},JETSKI_MOORING={x:827,y:537},JETSKI_COST=150;
const SPEEDBOAT_DOCK={x:318,y:256},SPEEDBOAT_MOORING={x:345,y:271},SPEEDBOAT_UNLOCK_CRYSTALS=100;
const WORLD={left:-2952,right:4728,width:7680,height:1800,viewWidth:480,viewHeight:300};
const {bajaLand,bajaCoast,bajaQuestionHut}=makeBajaSites(WORLD.left);
// The fishing grounds stay fixed relative to the islands as the ocean expands.
const DEEP_WATER={west:-776,east:3832};
const POWER_ENABLED=true,POWER_MAX=100,POWER_PER_ANSWER=20,ENERGY_BASE_SECONDS=600;
const RECHARGE_SECONDS=300;
const defaults={patrolBest:0,spaceQuestionIndex:0,flightIndex:0,parkedPlane:null,surfRental:false,surfBest:0,wakeboardBest:0,beachPass:false,speedboat:false,jetski:false,windsurfer:false,wakeboard:false,waterskis:false,power:POWER_MAX,boatIsland:null,boatIslandsVisited:[],parkedBoat:null,crystals:0,earnedCrystals:0,solved:[],upgrades:[],x:230,y:176,sound:false,ferryTicket:false,ferryRemaining:0,ferryAboard:false,travelRules:2,bait:0,fishingLure:false,sponsorshipAnnounced:false,catches:{},tradingTickets:0,squishyInventory:null,squishyClaims:0};
const FERRY_PRICE=25,FERRY_RIDE_DURATION=5*60*1000,FUEL_TANK_DURATION=5*60*1000;
const FISH_IDS=['bass','salmon','catfish','snook','redfish','trout','tarpon','wahoo','kingfish','tuna','octopus','shark'];
const normalizeCounts=counts=>Object.fromEntries(Object.entries(counts||{}).filter(([id,n])=>[...FISH_IDS,'barracuda','stingray','marlin'].includes(id)&&Number.isFinite(n)&&n>0).map(([id,n])=>[id,Math.floor(n)]));
const clampFuel=n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):100;
const PROFILE_KEY='skyseed-profiles-v1';
const AGE_LEVELS=['5-6','7-8','9-10','11-12'];
// Retired younger levels retain their saves, but profiles now start at ages 9–10 or above.
const normalizeAge=age=>age==='5-6'||age==='7-8'?'9-10':AGE_LEVELS.includes(age)?age:'11-12';
let ageLevel='11-12',storageOK=true,profiles=[],profileId='legacy';
try{
ageLevel=normalizeAge(localStorage.getItem('skyseed-age'));
const stored=JSON.parse(localStorage.getItem(PROFILE_KEY));
if(stored&&Array.isArray(stored.profiles)){
const ids=new Set();profiles=stored.profiles.filter(p=>p&&typeof p.id==='string'&&/^(legacy|p[0-9]+)$/.test(p.id)&&!ids.has(p.id)&&ids.add(p.id)&&typeof p.name==='string'&&p.name.trim()).map(p=>({id:p.id,name:p.name.trim().slice(0,24),character:p.character==='girl'?'girl':'boy',villagePass:p.villagePass===true,skis:normalizeSkis(p.skis),plowedTrees:p.plowedTrees,jumpShapes:normalizeJumpShapes(p.jumpShapes),quad:p.quad===true,dirtBike:p.dirtBike===true,yachtPass:p.yachtPass===true,planeFuel:p.planeFuel,rocketPass:p.rocketPass===true,rocketFuel:Number.isSafeInteger(p.rocketFuel)?Math.max(0,Math.min(999,p.rocketFuel)):0,fuel:p.fuel?{fishing:clampFuel(p.fuel.fishing),speedboat:clampFuel(p.fuel.speedboat),jetski:clampFuel(p.fuel.jetski)}:undefined,reserveGas:Math.max(0,Number(p.reserveGas)||0),lifetimeCatches:p.lifetimeCatches?normalizeCounts(p.lifetimeCatches):undefined,beachPass:p.beachPass===true||p.anchor===true,speedboat:p.speedboat===true,jetski:p.jetski===true,power:Number.isFinite(p.power)?Math.max(0,Math.min(POWER_MAX,p.power)):undefined,age:normalizeAge(p.age)}));
if(profiles.length){profileId=profiles.some(p=>p.id===stored.active)?stored.active:profiles[0].id;ageLevel=profiles.find(p=>p.id===profileId).age;}
}
}catch{storageOK=false;}
if(!profiles.length)profiles=[{id:'legacy',name:'Explorer',character:'boy',age:ageLevel}];
function currentProfile(){return profiles.find(p=>p.id===profileId);}
function progressKey(id=profileId,age=ageLevel){return id==='legacy'?(age==='11-12'?'skyseed-v1':`skyseed-v1-${age}`):`skyseed-profile-${id}-${age}`;}
let KEY=progressKey();
let adminMode=false;
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function characterColors(character=currentProfile().character){return character==='girl'?{shirt:'#698ca4',accent:'#91b7bd',hair:'#5c3d38'}:{shirt:'#ba704a',accent:'#d08b55',hair:'#654a37'};}
function updateProfileUI(){
updateAdminModeUI();
$('#adminPassword').value='';$('#adminFeedback').textContent='';$('#adminFeedback').className='feedback';
const profile=currentProfile();
$('#profileSelect').innerHTML=profiles.map(p=>`<option value="${p.id}">${escapeHTML(p.name)}</option>`).join('');$('#profileSelect').value=profileId;
$('#profileName').value=profile.name;$('#characterChoice').value=profile.character;$('#profileBadge').textContent=profile.name;
renderCharacterPreview(profile.character);
$('#profileAvatar').innerHTML=characterAvatar(profile.character);
}
function applyAdminOverride(){
const password=$('#adminPassword').value;$('#adminPassword').value='';
const feedback=$('#adminFeedback');
if(password!=='admin'){feedback.className='feedback error';feedback.textContent='Incorrect password.';return;}
if(adminMode)return;
const restartBoat=boating&&activeVessel!=='ferry'&&!vesselHasPower()&&!fishingActive&&!boatAnchorBusy();
const profile=currentProfile();
adminMode=true;
if(!state.surfRental)surfClock=0;
// Grant the saved purchases together without starting any of their activities.
Object.assign(state,{
crystals:100000,power:POWER_MAX,upgrades:upgrades.map(upgrade=>upgrade.id),
beachPass:true,jetski:true,windsurfer:true,wakeboard:true,waterskis:true,
surfRental:true,ferryTicket:true,bait:5,fishingLure:true
});
Object.assign(profile,{rocketPass:true,yachtPass:true,villagePass:true});
Object.assign(profile.fuel,{fishing:100,speedboat:100,jetski:100});
if(restartBoat)startBoatEngines(false);
update();chime();
feedback.className='feedback success';feedback.textContent='Balance set to 100,000 crystals. All purchases are ready. Travel to Frostpine free from either ferry pier.';
}
$('#adminOverrideForm').onsubmit=e=>{e.preventDefault();applyAdminOverride();};
function updateAdminModeUI(){
$('#adminModeStatus').textContent=adminMode?'Admin mode active · unlimited energy, boat gas and plane gas':'Admin mode inactive';
$('#exitAdminMode').hidden=!adminMode;
$('#adminTravel').hidden=!adminMode;
$('#adminOverrideForm').hidden=adminMode;
}
function clearTravelSession(){
closeMapPanel();stopFishing();clearLochDragon();clearBlueMarlin();resetPetDragon();resetRocket();resetFlight();resetCrossing();resetYacht();leaveBaja();leaveRedlineRace();resetWatersports();resetSurfing();resetVolleyball();resetFrisbee();resetSunbathers();resetBeachLifeguards();goggleToss=null;boating=false;swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;sharkFins=[];boatPosition={...BOAT_MOORING};resetBoatMotion();pendingCast=null;keys.clear();
voyage=null;walkingHop=null;sharkRide=null;sharkWake=[];
}
function adminTravel(destination){
if(!adminMode)return;
save();
clearTravelSession();
restoreParkedBoat();
state.village=destination===VILLAGE.landing?{...destination}:null;
const landing=state.village?dock:destination;
player.x=landing.x;player.y=landing.y;
restoreVillage();update();draw();canvas.focus({preventScroll:true});
}
$('#jumpMain').onclick=()=>adminTravel({x:230,y:176});
$('#jumpBeach').onclick=()=>adminTravel(mainlandBeach);
$('#jumpRocket').onclick=()=>adminTravel(ROCKET_SAFE);
$('#jumpYacht').onclick=()=>adminTravel(YACHT_DOCK);
$('#jumpFrostpine').onclick=()=>adminTravel(VILLAGE.landing);
function exitAdminMode(){
adminMode=false;updateAdminModeUI();updatePowerMeter();
$('#adminFeedback').textContent='';$('#adminFeedback').className='feedback';
if(!hasSwimPower()&&currentEnergyActivity())finishExhaustedActivity();
}
$('#exitAdminMode').onclick=exitAdminMode;
function renderCharacterPreview(character){
$('#characterPreview').innerHTML=characterAvatar(character);
}
function characterAvatar(character){
const colors=characterColors(character);
return `<svg viewBox="0 0 64 80" width="64" height="80" aria-label="${character==='girl'?'Girl':'Boy'} explorer preview" role="img" shape-rendering="geometricPrecision"><path d="M18 27C15 11 22 4 33 4s19 8 16 23l${character==='girl'?'4 22-13 3-23-2Z':'-4 9H20Z'}" fill="${colors.hair}" stroke="#45352e" stroke-width="1.5"/><path d="m23 62-1 12h9l2-12m4 0 1 12h9l-2-12" fill="#3e5555" stroke="#304543" stroke-width="1.5"/><path d="M21 73h11v5H19v-3Zm17 0h9l3 5H38Z" fill="#4c3931"/><path d="M21 43c-6 1-9 9-10 20 0 4 6 5 7 1l5-14m20-7c6 1 9 9 10 20 0 4-6 5-7 1l-5-14" fill="#f2c992" stroke="#a47751" stroke-width="1.5"/><path d="m26 39-7 5 1 21h26l-1-21-8-5Z" fill="${colors.shirt}" stroke="#3e5555" stroke-width="1.5"/><path d="m22 45 4-3 5 21h-9Z" fill="${colors.accent}"/><path d="M28 34v7q5 6 10 0v-7" fill="#dfae7e"/><ellipse cx="19" cy="25" rx="3" ry="5" fill="#dfae7e"/><ellipse cx="46" cy="25" rx="3" ry="5" fill="#dfae7e"/><path d="M20 18q0-10 13-10t13 10v10c0 8-7 12-13 12s-13-5-13-12Z" fill="#f2c992" stroke="#a47751" stroke-width="1.2"/><path d="M20 22V15Q22 5 34 7q14 0 13 16l-6-8q-11 6-21 3Z" fill="${colors.hair}"/><path d="M24 12q8-5 16 0" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2" stroke-linecap="round"/><ellipse cx="27" cy="25" rx="1.6" ry="2" fill="#354744"/><ellipse cx="39" cy="25" rx="1.6" ry="2" fill="#354744"/><path d="m33 26-1 4h3m-7 3q5 4 10 0" fill="none" stroke="#a47751" stroke-width="1.3" stroke-linecap="round"/><path d="M22 59h22v4H22Z" fill="#354744"/><path d="M31 59h5v4h-5Z" fill="#edc66e"/></svg>`;
}
function validProfileName(name,exclude){
const clean=String(name||'').trim().replace(/\s+/g,' ');
if(!clean||clean.length>24){$('#profileFeedback').textContent='Choose a profile name with 1–24 characters.';return null;}
if(profiles.some(p=>p.id!==exclude&&p.name.toLowerCase()===clean.toLowerCase())){$('#profileFeedback').textContent='That name already has a profile. Choose it above or use a different name.';return null;}
return clean;
}
function editProfile(){
const name=validProfileName($('#profileName').value,profileId);if(!name)return;
currentProfile().name=name;currentProfile().character=$('#characterChoice').value==='girl'?'girl':'boy';save();updateProfileUI();draw();
$('#profileFeedback').textContent=storageOK?'Profile saved.':'Profile updated for this session; browser storage is unavailable.';
}
function createProfile(){
if(voyage){$('#profileFeedback').textContent='Create a profile after the ferry arrives.';return;}
const name=validProfileName($('#profileName').value);if(!name)return;
const next=Math.max(0,...profiles.map(p=>Number(p.id.slice(1))||0))+1;
const profile={id:'p'+next,name,character:$('#characterChoice').value==='girl'?'girl':'boy',age:ageLevel};
profiles.push(profile);switchProfile(profile.id);
$('#profileFeedback').textContent=storageOK?'New profile created. Your own island is ready!':'Profile created for this session; browser storage is unavailable.';
}
function switchProfile(id,{saveCurrent=true,force=false}={}){
if((id===profileId&&!force)||!profiles.some(p=>p.id===id))return;
if(voyage){$('#profileFeedback').textContent='Switch profiles after the ferry arrives.';$('#profileSelect').value=profileId;return;}
if(saveCurrent)save();adminMode=false;cancelFlash();for(const dialog of ['challenge','flash','sponsorship'])if($('#'+dialog).open)$('#'+dialog).close();
clearTravelSession();
profileId=id;ageLevel=currentProfile().age;KEY=progressKey();state=loadProgress();restoreParkedBoat();questions=questionsByAge[ageLevel];
player.x=Number.isFinite(state.x)?state.x:230;player.y=Number.isFinite(state.y)?state.y:176;
if(!canWalk(player.x,player.y)){player.x=230;player.y=176;}
active=0;answerComplete=false;restoreVillage();update();checkSponsorship();openMapPanel('settingsPanel');$('#profileFeedback').textContent='';draw();toast(`${currentProfile().name}’s island is ready!`);
}
// Confirm against the saved profile identity, rather than the editable name field.
let pendingProfileAction=null;
function requestProfileAction(action){
if(!['reset','delete'].includes(action))return;
if(voyage){$('#profileFeedback').textContent='Manage this profile after the ferry arrives.';return;}
const profile=currentProfile();
pendingProfileAction={action,id:profile.id};keys.clear();
$('#profileActionTitle').textContent=action==='reset'?`Reset ${profile.name} to zero?`:`Delete ${profile.name}?`;
$('#profileActionDescription').textContent=action==='reset'
?`This permanently clears ${profile.name}’s progress at all four math levels, including crystals, discoveries, upgrades, gear, records, fish collections, and reserve gas. Their name, character, and selected math level stay. Energy and boat fuel return to the starting amounts. This cannot be undone.`
:`This permanently deletes ${profile.name} and all their progress at every math level. This cannot be undone. ${profiles.length===1?'A fresh Explorer profile will be created.':'Your other profiles will stay saved.'}`;
$('#confirmProfileAction').textContent=action==='reset'?'Reset profile to zero':'Delete profile';
$('#profileActionConfirm').showModal();$('#cancelProfileAction').focus();
}
function confirmProfileAction(){
if(!$('#profileActionConfirm').open||!pendingProfileAction)return;
const {action,id}=pendingProfileAction;
if(id!==profileId||voyage){$('#profileActionConfirm').close();pendingProfileAction=null;return;}
const profile=currentProfile(),name=profile.name;
let nextProfiles=action==='reset'
?profiles.map(p=>p.id===id?{id,name,character:p.character,age:p.age}:p)
:profiles.filter(p=>p.id!==id);
if(!nextProfiles.length)nextProfiles=[{id:id==='legacy'?'p1':'p'+(Number(id.slice(1))+1),name:'Explorer',character:'boy',age:ageLevel}];
const nextId=action==='reset'?id:nextProfiles[0].id;
// Remove every age save before loading a fresh profile, so permanent gear cannot migrate back.
const previous=new Map();
try{
previous.set(PROFILE_KEY,localStorage.getItem(PROFILE_KEY));
for(const age of AGE_LEVELS){const key=progressKey(id,age);previous.set(key,localStorage.getItem(key));}
for(const age of AGE_LEVELS)localStorage.removeItem(progressKey(id,age));
localStorage.setItem(PROFILE_KEY,JSON.stringify({active:nextId,profiles:nextProfiles}));
}catch{
for(const [key,value] of previous){try{if(value!=null)localStorage.setItem(key,value);}catch{}}
$('#profileActionConfirm').close();pendingProfileAction=null;
$('#profileFeedback').textContent='Browser storage is unavailable. The profile could not be changed. Please try again.';return;
}
$('#profileActionConfirm').close();pendingProfileAction=null;
profiles=nextProfiles;
switchProfile(nextId,{saveCurrent:false,force:true});
$('#profileFeedback').textContent=storageOK
?(action==='reset'?`${name} has been reset to zero at every math level.`:`${name} was deleted.`)
:'Profile changed for this session; browser storage is unavailable.';
}
$('#resetProfile').onclick=()=>requestProfileAction('reset');
$('#deleteProfile').onclick=()=>requestProfileAction('delete');
$('#cancelProfileAction').onclick=()=>{$('#profileActionConfirm').close();pendingProfileAction=null;};
$('#confirmProfileAction').onclick=confirmProfileAction;
function loadProgress(){
let loaded={...defaults,solved:[],upgrades:[]};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.solved)&&Array.isArray(s.upgrades))loaded={...defaults,...s,travelRules:s.travelRules===2?2:1,solved:[...new Set(s.solved.filter(n=>Number.isInteger(n)&&n>=0&&n<QUESTION_COUNT))],upgrades:[...new Set(s.upgrades.filter(n=>['cottage','garden','bridge'].includes(n)))],crystals:Math.max(0,Number(s.crystals)||0)};}catch{storageOK=false;}
// Move old Baja landings with the coast. Keep unrelated open-water positions fixed.
if(loaded.worldLeft===undefined){
const shift=WORLD.left-(-1672);
const onBaja=p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)&&inside(p.x+shift,p.y,bajaCoast);
if(onBaja(loaded))loaded.x+=shift;
if(onBaja(loaded.parkedPlane?.shore)&&Number.isFinite(loaded.parkedPlane.x)){
loaded.parkedPlane.shore.x+=shift;loaded.parkedPlane.x+=shift;
}
const boat=loaded.parkedBoat;
if(Number.isFinite(boat?.x)&&Number.isFinite(boat.y)&&islandShoreDistance(boat.x+shift,boat.y,bajaCoast)<80)boat.x+=shift;
}
loaded.worldLeft=WORLD.left;
loadVillageForest(currentProfile(),loaded);
loaded.wakeboardBest=Number.isFinite(loaded.wakeboardBest)?Math.max(0,Math.floor(loaded.wakeboardBest)):0;
loaded.surfRental=loaded.surfRental===true;loaded.surfBest=Number.isFinite(loaded.surfBest)?Math.max(0,Math.floor(loaded.surfBest)):0;
loaded.patrolBest=Number.isSafeInteger(loaded.patrolBest)?Math.max(0,loaded.patrolBest):0;
const plane=loaded.parkedPlane;
// A plane is parked either beside a walkable shore or afloat where its pilot dove off.
const planeAfloat=plane?.afloat===true&&[plane.x,plane.y,plane.heading].every(Number.isFinite);
loaded.parkedPlane=plane&&(planeAfloat||[plane.x,plane.y,plane.heading,plane.shore?.x,plane.shore?.y].every(Number.isFinite)&&Math.hypot(plane.x-plane.shore.x,plane.y-plane.shore.y)<70)&&
  plane.x>WORLD.left&&plane.x<WORLD.right&&plane.y>0&&plane.y<WORLD.height?(planeAfloat?{x:plane.x,y:plane.y,heading:plane.heading,shore:null,afloat:true,door:plane.door===-1?-1:1}:plane):null;
loaded.flightIndex=Number.isSafeInteger(loaded.flightIndex)?Math.max(0,loaded.flightIndex)%FLIGHT_LESSONS[ageLevel].length:0;
currentProfile().planeFuel=Number.isFinite(currentProfile().planeFuel)?clampFuel(currentProfile().planeFuel):0;
loaded.spaceQuestionIndex=Number.isInteger(loaded.spaceQuestionIndex)?Math.max(0,loaded.spaceQuestionIndex)%20:0;
currentProfile().rocketFuel=Number.isSafeInteger(currentProfile().rocketFuel)?Math.max(0,Math.min(999,currentProfile().rocketFuel)):0;
for(const key of ['friends','practice']){
  loaded[key]=Object.fromEntries(Object.entries(loaded[key]??{}).filter(([,n])=>
    Number.isSafeInteger(n)&&(key==='friends'?n>=0:n>=-2&&n<=3)));
}
loaded.wakeboard=loaded.wakeboard===true;
loaded.waterskis=loaded.waterskis===true;
loaded.power=Number.isFinite(currentProfile().power)?currentProfile().power:(Number.isFinite(loaded.power)?Math.max(0,Math.min(POWER_MAX,loaded.power)):POWER_MAX);
currentProfile().power=loaded.power;
// Old saves predate variable payouts. Only those saves imply five per discovery.
const legacyMinimum=loaded.answerMisses==null?loaded.solved.length*5:0;
loaded.earnedCrystals=Math.max(legacyMinimum,Math.floor(Number(loaded.earnedCrystals)||0));
loaded.answerMisses=Object.fromEntries(Object.entries(loaded.answerMisses??{}).filter(([key,n])=>
  /^(?:math-\d{1,3}|flight|space|clue|parcel)$/.test(key)&&(n===1||n===2)));
loaded.bait=Math.max(0,Math.min(5,Math.floor(Number(loaded.bait)||0)));
loaded.fishingLure=loaded.fishingLure===true;loaded.catches={...Object.fromEntries([...FISH_IDS,'barracuda','stingray','marlin'].map(id=>[id,0])),...normalizeCounts(loaded.catches)};
const profile=currentProfile();
profile.fuel??={fishing:100,speedboat:100};profile.fuel.jetski=clampFuel(profile.fuel.jetski);profile.reserveGas=Math.max(0,Number(profile.reserveGas)||0);
if(!profile.lifetimeCatches){
profile.lifetimeCatches={};
for(const age of AGE_LEVELS){try{const prior=JSON.parse(localStorage.getItem(progressKey(profileId,age)));for(const [id,n] of Object.entries(normalizeCounts(prior?.catches)))profile.lifetimeCatches[id]=(profile.lifetimeCatches[id]||0)+n;}catch{storageOK=false;}}
}
// Old passes have no ownership meaning under the single-ride rules.
loaded.ferryTicket=loaded.travelRules===2&&loaded.ferryTicket===true;
loaded.ferryRemaining=loaded.travelRules===2?Math.max(0,Math.min(FERRY_RIDE_DURATION,Number(loaded.ferryRemaining)||0)):0;
loaded.travelRules=2;delete profile.ferryTicket;
// Permanent gear earned in any age level belongs to the explorer profile.
let ownsJetski=currentProfile().jetski===true||loaded.jetski===true;
let ownsBeachPass=currentProfile().beachPass===true||loaded.beachPass===true||loaded.anchor===true;
let ownsSpeedboat=currentProfile().speedboat===true||loaded.speedboat===true||qualifiesForSpeedboat(loaded);
for(const age of AGE_LEVELS){try{
const saved=JSON.parse(localStorage.getItem(progressKey(profileId,age)));
if(saved?.jetski===true)ownsJetski=true;
if(saved?.beachPass===true||saved?.anchor===true)ownsBeachPass=true;
if(saved?.speedboat===true||qualifiesForSpeedboat(saved)||new Set(saved?.solved?.filter(n=>Number.isInteger(n)&&n>=0&&n<QUESTION_COUNT)||[]).size*5>=SPEEDBOAT_UNLOCK_CRYSTALS)ownsSpeedboat=true;
}catch{storageOK=false;}}
currentProfile().beachPass=ownsBeachPass;loaded.beachPass=ownsBeachPass;delete loaded.anchor;
currentProfile().speedboat=ownsSpeedboat;loaded.speedboat=ownsSpeedboat;
currentProfile().jetski=ownsJetski;loaded.jetski=ownsJetski;
loaded.boatIslandsVisited=Array.isArray(loaded.boatIslandsVisited)?[...new Set(loaded.boatIslandsVisited.filter(id=>typeof id==='string'))]:[];
const anchorage=loaded.beachAnchor;loaded.beachAnchor=anchorage&&loaded.beachPass&&Number.isFinite(anchorage.x)&&Number.isFinite(anchorage.y)&&Number.isFinite(anchorage.landing?.x)&&Number.isFinite(anchorage.landing?.y)?anchorage:null;
loaded.boatIsland=typeof loaded.boatIsland==='string'?loaded.boatIsland:null;
const parked=loaded.parkedBoat;loaded.parkedBoat=parked&&Number.isFinite(parked.x)&&Number.isFinite(parked.y)&&parked.x>WORLD.left&&parked.y>0&&parked.x<WORLD.right&&parked.y<WORLD.height?{x:parked.x,y:parked.y,heading:Number.isFinite(parked.heading)?parked.heading:0,vessel:['ferry','speedboat','jetski'].includes(parked.vessel)?parked.vessel:'fishing'}:null;
loaded.tradingTickets=Number.isSafeInteger(loaded.tradingTickets)&&loaded.tradingTickets>=0?loaded.tradingTickets:0;
return loaded;
}
let state=loadProgress();
function requireActivityPower(){if(hasSwimPower())return true;toast('Out of energy! Walk to recharge or help a neighbor.');return false;}
function hasSwimPower(){return adminMode||!POWER_ENABLED||state.power>0;}
$('#powerSolve').onclick=()=>{
if(!POWER_ENABLED)return;
if(snow){villageQuestion();return;}
stopFishing();keys.clear();
const location=locations.find((l,i)=>l.ids.some(id=>!state.solved.includes(id)));
openDiscoverySite(location??locations[0]);
};
function updatePowerMeter(){
$('#powerMeter').hidden=!POWER_ENABLED;if(!POWER_ENABLED)return;
if(adminMode){
$('#powerValue').textContent='100%';$('#powerBar').style.width='100%';
$('#powerGauge').setAttribute('aria-valuenow','100');$('#powerGauge').setAttribute('aria-valuetext','100% energy while admin mode is active.');
$('#powerMeter').setAttribute('data-level','ready');$('#powerHelp').textContent='Admin mode · unlimited energy';return;
}
const value=Math.max(0,Math.min(POWER_MAX,state.power)),shown=Math.ceil(value);
$('#powerValue').textContent=`${shown} / ${POWER_MAX}`;
$('#powerBar').style.width=`${value}%`;
$('#powerGauge').setAttribute('aria-valuenow',String(shown));
$('#powerGauge').setAttribute('aria-valuetext',value>0?`${shown} energy. Correct answers restore up to 20 energy.`:'No energy. Solve a problem before playing again.');
$('#powerMeter').setAttribute('data-level',value===0?'empty':value<=25?'low':'ready');
$('#powerHelp').textContent=value===0?'Rest or help a neighbor':'First try: +20 energy';
}
function restorePower(amount=POWER_PER_ANSWER){if(!POWER_ENABLED)return;state.power=Math.min(POWER_MAX,state.power+amount);currentProfile().power=state.power;updatePowerMeter();}
function nearestPoweredShore(){
let best={x:230,y:176},distance=Infinity;
islandPolys.forEach(poly=>{
const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
for(let x=Math.min(...xs)+2;x<=Math.max(...xs);x+=6)for(let y=Math.min(...ys)+2;y<=Math.max(...ys);y+=6){
const d=(x-player.x)**2+(y-player.y)**2;
if(d<distance&&inside(x,y,poly)&&canWalkOnGround(x,y)){best={x,y};distance=d;}
}
});
return best;
}
function returnToShoreWithoutPower(){
waterChute=null;
const shore=nearestPoweredShore();stopFishing();clearSharkRide();resetSwimMotion();
swimming=false;boating=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;goggleToss=null;
player.x=shore.x;player.y=shore.y;if(dragonFlight)dismountPetDragon();recordIslandArrival();keys.clear();save();updateFishing();
toast('Out of energy! You are safely back on land. Rest or help a neighbor.');
}
function currentEnergyActivity(){
if(snow?.ski)return snow.ski.phase==='run'?'downhill':null;
if(snow)return snow.ride==='skis'||snow.ride==='walking'?null:snow.ride;
if(ferryCrossing)return ferryCrossing.phase==='sailing'?'crossing':null;
if(skydive)return skydiveEnergyActivity();
if(planeSession)return planeSession.phase==='crash'?null:'plane';
if(redlineRace)return redlineRace.result||redlineRace.countdown>0?null:"motocross";
if(bajaRace)return bajaRace.result||bajaRace.countdown>0?null:"quad";
if(yachtSession?.phase==='slingshot')return 'slingshot';
if(yachtSession)return ['slide','air'].includes(yachtSession.phase)?'watersports':null;
if(rocketSession)return ['launch','patrol','space'].includes(rocketSession.phase)?'rocket':null;
if(windsurfSession)return 'windsurfing';
if(surfSession)return surfSession.paused||surfSession.phase==='results'?null:'surfing';
if(frisbeeGame)return 'frisbee';
if(volleyball)return volleyball.phase==='finished'?null:'volleyball';
if(wakeboardRide)return 'watersports';
if(dragonFlight)return 'riding';
if(fishingActive)return 'fishing';
if(rocketRecovery&&diveAnimation)return null; // The automatic hatch jump is part of recovery.
if(swimming)return sharkRide?'riding':'swimming';
return null; // Walking, idle land time, and boat travel remain free.
}
function finishExhaustedActivity(){
if(snow){villageRide('skis');toast('Back on skis! Solve a village quiz to restore energy.');return;}
if(ferryCrossing){leaveCrossing();toast('Out of energy! Back in the channel. You can still drive the ferry.');return;}
if(skydive){exhaustSkydive();return;}
if(planeSession){returnPlane('Out of energy! Back at Driftwood Flight School.');return;}
if(redlineRace){leaveRedlineRace();toast("Out of energy! Visit the Redline Learning Center to recharge.");save();return;}
if(bajaRace){leaveBaja();toast("Out of energy! Back at the quad hut.");save();return;}
if(yachtSession){leaveYacht(false);toast("Out of energy! Back at the Carnival Yacht dock.");return;}
if(rocketSession){if(rocketSession.phase==='launch')rocketPhase('fall');else if(['space','patrol'].includes(rocketSession.phase))returnRocket();toast('Out of energy! Emergency recovery engaged.');return;}
if(windsurfSession)finishWindsurfing();
else if(frisbeeGame)leaveFrisbee();
else if(volleyball)leaveVolleyball();
else if(surfSession)stopSurfing();
else if(wakeboardRide){
const safe={...wakeboardRide.safe};releaseWakeboardBoat(wakeboardRide);wakeboardRide=null;
swimming=false;player.x=safe.x;player.y=safe.y;resetSwimMotion();
}
else if(swimming||dragonFlight){returnToShoreWithoutPower();return;}
else if(fishingActive)stopFishing();
keys.clear();save();updateFishing();toast('Out of energy! Walk to recharge or help a neighbor.');
}
// Let a round resolve, or a driver stop, before enforcing the entry gate.
function finishingTurn(activity){
  switch(activity){
    case 'downhill':case 'quad':case 'motocross':case 'volleyball':case 'surfing':case 'crossing':return true;
    case 'snowmobile':case 'snowcat':return snow.moving||snow.sled?.air||Math.abs(snow.sled?.speed||0)>.01;
    case 'plane':return planeSession.phase!=='taxi'||Math.abs(planeSession.speed)>.01;
    case 'frisbee':return !!frisbeeGame.disc;
    case 'fishing':return pendingCast||hookedFish;
    case 'slingshot':return true;
    case 'rocket':return ['launch','patrol'].includes(rocketSession.phase);
    default:return false;
  }
}
function talkingToNeighbor(){return $('#challenge').open||$('#flightSchool').open||$('#spaceMuseum').open;}
function advancePower(dt,activity=currentEnergyActivity()){
  if(!POWER_ENABLED||adminMode||dt<=0||document.querySelector('dialog[open]')&&(activity||!talkingToNeighbor()))return;
  const before=state.power;
  if(activity){
    state.power=Math.max(0,before-dt/1000*POWER_MAX/ENERGY_BASE_SECONDS);
    if(state.power<1e-9)state.power=0;
  }else{
    if(before>=POWER_MAX||surfSession||bajaRace||redlineRace||planeSession||ferryCrossing||rocketSession?.phase==='checkpoint')return;
    state.power=Math.min(POWER_MAX,before+dt/1000*POWER_PER_ANSWER/RECHARGE_SECONDS);
  }
  currentProfile().power=state.power;
  if(Math.ceil(before)!==Math.ceil(state.power))updatePowerMeter();
  if(Math.floor(before)!==Math.floor(state.power)||before>0&&!state.power||!before&&state.power)save();
  if(activity&&!state.power){
    if(!finishingTurn(activity))finishExhaustedActivity();
    else if(before>0)toast('Finish this turn or park safely. Help a neighbor to recharge!');
  }
}

const squishyTiers=[
{id:'common',name:'Common',detail:'Everyday Retail'},
{id:'uncommon',name:'Uncommon',detail:'Seasonal & High Demand'},
{id:'hard-to-find',name:'Hard-to-Find',detail:'Specialty Boutique Exclusives'},
{id:'rare',name:'Rare',detail:'Store Exclusives & High Resale Demand'},
{id:'ultra-rare',name:'Ultra Rare',detail:'Vaulted & Discontinued'},
{id:'mythic',name:'Mythic',detail:'Limited Promotional Releases'}
];
// Keep the original seven reward slots and IDs so existing treasures survive.
const squishies=[
{id:'gummy-bear',name:'NeeDoh Gummy Bear',tier:'uncommon',icon:'ʕ•ᴥ•ʔ',style:'bear'},
{id:'pink-cube',name:'Nice Cube',tier:'uncommon',detail:'Pink glow-in-the-dark edition',icon:'▣',style:'pink-cube'},
{id:'teenie-fuzz',name:'Teenie Fuzz Ball',tier:'common',icon:'✺',style:'fuzz'},
{id:'ice-cream',name:'NeeDoh Ice Cream',tier:'common',icon:'🍦',style:'ice-cream'},
{id:'pizza',name:'NeeDoh Pizza',tier:'common',icon:'🍕',style:'pizza'},
{id:'snowball',name:'NeeDoh Snowball Crunch',tier:'uncommon',icon:'❄',style:'snowball'},
{id:'skull-cat',name:'NeeDoh Skull Cat',tier:'rare',icon:'🐱',style:'skull-cat'},
...[
['common','classic','Classic NeeDoh','●'],
['common','super','Super NeeDoh','⬤'],
['common','color-changing','Color Changing NeeDoh','◐'],
['common','teenie','Teenie NeeDoh (Multi-packs)','●●'],
['common','mello-mallo','Mello Mallo','▰'],
['uncommon','nice-cube','Nice Cube (Standard variants)','▣'],
['uncommon','dohnuts','Dohnuts & Dohnut Holes','◎'],
['uncommon','happy-snappy','Happy Snappy','✿'],
['uncommon','advent','Holiday Advent Calendars','🎁'],
['hard-to-find','cloud','Cloud Pleaser','☁'],
['hard-to-find','dream-drop','Dream Drop (Galactic Glow)','💧'],
['hard-to-find','jelly','Jelly Squish','◒'],
['hard-to-find','berg','Nice Berg / Swirl Nice Berg','▲'],
['rare','krystal-kitty','Claire’s Exclusive Krystal Kitty','🐱'],
['rare','cake',"Peace O’ Cake",'🍰'],
['rare','wow-cube','Wow Flake / Candy Swirl Nice Cubes','❄'],
['rare','power-tower',"Sam’s Club Exclusive Power Tower",'▥'],
['ultra-rare','magma','NeeDoh Magma','🌋'],
['ultra-rare','dohjees','Dohjees','✦'],
['ultra-rare','shaggy','Original 2019 Shaggy NeeDoh','✺'],
['ultra-rare','dumpling','Rainbow Mystery Dumpling (Chase variants)','🌈'],
['mythic','gold-cube','50th Anniversary Gold Nice Cube','▣']
].map(([tier,id,name,icon])=>({tier,id,name,icon,style:tier}))
];
function squishyArt(s){return `<span class="squishy-art ${s.style}" aria-hidden="true">${s.icon}</span>`;}
function earnedSquishies(){return Math.min(squishies.length,Math.floor(state.earnedCrystals/50));}
function syncSquishies(){
const earned=earnedSquishies();
if(!Array.isArray(state.squishyInventory)){state.squishyInventory=squishies.slice(0,earned).map(s=>s.id);state.squishyClaims=earned;}
else{
state.squishyInventory=state.squishyInventory.filter(id=>squishies.some(s=>s.id===id));
state.squishyClaims=Math.max(0,Math.min(squishies.length,Number.isSafeInteger(state.squishyClaims)?state.squishyClaims:earned));
while(state.squishyClaims<earned)state.squishyInventory.push(squishies[state.squishyClaims++].id);
}
}
function updateSquishies(){
syncSquishies();const count=state.squishyInventory.length,next=squishies[earnedSquishies()];
$('#squishyProgress').textContent=next?`${50-state.earnedCrystals%50} more crystals to ${next.name}`:'All collection rewards earned! Keep trading to try new treasures.';
$('#squishyBar').style.width=(next?state.earnedCrystals%50*2:100)+'%';
$('#stashCount').textContent=`${count} ${count===1?'squishee':'squishees'} tucked away`;
$('#stashSummary').textContent=`${count} squishees in your chest · ${squishies.length} available across six tiers. Earn one every 50 lifetime crystals. Trading swaps one treasure for another of the same tier.`;
$('#stashNext').textContent=next?`${next.name} — ${50-state.earnedCrystals%50} more crystals to earn.`:'All collection rewards earned! Your trading tickets let you swap within each tier.';
$('#squishyCollection').innerHTML=state.squishyInventory.map(id=>{const s=squishies.find(s=>s.id===id);return `<li class="squishy-item earned">${squishyArt(s)}<div><strong>${s.name}</strong><small>${squishyTiers.find(t=>t.id===s.tier).name}${s.detail?' · '+s.detail:''}</small><small>✓ Collected</small></div></li>`;}).join('');
$('#ticketCount').textContent=`🎟 ${state.tradingTickets} trading ${state.tradingTickets===1?'ticket':'tickets'}`;
const previous=$('#tradeGive').value;
$('#tradeGive').innerHTML=state.squishyInventory.map((id,i)=>`<option value="${i}">${squishies.find(s=>s.id===id).name}</option>`).join('');
if(state.squishyInventory[Number(previous)])$('#tradeGive').value=previous;
updateTradeOptions();
$('#squishyCatalog').innerHTML=squishyTiers.map(t=>`<section class="catalog-tier" data-tier="${t.id}"><h3>${t.name}</h3><p>${t.detail}</p><ul>${squishies.filter(s=>s.tier===t.id).map(s=>`<li>${s.name}${state.squishyInventory.includes(s.id)?' <strong>✓ Owned</strong>':''}</li>`).join('')}</ul></section>`).join('');
}
function updateTradeOptions(){
const offered=squishies.find(s=>s.id===state.squishyInventory[Number($('#tradeGive').value)]);
$('#tradeReceive').innerHTML=offered?squishies.filter(s=>s.tier===offered.tier&&s.id!==offered.id).map(s=>`<option value="${s.id}">${s.name}</option>`).join(''):'';
$('#tradeTier').textContent=offered?`${squishyTiers.find(t=>t.id===offered.tier).name} tier only${$('#tradeReceive').innerHTML?'':' · No other squishees in this tier yet.'}`:'Earn your first squishee to start trading.';
$('#tradeSubmit').disabled=!offered||!state.tradingTickets||!$('#tradeReceive').innerHTML;
}
function tradeSquishy(){
syncSquishies();const slot=Number($('#tradeGive').value),offered=squishies.find(s=>s.id===state.squishyInventory[slot]),received=squishies.find(s=>s.id===$('#tradeReceive').value);
if(!Number.isInteger(slot)||!offered||!received||offered.id===received.id||offered.tier!==received.tier||state.tradingTickets<1)return;
state.squishyInventory[slot]=received.id;state.tradingTickets--;update();
$('#tradeFeedback').textContent=`Traded ${offered.name} for ${received.name}. One trading ticket used!`;chime();
}
let flashRun=null,flashTimer;
function flashQuestion(){
if(ageLevel==='5-6'){
const total=2+Math.floor(Math.random()*9),part=1+Math.floor(Math.random()*total);
return Math.random()<.5?{q:`${part} + ${total-part}`,answer:total}:{q:`${total} − ${part}`,answer:total-part};
}
if(ageLevel==='7-8'){
const a=1+Math.floor(Math.random()*10),b=[2,5,10][Math.floor(Math.random()*3)],op=Math.floor(Math.random()*4);
return op===0?{q:`${a} + ${b}`,answer:a+b}:op===1?{q:`${a+b} − ${b}`,answer:a}:op===2?{q:`${a} × ${b}`,answer:a*b}:{q:`${a*b} ÷ ${b}`,answer:a};
}
const a=2+Math.floor(Math.random()*(ageLevel==='9-10'?10:18)),b=2+Math.floor(Math.random()*10),op=Math.floor(Math.random()*4);
return op===0?{q:`${a} + ${b}`,answer:a+b}:op===1?{q:`${a+b} − ${b}`,answer:a}:op===2?{q:`${a} × ${b}`,answer:a*b}:{q:`${a*b} ÷ ${b}`,answer:a};
}
function cancelFlash(){clearTimeout(flashTimer);flashRun=null;}
function startFlash(){
closeMapPanel();cancelFlash();keys.clear();flashRun={correct:0};$('#flash').showModal();nextFlashQuestion();
}
function nextFlashQuestion(){
flashRun.question=flashQuestion();flashRun.deadline=Date.now()+15000;
$('#flashProgress').textContent=`${flashRun.correct} / 10 correct in a row`;
$('#flashBody').innerHTML=`<p class="question flash-question">${flashRun.question.q} = ?</p><form id="flashForm" class="answer-form"><label class="sr-only" for="flashAnswer">Your answer</label><input id="flashAnswer" inputmode="decimal" autocomplete="off" required aria-label="Your answer"><button class="primary">Answer ↗</button></form>`;
$('#flashForm').onsubmit=e=>{e.preventDefault();submitFlash();};$('#flashAnswer').focus();updateFlashClock();
}
function updateFlashClock(){
clearTimeout(flashTimer);if(!flashRun)return;
const remaining=flashRun.deadline-Date.now();$('#flashClock').textContent=`${Math.max(0,Math.ceil(remaining/1000))} seconds left`;
$('#flashTimeBar').style.width=Math.max(0,remaining/150)+'%';
if(remaining<=0){finishFlash(false,'Time’s up!');return;}flashTimer=setTimeout(updateFlashClock,100);
}
function submitFlash(){
if(!flashRun)return;if(Date.now()>=flashRun.deadline){finishFlash(false,'Time’s up!');return;}
if(Math.abs(parseNumber($('#flashAnswer').value)-flashRun.question.answer)>.00001||!Number.isFinite(parseNumber($('#flashAnswer').value))){finishFlash(false,'That answer missed.');return;}
restorePower();save();flashRun.correct++;if(flashRun.correct===10)finishFlash(true);else nextFlashQuestion();
}
function finishFlash(won,message=''){
const correct=flashRun.correct;cancelFlash();
if(won){state.tradingTickets++;update();chime();}
$('#flashClock').textContent=won?'Ticket earned!':'Try a fresh streak';$('#flashProgress').textContent=`${correct} / 10 correct in a row`;
$('#flashBody').innerHTML=`<div class="celebration"><h2>${won?'🎟 You earned a trading ticket!':message}</h2><p>${won?'Swap one of your squishees for another in the same tier at the trading counter.':'A wrong answer or 15-second timeout ends the streak. You can try again as often as you like.'}</p><button class="primary" id="flashRetry">${won?'Earn another ticket':'Try again'}</button><button class="text-button" data-flash-back>Back to the trading counter ↗</button></div>`;
$('#flashRetry').onclick=startFlash;$('[data-flash-back]').onclick=()=>$('#flash').close();
}
const player={x:230,y:176,facing:'down'};if(Number.isFinite(state.x)&&Number.isFinite(state.y)){player.x=state.x;player.y=state.y;}
const locations=[{name:'Explorer’s cottage',x:218,y:139,icon:'⌂',ids:[0,1,2,3],color:'#f1cc86'},{name:'Moonwater pond',x:144,y:181,icon:'≈',ids:[4,5,6,7],color:'#abd4de'},{name:'Sunseed garden',x:286,y:205,icon:'✿',ids:[8,9,10,11],color:'#eab4a3'},{name:'Whispering woods',x:109,y:108,icon:'♠',ids:[12,13,14,15],color:'#c3d79b'},{name:'Crystal cavern',x:393,y:95,icon:'◆',ids:[16,17,18,19],color:'#cebde8'}];
locations.forEach((l,i)=>{const positions=[[218,139],[500,150],[760,155],[160,555],[740,435]];[l.x,l.y]=positions[i];});
const upgrades=[{id:'cottage',name:'A cozy cottage',sub:'Give your explorer a home',cost:15,icon:'⌂'},{id:'garden',name:'A blooming garden',sub:'Bring a little color to the island',cost:20,icon:'✿'},{id:'bridge',name:'The woodland bridge',sub:'Connect Sunseed Island to Crystal Cavern',cost:25,icon:'≋'}];
// Answers are checked as numbers, equivalent fractions, or ordered pairs.
const olderQuestions=[
{title:'A field of possibility',skill:'Multiplication',q:'Plant 18 rows of glowing flowers, with 14 flowers in each row. How many flowers will you plant?',answer:252,kind:'groups',a:18,b:14,unit:'flowers',hint:['Split 14 into 10 + 4.','18 × 10 = 180, and 18 × 4 = 72.','Add the two parts: 180 + 72.'],explain:'18 × 14 = (18 × 10) + (18 × 4) = 180 + 72 = 252.'},
{title:'Breakfast for everyone',skill:'Division',q:'Share 156 berries equally among 12 creatures. How many berries does each creature get?',answer:13,kind:'groups',a:12,b:13,unit:'berries',division:true,hint:['Think: 12 times what makes 156?','12 × 10 = 120. There are 36 berries left.','36 ÷ 12 = 3. Add 10 and 3.'],explain:'156 ÷ 12 = 13. Every creature gets 13 berries.'},
{title:'Power up the camp',skill:'Order of operations',q:'The crystal machine produces 8 + 3 × (12 − 7) crystals. How many crystals is that?',answer:23,kind:'order',hint:['Start inside the parentheses.','12 − 7 = 5. Now do the multiplication: 3 × 5.','8 + 15 is the final step.'],explain:'8 + 3 × (12 − 7) = 8 + 3 × 5 = 8 + 15 = 23.'},
{title:'A warmer morning',skill:'Negative numbers',q:'The mountain is −4°C. The temperature rises by 9°C. What is the new temperature?',answer:5,kind:'line',min:-10,max:15,start:-4,unit:'°C',hint:['A rise means move right on the number line.','Move 4 steps from −4 to reach zero.','You have 5 of your 9 steps left.'],explain:'−4 + 9 = 5°C.'},
{title:'Fuel for the journey',skill:'Adding fractions',q:'Your fuel tank is 3/4 full. Add another 1/8 of a tank. What fraction of the tank is full now?',answer:7/8,kind:'fraction',den:8,initial:6,hint:['Make the fraction pieces the same size.','3/4 is the same as 6/8.','Add 6 eighths and 1 eighth.'],explain:'3/4 + 1/8 = 6/8 + 1/8 = 7/8.'},
{title:'A rope for the raft',skill:'Subtracting fractions',q:'You have 5/6 metre of rope and use 1/4 metre. What fraction of a metre remains?',answer:7/12,kind:'fraction',den:12,initial:10,hint:['Use twelfths so both fractions have equal pieces.','5/6 = 10/12 and 1/4 = 3/12.','Remove 3 of the 10 selected pieces.'],explain:'5/6 − 1/4 = 10/12 − 3/12 = 7/12 metre.'},
{title:'A nursery surprise',skill:'Fractions of quantities',q:'There are 32 eggs in the nursery. Today, 3/8 of them hatch. How many eggs hatch?',answer:12,kind:'partition',total:32,parts:8,take:3,hint:['Split 32 eggs into 8 equal groups.','32 ÷ 8 = 4 eggs in each group.','Select 3 groups of 4 eggs.'],explain:'3/8 of 32 = (32 ÷ 8) × 3 = 12 eggs.'},
{title:'Room for fruit',skill:'Multiplying fractions',q:'A garden covers 2/3 of a field. Fruit grows in 3/4 of that garden. What fraction of the whole field grows fruit?',answer:.5,kind:'area',hint:['The green region is 2 of the 3 columns.','Select 3 of the 4 rows. The overlap is the fruit area.','There are 6 overlapping cells out of 12 total cells. Simplify 6/12.'],explain:'2/3 × 3/4 = 6/12 = 1/2 of the field.'},
{title:'Bridge the gap',skill:'Adding decimals',q:'Two bridge sections measure 3.75 m and 2.6 m. What is their combined length?',answer:6.35,kind:'decimal',expression:'3.75 + 2.60',hint:['Line up the decimal points.','Write 2.6 as 2.60. Add hundredths, then tenths, then ones.','0.75 + 0.60 = 1.35. Add that to 3 + 2.'],explain:'3.75 + 2.60 = 6.35 metres.'},
{title:'Seeds for spring',skill:'Multiplying decimals',q:'One bag of seeds weighs 1.25 kg. How much do 6 bags weigh?',answer:7.5,kind:'groups',a:6,b:1.25,unit:'kg',hint:['Split 1.25 into 1 + 0.25.','6 × 1 = 6 kg. Six quarters make 1.5 kg.','Add 6 + 1.5.'],explain:'1.25 × 6 = 7.5 kg.'},
{title:'The habitat shop',skill:'Percentages',q:'A habitat costs 80 crystals. The shop gives a 25% discount. What is the new price?',answer:60,kind:'percent',hint:['25% is one quarter.','One quarter of 80 is 20 crystals.','Subtract the 20-crystal discount from 80.'],explain:'25% of 80 = 20. The new price is 80 − 20 = 60 crystals.'},
{title:'Pick the fullest tank',skill:'Comparing values',q:'Which is greatest: 3/5, 0.58, or 62%? Select your answer below.',answer:.62,kind:'compare',hint:['Convert all three amounts to percentages.','3/5 = 60%, and 0.58 = 58%.','Compare 60%, 58%, and 62%.'],explain:'3/5 = 60%, 0.58 = 58%, and 62% is the greatest.'},
{title:'Berry good balance',skill:'Ratios',q:'Creature food uses red and blue berries in a 2:3 ratio. There are 20 berries altogether. How many are blue?',answer:12,kind:'ratio',hint:['2 red parts + 3 blue parts = 5 equal parts.','20 ÷ 5 = 4 berries per part.','There are 3 blue parts. Multiply 3 × 4.'],explain:'20 ÷ (2 + 3) = 4 berries per part. Blue berries: 3 × 4 = 12.'},
{title:'Catch the sky current',skill:'Unit rates',q:'An airship travels 84 km in 3 hours at a steady speed. How far does it travel in 5 hours?',answer:140,kind:'rate',hint:['Find how far the ship travels in one hour.','84 ÷ 3 = 28 km per hour.','Multiply 28 by 5 hours.'],explain:'84 ÷ 3 = 28 km/h. In 5 hours: 28 × 5 = 140 km.'},
{title:'The missing crystals',skill:'One-step equations',q:'You earn 17 crystals and now have 42. How many did you start with? Solve x + 17 = 42.',answer:25,kind:'balance',offset:17,total:42,mult:1,hint:['Keep both sides of the balance equal.','Subtract 17 from each side.','x = 42 − 17.'],explain:'x + 17 − 17 = 42 − 17, so x = 25.'},
{title:'Battery mystery',skill:'Two-step equations',q:'Three identical batteries plus 5 reserve units provide 26 energy units. Solve 3x + 5 = 26.',answer:7,kind:'balance',offset:5,total:26,mult:3,hint:['First remove the 5 reserve units from both sides.','3x = 21. Divide both sides into 3 equal groups.','x = 21 ÷ 3.'],explain:'3x + 5 = 26 → 3x = 21 → x = 7.'},
{title:'Crystal rhythm',skill:'Sequences',q:'A generator makes 5, 9, 13, 17, … crystals on days 1, 2, 3, 4. How many does it make on day 10?',answer:41,kind:'sequence',hint:['The amount increases by 4 each day.','Day 1 starts at 5. Day 10 is 9 increases later.','5 + (9 × 4), or use the rule 4 × day + 1.'],explain:'Day 10: 5 + 9 × 4 = 41 crystals.'},
{title:'A home with room to roam',skill:'Area and perimeter',q:'A rectangular habitat is 9 m long and 6 m wide. Find its floor area AND the fencing around it. Enter area, perimeter (for example: 12, 14).',answer:[54,30],kind:'rectangle',hint:['Area counts the squares inside. Perimeter measures the outside edge.','Area = 9 × 6. Perimeter = 9 + 6 + 9 + 6.','Enter the area first, then the perimeter, separated by a comma.'],explain:'Area = 9 × 6 = 54 m². Perimeter = 2 × (9 + 6) = 30 m.'},
{title:'Water for the island',skill:'Volume',q:'A rectangular tank is 5 m long, 3 m wide, and 2 m high. What is its volume in cubic metres?',answer:30,kind:'volume',hint:['Count the unit cubes in one layer first.','One layer has 5 × 3 = 15 cubes.','There are 2 layers. Multiply 15 × 2.'],explain:'Volume = length × width × height = 5 × 3 × 2 = 30 m³.'},
{title:'Set sail',skill:'Angles',q:'A triangular sail has angles of 48° and 67°. What is the third angle?',answer:65,kind:'angle',hint:['The three angles of a triangle add up to 180°.','48° + 67° = 115°.','Find 180° − 115°.'],explain:'180° − 48° − 67° = 65°.'}
];
// Keep the original question IDs stable so existing progress is preserved.
olderQuestions.push(
{"title": "Lantern delivery 1", "skill": "Multiplication", "q": "The cottage receives 12 crates with 7 lanterns in each. How many lanterns arrive?", "answer": 84, "kind": "guided", "hint": ["Split 12 into 10 + 2.", "Find 10 × 7 and 2 × 7.", "12 × 7 = 84 lanterns."], "steps": ["Split 12 into 10 + 2.", "Find 10 × 7 and 2 × 7.", "12 × 7 = 84 lanterns."], "explain": "12 × 7 = 84 lanterns."},
{"title": "Picnic parcels 1", "skill": "Division", "q": "Share 84 biscuits equally among 6 picnic baskets. How many go in each basket?", "answer": 14, "kind": "guided", "hint": ["Find the number that multiplies by 6 to make 84.", "6 × 10 = 60; 24 biscuits remain.", "84 ÷ 6 = 14 biscuits per basket."], "steps": ["Find the number that multiplies by 6 to make 84.", "6 × 10 = 60; 24 biscuits remain.", "84 ÷ 6 = 14 biscuits per basket."], "explain": "84 ÷ 6 = 14 biscuits per basket."},
{"title": "Workshop power 1", "skill": "Order of operations", "q": "Calculate 9 + 4 × (8 − 5) energy units.", "answer": 21, "kind": "guided", "hint": ["Parentheses first: 8 − 5 = 3.", "Multiply next: 4 × 3 = 12.", "9 + 12 = 21 energy units."], "steps": ["Parentheses first: 8 − 5 = 3.", "Multiply next: 4 × 3 = 12.", "9 + 12 = 21 energy units."], "explain": "9 + 12 = 21 energy units."},
{"title": "Frosty sunrise 1", "skill": "Negative numbers", "q": "The temperature starts at -12°C and rises by 7°C. What is the new temperature?", "answer": -5, "kind": "guided", "hint": ["A rise means add; move right on a number line.", "Start at -12 and move 7 steps right.", "-12 + 7 = -5°C."], "steps": ["A rise means add; move right on a number line.", "Start at -12 and move 7 steps right.", "-12 + 7 = -5°C."], "explain": "-12 + 7 = -5°C."},
{"title": "Lantern delivery 2", "skill": "Multiplication", "q": "The cottage receives 15 crates with 9 lanterns in each. How many lanterns arrive?", "answer": 135, "kind": "guided", "hint": ["Split 15 into 10 + 5.", "Find 10 × 9 and 5 × 9.", "15 × 9 = 135 lanterns."], "steps": ["Split 15 into 10 + 5.", "Find 10 × 9 and 5 × 9.", "15 × 9 = 135 lanterns."], "explain": "15 × 9 = 135 lanterns."},
{"title": "Picnic parcels 2", "skill": "Division", "q": "Share 112 biscuits equally among 7 picnic baskets. How many go in each basket?", "answer": 16, "kind": "guided", "hint": ["Find the number that multiplies by 7 to make 112.", "7 × 10 = 70; 42 biscuits remain.", "112 ÷ 7 = 16 biscuits per basket."], "steps": ["Find the number that multiplies by 7 to make 112.", "7 × 10 = 70; 42 biscuits remain.", "112 ÷ 7 = 16 biscuits per basket."], "explain": "112 ÷ 7 = 16 biscuits per basket."},
{"title": "Workshop power 2", "skill": "Order of operations", "q": "Calculate 11 + 5 × (9 − 5) energy units.", "answer": 31, "kind": "guided", "hint": ["Parentheses first: 9 − 5 = 4.", "Multiply next: 5 × 4 = 20.", "11 + 20 = 31 energy units."], "steps": ["Parentheses first: 9 − 5 = 4.", "Multiply next: 5 × 4 = 20.", "11 + 20 = 31 energy units."], "explain": "11 + 20 = 31 energy units."},
{"title": "Frosty sunrise 2", "skill": "Negative numbers", "q": "The temperature starts at -11°C and rises by 9°C. What is the new temperature?", "answer": -2, "kind": "guided", "hint": ["A rise means add; move right on a number line.", "Start at -11 and move 9 steps right.", "-11 + 9 = -2°C."], "steps": ["A rise means add; move right on a number line.", "Start at -11 and move 9 steps right.", "-11 + 9 = -2°C."], "explain": "-11 + 9 = -2°C."},
{"title": "Lantern delivery 3", "skill": "Multiplication", "q": "The cottage receives 18 crates with 11 lanterns in each. How many lanterns arrive?", "answer": 198, "kind": "guided", "hint": ["Split 18 into 10 + 8.", "Find 10 × 11 and 8 × 11.", "18 × 11 = 198 lanterns."], "steps": ["Split 18 into 10 + 8.", "Find 10 × 11 and 8 × 11.", "18 × 11 = 198 lanterns."], "explain": "18 × 11 = 198 lanterns."},
{"title": "Picnic parcels 3", "skill": "Division", "q": "Share 144 biscuits equally among 8 picnic baskets. How many go in each basket?", "answer": 18, "kind": "guided", "hint": ["Find the number that multiplies by 8 to make 144.", "8 × 10 = 80; 64 biscuits remain.", "144 ÷ 8 = 18 biscuits per basket."], "steps": ["Find the number that multiplies by 8 to make 144.", "8 × 10 = 80; 64 biscuits remain.", "144 ÷ 8 = 18 biscuits per basket."], "explain": "144 ÷ 8 = 18 biscuits per basket."},
{"title": "Workshop power 3", "skill": "Order of operations", "q": "Calculate 13 + 6 × (10 − 5) energy units.", "answer": 43, "kind": "guided", "hint": ["Parentheses first: 10 − 5 = 5.", "Multiply next: 6 × 5 = 30.", "13 + 30 = 43 energy units."], "steps": ["Parentheses first: 10 − 5 = 5.", "Multiply next: 6 × 5 = 30.", "13 + 30 = 43 energy units."], "explain": "13 + 30 = 43 energy units."},
{"title": "Frosty sunrise 3", "skill": "Negative numbers", "q": "The temperature starts at -10°C and rises by 11°C. What is the new temperature?", "answer": 1, "kind": "guided", "hint": ["A rise means add; move right on a number line.", "Start at -10 and move 11 steps right.", "-10 + 11 = 1°C."], "steps": ["A rise means add; move right on a number line.", "Start at -10 and move 11 steps right.", "-10 + 11 = 1°C."], "explain": "-10 + 11 = 1°C."},
{"title": "Lantern delivery 4", "skill": "Multiplication", "q": "The cottage receives 21 crates with 13 lanterns in each. How many lanterns arrive?", "answer": 273, "kind": "guided", "hint": ["Split 21 into 10 + 11.", "Find 10 × 13 and 11 × 13.", "21 × 13 = 273 lanterns."], "steps": ["Split 21 into 10 + 11.", "Find 10 × 13 and 11 × 13.", "21 × 13 = 273 lanterns."], "explain": "21 × 13 = 273 lanterns."},
{"title": "Picnic parcels 4", "skill": "Division", "q": "Share 180 biscuits equally among 9 picnic baskets. How many go in each basket?", "answer": 20, "kind": "guided", "hint": ["Find the number that multiplies by 9 to make 180.", "9 × 10 = 90; 90 biscuits remain.", "180 ÷ 9 = 20 biscuits per basket."], "steps": ["Find the number that multiplies by 9 to make 180.", "9 × 10 = 90; 90 biscuits remain.", "180 ÷ 9 = 20 biscuits per basket."], "explain": "180 ÷ 9 = 20 biscuits per basket."},
{"title": "Workshop power 4", "skill": "Order of operations", "q": "Calculate 15 + 7 × (11 − 5) energy units.", "answer": 57, "kind": "guided", "hint": ["Parentheses first: 11 − 5 = 6.", "Multiply next: 7 × 6 = 42.", "15 + 42 = 57 energy units."], "steps": ["Parentheses first: 11 − 5 = 6.", "Multiply next: 7 × 6 = 42.", "15 + 42 = 57 energy units."], "explain": "15 + 42 = 57 energy units."},
{"title": "Frosty sunrise 4", "skill": "Negative numbers", "q": "The temperature starts at -9°C and rises by 13°C. What is the new temperature?", "answer": 4, "kind": "guided", "hint": ["A rise means add; move right on a number line.", "Start at -9 and move 13 steps right.", "-9 + 13 = 4°C."], "steps": ["A rise means add; move right on a number line.", "Start at -9 and move 13 steps right.", "-9 + 13 = 4°C."], "explain": "-9 + 13 = 4°C."},
{"title": "Pond water jars 1", "skill": "Adding fractions", "q": "A jar holds 2/8 litre. Add 1/8 litre. How many litres are in the jar? Give a fraction.", "answer": 0.375, "kind": "guided", "hint": ["The denominators match, so the pieces are the same size.", "Add the numerators: 2 + 1 = 3.", "2/8 + 1/8 = 3/8 litre."], "steps": ["The denominators match, so the pieces are the same size.", "Add the numerators: 2 + 1 = 3.", "2/8 + 1/8 = 3/8 litre."], "explain": "2/8 + 1/8 = 3/8 litre."},
{"title": "Raft rope repairs 1", "skill": "Subtracting fractions", "q": "You have 7/8 metre of rope and use 2/8 metre. How much remains? Give a fraction.", "answer": 0.625, "kind": "guided", "hint": ["Keep the common denominator.", "Subtract the numerators: 7 − 2 = 5.", "7/8 − 2/8 = 5/8 metre."], "steps": ["Keep the common denominator.", "Subtract the numerators: 7 − 2 = 5.", "7/8 − 2/8 = 5/8 metre."], "explain": "7/8 − 2/8 = 5/8 metre."},
{"title": "Tadpole hatchery 1", "skill": "Fractions of quantities", "q": "There are 24 eggs. 2/4 of them hatch. How many hatch?", "answer": 12, "kind": "guided", "hint": ["Divide 24 into 4 equal groups.", "24 ÷ 4 = 6 eggs per group.", "2 × 6 = 12 eggs hatch."], "steps": ["Divide 24 into 4 equal groups.", "24 ÷ 4 = 6 eggs per group.", "2 × 6 = 12 eggs hatch."], "explain": "2 × 6 = 12 eggs hatch."},
{"title": "Lily patch overlap 1", "skill": "Multiplying fractions", "q": "Lilies cover 2/3 of a pond. 3/4 of the lilies are pink. What fraction of the whole pond has pink lilies?", "answer": 0.5, "kind": "guided", "hint": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 2 × 3 = 6.", "2/3 × 3/4 = 6/12 of the pond."], "steps": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 2 × 3 = 6.", "2/3 × 3/4 = 6/12 of the pond."], "explain": "2/3 × 3/4 = 6/12 of the pond."},
{"title": "Pond water jars 2", "skill": "Adding fractions", "q": "A jar holds 3/10 litre. Add 2/10 litre. How many litres are in the jar? Give a fraction.", "answer": 0.5, "kind": "guided", "hint": ["The denominators match, so the pieces are the same size.", "Add the numerators: 3 + 2 = 5.", "3/10 + 2/10 = 5/10 litre."], "steps": ["The denominators match, so the pieces are the same size.", "Add the numerators: 3 + 2 = 5.", "3/10 + 2/10 = 5/10 litre."], "explain": "3/10 + 2/10 = 5/10 litre."},
{"title": "Raft rope repairs 2", "skill": "Subtracting fractions", "q": "You have 9/10 metre of rope and use 3/10 metre. How much remains? Give a fraction.", "answer": 0.6, "kind": "guided", "hint": ["Keep the common denominator.", "Subtract the numerators: 9 − 3 = 6.", "9/10 − 3/10 = 6/10 metre."], "steps": ["Keep the common denominator.", "Subtract the numerators: 9 − 3 = 6.", "9/10 − 3/10 = 6/10 metre."], "explain": "9/10 − 3/10 = 6/10 metre."},
{"title": "Tadpole hatchery 2", "skill": "Fractions of quantities", "q": "There are 35 eggs. 2/5 of them hatch. How many hatch?", "answer": 14, "kind": "guided", "hint": ["Divide 35 into 5 equal groups.", "35 ÷ 5 = 7 eggs per group.", "2 × 7 = 14 eggs hatch."], "steps": ["Divide 35 into 5 equal groups.", "35 ÷ 5 = 7 eggs per group.", "2 × 7 = 14 eggs hatch."], "explain": "2 × 7 = 14 eggs hatch."},
{"title": "Lily patch overlap 2", "skill": "Multiplying fractions", "q": "Lilies cover 3/4 of a pond. 4/5 of the lilies are pink. What fraction of the whole pond has pink lilies?", "answer": 0.6, "kind": "guided", "hint": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 3 × 4 = 12.", "3/4 × 4/5 = 12/20 of the pond."], "steps": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 3 × 4 = 12.", "3/4 × 4/5 = 12/20 of the pond."], "explain": "3/4 × 4/5 = 12/20 of the pond."},
{"title": "Pond water jars 3", "skill": "Adding fractions", "q": "A jar holds 4/12 litre. Add 3/12 litre. How many litres are in the jar? Give a fraction.", "answer": 0.5833333333333334, "kind": "guided", "hint": ["The denominators match, so the pieces are the same size.", "Add the numerators: 4 + 3 = 7.", "4/12 + 3/12 = 7/12 litre."], "steps": ["The denominators match, so the pieces are the same size.", "Add the numerators: 4 + 3 = 7.", "4/12 + 3/12 = 7/12 litre."], "explain": "4/12 + 3/12 = 7/12 litre."},
{"title": "Raft rope repairs 3", "skill": "Subtracting fractions", "q": "You have 11/12 metre of rope and use 4/12 metre. How much remains? Give a fraction.", "answer": 0.5833333333333334, "kind": "guided", "hint": ["Keep the common denominator.", "Subtract the numerators: 11 − 4 = 7.", "11/12 − 4/12 = 7/12 metre."], "steps": ["Keep the common denominator.", "Subtract the numerators: 11 − 4 = 7.", "11/12 − 4/12 = 7/12 metre."], "explain": "11/12 − 4/12 = 7/12 metre."},
{"title": "Tadpole hatchery 3", "skill": "Fractions of quantities", "q": "There are 48 eggs. 2/6 of them hatch. How many hatch?", "answer": 16, "kind": "guided", "hint": ["Divide 48 into 6 equal groups.", "48 ÷ 6 = 8 eggs per group.", "2 × 8 = 16 eggs hatch."], "steps": ["Divide 48 into 6 equal groups.", "48 ÷ 6 = 8 eggs per group.", "2 × 8 = 16 eggs hatch."], "explain": "2 × 8 = 16 eggs hatch."},
{"title": "Lily patch overlap 3", "skill": "Multiplying fractions", "q": "Lilies cover 4/5 of a pond. 5/6 of the lilies are pink. What fraction of the whole pond has pink lilies?", "answer": 0.6666666666666666, "kind": "guided", "hint": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 4 × 5 = 20.", "4/5 × 5/6 = 20/30 of the pond."], "steps": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 4 × 5 = 20.", "4/5 × 5/6 = 20/30 of the pond."], "explain": "4/5 × 5/6 = 20/30 of the pond."},
{"title": "Pond water jars 4", "skill": "Adding fractions", "q": "A jar holds 5/14 litre. Add 4/14 litre. How many litres are in the jar? Give a fraction.", "answer": 0.6428571428571429, "kind": "guided", "hint": ["The denominators match, so the pieces are the same size.", "Add the numerators: 5 + 4 = 9.", "5/14 + 4/14 = 9/14 litre."], "steps": ["The denominators match, so the pieces are the same size.", "Add the numerators: 5 + 4 = 9.", "5/14 + 4/14 = 9/14 litre."], "explain": "5/14 + 4/14 = 9/14 litre."},
{"title": "Raft rope repairs 4", "skill": "Subtracting fractions", "q": "You have 13/14 metre of rope and use 5/14 metre. How much remains? Give a fraction.", "answer": 0.5714285714285714, "kind": "guided", "hint": ["Keep the common denominator.", "Subtract the numerators: 13 − 5 = 8.", "13/14 − 5/14 = 8/14 metre."], "steps": ["Keep the common denominator.", "Subtract the numerators: 13 − 5 = 8.", "13/14 − 5/14 = 8/14 metre."], "explain": "13/14 − 5/14 = 8/14 metre."},
{"title": "Tadpole hatchery 4", "skill": "Fractions of quantities", "q": "There are 63 eggs. 2/7 of them hatch. How many hatch?", "answer": 18, "kind": "guided", "hint": ["Divide 63 into 7 equal groups.", "63 ÷ 7 = 9 eggs per group.", "2 × 9 = 18 eggs hatch."], "steps": ["Divide 63 into 7 equal groups.", "63 ÷ 7 = 9 eggs per group.", "2 × 9 = 18 eggs hatch."], "explain": "2 × 9 = 18 eggs hatch."},
{"title": "Lily patch overlap 4", "skill": "Multiplying fractions", "q": "Lilies cover 5/6 of a pond. 6/7 of the lilies are pink. What fraction of the whole pond has pink lilies?", "answer": 0.7142857142857143, "kind": "guided", "hint": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 5 × 6 = 30.", "5/6 × 6/7 = 30/42 of the pond."], "steps": ["Multiply the two fractions to find part of a part.", "Multiply numerators: 5 × 6 = 30.", "5/6 × 6/7 = 30/42 of the pond."], "explain": "5/6 × 6/7 = 30/42 of the pond."},
{"title": "Garden path lengths 1", "skill": "Adding decimals", "q": "Two paths measure 2.35 m and 1.45 m. What is their combined length?", "answer": 3.8, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.35 + 1.45 = 3.80 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.35 + 1.45 = 3.80 metres."], "explain": "2.35 + 1.45 = 3.80 metres."},
{"title": "Seed sack scales 1", "skill": "Multiplying decimals", "q": "Each seed sack weighs 1.25 kg. What do 4 sacks weigh?", "answer": 5.0, "kind": "guided", "hint": ["Multiply the mass of one sack by the number of sacks.", "Calculate 125 × 4, then divide by 100.", "1.25 × 4 = 5 kg."], "steps": ["Multiply the mass of one sack by the number of sacks.", "Calculate 125 × 4, then divide by 100.", "1.25 × 4 = 5 kg."], "explain": "1.25 × 4 = 5 kg."},
{"title": "Greenhouse sale 1", "skill": "Percentages", "q": "A planter costs 60 crystals with a 25% discount. What is the sale price?", "answer": 45.0, "kind": "guided", "hint": ["Find 25% of 60.", "The discount is 15 crystals.", "60 − 15 = 45 crystals."], "steps": ["Find 25% of 60.", "The discount is 15 crystals.", "60 − 15 = 45 crystals."], "explain": "60 − 15 = 45 crystals."},
{"title": "Watering can refill 1", "skill": "Subtracting decimals", "q": "A barrel contains 8.50 litres. Use 2.75 litres to water flowers. How many litres remain?", "answer": 5.75, "kind": "guided", "hint": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "8.50 − 2.75 = 5.75 litres."], "steps": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "8.50 − 2.75 = 5.75 litres."], "explain": "8.50 − 2.75 = 5.75 litres."},
{"title": "Garden path lengths 2", "skill": "Adding decimals", "q": "Two paths measure 3.35 m and 1.95 m. What is their combined length?", "answer": 5.3, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "3.35 + 1.95 = 5.30 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "3.35 + 1.95 = 5.30 metres."], "explain": "3.35 + 1.95 = 5.30 metres."},
{"title": "Seed sack scales 2", "skill": "Multiplying decimals", "q": "Each seed sack weighs 1.50 kg. What do 5 sacks weigh?", "answer": 7.5, "kind": "guided", "hint": ["Multiply the mass of one sack by the number of sacks.", "Calculate 150 × 5, then divide by 100.", "1.50 × 5 = 7.5 kg."], "steps": ["Multiply the mass of one sack by the number of sacks.", "Calculate 150 × 5, then divide by 100.", "1.50 × 5 = 7.5 kg."], "explain": "1.50 × 5 = 7.5 kg."},
{"title": "Greenhouse sale 2", "skill": "Percentages", "q": "A planter costs 80 crystals with a 10% discount. What is the sale price?", "answer": 72.0, "kind": "guided", "hint": ["Find 10% of 80.", "The discount is 8 crystals.", "80 − 8 = 72 crystals."], "steps": ["Find 10% of 80.", "The discount is 8 crystals.", "80 − 8 = 72 crystals."], "explain": "80 − 8 = 72 crystals."},
{"title": "Watering can refill 2", "skill": "Subtracting decimals", "q": "A barrel contains 9.50 litres. Use 3.00 litres to water flowers. How many litres remain?", "answer": 6.5, "kind": "guided", "hint": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "9.50 − 3.00 = 6.50 litres."], "steps": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "9.50 − 3.00 = 6.50 litres."], "explain": "9.50 − 3.00 = 6.50 litres."},
{"title": "Garden path lengths 3", "skill": "Adding decimals", "q": "Two paths measure 4.35 m and 2.45 m. What is their combined length?", "answer": 6.8, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "4.35 + 2.45 = 6.80 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "4.35 + 2.45 = 6.80 metres."], "explain": "4.35 + 2.45 = 6.80 metres."},
{"title": "Seed sack scales 3", "skill": "Multiplying decimals", "q": "Each seed sack weighs 1.75 kg. What do 6 sacks weigh?", "answer": 10.5, "kind": "guided", "hint": ["Multiply the mass of one sack by the number of sacks.", "Calculate 175 × 6, then divide by 100.", "1.75 × 6 = 10.5 kg."], "steps": ["Multiply the mass of one sack by the number of sacks.", "Calculate 175 × 6, then divide by 100.", "1.75 × 6 = 10.5 kg."], "explain": "1.75 × 6 = 10.5 kg."},
{"title": "Greenhouse sale 3", "skill": "Percentages", "q": "A planter costs 100 crystals with a 25% discount. What is the sale price?", "answer": 75.0, "kind": "guided", "hint": ["Find 25% of 100.", "The discount is 25 crystals.", "100 − 25 = 75 crystals."], "steps": ["Find 25% of 100.", "The discount is 25 crystals.", "100 − 25 = 75 crystals."], "explain": "100 − 25 = 75 crystals."},
{"title": "Watering can refill 3", "skill": "Subtracting decimals", "q": "A barrel contains 10.50 litres. Use 3.25 litres to water flowers. How many litres remain?", "answer": 7.25, "kind": "guided", "hint": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "10.50 − 3.25 = 7.25 litres."], "steps": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "10.50 − 3.25 = 7.25 litres."], "explain": "10.50 − 3.25 = 7.25 litres."},
{"title": "Garden path lengths 4", "skill": "Adding decimals", "q": "Two paths measure 5.35 m and 2.95 m. What is their combined length?", "answer": 8.3, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "5.35 + 2.95 = 8.30 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "5.35 + 2.95 = 8.30 metres."], "explain": "5.35 + 2.95 = 8.30 metres."},
{"title": "Seed sack scales 4", "skill": "Multiplying decimals", "q": "Each seed sack weighs 2.00 kg. What do 7 sacks weigh?", "answer": 14.0, "kind": "guided", "hint": ["Multiply the mass of one sack by the number of sacks.", "Calculate 200 × 7, then divide by 100.", "2.00 × 7 = 14 kg."], "steps": ["Multiply the mass of one sack by the number of sacks.", "Calculate 200 × 7, then divide by 100.", "2.00 × 7 = 14 kg."], "explain": "2.00 × 7 = 14 kg."},
{"title": "Greenhouse sale 4", "skill": "Percentages", "q": "A planter costs 120 crystals with a 10% discount. What is the sale price?", "answer": 108.0, "kind": "guided", "hint": ["Find 10% of 120.", "The discount is 12 crystals.", "120 − 12 = 108 crystals."], "steps": ["Find 10% of 120.", "The discount is 12 crystals.", "120 − 12 = 108 crystals."], "explain": "120 − 12 = 108 crystals."},
{"title": "Watering can refill 4", "skill": "Subtracting decimals", "q": "A barrel contains 11.50 litres. Use 3.50 litres to water flowers. How many litres remain?", "answer": 8.0, "kind": "guided", "hint": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "11.50 − 3.50 = 8.00 litres."], "steps": ["Line up the decimal points and write both values to hundredths.", "Subtract hundredths, tenths, and ones, regrouping when needed.", "11.50 − 3.50 = 8.00 litres."], "explain": "11.50 − 3.50 = 8.00 litres."},
{"title": "Woodland trail mix 1", "skill": "Ratios", "q": "Red and blue berries are mixed in a 2:3 ratio. There are 20 berries. How many are blue?", "answer": 12, "kind": "guided", "hint": ["There are 5 equal parts altogether.", "20 ÷ 5 = 4 berries per part.", "3 × 4 = 12 blue berries."], "steps": ["There are 5 equal parts altogether.", "20 ÷ 5 = 4 berries per part.", "3 × 4 = 12 blue berries."], "explain": "3 × 4 = 12 blue berries."},
{"title": "Forest courier 1", "skill": "Unit rates", "q": "A courier travels 36 km in 3 hours. At the same speed, how far will they travel in 4 hours?", "answer": 48, "kind": "guided", "hint": ["Divide 36 by 3 to find the hourly rate.", "The courier travels 12 km each hour.", "12 × 4 = 48 km."], "steps": ["Divide 36 by 3 to find the hourly rate.", "The courier travels 12 km each hour.", "12 × 4 = 48 km."], "explain": "12 × 4 = 48 km."},
{"title": "Hidden acorns 1", "skill": "One-step equations", "q": "You find 9 acorns and now have 27. How many did you start with? Solve x + 9 = 27.", "answer": 18, "kind": "guided", "hint": ["Subtract 9 from both sides.", "x = 27 − 9.", "x = 18 acorns."], "steps": ["Subtract 9 from both sides.", "x = 27 − 9.", "x = 18 acorns."], "explain": "x = 18 acorns."},
{"title": "Firefly batteries 1", "skill": "Two-step equations", "q": "Solve 2x + 4 = 16 to find the power in each battery.", "answer": 6, "kind": "guided", "hint": ["Subtract 4 from both sides.", "2x = 12. Divide both sides by 2.", "x = 6 power units."], "steps": ["Subtract 4 from both sides.", "2x = 12. Divide both sides by 2.", "x = 6 power units."], "explain": "x = 6 power units."},
{"title": "Woodland trail mix 2", "skill": "Ratios", "q": "Red and blue berries are mixed in a 3:4 ratio. There are 35 berries. How many are blue?", "answer": 20, "kind": "guided", "hint": ["There are 7 equal parts altogether.", "35 ÷ 7 = 5 berries per part.", "4 × 5 = 20 blue berries."], "steps": ["There are 7 equal parts altogether.", "35 ÷ 7 = 5 berries per part.", "4 × 5 = 20 blue berries."], "explain": "4 × 5 = 20 blue berries."},
{"title": "Forest courier 2", "skill": "Unit rates", "q": "A courier travels 48 km in 3 hours. At the same speed, how far will they travel in 5 hours?", "answer": 80, "kind": "guided", "hint": ["Divide 48 by 3 to find the hourly rate.", "The courier travels 16 km each hour.", "16 × 5 = 80 km."], "steps": ["Divide 48 by 3 to find the hourly rate.", "The courier travels 16 km each hour.", "16 × 5 = 80 km."], "explain": "16 × 5 = 80 km."},
{"title": "Hidden acorns 2", "skill": "One-step equations", "q": "You find 10 acorns and now have 33. How many did you start with? Solve x + 10 = 33.", "answer": 23, "kind": "guided", "hint": ["Subtract 10 from both sides.", "x = 33 − 10.", "x = 23 acorns."], "steps": ["Subtract 10 from both sides.", "x = 33 − 10.", "x = 23 acorns."], "explain": "x = 23 acorns."},
{"title": "Firefly batteries 2", "skill": "Two-step equations", "q": "Solve 3x + 5 = 26 to find the power in each battery.", "answer": 7, "kind": "guided", "hint": ["Subtract 5 from both sides.", "3x = 21. Divide both sides by 3.", "x = 7 power units."], "steps": ["Subtract 5 from both sides.", "3x = 21. Divide both sides by 3.", "x = 7 power units."], "explain": "x = 7 power units."},
{"title": "Woodland trail mix 3", "skill": "Ratios", "q": "Red and blue berries are mixed in a 4:5 ratio. There are 54 berries. How many are blue?", "answer": 30, "kind": "guided", "hint": ["There are 9 equal parts altogether.", "54 ÷ 9 = 6 berries per part.", "5 × 6 = 30 blue berries."], "steps": ["There are 9 equal parts altogether.", "54 ÷ 9 = 6 berries per part.", "5 × 6 = 30 blue berries."], "explain": "5 × 6 = 30 blue berries."},
{"title": "Forest courier 3", "skill": "Unit rates", "q": "A courier travels 60 km in 3 hours. At the same speed, how far will they travel in 6 hours?", "answer": 120, "kind": "guided", "hint": ["Divide 60 by 3 to find the hourly rate.", "The courier travels 20 km each hour.", "20 × 6 = 120 km."], "steps": ["Divide 60 by 3 to find the hourly rate.", "The courier travels 20 km each hour.", "20 × 6 = 120 km."], "explain": "20 × 6 = 120 km."},
{"title": "Hidden acorns 3", "skill": "One-step equations", "q": "You find 11 acorns and now have 39. How many did you start with? Solve x + 11 = 39.", "answer": 28, "kind": "guided", "hint": ["Subtract 11 from both sides.", "x = 39 − 11.", "x = 28 acorns."], "steps": ["Subtract 11 from both sides.", "x = 39 − 11.", "x = 28 acorns."], "explain": "x = 28 acorns."},
{"title": "Firefly batteries 3", "skill": "Two-step equations", "q": "Solve 4x + 6 = 38 to find the power in each battery.", "answer": 8, "kind": "guided", "hint": ["Subtract 6 from both sides.", "4x = 32. Divide both sides by 4.", "x = 8 power units."], "steps": ["Subtract 6 from both sides.", "4x = 32. Divide both sides by 4.", "x = 8 power units."], "explain": "x = 8 power units."},
{"title": "Woodland trail mix 4", "skill": "Ratios", "q": "Red and blue berries are mixed in a 5:6 ratio. There are 77 berries. How many are blue?", "answer": 42, "kind": "guided", "hint": ["There are 11 equal parts altogether.", "77 ÷ 11 = 7 berries per part.", "6 × 7 = 42 blue berries."], "steps": ["There are 11 equal parts altogether.", "77 ÷ 11 = 7 berries per part.", "6 × 7 = 42 blue berries."], "explain": "6 × 7 = 42 blue berries."},
{"title": "Forest courier 4", "skill": "Unit rates", "q": "A courier travels 72 km in 3 hours. At the same speed, how far will they travel in 7 hours?", "answer": 168, "kind": "guided", "hint": ["Divide 72 by 3 to find the hourly rate.", "The courier travels 24 km each hour.", "24 × 7 = 168 km."], "steps": ["Divide 72 by 3 to find the hourly rate.", "The courier travels 24 km each hour.", "24 × 7 = 168 km."], "explain": "24 × 7 = 168 km."},
{"title": "Hidden acorns 4", "skill": "One-step equations", "q": "You find 12 acorns and now have 45. How many did you start with? Solve x + 12 = 45.", "answer": 33, "kind": "guided", "hint": ["Subtract 12 from both sides.", "x = 45 − 12.", "x = 33 acorns."], "steps": ["Subtract 12 from both sides.", "x = 45 − 12.", "x = 33 acorns."], "explain": "x = 33 acorns."},
{"title": "Firefly batteries 4", "skill": "Two-step equations", "q": "Solve 5x + 7 = 52 to find the power in each battery.", "answer": 9, "kind": "guided", "hint": ["Subtract 7 from both sides.", "5x = 45. Divide both sides by 5.", "x = 9 power units."], "steps": ["Subtract 7 from both sides.", "5x = 45. Divide both sides by 5.", "x = 9 power units."], "explain": "x = 9 power units."},
{"title": "Cavern crystal pattern 1", "skill": "Sequences", "q": "A machine makes 3, 6, 9, 12, … crystals on days 1, 2, 3, 4. How many on day 8?", "answer": 24, "kind": "guided", "hint": ["The amount increases by 3 each day.", "Day 8 is 7 increases after day 1.", "3 + 7 × 3 = 24 crystals."], "steps": ["The amount increases by 3 each day.", "Day 8 is 7 increases after day 1.", "3 + 7 × 3 = 24 crystals."], "explain": "3 + 7 × 3 = 24 crystals."},
{"title": "Cavern habitat blueprint 1", "skill": "Area and perimeter", "q": "A rectangular habitat is 7 m long and 4 m wide. Enter its area, perimeter in that order.", "answer": [28, 22], "kind": "guided", "hint": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 7 × 4. Perimeter = 2 × (7 + 4).", "Area = 28 m²; perimeter = 22 m. Enter 28, 22."], "steps": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 7 × 4. Perimeter = 2 × (7 + 4).", "Area = 28 m²; perimeter = 22 m. Enter 28, 22."], "explain": "Area = 28 m²; perimeter = 22 m. Enter 28, 22."},
{"title": "Underground reservoir 1", "skill": "Volume", "q": "A tank measures 4 m long, 3 m wide, and 2 m high. What is its volume in cubic metres?", "answer": 24, "kind": "guided", "hint": ["Volume equals length times width times height.", "One layer contains 4 × 3 = 12 unit cubes.", "12 × 2 = 24 m³."], "steps": ["Volume equals length times width times height.", "One layer contains 4 × 3 = 12 unit cubes.", "12 × 2 = 24 m³."], "explain": "12 × 2 = 24 m³."},
{"title": "Crystal prism angles 1", "skill": "Angles", "q": "A triangular prism face has angles of 35° and 60°. What is the third angle?", "answer": 85, "kind": "guided", "hint": ["The interior angles of a triangle total 180°.", "The known angles add to 95°.", "180 − 95 = 85°."], "steps": ["The interior angles of a triangle total 180°.", "The known angles add to 95°.", "180 − 95 = 85°."], "explain": "180 − 95 = 85°."},
{"title": "Cavern crystal pattern 2", "skill": "Sequences", "q": "A machine makes 4, 8, 12, 16, … crystals on days 1, 2, 3, 4. How many on day 9?", "answer": 36, "kind": "guided", "hint": ["The amount increases by 4 each day.", "Day 9 is 8 increases after day 1.", "4 + 8 × 4 = 36 crystals."], "steps": ["The amount increases by 4 each day.", "Day 9 is 8 increases after day 1.", "4 + 8 × 4 = 36 crystals."], "explain": "4 + 8 × 4 = 36 crystals."},
{"title": "Cavern habitat blueprint 2", "skill": "Area and perimeter", "q": "A rectangular habitat is 8 m long and 5 m wide. Enter its area, perimeter in that order.", "answer": [40, 26], "kind": "guided", "hint": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 8 × 5. Perimeter = 2 × (8 + 5).", "Area = 40 m²; perimeter = 26 m. Enter 40, 26."], "steps": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 8 × 5. Perimeter = 2 × (8 + 5).", "Area = 40 m²; perimeter = 26 m. Enter 40, 26."], "explain": "Area = 40 m²; perimeter = 26 m. Enter 40, 26."},
{"title": "Underground reservoir 2", "skill": "Volume", "q": "A tank measures 5 m long, 4 m wide, and 3 m high. What is its volume in cubic metres?", "answer": 60, "kind": "guided", "hint": ["Volume equals length times width times height.", "One layer contains 5 × 4 = 20 unit cubes.", "20 × 3 = 60 m³."], "steps": ["Volume equals length times width times height.", "One layer contains 5 × 4 = 20 unit cubes.", "20 × 3 = 60 m³."], "explain": "20 × 3 = 60 m³."},
{"title": "Crystal prism angles 2", "skill": "Angles", "q": "A triangular prism face has angles of 40° and 63°. What is the third angle?", "answer": 77, "kind": "guided", "hint": ["The interior angles of a triangle total 180°.", "The known angles add to 103°.", "180 − 103 = 77°."], "steps": ["The interior angles of a triangle total 180°.", "The known angles add to 103°.", "180 − 103 = 77°."], "explain": "180 − 103 = 77°."},
{"title": "Cavern crystal pattern 3", "skill": "Sequences", "q": "A machine makes 5, 10, 15, 20, … crystals on days 1, 2, 3, 4. How many on day 10?", "answer": 50, "kind": "guided", "hint": ["The amount increases by 5 each day.", "Day 10 is 9 increases after day 1.", "5 + 9 × 5 = 50 crystals."], "steps": ["The amount increases by 5 each day.", "Day 10 is 9 increases after day 1.", "5 + 9 × 5 = 50 crystals."], "explain": "5 + 9 × 5 = 50 crystals."},
{"title": "Cavern habitat blueprint 3", "skill": "Area and perimeter", "q": "A rectangular habitat is 9 m long and 6 m wide. Enter its area, perimeter in that order.", "answer": [54, 30], "kind": "guided", "hint": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 9 × 6. Perimeter = 2 × (9 + 6).", "Area = 54 m²; perimeter = 30 m. Enter 54, 30."], "steps": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 9 × 6. Perimeter = 2 × (9 + 6).", "Area = 54 m²; perimeter = 30 m. Enter 54, 30."], "explain": "Area = 54 m²; perimeter = 30 m. Enter 54, 30."},
{"title": "Underground reservoir 3", "skill": "Volume", "q": "A tank measures 6 m long, 5 m wide, and 4 m high. What is its volume in cubic metres?", "answer": 120, "kind": "guided", "hint": ["Volume equals length times width times height.", "One layer contains 6 × 5 = 30 unit cubes.", "30 × 4 = 120 m³."], "steps": ["Volume equals length times width times height.", "One layer contains 6 × 5 = 30 unit cubes.", "30 × 4 = 120 m³."], "explain": "30 × 4 = 120 m³."},
{"title": "Crystal prism angles 3", "skill": "Angles", "q": "A triangular prism face has angles of 45° and 66°. What is the third angle?", "answer": 69, "kind": "guided", "hint": ["The interior angles of a triangle total 180°.", "The known angles add to 111°.", "180 − 111 = 69°."], "steps": ["The interior angles of a triangle total 180°.", "The known angles add to 111°.", "180 − 111 = 69°."], "explain": "180 − 111 = 69°."},
{"title": "Cavern crystal pattern 4", "skill": "Sequences", "q": "A machine makes 6, 12, 18, 24, … crystals on days 1, 2, 3, 4. How many on day 11?", "answer": 66, "kind": "guided", "hint": ["The amount increases by 6 each day.", "Day 11 is 10 increases after day 1.", "6 + 10 × 6 = 66 crystals."], "steps": ["The amount increases by 6 each day.", "Day 11 is 10 increases after day 1.", "6 + 10 × 6 = 66 crystals."], "explain": "6 + 10 × 6 = 66 crystals."},
{"title": "Cavern habitat blueprint 4", "skill": "Area and perimeter", "q": "A rectangular habitat is 10 m long and 7 m wide. Enter its area, perimeter in that order.", "answer": [70, 34], "kind": "guided", "hint": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 10 × 7. Perimeter = 2 × (10 + 7).", "Area = 70 m²; perimeter = 34 m. Enter 70, 34."], "steps": ["Area is length times width. Perimeter is the distance around all four sides.", "Area = 10 × 7. Perimeter = 2 × (10 + 7).", "Area = 70 m²; perimeter = 34 m. Enter 70, 34."], "explain": "Area = 70 m²; perimeter = 34 m. Enter 70, 34."},
{"title": "Underground reservoir 4", "skill": "Volume", "q": "A tank measures 7 m long, 6 m wide, and 5 m high. What is its volume in cubic metres?", "answer": 210, "kind": "guided", "hint": ["Volume equals length times width times height.", "One layer contains 7 × 6 = 42 unit cubes.", "42 × 5 = 210 m³."], "steps": ["Volume equals length times width times height.", "One layer contains 7 × 6 = 42 unit cubes.", "42 × 5 = 210 m³."], "explain": "42 × 5 = 210 m³."},
{"title": "Crystal prism angles 4", "skill": "Angles", "q": "A triangular prism face has angles of 50° and 69°. What is the third angle?", "answer": 61, "kind": "guided", "hint": ["The interior angles of a triangle total 180°.", "The known angles add to 119°.", "180 − 119 = 61°."], "steps": ["The interior angles of a triangle total 180°.", "The known angles add to 119°.", "180 − 119 = 61°."], "explain": "180 − 119 = 61°."}
);
locations.forEach((location,i)=>{location.ids.push(...Array.from({length:16},(_,j)=>20+i*16+j));});

const youngerByLocation=[{"title": "Cottage supply count 1", "skill": "Addition", "q": "There are 136 nails in one box and 85 in another. How many nails altogether?", "answer": 221, "kind": "guided", "hint": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "136 + 85 = 221 nails."], "steps": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "136 + 85 = 221 nails."], "explain": "136 + 85 = 221 nails."}, {"title": "Biscuits for visitors 1", "skill": "Subtraction", "q": "You bake 405 biscuits and share 127. How many are left?", "answer": 278, "kind": "guided", "hint": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "405 − 127 = 278 biscuits."], "steps": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "405 − 127 = 278 biscuits."], "explain": "405 − 127 = 278 biscuits."}, {"title": "Lantern shelves 1", "skill": "Times tables", "q": "There are 4 shelves with 6 lanterns on each. How many lanterns?", "answer": 24, "kind": "guided", "hint": ["Each shelf is one equal group.", "Add 6 a total of 4 times, or multiply.", "4 × 6 = 24 lanterns."], "steps": ["Each shelf is one equal group.", "Add 6 a total of 4 times, or multiply.", "4 × 6 = 24 lanterns."], "explain": "4 × 6 = 24 lanterns."}, {"title": "Breakfast baskets 1", "skill": "Division", "q": "Share 15 apples equally into 3 baskets. How many apples in each?", "answer": 5, "kind": "guided", "hint": ["Think of equal groups.", "Which number times 3 equals 15?", "15 ÷ 3 = 5 apples."], "steps": ["Think of equal groups.", "Which number times 3 equals 15?", "15 ÷ 3 = 5 apples."], "explain": "15 ÷ 3 = 5 apples."}, {"title": "Cottage supply count 2", "skill": "Addition", "q": "There are 173 nails in one box and 104 in another. How many nails altogether?", "answer": 277, "kind": "guided", "hint": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "173 + 104 = 277 nails."], "steps": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "173 + 104 = 277 nails."], "explain": "173 + 104 = 277 nails."}, {"title": "Biscuits for visitors 2", "skill": "Subtraction", "q": "You bake 448 biscuits and share 143. How many are left?", "answer": 305, "kind": "guided", "hint": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "448 − 143 = 305 biscuits."], "steps": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "448 − 143 = 305 biscuits."], "explain": "448 − 143 = 305 biscuits."}, {"title": "Lantern shelves 2", "skill": "Times tables", "q": "There are 5 shelves with 7 lanterns on each. How many lanterns?", "answer": 35, "kind": "guided", "hint": ["Each shelf is one equal group.", "Add 7 a total of 5 times, or multiply.", "5 × 7 = 35 lanterns."], "steps": ["Each shelf is one equal group.", "Add 7 a total of 5 times, or multiply.", "5 × 7 = 35 lanterns."], "explain": "5 × 7 = 35 lanterns."}, {"title": "Breakfast baskets 2", "skill": "Division", "q": "Share 24 apples equally into 4 baskets. How many apples in each?", "answer": 6, "kind": "guided", "hint": ["Think of equal groups.", "Which number times 4 equals 24?", "24 ÷ 4 = 6 apples."], "steps": ["Think of equal groups.", "Which number times 4 equals 24?", "24 ÷ 4 = 6 apples."], "explain": "24 ÷ 4 = 6 apples."}, {"title": "Cottage supply count 3", "skill": "Addition", "q": "There are 210 nails in one box and 123 in another. How many nails altogether?", "answer": 333, "kind": "guided", "hint": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "210 + 123 = 333 nails."], "steps": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "210 + 123 = 333 nails."], "explain": "210 + 123 = 333 nails."}, {"title": "Biscuits for visitors 3", "skill": "Subtraction", "q": "You bake 491 biscuits and share 159. How many are left?", "answer": 332, "kind": "guided", "hint": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "491 − 159 = 332 biscuits."], "steps": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "491 − 159 = 332 biscuits."], "explain": "491 − 159 = 332 biscuits."}, {"title": "Lantern shelves 3", "skill": "Times tables", "q": "There are 6 shelves with 8 lanterns on each. How many lanterns?", "answer": 48, "kind": "guided", "hint": ["Each shelf is one equal group.", "Add 8 a total of 6 times, or multiply.", "6 × 8 = 48 lanterns."], "steps": ["Each shelf is one equal group.", "Add 8 a total of 6 times, or multiply.", "6 × 8 = 48 lanterns."], "explain": "6 × 8 = 48 lanterns."}, {"title": "Breakfast baskets 3", "skill": "Division", "q": "Share 35 apples equally into 5 baskets. How many apples in each?", "answer": 7, "kind": "guided", "hint": ["Think of equal groups.", "Which number times 5 equals 35?", "35 ÷ 5 = 7 apples."], "steps": ["Think of equal groups.", "Which number times 5 equals 35?", "35 ÷ 5 = 7 apples."], "explain": "35 ÷ 5 = 7 apples."}, {"title": "Cottage supply count 4", "skill": "Addition", "q": "There are 247 nails in one box and 142 in another. How many nails altogether?", "answer": 389, "kind": "guided", "hint": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "247 + 142 = 389 nails."], "steps": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "247 + 142 = 389 nails."], "explain": "247 + 142 = 389 nails."}, {"title": "Biscuits for visitors 4", "skill": "Subtraction", "q": "You bake 534 biscuits and share 175. How many are left?", "answer": 359, "kind": "guided", "hint": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "534 − 175 = 359 biscuits."], "steps": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "534 − 175 = 359 biscuits."], "explain": "534 − 175 = 359 biscuits."}, {"title": "Lantern shelves 4", "skill": "Times tables", "q": "There are 7 shelves with 6 lanterns on each. How many lanterns?", "answer": 42, "kind": "guided", "hint": ["Each shelf is one equal group.", "Add 6 a total of 7 times, or multiply.", "7 × 6 = 42 lanterns."], "steps": ["Each shelf is one equal group.", "Add 6 a total of 7 times, or multiply.", "7 × 6 = 42 lanterns."], "explain": "7 × 6 = 42 lanterns."}, {"title": "Breakfast baskets 4", "skill": "Division", "q": "Share 24 apples equally into 3 baskets. How many apples in each?", "answer": 8, "kind": "guided", "hint": ["Think of equal groups.", "Which number times 3 equals 24?", "24 ÷ 3 = 8 apples."], "steps": ["Think of equal groups.", "Which number times 3 equals 24?", "24 ÷ 3 = 8 apples."], "explain": "24 ÷ 3 = 8 apples."}, {"title": "Cottage supply count 5", "skill": "Addition", "q": "There are 284 nails in one box and 161 in another. How many nails altogether?", "answer": 445, "kind": "guided", "hint": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "284 + 161 = 445 nails."], "steps": ["Line up hundreds, tens, and ones.", "Add the ones first, then tens, then hundreds. Regroup if needed.", "284 + 161 = 445 nails."], "explain": "284 + 161 = 445 nails."}, {"title": "Biscuits for visitors 5", "skill": "Subtraction", "q": "You bake 577 biscuits and share 191. How many are left?", "answer": 386, "kind": "guided", "hint": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "577 − 191 = 386 biscuits."], "steps": ["Start with the total baked.", "Subtract ones, tens, and hundreds, exchanging a ten or hundred when needed.", "577 − 191 = 386 biscuits."], "explain": "577 − 191 = 386 biscuits."}, {"title": "Lantern shelves 5", "skill": "Times tables", "q": "There are 8 shelves with 7 lanterns on each. How many lanterns?", "answer": 56, "kind": "guided", "hint": ["Each shelf is one equal group.", "Add 7 a total of 8 times, or multiply.", "8 × 7 = 56 lanterns."], "steps": ["Each shelf is one equal group.", "Add 7 a total of 8 times, or multiply.", "8 × 7 = 56 lanterns."], "explain": "8 × 7 = 56 lanterns."}, {"title": "Breakfast baskets 5", "skill": "Division", "q": "Share 36 apples equally into 4 baskets. How many apples in each?", "answer": 9, "kind": "guided", "hint": ["Think of equal groups.", "Which number times 4 equals 36?", "36 ÷ 4 = 9 apples."], "steps": ["Think of equal groups.", "Which number times 4 equals 36?", "36 ÷ 4 = 9 apples."], "explain": "36 ÷ 4 = 9 apples."}, {"title": "Pond jug fractions 1", "skill": "Adding fractions", "q": "A jug has 2/6 litre of water. Add 1/6 litre. What fraction of a litre is in the jug?", "answer": 0.5, "kind": "guided", "hint": ["The pieces have the same denominator.", "Add the top numbers: 2 + 1 = 3.", "2/6 + 1/6 = 3/6 litre."], "steps": ["The pieces have the same denominator.", "Add the top numbers: 2 + 1 = 3.", "2/6 + 1/6 = 3/6 litre."], "explain": "2/6 + 1/6 = 3/6 litre."}, {"title": "Rope pieces 1", "skill": "Subtracting fractions", "q": "You have 5/6 metre of rope and use 2/6 metre. What fraction of a metre remains?", "answer": 0.5, "kind": "guided", "hint": ["Keep the denominator the same.", "Subtract the top numbers: 5 − 2 = 3.", "5/6 − 2/6 = 3/6 metre."], "steps": ["Keep the denominator the same.", "Subtract the top numbers: 5 − 2 = 3.", "5/6 − 2/6 = 3/6 metre."], "explain": "5/6 − 2/6 = 3/6 metre."}, {"title": "Duckling groups 1", "skill": "Unit fractions", "q": "There are 8 ducklings. One out of 2 equal groups swims away. How many ducklings swim away?", "answer": 4, "kind": "guided", "hint": ["Find 1/2 of 8.", "Divide the total into 2 equal groups.", "8 ÷ 2 = 4 ducklings."], "steps": ["Find 1/2 of 8.", "Divide the total into 2 equal groups.", "8 ÷ 2 = 4 ducklings."], "explain": "8 ÷ 2 = 4 ducklings."}, {"title": "Pond trail markers 1", "skill": "Tenths", "q": "Write 3/10 as a decimal.", "answer": 0.3, "kind": "guided", "hint": ["The first place after the decimal point is tenths.", "3/10 means 3 tenths.", "3/10 = 0.3."], "steps": ["The first place after the decimal point is tenths.", "3/10 means 3 tenths.", "3/10 = 0.3."], "explain": "3/10 = 0.3."}, {"title": "Pond jug fractions 2", "skill": "Adding fractions", "q": "A jug has 3/7 litre of water. Add 1/7 litre. What fraction of a litre is in the jug?", "answer": 0.5714285714285714, "kind": "guided", "hint": ["The pieces have the same denominator.", "Add the top numbers: 3 + 1 = 4.", "3/7 + 1/7 = 4/7 litre."], "steps": ["The pieces have the same denominator.", "Add the top numbers: 3 + 1 = 4.", "3/7 + 1/7 = 4/7 litre."], "explain": "3/7 + 1/7 = 4/7 litre."}, {"title": "Rope pieces 2", "skill": "Subtracting fractions", "q": "You have 6/7 metre of rope and use 2/7 metre. What fraction of a metre remains?", "answer": 0.5714285714285714, "kind": "guided", "hint": ["Keep the denominator the same.", "Subtract the top numbers: 6 − 2 = 4.", "6/7 − 2/7 = 4/7 metre."], "steps": ["Keep the denominator the same.", "Subtract the top numbers: 6 − 2 = 4.", "6/7 − 2/7 = 4/7 metre."], "explain": "6/7 − 2/7 = 4/7 metre."}, {"title": "Duckling groups 2", "skill": "Unit fractions", "q": "There are 15 ducklings. One out of 3 equal groups swims away. How many ducklings swim away?", "answer": 5, "kind": "guided", "hint": ["Find 1/3 of 15.", "Divide the total into 3 equal groups.", "15 ÷ 3 = 5 ducklings."], "steps": ["Find 1/3 of 15.", "Divide the total into 3 equal groups.", "15 ÷ 3 = 5 ducklings."], "explain": "15 ÷ 3 = 5 ducklings."}, {"title": "Pond trail markers 2", "skill": "Tenths", "q": "Write 4/10 as a decimal.", "answer": 0.4, "kind": "guided", "hint": ["The first place after the decimal point is tenths.", "4/10 means 4 tenths.", "4/10 = 0.4."], "steps": ["The first place after the decimal point is tenths.", "4/10 means 4 tenths.", "4/10 = 0.4."], "explain": "4/10 = 0.4."}, {"title": "Pond jug fractions 3", "skill": "Adding fractions", "q": "A jug has 4/8 litre of water. Add 1/8 litre. What fraction of a litre is in the jug?", "answer": 0.625, "kind": "guided", "hint": ["The pieces have the same denominator.", "Add the top numbers: 4 + 1 = 5.", "4/8 + 1/8 = 5/8 litre."], "steps": ["The pieces have the same denominator.", "Add the top numbers: 4 + 1 = 5.", "4/8 + 1/8 = 5/8 litre."], "explain": "4/8 + 1/8 = 5/8 litre."}, {"title": "Rope pieces 3", "skill": "Subtracting fractions", "q": "You have 7/8 metre of rope and use 2/8 metre. What fraction of a metre remains?", "answer": 0.625, "kind": "guided", "hint": ["Keep the denominator the same.", "Subtract the top numbers: 7 − 2 = 5.", "7/8 − 2/8 = 5/8 metre."], "steps": ["Keep the denominator the same.", "Subtract the top numbers: 7 − 2 = 5.", "7/8 − 2/8 = 5/8 metre."], "explain": "7/8 − 2/8 = 5/8 metre."}, {"title": "Duckling groups 3", "skill": "Unit fractions", "q": "There are 24 ducklings. One out of 4 equal groups swims away. How many ducklings swim away?", "answer": 6, "kind": "guided", "hint": ["Find 1/4 of 24.", "Divide the total into 4 equal groups.", "24 ÷ 4 = 6 ducklings."], "steps": ["Find 1/4 of 24.", "Divide the total into 4 equal groups.", "24 ÷ 4 = 6 ducklings."], "explain": "24 ÷ 4 = 6 ducklings."}, {"title": "Pond trail markers 3", "skill": "Tenths", "q": "Write 5/10 as a decimal.", "answer": 0.5, "kind": "guided", "hint": ["The first place after the decimal point is tenths.", "5/10 means 5 tenths.", "5/10 = 0.5."], "steps": ["The first place after the decimal point is tenths.", "5/10 means 5 tenths.", "5/10 = 0.5."], "explain": "5/10 = 0.5."}, {"title": "Pond jug fractions 4", "skill": "Adding fractions", "q": "A jug has 5/9 litre of water. Add 1/9 litre. What fraction of a litre is in the jug?", "answer": 0.6666666666666666, "kind": "guided", "hint": ["The pieces have the same denominator.", "Add the top numbers: 5 + 1 = 6.", "5/9 + 1/9 = 6/9 litre."], "steps": ["The pieces have the same denominator.", "Add the top numbers: 5 + 1 = 6.", "5/9 + 1/9 = 6/9 litre."], "explain": "5/9 + 1/9 = 6/9 litre."}, {"title": "Rope pieces 4", "skill": "Subtracting fractions", "q": "You have 8/9 metre of rope and use 2/9 metre. What fraction of a metre remains?", "answer": 0.6666666666666666, "kind": "guided", "hint": ["Keep the denominator the same.", "Subtract the top numbers: 8 − 2 = 6.", "8/9 − 2/9 = 6/9 metre."], "steps": ["Keep the denominator the same.", "Subtract the top numbers: 8 − 2 = 6.", "8/9 − 2/9 = 6/9 metre."], "explain": "8/9 − 2/9 = 6/9 metre."}, {"title": "Duckling groups 4", "skill": "Unit fractions", "q": "There are 35 ducklings. One out of 5 equal groups swims away. How many ducklings swim away?", "answer": 7, "kind": "guided", "hint": ["Find 1/5 of 35.", "Divide the total into 5 equal groups.", "35 ÷ 5 = 7 ducklings."], "steps": ["Find 1/5 of 35.", "Divide the total into 5 equal groups.", "35 ÷ 5 = 7 ducklings."], "explain": "35 ÷ 5 = 7 ducklings."}, {"title": "Pond trail markers 4", "skill": "Tenths", "q": "Write 6/10 as a decimal.", "answer": 0.6, "kind": "guided", "hint": ["The first place after the decimal point is tenths.", "6/10 means 6 tenths.", "6/10 = 0.6."], "steps": ["The first place after the decimal point is tenths.", "6/10 means 6 tenths.", "6/10 = 0.6."], "explain": "6/10 = 0.6."}, {"title": "Pond jug fractions 5", "skill": "Adding fractions", "q": "A jug has 6/10 litre of water. Add 1/10 litre. What fraction of a litre is in the jug?", "answer": 0.7, "kind": "guided", "hint": ["The pieces have the same denominator.", "Add the top numbers: 6 + 1 = 7.", "6/10 + 1/10 = 7/10 litre."], "steps": ["The pieces have the same denominator.", "Add the top numbers: 6 + 1 = 7.", "6/10 + 1/10 = 7/10 litre."], "explain": "6/10 + 1/10 = 7/10 litre."}, {"title": "Rope pieces 5", "skill": "Subtracting fractions", "q": "You have 9/10 metre of rope and use 2/10 metre. What fraction of a metre remains?", "answer": 0.7, "kind": "guided", "hint": ["Keep the denominator the same.", "Subtract the top numbers: 9 − 2 = 7.", "9/10 − 2/10 = 7/10 metre."], "steps": ["Keep the denominator the same.", "Subtract the top numbers: 9 − 2 = 7.", "9/10 − 2/10 = 7/10 metre."], "explain": "9/10 − 2/10 = 7/10 metre."}, {"title": "Duckling groups 5", "skill": "Unit fractions", "q": "There are 48 ducklings. One out of 6 equal groups swims away. How many ducklings swim away?", "answer": 8, "kind": "guided", "hint": ["Find 1/6 of 48.", "Divide the total into 6 equal groups.", "48 ÷ 6 = 8 ducklings."], "steps": ["Find 1/6 of 48.", "Divide the total into 6 equal groups.", "48 ÷ 6 = 8 ducklings."], "explain": "48 ÷ 6 = 8 ducklings."}, {"title": "Pond trail markers 5", "skill": "Tenths", "q": "Write 7/10 as a decimal.", "answer": 0.7, "kind": "guided", "hint": ["The first place after the decimal point is tenths.", "7/10 means 7 tenths.", "7/10 = 0.7."], "steps": ["The first place after the decimal point is tenths.", "7/10 means 7 tenths.", "7/10 = 0.7."], "explain": "7/10 = 0.7."}, {"title": "Flower bed squares 1", "skill": "Area", "q": "A rectangular flower bed is 3 m long and 4 m wide. What is its area in square metres?", "answer": 12, "kind": "guided", "hint": ["Area counts the unit squares inside.", "Use length × width: 3 × 4.", "The area is 12 square metres."], "steps": ["Area counts the unit squares inside.", "Use length × width: 3 × 4.", "The area is 12 square metres."], "explain": "The area is 12 square metres."}, {"title": "Garden fence 1", "skill": "Perimeter", "q": "A rectangular garden is 5 m long and 3 m wide. How many metres of fence go all the way around?", "answer": 16, "kind": "guided", "hint": ["Perimeter means the distance around the outside.", "Add all four sides: 5 + 3 + 5 + 3.", "The perimeter is 16 metres."], "steps": ["Perimeter means the distance around the outside.", "Add all four sides: 5 + 3 + 5 + 3.", "The perimeter is 16 metres."], "explain": "The perimeter is 16 metres."}, {"title": "Growing sunflower 1", "skill": "Length conversion", "q": "A sunflower is 2 m 15 cm tall. How tall is it in centimetres?", "answer": 215, "kind": "guided", "hint": ["1 metre equals 100 centimetres.", "2 metres = 200 centimetres.", "200 + 15 = 215 cm."], "steps": ["1 metre equals 100 centimetres.", "2 metres = 200 centimetres.", "200 + 15 = 215 cm."], "explain": "200 + 15 = 215 cm."}, {"title": "Seed jar mass 1", "skill": "Mass conversion", "q": "A seed jar weighs 2 kg 25 g. How many grams is that?", "answer": 2025, "kind": "guided", "hint": ["1 kilogram equals 1,000 grams.", "2 kilograms = 2000 grams.", "2000 + 25 = 2025 grams."], "steps": ["1 kilogram equals 1,000 grams.", "2 kilograms = 2000 grams.", "2000 + 25 = 2025 grams."], "explain": "2000 + 25 = 2025 grams."}, {"title": "Flower bed squares 2", "skill": "Area", "q": "A rectangular flower bed is 4 m long and 5 m wide. What is its area in square metres?", "answer": 20, "kind": "guided", "hint": ["Area counts the unit squares inside.", "Use length × width: 4 × 5.", "The area is 20 square metres."], "steps": ["Area counts the unit squares inside.", "Use length × width: 4 × 5.", "The area is 20 square metres."], "explain": "The area is 20 square metres."}, {"title": "Garden fence 2", "skill": "Perimeter", "q": "A rectangular garden is 6 m long and 4 m wide. How many metres of fence go all the way around?", "answer": 20, "kind": "guided", "hint": ["Perimeter means the distance around the outside.", "Add all four sides: 6 + 4 + 6 + 4.", "The perimeter is 20 metres."], "steps": ["Perimeter means the distance around the outside.", "Add all four sides: 6 + 4 + 6 + 4.", "The perimeter is 20 metres."], "explain": "The perimeter is 20 metres."}, {"title": "Growing sunflower 2", "skill": "Length conversion", "q": "A sunflower is 3 m 25 cm tall. How tall is it in centimetres?", "answer": 325, "kind": "guided", "hint": ["1 metre equals 100 centimetres.", "3 metres = 300 centimetres.", "300 + 25 = 325 cm."], "steps": ["1 metre equals 100 centimetres.", "3 metres = 300 centimetres.", "300 + 25 = 325 cm."], "explain": "300 + 25 = 325 cm."}, {"title": "Seed jar mass 2", "skill": "Mass conversion", "q": "A seed jar weighs 3 kg 28 g. How many grams is that?", "answer": 3028, "kind": "guided", "hint": ["1 kilogram equals 1,000 grams.", "3 kilograms = 3000 grams.", "3000 + 28 = 3028 grams."], "steps": ["1 kilogram equals 1,000 grams.", "3 kilograms = 3000 grams.", "3000 + 28 = 3028 grams."], "explain": "3000 + 28 = 3028 grams."}, {"title": "Flower bed squares 3", "skill": "Area", "q": "A rectangular flower bed is 5 m long and 6 m wide. What is its area in square metres?", "answer": 30, "kind": "guided", "hint": ["Area counts the unit squares inside.", "Use length × width: 5 × 6.", "The area is 30 square metres."], "steps": ["Area counts the unit squares inside.", "Use length × width: 5 × 6.", "The area is 30 square metres."], "explain": "The area is 30 square metres."}, {"title": "Garden fence 3", "skill": "Perimeter", "q": "A rectangular garden is 7 m long and 5 m wide. How many metres of fence go all the way around?", "answer": 24, "kind": "guided", "hint": ["Perimeter means the distance around the outside.", "Add all four sides: 7 + 5 + 7 + 5.", "The perimeter is 24 metres."], "steps": ["Perimeter means the distance around the outside.", "Add all four sides: 7 + 5 + 7 + 5.", "The perimeter is 24 metres."], "explain": "The perimeter is 24 metres."}, {"title": "Growing sunflower 3", "skill": "Length conversion", "q": "A sunflower is 4 m 35 cm tall. How tall is it in centimetres?", "answer": 435, "kind": "guided", "hint": ["1 metre equals 100 centimetres.", "4 metres = 400 centimetres.", "400 + 35 = 435 cm."], "steps": ["1 metre equals 100 centimetres.", "4 metres = 400 centimetres.", "400 + 35 = 435 cm."], "explain": "400 + 35 = 435 cm."}, {"title": "Seed jar mass 3", "skill": "Mass conversion", "q": "A seed jar weighs 4 kg 31 g. How many grams is that?", "answer": 4031, "kind": "guided", "hint": ["1 kilogram equals 1,000 grams.", "4 kilograms = 4000 grams.", "4000 + 31 = 4031 grams."], "steps": ["1 kilogram equals 1,000 grams.", "4 kilograms = 4000 grams.", "4000 + 31 = 4031 grams."], "explain": "4000 + 31 = 4031 grams."}, {"title": "Flower bed squares 4", "skill": "Area", "q": "A rectangular flower bed is 6 m long and 4 m wide. What is its area in square metres?", "answer": 24, "kind": "guided", "hint": ["Area counts the unit squares inside.", "Use length × width: 6 × 4.", "The area is 24 square metres."], "steps": ["Area counts the unit squares inside.", "Use length × width: 6 × 4.", "The area is 24 square metres."], "explain": "The area is 24 square metres."}, {"title": "Garden fence 4", "skill": "Perimeter", "q": "A rectangular garden is 8 m long and 3 m wide. How many metres of fence go all the way around?", "answer": 22, "kind": "guided", "hint": ["Perimeter means the distance around the outside.", "Add all four sides: 8 + 3 + 8 + 3.", "The perimeter is 22 metres."], "steps": ["Perimeter means the distance around the outside.", "Add all four sides: 8 + 3 + 8 + 3.", "The perimeter is 22 metres."], "explain": "The perimeter is 22 metres."}, {"title": "Growing sunflower 4", "skill": "Length conversion", "q": "A sunflower is 5 m 45 cm tall. How tall is it in centimetres?", "answer": 545, "kind": "guided", "hint": ["1 metre equals 100 centimetres.", "5 metres = 500 centimetres.", "500 + 45 = 545 cm."], "steps": ["1 metre equals 100 centimetres.", "5 metres = 500 centimetres.", "500 + 45 = 545 cm."], "explain": "500 + 45 = 545 cm."}, {"title": "Seed jar mass 4", "skill": "Mass conversion", "q": "A seed jar weighs 5 kg 34 g. How many grams is that?", "answer": 5034, "kind": "guided", "hint": ["1 kilogram equals 1,000 grams.", "5 kilograms = 5000 grams.", "5000 + 34 = 5034 grams."], "steps": ["1 kilogram equals 1,000 grams.", "5 kilograms = 5000 grams.", "5000 + 34 = 5034 grams."], "explain": "5000 + 34 = 5034 grams."}, {"title": "Flower bed squares 5", "skill": "Area", "q": "A rectangular flower bed is 7 m long and 5 m wide. What is its area in square metres?", "answer": 35, "kind": "guided", "hint": ["Area counts the unit squares inside.", "Use length × width: 7 × 5.", "The area is 35 square metres."], "steps": ["Area counts the unit squares inside.", "Use length × width: 7 × 5.", "The area is 35 square metres."], "explain": "The area is 35 square metres."}, {"title": "Garden fence 5", "skill": "Perimeter", "q": "A rectangular garden is 9 m long and 4 m wide. How many metres of fence go all the way around?", "answer": 26, "kind": "guided", "hint": ["Perimeter means the distance around the outside.", "Add all four sides: 9 + 4 + 9 + 4.", "The perimeter is 26 metres."], "steps": ["Perimeter means the distance around the outside.", "Add all four sides: 9 + 4 + 9 + 4.", "The perimeter is 26 metres."], "explain": "The perimeter is 26 metres."}, {"title": "Growing sunflower 5", "skill": "Length conversion", "q": "A sunflower is 6 m 55 cm tall. How tall is it in centimetres?", "answer": 655, "kind": "guided", "hint": ["1 metre equals 100 centimetres.", "6 metres = 600 centimetres.", "600 + 55 = 655 cm."], "steps": ["1 metre equals 100 centimetres.", "6 metres = 600 centimetres.", "600 + 55 = 655 cm."], "explain": "600 + 55 = 655 cm."}, {"title": "Seed jar mass 5", "skill": "Mass conversion", "q": "A seed jar weighs 6 kg 37 g. How many grams is that?", "answer": 6037, "kind": "guided", "hint": ["1 kilogram equals 1,000 grams.", "6 kilograms = 6000 grams.", "6000 + 37 = 6037 grams."], "steps": ["1 kilogram equals 1,000 grams.", "6 kilograms = 6000 grams.", "6000 + 37 = 6037 grams."], "explain": "6000 + 37 = 6037 grams."}, {"title": "Forest stepping stones 1", "skill": "Number patterns", "q": "What comes next: 4, 6, 8, 10, …?", "answer": 12, "kind": "guided", "hint": ["Find the difference between neighbouring numbers.", "Add 2 each time.", "10 + 2 = 12."], "steps": ["Find the difference between neighbouring numbers.", "Add 2 each time.", "10 + 2 = 12."], "explain": "10 + 2 = 12."}, {"title": "Woodland seed packs 1", "skill": "Multiplication", "q": "A pack holds 23 seeds. How many seeds are in 3 packs?", "answer": 69, "kind": "guided", "hint": ["Split 23 into 20 + 3.", "Multiply each part by 3.", "23 × 3 = 69 seeds."], "steps": ["Split 23 into 20 + 3.", "Multiply each part by 3.", "23 × 3 = 69 seeds."], "explain": "23 × 3 = 69 seeds."}, {"title": "Acorn collecting 1", "skill": "Two-step problems", "q": "You collect 4 bags of 7 acorns, then give away 6 acorns. How many remain?", "answer": 22, "kind": "guided", "hint": ["First work out how many acorns are in all the bags.", "4 × 7 = 28 acorns.", "28 − 6 = 22 acorns left."], "steps": ["First work out how many acorns are in all the bags.", "4 × 7 = 28 acorns.", "28 − 6 = 22 acorns left."], "explain": "28 − 6 = 22 acorns left."}, {"title": "Forest walk time 1", "skill": "Time conversion", "q": "A walk takes 1 hours and 15 minutes. How many minutes is that?", "answer": 75, "kind": "guided", "hint": ["One hour has 60 minutes.", "1 hours = 60 minutes.", "60 + 15 = 75 minutes."], "steps": ["One hour has 60 minutes.", "1 hours = 60 minutes.", "60 + 15 = 75 minutes."], "explain": "60 + 15 = 75 minutes."}, {"title": "Forest stepping stones 2", "skill": "Number patterns", "q": "What comes next: 5, 8, 11, 14, …?", "answer": 17, "kind": "guided", "hint": ["Find the difference between neighbouring numbers.", "Add 3 each time.", "14 + 3 = 17."], "steps": ["Find the difference between neighbouring numbers.", "Add 3 each time.", "14 + 3 = 17."], "explain": "14 + 3 = 17."}, {"title": "Woodland seed packs 2", "skill": "Multiplication", "q": "A pack holds 27 seeds. How many seeds are in 4 packs?", "answer": 108, "kind": "guided", "hint": ["Split 27 into 20 + 7.", "Multiply each part by 4.", "27 × 4 = 108 seeds."], "steps": ["Split 27 into 20 + 7.", "Multiply each part by 4.", "27 × 4 = 108 seeds."], "explain": "27 × 4 = 108 seeds."}, {"title": "Acorn collecting 2", "skill": "Two-step problems", "q": "You collect 5 bags of 8 acorns, then give away 7 acorns. How many remain?", "answer": 33, "kind": "guided", "hint": ["First work out how many acorns are in all the bags.", "5 × 8 = 40 acorns.", "40 − 7 = 33 acorns left."], "steps": ["First work out how many acorns are in all the bags.", "5 × 8 = 40 acorns.", "40 − 7 = 33 acorns left."], "explain": "40 − 7 = 33 acorns left."}, {"title": "Forest walk time 2", "skill": "Time conversion", "q": "A walk takes 2 hours and 20 minutes. How many minutes is that?", "answer": 140, "kind": "guided", "hint": ["One hour has 60 minutes.", "2 hours = 120 minutes.", "120 + 20 = 140 minutes."], "steps": ["One hour has 60 minutes.", "2 hours = 120 minutes.", "120 + 20 = 140 minutes."], "explain": "120 + 20 = 140 minutes."}, {"title": "Forest stepping stones 3", "skill": "Number patterns", "q": "What comes next: 6, 10, 14, 18, …?", "answer": 22, "kind": "guided", "hint": ["Find the difference between neighbouring numbers.", "Add 4 each time.", "18 + 4 = 22."], "steps": ["Find the difference between neighbouring numbers.", "Add 4 each time.", "18 + 4 = 22."], "explain": "18 + 4 = 22."}, {"title": "Woodland seed packs 3", "skill": "Multiplication", "q": "A pack holds 31 seeds. How many seeds are in 5 packs?", "answer": 155, "kind": "guided", "hint": ["Split 31 into 30 + 1.", "Multiply each part by 5.", "31 × 5 = 155 seeds."], "steps": ["Split 31 into 30 + 1.", "Multiply each part by 5.", "31 × 5 = 155 seeds."], "explain": "31 × 5 = 155 seeds."}, {"title": "Acorn collecting 3", "skill": "Two-step problems", "q": "You collect 6 bags of 9 acorns, then give away 8 acorns. How many remain?", "answer": 46, "kind": "guided", "hint": ["First work out how many acorns are in all the bags.", "6 × 9 = 54 acorns.", "54 − 8 = 46 acorns left."], "steps": ["First work out how many acorns are in all the bags.", "6 × 9 = 54 acorns.", "54 − 8 = 46 acorns left."], "explain": "54 − 8 = 46 acorns left."}, {"title": "Forest walk time 3", "skill": "Time conversion", "q": "A walk takes 3 hours and 25 minutes. How many minutes is that?", "answer": 205, "kind": "guided", "hint": ["One hour has 60 minutes.", "3 hours = 180 minutes.", "180 + 25 = 205 minutes."], "steps": ["One hour has 60 minutes.", "3 hours = 180 minutes.", "180 + 25 = 205 minutes."], "explain": "180 + 25 = 205 minutes."}, {"title": "Forest stepping stones 4", "skill": "Number patterns", "q": "What comes next: 7, 12, 17, 22, …?", "answer": 27, "kind": "guided", "hint": ["Find the difference between neighbouring numbers.", "Add 5 each time.", "22 + 5 = 27."], "steps": ["Find the difference between neighbouring numbers.", "Add 5 each time.", "22 + 5 = 27."], "explain": "22 + 5 = 27."}, {"title": "Woodland seed packs 4", "skill": "Multiplication", "q": "A pack holds 35 seeds. How many seeds are in 3 packs?", "answer": 105, "kind": "guided", "hint": ["Split 35 into 30 + 5.", "Multiply each part by 3.", "35 × 3 = 105 seeds."], "steps": ["Split 35 into 30 + 5.", "Multiply each part by 3.", "35 × 3 = 105 seeds."], "explain": "35 × 3 = 105 seeds."}, {"title": "Acorn collecting 4", "skill": "Two-step problems", "q": "You collect 4 bags of 10 acorns, then give away 9 acorns. How many remain?", "answer": 31, "kind": "guided", "hint": ["First work out how many acorns are in all the bags.", "4 × 10 = 40 acorns.", "40 − 9 = 31 acorns left."], "steps": ["First work out how many acorns are in all the bags.", "4 × 10 = 40 acorns.", "40 − 9 = 31 acorns left."], "explain": "40 − 9 = 31 acorns left."}, {"title": "Forest walk time 4", "skill": "Time conversion", "q": "A walk takes 1 hours and 30 minutes. How many minutes is that?", "answer": 90, "kind": "guided", "hint": ["One hour has 60 minutes.", "1 hours = 60 minutes.", "60 + 30 = 90 minutes."], "steps": ["One hour has 60 minutes.", "1 hours = 60 minutes.", "60 + 30 = 90 minutes."], "explain": "60 + 30 = 90 minutes."}, {"title": "Forest stepping stones 5", "skill": "Number patterns", "q": "What comes next: 8, 14, 20, 26, …?", "answer": 32, "kind": "guided", "hint": ["Find the difference between neighbouring numbers.", "Add 6 each time.", "26 + 6 = 32."], "steps": ["Find the difference between neighbouring numbers.", "Add 6 each time.", "26 + 6 = 32."], "explain": "26 + 6 = 32."}, {"title": "Woodland seed packs 5", "skill": "Multiplication", "q": "A pack holds 39 seeds. How many seeds are in 4 packs?", "answer": 156, "kind": "guided", "hint": ["Split 39 into 30 + 9.", "Multiply each part by 4.", "39 × 4 = 156 seeds."], "steps": ["Split 39 into 30 + 9.", "Multiply each part by 4.", "39 × 4 = 156 seeds."], "explain": "39 × 4 = 156 seeds."}, {"title": "Acorn collecting 5", "skill": "Two-step problems", "q": "You collect 5 bags of 11 acorns, then give away 10 acorns. How many remain?", "answer": 45, "kind": "guided", "hint": ["First work out how many acorns are in all the bags.", "5 × 11 = 55 acorns.", "55 − 10 = 45 acorns left."], "steps": ["First work out how many acorns are in all the bags.", "5 × 11 = 55 acorns.", "55 − 10 = 45 acorns left."], "explain": "55 − 10 = 45 acorns left."}, {"title": "Forest walk time 5", "skill": "Time conversion", "q": "A walk takes 2 hours and 35 minutes. How many minutes is that?", "answer": 155, "kind": "guided", "hint": ["One hour has 60 minutes.", "2 hours = 120 minutes.", "120 + 35 = 155 minutes."], "steps": ["One hour has 60 minutes.", "2 hours = 120 minutes.", "120 + 35 = 155 minutes."], "explain": "120 + 35 = 155 minutes."}, {"title": "Cavern shop change 1", "skill": "Money", "q": "A torch costs 125 cents and a map costs 75 cents. You pay 500 cents. How many cents change do you get?", "answer": 300, "kind": "guided", "hint": ["First add the two prices.", "125 + 75 = 200 cents.", "500 − 200 = 300 cents change."], "steps": ["First add the two prices.", "125 + 75 = 200 cents.", "500 − 200 = 300 cents change."], "explain": "500 − 200 = 300 cents change."}, {"title": "Crystal path lengths 1", "skill": "Adding decimals", "q": "One path is 1.25 m and another is 0.50 m. What is the combined length?", "answer": 1.75, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "1.25 + 0.50 = 1.75 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "1.25 + 0.50 = 1.75 metres."], "explain": "1.25 + 0.50 = 1.75 metres."}, {"title": "Crystal sharing puzzle 1", "skill": "Missing numbers", "q": "Fill in the missing number: □ × 3 = 18.", "answer": 6, "kind": "guided", "hint": ["Multiplication and division undo each other.", "Calculate 18 ÷ 3.", "The missing number is 6: 6 × 3 = 18."], "steps": ["Multiplication and division undo each other.", "Calculate 18 ÷ 3.", "The missing number is 6: 6 × 3 = 18."], "explain": "The missing number is 6: 6 × 3 = 18."}, {"title": "Crystal estimate 1", "skill": "Rounding", "q": "Round 142 to the nearest 10.", "answer": 140, "kind": "guided", "hint": ["Look at the ones digit.", "The ones digit is 2. If it is 5 or more round up; otherwise round down.", "142 rounded to the nearest 10 is 140."], "steps": ["Look at the ones digit.", "The ones digit is 2. If it is 5 or more round up; otherwise round down.", "142 rounded to the nearest 10 is 140."], "explain": "142 rounded to the nearest 10 is 140."}, {"title": "Cavern shop change 2", "skill": "Money", "q": "A torch costs 150 cents and a map costs 85 cents. You pay 500 cents. How many cents change do you get?", "answer": 265, "kind": "guided", "hint": ["First add the two prices.", "150 + 85 = 235 cents.", "500 − 235 = 265 cents change."], "steps": ["First add the two prices.", "150 + 85 = 235 cents.", "500 − 235 = 265 cents change."], "explain": "500 − 235 = 265 cents change."}, {"title": "Crystal path lengths 2", "skill": "Adding decimals", "q": "One path is 1.75 m and another is 0.60 m. What is the combined length?", "answer": 2.35, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "1.75 + 0.60 = 2.35 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "1.75 + 0.60 = 2.35 metres."], "explain": "1.75 + 0.60 = 2.35 metres."}, {"title": "Crystal sharing puzzle 2", "skill": "Missing numbers", "q": "Fill in the missing number: □ × 4 = 28.", "answer": 7, "kind": "guided", "hint": ["Multiplication and division undo each other.", "Calculate 28 ÷ 4.", "The missing number is 7: 7 × 4 = 28."], "steps": ["Multiplication and division undo each other.", "Calculate 28 ÷ 4.", "The missing number is 7: 7 × 4 = 28."], "explain": "The missing number is 7: 7 × 4 = 28."}, {"title": "Crystal estimate 2", "skill": "Rounding", "q": "Round 255 to the nearest 10.", "answer": 260, "kind": "guided", "hint": ["Look at the ones digit.", "The ones digit is 5. If it is 5 or more round up; otherwise round down.", "255 rounded to the nearest 10 is 260."], "steps": ["Look at the ones digit.", "The ones digit is 5. If it is 5 or more round up; otherwise round down.", "255 rounded to the nearest 10 is 260."], "explain": "255 rounded to the nearest 10 is 260."}, {"title": "Cavern shop change 3", "skill": "Money", "q": "A torch costs 175 cents and a map costs 95 cents. You pay 500 cents. How many cents change do you get?", "answer": 230, "kind": "guided", "hint": ["First add the two prices.", "175 + 95 = 270 cents.", "500 − 270 = 230 cents change."], "steps": ["First add the two prices.", "175 + 95 = 270 cents.", "500 − 270 = 230 cents change."], "explain": "500 − 270 = 230 cents change."}, {"title": "Crystal path lengths 3", "skill": "Adding decimals", "q": "One path is 2.25 m and another is 0.70 m. What is the combined length?", "answer": 2.95, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.25 + 0.70 = 2.95 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.25 + 0.70 = 2.95 metres."], "explain": "2.25 + 0.70 = 2.95 metres."}, {"title": "Crystal sharing puzzle 3", "skill": "Missing numbers", "q": "Fill in the missing number: □ × 5 = 40.", "answer": 8, "kind": "guided", "hint": ["Multiplication and division undo each other.", "Calculate 40 ÷ 5.", "The missing number is 8: 8 × 5 = 40."], "steps": ["Multiplication and division undo each other.", "Calculate 40 ÷ 5.", "The missing number is 8: 8 × 5 = 40."], "explain": "The missing number is 8: 8 × 5 = 40."}, {"title": "Crystal estimate 3", "skill": "Rounding", "q": "Round 368 to the nearest 10.", "answer": 370, "kind": "guided", "hint": ["Look at the ones digit.", "The ones digit is 8. If it is 5 or more round up; otherwise round down.", "368 rounded to the nearest 10 is 370."], "steps": ["Look at the ones digit.", "The ones digit is 8. If it is 5 or more round up; otherwise round down.", "368 rounded to the nearest 10 is 370."], "explain": "368 rounded to the nearest 10 is 370."}, {"title": "Cavern shop change 4", "skill": "Money", "q": "A torch costs 200 cents and a map costs 105 cents. You pay 500 cents. How many cents change do you get?", "answer": 195, "kind": "guided", "hint": ["First add the two prices.", "200 + 105 = 305 cents.", "500 − 305 = 195 cents change."], "steps": ["First add the two prices.", "200 + 105 = 305 cents.", "500 − 305 = 195 cents change."], "explain": "500 − 305 = 195 cents change."}, {"title": "Crystal path lengths 4", "skill": "Adding decimals", "q": "One path is 2.75 m and another is 0.80 m. What is the combined length?", "answer": 3.55, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.75 + 0.80 = 3.55 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "2.75 + 0.80 = 3.55 metres."], "explain": "2.75 + 0.80 = 3.55 metres."}, {"title": "Crystal sharing puzzle 4", "skill": "Missing numbers", "q": "Fill in the missing number: □ × 3 = 27.", "answer": 9, "kind": "guided", "hint": ["Multiplication and division undo each other.", "Calculate 27 ÷ 3.", "The missing number is 9: 9 × 3 = 27."], "steps": ["Multiplication and division undo each other.", "Calculate 27 ÷ 3.", "The missing number is 9: 9 × 3 = 27."], "explain": "The missing number is 9: 9 × 3 = 27."}, {"title": "Crystal estimate 4", "skill": "Rounding", "q": "Round 481 to the nearest 10.", "answer": 480, "kind": "guided", "hint": ["Look at the ones digit.", "The ones digit is 1. If it is 5 or more round up; otherwise round down.", "481 rounded to the nearest 10 is 480."], "steps": ["Look at the ones digit.", "The ones digit is 1. If it is 5 or more round up; otherwise round down.", "481 rounded to the nearest 10 is 480."], "explain": "481 rounded to the nearest 10 is 480."}, {"title": "Cavern shop change 5", "skill": "Money", "q": "A torch costs 225 cents and a map costs 115 cents. You pay 500 cents. How many cents change do you get?", "answer": 160, "kind": "guided", "hint": ["First add the two prices.", "225 + 115 = 340 cents.", "500 − 340 = 160 cents change."], "steps": ["First add the two prices.", "225 + 115 = 340 cents.", "500 − 340 = 160 cents change."], "explain": "500 − 340 = 160 cents change."}, {"title": "Crystal path lengths 5", "skill": "Adding decimals", "q": "One path is 3.25 m and another is 0.90 m. What is the combined length?", "answer": 4.15, "kind": "guided", "hint": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "3.25 + 0.90 = 4.15 metres."], "steps": ["Line up the decimal points.", "Add hundredths, then tenths, then whole metres.", "3.25 + 0.90 = 4.15 metres."], "explain": "3.25 + 0.90 = 4.15 metres."}, {"title": "Crystal sharing puzzle 5", "skill": "Missing numbers", "q": "Fill in the missing number: □ × 4 = 40.", "answer": 10, "kind": "guided", "hint": ["Multiplication and division undo each other.", "Calculate 40 ÷ 4.", "The missing number is 10: 10 × 4 = 40."], "steps": ["Multiplication and division undo each other.", "Calculate 40 ÷ 4.", "The missing number is 10: 10 × 4 = 40."], "explain": "The missing number is 10: 10 × 4 = 40."}, {"title": "Crystal estimate 5", "skill": "Rounding", "q": "Round 594 to the nearest 10.", "answer": 590, "kind": "guided", "hint": ["Look at the ones digit.", "The ones digit is 4. If it is 5 or more round up; otherwise round down.", "594 rounded to the nearest 10 is 590."], "steps": ["Look at the ones digit.", "The ones digit is 4. If it is 5 or more round up; otherwise round down.", "594 rounded to the nearest 10 is 590."], "explain": "594 rounded to the nearest 10 is 590."}];
const youngerQuestions=[];
locations.forEach((l,i)=>l.ids.forEach((id,j)=>{youngerQuestions[id]=youngerByLocation[i*20+j];}));
// Each new bracket has five sets of 20, mapped onto the existing island IDs.
function buildEarlyQuestions(level){
const groups=Array.from({length:5},()=>[]);
const add=(island,title,skill,q,answer,steps,visual='')=>groups[island].push({title,skill,q,answer,kind:'guided',hint:steps,steps,explain:steps[2],visual});
const dots=n=>Array.from({length:n},(_,i)=>(i>0&&i%5===0?'  ':'')+'●').join(' ');
if(level==='5-6'){
for(let n=1;n<=10;n++){
add(0,`Count the shells ${n}`,'Counting',`Count the shells in ${['Mia','Leo','Ava','Noah','Isla','Finn','Zoe','Owen','Ruby','Max'][n-1]}’s collection. How many are there?`,n,['Touch each dot once. Each dot stands for one shell.','Say the counting numbers as you touch the dots.',`There ${n===1?'is 1 shell':`are ${n} shells`}.`],dots(n));
add(0,`One more ${n}`,'Number order',`What number comes just after ${n}?`,n+1,[`Start at ${n}.`,'Count forward one number.',`The number after ${n} is ${n+1}.`]);
}
for(let a=1;a<=5;a++)for(let b=1;b<=4;b++){
add(1,`Joining berries ${a} and ${b}`,'Addition within 10',`You have ${a} berries and find ${b} more. How many berries now?`,a+b,[`Start with ${a} berries.`,`Count on ${b} more, one at a time.`,`${a} + ${b} = ${a+b} berries.`],`${dots(a)}  +  ${dots(b)}`);
}
let subtractionCount=0;
for(let a=3;a<=10&&subtractionCount<20;a++)for(let b=1;b<=3&&subtractionCount<20;b++){
add(2,`Shells left ${a} take ${b}`,'Subtraction within 10',`There are ${a} shells. You give away ${b}. How many shells are left?`,a-b,[`Start with ${a} shells.`,`Cover ${b} dots and count what is left.`,`${a} − ${b} = ${a-b} shells left.`],dots(a));subtractionCount++;
}
for(let n=1;n<=10;n++)add(3,`Bigger basket ${n}`,'Comparing numbers',`One basket has ${n} apples. Another has ${n+2}. Which number is bigger?`,n+2,[`Compare ${n} and ${n+2}.`,'The number farther along when you count is bigger.',`${n+2} is bigger than ${n}.`]);
const shapes=[['triangle','△',3],['square','□',4],['rectangle','▭',4],['circle','○',0],['hexagon','⬡',6]];
for(const [name,symbol,sides] of shapes){
add(3,`${name} sides`,'Shapes',`How many straight sides does a ${name} have?`,sides,[`Look at the ${name}.`,'Count only the straight edges around it.',`A ${name} has ${sides} straight sides.`],symbol);
add(3,`${name} corners`,'Shapes',`How many corners does a ${name} have?`,sides,[`Trace around the ${name}.`,'Count the points where two straight sides meet.',`A ${name} has ${sides} corners.`],symbol);
}
for(let n=0;n<10;n++){
add(4,`Make ten ${n}`,'Number bonds to 10',`You have ${n} gems. How many more do you need to make 10?`,10-n,[`Start at ${n}.`,'Count up to 10. Count how many steps you take.',`${n} + ${10-n} = 10. You need ${10-n} more gems.`]);
add(4,`Hop by two ${n}`,'Number patterns',`What number comes next: ${n}, ${n+2}, ${n+4}, □?`,n+6,[`Start at ${n}.`,'Each hop adds 2.',`${n+4} + 2 = ${n+6}. The next number is ${n+6}.`]);
}
}else{
for(let i=0;i<10;i++){
const n=23+i*7,tens=Math.floor(n/10),ones=n%10;
add(0,`Tens in ${n}`,'Place value',`How many tens are in ${n}?`,tens,[`Split ${n} into tens and ones.`,`The first digit shows tens; the last shows ones.`,`${n} has ${tens} tens and ${ones} ones.`]);
add(0,`Build a number ${i+1}`,'Place value',`What number has ${i+1} tens and ${9-i} ones?`,(i+1)*10+9-i,[`Each ten is a group of 10.`,`Calculate ${(i+1)} × 10, then add ${9-i}.`,`${i+1} tens and ${9-i} ones make ${(i+1)*10+9-i}.`]);
const a=14+i*3,b=12+i*2,total=a+b;
add(1,`Berry delivery ${i+1}`,'Addition within 100',`A boat brings ${a} berries and then ${b} more. How many berries arrive altogether?`,total,['Add the tens first, then the ones.',`${Math.floor(a/10)*10} + ${Math.floor(b/10)*10} = ${Math.floor(a/10)*10+Math.floor(b/10)*10}. Now add ${a%10} + ${b%10}.`,`${a} + ${b} = ${total} berries.`]);
add(1,`Shell shop ${i+1}`,'Subtraction within 100',`The shop has ${total} shells and sells ${b}. How many shells remain?`,a,[`Start with ${total}.`,`Subtract ${Math.floor(b/10)*10}, then subtract ${b%10}.`,`${total} − ${b} = ${a} shells.`]);
const factor=[2,5,10][i%3],count=i+1;
add(2,`Equal baskets ${i+1}`,'Multiplication',`There are ${count} baskets with ${factor} apples in each. How many apples altogether?`,count*factor,[`There are ${count} equal groups of ${factor}.`,`Count in ${factor}s, once for each basket.`,`${count} × ${factor} = ${count*factor} apples.`]);
add(2,`Share the gems ${i+1}`,'Equal sharing',`Share ${count*factor} gems equally among ${factor} explorers. How many gems does each explorer get?`,count,[`Make ${factor} equal groups.`,`Think: ${factor} times what number makes ${count*factor}?`,`${count*factor} ÷ ${factor} = ${count} gems each.`]);
const hour=i+1,duration=i%2+1;
add(3,`Ferry clock ${i+1}`,'Time',`The ferry leaves at ${hour} o’clock and sails for ${duration} ${duration===1?'hour':'hours'}. What hour does it arrive?`,hour+duration,[`Start at ${hour} o’clock.`,`Move forward ${duration} ${duration===1?'hour':'hours'} on the clock.`,`${hour} + ${duration} = ${hour+duration}. It arrives at ${hour+duration} o’clock.`]);
const paid=50+i*5,cost=15+i*3;
add(3,`Market change ${i+1}`,'Money',`A map costs ${cost} cents. You pay ${paid} cents. How many cents change do you get?`,paid-cost,[`Start with ${paid} cents.`,`Take away the price: ${cost} cents.`,`${paid} − ${cost} = ${paid-cost} cents change.`]);
}
for(let i=1;i<=5;i++){
const pair=2+i*2,whole=i*4,a=i+1,b=i+2;
add(4,`Half a collection ${i}`,'Halves',`Half of ${pair} shells go in a basket. How many shells go in the basket?`,pair/2,[`Half means one of two equal groups.`,`Share ${pair} shells equally into 2 groups.`,`${pair} ÷ 2 = ${pair/2}. Half is ${pair/2} shells.`]);
add(4,`Quarter of the gems ${i}`,'Quarters',`What is one quarter of ${whole} gems?`,i,['A quarter is one of four equal groups.',`Share ${whole} gems equally into 4 groups.`,`${whole} ÷ 4 = ${i}. One quarter is ${i} gems.`]);
add(4,`Garden fence ${i}`,'Perimeter',`A rectangular garden is ${a} metres long and ${b} metres wide. How many metres of fence go all the way around it?`,2*(a+b),['Perimeter is the distance all the way around.','A rectangle has two lengths and two widths.',`${a} + ${b} + ${a} + ${b} = ${2*(a+b)} metres.`]);
add(4,`Bird survey ${i}`,'Reading data',`A bird chart shows ${i+2} gulls, ${i+3} ducks, and ${i+1} herons. How many birds were counted altogether?`,3*i+6,['Read all three bird counts.',`Add ${i+2} gulls and ${i+3} ducks, then ${i+1} herons.`,`${i+2} + ${i+3} + ${i+1} = ${3*i+6} birds.`],`Gulls: ${i+2}  |  Ducks: ${i+3}  |  Herons: ${i+1}`);
}
}
const bank=[];
locations.forEach((location,island)=>location.ids.forEach((id,index)=>{bank[id]=groups[island][index];}));
return bank;
}
// Append-only curriculum expansion: five rounds of 20 questions per age bracket.
// Interleave concepts so each destination receives a balanced practice selection.
function buildAdditionalQuestions(level){
const bank=[];let round=0;
const balanceSkills=['Multiplication','Division','Order of operations','Negative numbers','Adding fractions','Subtracting fractions','Fractions of quantities','Multiplying fractions','Adding decimals','Multiplying decimals'];
const add=(skill,q,answer,first,second,explain,visual='')=>{
// Older saves have only one comparison and four decimal-subtraction questions.
// Use two slots per round to bring those concepts level with the others.
if(level==='11-12'&&balanceSkills.slice(round*2,round*2+2).includes(skill))return;
const steps=[first,second,explain];
bank.push({title:`${skill} expedition ${Math.floor(bank.length/20)+1}.${bank.length%20+1}`,skill,q,answer,kind:'guided',hint:steps,steps:[...steps],explain,...(visual?{visual}:{})});
};
const dots=n=>'● '.repeat(n).trim();
for(let i=0;i<5;i++){
round=i;
if(level==='5-6'){
// Existing addition/subtraction sets are already full. Bring the other
// eight concepts to 20 questions each, including measurement and picture data.
for(let j=0;j<2;j++){
const n=i*2+j,a=2+i,b=j+1,total=a+b;
add('Counting',`Count the stars on explorer card ${n+1}. How many stars are shown?`,n+1,'Point to each star once.','Say one counting number for each star.',`There are ${n+1} stars.`,'★ '.repeat(n+1));
add('Number order',`What number comes just before ${n+2}?`,n+1,`Start at ${n+2}.`,'Count back one number.',`${n+1} comes just before ${n+2}.`);
add('Measuring length',`A red ribbon is ${a} blocks long. A blue ribbon is ${b} blocks long. How many blocks long are they when joined end to end?`,total,'Put the ribbons end to end without gaps.','Count the blocks along both ribbons.',`${a} + ${b} = ${total} blocks.`);
add('Reading data',`A picture chart shows ${total} green boats and ${a} yellow boats. How many more green boats than yellow boats are shown?`,b,'Pair each yellow boat with a green boat.','Count the green boats that have no partner.',`${total} − ${a} = ${b} more green boats.`,`Green: ${dots(total)} | Yellow: ${dots(a)}`);
add('Comparing numbers',`Which number is smaller: ${n} or ${n+1}?`,n,'Think about the counting order.','The smaller number comes first when counting.',`${n} is smaller than ${n+1}.`);
const shape=[['triangle','△',3],['square','□',4],['rectangle','▭',4],['circle','○',0],['hexagon','⬡',6]][i];
add('Shapes',j?`A ${shape[0]} has ${shape[2]} straight sides. How many straight sides do two of these shapes have altogether?`:`Look at the ${shape[0]} sign. How many corners can you count?`,shape[2]*(j+1),'Trace each shape with your finger.',j?'Count the sides of both shapes.':'Count where two straight edges meet.',`The ${j?'two shapes have':'shape has'} ${shape[2]*(j+1)} ${j?'straight sides':'corners'}.`,j?`${shape[1]} ${shape[1]}`:shape[1]);
add('Number bonds to 10',`Ten spaces are on a treasure tray. ${n} spaces are empty. How many spaces are filled?`,10-n,'There are 10 spaces altogether.',`Take away the ${n} empty spaces.`,`10 − ${n} = ${10-n} filled spaces.`);
const step=j+1,start=i+3;
add('Number patterns',`Count back in steps of ${step}: ${start+step*3}, ${start+step*2}, ${start+step}, □. What comes next?`,start,'The numbers are getting smaller.',`Subtract ${step} each time.`,`${start+step} − ${step} = ${start}.`);
add('Measuring length',`A leaf is ${a} blocks long. A twig is ${total} blocks long. How many blocks longer is the twig?`,b,'Compare the two lengths.',`Count from ${a} up to ${total}.`,`${total} − ${a} = ${b} blocks longer.`);
add('Reading data',`A picture chart shows ${a} red kites and ${b} blue kites. How many kites does the chart show in all?`,total,'Each mark stands for one kite.','Count the red and blue groups together.',`${a} + ${b} = ${total} kites.`,`Red: ${dots(a)} | Blue: ${dots(b)}`);
}
}else if(level==='7-8'){
for(let j=0;j<2;j++){
const n=2*i+j,a=23+3*n,b=12+n,total=a+b,factor=[2,5,10][n%3],count=n+1;
const fractionParts=j?4:2;
add(j?'Quarters':'Halves',`Share ${fractionParts*(i+6)} apples equally among ${fractionParts} baskets. How many apples are in one basket?`,i+6,`One basket holds one ${j?'quarter':'half'} of the apples.`,`Divide into ${fractionParts} equal groups.`,`${fractionParts*(i+6)} ÷ ${fractionParts} = ${i+6} apples.`);
add('Addition within 100',`You collected ${a} shells before lunch and ${b} after lunch. How many shells did you collect?`,total,'Add the tens, then the ones.','Regroup 10 ones as a ten if needed.',`${a} + ${b} = ${total} shells.`);
add('Subtraction within 100',`You need ${total} tiles for a path and already have ${a}. How many more tiles do you need?`,b,'Find the difference between the target and what you have.',`Subtract ${a} from ${total}.`,`${total} − ${a} = ${b} tiles.`);
add('Multiplication',`Each team needs ${factor} flags. How many flags do ${count} teams need?`,count*factor,'All teams need the same number of flags.',`Count ${count} groups of ${factor}.`,`${count} × ${factor} = ${count*factor} flags.`);
add('Equal sharing',`Put ${count*factor} stickers in packs of ${factor}. How many full packs can you make?`,count,'Make equal groups, each the size of one pack.',`How many groups of ${factor} make ${count*factor}?`,`${count*factor} ÷ ${factor} = ${count} packs.`);
const minute=5*(n+1),remaining=60-minute;
add('Time',`It is ${minute} minutes past 2. How many more minutes until 3 o’clock?`,remaining,'There are 60 minutes in an hour.','Subtract the minutes already passed from 60.',`60 − ${minute} = ${remaining} minutes.`);
add('Money',`A pencil costs ${15+n} cents and an eraser costs ${10+2*n} cents. How many cents do they cost together?`,25+3*n,'Both prices use cents.','Add the two prices.',`${15+n} + ${10+2*n} = ${25+3*n} cents.`);
const parts=j?4:2,whole=parts*(i+3);
add(j?'Quarters':'Halves',`A ribbon is ${whole} centimetres long. Cut it into ${parts} equal pieces. How many centimetres long is each piece?`,i+3,`Make ${parts} equal parts.`,`Divide ${whole} by ${parts}.`,`${whole} ÷ ${parts} = ${i+3} centimetres.`);
add('Perimeter',`A square flower bed has sides of ${n+2} metres. What is its perimeter in metres?`,4*(n+2),'A square has four equal sides.','Add all four side lengths.',`4 × ${n+2} = ${4*(n+2)} metres.`);
add('Reading data',`A chart records ${a} sunny days and ${b} rainy days. How many more sunny days than rainy days were recorded?`,a-b,'Compare the two counts.','Subtract the smaller count from the larger.',`${a} − ${b} = ${a-b} more sunny days.`,`Sunny: ${a} | Rainy: ${b}`);
}
}else if(level==='9-10'){
const a=247+37*i,b=168+19*i,m=6+i,k=4+i,d=6+2*i,x=i+2;
add('Addition',`The library has ${a} storybooks, ${b} fact books and ${45+i} maps. How many items altogether?`,a+b+45+i,'Line up the place values.','Add all three counts.',`${a} + ${b} + ${45+i} = ${a+b+45+i} items.`);
add('Subtraction',`A trail is ${a+b} metres long. You have walked ${b} metres. How many metres remain?`,a,'Start with the full trail length.','Subtract the distance walked.',`${a+b} − ${b} = ${a} metres.`);
add('Times tables',`A display has ${m} rows of ${k} shells. How many shells are on display?`,m*k,'Each row is an equal group.','Multiply rows by shells per row.',`${m} × ${k} = ${m*k} shells.`);
add('Division',`A bakery packs ${m*(k+3)} rolls into ${m} equal boxes. How many rolls are in each box?`,k+3,'Share the rolls equally.','Use multiplication to check the division.',`${m*(k+3)} ÷ ${m} = ${k+3} rolls.`);
add('Adding fractions',`A walker completes 1/${d} of a route, then ${x}/${d} more. What fraction of the route is completed?`,(x+1)/d,'The denominator tells the size of each equal part.','Add the numerators and keep the denominator.',`1/${d} + ${x}/${d} = ${x+1}/${d}.`);
add('Subtracting fractions',`A jug contains ${d-1}/${d} litre. You pour out ${x}/${d} litre. What fraction of a litre remains?`,(d-1-x)/d,'The fraction pieces have the same size.','Subtract the numerators.',`${d-1}/${d} − ${x}/${d} = ${d-1-x}/${d} litre.`);
add('Unit fractions',`One ${d}th of ${d*(i+4)} beads is blue. How many beads are blue?`,i+4,`Split the beads into ${d} equal groups.`,'Choose one of those groups.',`${d*(i+4)} ÷ ${d} = ${i+4} blue beads.`);
add('Tenths',`A strip has 10 equal parts and ${i+3} are shaded. What decimal fraction of the strip is shaded?`,(i+3)/10,'A tenth is one of ten equal parts.','Put the numerator in the tenths place.',`${i+3}/10 = ${(i+3)/10}.`);
add('Area',`A rectangular mosaic is ${m} tiles long and ${k} tiles wide. How many tiles cover it?`,m*k,'Area counts the squares inside.','Multiply length by width.',`${m} × ${k} = ${m*k} tiles.`);
add('Perimeter',`A rectangular pond is ${m+3} metres long and ${k+2} metres wide. How many metres around its edge?`,2*(m+k+5),'A rectangle has two lengths and two widths.','Add all four sides.',`2 × (${m+3} + ${k+2}) = ${2*(m+k+5)} metres.`);
add('Length conversion',`A ribbon measures ${x} metres and ${15+5*i} centimetres. How many centimetres is that altogether?`,x*100+15+5*i,'One metre is 100 centimetres.','Convert the metres, then add the extra centimetres.',`${x} × 100 + ${15+5*i} = ${x*100+15+5*i} centimetres.`);
add('Mass conversion',`A parcel weighs ${x} kilograms and ${125+100*i} grams. How many grams is that?`,x*1000+125+100*i,'One kilogram is 1,000 grams.','Convert the kilograms, then add the extra grams.',`${x} × 1000 + ${125+100*i} = ${x*1000+125+100*i} grams.`);
add('Number patterns',`What number is missing: ${a}, ${a+7}, □, ${a+21}?`,a+14,'Compare consecutive known terms.','The rule adds 7 each time.',`${a+7} + 7 = ${a+14}.`);
add('Multiplication',`${23+7*i} boats each carry ${k} passengers. How many passengers altogether?`,(23+7*i)*k,'Split the two-digit number into tens and ones.','Multiply both parts, then add.',`${23+7*i} × ${k} = ${(23+7*i)*k} passengers.`);
add('Two-step problems',`You have ${x} packs of ${m} seeds and plant ${i+5} seeds. How many seeds are left?`,x*m-i-5,'First find the seeds in all the packs.','Then subtract the seeds planted.',`${x} × ${m} − ${i+5} = ${x*m-i-5} seeds.`);
add('Time conversion',`A journey takes ${x} hours and ${10+5*i} minutes. How many minutes is that?`,x*60+10+5*i,'One hour is 60 minutes.','Convert the hours and add the remaining minutes.',`${x} × 60 + ${10+5*i} = ${x*60+10+5*i} minutes.`);
const cost=225+35*i;
add('Money',`You pay 500 cents for a notebook costing ${cost} cents. How many cents change should you get?`,500-cost,'Change is the amount paid minus the cost.','Subtract using place value.',`500 − ${cost} = ${500-cost} cents.`);
const c=125+13*i,e=240+17*i;
add('Adding decimals',`Two ropes are ${(c/100).toFixed(2)} m and ${(e/100).toFixed(2)} m long. What is their total length in metres?`,(c+e)/100,'Align the decimal points.','Add hundredths, tenths and whole metres.',`${(c/100).toFixed(2)} + ${(e/100).toFixed(2)} = ${((c+e)/100).toFixed(2)} metres.`);
add('Missing numbers',`Find the missing number: □ × ${m} = ${m*(x+5)}.`,x+5,'Multiplication and division undo each other.',`Divide ${m*(x+5)} by ${m}.`,`${m*(x+5)} ÷ ${m} = ${x+5}.`);
const value=1243+137*i,rounded=Math.round(value/100)*100;
add('Rounding',`Round ${value} to the nearest hundred.`,rounded,'Find the hundreds on either side.','Look at the tens digit: 5 or more rounds up.',`${value} rounds to ${rounded}.`);
}else{
const a=24+7*i,b=13+i,x=i+3,den=4*(i+2),p=10+5*i;
add('Multiplication',`A printer makes ${a} cards per minute for ${b} minutes. How many cards does it make?`,a*b,'Split one factor into tens and ones.','Multiply the parts and add the products.',`${a} × ${b} = ${a*b} cards.`);
add('Division',`A warehouse packs ${b*(a+5)} bottles into boxes of ${b}. How many boxes are filled?`,a+5,'Find how many equal groups fit.','Check by multiplying boxes by bottles per box.',`${b*(a+5)} ÷ ${b} = ${a+5} boxes.`);
add('Order of operations',`Evaluate (${a} − ${x}) × 3 + ${b}.`,(a-x)*3+b,'Calculate inside parentheses first.','Then multiply before adding.',`(${a} − ${x}) × 3 + ${b} = ${(a-x)*3+b}.`);
add('Negative numbers',`A submarine is at −${a} metres relative to sea level and descends ${b} metres. What is its new position in metres?`,-a-b,'Descending moves farther below zero.','Subtract the descent from the starting position.',`−${a} − ${b} = −${a+b} metres.`);
add('Adding fractions',`Add 1/4 and ${x}/${den}. Give your answer as a fraction.`,.25+x/den,'Use a common denominator.',`1/4 = ${den/4}/${den}.`,`${den/4}/${den} + ${x}/${den} = ${den/4+x}/${den}.`);
add('Subtracting fractions',`A tank is 3/4 full. You use ${x}/${den} of a full tank. What fraction remains?`,.75-x/den,'Use a common denominator.',`3/4 = ${3*den/4}/${den}.`,`${3*den/4}/${den} − ${x}/${den} = ${3*den/4-x}/${den}.`);
add('Fractions of quantities',`Of ${den*7} seedlings, ${x}/${den} are herbs. How many are herbs?`,x*7,'Find one equal fraction part.',`Divide ${den*7} by ${den}, then multiply by ${x}.`,`${den*7} ÷ ${den} × ${x} = ${x*7} herbs.`);
add('Multiplying fractions',`A garden covers ${x}/${x+2} of a plot. Half of the garden grows beans. What fraction of the plot grows beans?`,x/(2*(x+2)),'Find half of the garden fraction.','Multiply numerators and denominators.',`${x}/${x+2} × 1/2 = ${x}/${2*(x+2)}.`);
const cents=475+23*i,other=268+31*i;
add('Subtracting decimals',`A rope is ${(cents/100).toFixed(2)} metres long. Cut off ${(other/100).toFixed(2)} metres. How many metres remain?`,(cents-other)/100,'Line up the decimal points.','Subtract hundredths, tenths and ones, exchanging when necessary.',`${(cents/100).toFixed(2)} − ${(other/100).toFixed(2)} = ${((cents-other)/100).toFixed(2)} metres.`);
if(i<4){
const dec=35+5*i;
add('Comparing values',`Which is smaller: ${dec}% or 0.${dec+5}? Enter the smaller value as a percentage or decimal.`,dec/100,'Write both values as hundredths.',`0.${dec+5} is ${dec+5}%.`,`${dec}% is smaller than ${dec+5}%.`);
}else{
add('Subtracting decimals','A parcel has mass 8.25 kg before 2.68 kg is removed. What is its remaining mass in kilograms?',5.57,'Align the decimal points.','Exchange one tenth for ten hundredths.','8.25 − 2.68 = 5.57 kg.');
}
add('Adding decimals',`A hiker walks ${(cents/100).toFixed(2)} km, then ${(other/100).toFixed(2)} km. How many kilometres altogether?`,(cents+other)/100,'Align decimal points.','Add by place value, regrouping where needed.',`${(cents/100).toFixed(2)} + ${(other/100).toFixed(2)} = ${((cents+other)/100).toFixed(2)} km.`);
add('Multiplying decimals',`One bottle holds ${(1.35+.1*i).toFixed(2)} litres. How many litres do ${x} bottles hold?`,(135+10*i)*x/100,'Multiply as whole hundredths first.','Divide the result by 100 to get litres.',`${((135+10*i)/100).toFixed(2)} × ${x} = ${(135+10*i)*x/100} litres.`);
add('Percentages',`A class plants ${a*10} seeds. ${p}% sprout. How many seeds sprout?`,a*p/10,'Percent means out of 100.','Divide the total by 100 and multiply by the percentage.',`${a*10} × ${p}/100 = ${a*p/10} seeds.`);
add('Comparing values',`Which is greater: ${x}/${x+2} or 0.5? Enter the greater value as a fraction or decimal.`,x/(x+2),'Write 0.5 as one half.',`Half of ${x+2} is ${(x+2)/2}; compare that with ${x}.`,`${x}/${x+2} is greater than 1/2.`);
add('Ratios',`Red and yellow beads are in a ${x}:2 ratio. There are ${(x+2)*6} beads altogether. How many are red?`,x*6,'Add the ratio parts.',`Divide ${(x+2)*6} into ${x+2} parts, then take ${x} parts.`,`${(x+2)*6} ÷ ${x+2} × ${x} = ${x*6} red beads.`);
add('Unit rates',`A cyclist travels ${x*18} km in ${x} hours. At the same speed, how far in ${x+2} hours?`,18*(x+2),'Find the distance travelled in one hour.',`Divide ${x*18} by ${x}, then multiply by ${x+2}.`,`18 × ${x+2} = ${18*(x+2)} km.`);
add('One-step equations',`Solve x − ${b} = ${a}.`,a+b,'Undo subtraction with addition.',`Add ${b} to both sides.`,`x = ${a} + ${b} = ${a+b}.`);
add('Two-step equations',`Solve ${x}x + ${b} = ${x*8+b}.`,8,'Subtract the constant from both sides.',`Then divide both sides by ${x}.`,`x = (${x*8+b} − ${b}) ÷ ${x} = 8.`);
add('Sequences',`A sequence begins ${x}, ${x+6}, ${x+12}, ${x+18}. What is its 12th term?`,x+66,'The difference is 6.','From the first to the twelfth term there are 11 increases.',`${x} + 11 × 6 = ${x+66}.`);
add('Area and perimeter',`A rectangle has length ${a} m and width ${b} m. Enter its area, then its perimeter, separated by a comma.`,[a*b,2*(a+b)],'Area is length times width.','Perimeter is twice the sum of length and width.',`Area = ${a} × ${b} = ${a*b} m²; perimeter = 2 × (${a} + ${b}) = ${2*(a+b)} m.`);
add('Volume',`A box measures ${x} cm by ${x+2} cm by ${x+4} cm. What is its volume in cubic centimetres?`,x*(x+2)*(x+4),'Find the area of one rectangular layer.','Multiply by the number of layers.',`${x} × ${x+2} × ${x+4} = ${x*(x+2)*(x+4)} cm³.`);
const angle=35+7*i,angle2=55+3*i;
add('Angles',`Two angles in a triangle are ${angle}° and ${angle2}°. What is the remaining angle?`,180-angle-angle2,'The angles of a triangle total 180°.','Subtract both known angles from 180°.',`180 − ${angle} − ${angle2} = ${180-angle-angle2}°.`);
}
}
return bank;
}

const questionsByAge={'5-6':buildEarlyQuestions('5-6'),'7-8':buildEarlyQuestions('7-8'),'9-10':youngerQuestions,'11-12':olderQuestions};
AGE_LEVELS.forEach(level=>questionsByAge[level].push(...buildAdditionalQuestions(level)));
// IDs 0–99 retain their original destinations and saved progress.
locations.forEach((location,island)=>location.ids.push(...Array.from({length:20},(_,j)=>100+island*20+j)));

let questions=questionsByAge[ageLevel];

function switchAge(level){
if(!AGE_LEVELS.includes(level)||level===ageLevel)return;
if(voyage){toast('Choose your math level after the ferry arrives.');$('#ageLevel').value=ageLevel;return;}if(boating||swimming)returnBoat();save();adminMode=false;ageLevel=level;KEY=progressKey();currentProfile().age=level;
try{localStorage.setItem('skyseed-age',level);}catch{storageOK=false;}
cancelFlash();closeMapPanel();stopFishing();clearLochDragon();clearBlueMarlin();resetPetDragon();resetRocket();resetFlight();resetCrossing();resetYacht();leaveBaja();leaveRedlineRace();resetWatersports();resetSurfing();resetVolleyball();resetFrisbee();resetSunbathers();resetBeachLifeguards();goggleToss=null;swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;boatPosition={...BOAT_MOORING};resetBoatMotion();state=loadProgress();restoreParkedBoat();pendingCast=null;questions=questionsByAge[level];
player.x=Number.isFinite(state.x)?state.x:230;player.y=Number.isFinite(state.y)?state.y:176;
restoreVillage();active=0;answerComplete=false;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
update();toast(`Ages ${level.replace('-','–')} selected. Your adventure is ready!`);
}
function save(){state.jetski=state.jetski===true||currentProfile().jetski===true;currentProfile().jetski=state.jetski;if(qualifiesForSpeedboat(state))state.speedboat=true;state.speedboat=state.speedboat===true||currentProfile().speedboat===true;currentProfile().speedboat=state.speedboat;if(surfSession)state.surfBest=Math.max(state.surfBest||0,Math.floor(surfSession.score));state.beachPass=state.beachPass===true||currentProfile().beachPass===true;currentProfile().beachPass=state.beachPass;if(typeof boatPosition!=="undefined"&&(state.boatIsland||state.beachAnchor||activeVessel==='ferry'&&state.ferryRemaining>0))state.parkedBoat={...boatPosition,heading:boatMotion.heading,vessel:activeVessel};currentProfile().power=state.power;state.ferryAboard=boating&&activeVessel==='ferry';if(state.ferryAboard)state.ferryPose={...boatPosition,heading:boatMotion.heading};state.x=planeSession||skydive?PLANE_DOCK.x:yachtSession||yachtSwim?YACHT_DOCK.x:rocketSession?rocketSession.safe.x:rocketRecovery?ROCKET_SAFE.x:windsurfSession?windsurfSession.safe.x:typeof wakeboardCrash!=='undefined'&&wakeboardCrash?wakeboardCrash.safe.x:frisbeeGame?frisbeeGame.exit.x:surfSession?surfSession.safe.x:typeof frisbeeGame!=='undefined'&&frisbeeGame?frisbeeGame.exit.x:typeof volleyball!=='undefined'&&volleyball?volleyball.exit.x:beachTransfer?(beachTransfer.boarding?beachTransfer.from.x:beachTransfer.to.x):typeof wakeboardRide!=='undefined'&&wakeboardRide?wakeboardRide.safe.x:typeof dragonFlight!=='undefined'&&dragonFlight?dragonFlight.safe.x:typeof boating!=='undefined'&&(boating||swimming)?boatHomeDock().x:typeof voyage!=='undefined'&&voyage?voyage.from.x:typeof walkingHop!=='undefined'&&walkingHop?walkingHop.from.x:player.x;state.y=planeSession||skydive?PLANE_DOCK.y:yachtSession||yachtSwim?YACHT_DOCK.y:rocketSession?rocketSession.safe.y:rocketRecovery?ROCKET_SAFE.y:windsurfSession?windsurfSession.safe.y:typeof wakeboardCrash!=='undefined'&&wakeboardCrash?wakeboardCrash.safe.y:frisbeeGame?frisbeeGame.exit.y:surfSession?surfSession.safe.y:typeof frisbeeGame!=='undefined'&&frisbeeGame?frisbeeGame.exit.y:typeof volleyball!=='undefined'&&volleyball?volleyball.exit.y:beachTransfer?(beachTransfer.boarding?beachTransfer.from.y:beachTransfer.to.y):typeof wakeboardRide!=='undefined'&&wakeboardRide?wakeboardRide.safe.y:typeof dragonFlight!=='undefined'&&dragonFlight?dragonFlight.safe.y:typeof boating!=='undefined'&&(boating||swimming)?boatHomeDock().y-(boatHomeDock()===fishingDock?8:18):typeof voyage!=='undefined'&&voyage?voyage.from.y-18:typeof walkingHop!=='undefined'&&walkingHop?walkingHop.from.y:player.y;try{localStorage.setItem(KEY,JSON.stringify(state));currentProfile().age=ageLevel;localStorage.setItem(PROFILE_KEY,JSON.stringify({active:profileId,profiles}));storageOK=true;}catch{storageOK=false;}$('#saveState').textContent=storageOK?'✓ Saved':'Session only';}
// Keep status announcements available to screen readers without interrupting play.
function toast(msg){$('#toast').textContent=msg;}
let audio;function chime(){if(!state.sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();[523,659,784].forEach((f,i)=>{let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.035,audio.currentTime+i*.1);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+i*.1+.4);o.connect(g).connect(audio.destination);o.start(audio.currentTime+i*.1);o.stop(audio.currentTime+i*.1+.4);});}catch{}}
function update(){updateJetskiUI();updateSpeedboatUI();updateSurfUI();updateBeachPassGear();updateWakeboardUI();updatePowerMeter();updateProfileUI();syncSquishies();updateFishing();$('#ageLevel').value=ageLevel;save();updateSquishies();$('#crystals').textContent=state.crystals;$('#solvedCount').textContent=`${state.solved.length} / ${questions.length}`;$('#discoveryBar').style.width=state.solved.length/questions.length*100+'%';$('#discoveryGauge').setAttribute('aria-valuemax',questions.length);$('#discoveryGauge').setAttribute('aria-valuenow',state.solved.length);$('#restoreCount').textContent=state.upgrades.length+' / 3';$('#restoreBar').style.width=state.upgrades.length/3*100+'%';$('#upgrades').innerHTML=upgrades.map(u=>`<div class="upgrade"><span class="upgrade-icon">${u.icon}</span><div><h3>${u.name}</h3><small>${state.upgrades.includes(u.id)?'Restored. Looking lovely!':u.sub}</small></div><button data-upgrade="${u.id}" ${state.upgrades.includes(u.id)?'disabled':''}>${state.upgrades.includes(u.id)?'✓':u.cost+' ◆'}</button></div>`).join('');document.querySelectorAll('[data-upgrade]').forEach(b=>b.onclick=()=>buy(b.dataset.upgrade));$('#soundBtn').innerHTML=RAIL_SOUND_ICON+'<span>Sound '+(state.sound?'on':'off')+'</span><span class="submenu-arrow" aria-hidden="true">›</span>';$('#soundBtn').setAttribute('aria-label',state.sound?'Disable sound':'Enable sound');}
function buy(id){const u=upgrades.find(u=>u.id===id);if(state.upgrades.includes(id))return;if(state.crystals<u.cost){toast(`You need ${u.cost-state.crystals} more crystals. Visit a glowing marker to earn them!`);return;}state.crystals-=u.cost;state.upgrades.push(id);update();chime();toast(`${u.name} restored! ${id==='bridge'?'Crystal cavern is now open.':'Your island feels more like home.'}`);}
function visit(index){
if(beachTransfer||volleyball||frisbeeGame)return;
if(index===allIslands.indexOf(mainlandBeach)){toast('Mainland Beach is on the southern coast. Buy a beach pass for 50 crystals, then anchor a boat near the beach.');return;}
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
if(index>=locations.length){visitBoatIsland(index-locations.length);return;}
if(voyage||shoreRecovery)return;stopFishing();if(boating||swimming)returnBoat();
const loc=locations[index];state.boatIsland=null;
if(index===4&&!onFinalIsland()){openFerry();return;}
player.x=loc.x;player.y=loc.y+48;save();openDiscoverySite(loc);
}

const RAIL_SOUND_ICON="<svg class=\"pixel-icon\" viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\" focusable=\"false\" shape-rendering=\"crispEdges\"><path fill=\"#608376\" d=\"M3 9h5V6h3V3h3v18h-3v-3H8v-3H3z\"/><path fill=\"#b08c54\" d=\"M17 7h2v10h-2zM21 4h2v16h-2z\"/></svg>";
const RAIL_GROUPS=['explore','island','water','education','settings'];
let activeSubmenu=null;
function closeSubmenu(){for(const group of RAIL_GROUPS){$('#'+group+'Submenu').hidden=true;$('#'+group+'MenuBtn').setAttribute('aria-expanded','false');}activeSubmenu=null;}
function toggleSubmenu(group){if(!RAIL_GROUPS.includes(group))return;const wasOpen=activeSubmenu===group;closeMapPanel();keys.clear();if(wasOpen)return;activeSubmenu=group;$('#'+group+'Submenu').hidden=false;$('#'+group+'MenuBtn').setAttribute('aria-expanded','true');}
const MAP_PANELS=['settingsPanel','upgradesPanel','journal','stash','ferry','welcome','catchHistory'];
let activeMapPanel=null;
function closeMapPanel(id=activeMapPanel){closeSubmenu();if(!id)return;$('#'+id).hidden=true;if(activeMapPanel===id)activeMapPanel=null;for(const buttonId of ['settingsBtn','upgradesBtn','journalBtn','quickStashBtn','mapHelp','catchHistoryBtn'])$('#'+buttonId).setAttribute('aria-expanded','false');}
function openMapPanel(id){if(!MAP_PANELS.includes(id))return;closeMapPanel();keys.clear();activeMapPanel=id;$('#'+id).hidden=false;const trigger={settingsPanel:'settingsBtn',upgradesPanel:'upgradesBtn',journal:'journalBtn',stash:'quickStashBtn',welcome:'mapHelp',catchHistory:'catchHistoryBtn'}[id];if(trigger)$('#'+trigger).setAttribute('aria-expanded','true');}
function toggleMapPanel(id){if(activeMapPanel===id)closeMapPanel();else openMapPanel(id);}
function closeSurface(id){if(MAP_PANELS.includes(id))closeMapPanel(id);else $('#'+id).close();}
function openTimesTables(){
closeMapPanel();keys.clear();
const numbers=Array.from({length:12},(_,i)=>i+1);
$('#timesTableGrid').innerHTML='<caption>Multiplication reference · 1 × 1 through 12 × 12</caption><thead><tr><th scope="col" aria-label="Multiply">×</th>'+numbers.map(n=>`<th scope="col">${n}</th>`).join('')+'</tr></thead><tbody>'+numbers.map(row=>`<tr><th scope="row">${row}</th>${numbers.map(col=>`<td>${row*col}</td>`).join('')}</tr>`).join('')+'</tbody>';
$('#timesTables').showModal();
}
$('#timesTablesBtn').onclick=openTimesTables;
function openEducationGuide(id){
closeMapPanel();keys.clear();
$('#educationMenuBtn').focus();
$('#'+id).showModal();
}
$('#metricsGuideBtn').onclick=()=>openEducationGuide('metricsGuide');
$('#moneyGuideBtn').onclick=()=>openEducationGuide('moneyGuide');
let active=0,hintStep=0,work={},answerComplete=false,activeDiscoverySite=null;
function openQuestion(i,site=null){
  activeDiscoverySite=site;closeMapPanel();answerComplete=false;
  active=i;hintStep=0;work={};
  const q=questions[i],loc=site??locations.find(l=>l.ids.includes(i)),job=jobFor(q,loc);
  const placeholder=Array.isArray(q.answer)?'Area, perimeter':q.kind==='compare'?'Select a value above':['5-6','7-8'].includes(ageLevel)?'Your answer':'Fractions welcome';
  $('#challengeCategory').textContent=loc.name+' / '+q.skill;
  $('#challengeBody').innerHTML=`<h2 id="challengeTitle">${q.title}</h2>
    ${chat(loc,q.q)}${job?jobControls(job,q):replyChoices(q)}
    <details class="tool" ${!job||q.visual?'open':''}><summary>Explorer’s workbench</summary><div id="workbench"></div></details>
    <form class="answer-form" id="answerForm"><label for="answer">Your answer</label>
    <div class="answer-controls"><input id="answer" autocomplete="off" placeholder="${placeholder}" required>
    <button class="primary" type="submit">${job?'Send it':'Tell '+speaker(loc)[0]} ↗</button></div></form>
    <div id="feedback" class="feedback" aria-live="polite"></div><button id="hintBtn" class="text-button">A little hint?</button><div id="hint"></div>`;
  renderTool(q);
  if(job)wireJob();
  else for(const button of document.querySelectorAll('[data-reply]'))button.onclick=()=>{setAnswer(button.dataset.reply);checkAnswer();};
  $('#answerForm').onsubmit=e=>{e.preventDefault();checkAnswer();};
  $('#hintBtn').onclick=()=>{
    const hints=Array.isArray(q.hint)?q.hint:[q.hint];
    $('#hint').innerHTML=`<div class="hint-box">${hints[Math.min(hintStep++,hints.length-1)]}</div>`;
    $('#hintBtn').disabled=hintStep>=hints.length;
    $('#hintBtn').textContent=hintStep>=hints.length?'Hint shown':'Another hint';
  };
  if(!$('#challenge').open)$('#challenge').showModal();
  if(!job&&!document.querySelector('[data-reply]'))$('#answer').focus({preventScroll:true});
  $('#challenge').scrollTop=0;
}
function setAnswer(v){$('#answer').value=v;}
function renderTool(q){const w=$('#workbench');const button=(label,fn)=>{const b=document.createElement('button');b.className='tile';b.textContent=label;b.onclick=fn;return b;};
if(q.kind==='guided'){w.innerHTML=(q.visual?`<div class="math-picture">${escapeHTML(q.visual)}</div>`:'')+'<div class="visual-result">Work through the problem, then enter your answer below. Use a hint if you need a starting point.</div>';}
else if(q.kind==='fraction'){let selected=new Set(Array.from({length:q.initial},(_,i)=>i));w.innerHTML='<div class="fraction-grid"></div><p class="visual-result"></p>';const draw=()=>{w.querySelector('.visual-result').textContent=`${selected.size} of ${q.den} equal parts selected`;};for(let i=0;i<q.den;i++){const b=button(' ',()=>{selected.has(i)?selected.delete(i):selected.add(i);b.classList.toggle('selected',selected.has(i));draw();setAnswer(selected.size+'/'+q.den);});b.classList.toggle('selected',selected.has(i));b.setAttribute('aria-label','Toggle fraction piece '+(i+1));w.querySelector('.fraction-grid').append(b);}draw();}
else if(q.kind==='groups'){let n=0;w.innerHTML=`<p style="text-align:center;margin-top:0">${q.division?'Build equal shares until the total reaches 156.':`Build ${q.a} groups of ${q.b}.`}</p><div class="step-row" id="groupControls"></div><div class="visual-result" id="groupOutput"></div>`;const draw=()=>{$('#groupOutput').innerHTML=`${q.division?q.a+' creatures × '+n+' berries':n+' groups × '+q.b} = <strong>${+(n*(q.division?q.a:q.b)).toFixed(2)}</strong> ${q.unit}`;};$('#groupControls').append(button('−',()=>{n=Math.max(0,n-1);draw();}),button('+ '+(q.division?'berry per creature':'group'),()=>{n=Math.min(30,n+1);draw();}));draw();}
else if(q.kind==='line'||q.kind==='angle'||q.kind==='rate'||q.kind==='sequence'){const min=q.min??(q.kind==='sequence'?1:0),max=q.max??(q.kind==='angle'?180:q.kind==='rate'?6:10);w.innerHTML=`<input aria-label="${q.kind==='sequence'?'Day':q.kind==='rate'?'Hours':'Number line'}" type="range" min="${min}" max="${max}" value="${q.start??min}"><div class="visual-result"></div>`;const draw=()=>{let v=+w.querySelector('input').value;w.querySelector('.visual-result').textContent=q.kind==='sequence'?`Day ${v}: ${4*v+1} crystals (+4 each day)`:q.kind==='rate'?`${v} hours × 28 km/hour = ${v*28} km`:q.kind==='angle'?`48° + 67° + ${v}° = ${115+v}° (target: 180°)`:`${v}°C · moved ${v-q.start} steps from ${q.start}°C`;};w.querySelector('input').oninput=draw;draw();}
else if(q.kind==='balance'){w.innerHTML=`<div class="step-row">⚖ ${q.mult===1?'x':q.mult+'x'} + ${q.offset} = ${q.total}</div><div class="visual-result">Keep both sides equal as you work out the missing number.</div>`;}
else if(q.kind==='order'){w.innerHTML='<div class="step-row">8 + 3 × (12 − 7)</div><div class="visual-result">Start with parentheses, then multiplication, then addition.</div>';}

else if(q.kind==='partition'||q.kind==='ratio'){let chosen=new Set(),parts=q.parts??5;w.innerHTML='<div class="tiles"></div><div class="visual-result"></div>';const draw=()=>{w.querySelector('.visual-result').textContent=`${chosen.size} selected groups × 4 = ${chosen.size*4} ${q.kind==='ratio'?'berries':'eggs'}`;};for(let i=0;i<parts;i++){const b=button(q.kind==='ratio'?(i<2?'Red':'Blue'):'◈ ◈ ◈ ◈',()=>{chosen.has(i)?chosen.delete(i):chosen.add(i);b.classList.toggle('selected',chosen.has(i));draw();});w.querySelector('.tiles').append(b);}draw();}
else if(q.kind==='area'){let rows=new Set();w.innerHTML='<div id="areaGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px"></div><div class="visual-result">Select rows to shade the fruit-growing overlap.</div>';for(let r=0;r<4;r++)for(let c=0;c<3;c++){let b=button(c<2?'Garden':'Field',()=>{rows.has(r)?rows.delete(r):rows.add(r);w.querySelectorAll('[data-row]').forEach(el=>el.classList.toggle('selected',rows.has(+el.dataset.row)&&+el.dataset.col<2));w.querySelector('.visual-result').textContent=`${rows.size*2} of 12 cells overlap`;});b.dataset.row=r;b.dataset.col=c;if(c===2)b.style.opacity='.45';w.querySelector('#areaGrid').append(b);}}
else if(q.kind==='compare'){w.innerHTML='<div class="tiles"></div><div class="visual-result">Choose a value to compare on a 0–100 scale.</div>';[['3/5',60],['0.58',58],['62%',62]].forEach(([label,v])=>{let b=button(label,()=>{w.querySelectorAll('button').forEach(b=>b.classList.remove('selected'));b.classList.add('selected');w.querySelector('.visual-result').textContent=`${label} = ${v}/100`;setAnswer(label);});w.querySelector('.tiles').append(b);});}
else if(q.kind==='percent'){let removed=false;const draw=()=>{w.innerHTML='<div class="tiles"></div><div class="visual-result"></div>';for(let i=0;i<4;i++){const b=button(removed&&i===3?'Discount':'20 ◆',()=>{removed=!removed;draw();});if(removed&&i===3)b.style.opacity='.35';w.querySelector('.tiles').append(b);}w.querySelector('.visual-result').textContent=removed?'Pay for 3 quarters: 20 + 20 + 20':'Each quarter is 25% of the original 80 crystals. Tap to remove one.';};draw();}
else if(q.kind==='rectangle'||q.kind==='volume'){let layers=1;const draw=()=>{w.innerHTML=`<div style="display:grid;grid-template-columns:repeat(${q.kind==='rectangle'?9:5},1fr);gap:3px;max-width:330px;margin:auto">${Array.from({length:q.kind==='rectangle'?54:15},()=>'<span style="height:15px;background:#8da976;border:1px solid #6b8d56"></span>').join('')}</div><div class="visual-result">${q.kind==='rectangle'?'9 columns × 6 rows · trace four sides: 9 + 6 + 9 + 6':`Layer ${layers} of 2 · ${layers} × 15 unit cubes`}</div><div class="tiles" style="margin-top:10px"></div>`;w.querySelector('.tiles').append(button(q.kind==='rectangle'?'Trace the boundary':'Add / remove a layer',()=>{if(q.kind==='rectangle'){w.firstElementChild.style.outline='3px solid #b18049';}else{layers=layers===1?2:1;draw();}}));};draw();}
else if(q.kind==='decimal'){w.innerHTML='<div class="step-row" style="font-family:monospace;white-space:pre">  3.75\n+ 2.60\n──────</div><div class="tiles" style="margin-top:12px"></div><div class="visual-result">Select a place value to work through the addition.</div>';[['Hundredths','5 + 0 = 5 hundredths'],['Tenths','7 + 6 = 13 tenths. Regroup 10 tenths as 1 whole.'],['Ones','3 + 2 + 1 carried = 6 ones']].forEach(([label,text])=>w.querySelector('.tiles').append(button(label,()=>w.querySelector('.visual-result').textContent=text)));}}
function parseNumber(s){s=s.trim().replaceAll('−','-');if(s.endsWith('%'))return Number(s.slice(0,-1))/100;if(/^[-+]?\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(s)){const [a,b]=s.split('/').map(Number);return b?a/b:NaN;}return s===''?NaN:Number(s);}
function animateCrystalReward(total,gain){
const counter=$('#rewardTotal');
const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
counter.textContent=reduced?total:total-gain;
if(reduced)return;
for(let i=1;i<=gain;i++)setTimeout(()=>{
// A new question or closed dialog must never receive a stale animation update.
if($('#rewardTotal')!==counter||!$('#challenge').open)return;
counter.textContent=total-gain+i;
},400+(i-1)*180);
}
function checkAnswer(){if(answerComplete)return;const q=questions[active],raw=$('#answer').value;let correct;if(Array.isArray(q.answer)){const a=raw.split(/[,;]/).map(parseNumber);correct=a.length===2&&a.every((n,i)=>Math.abs(n-q.answer[i])<.00001);}else correct=Math.abs(parseNumber(raw)-q.answer)<.00001;const loc=activeDiscoverySite??locations.find(l=>l.ids.includes(active));
const key='math-'+active;
const first=!state.solved.includes(active),eligible=first||state.solved.length===questions.length;
if(!correct){
  missTask(key,q.skill);
  $('#feedback').className='feedback error';
  retryChoices(loc,retryMessage(key,eligible),()=>$('#hintBtn').onclick(),()=>loc.ids.length===1?routeGame(loc,false):tryAnother(loc));
  return;
}
answerComplete=true;
const {energy,crystals}=completeTask(key,q.skill);
const thanks=chat(loc,'That works! '+q.explain);
const progress=recordHelp(loc);
const gain=eligible?crystals:0,previousSquishies=earnedSquishies();
if(first)state.solved.push(active);
state.crystals+=gain;state.earnedCrystals+=gain;
const unlocked=earnedSquishies()>previousSquishies?squishies[previousSquishies]:null;update();chime();
const next=loc.ids.find(i=>!state.solved.includes(i))??loc.ids[(loc.ids.indexOf(active)+1)%loc.ids.length];
$('#challengeBody').innerHTML=`<div class="celebration discovery-result">
<h2 id="challengeTitle">${first?'Discovery made!':'Practice complete!'}</h2>
<div class="discovery-answer">${thanks}</div><p>${progress}</p>
${gain?`<div class="crystal-reward" role="status" aria-label="${gain} crystals collected. Your total is ${state.crystals} crystals."><div class="crystal-shower" aria-hidden="true">${Array.from({length:gain},(_,i)=>`<span class="reward-crystal" style="--i:${i}">◆</span>`).join('')}</div><div class="reward-balance" aria-hidden="true"><b class="reward-gain">+${gain} crystals</b><span class="reward-total">Total <strong id="rewardTotal">${state.crystals-gain}</strong></span></div></div>`:eligible?'<p class="practice-note">No crystals this round. Try a new question for full rewards!</p>':'<p class="practice-note">Already discovered · keep practicing!</p>'}
${unlocked?`<div class="squishy-unlock" role="status">${squishyArt(unlocked)}<div class="eyebrow">NEW SQUISHY · ${earnedSquishies()*50} CRYSTALS EARNED</div><h3>${unlocked.name}</h3>${unlocked.detail?`<p>${unlocked.detail}</p>`:""}<p>Tucked safely into your secret stash!</p></div>`:""}
${state.solved.length===questions.length?`<div class="completion">All ${questions.length} discoveries made! Your journal is full of new ideas. Revisit any challenge to earn up to 5 more crystals!</div>`:''}
<p class="practice-note">${energyResult(energy)}</p>
<div class="discovery-actions"><button class="primary" id="nextQuestion" aria-keyshortcuts="Enter"><span>Next discovery</span><kbd>Enter</kbd></button><button id="backIsland" aria-keyshortcuts="Escape"><span>Keep exploring</span><kbd>Esc</kbd></button></div>
</div>`;
if(gain)animateCrystalReward(state.crystals,gain);
$('#nextQuestion').onclick=()=>activeDiscoverySite?offerRequest(loc):openQuestion(next);
$('#backIsland').onclick=()=>$('#challenge').close();
$('#challenge').onkeydown=e=>{
if(!answerComplete||!$('#challenge').open||e.altKey||e.ctrlKey||e.metaKey)return;
if(e.key==='Escape'){e.preventDefault();if(!e.repeat)$('#backIsland').onclick();}
else if(e.key==='Enter'&&(!e.target?.tagName||e.target.tagName!=='BUTTON'||e.target.id==='nextQuestion')){e.preventDefault();if(!e.repeat)$('#nextQuestion').onclick();}
};
$('#nextQuestion').focus();
}
function journal(){if(snow){villageJournal();return;} $('#journalList').innerHTML=locations.map((l,i)=>`<button class="journal-row" data-location="${i}"><span style="font-size:24px">${l.icon}</span><span><strong>${l.name}</strong><small>${l.ids.map(n=>questions[n].skill).slice(0,2).join(' · ')}</small></span><span class="badge">${l.ids.filter(n=>state.solved.includes(n)).length} / ${l.ids.length} ↗</span></button>`).join('');document.querySelectorAll('[data-location]').forEach(b=>b.onclick=()=>{closeMapPanel('journal');visit(+b.dataset.location);});$('#journalList').innerHTML+=boatIslands.map((l,i)=>`<button class="journal-row" data-boat-island="${i}"><span style="font-size:24px">⚓</span><span><strong>${l.name}</strong><small>${l.id==='driftwood-isle'?'Flight School & floatplane · ':''}${state.boatIslandsVisited.includes(l.id)?'Visited · practice ashore':'Explore its shores to visit'}</small></span></button>`).join('');document.querySelectorAll('[data-boat-island]').forEach(b=>b.onclick=()=>visitBoatIsland(+b.dataset.boatIsland));$('#journalList').innerHTML+='<button class="journal-row" id="beachJournal"><span style="font-size:24px">☀</span><span><strong>Mainland Beach</strong><small>Southern coast · Maritime Museum, Snack Shack & Aquarium discoveries restore energy · beach pass 50 crystals</small></span></button>';$('#beachJournal').onclick=()=>{openBeachPassShop();toast('Sail to the southern coast, then press Q near the beach to anchor and go ashore.');};openMapPanel('journal');}
$('#profileSelect').onchange=e=>switchProfile(e.target.value);$('#saveProfile').onclick=editProfile;$('#createProfile').onclick=createProfile;$('#characterChoice').onchange=()=>renderCharacterPreview($('#characterChoice').value);
$('#startFlash').onclick=startFlash;$('#tradeGive').onchange=updateTradeOptions;$('#tradeSubmit').onclick=tradeSquishy;$('#flash').addEventListener('close',cancelFlash);$('#flash').addEventListener('cancel',cancelFlash);
$('#catchHistoryBtn').onclick=()=>{updateCatchHistory();toggleMapPanel('catchHistory');};$('#mapDockFishing').onclick=openFishing;$('#mapFishingBoat').onclick=launchBoat;$('#settingsBtn').onclick=()=>toggleMapPanel('settingsPanel');$('#upgradesBtn').onclick=()=>toggleMapPanel('upgradesPanel');$('#quickStashBtn').onclick=()=>{updateSquishies();toggleMapPanel('stash');};$('#mapBoatFish').onclick=openFishing;$('#mapBoatTrim').onclick=()=>{cycleBoatTrim();canvas.focus({preventScroll:true});};$('#mapBoatExit').onclick=exitBoat;$('#mapDive').onclick=diveFromIsland;$('#mapSharkExit').onclick=dismountShark;$('#mapBoatBoard').onclick=boardOwnBoat;$('#stopFishing').onclick=()=>{stopFishing();canvas.focus({preventScroll:true});};$('#buyJetski').onclick=buyJetski;$('#buyRod').onclick=buyRod;$('#buyLure').onclick=buyLure;$('#buyFerryPass').onclick=buyFerryTicket;$('#useFerryPass').onclick=()=>openFerry(true);$('#buyTicket').onclick=confirmFerryBoarding;$('#boardFerry').onclick=confirmFerryBoarding;$('#ageLevel').onchange=e=>{switchAge(e.target.value);openMapPanel('settingsPanel');};$('#stashBtn').onclick=()=>{updateSquishies();openMapPanel('stash');};$('#journalBtn').onclick=journal;$('#exploreBtn').onclick=()=>{if(snow){villageQuestion();return;}const next=locations.findIndex((l,i)=>l.ids.some(n=>!state.solved.includes(n)));if(next<0){journal();return;}visit(next);};$('#soundBtn').onclick=()=>{state.sound=!state.sound;update();chime();};$('#mapHelp').onclick=()=>snow?villageJournal():openMapPanel('welcome');document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeSurface(b.dataset.close));$('#resetBtn').onclick=()=>{keys.clear();$('#resetConfirm').showModal();$('#cancelReset').focus();};$('#cancelReset').onclick=()=>$('#resetConfirm').close();$('#confirmReset').onclick=()=>{if(!$('#resetConfirm').open)return;$('#resetConfirm').close();adminMode=false;cancelFlash();stopFishing();clearLochDragon();clearBlueMarlin();resetPetDragon();resetRocket();resetFlight();resetCrossing();resetYacht();leaveBaja();leaveRedlineRace();resetWatersports();resetSurfing();resetVolleyball();resetFrisbee();resetSunbathers();resetBeachLifeguards();goggleToss=null;state={...defaults,power:currentProfile().power,speedboat:currentProfile().speedboat===true,jetski:currentProfile().jetski===true,beachPass:currentProfile().beachPass===true,boatIslandsVisited:[],ferryTicket:false,solved:[],upgrades:[],catches:{}};pendingCast=null;boating=false;swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;restoreParkedBoat();player.x=230;player.y=176;restoreVillage();update();closeMapPanel('journal');toast('A fresh island adventure awaits.');};document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>{keys.clear();canvas.focus({preventScroll:true});}));
// Tiny original pixel-art world. All art is drawn locally; no image assets required.
const canvas=$('#world'),islandCanvasLabel=canvas.getAttribute?.('aria-label'),ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.imageSmoothingEnabled=false;let frame=0,near=-1;const keys=new Set();
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(Math.round(x),Math.round(y),rx,ry,0,0,Math.PI*2);ctx.fill();}
const mainPoly=[[50,139],[61,117],[74,116],[74,92],[99,80],[128,72],[151,77],[167,67],[197,70],[215,83],[246,79],[265,90],[282,92],[294,109],[318,111],[330,132],[346,141],[343,168],[357,182],[346,205],[329,211],[323,232],[297,239],[283,250],[250,251],[235,260],[206,256],[193,249],[166,251],[149,242],[125,243],[113,227],[86,223],[83,204],[64,198],[62,175],[48,163]];
const cavePoly=[[359,72],[374,58],[406,57],[425,71],[439,83],[436,112],[447,125],[431,145],[401,149],[380,135],[356,126],[350,101]];
function polygon(points,c,dy=0){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y+dy):ctx.moveTo(x,y+dy));ctx.closePath();ctx.fill();}
function inside(x,y,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],b=poly[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function treeRootY(t){return t.y+(t.kind==='palm'?18:13)*t.scale;}
function drawIslandTree(x,y,walkers){
const t=burnableTrees.get(`${x},${y}`),root=treeRootY(t);
function paint(){
if(drawBurningTree(x,y))return;
if(t.kind==='palm')drawPalmSprite(x,y);
else if(t.kind==='pine')drawPineSprite(x,y);
else drawTreeSprite(x,y,t.scale,t.kind==='orchard');
}
// Keep distant trees under map labels. Only nearby foreground trees can cover the walkers.
if(walkers&&root>player.y&&root-player.y<=48&&Math.abs(x-player.x)<=40)walkers.atDepth(root,paint);
else paint();
}
function drawTreeTrunk(){
ellipse(2,13,10,3.5,'#28574240');
ellipse(0,13,5,1.5,'#25483955');
polygon([[-5,13],[-2,10],[-2,5],[-7,0],[-5,-1],[0,3],[6,-2],[7,0],[3,5],[3,10],[6,13],[2,12],[1,14],[-2,12]],'#604532');
polygon([[-4,12],[-1,9],[-1,4],[-4,1],[1,4],[2,11],[1,13],[-1,11]],'#aa7241');
rect(-1,6,1,4,'#e3ac60');
}
function drawTreeSprite(x,y,s=1,orchard=false){
// Keep each tree's crown and sunlit shoots stable through burning and regrowth.
const variant=Math.abs(Math.round(x*13+y*7))%3;
const [shade,leaf,light,tip]=[
['#2e6947','#42894b','#73ac4d','#bbd76a'],
['#27654b','#368454','#61a957','#a3d273'],
['#396e3e','#588e40','#8eb64b','#d4dc6d']
][variant];
ctx.save();ctx.translate(x,y);ctx.scale(s,s);
drawTreeTrunk();
polygon([[-13,-4],[-13,-14],[-9,-19],[-3,-23],[7,-20],[12,-15],[14,-5],[10,1],[5,1],[2,4],[-5,3],[-7,0],[-10,0]],'#214f3b');
// Overlapping clumps have stepped edges and a darker, receding lower face.
function clump(cx,cy,size){
ctx.save();ctx.translate(cx,cy);ctx.scale(size,size);
polygon([[-8,2],[-8,-3],[-5,-6],[0,-7],[5,-6],[8,-2],[8,4],[5,7],[-2,7],[-5,5]],shade);
polygon([[-8,2],[-8,-3],[-5,-6],[0,-7],[5,-6],[7,-3],[4,2],[1,2],[-1,5],[-5,4]],leaf);
polygon([[-8,-1],[-8,-4],[-5,-4],[-5,-6],[-2,-6],[-2,-7],[3,-7],[5,-5],[1,-4],[-1,-1],[-4,-2],[-6,0]],light);
rect(-4,-5,3,1.5,tip);rect(-6,-3,2,1,tip);rect(2,0,2,1.5,light);
ctx.restore();
}
clump(6,-14+variant,.87);clump(-6,-10-variant,.95);
clump(7,-6,.82);clump(-2+variant,-5,.96);clump(variant*3-4,-21,1);
if(orchard)for(const [u,v] of [[-7,-10],[6,-6],[3,-17],[-2,-3]])drawMango(u,v);
ctx.restore();
}
function drawPineSprite(x,y){
ctx.save();ctx.translate(x,y);drawTreeTrunk();
for(let i=0;i<3;i++){
const w=10-i*2,base=6-i*6,top=base-14;
polygon([[-w,base],[-w+3,base-5],[-w+1,base-5],[0,top],[w-1,base-5],[w-3,base-5],[w,base],[4,base-1],[1,base+2],[-3,base-1]],'#1e5140');
polygon([[-w,base-1],[-w+4,base-6],[-w+2,base-6],[0,top],[w-2,base-5],[3,base-6],[5,base-2],[1,base-3],[0,base],[-3,base-3]],i===2?'#458e5b':'#327a50');
polygon([[-w,base-1],[-w+4,base-6],[-w+2,base-6],[0,top],[0,base-8],[-3,base-5],[-2,base-5]],i===2?'#a3c85f':'#71ab58');
polygon([[-2,base-2],[1,base-6],[0,base-1]],'#86b85d');
}
ctx.restore();
}
function drawPalmSprite(x,y){
ctx.save();ctx.translate(x,y);
ellipse(2,18,10,3,'#435b3e55');
polygon([[-4,18],[0,10],[-2,0],[2,0],[4,10],[2,18]],'#724933');
for(let i=0;i<5;i++){
const cx=1.7-Math.abs(i-2),cy=2+i*3;
polygon([[cx-2,cy],[cx+2,cy],[cx+1,cy+3],[cx-1.5,cy+2]],'#c9894b');
rect(cx-1,cy,2,1,'#f0c17a');
}
// Rotate split leaf blades around one crown, with the lower fronds in front.
for(const side of [-1,1])for(const [angle,length,face,rib] of [[-.7,15,'#438858','#91bc55'],[.09,18,'#2f774d','#7ab94b'],[.85,13,'#256249','#57a649']]){
ctx.save();ctx.scale(side,1);ctx.rotate(angle+side*.08);ctx.scale(length/18,1);
polygon([[0,0],[4,-4],[10,-5],[15,-3],[18,2],[14,0],[13,-2],[13,1],[10,0],[8,-2],[9,1],[5,0],[4,-1],[3,1]],face);
polygon([[0,0],[3,-5],[9,-6],[14,-4],[18,2],[13,-2],[9,-3],[5,-2]],rib);
polygon([[1,0],[6,-3],[12,-3],[7,-2]],'#c2d768');
ctx.restore();
}
for(const [cx,cy] of [[-2,1],[2,1],[0,3]]){
ellipse(cx,cy,2,2,'#774329');characterEllipse(cx-.5,cy-.5,1.3,1.2,'#d4923f');
}
ctx.restore();
}
function drawPane(x,y,w,h,frameColor='#744633'){
rect(x-1,y-1,w+2,h+2,frameColor);
rect(x,y,w,h,'#335768');
rect(x+1,y+1,w-1,h-1,'#69afbc');
polygon([[x+1,y+1],[x+w,y+1],[x+w-3,y+h*.45],[x+1,y+h*.66]],'#afdfd8');
polygon([[x+1,y+h*.65],[x+w*.53,y+1],[x+w*.78,y+1],[x+2,y+h-1]],'#eeffed99');
rect(x+w/2,y,1,h,frameColor);rect(x,y+h*.45,w,1,frameColor);
rect(x-2,y+h+1,w+4,2,'#975333');rect(x-2,y+h+1,w+4,1,'#ffdf9c');
}
function house(){
const built=state.upgrades.includes('cottage');
const wood=built?'#854430':'#71533c',wall=built?'#ffe2a3':'#cbb28a',tile=built?'#c45334':'#8b6c51';
ctx.save();ctx.translate(214,147);
ellipse(2,1,30,6,'#40592e50');
rect(-24,-35,49,35,wood);rect(-22,-34,44,31,wall);
for(let row=-30;row<-3;row+=4)rect(-22,row,44,1,'#a8724738');
rect(19,-33,5,32,'#62362344');rect(-22,-34,44,7,'#76422542');
for(let x=-24;x<24;x+=6)rect(x,-3,5,3,built?'#978169':'#897964');
// The gable projects forward from the ridge. Keep the loft above the quest marker.
polygon([[-31,-32],[-5,-59],[6,-59],[32,-32]],wood);
polygon([[-5,-59],[6,-59],[32,-33],[21,-33]],tile);
polygon([[-26,-32],[-5,-55],[17,-32]],wall);
for(let i=0;i<5;i++){
const x=-5+i*5,y=-59+i*5;
polygon([[x,y],[x+11,y],[x+16,y+5],[x+5,y+5]],i%2?tile:built?'#dc693d':'#9b7958');
rect(x,y,11,1,built?'#ffad63':'#bc9971');
}
polygon([[-31,-33],[-5,-59],[23,-32],[17,-32],[-5,-53],[-26,-32]],tile);
polygon([[-31,-33],[-5,-59],[22,-33],[-5,-56]],built?'#ffc06c':'#bd9f74');
rect(-31,-33,63,3,wood);rect(-31,-33,63,1,built?'#ffa557':'#b5946a');
ellipse(-5,-41,5,5,wood);ellipse(-5,-41,3.5,3.5,built?'#71b4bd':'#554838');
rect(-8,-41,7,1,wall);rect(-5,-44,1,7,wall);
for(const x of [-19,10]){
if(built){
for(const dx of [-3,9])rect(x+dx,-23,3,11,'#397476');
drawPane(x,-22,8,9);
rect(x-2,-10,12,3,'#a95436');rect(x-1,-10,10,1,'#ffaf64');
for(let i=0;i<5;i++){
rect(x-1+2*i,-12-i%2,3,3,i%2?'#44753c':'#78a341');
if(i%2===0)ellipse(x+2*i,-13,1.4,1.4,i?'#fff1a2':'#f06854');
}
}else{
rect(x,-23,9,11,'#564936');rect(x+1,-22,3,6,'#776c54');
polygon([[x-2,-18],[x+10,-21],[x+11,-18],[x-1,-15]],'#9c744a');
rect(x-1,-16,11,2,'#b98a5b');rect(x,-16,1,1,wood);rect(x+8,-16,1,1,wood);
}
}
rect(-7,-20,14,20,'#563834');rect(-5,-18,10,18,built?'#408386':'#896443');
for(const dx of [-4,-1,2])rect(dx,-17,1,16,'#381e2238');
rect(-5,-17,10,1,'#ffe69566');rect(2,-10,2,2,'#ffdc70');
rect(-9,0,18,3,'#876449');rect(-9,0,18,1,'#ebbe80');
if(built){
rect(12,-54,7,10,'#97432e');rect(12,-54,4,10,'#d77343');
rect(11,-56,9,3,wood);rect(11,-56,9,1,'#ffb875');
for(let i=0;i<3;i++)ellipse(16+i*2+Math.sin(frame/50+i)*2,-59-i*3,2+i,2+i*.5,'#fff8de88');
}else{
for(const [x,y] of [[-20,-34],[-15,-38],[15,-37],[21,-35]]){
rect(x,y,6,3,'#6a7843');rect(x+2,y-1,3,2,'#a1aa57');
}
}
ctx.restore();
}
function faceMovement(dx,dy){
if(!dx&&!dy)return;
// Keep the current axis for equal diagonal input so the view stays steady.
if(Math.abs(dx)===Math.abs(dy)){
if(player.facing==='left'||player.facing==='right')player.facing=dx<0?'left':'right';
else player.facing=dy<0?'up':'down';
}else player.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
}
const WALK_STRIDE=40;
let walkMotion={phase:0,moving:false,x:player.x,y:player.y};
function recordWalkingMovement(from){
const distance=Math.hypot(player.x-from.x,player.y-from.y);
walkMotion.moving=distance>.001&&!swimming&&!boating&&!dragonFlight&&!wakeboardRide&&!surfSession;
if(walkMotion.moving)walkMotion.phase=(walkMotion.phase+distance/WALK_STRIDE*Math.PI*2)%(Math.PI*2);
walkMotion.x=player.x;walkMotion.y=player.y;
}
function walkingPhase(){
if(!walkMotion.moving||swimming||boating||dragonFlight||wakeboardRide||surfSession||shoreClimb||shoreRecovery||beachTransfer||volleyball?.phase==='finished'||document.querySelector('dialog[open]'))return null;
// Teleports and render calls do not count as footsteps.
if(Math.hypot(player.x-walkMotion.x,player.y-walkMotion.y)>.001)return null;
return walkMotion.phase;
}
function walkingStep(phase=walkingPhase()){return Math.sin(phase??0)*1.5;}
// Character details retain fractional coordinates so joints move smoothly at any zoom.
function characterRect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function characterEllipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function characterLimb(points,color,width){
ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.stroke();
}
function characterHead(x,y,hair,skin,facing='down',longHair=false,sway=0){
const side=facing==='left'||facing==='right',back=facing==='up';
ctx.save();ctx.translate(x,y);if(facing==='left')ctx.scale(-1,1);
if(longHair){
polygon([[-4,-4],[-5.3,-1],[-5.8+sway,5],[-6.5+sway,6.6],[-3.8+sway,6],[-2+sway,7.6],[0,2]],hair);
characterLimb([[-4.3,-1],[-4.6+sway,4.7]],'#ffffff26',.8);
}
characterEllipse(0,-.35,4.8,5.1,hair);
if(!back){
characterEllipse(side?.55:0,.9,4.15,4.15,skin);
for(const ear of side?[-2.5]:[-4,4]){
characterEllipse(ear,.8,1.15,1.45,skin);characterEllipse(ear,1,.6,.72,'#a84f413d');
}
if(side)characterEllipse(4.35,1,1.1,.9,skin);
for(const eye of side?[2.5]:[-1.8,1.8]){
characterEllipse(eye+(eye>0?.65:-.65),1.8,1.1,.7,'#e47e604f');
characterLimb([[eye-.65,-1.15],[eye+.55,-1.3]],'#643f38a6',.48);
characterRect(eye-.58,-.45,1.16,1.75,'#354744');characterRect(eye-.37,-.35,.46,.55,'#fff8e5');
}
const mouth=side?3.3:0;
characterLimb([[mouth-.87,2.65],[mouth,3],[mouth+.78,2.65]],'#9e5e50',.55);
}
polygon([[-4.6,-1],[-4.6,-3.6],[-2.7,-5.4],[.6,-5.2],[2.5,-6.1],[2.3,-5],[4.2,-4],[5,-1.55],[1,-2.65],[-1.4,-1.5],[-1,-2.65],[-3.3,-1.3],[-3.7,.3]],hair);
characterLimb([[-3.2,-3.1],[-1.2,-4.1],[.9,-4]],'#ffdbad42',.85);
characterLimb([[2,-4],[3.4,-3.1]],'#ffdbad30',.7);
if(back){
if(longHair)characterEllipse(0,2,4.45,4.6,hair);
characterLimb([[-3,0],[-2+sway*.4,longHair?4.7:2.3]],'#ffffff20',.85);
characterLimb([[2.9,.8],[1.8,longHair?5:3]],'#291e2c44',1);
}
ctx.restore();
}
function characterShirt(colors,side,back){
const w=side?3.5:4.45;
polygon([[-w+.7,-11],[w-.8,-11],[w,-8.6],[w-.3,-2.2],[-w+.25,-2.2],[-w,-8]],colors.shirt);
polygon([[-w,-8],[-w+1.5,-7],[-w+1.7,-3.1],[-w+.3,-2.4]],'#293e4338');
characterRect(-w+.25,-3.25,2*w-.55,1.05,'#263e475e');
characterLimb([[-w+.7,-3.4],[w-.7,-3.4]],colors.accent,.56);
const collar=side?1.4:0;
characterLimb([[collar-1.9,-10.4],[collar,-9.35],[collar+1.6,-10.4]],colors.accent,1.4);
if(back){
characterLimb([[-2.7,-8.3],[0,-7.5],[2.7,-8.3]],colors.accent,1.15);
}else{
const pocket=side?1.8:2;
polygon([[pocket-1.1,-8],[pocket+1.1,-8],[pocket+1.1,-6.3],[pocket,-5.7],[pocket-1.1,-6.3]],colors.accent);
characterRect(pocket-1.1,-8,2.2,.6,'#fff3ceaa');
if(!side)characterLimb([[0,-8.8],[0,-4.3]],'#392c3344',.65);
}
characterRect(-1.3,-12,2.6,1.8,'#d8ac80');
}
function characterArm(shoulder,elbow,hand,colors,far=false){
const skin=colors.skin||'#f2c992',shade=colors.skin||(far?'#c99e78':'#e4bd88');
characterLimb([shoulder,elbow,hand],'#593c3340',2.95);
characterLimb([shoulder,elbow,hand],shade,2.35);
if(far)characterLimb([shoulder,elbow,hand],'#492f3033',2.35);
const cuff=shoulder.map((v,i)=>v+(elbow[i]-v)*.53);
characterLimb([shoulder,cuff],colors.shirt,3.05);
characterLimb([cuff,cuff.map((v,i)=>v+(elbow[i]-v)*.22)],colors.accent,2.85);
characterEllipse(...hand,1.28,1.32,skin);
characterEllipse(hand[0]-.3,hand[1]-.4,.6,.46,'#fff5d960');
}
function characterShoe(x,y,direction,tilt=0){
ctx.save();ctx.translate(x,y);ctx.scale(direction||1,1);ctx.rotate(tilt);
const toe=direction?2.6:1.6;
polygon([[-1.55,-.85],[.65,-.85],[toe,.15],[toe,.98],[-1.55,.98]],'#293e43');
characterRect(-1.55,.8,toe+1.55,.62,'#e4d4ac');
characterRect(-.55,-.55,1,.56,'#a5c3bd');ctx.restore();
}
// Phase is null at rest. Only the recovering foot lifts as it passes the planted foot.
function walkingPose(facing,phase,stepLift=0){
const side=facing==='left'||facing==='right',back=facing==='up';
const stride=walkingStep(phase)/1.5,pass=phase===null?0:Math.cos(phase);
// Hips pass highest over one planted leg, then dip into the next heel strike.
const pose={facing,side,back,bob:.72*pass*pass-.3*stride*stride,lean:0,sway:-stride*.7-pass*.35,legs:[],arms:[]};
for(const sign of [-1,1]){
const swing=stride*sign,lift=Math.max(0,pass*sign),rise=lift*1.95+(sign<0?stepLift:0);
const foot=[side?swing*3.6+(phase===null?sign*.95:0):sign*2.45,1+(side?0:swing*(back?-1:1)*1.25)-rise];
const knee=[side?swing*1.9+lift*2+.35:sign*(2.3+lift*.55),-1.25-rise*.72];
pose.legs.push({knee,foot,tilt:side?lift*.32:0});
const counter=back?swing:-swing;
pose.arms.push(side?{elbow:[-.5-swing*2.55,-6.3-swing*swing*.55],hand:[1-swing*4.85,-3.3-swing*swing*1.25]}:
{elbow:[sign*5.45,-6+counter*.7],hand:[sign*(5.55+lift*.6),-3.5+counter*1.45]});
}
return pose;
}
function drawFigure(x,y,colors,pose,shadow=true,scale=1){
const {side,back,facing,legs,arms,lean,bob}=pose;
if(shadow)characterEllipse(x,y+2.7,6*scale,1.8*scale,'#334b4640');
ctx.save();ctx.translate(x,y);ctx.scale(facing==='left'?-scale:scale,scale);
if(pose.jump)ctx.translate(0,-pose.jump);
for(const [i,{knee,foot,tilt}] of legs.entries()){
const hip=[side?0:(i?1.95:-1.95),-3.5-bob];
characterLimb([hip,knee,foot],i?'#49656a':'#354d52',2.65);
characterLimb([hip,knee],i?'#53747a':'#3b565f',3);
characterShoe(...foot,side?1:0,tilt);
}
ctx.translate(0,-3-bob);ctx.rotate(lean);ctx.translate(0,3);
const arm=i=>{
const shoulder=[side?(i?-.95:1.2):(i?4:-4),-9];
if(pose.hiddenArm===i)return;
characterArm(shoulder,arms[i].elbow,arms[i].hand,colors,side&&!i);
};
if(side)arm(0);
characterShirt(colors,side,back);
characterHead(0,-15.8,colors.hair,colors.skin||'#f2c992',side?'right':facing,colors.longHair,pose.sway);
pose.headwear?.(0,-15.8);
if(!side)arm(0);
arm(1);
if(pose.disc)drawFrisbeeDisc(arms[1].hand[0]+2.2,arms[1].hand[1]-.5,pose.disc);
ctx.restore();
}
function character(x,y,pet=false,stepLift=0,groundShadow=true,pose=null){
if(groundShadow)characterEllipse(x,y+3,6,2,'#325c4144');
if(pet){
ctx.save();ctx.translate(x,y);
polygon([[-5,1],[-6,-3],[-4,-6],[3,-6],[5,-3],[4,2],[-3,2]],'#92b660');
characterEllipse(0,-5,4.2,3.4,'#bbd880');characterEllipse(-1,-6,2.6,1.5,'#d6eaa0');
characterLimb([[0,-8],[1,-11]],'#4b7951',1.5);
polygon([[1,-10],[2,-13],[6,-12],[4,-10]],'#739e58');
for(const eye of [-2,2]){characterEllipse(eye,-3.6,.65,.9,'#2f5141');characterEllipse(eye-.15,-3.9,.2,.25,'#fffbe4');}
characterLimb([[-.8,-1.5],[0,-1.1],[.8,-1.5]],'#4b7951',.5);
ctx.restore();return;
}
const colors={...characterColors(),longHair:currentProfile().character==='girl'};
if(pose?.ride){drawSeaRider(x,y,colors,pose);return;}
pose??=walkingPose(player.facing||'down',walkingPhase(),stepLift);
if(goggleArmActive())pose.hiddenArm=(pose.side||goggleToss.armSide!==-1)?1:0;
drawFigure(x,y,colors,pose,false);
}
// Fishing shares the main animation loop; only an open dock advances its clock.
const fishingDock=FISHING_DOCK;
const fishSpecies=[
{id:'bass',name:'Bass',icon:'🐟',color:'#799765',gas:[2,5]},
{id:'salmon',name:'Salmon',icon:'🐟',color:'#d58c87',gas:[2,5]},
{id:'catfish',name:'Catfish',icon:'🐟',color:'#8e9183',gas:[2,5]},
{id:'snook',name:'Snook',icon:'🐟',color:'#c9db91',gas:[5,10]},
{id:'redfish',name:'Redfish',icon:'🐟',color:'#c38c67',gas:[5,10]},
{id:'trout',name:'Trout',icon:'🐟',color:'#b5b69a',gas:[5,10]},
{id:'tarpon',name:'Tarpon',icon:'🐟',color:'#c4d9d4',gas:[10,15]},
{id:'wahoo',name:'Wahoo',icon:'🐟',color:'#6da9b9',gas:[10,15]},
{id:'kingfish',name:'Kingfish',icon:'🐟',color:'#98b3b5',gas:[10,15]},
{id:'tuna',name:'Tuna',icon:'🐟',color:'#668eaf',gas:[10,15]},
{id:'octopus',name:'Blue-ringed Octopus',icon:'🐙',color:'#e7bc79',gas:[10,15]},
{id:'shark',name:'Shark',icon:'🦈',color:'#97b7ce',gas:[10,15]}
];
// The shallow boundary matches the start of the dark ocean gradient.
function deepWater(x,y){return x<DEEP_WATER.west||x>DEEP_WATER.east;}
function fishingTier(){return boating?(deepWater(player.x,player.y)?3:2):0;}
const FISH_CAST_DURATION=900;
let fishingSplash=null;
let fishingActive=false,fishingZone={x:30,y:270},fishingTime=0,pendingCast=null,fishingAim={x:320,y:260},lastCatch=null;
let hookedFish=null;
function fishingTargets(time=fishingTime){
return [0,1,2].map(lane=>{
const phase=time*(.0003+lane*.000025)+lane*2,period=6800+lane*1100,cycle=(time+lane*2100)%period;
const surface=cycle<1700?Math.sin(cycle/1700*Math.PI):0,nearSurface=cycle<2500;
return {...fishSpecies[fishingTier()*3+lane],x:fishingZone.x+80+62*Math.sin(phase),y:fishingZone.y+[12,48,84][lane]+Math.sin(phase*1.7)*3,radius:[14,12,11][lane],direction:Math.cos(phase)>=0?1:-1,tail:Math.sin(time*.009+lane*2),surface,nearSurface};
});
}

const FISHING_SPONSOR='Skyseed Angling Co.';
let boating=false,swimming=false,diveAnimation=null,shoreClimb=null,shoreRecovery=null,timberStep=null,beachTransfer=null,boatPosition=state.parkedBoat?{x:state.parkedBoat.x,y:state.parkedBoat.y}:{...BOAT_MOORING};
let sharkFins=[],nextSharkFin=800+Math.random()*1400;
const SHARK_RIDE_SPEED=.095,SHARK_TURN_RATE=1.8,SHARK_LATCH_DISTANCE=22;
let sharkRide=null,sharkWake=[],sharkLatchCooldown=0;
const FRISBEE_HOSTS=[0,3,5],FRISBEE_COLORS=['#e7b557','#de8d69','#86b9b5'];
let frisbeeGame=null;
function resetFrisbee(){frisbeeGame=null;}
function frisbeeHost(index){
const phase=frame*.007+index;
return {index,x:240+index*520+Math.sin(phase)*15,y:1721,direction:Math.cos(phase)>=0?1:-1,color:FRISBEE_COLORS[FRISBEE_HOSTS.indexOf(index)]};
}
function nearbyFrisbeeHost(){
if(frisbeeGame||surfSession||volleyball||boating||swimming||voyage||dragonFlight||wakeboardRide||beachTransfer||shoreRecovery||fishingActive||!onMainlandBeach()||document.querySelector('dialog[open]'))return -1;
return FRISBEE_HOSTS.find(index=>{const p=frisbeeHost(index);return !beachGust.people.has('walk'+index)&&Math.hypot(player.x-p.x,player.y-p.y)<=46;})??-1;
}
function startFrisbee(index=nearbyFrisbeeHost()){
if(!requireActivityPower())return;
if(index<0||nearbyFrisbeeHost()!==index)return;
const host=frisbeeHost(index),exit={x:player.x,y:player.y};
stopFishing();closeMapPanel();keys.clear();goggleToss=null;timberStep=null;
player.x=host.x-84;player.y=host.y+40;player.facing='right';
frisbeeGame={hostIndex:index,partner:host,exit,phase:'partnerWait',elapsed:0,disc:null,catchWindow:0,catches:0,streak:0,best:0,throwPose:0,message:'Your friend throws first! Move to the landing ring and press X to catch.'};
walkMotion.moving=false;save();updateWaterControls();canvas.focus({preventScroll:true});
}
function leaveFrisbee(){
if(!frisbeeGame)return;
const exit=frisbeeGame.exit;frisbeeGame=null;player.x=exit.x;player.y=exit.y;keys.clear();walkMotion.moving=false;save();updateWaterControls();canvas.focus({preventScroll:true});
}
function frisbeePlayerPoint(x,y){
const host=frisbeeGame.partner;
x=Math.max(host.x-140,Math.min(host.x+32,x));y=Math.max(beachShoreY(x)+8,Math.min(WORLD.height-8,Math.max(1710,y)));
return {x,y};
}
function moveFrisbeePlayer(dx,dy){
const from={x:player.x,y:player.y},to=frisbeePlayerPoint(player.x+dx,player.y+dy);
player.x=to.x;player.y=to.y;faceMovement(dx,dy);recordWalkingMovement(from);
}
function throwFrisbee(fromPartner){
const game=frisbeeGame,from=fromPartner?game.partner:player;
const to=fromPartner?frisbeePlayerPoint(player.x+(Math.random()-.5)*24,player.y+(Math.random()-.5)*16):{x:game.partner.x,y:game.partner.y};
game.disc={from:{x:from.x,y:from.y},to,elapsed:0,duration:Math.max(750,Math.min(1500,Math.hypot(to.x-from.x,to.y-from.y)/.095)),fromPartner};
game.phase=fromPartner?'incoming':'outgoing';game.elapsed=0;game.catchWindow=0;game.throwPose=220;
game.message=fromPartner?'Here it comes! Move to the ring and press X as it reaches you.':'Nice throw! Your beach friend is catching it.';
}
function frisbeeDiscPose(disc){
const t=Math.min(1,disc.elapsed/disc.duration),dx=disc.to.x-disc.from.x,dy=disc.to.y-disc.from.y,length=Math.hypot(dx,dy)||1,curve=Math.sin(t*Math.PI)*6;
return {x:disc.from.x+dx*t-dy/length*curve,y:disc.from.y+dy*t+dx/length*curve,height:Math.max(0,10+Math.sin(t*Math.PI)*9-Math.max(0,disc.elapsed-disc.duration)*.045),t};
}
function canCatchFrisbee(){
const game=frisbeeGame;if(game?.phase!=='incoming'||!game.disc)return false;
const disc=frisbeeDiscPose(game.disc);
return disc.t>=.65&&disc.height>2&&Math.hypot(disc.x-player.x,disc.y-player.y)<=22;
}
function catchFrisbee(){
const game=frisbeeGame;game.catches++;game.streak++;game.best=Math.max(game.best,game.streak);game.phase='holding';game.disc=null;game.catchWindow=0;game.throwPose=180;
game.message='Caught it! Press X to throw it back.';
}
function frisbeeAction(){
if(!frisbeeGame){startFrisbee();return;}
if(document.querySelector('dialog[open]'))return;
const game=frisbeeGame;canvas.focus({preventScroll:true});
if(!hasSwimPower()&&!game.disc){leaveFrisbee();return;}
if(game.phase==='holding')throwFrisbee(false);
else if(game.phase==='incoming'){
game.catchWindow=320;if(canCatchFrisbee())catchFrisbee();
else game.message='Move to the ring and press X as the frisbee reaches you.';
}else if(game.phase==='missed'){
const p=frisbeeDiscPose(game.disc);
if(Math.hypot(p.x-player.x,p.y-player.y)<=28){game.phase='holding';game.disc=null;game.message='Got it! Press X to throw it back.';}
else game.message='Walk up to the frisbee and press X to pick it up.';
}
updateFrisbeeUI();
}
function advanceFrisbee(dt){
if(!frisbeeGame||dt<=0||document.querySelector('dialog[open]'))return;
for(let remaining=dt;remaining>0;){
const step=Math.min(16,remaining);remaining-=step;const game=frisbeeGame;
game.elapsed+=step;game.catchWindow=Math.max(0,game.catchWindow-step);game.throwPose=Math.max(0,game.throwPose-step);
if(game.phase==='partnerWait'){if(game.elapsed>=650)throwFrisbee(true);continue;}
if(!game.disc||game.phase==='missed')continue;
game.disc.elapsed+=step;
if(game.phase==='outgoing'&&game.disc.elapsed>=game.disc.duration){game.phase='partnerWait';game.elapsed=0;game.disc=null;game.message='Your friend caught it. Get ready for the return!';continue;}
if(game.phase==='incoming'){
if(game.catchWindow>0&&canCatchFrisbee()){catchFrisbee();continue;}
if(game.disc.elapsed>=game.disc.duration+250){game.phase='missed';game.streak=0;game.message='Missed! Walk to the frisbee and press X to pick it up.';game.catchWindow=0;}
}
}
updateFrisbeeUI();
}
function updateFrisbeeUI(){
const nearby=nearbyFrisbeeHost();$('#mapFrisbeeAction').hidden=!frisbeeGame&&nearby<0;$('#mapFrisbeeLeave').hidden=!frisbeeGame;$('#frisbeeHud').hidden=!frisbeeGame;
$('#waterControls').hidden=!!(volleyball||frisbeeGame);
setSuggestionContent($('#mapFrisbeeAction'),!frisbeeGame?'Play frisbee · X ↗':frisbeeGame.phase==='holding'?'Throw frisbee · X ↗':frisbeeGame.phase==='missed'?'Pick up frisbee · X ↗':'Catch frisbee · X ↗');
$('#mapFrisbeeAction').disabled=!!frisbeeGame&&['partnerWait','outgoing'].includes(frisbeeGame.phase);
if(!frisbeeGame)return;
const score=`Streak ${frisbeeGame.streak} · Best ${frisbeeGame.best}`;
if($('#frisbeeScore').textContent!==score)$('#frisbeeScore').textContent=score;
if($('#frisbeeStatus').textContent!==frisbeeGame.message)$('#frisbeeStatus').textContent=frisbeeGame.message;
}
function drawFrisbeeDisc(x,y,color,spin=0){
ellipse(x,y,5,1.9,color);ctx.strokeStyle='#fff0c6';ctx.lineWidth=.65;ctx.beginPath();ctx.ellipse(x,y,3.7,1.3,0,spin,spin+Math.PI);ctx.stroke();ellipse(x,y,.8,.5,'#f7dfaa');
}
function frisbeePose(game,partner){
const actor=partner?game.partner:player,other=partner?player:game.partner;
const pose=walkingPose(actor.x<other.x?'right':'left',partner?null:walkingPhase());
const holding=game.phase===(partner?'partnerWait':'holding');
const throwing=game.phase===(partner?'incoming':'outgoing');
const receiving=game.phase===(partner?'outgoing':'incoming');
const follow=throwing?game.throwPose/220:0;
const flight=game.disc;
const proximity=receiving?Math.max(0,1-Math.hypot(actor.x-flight.to.x,actor.y-flight.to.y)/45):0;
const reach=receiving?Math.min(1,Math.max(0,(flight.elapsed/flight.duration-.55)*2.8))*proximity:0;
const tuck=holding?(partner?Math.max(0,1-game.elapsed/260):game.throwPose/180):0;
const windup=holding&&partner?Math.max(0,(game.elapsed-350)/300):0;
if(!holding&&!follow&&!reach)return pose;
const strength=holding?1:Math.min(1,(follow+reach)*2);
const extension=follow+reach+tuck;
pose.lean=.18*extension-.18*windup;
pose.sway-=extension;
pose.bob-=.7*(reach+windup);
const blend=(arm,target)=>{
for(const joint of ['elbow','hand'])arm[joint]=arm[joint].map((v,i)=>v+(target[joint][i]-v)*strength);
};
blend(pose.arms[1],{elbow:[2+extension*1.4,-6.3-extension*2],hand:[5.3+extension*2-windup*3,-8.4-extension*2.3]});
blend(pose.arms[0],{elbow:[-3+6*(reach+tuck),-6-reach-tuck],hand:[-4-follow*3+10*(reach+tuck),-4-follow*3-5*(reach+tuck)]});
if(holding)pose.disc=game.partner.color;
return pose;
}
function drawFrisbeeGame(){
if(!frisbeeGame)return;
const game=frisbeeGame,p=game.partner;
drawFigure(p.x,p.y,visitorColors(p.index,'#9dad79'),frisbeePose(game,true),true,.92);
character(player.x,player.y,false,0,true,frisbeePose(game,false));
if(game.disc){
const disc=frisbeeDiscPose(game.disc);
if(game.disc.fromPartner){ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle='#fff2c8';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(game.disc.to.x,game.disc.to.y,8,3,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
// Leave the throwing hand and settle into the catch without changing the landing ring.
const flight=game.disc,dir=Math.sign(flight.to.x-flight.from.x)||1;
const launch=Math.max(0,1-disc.t*4),catching=Math.max(0,disc.t*4-3);
const receive=flight.fromPartner?Math.max(0,1-Math.hypot(player.x-disc.x,player.y-disc.y)/22)*disc.height/10:1;
const x=disc.x+dir*(launch*10-catching*9*receive);
ellipse(x+1,disc.y+2,4,1.2,'#9f895b44');drawFrisbeeDisc(x,disc.y-disc.height,p.color,flight.elapsed*.025);
}
}
$('#mapFrisbeeAction').onclick=frisbeeAction;$('#mapFrisbeeLeave').onclick=leaveFrisbee;
const VOLLEYBALL_COURTS=[480,1530,2580].map(x=>({x,y:1722,w:144,h:64}));
const volleyballNets=VOLLEYBALL_COURTS.map((court,index)=>({
kind:'volleyballNet',index,x:court.x+court.w/2,y:court.y+court.h/2,scale:1,burnAge:null
}));
let volleyball=null;
function resetVolleyball(){volleyball=null;volleySprayReactions.clear();}
function nearbyVolleyballCourt(){
if(frisbeeGame||volleyball||boating||swimming||voyage||dragonFlight||wakeboardRide||beachTransfer||shoreRecovery||diveAnimation||!onMainlandBeach())return -1;
return VOLLEYBALL_COURTS.findIndex((c,i)=>volleyballNets[i].burnAge===null&&!volleySprayReactions.has(i)&&!beachCourtBlown(i)&&player.x>=c.x-24&&player.x<=c.x+c.w+24&&player.y>=c.y-20&&player.y<=c.y+c.h+14);
}
function startVolleyball(index){
if(!requireActivityPower())return;
if(volleyball||nearbyVolleyballCourt()!==index||document.querySelector('dialog[open]'))return;
const court=VOLLEYBALL_COURTS[index],exit={x:player.x,y:player.y};
stopFishing();closeMapPanel();keys.clear();timberStep=null;goggleToss=null;
player.x=court.x+36;player.y=court.y+court.h-12;player.facing='up';
volleyball={index,court,exit,score:[0,0],phase:'serve',elapsed:0,server:0,ball:null,hitWindow:0,hitAnim:0,
teammate:{x:court.x+108,y:court.y+court.h-12,hit:0},
opponents:[{x:court.x+36,y:court.y+14,hit:0},{x:court.x+108,y:court.y+14,hit:0}],message:'You and Pip vs. the beach team. Press Space or Serve to start!'};
save();updateWaterControls();canvas.focus({preventScroll:true});
}
function leaveVolleyball(){
if(!volleyball)return;
const exit=volleyball.exit;volleyball=null;player.x=exit.x;player.y=exit.y;keys.clear();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function updateVolleyballUI(){
const near=nearbyVolleyballCourt();$('#mapVolleyJoin').hidden=near<0;$('#mapVolleyHit').hidden=!volleyball;$('#mapVolleyLeave').hidden=!volleyball;$('#volleyballHud').hidden=!volleyball;
$('#waterControls').hidden=!!volleyball;
if(!volleyball)return;
const score=`You ${volleyball.score[0]} : ${volleyball.score[1]} Beach`;
if($('#volleyScore').textContent!==score)$('#volleyScore').textContent=score;
if($('#volleyStatus').textContent!==volleyball.message)$('#volleyStatus').textContent=volleyball.message;
setSuggestionContent($('#mapVolleyHit'),volleyball.phase==='finished'?'Play again · Space ↗':volleyball.phase==='serve'?'Serve · Space ↗':'Hit ball · Space ↗');
$('#mapVolleyHit').disabled=volleyball.phase==='point'||volleyball.phase==='serve'&&volleyball.server===1;
}
function moveVolleyballPlayer(dx,dy){
const c=volleyball.court;
if(volleyball.phase==='finished')return;
const from={x:player.x,y:player.y};
player.x=Math.max(c.x+9,Math.min(c.x+c.w-9,player.x+dx));player.y=Math.max(c.y+c.h/2+8,Math.min(c.y+c.h-6,player.y+dy));faceMovement(dx,dy);
recordWalkingMovement(from);
}
function volleyShot(team,actor){
const v=volleyball,c=v.court,T=1.15,gravity=100;
const target={x:Math.max(c.x+12,Math.min(c.x+c.w-12,c.x+c.w-(actor.x-c.x)+(Math.random()-.5)*14)),y:team===0?c.y+13+Math.random()*8:c.y+c.h-16+Math.random()*6};
v.ball={x:actor.x,y:actor.y,z:13,vx:(target.x-actor.x)/T,vy:(target.y-actor.y)/T,vz:gravity*T/2-13/T,lastTeam:team,age:0,target,trail:[]};
v.phase='rally';v.elapsed=0;v.opponentMiss=team===0&&Math.random()<.18;
if(actor===player)v.hitAnim=240;else actor.hit=240;
v.hitWindow=0;v.message=team===0?'Over the net! Get ready for the return.':'Move to the landing ring. Press Space / Hit when the ball is close.';
}
function volleyCanHit(actor,team){
const v=volleyball,b=v?.ball;
return !!b&&v.phase==='rally'&&b.lastTeam!==team&&b.z>=2&&b.z<=33&&(team===0?b.y>=v.court.y+v.court.h/2:b.y<v.court.y+v.court.h/2)&&Math.hypot(b.x-actor.x,b.y-actor.y)<=25;
}
function hitVolleyball(){
if(!volleyball||document.querySelector('dialog[open]'))return;
const v=volleyball;canvas.focus({preventScroll:true});
if(v.phase==='finished'){const index=v.index,exit=v.exit;resetVolleyball();startVolleyball(index);if(volleyball){volleyball.exit=exit;save();}return;}
if(v.phase==='serve'&&v.server===0){volleyShot(0,player);updateVolleyballUI();return;}
if(v.phase!=='rally')return;
v.hitWindow=250;
if(volleyCanHit(player,0))volleyShot(0,player);
else v.message='Get closer to the ball—move to the ring and time your hit.';
updateVolleyballUI();canvas.focus({preventScroll:true});
}
function volleyPoint(team){
const v=volleyball;v.score[team]++;v.elapsed=0;v.server=team;v.hitWindow=0;
if(v.score[team]>=5){v.phase='finished';v.message=team===0?'You and Pip win! Space / Play again for a rematch, or X to leave.':'Beach team wins! Space / Play again for a rematch, or X to leave.';}
else{v.phase='point';v.message=team===0?'Point for you and Pip!':'Point for the beach team!';}
chime();updateVolleyballUI();
}
function moveVolleyNPC(actor,x,y,dt,speed=38){
const dx=x-actor.x,dy=y-actor.y,distance=Math.hypot(dx,dy),step=Math.min(distance,speed*dt/1000);
if(distance>0){actor.x+=dx/distance*step;actor.y+=dy/distance*step;}
actor.stride=((actor.stride||0)+step*Math.PI/12)%(2*Math.PI);
actor.moving=step>.001;
actor.hit=Math.max(0,actor.hit-dt);
}
function advanceVolleyball(dt){
if(!volleyball||dt<=0||document.querySelector('dialog[open]'))return;
for(let remaining=dt;remaining>0&&volleyball;){
const step=Math.min(16,remaining);remaining-=step;const v=volleyball,c=v.court;v.elapsed+=step;v.hitAnim=Math.max(0,v.hitAnim-step);v.hitWindow=Math.max(0,v.hitWindow-step);
if(v.phase==='finished')break;
if(v.phase==='point'){
if(v.elapsed>=950){v.phase='serve';v.elapsed=0;v.ball=null;v.message=v.server===0?'Your serve! Press Space or Serve.':'Beach team is serving. Get ready!';}
continue;
}
if(v.phase==='serve'){if(v.server===1&&v.elapsed>=650)volleyShot(1,v.opponents[0]);continue;}
const b=v.ball,seconds=step/1000,oldY=b.y;
b.x+=b.vx*seconds;b.y+=b.vy*seconds;b.z+=b.vz*seconds-.5*100*seconds*seconds;b.vz-=100*seconds;b.age+=step;
if(b.age%64<step){b.trail.push({x:b.x,y:b.y,z:b.z,age:b.age});b.trail=b.trail.slice(-4);}
const net=c.y+c.h/2;
if(((oldY<net&&b.y>=net)||(oldY>net&&b.y<=net))&&b.z<12){volleyPoint(1-b.lastTeam);continue;}
if(b.z<=0){const insideCourt=b.x>=c.x&&b.x<=c.x+c.w&&b.y>=c.y&&b.y<=c.y+c.h;volleyPoint(insideCourt?(b.y>=net?1:0):1-b.lastTeam);continue;}
const target=b.target;
v.opponents.forEach((npc,index)=>{
const homeX=c.x+(index?108:36),assigned=target.x<c.x+c.w/2?index===0:index===1;
const chase=b.lastTeam===0&&assigned&&b.age>220;
moveVolleyNPC(npc,chase?target.x:homeX,chase?Math.min(net-7,target.y+3):c.y+14,step);
});
const help=b.lastTeam===1&&target.x>c.x+c.w/2+8;
moveVolleyNPC(v.teammate,help?target.x:c.x+108,help?Math.max(net+9,target.y):c.y+c.h-12,step,42);
if(v.hitWindow>0&&volleyCanHit(player,0)){volleyShot(0,player);continue;}
if(b.vz<0&&b.age>350){
if(b.lastTeam===0&&!v.opponentMiss){const npc=v.opponents.find(n=>volleyCanHit(n,1));if(npc){volleyShot(1,npc);continue;}}
if(b.lastTeam===1&&help&&Math.hypot(player.x-b.x,player.y-b.y)>26&&volleyCanHit(v.teammate,0))volleyShot(0,v.teammate);
}
}
updateVolleyballUI();
}
function drawVolleyNet(c){
const net=c.y+c.h/2;rect(c.x+3,net-20,2,24,'#826b4c');rect(c.x+c.w-5,net-20,2,24,'#826b4c');
ctx.strokeStyle='#faf1d0bb';ctx.lineWidth=.6;
for(let x=c.x+5;x<c.x+c.w-4;x+=6){ctx.beginPath();ctx.moveTo(x,net-16);ctx.lineTo(x,net);ctx.stroke();}
for(let y=net-16;y<=net;y+=4){ctx.beginPath();ctx.moveTo(c.x+4,y);ctx.lineTo(c.x+c.w-4,y);ctx.stroke();}
rect(c.x+3,net-17,c.w-6,1.3,'#fff4d3');
}
// A low ready stance opens into a two-handed set, then absorbs the landing.
function volleyPose(facing,phase,lift,serve=false,ready=0){
const pose=walkingPose(facing,phase);
pose.bob-=.55+.75*ready-lift;
pose.jump=lift*2.55;
for(const [i,sign] of [-1,1].entries()){
pose.legs[i].knee[0]+=sign*(1.2+ready);
pose.legs[i].foot[0]+=sign*(1.4-lift);
pose.arms[i]={
elbow:[sign*(6.5+.8*lift),-6.7-7.5*lift-ready],
hand:[sign*(4.8+Math.sin(lift*Math.PI)*2.6-1.15*lift),-7-13.5*lift-ready*2]
};
}
if(serve)pose.arms[1]={elbow:[6.8,-7.8],hand:[8,-11.4]};
pose.sway-=lift;
return pose;
}
// Ease the visible ball away from the raised hands. The playable arc stays unchanged.
function volleyBallY(b){return b.y-b.z-11*Math.max(0,1-b.age/380)**1.5;}
function drawPlayableVolleyball(){
const v=volleyball,c=v.court,b=v.ball;
rect(c.x-2,c.y-2,c.w+4,c.h+4,'#dfc38b');ctx.strokeStyle='#fff1c5';ctx.lineWidth=1;ctx.strokeRect(c.x,c.y,c.w,c.h);
ctx.beginPath();ctx.moveTo(c.x,c.y+c.h/2);ctx.lineTo(c.x+c.w,c.y+c.h/2);ctx.stroke();
const athlete=(actor,team,shirt,skin,index)=>{
const human=actor===player,serve=v.phase==='serve'&&team===v.server&&actor===(team? v.opponents[0]:player);
const hit=(human?v.hitAnim:actor.hit)/240;
const phase=human?walkingPhase():actor.moving&&v.phase==='rally'?actor.stride:null;
const ready=b&&v.phase==='rally'&&b.lastTeam!==team?Math.max(0,1-Math.hypot(actor.x-b.x,actor.y-b.y)/42):0;
const pose=volleyPose(team?'down':'up',phase,Math.sin(hit*Math.PI/2),serve,ready);
if(human)character(actor.x,actor.y,false,0,true,pose);
else beachPerson(actor.x,actor.y,shirt,skin,pose,index);
if(serve)characterEllipse(actor.x+7.6,actor.y-13.5,3.5,3.5,'#fff3d3');
};
for(const [i,npc] of v.opponents.entries())athlete(npc,1,i?'#6b9ea9':'#d98b70',i?'#d4a879':'#f2c992',i);
drawVolleyNet(c);
athlete(v.teammate,0,'#8b9e68','#d4a879',2);athlete(player,0);
if(b&&v.phase==='rally'){
if(b.lastTeam===1){ctx.save();ctx.globalAlpha=.55;ctx.strokeStyle='#fff6d5';ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(b.target.x,b.target.y,8,3,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
for(let i=0;i<b.trail.length;i++){const p=b.trail[i];ctx.save();ctx.globalAlpha=(i+1)/b.trail.length*.15;ellipse(p.x,volleyBallY(p),2.5,2.5,'#fff5d7');ctx.restore();}
const ballY=volleyBallY(b);
ellipse(b.x+1,b.y+2,3+Math.max(0,b.z)*.025,1.3,'#9f885a55');characterEllipse(b.x,ballY,3.5,3.5,'#fff3d3');
ctx.strokeStyle='#c98a4e';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(b.x,ballY,2.7,-1,1.8);ctx.stroke();
}
ctx.fillStyle='#fff7d7';ctx.font='700 7px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText(`${v.score[0]} — ${v.score[1]}`,c.x+c.w/2,c.y-24);
}
$('#mapVolleyJoin').onclick=()=>startVolleyball(nearbyVolleyballCourt());$('#mapVolleyHit').onclick=hitVolleyball;$('#mapVolleyLeave').onclick=leaveVolleyball;
const SAILING_DOCK={x:440,y:230},SAILING_BERTH={x:416,y:274},WINDSURFER_COST=50,WINDSURFER_MAX_SPEED=175,WINDSURFER_TRIM_BOOST=.4;
// Screen/world north is -Y: the wind comes FROM NW and blows TO SE.
const SAILING_WIND=Object.freeze({x:Math.SQRT1_2,y:Math.SQRT1_2,heading:Math.PI/4});
const SAIL_FLIP_DURATION=1100;
let windsurfSession=null,parkedWindsurfer=null;
function windsurferTack(heading,previous=1){
const cross=-Math.sin(heading)*SAILING_WIND.x+Math.cos(heading)*SAILING_WIND.y;
return Math.abs(cross)<.12?previous:Math.sign(cross);
}
function windsurfDrive(heading){
const upwind=-(Math.cos(heading)*SAILING_WIND.x+Math.sin(heading)*SAILING_WIND.y);
// No thrust within 40 degrees of the wind; a beam reach is fastest.
if(upwind>=Math.cos(Math.PI*40/180))return 0;
return upwind>0?Math.max(0,1-upwind/Math.cos(Math.PI*40/180)):1+upwind*.35;
}
function advanceWindsurferRig(m,dt){
m.tack??=windsurferTack(m.heading);m.frontHand??=0;m.leadFoot??=m.tack<0?0:1;
if(!m.flip){
const next=windsurferTack(m.heading,m.tack);
if(next!==m.tack)m.flip={from:m.tack,to:next,elapsed:0,backHand:1-m.frontHand,leadFoot:m.leadFoot};
}
if(m.flip){
m.flip.elapsed=Math.min(SAIL_FLIP_DURATION,m.flip.elapsed+dt);
if(m.flip.elapsed>=SAIL_FLIP_DURATION){m.tack=m.flip.to;m.frontHand=1-m.frontHand;m.leadFoot=1-m.leadFoot;m.flip=null;}
}
}
function windsurferSailPose(heading,clock=0,m=null){
const tack=m?.tack??windsurferTack(heading),flip=m?.flip;
const progress=flip?Math.min(1,flip.elapsed/SAIL_FLIP_DURATION):0;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const swing=flip?smooth((progress-.16)/.64):0;
const side=flip?flip.from+(flip.to-flip.from)*swing:tack;
// Raise the clew before reaching for the aft grip. A tack needs the rig
// upright through the swing, even when turning in place.
const speed=m?.velocity??70;
const handling=flip?smooth(progress/.16)*(1-smooth((progress-.8)/.2)):0;
const idle=m?.air?(m.mountDip||0):(1-smooth(speed/22))*(1-handling);
const freeHand=m?.air?idle:(1-smooth((speed-8)/22))*(1-handling);
// The rider stands behind the forward mast. Take the long arc around the bow,
// never the short sternward arc that would sweep the boom through their torso.
const sheeted=.78*(1-.4*(m?.trim||0));
const spread=sheeted+(1.38-sheeted)*idle;
const turn=flip?(flip.to-flip.from)*spread-Math.sign(flip.to-flip.from)*Math.PI*2:0;
const angle=flip?flip.from*spread+turn*swing:tack*spread;
const flutter=Math.sin(clock*.009)*(.3+(flip?1.2:0));
return {tack,progress,side,angle,flutter,idle,freeHand,frontHand:m?.frontHand??0,
backHand:flip?.backHand??1-(m?.frontHand??0),
letGo:smooth(progress/.16),catchFront:smooth((progress-.28)/.28),
moveAft:smooth((progress-.60)/.34),release:handling,
phase:!flip?'sailing':progress<.16?'release':progress<.8?'swing':'regrip'};
}
function windsurferOnBeamReach(heading){return Math.abs(Math.cos(heading)*SAILING_WIND.x+Math.sin(heading)*SAILING_WIND.y)<=.2;}
function canTrimWindsurfer(){return !!windsurfSession&&!windsurfSession.crash&&!windsurfSession.flip&&!windsurfSession.air&&windsurferOnBeamReach(windsurfSession.heading);}
function trimWindsurfer(){
if(!windsurfSession||document.querySelector('dialog[open]'))return;
if(windsurfSession.air||windsurfSession.crash)return;
if(!windsurfSession.trimWanted&&!canTrimWindsurfer()){toast('Turn across the wind to find a beam reach, then press T to sheet in.');return;}
windsurfSession.trimWanted=!windsurfSession.trimWanted;updateSailingWindUI();canvas.focus({preventScroll:true});
}
// Use the visible Mainland Beach crests and the local offshore normal.
function windsurferJumpWave(m=windsurfSession,x=player.x,y=player.y){
if(!m||m.crash||m.flip||m.air||m.velocity<60)return null;
const distance=beachShoreY(x)-y,slope=(beachShoreY(x+2)-beachShoreY(x-2))/4;
const offshore=(Math.cos(m.heading)*slope-Math.sin(m.heading))/Math.hypot(slope,1);
if(distance<25||distance>SURF_SWELL_START+15||offshore<.35||!windsurferClear(x,y,m.heading))return null;
const time=state.surfRental?surfClock:frame*16.667;
let strength=0;
for(let i=0;i<3;i++){
const hit=boatWaveContact(x,y,m.heading,'fishing',i,time,10);
if(hit)strength=Math.max(strength,hit.strength*Math.max(0,1-Math.abs(hit.offset)/28));
}
return {strength,impulse:45+m.velocity*.18+strength*58};
}
function windsurferCanFrontFlip(m=windsurfSession){
return !!m?.air&&!m.crash&&m.air.flipElapsed===null;
}
function jumpWindsurfer(){
const m=windsurfSession;if(!m||m.crash||document.querySelector('dialog[open]'))return;
if(m.air){
if(windsurferCanFrontFlip(m)){m.air.flipElapsed=0;m.air.flipDuration=820;}
}else{
const wave=windsurferJumpWave(m);
if(!wave){toast('Build speed, then head out from Mainland Beach into the waves. Space jumps; T trims the sail.');return;}
const launchPitch=windsurferBoardPose(m,m.clock).pitch;
m.air={height:.1,velocity:wave.impulse,launchPitch,launchVelocity:wave.impulse,peakHeight:.1+wave.impulse*wave.impulse/360,elapsed:0,flipElapsed:null,flipDuration:820};
m.landing=null;
m.windsurfWakeGap=true;
}
updateSailingWindUI();canvas.focus({preventScroll:true});
}
function advanceWindsurferAir(m,dt){
advanceWindsurferLanding(m,dt);
if(!m.air)return;
const a=m.air,t=dt/1000,height=Math.max(0,a.height);
a.peakHeight=Math.max(a.peakHeight||0,height+Math.max(0,a.velocity)**2/360);
// Resolve rotation at the actual instant of water contact, not the end of the frame.
const touchdown=(a.velocity+Math.sqrt(a.velocity*a.velocity+360*height))/180;
const flying=Math.min(t,touchdown);a.elapsed+=flying*1000;
a.height=Math.max(0,height+a.velocity*flying-90*flying*flying);a.velocity-=180*flying;
if(a.flipElapsed!==null)a.flipElapsed=Math.min(a.flipDuration,a.flipElapsed+flying*1000);
if(touchdown>t)return;
a.height=0;
if(a.flipElapsed!==null&&a.flipElapsed<a.flipDuration-1e-6){crashWindsurfer(m,'unfinished-roll');return;}
if(!windsurferClear(player.x,player.y,m.heading)){crashWindsurfer(m);return;}
const impact=Math.min(1.3,Math.abs(a.velocity)/140);
const peakHeight=a.peakHeight,strength=Math.min(1.6,.1+Math.sqrt(peakHeight/55)*.65+impact*.55),touchdownPose=windsurferBoardPose(m,m.clock);
m.landing={x:player.x,y:player.y,age:0,impact,peakHeight,strength,pitch:touchdownPose.pitch,aftLean:touchdownPose.aftLean,duration:200+strength*140,next:0};m.air=null;m.velocity*=.9;
advanceWindsurferLanding(m,0);
for(const side of [-1,1])m.bowWake.push({x:player.x-Math.cos(m.heading)*14,y:player.y-Math.sin(m.heading)*14,
heading:m.heading,side,age:0,scale:.42,wakeSize:1.3+impact,speed:1,velocity:m.velocity,breakBefore:true});
m.windsurfWakeGap=true;
}
function advanceWindsurferLanding(m,dt){
const l=m.landing;if(!l)return;
if(m.air||m.crash){m.landing=null;return;}
l.age+=dt;
// The raised bow settles after the tail, pushing a widening sheet along the rails.
while(l.next<5&&l.next/4<=l.age/l.duration){
const section=l.next++,along=-18+39*section/4,pitch=windsurferBoardPose(m,m.clock).pitch;
const x=player.x+Math.cos(m.heading)*along*Math.cos(pitch),y=player.y+Math.sin(m.heading)*along*Math.cos(pitch);
const force=l.strength*(1-section*.15);
if(sharkWater(x,y))emitBoatWaveSpray(x,y,m.heading,30+125*force,true,section,
{...windsurferSprayEffect(m),scale:.3+.4*force,perSection:Math.round(3+10*force)});
}
if(l.age>650)m.landing=null;
}
function updateSailingWindUI(){
$('#mapSailingRemount').hidden=!windsurfSession?.crash&&!canRecoverParkedWindsurfer();
$('#mapSailingRemount').disabled=!!windsurfSession?.crash?.remountWanted;
$('#sailingWindHud').hidden=!windsurfSession;$('#mapSailingTrim').hidden=!windsurfSession;$('#mapSailingJump').hidden=!windsurfSession;if(!windsurfSession)return;
const jumpWave=windsurferJumpWave();
$('#mapSailingJump').disabled=windsurfSession.air?!windsurferCanFrontFlip():!jumpWave;
setSuggestionContent($('#mapSailingJump'),windsurfSession.air?'Front flip · Space ↗':'Jump · Space ↗');
$('#mapSailingTrim').disabled=!!windsurfSession.crash||!!windsurfSession.air||(!windsurfSession.trimWanted&&!canTrimWindsurfer());
setSuggestionContent($('#mapSailingTrim'),windsurfSession.trimWanted?'Ease sail · T ↗':'Sheet in · T ↗');
const pose=windsurferSailPose(windsurfSession.heading,windsurfSession.clock,windsurfSession),drive=windsurfDrive(windsurfSession.heading);
const status=windsurfSession.crash?(windsurfSession.crash.phase==='fall'?'Wipeout · E to get back on':windsurfSession.crash.phase==='collect'?'Collecting yourself…':windsurfSession.crash.phase==='ready'?'Ready · E to get back on':windsurfSession.crash.phase==='return'?'Returning to the board…':'Climbing aboard…'):windsurfSession.air?(windsurfSession.air.flipElapsed!==null?'Forward loop!':windsurferCanFrontFlip()?'Airborne · Space to front flip':'Airborne · prepare to land'):jumpWave?.strength>.4?'Big wave · Space to jump':pose.phase==='release'?'Release back hand':pose.phase==='swing'?'Let the clew swing':pose.phase==='regrip'?'Regrip the boom':drive===0?'Head to wind · turn to catch the breeze':windsurfSession.trimWanted?'Trimmed reach · speed boost':canTrimWindsurfer()?'Beam reach · T to sheet in · Space jumps into waves':drive>.9?'Reaching · full breeze':'Sailing with the breeze';
if($('#sailingWindStatus').textContent!==status)$('#sailingWindStatus').textContent=status;
}
function nearSailingDock(){return !swimming&&!boating&&!voyage&&!surfSession&&!wakeboardRide&&!wakeboardCrash&&!dragonFlight&&!frisbeeGame&&!volleyball&&!beachTransfer&&!shoreRecovery&&!shoreClimb&&!diveAnimation&&Math.hypot(player.x-SAILING_DOCK.x,player.y-SAILING_DOCK.y)<38;}
function buyWindsurfer(){
if(state.windsurfer)return;
if(state.crystals<WINDSURFER_COST){toast('A windsurfer costs 50 crystals.');return;}
state.crystals-=WINDSURFER_COST;state.windsurfer=true;update();chime();toast('Windsurfer ready! Visit the Sailing dock on Moonwater Island.');
}
function useSailingDock(){if(!nearSailingDock())return;if(!state.windsurfer){buyWindsurfer();return;}startWindsurfing();}
function windsurferHull(x,y,heading){
const c=Math.cos(heading),s=Math.sin(heading);return [[21,0],[9,4.8],[-5,4.6],[-18,2.8],[-18,-2.8],[-5,-4.6],[9,-4.8]].map(([a,b])=>[x+c*a-s*b,y+s*a+c*b]);
}
function windsurferClear(x,y,heading){
const hull=windsurferHull(x,y,heading);
const timber=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
const decks=timber.map(p=>[[p.x,p.y],[p.x+p.w,p.y],[p.x+p.w,p.y+p.h],[p.x,p.y+p.h]]);
return hull.every(([px,py])=>sharkWater(px,py))&&
![...islandPolys,...decks,...boatObstacles('windsurfer')].some(poly=>boatPolygonsOverlap(hull,poly));
}
function windsurferFlightClear(x,y,heading,height){
if(height<=2)return windsurferClear(x,y,heading);
const hull=windsurferHull(x,y,heading);
if(hull.some(([px,py])=>px<WORLD.left+15||px>WORLD.right-15||py<15||py>WORLD.height-15))return false;
const timber=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
if(height<=10&&timber.some(p=>boatPolygonsOverlap(hull,[[p.x,p.y],[p.x+p.w,p.y],[p.x+p.w,p.y+p.h],[p.x,p.y+p.h]])))return false;
return height>24||!boatObstacles('windsurfer').some(p=>boatPolygonsOverlap(hull,p));
}
function windsurferImpactFloor(x,y){
if(boatObstacles('windsurfer').some(p=>inside(x,y,p)))return 12;
return wakeboardSolidAt(x,y)?.kind==='timber'?6:0;
}
function crashWindsurfer(m,reason='collision'){
if(m.crash)return;
const rig=windsurferRig(player.x,player.y,m.heading,m.clock,m),pose=windsurferRiderPose(rig,m.clock,m),speed=m.velocity;
const height=Math.max(0,m.air?.height||0),floor=windsurferImpactFloor(player.x,player.y);
const phase=m.air?.flipElapsed==null?0:Math.min(1,m.air.flipElapsed/m.air.flipDuration);
const roll=-Math.PI*2*phase*phase*(3-2*phase),ca=Math.cos(roll),sa=Math.sin(roll),f=Math.cos(m.heading),sn=Math.sin(m.heading);
const center=[player.x-f*4,player.y-sn*4,16],dx=pose.hip3[0]-center[0],dy=pose.hip3[1]-center[1];
const along=dx*f+dy*sn,across=-dx*sn+dy*f,z=pose.hip3[2]-center[2],a=along*ca-z*sa;
m.crash={elapsed:0,reason,roll:Math.atan2(sa,ca),heading:m.heading,speed,
x:center[0]+f*a-sn*across,y:center[1]+sn*a+f*across,z:16+along*sa+z*ca+height,
vx:Math.cos(m.heading)*speed,vy:Math.sin(m.heading)*speed,vz:Math.max(8,(m.air?.velocity||0)*.3+18),
board:{x:player.x,y:player.y,height:Math.max(floor,height),floor},pose,grounded:false,settle:0,phase:'fall',remountWanted:false,collectElapsed:0,
swim:{phase:0,time:0,heading:m.heading,targetHeading:m.heading,movingFor:0,effort:0,distance:0,wake:[]}};
m.air=null;m.landing=null;m.velocity=0;m.steering=0;m.trimWanted=false;m.trim=0;m.flip=null;m.waveSpraySweep=null;m.waveContacts=null;keys.clear();
player.x=m.crash.x;player.y=m.crash.y;
updateSailingWindUI();toast(reason==='unfinished-roll'?'Not enough airtime! Wipeout · E to recover, X for the dock.':'Wipeout! Press E to collect yourself and get back on. X returns to the dock.');
}
function canRecoverParkedWindsurfer(){
const board=parkedWindsurfer?.crash.board;
return !!board&&!windsurfSession&&!boating&&!voyage&&!fishingActive&&!surfSession&&!sharkRide&&!diveAnimation&&!shoreClimb&&!shoreRecovery&&!beachTransfer&&!wakeboardRide&&!wakeboardCrash&&!dragonFlight&&!yachtSession&&!rocketSession&&!bajaRace&&!redlineRace&&!frisbeeGame&&!volleyball&&Math.hypot(player.x-board.x,player.y-board.y)<=180;
}
function remountWindsurfer(){
if(document.querySelector('dialog[open]'))return;
if(canRecoverParkedWindsurfer()){
if(!requireActivityPower())return;
windsurfSession=parkedWindsurfer;parkedWindsurfer=null;
const c=windsurfSession.crash;c.x=player.x;c.y=player.y;c.returnFromLand=!swimming;
c.swim={...swimMotion,wake:[]};swimming=true;
}
const c=windsurfSession?.crash;if(!c||c.remountWanted)return;
c.remountWanted=true;keys.clear();updateSailingWindUI();canvas.focus({preventScroll:true});
}
function windsurferRemountSpot(m){
const c=m.crash,b=c.board,headings=[c.heading+Math.PI,c.heading,c.heading+Math.PI/2,c.heading-Math.PI/2];
// Prefer heading away from the impact, and retrieve a stranded board to nearby clear water.
for(let radius=0;radius<=240;radius+=8)for(let i=0;i<(radius?16:1);i++){
const a=c.heading+Math.PI+i*Math.PI/8,x=b.x+Math.cos(a)*radius,y=b.y+Math.sin(a)*radius;
for(const heading of headings)if(windsurferClear(x,y,heading)&&windsurferClear(x+Math.cos(heading)*8,y+Math.sin(heading)*8,heading))return {x,y,heading};
}
return null;
}
function beginWindsurferRemount(m){
const c=m.crash,target=windsurferRemountSpot(m);
if(!target){c.remountWanted=false;releaseWindsurfer(m,!!c.returnFromLand);toast('The board is blocked. Press E to retry.');return;}
const f=Math.cos(target.heading),sn=Math.sin(target.heading);
c.phase='return';c.returnElapsed=0;c.boardFrom={...c.board};c.target=target;
c.from={x:c.x,y:c.y};c.to={x:target.x-f*6-SAILING_WIND.x*5,y:target.y-sn*6-SAILING_WIND.y*5};
c.returnDuration=Math.max(650,Math.hypot(c.to.x-c.x,c.to.y-c.y)/65*1000);
c.facing=Math.atan2(c.to.y-c.y,c.to.x-c.x);
}
function releaseWindsurfer(m,land,recover=false){
const c=m.crash;
parkedWindsurfer=m;windsurfSession=null;
swimming=!land;player.x=c.x;player.y=c.y;keys.clear();
resetSwimMotion();
if(recover){
shoreRecovery={elapsed:0,heading:c.heading,windsurfer:m};
startGoggleToss(c.board);
}else if(c.remountWanted){
c.remountWanted=false;remountWindsurfer();
}
save();updateWaterControls();
}
function windsurferRecoverySurface(c){
swimming=false;
const land=(x,y)=>canWalk(x,y);
const water=(x,y)=>sharkWater(x,y)&&windsurferImpactFloor(x,y)===0;
for(let radius=0;radius<=240;radius+=4)for(let i=0;i<(radius?16:1);i++){
const angle=c.heading+i*Math.PI/8,x=c.x+Math.cos(angle)*radius,y=c.y+Math.sin(angle)*radius;
const walkable=land(x,y);
if(walkable||water(x,y))return {x,y,land:walkable};
}
return null;
}
function advanceWindsurferCrash(m,dt){
const c=m.crash,t=dt/1000,from={x:c.x,y:c.y},phase=c.phase;c.elapsed+=dt;
const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
if(c.phase==='collect'){
c.collectElapsed=Math.min(700,c.collectElapsed+dt);
const u=smooth(c.collectElapsed/700),wet=sharkWater(c.x,c.y)&&windsurferImpactFloor(c.x,c.y)===0;
c.z=windsurferImpactFloor(c.x,c.y)+2+(wet?0:c.pose.hip3[2]-2)*u;
if(c.collectElapsed===700)c.phase='ready';
}else if(c.phase==='ready'){
if(c.remountWanted)beginWindsurferRemount(m);
else{releaseWindsurfer(m,c.returnFromLand);return;}
}else if(c.phase==='return'){
c.returnElapsed=Math.min(c.returnDuration,c.returnElapsed+dt);const u=smooth(c.returnElapsed/c.returnDuration);
c.x=c.from.x+(c.to.x-c.from.x)*u;c.y=c.from.y+(c.to.y-c.from.y)*u;
const floor=windsurferImpactFloor(c.x,c.y),wet=sharkWater(c.x,c.y)&&floor===0;
c.z=floor+(wet?2:c.pose.hip3[2])+Math.sin(c.returnElapsed*.015)*.2;
c.board.x=c.boardFrom.x+(c.target.x-c.boardFrom.x)*u;c.board.y=c.boardFrom.y+(c.target.y-c.boardFrom.y)*u;
c.board.height=c.boardFrom.height*(1-u);c.board.floor=c.boardFrom.floor*(1-u);
const angle=Math.atan2(Math.sin(c.target.heading-c.heading),Math.cos(c.target.heading-c.heading));c.board.heading=c.heading+angle*u;
if(c.returnElapsed===c.returnDuration){c.phase='mount';c.mountElapsed=0;c.board.height=0;c.board.floor=0;}
}else if(c.phase==='mount'){
c.mountElapsed=Math.min(1100,c.mountElapsed+dt);
if(c.mountElapsed===1100){
if(!windsurferClear(c.board.x,c.board.y,c.target.heading)){c.x=c.from.x;c.y=c.from.y;c.phase='ready';c.remountWanted=false;releaseWindsurfer(m,c.returnFromLand);toast('The board is blocked. Press E to retry.');}
else{player.x=c.board.x;player.y=c.board.y;m.heading=c.target.heading;m.tack=windsurferTack(m.heading);m.frontHand=0;m.leadFoot=m.tack<0?0:1;
m.velocity=0;m.steering=0;m.trim=0;m.trimWanted=false;m.air=null;m.flip=null;m.crash=null;m.waveContacts=null;m.waveSpraySweep=null;m.distance=0;m.windsurfWakeGap=true;keys.clear();updateSailingWindUI();return;}
}
}
if(c.phase==='fall'){
const drag=c.grounded?6:.8,travel=(1-Math.exp(-drag*t))/drag;
c.x=Math.max(WORLD.left+20,Math.min(WORLD.right-20,c.x+c.vx*travel));
c.y=Math.max(20,Math.min(WORLD.height-20,c.y+c.vy*travel));
c.vx*=Math.exp(-drag*t);c.vy*=Math.exp(-drag*t);
const floor=windsurferImpactFloor(c.x,c.y);
if(!c.grounded){c.z+=c.vz*t-90*t*t;c.vz-=180*t;
if(c.z<=floor+9){
if(!floor&&sharkWater(c.x,c.y)){
const impact=Math.hypot(c.vx,c.vy,Math.min(0,c.vz)),force=Math.min(1,impact/180);
emitBoatWaveSpray(c.x,c.y,c.heading,40+force*80,true,null,{motion:m,scale:.85+force*.35});
c.impactScale=1.55+force*.85;
}
c.z=floor+9;c.vz=0;c.grounded=true;
}}
else{
const previous=c.settle;
c.settle=Math.min(1,c.settle+t*3);c.z=floor+9-7*c.settle;
// The rider slides beyond the first contact. Anchor the larger crown where
// the torso hits, then let the swimmer move independently of the rings.
if(c.impactScale&&previous<.36&&c.settle>=.36){
const x=c.x+c.vx*.07,y=c.y+c.vy*.07;
if(sharkWater(x,y)&&!windsurferImpactFloor(x,y))c.splash={x,y,start:c.elapsed,scale:c.impactScale};
}
}
if(c.grounded&&c.settle===1&&c.elapsed>=1000){
const surface=windsurferRecoverySurface(c);
if(!surface){finishWindsurfing();return;}
c.x=surface.x;c.y=surface.y;c.vx=0;c.vy=0;c.returnFromLand=surface.land;
if(surface.land){c.phase='ready';c.collectElapsed=700;releaseWindsurfer(m,true,true);return;}
swimming=true;c.phase='collect';c.collectElapsed=0;
}
}
player.x=c.x;player.y=c.y;
if(c.swim){
if(phase==='return'&&sharkWater(c.x,c.y)&&windsurferImpactFloor(c.x,c.y)===0)recordSwimTrail(c.swim,from,c);
advanceSwimmingStroke(c.swim,dt);
}
m.spray=(m.spray||[]).filter(p=>{p.age+=t;return p.age<p.life+.22;});
m.waveSplashes=(m.waveSplashes||[]).filter(p=>{p.age+=dt;return p.age<850;});

}
function flailWindsurferLimbs(p,c,angle){
// Swing in the tumbling rider's frame, then solve in world space so the
// elbows and knees retain their lengths even as the torso settles.
const f=Math.cos(c.heading),s=Math.sin(c.heading),ca=Math.cos(angle),sa=Math.sin(angle);
const direction=(forward,side,up)=>{
const a=forward*ca-up*sa;
return [f*a-s*side,s*a+f*side,forward*sa+up*ca];
};
const t=Math.min(1,c.elapsed/85),release=t*t*(3-2*t);
const swing=(root,joint,rest,reach,length,bend)=>{
const end=rest.map((v,i)=>v+(root[i]+reach[i]-v)*release);
const hint=bend.map((v,i)=>v*release+(joint[i]-root[i])/length*(1-release));
return windsurfJoint(root,end,length,length,hint);
};
for(let i=0;i<2;i++){
const hand=p.hands[i],side=i?-1:1;
const sweep=c.elapsed*.018-.7+i*Math.PI;
const reach=direction(3+5*Math.cos(sweep),side*(6+2*Math.cos(sweep)),9*Math.sin(sweep));
const arm=swing(hand.start3,hand.elbow3,hand.hand3,reach,6,direction(-1,side*.4,-.5));
hand.elbow3=arm.joint;hand.hand3=arm.end;
const leg=p.legs[i],kick=c.elapsed*.022+i*Math.PI;
const stride=direction(7*Math.sin(kick),side*(3+1.5*Math.cos(kick)),-6.5-2*Math.cos(kick));
const knee=swing(leg.hip3,leg.knee3,leg.foot3,stride,5.4,direction(1,side*.2,0));
leg.knee3=knee.joint;leg.foot3=knee.end;
const foot=direction(1,0,.3*Math.sin(kick));
leg.heel3=knee.end.map((v,j)=>v-.7*foot[j]);
leg.toe3=knee.end.map((v,j)=>v+1.5*foot[j]);
}
}
function drawWindsurferCrash(m,boardRig){
const c=m.crash,wet=sharkWater(c.x,c.y)&&windsurferImpactFloor(c.x,c.y)===0;
// Once the fall meets water, use precisely the ordinary idle/stroking swimmer.
if(wet&&c.grounded&&(c.phase!=='fall'||c.settle>.55)&&!(c.phase==='mount'&&c.mountElapsed>=160)){
drawSwimmingCharacter(c.x,c.y,c.swim);return;
}
const originalF=Math.cos(c.heading),originalS=Math.sin(c.heading),base=c.pose.hip3;
const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
const collect=smooth(c.collectElapsed/700),f=Math.cos(c.facing??c.heading),sn=Math.sin(c.facing??c.heading);
const turn=Math.min(1,c.elapsed/(650-Math.min(245,c.speed)*1.2)),angle=((c.roll||0)-Math.PI/2*smooth(turn))*(1-collect),ca=Math.cos(angle),sa=Math.sin(angle);
const world=v=>{
const dx=v[0]-base[0],dy=v[1]-base[1],a=dx*originalF+dy*originalS,b=-dx*originalS+dy*originalF,z=v[2]-base[2];
const along=a*ca-z*sa,height=(a*sa+z*ca)*(1-c.settle*.85*(1-collect));
return [c.x+f*along-sn*b,c.y+sn*along+f*b,c.z+height];
};
const p={...c.pose,face:c.facing??c.heading};
for(const key of ['hip3','shoulder3','head3'])p[key]=world(c.pose[key]);
p.legs=c.pose.legs.map(l=>{const leg={...l};for(const key of ['hip3','knee3','foot3','heel3','toe3'])leg[key]=world(l[key]);return leg;});
const flailing=wet&&c.phase==='fall';
const release=Math.min(1,c.elapsed/140);
p.hands=c.pose.hands.map((h,i)=>{
if(flailing)return {...h,gripping:false,start3:world(h.start3),elbow3:world(h.elbow3),hand3:world(h.hand3)};
const side=i?1:-1,target=h.start3.map((v,j)=>v+(j===0?originalF*5-originalS*side*5:j===1?originalS*5+originalF*side*5:-3));
// A brief hand to the head reads as gathering oneself before returning to the rig.
if(c.phase==='collect'&&i===0){const wipe=Math.sin(Math.PI*collect);for(let j=0;j<3;j++)target[j]+=(c.pose.head3[j]-target[j])*wipe;}
const end=h.hand3.map((v,j)=>v+(target[j]-v)*release),arm=windsurfJoint(h.start3,end,6,6,[0,0,-1]);
return {...h,gripping:false,start3:world(h.start3),elbow3:world(arm.joint),hand3:world(arm.end)};
});
if(flailing)flailWindsurferLimbs(p,c,angle);
if(c.phase==='mount'){
if(wet){
const local=(a,b,z)=>[c.x+f*a-sn*b,c.y+sn*a+f*b,z];
const visibility=Math.max(0,Math.min(1,(c.swim.effort-.025)/.6));
p.hip3=local(-6,0,-1);p.shoulder3=local(3,0,0);p.head3=local(8*visibility,0,2);
for(let i=0;i<2;i++){
const side=i?1:-1,leg=p.legs[i];leg.hip3=local(-6,side*1.2,-1);leg.knee3=local(-11,side*2,-2);leg.foot3=local(-16,side*2,-2);
leg.heel3=local(-16.7,side*2,-2);leg.toe3=local(-14.5,side*2,-2);
p.hands[i].start3=local(3,side*1.8,0);p.hands[i].elbow3=local(5,side*4,0);p.hands[i].hand3=local(8,side*5,0);
}
}
const target=windsurferRiderPose(boardRig,m.clock,{velocity:0,frontHand:0,leadFoot:windsurferTack(c.target.heading)<0?0:1});
const body=smooth((c.mountElapsed/1100-.25)/.75),hand=smooth(c.mountElapsed/1100);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
for(const key of ['hip3','shoulder3','head3'])p[key]=mix(p[key],target[key],body);
for(let i=0;i<2;i++){
const leg=p.legs[i],step=smooth((c.mountElapsed/1100-(i?.55:.25))/(i?.45:.5));
leg.hip3=mix(leg.hip3,target.legs[i].hip3,body);
for(const key of ['foot3','heel3','toe3'])leg[key]=mix(leg[key],target.legs[i][key],step);
const foot=leg.foot3.map((v,j)=>v+(j===2?Math.sin(Math.PI*step)*2:0));
const solved=windsurfJoint(leg.hip3,foot,5.4,5.4,[Math.cos(c.target.heading),Math.sin(c.target.heading),-.1]);
for(const key of ['heel3','toe3'])leg[key]=leg[key].map((v,j)=>v+solved.end[j]-leg.foot3[j]);
leg.foot3=solved.end;leg.knee3=solved.joint;
for(const key of ['start3','elbow3','hand3'])p.hands[i][key]=mix(p.hands[i][key],target.hands[i][key],key==='start3'?body:hand);
const arm=windsurfJoint(p.hands[i].start3,p.hands[i].hand3,6,6,[SAILING_WIND.x*.3,SAILING_WIND.y*.3,-1]);
p.hands[i].elbow3=arm.joint;p.hands[i].hand3=arm.end;p.hands[i].gripping=hand>.9&&target.hands[i].gripping;
}
p.face+=(Math.atan2(Math.sin(target.face-p.face),Math.cos(target.face-p.face)))*body;
}
if(wet&&c.phase!=='fall'){
// Water conceals the legs while gathering oneself and swimming back to the rig.
p.legs=p.legs.filter(leg=>c.phase==='mount'&&leg.foot3[2]>=0);
ctx.save();ctx.globalAlpha=.5;ellipse(c.x,c.y+1,6+Math.sin(m.clock*.006)*.5,2,'#ddfaf0');ctx.restore();
}
const rig={...boardRig,project:v=>[v[0],v[1]-v[2]],cameraRay:c.phase==='mount'?boardRig.cameraRay:[0,0,0]};
p.hip=rig.project(p.hip3);p.shoulder=rig.project(p.shoulder3);p.head=rig.project(p.head3);
for(const l of p.legs){l.hip=rig.project(l.hip3);l.knee=rig.project(l.knee3);l.foot=rig.project(l.foot3);}
for(const h of p.hands){h.start=rig.project(h.start3);h.elbow=rig.project(h.elbow3);h.point=rig.project(h.hand3);}
drawWindsurfRider(rig,m.clock,null,null,p);
}

function startWindsurfing(){
if(!state.windsurfer||!nearSailingDock()||document.querySelector('dialog[open]')||!requireActivityPower())return;
if(!windsurferClear(SAILING_BERTH.x,SAILING_BERTH.y,Math.PI/2)){toast('Clear the Sailing berth before launching.');return;}
stopFishing();clearSharkRide();resetSwimMotion();
parkedWindsurfer=null;
windsurfSession={safe:{x:SAILING_DOCK.x,y:SAILING_DOCK.y-18},heading:Math.PI/2,tack:windsurferTack(Math.PI/2),frontHand:0,flip:null,velocity:0,steering:0,trim:0,trimWanted:false,clock:0,wake:[],bowWake:[],distance:0};
player.x=SAILING_BERTH.x;player.y=SAILING_BERTH.y;swimming=true;keys.clear();closeMapPanel();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function finishWindsurfing(){
if(!windsurfSession)return;
const safe=windsurfSession.safe;windsurfSession=null;swimming=false;player.x=safe.x;player.y=safe.y;keys.clear();resetSwimMotion();save();updateWaterControls();canvas.focus({preventScroll:true});
}
// One surface-contact model drives the board, rider/rig and foam. The immersed
// length shrinks to the last three board units (roughly a foot) when planing.
function windsurferWaterPose(velocity=0,clock=0){
const t=Math.max(0,Math.min(1,(velocity-75)/100)),planing=t*t*(3-2*t);
// The leading edge of the wake starts receding before the board fully lifts.
const speed=Math.max(0,Math.min(1,(velocity-40)/(WINDSURFER_MAX_SPEED-40)));
const contactLength=39-36*speed*speed*(3-2*speed);
const wave=Math.sin(clock*.023)+.47*Math.sin(clock*.037+1.3)+.2*Math.sin(clock*.061+.4);
const rise=Math.max(0,wave-.2),lift=planing*rise*.95;
const falling=-(.023*Math.cos(clock*.023)+.01739*Math.cos(clock*.037+1.3)+.0122*Math.cos(clock*.061+.4));
return {planing,lift,pitch:planing*(.055+.018*Math.sin(clock*.019)+rise*.025),
contactLength,contact:lift<.12,impact:planing*Math.max(0,falling)*20};
}
function windsurferBoardPose(m,clock=0){
const water=windsurferWaterPose(m?.velocity??70,clock),air=m?.air;
if(air&&Number.isFinite(air.elapsed)){
const peak=Math.max(air.peakHeight||0,air.height+Math.max(0,air.velocity||0)**2/360);
const jumpSize=Math.min(1,Math.sqrt(peak/55));
const tailPitch=.29+.16*jumpSize;
const rise=Math.max(0,air.velocity||0)/Math.max(1,air.launchVelocity||Math.sqrt(360*peak));
const kick=Math.min(1,air.elapsed/120),ease=kick*kick*(3-2*kick);
water.pitch=(air.launchPitch??water.pitch)+(tailPitch+.09*Math.min(1,rise)-(air.launchPitch??water.pitch))*ease;
water.aftLean=ease*(.75+.25*jumpSize);water.lift=0;
}else if(m?.landing){
const l=m.landing,t=Math.min(1,l.age/l.duration);
water.aftLean=(l.aftLean||0)*(1-t)*(1-t);
water.pitch+=(l.pitch-water.pitch)*(1-t)*(1-t);water.lift*=t*t*(3-2*t);
}
return water;
}
const WINDSURFER_SPRAY_EDGE=[[21,0],[9,3.36],[-5,3.22],[-18,1.96]];
function windsurferWakePoint(water,t){
// Measure back from the wet bow so the live crest and its trail meet on each rail.
const along=-18+water.contactLength*(1-t);
const width=boatSprayHullWidth(WINDSURFER_SPRAY_EDGE,along);
const spread=(.7+1.8*t)*(1-water.planing);
return [along,width+spread-.4*water.planing];
}
function recordWindsurferWake(motion,from,to,heading){
if(motion.air){motion.windsurfWakeGap=true;return;}
const distance=Math.hypot(to.x-from.x,to.y-from.y);if(distance<.001)return;
motion.wake=[];motion.bowWake??=[];motion.distance??=0;
const spacing=2.52,c=Math.cos(heading),s=Math.sin(heading),velocity=motion.velocity||0;
const speed=Math.min(1,velocity/WINDSURFER_MAX_SPEED);
for(let d=spacing-motion.distance;d<=distance;d+=spacing){
const clock=(motion.clock||0)-(distance-d)/Math.max(1,velocity)*1000,water=windsurferWaterPose(velocity,clock);
if(!water.contact){motion.windsurfWakeGap=true;continue;}
const serial=motion.wakeSerial=(motion.wakeSerial||0)+1;
const jitter=water.planing*Math.sin(serial*2.399+clock*.009);
const [along,width]=windsurferWakePoint(water,.2);
const displacement=Math.sqrt(speed)*(1-water.planing);
for(const side of [-1,1]){
const across=side*width+jitter*.6;
const x=from.x+(to.x-from.x)*d/distance+c*along-s*across;
const y=from.y+(to.y-from.y)*d/distance+s*along+c*across;
if(sharkWater(x,y))motion.bowWake.push({x,y,heading:heading+jitter*.08,side,age:0,scale:.42,
wakeSize:1+displacement*.4-water.planing*.3+water.impact*.6+(jitter+1)*water.planing*.25,
speed:speed*(.65+water.impact*.35)+displacement*.38,velocity,breakBefore:!!motion.windsurfWakeGap});
}
motion.windsurfWakeGap=false;
}
motion.distance=(motion.distance+distance)%spacing;motion.bowWake=motion.bowWake.slice(-256);
}
function drawWindsurferBowWake(water,velocity,clock){
if(!water.contact||!(velocity>.5)||water.planing===1)return;
const strength=Math.min(1,Math.sqrt(velocity/45))*(1-water.planing);
ctx.save();ctx.lineCap='round';
const alpha=ctx.globalAlpha;
for(const side of [-1,1]){
let [x,y]=windsurferWakePoint(water,0);
for(let i=1;i<=8;i++){
const t=i/10,[nextX,nextY]=windsurferWakePoint(water,t);
const pulse=Math.sin(i*1.8-clock*.012+side);
ctx.beginPath();ctx.moveTo(x,side*y);ctx.lineTo(nextX,side*nextY);
ctx.globalAlpha=alpha*strength*(1-t)*.28;
ctx.lineWidth=3.6;ctx.strokeStyle='#92d7d4';ctx.stroke();
ctx.globalAlpha=alpha*strength*(1-t)*(.65+.2*pulse);
ctx.lineWidth=1.55-t+.3*pulse;ctx.strokeStyle='#effff6';ctx.stroke();
x=nextX;y=nextY;
}
}
ctx.restore();
}
function windsurferSprayEffect(m){return {motion:m,edge:WINDSURFER_SPRAY_EDGE,scale:.5,perSection:4};}
function advanceWindsurferWaves(m,dt){
m.spray=(m.spray||[]).filter(p=>{p.age+=dt/1000;return p.age<p.life+.22;}).slice(-400);
m.waveSplashes=(m.waveSplashes||[]).filter(p=>{p.age+=dt;return p.age<850;});
if((m.air?.height||0)>2){m.waveContacts=null;m.waveSpraySweep=null;return;}
const time=state.surfRental?surfClock:frame*16.667,effect=windsurferSprayEffect(m);
// The swell can catch an idle board from behind. Start at whichever end
// meets the crest first, then let the shared spray sweep follow contact.
let rig;
effect.railPoint=(along,across)=>{
rig??=windsurferRig(player.x,player.y,m.heading,m.clock,m,windsurferWavePose(m,time));
const rail=rig.world(along,across,0),[x,y]=rig.project(rail),z=Math.max(0,rig.heightAt(rail));
return [x,y+z,z];
};
const bow=effect.edge[0][0],stern=effect.edge.at(-1)[0];
const previous=m.waveContacts||[];
m.waveContacts=Array.from({length:3},(_,i)=>[bow,stern].map(along=>boatWaveContact(player.x,player.y,m.heading,'fishing',i,time,along)));
if(!m.waveSpraySweep){
for(let i=0;i<3;i++){
const ends=m.waveContacts[i];
for(let end=0;end<2;end++){
const hit=ends[end],before=previous[i]?.[end];
if(!hit||!before||Math.abs(hit.offset-before.offset)>=60||hit.offset*before.offset>0)continue;
const direction=Math.sign(hit.offset-before.offset),other=ends[1-end];
if(!direction||before.offset===0||(other&&direction*(hit.offset-other.offset)<0))continue;
const impact=(32+Math.min(180,m.velocity)*.6)*Math.sqrt(hit.strength);
m.waveSpraySweep={next:0,index:i,impact,direction,reverse:end===1};
break;
}
if(m.waveSpraySweep)break;
}
}
advanceBoatWaveSpray(time,effect);
}
function clipWindsurferWaveSpray(rig){
const edge=WINDSURFER_SPRAY_EDGE,outline=[...edge.map(([a,b])=>[a,-b]),...edge.slice(1).reverse()];
ctx.beginPath();ctx.rect(WORLD.left-1000,-1000,WORLD.width+2000,WORLD.height+2000);
outline.forEach(([a,b],i)=>{const p=rig.point(a,b,0);if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);});
ctx.closePath();ctx.clip('evenodd');
}
function advanceWindsurfing(dt){
if(!windsurfSession||dt<=0||document.querySelector('dialog[open]'))return;
// Small simulation steps keep the hand release and rig swing consistent at any frame rate.
for(let remaining=dt;remaining>0&&windsurfSession;remaining-=Math.min(20,remaining))stepWindsurfing(Math.min(20,remaining));
}
function stepWindsurfing(dt){
const m=windsurfSession,seconds=dt/1000,pressed=(...names)=>names.some(k=>keys.has(k));
m.clock+=dt;ageBoatWake(m,dt);
if(m.crash){advanceWindsurferCrash(m,dt);return;}
const thrust=pressed('w','arrowup','up'),brake=pressed('s','arrowdown','down'),steer=Number(pressed('d','arrowright','right'))-Number(pressed('a','arrowleft','left'));
m.steering+=(steer-m.steering)*Math.min(1,seconds*6);
// Retain a little rudder/rig authority in irons so the rider can turn out of the no-go zone.
const heading=m.heading+steer*2.2*seconds*Math.max(.24,Math.min(1,m.velocity/35))*(m.flip?.78:1);
if(!m.air){
if(windsurferClear(player.x,player.y,heading))m.heading=heading;
else if(steer&&m.velocity>1){crashWindsurfer(m);return;}
}
if(!m.air)advanceWindsurferRig(m,dt);
const drive=windsurfDrive(m.heading),sheet=m.flip?.48:1;
if(m.flip||!windsurferOnBeamReach(m.heading)||brake)m.trimWanted=false;
const trimTarget=m.trimWanted?1:0;m.trim??=0;
m.trim+=Math.sign(trimTarget-m.trim)*Math.min(Math.abs(trimTarget-m.trim),seconds*1.5);
const target=WINDSURFER_MAX_SPEED*(1+WINDSURFER_TRIM_BOOST*m.trim)*drive*sheet;
const acceleration=m.air?0:brake?-100:thrust&&drive>0?(m.velocity<target?55*drive*sheet:m.velocity>target?-45:0):drive===0?-55:-18;
const nextVelocity=m.velocity+acceleration*seconds;
const controlled=thrust&&!brake&&drive>0?(m.velocity<target?Math.min(target,nextVelocity):Math.max(target,nextVelocity)):nextVelocity;
m.velocity=Math.max(0,Math.min(WINDSURFER_MAX_SPEED*(1+WINDSURFER_TRIM_BOOST),controlled));
const from={x:player.x,y:player.y},distance=m.velocity*seconds,steps=Math.max(1,Math.ceil(distance/2));
for(let i=0;i<steps;i++){
const x=player.x+Math.cos(m.heading)*distance/steps,y=player.y+Math.sin(m.heading)*distance/steps;
if(!windsurferFlightClear(x,y,m.heading,m.air?.height||0)){
if(m.velocity>0){crashWindsurfer(m);return;}break;
}player.x=x;player.y=y;
}
advanceWindsurferWaves(m,dt);advanceWindsurferAir(m,dt);recordWindsurferWake(m,from,player,m.heading);
}
// Fixed-length joints in world space; height is projected only after solving the body.
function windsurfJoint(root,end,upper,lower,bendHint){
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const delta=sub(end,root),distance=Math.hypot(...delta)||.001,axis=delta.map(v=>v/distance);
const reach=Math.min(upper+lower-.05,Math.max(Math.abs(upper-lower)+.05,distance));
const tip=root.map((v,i)=>v+axis[i]*reach),along=(upper*upper-lower*lower+reach*reach)/(2*reach);
let bend=bendHint.map((v,i)=>v-axis[i]*dot(bendHint,axis)),length=Math.hypot(...bend);
if(length<.001){bend=sub([0,0,1],axis.map(v=>v*axis[2]));length=Math.hypot(...bend)||1;}
const radius=Math.sqrt(Math.max(0,upper*upper-along*along));
return {joint:root.map((v,i)=>v+axis[i]*along+bend[i]/length*radius),end:tip};
}
function windsurferFootPose(rig,m=null){
const sail=rig.sail,flip=m?.flip,rail=1.8,t=sail.progress;
const leadFoot=flip?.leadFoot??m?.leadFoot??(sail.tack<0?0:1);
const oldRail=-(flip?.from??sail.tack)*rail,newRail=-(flip?.to??sail.tack)*rail;
const ease=(start,end)=>{const u=Math.max(0,Math.min(1,(t-start)/(end-start)));return u*u*(3-2*u);};
const step=(from,to,start,end)=>{
const u=ease(start,end),moving=t>start&&t<end;
return {local:moving?from.map((v,i)=>v+(to[i]-v)*u+(i===2?Math.sin(Math.PI*u)*1.35:0)):(u===0?from:to).slice(),planted:!moving};
};
// Keep both feet near the mast until the board starts planing.
const planing=rig.water.planing,frontAlong=3*(1-planing),rearAlong=-3-7*planing;
let front={local:[frontAlong,oldRail,1],planted:true},rear={local:[rearAlong,oldRail,1],planted:true};
if(flip){
// First stand shoulder-width apart at the front, facing the nose. Then move
// only the old front foot aft onto the new rail; the new front foot stays put.
rear=step(rear.local,[frontAlong,newRail,1],.2,.44);
front=step(front.local,[rearAlong,newRail,1],.54,.86);
}
const feet=[];feet[leadFoot]=front;feet[1-leadFoot]=rear;
const across=(front.local[1]+rear.local[1])*.5;
const shifting=flip?Math.sin(Math.PI*ease(.18,.9)):0;
const along=-3-2*planing+(flip?(frontAlong-rearAlong)*.4*(ease(.18,.44)-ease(.54,.9)):0);
return {feet3:feet.map(f=>rig.world(...f.local)),feetLocal:feet.map(f=>f.local),planted:feet.map(f=>f.planted),leadFoot,across,along,crouch:shifting*.55};
}
function windsurferRiderPose(rig,clock=0,m=null){
const wind=SAILING_WIND,sail=rig.sail,heading=rig.heading;
const speed=Math.min(1,(m?.velocity??70)/(WINDSURFER_MAX_SPEED*(1+WINDSURFER_TRIM_BOOST))),release=sail.release;
const load=speed*windsurfDrive(heading)*(1-release*.8);
const flex=Math.sin(clock*.006)*.25*speed;
const stance=windsurferFootPose(rig,m),{across,feet3}=stance;
const aftLean=rig.water.aftLean||0,rearLoad=speed*(1-release*.85);
const hipHeight=9.6+rig.water.planing*.5-load*.9-flex-release*.25-stance.crouch-speed*1.4-aftLean*1.6;
// Settle onto the tail foot under sail pressure, and return toward center to step.
const balanceSide=rig.riderSide;
const carve=(m?.steering||0)*speed*.7,hip3=rig.world(stance.along-rearLoad*3-aftLean*1.4,across+carve-balanceSide*sail.idle*1.6,hipHeight);
hip3[0]-=wind.x*(.4+load*.8);hip3[1]-=wind.y*(.4+load*.8);
// With sail pressure the rider sits out upwind; during a flip they stand taller
// and bring the rig close. Feet stay planted and knees absorb the weight transfer.
const forward=[Math.cos(heading),Math.sin(heading),0];
const forwardWithWind=forward[0]*wind.x+forward[1]*wind.y;
const lean=.8+load*2+Math.max(0,-forwardWithWind-.7)*(1-rig.water.planing);
const shoulderAft=4*aftLean+(1-rig.water.planing);
const shoulder3=[hip3[0]-wind.x*lean-forward[0]*shoulderAft,hip3[1]-wind.y*lean-forward[1]*shoulderAft,hip3[2]+9.1-aftLean];
const shoulderAxis=[forward[1],-forward[0],0];
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Sit out over the windward rail and hinge at the waist toward the mast.
const bend=sail.idle*.78;
const reach=9.1*Math.sin(bend);
for(let i=0;i<2;i++){
const direction=forward[i]*.74-shoulderAxis[i]*balanceSide*.3;
shoulder3[i]+=(hip3[i]-shoulder3[i])*sail.idle+direction*reach;
}
shoulder3[2]-=9.1*(1-Math.cos(bend));
const targets=[];
for(let hand=0;hand<2;hand++){
const wasFront=hand===sail.frontHand;
let target=rig.grip3(wasFront?.04:.32),gripping=true,front=wasFront;
if(m?.flip){
const {from,to}=m.flip;
front=sail.catchFront===1?hand===sail.backHand:wasFront;
if(wasFront){
// Guide the sail by the mast until the other hand has secured the opposite rail.
const guide=lerp(rig.rail3(.04,from),rig.boomStart3,sail.letGo);
target=lerp(guide,rig.rail3(.32,to),sail.moveAft);
// Lift the open hand away from the boom on its way to the new aft grip.
target[2]+=2*Math.sin(Math.PI*sail.moveAft);
gripping=sail.moveAft===0||sail.moveAft===1;
}else{
const free=[shoulder3[0]+shoulderAxis[0]*(hand?3:-3),shoulder3[1]+shoulderAxis[1]*(hand?3:-3),hip3[2]+2];
target=lerp(lerp(rig.rail3(.32,from),free,sail.letGo),rig.rail3(.12-.08*sail.moveAft,to),sail.catchFront);
gripping=sail.letGo===0||sail.catchFront===1;
}
}
const releaseGrip=front?0:sail.freeHand;
targets.push({hand,front,gripping:gripping&&!releaseGrip,target,releaseGrip});
}
// Fit the shoulder to the whole reach so opening or closing a hand never pops the pose.
for(let pass=0;pass<8;pass++)for(const hand of targets){
const sign=hand.hand?1:-1,start=shoulder3.map((v,i)=>v+shoulderAxis[i]*sign*1.8);
const delta=hand.target.map((v,i)=>v-start[i]),distance=Math.hypot(...delta),reach=11.5;
if(distance>reach)for(let i=0;i<3;i++)shoulder3[i]+=delta[i]*(distance-reach)/distance*(1-hand.releaseGrip);
}
// Guide the mast arm around the rising sail.
const swingArm=sail.freeHand*(1-sail.idle**3);
const elbowDown=[wind.x*.3,wind.y*.3,-1],elbowHint=[...elbowDown];
for(let i=0;i<2;i++){
const outward=2*(shoulderAxis[i]*balanceSide-forward[i]);
elbowHint[i]+=(outward-elbowHint[i])*swingArm;
}
const arms=targets.map(hand=>{
const sign=hand.hand?1:-1,start=shoulder3.map((v,i)=>v+shoulderAxis[i]*sign*1.8);
const solved=windsurfJoint(start,hand.target,6,6,hand.front?elbowHint:elbowDown);
if(hand.releaseGrip){
// The rider's back tilts with the spine. Tuck the elbow behind the ribs
// and let the forearm hang with gravity, independent of the sail angle.
const spine=shoulder3.map((v,i)=>v-hip3[i]);
const back=[-forward[0]*spine[2],-forward[1]*spine[2],forward[0]*spine[0]+forward[1]*spine[1]];
const tucked=spine.map((v,i)=>-v+.55*back[i]);
const upper=solved.joint.map((v,i)=>v-start[i]);
const lower=solved.end.map((v,i)=>v-solved.joint[i]);
// Rotate each segment into the grip pose without changing its length.
const swing=(root,held,rest)=>{
const length=Math.hypot(...rest);
const direction=lerp(held,rest.map(v=>6*v/length),hand.releaseGrip);
const scale=6/Math.hypot(...direction);
return root.map((v,i)=>v+direction[i]*scale);
};
solved.joint=swing(start,upper,tucked);
solved.end=swing(solved.joint,lower,[0,0,-1]);
hand.target=solved.end;
}
return {...hand,start3:start,elbow3:solved.joint,hand3:solved.end,start:rig.project(start),elbow:rig.project(solved.joint),point:rig.project(solved.end)};
});
// Pelvis attachment follows the actual foot span, not the shoulder's travel-facing
// left/right frame. Otherwise swapping lead feet attaches each leg across its mate.
const footSpan=feet3[1].map((v,i)=>i<2?v-feet3[0][i]:0),spanLength=Math.hypot(...footSpan)||1;
const pelvisAxis=footSpan.map(v=>v/spanLength);
// Knees follow the toes/board, with a small leeward bias. Never flip their
// bend pole when the pelvis rotates during the foot switch.
const kneeFacing=[forward[0]+wind.x*.15,forward[1]+wind.y*.15,-.1];
const legs=feet3.map((foot,i)=>{
const root=hip3.map((v,j)=>v+pelvisAxis[j]*(i?1:-1)*1.2);
const solved=windsurfJoint(root,foot,5.4,5.4,kneeFacing);
const heel3=solved.end.map((v,j)=>v-forward[j]*.7),toe3=solved.end.map((v,j)=>v+forward[j]*1.5);
return {index:i,hip3:root,knee3:solved.joint,foot3:solved.end,heel3,toe3,hip:rig.project(root),knee:rig.project(solved.joint),foot:rig.project(solved.end)};
});
const head3=[shoulder3[0]+forward[0]*.6,shoulder3[1]+forward[1]*.6,shoulder3[2]+6];
return {hip:rig.project(hip3),shoulder:rig.project(shoulder3),head:rig.project(head3),feet:legs.map(l=>l.foot),hands:arms,legs,
hip3,shoulder3,head3,feet3,stance,release,flex,load,forward,shoulderAxis,pelvisAxis,rearLoad,face:heading};
}
function windsurfSailSide(rig,point){
const n=rig.sailNormal,delta=point.map((v,i)=>v-rig.tack3[i]);
// Transform the toward-camera ray back through the forward loop for sail occlusion.
return delta.reduce((sum,v,i)=>sum+v*n[i],0)*n.reduce((sum,v,i)=>sum+v*rig.cameraRay[i],0);
}
function clipWindsurfSailOverlap(rig,point){
if(windsurfSailSide(rig,point)<-1e-6){
// Hide only the overlap with the opaque fabric, preserving the limb outside it.
ctx.beginPath();ctx.rect(rig.mast[0]-10000,rig.mast[1]-10000,20000,20000);
windsurferSailPath(rig);ctx.clip('evenodd');
}
}
function withWindsurfSailOcclusion(rig,point,draw){
ctx.save();clipWindsurfSailOverlap(rig,point);draw();ctx.restore();
}
function drawWindsurfLimb(rig,a,b,color,width){
const sideA=windsurfSailSide(rig,a),sideB=windsurfSailSide(rig,b);
if(sideA*sideB<-1e-12){
const t=sideA/(sideA-sideB),cross=a.map((v,i)=>v+(b[i]-v)*t);
drawWindsurfLimb(rig,a,cross,color,width);drawWindsurfLimb(rig,cross,b,color,width);return;
}
const middle=a.map((v,i)=>(v+b[i])*.5);
withWindsurfSailOcclusion(rig,middle,()=>characterLimb([rig.project(a),rig.project(b)],color,width));
}
function drawWindsurfRider(rig,clock=0,m=null,uniform=null,poseOverride=null){
const pose=poseOverride||windsurferRiderPose(rig,clock,m),{hip,shoulder,head}=pose;
const colors=uniform||characterColors(),skin=uniform?.skin||'#f2c992',pants=uniform?.trousers||'#294d61';
const chestWidth=2+Math.abs(Math.sin(pose.face))*1.5;
const up=rig.project(pose.head3.map((v,i)=>v+(i===2?1:0))),ux=up[0]-head[0],uy=up[1]-head[1],ul=Math.hypot(ux,uy)||1;
const cross=[-uy/ul,ux/ul],offset=(p,d)=>[p[0]+cross[0]*d,p[1]+cross[1]*d];
ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
// Keep the entire mounted silhouette behind foreground fabric, including joints
// that reach across its plane during the grip exchange.
clipWindsurfSailOverlap(rig,poseOverride?pose.hip3:rig.grip3(.5));
withWindsurfSailOcclusion(rig,pose.hip3,()=>{
const legDepth=leg=>leg.hip3[1]+leg.knee3[1]+leg.foot3[1]+leg.hip3[2]+leg.knee3[2]+leg.foot3[2];
for(const leg of [...pose.legs].sort((a,b)=>legDepth(a)-legDepth(b))){
characterLimb([leg.hip,leg.knee,leg.foot],'#193d50',3.4);
const shortsEnd=leg.hip.map((v,i)=>v+(leg.knee[i]-v)*.58);
characterLimb([leg.hip,shortsEnd],pants,2.8);characterLimb([shortsEnd,leg.knee,leg.foot],skin,2.2);
ellipse(leg.knee[0],leg.knee[1],1.2,1.2,skin);ellipse(leg.knee[0]-.25,leg.knee[1]-.3,.45,.65,'#fff3cf45');
characterLimb([rig.project(leg.heel3),rig.project(leg.toe3)],skin,1.9);
}
});
const arm=hand=>{
for(const [a,b] of [[hand.start3,hand.elbow3],[hand.elbow3,hand.hand3]]){
drawWindsurfLimb(rig,a,b,'#9c7154',2.7);drawWindsurfLimb(rig,a,b,skin,1.9);
}
// A short shirt sleeve joins the shoulder instead of a bare line starting at the neck.
drawWindsurfLimb(rig,hand.start3,hand.start3.map((v,i)=>v+(hand.elbow3[i]-v)*.27),colors.shirt,3);
withWindsurfSailOcclusion(rig,hand.hand3,()=>{
ellipse(hand.point[0],hand.point[1],1.25,1.05,skin);
if(!hand.gripping)for(let finger=0;finger<3;finger++)characterLimb([hand.point,[hand.point[0]-.8+finger*.7,hand.point[1]+1.6]],skin,.55);
});
};
// Compare each reach with the shoulder along the board-plane view direction.
// Height alone would bring a raised hand in front of a rider sailing away.
const [viewX,viewY]=poseOverride?[0,1]:rig.cameraRay;
const reaches=pose.hands.map(hand=>{
const depth=[hand.start3,hand.elbow3,hand.hand3].reduce((sum,p)=>
sum+(p[0]-pose.shoulder3[0])*viewX+(p[1]-pose.shoulder3[1])*viewY,0);
return {hand,depth};
}).sort((a,b)=>a.depth-b.depth);
for(const reach of reaches)if(reach.depth<=0)arm(reach.hand);
withWindsurfSailOcclusion(rig,pose.shoulder3,()=>{
ellipse(hip[0],hip[1]+.5,3.4,1.8,pants);
polygon([offset(hip,-2.8),offset(hip,2.8),offset(shoulder,chestWidth),offset(shoulder,-chestWidth)],colors.shirt);
polygon([offset(hip,-2.5),offset(hip,-.6),offset(shoulder,-chestWidth+1),offset(shoulder,-chestWidth)],colors.accent||'#ffda76');
characterLimb([offset(hip,2),offset(shoulder,2.5)],'#294d6135',.8);
// A padded waist harness and buckle follow the rider through the loop.
const waist=hip.map((v,i)=>v+(shoulder[i]-v)*.22);
characterLimb([offset(waist,-2.6),offset(waist,2.6)],'#18394d',1.85);
characterLimb([offset(waist,-.6),offset(waist,.6)],'#f9c559',1.3);
characterLimb([shoulder,[head[0]-ux*2.5,head[1]-uy*2.5]],skin,2.5);
});
withWindsurfSailOcclusion(rig,pose.head3,()=>{
ctx.save();ctx.translate(head[0],head[1]);ctx.rotate(Math.atan2(ux,-uy));ctx.scale(.78,.78);
drawBoatDriverFace(0,0,colors.hair||'#654a37',!uniform&&currentProfile().character==='girl',pose.face);
if(uniform?.hat){ellipse(0,-4.5,5.1,2.2,uniform.hat);characterLimb([[-4.8,-3.6],[4.8,-3.6]],uniform.hat,1.3);}
ctx.restore();
});
for(const reach of reaches)if(reach.depth>0)arm(reach.hand);
ctx.restore();
}
// Sample the wave in board coordinates. The face steepens and narrows
// towards the barrel, while the back of the swell falls away more gently.
function windsurferWavePose(m,time,x=player.x,y=player.y){
if(!m||m.crash||m.air||y<beachShoreY(x)-SURF_SWELL_START-70)return null;
const c=Math.cos(m.heading),s=Math.sin(m.heading);
for(let i=0;i<3;i++){
const distance=surfWaveDistance(i,time),offset=y-beachWaveSurfaceY(x,i,time);
if(Math.abs(offset)>65)continue;
const fade=Math.min(1,(SURF_SWELL_START-distance)/30);
const size=coastalWaveSize(i,distance,time),collapse=Math.max(0,1-distance/45);
const profile=beachWaveProfile(x,i,time),foam=beachWaveWhitewaterProfile(x,i,time);
const slope=(beachWaveSurfaceY(x+2,i,time)-beachWaveSurfaceY(x-2,i,time))/4;
const crossing=Math.abs(s-c*slope)/Math.hypot(1,slope);
// Only dense whitewater can overrun the board. The thin tail of the
// previous break reaches far along the next unbroken shoulder.
let broken=0,wash=0;
if(foam&&profile.foam>.1){
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const planing=smooth((m.velocity-75)/25)*smooth((crossing-.15)/.15);
const depth=y-foam.y,lipStart=8*foam.height/50;
// Let the board settle as the mouth peels across it, without snapping
// between the height of the unbroken crest and the trough.
broken=(1-planing)*smooth((x-foam.lipX-lipStart)/16)*smooth((profile.foam-.1)/.25);
if(depth>foam.top-20&&depth<foam.bottom+21)
wash=broken*fade*islandSwellStrength(x,y)*size*(1-collapse*.92)*(5+11*profile.foam);
}
const sample=along=>{
const px=x+c*along,py=y+s*along;
const delta=py-beachWaveSurfaceY(px,i,time);
const peel=beachWaveProfile(px,i,time).breaking;
const width=delta>0?38-20*peel:40;
if(Math.abs(delta)>=width)return 0;
const height=beachWaveFaceHeight(peel,size,collapse,islandSwellStrength(px,py));
return (1-broken)*fade*height*(1+.35*peel)*(.5+.5*Math.cos(Math.PI*delta/width));
};
const nose=sample(14),tail=sample(-14),middle=sample(0);
const lift=Math.max(middle,(nose+tail)/2);
if(lift>0||wash>0)return {lift,pitch:Math.atan2(nose-tail,28),wash};
}
return null;
}
// Intersect the actual tilted fabric with the top of the wash in 3D.
// This also leaves a dipped clew in the foam when the mast is well clear.
function windsurferDrySail(rig,height){
const outline=rig.outlineLocal.map(([u,h])=>rig.sailPoint3(u,h)),dry=[];
let a=outline.at(-1),za=rig.heightAt(a);
for(const b of outline){
const zb=rig.heightAt(b);
if((za>height)!==(zb>height)){
const t=(height-za)/(zb-za);
dry.push(rig.project(a.map((v,j)=>v+t*(b[j]-v))));
}
if(zb>height)dry.push(rig.project(b));
a=b;za=zb;
}
return dry;
}
function clipWindsurferWhitewater(rig,height){
const dry=windsurferDrySail(rig,height);
if(dry.length<3)return;
ctx.beginPath();ctx.rect(camera.x,camera.y,WORLD.viewWidth,WORLD.viewHeight);
ctx.moveTo(...dry[0]);
for(let i=1;i<dry.length;i++)ctx.lineTo(...dry[i]);
ctx.closePath();ctx.clip('evenodd');
}
function drawPlayerWindsurfer(wave=null){
const m=windsurfSession||parkedWindsurfer;if(!m)return;
if(!windsurfSession){
const c=m.crash,b=c.board;
drawWindsurfer(b.x,b.y,b.heading??m.heading,m.clock,0,{...m,crash:null,velocity:0,wreckFold:1,air:{height:b.floor,flipElapsed:null}});
return;
}
const effect=windsurferSprayEffect(m);drawBoatWaveSplashes('windsurfer',effect);
drawBoatTrimSpray(player.x,player.y,m.heading,'windsurfer',false,effect);
const c=m.crash,board=c?.board;
const wreck=c?{...m,crash:null,velocity:0,wreckFold:Math.min(1,c.elapsed/600)*(c.phase==='mount'?Math.max(0,1-c.mountElapsed/600):1),air:{height:Math.max(board.floor,board.height-c.elapsed*c.elapsed*.00009),flipElapsed:null}}:m;
if(c){
wreck.tack=windsurferTack(board.heading??m.heading);wreck.frontHand=0;
if(c.phase==='mount')wreck.mountDip=Math.min(1,c.mountElapsed/600);
}
const rig=drawWindsurfer(board?.x??player.x,board?.y??player.y,board?.heading??m.heading,m.clock,0,wreck,wave);
if(c){
drawWindsurferCrash(m,rig);
if(c.splash)drawWaterSplash(c.splash.x,c.splash.y,(c.elapsed-c.splash.start)/1000,c.splash.scale);
}else drawWindsurfRider(rig,m.clock,m);
effect.clip=()=>clipWindsurferWaveSpray(rig);drawBoatTrimSpray(player.x,player.y,m.heading,'windsurfer',true,effect);
return rig;
}
$('#buyWindsurfer').onclick=buyWindsurfer;$('#mapSailingStop').onclick=finishWindsurfing;$('#mapSailingTrim').onclick=trimWindsurfer;$('#mapSailingJump').onclick=jumpWindsurfer;$('#mapSailingRemount').onclick=remountWindsurfer;

const WATERSPORTS_DOCK={x:550,y:247},WAKEBOARD_COST=25,WATERSKIS_COST=100,WAKEBOARD_ROPE=140,WAKEBOARD_SPEED=.15;
// Moor parallel to the pier so the long stern and prop clear the timber.
const wakeboardDockHeading=Math.PI*1.5;
let wakeboardRide=null,wakeboardBoatTrip=null,wakeboardDockWake=null,wakeboardCrash=null,watersportsRiderWake={wake:[],bowWake:[]};
function resetWatersports(){windsurfSession=null;parkedWindsurfer=null;watersportsRiderWake={wake:[],bowWake:[]};wakeboardRide=null;wakeboardBoatTrip=null;wakeboardDockWake=null;wakeboardCrash=null;}
function nearWatersportsDock(){return !surfSession&&!beachTransfer&&!wakeboardCrash&&!frisbeeGame&&!volleyball&&!wakeboardRide&&!dragonFlight&&!swimming&&!boating&&!voyage&&!shoreClimb&&!shoreRecovery&&!diveAnimation&&Math.hypot(player.x-WATERSPORTS_DOCK.x,player.y-WATERSPORTS_DOCK.y)<42;}
function canCallWatersportsBoat(){return nearWatersportsDock()&&!!wakeboardBoatTrip&&!boatUnavailable('tow');}
function callWatersportsBoat(){
if(!canCallWatersportsBoat()||document.querySelector('dialog[open]'))return;
const x=WATERSPORTS_DOCK.x+40,y=WATERSPORTS_DOCK.y+18,heading=wakeboardDockHeading;
if(!boatPoseClear(x,y,heading,'tow')){toast('The watersports berth is blocked. Move the other boat away, then call again.');return;}
wakeboardDockWake={wake:wakeboardBoatTrip.wake,bowWake:wakeboardBoatTrip.bowWake||[]};
wakeboardBoatTrip=null;
keys.clear();updateWaterControls();canvas.focus({preventScroll:true});
toast('Your watersports boat is back at the dock!');
}
const WAKEBOARD_FALL_LIMIT=5;
function updateWakeboardHeat(heat){
$('#wakeHeat').hidden=!heat;
if(!heat)return;
$('#wakeScore').textContent=heat.score.toLocaleString('en-US');
$('#wakeBest').textContent=state.wakeboardBest.toLocaleString('en-US');
const left=WAKEBOARD_FALL_LIMIT-heat.falls;
$('#wakeFalls').textContent=`${left} wipeout${left===1?'':'s'} left`;
const combo=wakeboardRide.combo;
$('#wakeTrick').textContent=wakeboardRide.pickup?'Wipeout!':combo?.length?wakeboardTrickNames(combo):heat.lastTrick||'Wake to wake';
$('#wakeBonus').textContent=wakeboardRide.pickup?(wakeboardRide.pickup.grabbed?'HOLD ON!':'GRAB THE ROPE'):combo?.length?'LAND TO SCORE':heat.feedback||'LAND ON THE OPPOSITE CREST';
}
function updateWakeboardUI(){
updateWakeboardHeat(wakeboardRide?.heat);
$('#buyWindsurfer').textContent=state.windsurfer?'Windsurfer owned ✓':'Buy windsurfer · 50 ◆';
$('#buyWindsurfer').disabled=!!state.windsurfer||state.crystals<50;
$('#mapSailingStop').hidden=!windsurfSession;
$('#buyWakeboardDock').textContent=state.wakeboard?'Wakeboard owned ✓':'Buy wakeboard · 25 ◆';
$('#buyWakeboardDock').disabled=!!state.wakeboard||state.crystals<WAKEBOARD_COST;
$('#buyWaterskisDock').textContent=state.waterskis?'Waterskis owned ✓':'Buy waterskis · 100 ◆';
$('#buyWaterskisDock').disabled=!!state.waterskis||state.crystals<WATERSKIS_COST;
$('#mapWakeboardStop .suggestion-label').textContent=wakeboardRide?.equipment==='waterskis'?'Finish waterskiing':'Finish wakeboarding';
for(const [id,equipment] of [['mapWakeboardStart','wakeboard'],['mapWaterskisStart','waterskis']]){
$('#'+id).hidden=!state[equipment]||!nearWatersportsDock()||!!wakeboardBoatTrip;
$('#'+id).disabled=!!wakeboardBoatTrip||!!wakeboardCrash||boatUnavailable('tow');
}
$('#mapWatersportsCall').hidden=!canCallWatersportsBoat();
updateWakeboardJumpButton(wakeboardRide);
$('#mapWakeboardStop').hidden=!wakeboardRide;
}
function buyWakeboard(){
if(state.wakeboard)return;
if(state.crystals<WAKEBOARD_COST){toast('A wakeboard costs 25 crystals. Keep exploring to earn more!');return;}
state.crystals-=WAKEBOARD_COST;state.wakeboard=true;update();chime();toast('Wakeboard ready! Head to the watersports dock on Moonwater Island.');
}
function buyWaterskis(){
if(state.waterskis)return;
if(state.crystals<WATERSKIS_COST){toast('Waterskis cost 100 crystals. Keep exploring to earn more!');return;}
state.crystals-=WATERSKIS_COST;state.waterskis=true;update();chime();toast('Waterskis ready! Head to the watersports dock on Moonwater Island.');
}
function openWatersports(){if(activeSubmenu!=='water')toggleSubmenu('water');updateWakeboardUI();}
function visitWatersportsDock(){
if(wakeboardCrash||frisbeeGame||volleyball||wakeboardRide||dragonFlight||boating||swimming||voyage||shoreRecovery){toast('Finish your current ride before visiting the watersports dock.');return;}
player.x=WATERSPORTS_DOCK.x;player.y=WATERSPORTS_DOCK.y-18;keys.clear();save();updateWaterControls();closeMapPanel();
}
// Distances from the course center to the transom, tow eye and propeller.
const TOW_TRANSOM=31,TOW_BOW=33,TOW_PROP=TOW_TRANSOM+6;
const TOW_BAR=-9,TOW_PIN=21,WAKEBOARD_HANDLE=3.5;
const towRise=(lift=0)=>TOW_PIN-6-lift;
const towSpan=(lift=0)=>Math.sqrt(WAKEBOARD_ROPE**2-towRise(lift)**2);
function wakeboardTowPoint(boat,heading){
return {x:boat.x+Math.cos(heading)*TOW_BAR,y:boat.y+Math.sin(heading)*TOW_BAR};
}
// The plan-view constraint stays stable while the fitting rolls with the hull.
function towPinScreen(ride){
const {boat,heading,roll=0}=ride;
return boatFittingProjection(boat.x,boat.y,heading,roll)(TOW_BAR,0,towDeckHeight(TOW_BAR,towWakeLoad(ride))+TOW_PIN-2);
}
function initialWakeboardRider(boat,heading,reach=towSpan()+WAKEBOARD_HANDLE){
const anchor=wakeboardTowPoint(boat,heading);
return {x:anchor.x-Math.cos(heading)*reach,y:anchor.y-Math.sin(heading)*reach,vx:Math.cos(heading)*WAKEBOARD_SPEED*1000,vy:Math.sin(heading)*WAKEBOARD_SPEED*1000};
}
function predictWakeboardRider(rider,fromBoat,toBoat,fromHeading,toHeading,dt,control={x:0,y:0}){
const seconds=dt/1000,anchor=wakeboardTowPoint(toBoat,toHeading);
const turn=Math.atan2(Math.sin(toHeading-fromHeading),Math.cos(toHeading-fromHeading))/seconds;
const speed=Math.hypot(toBoat.x-fromBoat.x,toBoat.y-fromBoat.y)/seconds;
// Planing against the water banks the board toward the outside of the boat's turn.
// Tangential momentum persists; rope tension can pull, but never push, the rider.
const carve=turn*speed*(control.carve??1.4),drag=control.airborne?1:Math.exp(-.55*seconds);
let vx=rider.vx*drag+Math.sin(toHeading)*carve*seconds,vy=rider.vy*drag-Math.cos(toHeading)*carve*seconds;
if(control.board){
// Edge across the tow path. Steering along it cannot drive the board into the stern.
const c=Math.cos(toHeading),s=Math.sin(toHeading),edge=control.y*c-control.x*s;
const side=(rider.y-fromBoat.y)*c-(rider.x-fromBoat.x)*s;
// Set the inside edge on touchdown. Turn the glide toward the wake even
// before the rope reloads, shedding forward speed as the rail bites.
if(control.landing&&!control.airborne&&edge*side<0){
const angle=Math.atan2(vy*c-vx*s,vx*c+vy*s),direction=Math.sign(edge);
// Limit the carve to about 49 degrees off the boat's heading.
const rotation=Math.max(0,Math.min(Math.abs(edge)*6*seconds,.85-angle*direction));
const heading=toHeading+angle+direction*rotation;
const glide=Math.hypot(vx,vy)*Math.exp(-.55*rotation);
vx=glide*Math.cos(heading);vy=glide*Math.sin(heading);
}
const crossSpeed=vy*c-vx*s;
// A slack board can redirect its glide, but edging cannot power it from rest.
const planing=control.slack?Math.min(1,Math.hypot(vx,vy)/150)*(.2+.8*Math.exp(-4*control.slack)):1;
const force=control.airborne?edge*42:(edge*410-side*1.6)*planing-crossSpeed*2.1;
vx-=s*force*seconds;vy+=c*force*seconds;
// Resolve the board's line once, after the jump updates its vertical reach.
return {x:rider.x+vx*seconds,y:rider.y+vy*seconds,vx,vy};
}
vx+=control.x*280*seconds;vy+=control.y*280*seconds;
let x=rider.x+vx*seconds,y=rider.y+vy*seconds;
const dx=x-anchor.x,dy=y-anchor.y,distance=Math.hypot(dx,dy),reach=towSpan(control.lift)+WAKEBOARD_HANDLE;
if(distance>reach){x=anchor.x+dx/distance*reach;y=anchor.y+dy/distance*reach;}
vx=(x-rider.x)/seconds;vy=(y-rider.y)/seconds;
return {x,y,vx,vy};
}
function wakeboardHandle(ride){
const anchor=wakeboardTowPoint(ride.boat,ride.heading),dx=anchor.x-player.x,dy=anchor.y-player.y,distance=Math.hypot(dx,dy)||1;
const {chest,lift}=watersportsRiderPose(ride);
// Start with bent arms, extending them only as far as a taut line requires.
const x=chest[0]+dx/distance*5.5-anchor.x,y=chest[1]+dy/distance*5.5+2.5+6+lift-anchor.y;
const ratio=towSpan(lift)/(Math.hypot(x,y)||1);
const stretch=ride.taut?ratio:Math.min(1,ratio);
return {x:anchor.x+x*stretch,y:anchor.y+y*stretch-6-lift,dx:dx/distance,dy:dy/distance};
}
function wakeboardRigWater(x,y,heading,rider=null){
const spans=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
const water=(px,py)=>sharkWater(px,py)&&!spans.some(b=>px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h);
// Check the hull separately from the independently moving rider and tow line.
if(!wakeboardHullClear({x,y},heading))return false;
rider??=initialWakeboardRider({x,y},heading);
const boardHeading=Math.hypot(rider.vx,rider.vy)>10?Math.atan2(rider.vy,rider.vx):heading;
if(![-17,0,17].every(along=>[-5,5].every(side=>water(rider.x+Math.cos(boardHeading)*along-Math.sin(boardHeading)*side,rider.y+Math.sin(boardHeading)*along+Math.cos(boardHeading)*side))))return false;
const anchor=wakeboardTowPoint({x,y},heading),distance=Math.hypot(rider.x-anchor.x,rider.y-anchor.y),steps=Math.max(1,Math.ceil(distance/8));
if(Math.hypot(rider.x-x,rider.y-y)<38||(rider.x-anchor.x)*Math.cos(heading)+(rider.y-anchor.y)*Math.sin(heading)>-8)return false;
for(let i=0;i<=steps;i++){const t=i/steps;if(!water(anchor.x+(rider.x-anchor.x)*t,anchor.y+(rider.y-anchor.y)*t))return false;}
return true;
}
function startWakeboarding(equipment='wakeboard'){
if(!requireActivityPower())return;
if(boatUnavailable('tow')){toast('The tow boat is being rebuilt at its home dock. Repairs are free.');return;}
if(!nearWatersportsDock()||wakeboardBoatTrip||wakeboardCrash||document.querySelector('dialog[open]'))return;
if(!['wakeboard','waterskis'].includes(equipment)||!state[equipment]){openWatersports();return;}
const boat={x:WATERSPORTS_DOCK.x+40,y:WATERSPORTS_DOCK.y+52};
const launchHeading=Math.PI;
let rider=initialWakeboardRider(boat,launchHeading);
if(!wakeboardRigWater(boat.x,boat.y,launchHeading,rider)){
// Start with slack so the rider and rope can clear the Woodland Bridge.
rider=initialWakeboardRider(boat,launchHeading,WAKEBOARD_ROPE*.65+WAKEBOARD_HANDLE);
if(!wakeboardRigWater(boat.x,boat.y,launchHeading,rider))return;
}
stopFishing();closeMapPanel();clearSharkRide();timberStep=null;goggleToss=null;
wakeboardRide={equipment,boat,rider,heading:launchHeading,courseDistance:0,phase:0,velocity:0,steering:0,turnRate:0,power:0,roll:0,rollVelocity:0,engineStage:'running',engineAge:1000,trimStep:0,distance:0,wake:[],bowWake:[],safe:{x:WATERSPORTS_DOCK.x,y:WATERSPORTS_DOCK.y-18}};
if(equipment==='wakeboard')wakeboardRide.heat={score:0,falls:0,height:0,tricks:0,landings:0};
rider.vx=0;syncWakeboardRider(wakeboardRide);keys.clear();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function finishWakeboardHeat(ride){
const heat=ride.heat;
wakeboardRide=null;
watersportsRiderWake={wake:[],bowWake:[]};
visitWatersportsDock();
$('#wakeReason').textContent=`${heat.falls} wipeouts!`;
$('#wakeTotal').textContent=heat.score.toLocaleString('en-US')+' pts';
$('#wakeBreakdown').textContent=`Height ${heat.height} · Tricks ${heat.tricks} · Landings ${heat.landings}`;
$('#wakeRecord').textContent='Personal best · '+state.wakeboardBest.toLocaleString('en-US');
$('#wakeResults').showModal();
}
$('#wakeAgain').onclick=()=>{$('#wakeResults').close();startWakeboarding();};
function finishWakeboarding(){
if(!wakeboardRide)return;
const ride=wakeboardRide;
if(ride.pickup){
releaseWakeboardBoat(ride);wakeboardRide=null;swimming=true;resetSwimMotion();keys.clear();save();updateWaterControls();return;
}
releaseWakeboardBoat(ride);wakeboardRide=null;swimming=false;
wakeboardCrash={equipment:ride.equipment,kind:'release',lift:ride.lift||0,from:{x:player.x,y:player.y},to:{x:player.x,y:player.y},heading:watersportsRiderPose(ride).heading,elapsed:0,duration:700,safe:{...ride.safe}};
resetSwimMotion();keys.clear();save();updateWaterControls();canvas.focus({preventScroll:true});toast('You dropped the rope! Swim to shore while the boat returns to the dock.');
}
function syncWakeboardRider(ride){ride.rider??=initialWakeboardRider(ride.boat,ride.heading);player.x=ride.rider.x;player.y=ride.rider.y;}
function islandShoreDistance(x,y,poly){
if(inside(x,y,poly))return 0;
let best=Infinity;
for(let i=0;i<poly.length;i++){
const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));
}
return best;
}
function wakeboardChannelX(y){
// Follow the equal-clearance line between Whispering Woods and Crystal Cavern.
let left=locations[3].x,right=locations[4].x;
for(let i=0;i<28;i++){
const x=(left+right)/2;
if(islandShoreDistance(x,y,islandPolys[3])<islandShoreDistance(x,y,islandPolys[4]))left=x;else right=x;
}
return (left+right)/2;
}
function buildWakeboardCourse(){
const points=[],cache=new Map(),cx=y=>{if(!cache.has(y))cache.set(y,wakeboardChannelX(y));return cache.get(y);};
const add=(x,y)=>{const last=points[points.length-1];if(!last||Math.hypot(x-last.x,y-last.y)>.001)points.push({x,y});};
const curve=c=>{for(let i=0;i<=48;i++){const t=i/48,u=1-t;add(u*u*u*c[0][0]+3*u*u*t*c[1][0]+3*u*t*t*c[2][0]+t*t*t*c[3][0],u*u*u*c[0][1]+3*u*u*t*c[1][1]+3*u*t*t*c[2][1]+t*t*t*c[3][1]);}};
// Only the dock approach is near shore. The transit channel stays centered.
curve([[590,299],[470,299],[cx(370)-18,299],[cx(370),370]]);
for(let y=370;y<=610;y+=6)add(cx(y),y);
// Keep the full tow line and spreading wake north of incoming beach swells.
// Carry the outbound straight past Whispering Woods before joining the loop.
curve([[cx(610),610],[cx(610),760],[390,860],[200,860]]);
curve([[200,860],[-90,860],[-170,780],[-330,780]]);
const loopStart=points.length-1;
// Leave room for a full tow line at the western turn, south of the passage buoys.
const west=WORLD.left+322;
// Sample each end so heading interpolation from the turns stays local.
add(-350,780);add(west+20,780);add(west,780);
curve([[west,780],[west-77,780],[west-140,717],[west-140,640]]);
curve([[west-140,640],[west-140,563],[west-77,500],[west,500]]);
add(west+20,500);add(-350,500);add(-330,500);
curve([[-330,500],[-253,500],[-190,563],[-190,640]]);
curve([[-190,640],[-190,717],[-253,780],[-330,780]]);
const loopEnd=points.length-1;
// Double back inside the loop, then follow the outbound lane home.
curve([[-330,780],[-450,780],[-450,600],[-330,600]]);
curve([[-330,600],[-180,600],[-160,860],[200,860]]);
curve([[200,860],[390,860],[cx(610),760],[cx(610),610]]);
for(let y=610;y>=340;y-=6)add(cx(y),y);
curve([[cx(340),340],[cx(340),290],[630,290],[630,299]]);
curve([[630,299],[630,319],[610,299],[590,299]]);
let length=0;
for(let i=0;i<points.length;i++){
const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
if(i)length+=Math.hypot(p.x-a.x,p.y-a.y);
p.distance=length;p.heading=Math.atan2(b.y-a.y,b.x-a.x);
}
for(let i=0;i<points.length;i++){
const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
const turn=Math.abs(Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading))),curvature=turn/Math.max(1,b.distance-a.distance);
points[i].speed=Math.max(.035,Math.min(WAKEBOARD_SPEED,.0011/Math.max(.001,curvature)));
}
return {points,length,loopStart:points[loopStart].distance,loopEnd:points[loopEnd].distance};
}
function wakeboardCoursePose(distance){
const course=WAKEBOARD_COURSE,d=((distance%course.length)+course.length)%course.length;
let low=0,high=course.points.length-1;
while(low+1<high){const middle=(low+high)>>1;if(course.points[middle].distance<=d)low=middle;else high=middle;}
const a=course.points[low],b=course.points[high],t=(d-a.distance)/(b.distance-a.distance||1),turn=Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading));
return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,heading:a.heading+turn*t,speed:a.speed+(b.speed-a.speed)*t};
}
function wakeboardSolidAt(x,y){
const island=islandPolys.findIndex(p=>inside(x,y,p));if(island>=0)return {kind:'land',island,x,y};
if(x<WORLD.left+18||y<18||x>WORLD.right-18||y>WORLD.height-18)return {kind:'boundary',x,y};
const spans=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
if(spans.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h))return {kind:'timber',x,y};
return null;
}
function wakeboardHullClear(boat,heading){
const c=Math.cos(heading),s=Math.sin(heading);
return [-TOW_PROP,-TOW_TRANSOM,-12,8,TOW_BOW].every(a=>[-12,0,12].every(b=>!wakeboardSolidAt(boat.x+c*a-s*b,boat.y+s*a+c*b)));
}
function advanceTowBoatSpeed(boat,elapsed){
// Look ahead far enough to shed speed before a tight bend instead of snapping speed there.
let target=Math.min(WAKEBOARD_SPEED*1000,boatTopSpeed(0,'tow'));
for(const ahead of [0,12,24,36])target=Math.min(target,wakeboardCoursePose(boat.courseDistance+ahead).speed*1000);
if(boat.stage==='returning')target=Math.min(target,Math.sqrt(2*65*Math.max(0,WAKEBOARD_COURSE.length-boat.courseDistance)));
boat.velocity=boatVelocityStep(boat.velocity||0,1,elapsed/1000,'tow',0,target);
return boat.velocity*elapsed/1000;
}
function advanceTowBoatRoute(boat,elapsed,loop=false){
const from=boat.boat,oldHeading=boat.heading,distance=advanceTowBoatSpeed(boat,elapsed);
let courseDistance=boat.courseDistance+distance;
// A release on the way out can take the homeward branch without a full extra lap.
if(boat.stage==='returning'&&boat.courseDistance<WAKEBOARD_COURSE.loopStart&&courseDistance>=WAKEBOARD_COURSE.loopStart)courseDistance+=WAKEBOARD_COURSE.loopEnd-WAKEBOARD_COURSE.loopStart;
if(loop&&courseDistance>=WAKEBOARD_COURSE.loopEnd)courseDistance=WAKEBOARD_COURSE.loopStart+(courseDistance-WAKEBOARD_COURSE.loopEnd);
courseDistance=Math.min(courseDistance,WAKEBOARD_COURSE.length);
const next=courseDistance===WAKEBOARD_COURSE.length?WAKEBOARD_COURSE.points.at(-1):wakeboardCoursePose(courseDistance);
const turn=Math.atan2(Math.sin(next.heading-oldHeading),Math.cos(next.heading-oldHeading));
const steps=Math.max(1,Math.ceil(Math.hypot(next.x-from.x,next.y-from.y)/2),Math.ceil(Math.abs(turn)/.04));
for(let i=1;i<=steps;i++){
const t=i/steps;
if(!boatPoseClear(from.x+(next.x-from.x)*t,from.y+(next.y-from.y)*t,oldHeading+turn*t,'tow')){
boat.velocity=0;boat.turnRate=0;boat.power=0;
boat.steering=(boat.steering||0)*Math.exp(-elapsed/120);advanceHullRoll(boat,elapsed,0);return;
}
}
boat.courseDistance=courseDistance;boat.boat={x:next.x,y:next.y};boat.heading=next.heading;
updateTowBoatMotion(boat,from,oldHeading,elapsed);
}
function updateTowBoatMotion(boat,from,oldHeading,elapsed){
const turn=Math.atan2(Math.sin(boat.heading-oldHeading),Math.cos(boat.heading-oldHeading));
boat.turnRate=turn*1000/elapsed;
const motorTarget=-Math.max(-1,Math.min(1,boat.turnRate/1.15))*.48;
boat.steering=(boat.steering||0)+(motorTarget-(boat.steering||0))*(1-Math.exp(-elapsed/120));
boat.power=(boat.power||0)+(Math.min(1,boat.velocity/35)-(boat.power||0))*(1-Math.exp(-elapsed/120));
boat.phase=(boat.phase||0)+elapsed*.06*boat.power;
advanceTowHullRoll(boat,oldHeading,boat.velocity,elapsed);
recordHullWake(boat,from,boat.boat,boat.heading,'tow');
}
function releaseWakeboardBoat(ride){
wakeboardBoatTrip={pickup:ride.pickup,boat:{...ride.boat},heading:ride.heading,courseDistance:ride.courseDistance||0,phase:ride.phase||0,roll:ride.roll||0,rollVelocity:ride.rollVelocity||0,velocity:ride.velocity||0,steering:ride.steering||0,turnRate:ride.turnRate||0,power:ride.power||0,engineStage:'running',engineAge:1000,trimStep:0,distance:ride.distance||0,wake:ride.wake.map(w=>({...w})),bowWake:(ride.bowWake||[]).map(w=>({...w})),wakeSerial:ride.wakeSerial||0,stage:'returning',elapsed:0};
const tip=ride.pickup?pickupLine(ride).points.at(-1):wakeboardHandle(ride);
const height=ride.pickup?0:6+(ride.lift||0);
wakeboardBoatTrip.loose={x:tip.x,y:tip.y+height,height,vz:0,wait:0,...ride.pickup?.skip};
}
function advanceReturningWakeboardBoat(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
if(wakeboardDockWake){ageBoatWake(wakeboardDockWake,dt);if(!wakeboardDockWake.wake.length&&!wakeboardDockWake.bowWake.length)wakeboardDockWake=null;}
if(!wakeboardBoatTrip)return;
for(let remaining=dt;remaining>0&&wakeboardBoatTrip;){
const elapsed=Math.min(16,remaining);remaining-=elapsed;const boat=wakeboardBoatTrip;ageBoatWake(boat,elapsed);
if(boat.pickup){advancePickupBoat(boat,boat.pickup,elapsed);advanceLooseHandle(boat,elapsed);if(boat.pickup.elapsed>=boat.pickup.duration)boat.pickup=null;continue;}
if(boat.stage==='docking'){
const t=Math.min(1,(boat.elapsed+elapsed)/2400),ease=t*t*(3-2*t);
const next={x:590+Math.sin(t*Math.PI)**2*12,y:299+(WATERSPORTS_DOCK.y+18-299)*ease},heading=Math.PI+Math.PI/2*ease;
if(!boatPoseClear(next.x,next.y,heading,'tow')){boat.velocity=0;boat.power=0;advanceHullRoll(boat,elapsed,0);continue;}
const from=boat.boat,oldHeading=boat.heading;
boat.elapsed+=elapsed;boat.boat=next;boat.heading=heading;
boat.velocity=Math.hypot(next.x-from.x,next.y-from.y)*1000/elapsed;
updateTowBoatMotion(boat,from,oldHeading,elapsed);
advanceLooseHandle(boat,elapsed);
if(t===1){wakeboardDockWake={wake:boat.wake,bowWake:boat.bowWake};wakeboardBoatTrip=null;updateWaterControls();}
continue;
}
advanceTowBoatRoute(boat,elapsed);
advanceLooseHandle(boat,elapsed);
if(boat.courseDistance>=WAKEBOARD_COURSE.length){boat.stage='docking';boat.elapsed=0;}
}
}
function wakeboardRiderContact(ride,from,to){
const distance=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(distance/2)),heading=Math.atan2(to.vy,to.vx);
for(let i=1;i<=steps;i++){
const x=from.x+(to.x-from.x)*i/steps,y=from.y+(to.y-from.y)*i/steps;
for(const [along,side] of [[0,0],[16,0],[-16,0],[0,5],[0,-5]]){
const hit=wakeboardSolidAt(x+Math.cos(heading)*along-Math.sin(heading)*side,y+Math.sin(heading)*along+Math.cos(heading)*side);if(hit)return hit;
}
const dx=x-ride.boat.x,dy=y-ride.boat.y;
const along=dx*Math.cos(ride.heading)+dy*Math.sin(ride.heading);
if(Math.hypot(dx,dy)<36||along<0&&along>-(TOW_PROP+16)&&Math.abs(dy*Math.cos(ride.heading)-dx*Math.sin(ride.heading))<17)return {kind:'boat',x,y};
for(const boat of [ferryPosition,fishingBoatPosition])if(boat&&Math.hypot(x-boat.x,y-boat.y)<34)return {kind:'boat',x,y};
}
// A rope snag releases the rider too; the tow boat never drags them through land.
const anchor=wakeboardTowPoint(ride.boat,ride.heading),length=Math.hypot(to.x-anchor.x,to.y-anchor.y);
for(let d=8;d<length-14;d+=8){const hit=wakeboardSolidAt(anchor.x+(to.x-anchor.x)*d/length,anchor.y+(to.y-anchor.y)*d/length);if(hit)return {kind:'snag',x:to.x,y:to.y};}
return null;
}
function crashWakeboarder(ride,contact,from,to){
const heading=Math.hypot(to.vx,to.vy)>1?Math.atan2(to.vy,to.vx):ride.heading;
// Use the last clear water position only if the returning tow can reach it
// without crossing the obstacle or putting the swimmer beside the propeller.
if(ride.equipment==='wakeboard'&&contact.kind!=='land'&&Math.hypot(from.x-ride.boat.x,from.y-ride.boat.y)>55
 &&!wakeboardRiderContact(ride,from,from)){
player.x=from.x;player.y=from.y;
beginWakeboardPickup(ride);
return;
}
releaseWakeboardBoat(ride);wakeboardRide=null;keys.clear();
let landing=null;
if(contact.kind==='land'){
for(const inset of [6,10,14]){
const point={x:contact.x+Math.cos(heading)*inset,y:contact.y+Math.sin(heading)*inset};
if(inside(point.x,point.y,islandPolys[contact.island])&&canWalk(point.x,point.y)){landing=point;break;}
}
}
player.x=from.x;player.y=from.y;swimming=false;
wakeboardCrash={kind:landing?'land':'water',from:{x:from.x,y:from.y},to:landing||{x:from.x,y:from.y},heading,elapsed:0,duration:landing?280:450,safe:landing||{...ride.safe}};
clearSharkRide();resetSwimMotion();save();updateWaterControls();
toast(landing?'Oof! A fast tumble onto the beach. The boat is returning to its dock.':'Splash! You fell off. The boat continues its route back to the dock.');
}
function advanceWakeboardCrash(dt){
if(!wakeboardCrash||dt<=0||document.querySelector('dialog[open]'))return;
const crash=wakeboardCrash;crash.elapsed+=dt;const t=Math.min(1,crash.elapsed/crash.duration),ease=1.5*t-.5*t*t*t;
player.x=crash.from.x+(crash.to.x-crash.from.x)*ease;player.y=crash.from.y+(crash.to.y-crash.from.y)*ease;
if(t<1)return;
wakeboardCrash=null;keys.clear();
if(crash.kind==='land'){swimming=false;recordIslandArrival();shoreRecovery={elapsed:Math.max(0,crash.elapsed-crash.duration),heading:crash.heading};startGoggleToss(crash.from);}
else{swimming=true;resetSwimMotion();}
save();updateWaterControls();
}
function drawFastShoreTumble(landing,heading){
const t=Math.max(0,Math.min(1,landing.elapsed/landing.duration)),normal={x:Math.cos(heading),y:Math.sin(heading)};
const tuck=Math.sin(Math.min(1,t/.78)*Math.PI),angle=Math.min(1,t/.72)*Math.PI*2.5;
const compact=shorePoseFrame([1,11],[0,7],[-1,3],[[1.5,5],[1,5]],[[0,7],[-.5,7]],[[3,9],[3,9]],[[4,8],[4,8]],.7);
let pose=blendShorePose(standingShorePose(),compact,tuck);
// Rotate through travel and height, then open the hands to absorb the ground contact.
for(const key of Object.keys(pose)){
const [along,across,z]=pose[key],height=z-5;
pose[key]=[along*Math.cos(angle)+height*Math.sin(angle),across,5+height*Math.cos(angle)-along*Math.sin(angle)+Math.sin(t*Math.PI)*7];
}
const settle=Math.max(0,Math.min(1,(t-.7)/.3));pose=blendShorePose(pose,proneShorePose(),settle*settle*(3-2*settle));
characterEllipse(player.x,player.y+2,6+t*6,2,'#325c4133');
drawShoreExplorer(pose,normal,0,null,true);
if(t>.75){ctx.save();ctx.globalAlpha=Math.sin((t-.75)/.25*Math.PI)*.4;
for(let i=0;i<5;i++)characterEllipse(player.x+(i-2)*3,player.y+1-Math.sin((t-.75)*Math.PI*4)*(2+i%2),.6,.45,'#e9dbac');ctx.restore();}
}
function drawWakeboardRelease(release){
const t=Math.min(1,release.elapsed/release.duration),settle=t*t*(3-2*t),fade=1-settle;
const lift=release.lift*(1-Math.min(1,t/.5)**2);
ctx.save();ctx.translate(player.x,player.y-lift);ctx.rotate(release.heading);ctx.globalAlpha=fade;
drawTowEquipment(release.equipment);ctx.restore();
// Lower the rider into the water without the head-over-heels wipeout motion.
ctx.save();ctx.translate(0,-lift);ctx.beginPath();ctx.rect(player.x-30,player.y-40,60,43);ctx.clip();character(player.x,player.y+settle*15);
directionalSwimGear(player.x,player.y-15+settle*8);
const reach=1-Math.min(1,t/.35),colors=characterColors();
for(const side of [-1,1]){ctx.strokeStyle=colors.shirt;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(player.x+side*4,player.y-11+settle*10);ctx.lineTo(player.x+side*(5+settle*5)+Math.cos(release.heading)*reach*6,player.y-6+settle*8);ctx.stroke();}ctx.restore();
ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI)*.8;ctx.strokeStyle='#e4f8ef';ctx.lineWidth=1;
for(const delay of [0,.18]){const age=Math.max(0,t-delay);ctx.beginPath();ctx.ellipse(player.x,player.y+2,5+age*23,2+age*8,0,0,Math.PI*2);ctx.stroke();}
for(let i=0;i<6;i++){const angle=i*Math.PI/3,flight=Math.max(0,Math.sin(Math.min(1,t/.8)*Math.PI));ellipse(player.x+Math.cos(angle)*flight*15,player.y+2+Math.sin(angle)*flight*5-flight*8,1,1.5,'#e4f8ef');}ctx.restore();
}
function drawWakeboardCrash(){
if(!wakeboardCrash)return;
if(wakeboardCrash.kind==='release'){drawWakeboardRelease(wakeboardCrash);return;}
if(wakeboardCrash.kind==='land'){drawFastShoreTumble(wakeboardCrash,wakeboardCrash.heading);return;}
drawWakeboardCrashSplash(Math.min(1,wakeboardCrash.elapsed/wakeboardCrash.duration),wakeboardCrash.heading);
}
function drawWakeboardCrashSplash(t,heading){
ctx.save();ctx.translate(player.x,player.y-5-Math.sin(t*Math.PI)*8);ctx.rotate(t*Math.PI/2*(Math.cos(heading)>=0?1:-1));ctx.globalAlpha=1-t*.6;character(0,0);directionalSwimGear(0,-15);ctx.restore();
ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI)*.8;ctx.strokeStyle='#e4f8ef';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(player.x,player.y+2,5+t*17,2+t*6,0,0,Math.PI*2);ctx.stroke();ctx.restore();
}
// A rescue loop starts and ends tangent to the course, so the normal tow can
// resume at the same distance. Try both banks before using a confined-water pass.
function pickupBoatPose(p,t){
const h=p.heading,c=Math.cos(h),s=Math.sin(h);
let forward=p.reverse*Math.sin(2*Math.PI*t),side=0,turn=0;
if(p.circle){
// Travel back alongside the swimmer, then turn about the fall itself.
const {run,radius,bank,aft,lateral}=p;
const first=(radius+bank*lateral)/2;
const distance=t*p.length;
const back=distance-run-Math.PI*first;
const arc=(back-run-aft)/radius;
if(distance<run)forward=distance;
else if(back<0){
turn=bank*(distance-run)/first;
forward=run+bank*first*Math.sin(turn);
side=bank*first*(1-Math.cos(turn));
}else if(arc<0){
turn=bank*Math.PI;forward=run-back;side=lateral+bank*radius;
}else if(arc<Math.PI){
turn=bank*(Math.PI+arc);
forward=-aft-radius*Math.sin(arc);
side=lateral+bank*radius*Math.cos(arc);
}else{
// Ease back onto the course with matching position and heading.
const u=Math.min(1,(arc-Math.PI)*radius/aft),offset=lateral-bank*radius;
forward=aft*(u-1);
side=offset*(1-u*u*(3-2*u));
turn=bank*2*Math.PI+Math.atan2(-6*offset*u*(1-u),aft);
}
}else if(p.radius){
// Each half starts with a straight run and ends in a tangent U-turn.
const returning=t>=.5,leg=p.run+Math.PI*p.radius;
const distance=(2*t-(returning?1:0))*leg;
const arc=Math.max(0,distance-p.run)/p.radius;
const along=Math.min(distance,p.run)+p.radius*Math.sin(arc);
forward=returning?p.run-along:along;
side=p.bank*p.radius*(1+(returning?1:-1)*Math.cos(arc));
turn=p.bank*(arc+(returning?Math.PI:0));
}
return {x:p.origin.x+c*forward-s*side,y:p.origin.y+s*forward+c*side,heading:h+turn};
}
function beginWakeboardPickup(ride){
if(ride.heat){
ride.heat.lastTrick=ride.heat.feedback='';
if(++ride.heat.falls>=WAKEBOARD_FALL_LIMIT){finishWakeboardHeat(ride);return;}
}
const p={origin:ride.boat,heading:ride.heading,elapsed:0,reverse:0,bank:1,radius:0};
const clear=()=>{
for(let i=1;i<=96;i++){
const b=pickupBoatPose(p,i/96);
// Leave room for the trailing wake even when circling south of the rider.
if(b.y>beachShoreY(b.x)-SURF_SWELL_START-200)return false;
if(Math.hypot(b.x-player.x,b.y-player.y)<55||!boatPoseClear(b.x,b.y,b.heading,'tow'))return false;
}
return true;
};
const dx=player.x-p.origin.x,dy=player.y-p.origin.y;
p.aft=-dx*Math.cos(p.heading)-dy*Math.sin(p.heading);
p.lateral=dy*Math.cos(p.heading)-dx*Math.sin(p.heading);
const toward=p.lateral>0?1:-1;
p.circle=true;
circle:for(const run of [180,100,40,0]){
for(const radius of [84,72,96]){
for(const bank of [toward,-toward]){
const first=(radius+bank*p.lateral)/2;
if(first<32||p.aft<85)continue;
p.run=run;p.radius=radius;p.bank=bank;
p.length=2*(run+p.aft)+Math.PI*(first+radius);
if(clear())break circle;
p.radius=0;
}
}
}
// Keep the shorter loop available in confined water.
if(!p.radius){
p.circle=false;
search:for(const run of [180,100,40,0]){
p.run=run;
for(const radius of [84,60,42]){
for(const bank of [toward,-toward]){
p.radius=radius;p.bank=bank;
if(clear())break search;
p.radius=0;
}
}
}
if(!p.radius){
for(const distance of [42,26,12,0]){
p.reverse=distance;
if(clear())break;
}
}
}
p.duration=p.circle?p.length*10:p.radius?Math.max(4400,p.radius*68)+p.run*20:3800;
ride.pickup=p;ride.landing=0;ride.wave=null;ride.lift=0;ride.taut=false;
ride.airborne=false;ride.spin=null;ride.combo=null;ride.verticalSpeed=0;ride.failedTrick=false;
ride.rider={x:player.x,y:player.y,vx:0,vy:0};
keys.clear();resetSwimMotion();watersportsRiderWake.breakBefore=true;
updateWaterControls();toast('Wipeout! Press E when the line comes by.');
}
function pickupProgress(p,t){
if(!p.circle)return 1-(1-t)**1.45;
const exit=1-p.aft/p.length;
return t<.78?exit*t/.78:exit+(1-exit)*(1-((1-t)/.22)**1.45);
}
function advancePickupBoat(ride,p,elapsed){
const from=ride.boat,heading=ride.heading;
p.elapsed=Math.min(p.duration,p.elapsed+elapsed);
// Slow the final pass to leave time for a key press even on a wide cut.
const b=pickupBoatPose(p,pickupProgress(p,p.elapsed/p.duration));
ride.boat={x:b.x,y:b.y};ride.heading=b.heading;
ride.velocity=Math.hypot(b.x-from.x,b.y-from.y)*1000/elapsed;
updateTowBoatMotion(ride,from,heading,elapsed);
if(p.elapsed===p.duration)ride.heading=p.heading;
}
function pickupLine(ride){
const p=ride.pickup,t=Math.min(1,p.elapsed/p.duration),a=wakeboardTowPoint(ride.boat,ride.heading);
const dx=player.x-a.x,dy=player.y-a.y,d=Math.hypot(dx,dy)||1;
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
const aft=p.heading+Math.PI;
const bearing=Math.atan2(dy,dx)-aft;
const target=aft+Math.atan2(Math.sin(bearing),Math.cos(bearing));
// Unwrap the boat heading through the loop so the free end trails inside
// the turn instead of flipping across the bow at the angle boundary.
const loop=p.radius?p.bank*2*Math.PI:0;
const catchTime=p.circle?.74:.85;
const leave=ease(t/.22),pass=ease((t-catchTime+.21)/.21);
const progress=pickupProgress(p,t);
const stern=pickupBoatPose(p,progress).heading;
// The handle follows the heading half a rope length behind the tow eye.
const trail=WAKEBOARD_ROPE/2;
const behind=Math.max(0,progress-trail/(p.circle?p.length:2*(p.run+Math.PI*p.radius)||1));
const lag=Math.max(-.72,Math.min(.72,.75*(stern-pickupBoatPose(p,behind).heading)));
const trailing=(target-loop)*(1-leave)+(stern+Math.PI-loop-lag)*leave;
// Follow the inside bearing continuously through the swimmer-centered arc.
const delta=target-trailing;
const aim=trailing+pass*Math.atan2(Math.sin(delta),Math.cos(delta));
const slack=Math.max(0,1-d/WAKEBOARD_ROPE);
const bow=p.bank*Math.min(.48,slack*2);
const bend=(1-pass)*lag*leave+pass*bow;
// The rope follows a circular arc. Find the arc length to the hand from
// its straight-line distance, then continue the curve out to the handle.
const k=bend/WAKEBOARD_ROPE;
const hand=k?Math.asin(Math.min(d,WAKEBOARD_ROPE)*k)/k:d;
const span=p.held?WAKEBOARD_ROPE:WAKEBOARD_ROPE+(Math.min(hand,WAKEBOARD_ROPE)-WAKEBOARD_ROPE)*pass;
const scale=p.held?d/(k?Math.sin(bend)/k:WAKEBOARD_ROPE):1;
const points=[a];
let nearest=Infinity;
for(let i=1;i<=24;i++){
const s=WAKEBOARD_ROPE*i/24,angle=aim+k*(span-s);
const chord=scale*(k?Math.sin(k*s)/k:s);
const point={x:a.x+Math.cos(angle)*chord,y:a.y+Math.sin(angle)*chord};
nearest=Math.min(nearest,Math.hypot(point.x-player.x,point.y-player.y));
points.push(point);
}
const tip=points.at(-1),tangent=aim+k*(span-2*WAKEBOARD_ROPE);
const handle=Math.hypot(tip.x-player.x,tip.y-player.y)<=9;
return {a,x:Math.cos(tangent),y:Math.sin(tangent),d,points,close:t>=catchTime&&nearest<=9,handle};
}
function wakeboardPickupHint(p){
if(!p.grabbed)return 'WIPEOUT · Press E when the rope or handle reaches you · X to swim.';
return p.held?'Handle caught · Get ready to ride!':'Hold on · Let the rope slide until the handle arrives.';
}
function grabWakeboardLine(){
const ride=wakeboardRide,p=ride?.pickup;
if(!p||p.grabbed||document.querySelector('dialog[open]'))return;
const line=pickupLine(ride);
if(!line.close)return;
p.grabbed=true;p.held=line.handle;p.skip=null;
updateWaterControls();
}
// Randomize on water contact only. Drawing never advances the bounce clock.
function advanceHandleSkip(h,tip,speed,elapsed){
const dt=elapsed/1000;
if(h.splash&&(h.splash.age+=elapsed)>190)h.splash=null;
if(h.height>0||h.vz>0){
h.height+=h.vz*dt-245*dt*dt;
h.vz-=490*dt;
if(h.height>0)return;
h.height=h.vz=0;
h.splash={x:tip.x,y:tip.y,age:0};
h.wait=45+Math.random()*330;
}
h.wait-=elapsed;
if(h.wait<=0&&speed>24){
h.vz=(38+Math.random()*48)*Math.min(1,speed/95);
h.tilt=Math.random()*.9-.45;
}
}
function advanceLooseHandle(boat,elapsed){
const h=boat.loose;
if(!h)return;
// Water drag holds the free end back until the moving pin takes up the slack.
const a=wakeboardTowPoint(boat.boat,boat.heading);
const dx=h.x-a.x,dy=h.y-a.y,d=Math.hypot(dx,dy)||1;
const reel=boat.stage==='docking'?Math.max(0,1-boat.elapsed/2400):1;
const length=Math.sqrt(WAKEBOARD_ROPE**2-(TOW_PIN-h.height)**2)*reel;
const pull=Math.max(0,d-length);
h.x-=pull*dx/d;h.y-=pull*dy/d;
advanceHandleSkip(h,h,Math.min(boat.velocity,pull*1000/elapsed),elapsed);
}
function drawSkippingHandle(tip,x,y,h){
const z=h?.height||0;
if(z)characterEllipse(tip.x,tip.y,4,1.5,'#17496566');
if(h?.splash){
const t=h.splash.age/190;
ctx.save();ctx.globalAlpha*=1-t;
characterEllipse(h.splash.x,h.splash.y,2+6*t,.7+t,'#ccfff7');
for(let i=-2;i<=2;i++){
const lift=4*t*(1-t)*(4+2*Math.sin(4*i+1));
characterEllipse(h.splash.x+i*4*t,h.splash.y-lift,.45+t*.3,1.1-t*.5,'#f2fffa');
}
ctx.restore();
}
const angle=Math.atan2(y,x)+(h?.tilt||0)*Math.min(1,z/4);
const end=r=>[tip.x-Math.sin(angle)*r,tip.y-z+Math.cos(angle)*r];
characterLimb([end(-5),end(5)],'#163749',2.8);
characterLimb([end(-4),end(4)],'#ff984c',1.5);
}
function drawLooseTowLine(boat){
const h=boat.loose,[x,y]=towPinScreen(boat);
ctx.save();
if(boat.stage==='docking')ctx.globalAlpha*=1-boat.elapsed/2400;
ctx.strokeStyle='#eee6b4';ctx.lineWidth=1.1;
ctx.beginPath();ctx.moveTo(x,y);
ctx.quadraticCurveTo((x+h.x)/2,(y+h.y)/2+5,h.x,h.y-h.height);ctx.stroke();
drawSkippingHandle(h,h.x-x,h.y-y,h);
ctx.restore();
}
function advanceWakeboardPickup(ride,elapsed){
const p=ride.pickup;
if(p.elapsed<p.duration)advancePickupBoat(ride,p,elapsed);
else if(!p.grabbed){p.elapsed=0;p.missed=true;return;}
else if(!p.held)advanceTowBoatRoute(ride,elapsed,true);
const line=pickupLine(ride);
if(!p.grabbed){
if(line.handle)p.skip=null;
else advanceHandleSkip(p.skip??={height:0,vz:0,wait:0},line.points.at(-1),ride.velocity,elapsed);
return;
}
if(line.d>=WAKEBOARD_ROPE)p.held=true;
if(p.elapsed<p.duration||!p.held)return;
// Settle any overtravel before the first riding step. Otherwise the constraint
// divides the whole correction by a potentially tiny frame remainder.
const reach=towSpan()+WAKEBOARD_HANDLE;
if(line.d>reach){
const pull=Math.min(line.d-reach,WAKEBOARD_SPEED*elapsed);
ride.rider.x+=(line.a.x-player.x)*pull/line.d;
ride.rider.y+=(line.a.y-player.y)*pull/line.d;
syncWakeboardRider(ride);
if(pull<line.d-reach)return;
}
ride.pickup=null;ride.sink=1;ride.slack=Math.max(0,reach-line.d);
ride.taut=ride.slack<.5;ride.riderLean=0;ride.landing=0;
keys.clear();updateWaterControls();
}
function drawWakeboardPickup(ride){
const p=ride.pickup,{a,x,y,points,close,handle}=pickupLine(ride);
const tip=points.at(-1);
const splash=!p.missed&&p.elapsed<450;
if(!splash){
// Float with the board still strapped on. The raised hand stays on the line
// while the handle travels toward it.
const colors=characterColors(),bob=Math.sin(p.elapsed*.004)*.65;
ctx.save();ctx.translate(player.x,player.y);
ctx.save();ctx.translate(0,5+bob);ctx.scale(.78,.46);ctx.globalAlpha=.65;
drawWakeboardDeck();ctx.restore();
characterEllipse(0,1,8,2,'#cbfff79c');
characterLimb([[0,1],[0,-6+bob]],colors.shirt,6);
characterHead(0,-10+bob,colors.hair,'#edc18f',x>0?'left':'right',currentProfile().character==='girl',0);
ctx.restore();
}
ctx.save();
ctx.strokeStyle=close&&!p.grabbed?'#fff875':'#fff1bf';ctx.lineWidth=1.2;
const [px,py]=towPinScreen(ride);
ctx.beginPath();ctx.moveTo(px,py);
// Ease onto the water with zero vertical slope, then lift only the skipping end.
// Joining at segment midpoints keeps the tangent continuous around the turn.
let prevX=px,prevY=py;
for(let i=1;i<points.length;i++){
const t=i/(points.length-1);
const raised=Math.max(0,1-t/.75)**2;
const skip=(p.skip?.height||0)*Math.max(0,1-(1-t)*4)**2;
const sx=points[i].x+(px-a.x)*raised,sy=points[i].y+(py-a.y)*raised-skip;
if(i>1)ctx.quadraticCurveTo(prevX,prevY,(prevX+sx)/2,(prevY+sy)/2);
prevX=sx;prevY=sy;
}
ctx.lineTo(prevX,prevY);
ctx.stroke();
drawSkippingHandle(tip,x,y,p.skip);
if(splash){
drawWakeboardCrashSplash(p.elapsed/450,p.heading);
}else{
if(p.grabbed||close){
characterLimb([[player.x+3,player.y-5],[player.x,player.y]],'#edc18f',2.4);
characterEllipse(player.x,player.y,1.8,1.6,'#ffe1b4');
}
if(close&&!p.grabbed){
ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#183a48';ctx.fillStyle='#fff875';
const label=handle?'E · Handle':'E · Rope';
ctx.strokeText(label,player.x,player.y-23);ctx.fillText(label,player.x,player.y-23);
}
}
ctx.restore();
}
const WAKEBOARD_TRICKS=['f','b','r'];
const WAKEBOARD_MOVES={
'360':{name:'360',points:100,turns:1,next:'540'},
'540':{name:'540',points:200,turns:1.5,extraHeight:10,next:'720'},
'720':{name:'720',points:300,turns:2,extraHeight:20},
f:{name:'Front roll',points:150},
b:{name:'Back roll',points:150},
r:{name:'Superman',points:200}
};
function updateWakeboardJumpButton(ride){
const last=ride?.combo?.at(-1),holding=last?.hold!=null;
const queued=last&&last!==ride.spin;
for(const key of WAKEBOARD_TRICKS){
const trick=$('#wakeTrick'+key);
trick.hidden=!ride?.airborne;
trick.disabled=holding?key!=='r':!!queued;
}
setSuggestionContent($('#wakeTrickr'),holding?'Release to land · R':'Superman · R');
const grab=$('#wakeGrab');
grab.hidden=!ride?.pickup||!!ride.pickup.grabbed;
if(!grab.hidden){
const line=pickupLine(ride);
grab.disabled=!line.close;
setSuggestionContent(grab,line.close&&line.handle?'Grab handle · E':'Grab rope · E');
}
const button=$('#mapWakeboardJump');
button.hidden=ride?.equipment!=='wakeboard'||!!ride.pickup;
if(button.hidden)return;
const next=WAKEBOARD_MOVES[last?.trick]?.next;
button.disabled=holding||last?.trick==='720'||!!queued&&!next;
const label=next??(last?.trick==='720'?'720':'360');
setSuggestionContent(button,ride.airborne?`${label} · Space ↗`:'Jump · Space ↗');
}
const WAKEBOARD_GRAVITY=260,WAKEBOARD_TRICK_HEIGHT=22;
function releaseSuperman(source){
const spin=wakeboardRide?.combo?.at(-1);
if(spin?.hold==null||source!=null&&spin.hold!==source)return;
spin.hold=null;
updateWakeboardJumpButton(wakeboardRide);
}
function wakeboardTrickNames(combo){
return combo.map(move=>WAKEBOARD_MOVES[move.trick].name).join(' + ');
}
function jumpWakeboard(trick="360",source=null){
const ride=wakeboardRide;
if(ride?.equipment!=='wakeboard'||ride.pickup||document.querySelector('dialog[open]'))return;
if(ride.airborne){
const last=ride.combo.at(-1);
if(last?.hold!=null)return;
const previous=WAKEBOARD_MOVES[last?.trick];
if(trick==='360'&&previous?.turns){
const next=previous.next;
if(!next)return;
// Keep the angle already turned. Each extra half turn needs at least 190 ms.
last.progress*=previous.turns/WAKEBOARD_MOVES[next].turns;
last.trick=next;
last.duration=Math.max(last.duration,WAKEBOARD_MOVES[next].turns*380);
last.elapsed=last.duration*last.progress;
}else{
// Buffer one follow-up while the rider finishes the current move.
if(last&&last!==ride.spin)return;
const v=ride.verticalSpeed,g=ride.jumpGravity,remaining=(v+Math.sqrt(v*v+2*g*ride.lift))/g;
const duration=last?440:Math.max(380,Math.min(trick==='r'?640:920,remaining*940));
const move={trick,direction:Math.cos(ride.heading)<0?-1:1,elapsed:0,progress:0,duration};
if(trick==='r')move.hold=source;
if(last&&last.trick!=='r'){
// Speed up the first move without skipping frames or resetting its pose.
last.duration=Math.min(last.duration,Math.max(440,(previous.turns||1)*380));
last.elapsed=last.progress*last.duration;
}
ride.combo.push(move);
ride.spin??=move;
}
updateWakeboardJumpButton(ride);
return;
}
if(trick!=="360")return;
// Allow subpixel slack as the board crosses the lip.
if((ride.slack??Infinity)>=.5)return;
// Allow full pop just before and after the lip, fading to a flat hop at 15 px.
const wave=ride.wave;
const miss=wave?Math.max(0,Math.abs(wave.offset)-3):0;
const timing=wave?Math.max(0,1-miss/12)*Math.min(1,wave.crest/9):0;
const c=Math.cos(ride.heading),s=Math.sin(ride.heading);
const across=ride.rider.vy*c-ride.rider.vx*s;
// Resolve a short takeoff impulse along the taut line.
const assist=24*Math.max(0,towRise(ride.lift))/WAKEBOARD_ROPE;
// Stretch wake jumps without raising their apex or changing flat-water hops.
const airtime=1+.16*timing;
ride.jumpGravity=WAKEBOARD_GRAVITY/(airtime*airtime);
ride.verticalSpeed=(65+assist+timing*(55+Math.min(33,Math.abs(across)*.345)))/airtime;
// Ease the lateral launch speed so the extra hang time keeps the same landing line.
const redirect=across*(1-1/airtime);
ride.rider.vx+=s*redirect;
ride.rider.vy-=c*redirect;
ride.combo=[];ride.launchSide=wave?.side;
ride.peak=ride.lift||0;ride.airborne=true;
updateWakeboardJumpButton(ride);
}
function scoreWakeboardJump(ride,landing){
const heat=ride.heat,wave=ride.wave;
const name=landing.combo.length?wakeboardTrickNames(landing.combo):'Jump';
const tricks=landing.combo.reduce((total,move)=>total+WAKEBOARD_MOVES[move.trick].points,0);
const height=Math.round(ride.peak*4);
// A cross-wake landing absorbs the impact most strongly at the white lip.
const cushion=wave&&wave.side===-ride.launchSide?wave.height/wave.crest:0;
const impact=landing.speed*(1-cushion);
const smooth=Math.max(0,1-impact/180);
const landings=Math.round(100*smooth+150*cushion);
const points=height+tricks+landings;
heat.height+=height;heat.tricks+=tricks;heat.landings+=landings;heat.score+=points;
const quality=cushion>=.65?'Perfect crest':cushion>0?'Opposite wake':smooth>.5?'Smooth':'Hard landing';
heat.lastTrick=name;
heat.feedback=`${quality.toUpperCase()} +${points}`;
ride.touchdown.force=1-.65*smooth;
if(heat.score>state.wakeboardBest){state.wakeboardBest=heat.score;save();}
}
function advanceWakeboardJump(ride,rider,elapsed){
const wave=towWakeAt(ride,rider),dt=elapsed/1000;
ride.wave=wave;
ride.landing=Math.max(0,(ride.landing||0)-elapsed);
if(ride.airborne){
ride.lift+=ride.verticalSpeed*dt-ride.jumpGravity*dt*dt/2;
ride.verticalSpeed-=ride.jumpGravity*dt;
ride.peak=Math.max(ride.peak,ride.lift);
if(ride.spin){
// Only the pose clock pauses. The board keeps falling while extended.
const limit=ride.spin.hold!=null?ride.spin.duration/2:ride.spin.duration;
ride.spin.elapsed=Math.min(limit,ride.spin.elapsed+elapsed);
ride.spin.progress=Math.min(1,ride.spin.elapsed/ride.spin.duration);
if(ride.spin.progress===1&&ride.spin!==ride.combo.at(-1)){
if(ride.spin.trick==='540')ride.switchStance=!ride.switchStance;
ride.spin=ride.combo.at(-1);
updateWakeboardJumpButton(ride);
}
}
if(ride.lift>(wave?.height||0))return;
const landing={speed:Math.abs(ride.verticalSpeed),combo:ride.combo};
ride.airborne=false;ride.verticalSpeed=0;ride.landing=320;
const requiredHeight=WAKEBOARD_TRICK_HEIGHT+16*(ride.combo.length-1)+
 ride.combo.reduce((extra,move)=>extra+(WAKEBOARD_MOVES[move.trick].extraHeight||0),0);
ride.failedTrick=!!ride.spin&&(ride.peak<requiredHeight||ride.combo.some(move=>move.progress<.96));
if(!ride.failedTrick&&ride.spin?.trick==='540')ride.switchStance=!ride.switchStance;
ride.combo=null;ride.spin=null;updateWakeboardJumpButton(ride);
ride.touchdown={x:rider.x,y:rider.y,heading:Math.atan2(rider.vy,rider.vx)};
// Do not join the two streaks of whitewater across the flight.
watersportsRiderWake.breakBefore=true;
ride.lift=wave?.height||0;
return landing;
}
ride.lift=wave?.height||0;
}
// The rope can pull the board toward the ski bar, never push it away.
function tensionWakeboardLine(ride,from,rider,elapsed){
const anchor=wakeboardTowPoint(ride.boat,ride.heading);
const c=Math.cos(ride.heading),s=Math.sin(ride.heading);
const reach=towSpan(ride.lift)+WAKEBOARD_HANDLE;
const side=(rider.y-anchor.y)*c-(rider.x-anchor.x)*s;
const behind=(anchor.x-from.x)*c+(anchor.y-from.y)*s;
if(ride.airborne&&ride.taut&&behind>0){
// Swing back out on descent as the horizontal reach grows.
const allowance=behind-Math.sqrt(Math.max(0,reach*reach-side*side));
const forward=(rider.x-from.x)*c+(rider.y-from.y)*s;
const excess=Math.max(0,forward-Math.max(0,allowance));
rider.x-=c*excess;rider.y-=s*excess;
}else if(!ride.airborne){
// Carry the actual exit velocity of a cut or turn. Water drag builds as
// the line unloads, without inheriting any speed from the moving boat.
const slack=Math.max(0,reach-Math.hypot(rider.x-anchor.x,rider.y-anchor.y));
const glide=Math.exp(-Math.min(1.8,slack*.25)*elapsed/1000);
rider.x=from.x+(rider.x-from.x)*glide;
rider.y=from.y+(rider.y-from.y)*glide;
}
const x=rider.x-anchor.x,y=rider.y-anchor.y,distance=Math.hypot(x,y);
ride.slack=Math.max(0,reach-distance);
ride.taut=ride.slack<1e-6;
if(distance>reach){
rider.x=anchor.x+x*reach/distance;rider.y=anchor.y+y*reach/distance;
}
rider.vx=(rider.x-from.x)*1000/elapsed;rider.vy=(rider.y-from.y)*1000/elapsed;
const sink=ride.airborne?0:Math.max(0,1-Math.hypot(rider.vx,rider.vy)/105);
ride.sink=ride.airborne?0:sink+((ride.sink||0)-sink)*Math.exp(-elapsed/150);
}
function advanceWakeboarding(dt){
if(!wakeboardRide||dt<=0||document.querySelector('dialog[open]'))return;
const ride=wakeboardRide;
const {dx,dy}=travelInput();
for(let remaining=dt;remaining>0&&wakeboardRide;){
const elapsed=Math.min(16,remaining);remaining-=elapsed;
ageBoatWake(ride,elapsed);
if(ride.pickup){advanceWakeboardPickup(ride,elapsed);continue;}
const oldBoat=ride.boat,oldHeading=ride.heading,from={...ride.rider};
advanceTowBoatRoute(ride,elapsed,true);
const board=ride.equipment==='wakeboard';
const rider=predictWakeboardRider(from,oldBoat,ride.boat,oldHeading,ride.heading,elapsed,{x:dx,y:dy,carve:0,board,airborne:ride.airborne,landing:ride.landing,slack:ride.slack});
const landing=board&&advanceWakeboardJump(ride,rider,elapsed);
if(board)tensionWakeboardLine(ride,from,rider,elapsed);
const contact=wakeboardRiderContact(ride,from,rider);
if(contact){crashWakeboarder(ride,contact,from,rider);if(ride.pickup)continue;if(remaining>0)advanceReturningWakeboardBoat(remaining);return;}
if(ride.failedTrick){ride.rider=rider;syncWakeboardRider(ride);beginWakeboardPickup(ride);continue;}
if(landing&&ride.heat)scoreWakeboardJump(ride,landing);
const riderSpeed=Math.hypot(rider.vx,rider.vy),riderHeading=riderSpeed>1?Math.atan2(rider.vy,rider.vx):ride.heading;

if(!ride.airborne){
watersportsRiderWake.velocity=riderSpeed;
watersportsRiderWake.steering=0;
recordHullWake(watersportsRiderWake,from,rider,riderHeading,'board',0,0,ride.equipment==='waterskis'?.55:.45);
// Distance drives small water chatter; a damped lean follows the rider's actual carve.
ride.riderPhase=(ride.riderPhase||0)+Math.hypot(rider.x-from.x,rider.y-from.y)*.12;
}
const lateral=(rider.vx*Math.sin(ride.heading)-rider.vy*Math.cos(ride.heading))/140;
ride.riderLean=((ride.riderLean||0)+(Math.max(-1,Math.min(1,lateral))-(ride.riderLean||0))*(1-Math.exp(-elapsed/180)));
ride.rider=rider;syncWakeboardRider(ride);
}
if(wakeboardRide)faceMovement(ride.rider.vx,ride.rider.vy);
}
function drawWakeboardWake(){
drawBoatWake(watersportsRiderWake);
const motion=wakeboardRide||wakeboardBoatTrip;
if(wakeboardDockWake)drawBoatWake(wakeboardDockWake);
if(motion)drawBoatWake(motion);
}

function drawTowDeck(build){
polygon(BOAT_INNER_DECKS.tow,boatBuildColor(build,'#f4db9b'));
const step=boatBuildPart(build,'deck');
if(!step)return;
rect(-26,-8,26,16,'#91563e');
if(step===1)return;
rect(-25,-7,24,14,'#c97f51');
for(const y of [-6,-3,0,3,6])rect(-25,y,24,1,'#edaf71');
// A broad upholstered bench wraps around the ballast compartment.
rect(-25,-8,6,16,'#fff3cd');rect(-24,-7,3,14,'#ef6745');
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
polygon([[-20,4],[-6,4],[-4,8],[-20,8]],'#fff6d6');
rect(-20,6,14,2,'#ef6745');
characterLimb([[-27,10.5],[10,10.5],[22,7],[29,1]],'#ff9551',1.25);
for(const x of [-17,-14,-11])characterLimb([[x,5],[x+1,7.5]],'#bd5b3a',.55);
ctx.restore();
}
rect(-4,-5,5,10,'#246078');rect(-3,-5,3,10,'#66c6cd');
polygon([[8,-8],[26,0],[8,8],[12,0]],'#eb6533');
polygon([[12,-4],[22,0],[12,4],[15,0]],'#ffc653');
drawBoatRunningLights(9,10.5);
}
// The stern settles almost flush with the water as the bow rises under power.
function towDeckHeight(along,load){
return .85-.65*load+(along+TOW_TRANSOM)/(TOW_BOW+TOW_TRANSOM)*(4+6*load);
}
function drawTowSternFoam(x,y,heading,load,phase,roll){
ctx.save();ctx.translate(x,y);ctx.rotate(heading);
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
// The low rail digs in while whitewater recedes on the high side.
ctx.globalAlpha=(.28+.18*load)*Math.min(1,Math.max(0,1+side*roll*4));
characterLimb([[-19,12],[-TOW_TRANSOM,12],[-TOW_TRANSOM,6]],'#b0e6df',1+load*2);
for(let i=0;i<9;i++){
const t=i/8,pulse=Math.sin(phase*.4+i*3+side);
characterEllipse(-20-t*13,12+pulse*.65,1+load*(1+pulse*.7),.45+load*t*1.5,'#f0fff6');
}
ctx.restore();
}
ctx.restore();
}
function drawTowTower(point,step){
if(!step)return;
const tube=points=>{
characterLimb(points,'#304e5d',2.5);
characterLimb(points,step===2?'#fff8de':'#a2b6ba',1.3);
};
for(const side of [-1,1]){
const top=point(TOW_BAR,side*8,19);
tube([point(-12,side*9,2),top,point(-3,side*9,2)]);
if(step===2){
characterLimb([point(TOW_BAR,side*6,19),point(TOW_BAR,side*6,16)],'#203b51',3.8);
characterEllipse(...point(TOW_BAR,side*6,16),1.65,1.5,'#f58644');
characterEllipse(...point(TOW_BAR,side*6,16),1,1,'#293e50');
}
}
tube([point(TOW_BAR,-8,19),point(TOW_BAR,8,19)]);
if(step===2)characterLimb([point(TOW_BAR,0,19),point(TOW_BAR,0,TOW_PIN)],'#ff723b',2.8);
}
function drawWakeboardBoat(x,y,heading,running=false,rebuilding=false){
if(!rebuilding&&boatUnderConstruction('tow'))return;
const burning=boatExplosions.get('tow');if(burning){x=burning.x;y=burning.y;heading=burning.heading;}
drawBoatShadow(x,y,heading,'tow');
if(!rebuilding&&!burning)drawIdleBoatSplash(x,y,heading,'tow');
const motion=wakeboardRide||wakeboardBoatTrip;
const roll=running&&!burning?(motion?.roll||0):0;
const load=running&&motion&&!burning?towWakeLoad(motion):0;
const height=a=>towDeckHeight(a,load);
if(load)drawBoatBowWake(x,y,heading,'tow',motion);
beginBoatHull(x,y,heading,'tow',roll,rebuilding,height);
drawTowDeck(rebuilding);
drawOutboardMotors('tow',running&&!!motion,motion||{trimStep:0},rebuilding);
ctx.restore();
if(!rebuilding)drawTowSternFoam(x,y,heading,load,motion?.phase||0,roll);
const project=boatFittingProjection(x,y,heading,roll);
const point=(a,b,z=2)=>project(a,b,height(a)+z-2);
const tower=()=>drawTowTower(point,boatBuildPart(rebuilding,'tower'));
if(Math.sin(heading)>=0)tower();
const [captainX,seatY]=point(1,0),captainY=seatY+boatHullLift(roll)*.85;
if(!rebuilding)drawSeatedBoatRider(captainX,captainY,heading,roll,motion||{steering:0},'tow',BOAT_INNER_DECKS.tow.map(([a,b])=>point(a,b)));
else drawBoatSteeringWheel(captainX,captainY,heading,0,boatBuildPart(rebuilding,'wheel'));
if(Math.sin(heading)<0)tower();
}
function drawTowEquipment(equipment){
ctx.save();ctx.lineJoin='round';
if(equipment==='waterskis'){
for(const side of [-1,1]){
const y=side*4.5;
ctx.beginPath();ctx.moveTo(-19,y-2.1);ctx.lineTo(15,y-2.3);ctx.quadraticCurveTo(23,y-2,21,y+.2);ctx.quadraticCurveTo(20,y+2.5,15,y+2.3);ctx.lineTo(-19,y+2.1);ctx.closePath();
ctx.fillStyle='#347f9c';ctx.fill();ctx.strokeStyle='#224e66';ctx.lineWidth=.6;ctx.stroke();
characterLimb([[-17,y-.6],[15,y-.6],[19,y-.2]],'#91d9e0',.65);
polygon([[-14,y+.2],[11,y+.2],[15,y+1.1],[-12,y+1.1]],'#f4cc68');
characterLimb([[13,y-1.2],[16,y],[13,y+1.2]],'#edf6de',.6);
characterEllipse(0,y,3,1.8,'#253f4c');characterEllipse(.7,y-.2,1.7,1.1,'#6a8790');
}
}else{
drawWakeboardDeck();
}
ctx.restore();
}
const WAKEBOARD_STANCE=[-5,4],WAKEBOARD_BOOT_ANGLE=.29;
function wakeboardDeckPath(){
// Broad twin tips with clipped corners and a slightly bowed rail.
ctx.beginPath();ctx.moveTo(-16,-4.3);
ctx.quadraticCurveTo(0,-6.8,16,-4.3);
ctx.lineTo(17.7,-2.8);ctx.lineTo(17.7,2.8);ctx.lineTo(16,4.3);
ctx.quadraticCurveTo(0,6.8,-16,4.3);
ctx.lineTo(-17.7,2.8);ctx.lineTo(-17.7,-2.8);ctx.closePath();
}
function drawWakeboardDeck(){
wakeboardDeckPath();
ctx.fillStyle='#142a46';ctx.fill();ctx.strokeStyle='#10253a';ctx.lineWidth=.85;ctx.stroke();
ctx.save();ctx.clip();
for(const side of [-1,1]){
ctx.save();ctx.scale(side,side);
polygon([[2,6],[10,-5],[19,-5],[19,6]],'#33e0c2');
polygon([[6,6],[12,-2],[10,1],[19,-3],[19,6]],'#107b96');
polygon([[8,-5],[9.2,-5],[1,5.7],[-.3,5.7]],'#f5f7da');
polygon([[11.5,5],[16,-5],[19,-5],[19,5]],'#ff613e');
characterLimb([[15.9,-2.6],[16.6,-2],[16.6,2],[15.9,2.6]],'#ffbd62',.55);
ctx.restore();
}
ctx.restore();
// Each boot angles out from the center of the stance.
for(const along of WAKEBOARD_STANCE){
ctx.save();ctx.translate(along,0);ctx.rotate(-Math.sign(along)*WAKEBOARD_BOOT_ANGLE);
characterEllipse(0,0,2.55,3.75,'#85b6c2');
characterEllipse(0,0,2.25,3.45,'#0d1b30');
characterEllipse(0,.9,1.8,2.2,'#354963');
for(const y of [.7,1.9])characterLimb([[-1.4,y+.2],[1.4,y-.2]],'#ecf6e8',.6);
characterLimb([[-1.5,-2],[0,-2.5],[1.5,-2]],'#ff7643',.7);
ctx.restore();
}
}
function watersportsRiderPose(ride){
const speed=Math.min(1,Math.hypot(ride.rider.vx,ride.rider.vy)/140),skis=ride.equipment==='waterskis';
const spinTurns=WAKEBOARD_MOVES[ride.spin?.trick]?.turns;
const turns=spinTurns?ride.spin.progress*spinTurns:0;
// A 540 lands switch. Open the shoulders toward the handle on the final half turn.
const passes=spinTurns===1.5?Math.min(1,turns):turns,progress=passes%1;
const turn=turns*2*Math.PI;
const heading=(speed>.07?Math.atan2(ride.rider.vy,ride.rider.vx):ride.heading)+turn+(ride.switchStance?Math.PI:0),c=Math.cos(heading),s=Math.sin(heading);
const lean=ride.riderLean||0,phase=ride.riderPhase||0,bob=ride.airborne?0:Math.sin(phase*1.6)*.55*speed;
// Pitch the nose up as planing speed falls. The feet share the deck transform.
const lift=ride.lift||0,tilt=ride.airborne?ride.verticalSpeed*.0013:lift*.012+.34*(ride.sink||0);
const tuck=ride.airborne?Math.min(1,lift/35):Math.sin((ride.landing||0)/320*Math.PI)*(ride.touchdown?.force??1);
const flex=(skis?1.2:2.3)+Math.abs(lean)*1.8+Math.sin(phase)*.45*speed+3*tuck;
const point=(along,across,z)=>[player.x+c*along-s*across,player.y+4*(ride.sink||0)+s*along+c*across-z-lift-tilt*along];
const hip=point(-1-speed*.9,lean*2,6-flex*.5+bob),chest=point(-2-speed*1.2,lean*4,14-flex*.5+bob);
const axis=skis?[-s,c]:[c,s],offset=(p,d)=>[p[0]+axis[0]*d,p[1]+axis[1]*d];
const legs=[-1,1].map((side,i)=>({toe:skis?heading:heading+Math.PI/2-side*WAKEBOARD_BOOT_ANGLE,foot:point(skis?0:WAKEBOARD_STANCE[i],skis?side*4.5:0,1),knee:point(.8+2*tuck+side*(skis?0:2),side*(skis?3.7:1)+lean*.8,3-flex*.15+bob*.3),hip:offset(hip,side*2)}));
// The chest opens toward the rope even when the board cuts across it.
const anchor=wakeboardTowPoint(ride.boat,ride.heading);
const yaw=Math.atan2(anchor.y-player.y,anchor.x-player.x)+passes*2*Math.PI;
const facing=[Math.cos(yaw),Math.sin(yaw)];
let release=[0,0];
if(progress>0&&progress<1){
// Turn the torso away from the tow eye at halfway, keeping the handle at the waist.
const blend=Math.min(1,progress*8,(1-progress)*8);
chest[0]+=(player.x-chest[0])*blend;
chest[1]+=(player.y-lift-11-chest[1])*blend;
// One hand swings free, both meet behind the back, then the other releases.
const free=t=>Math.max(0,Math.min(1,t*9,(.49-t)*9));
release=[free(1-progress),free(progress)];
}
// Foreshorten the shoulder span in profile and keep the far sleeve below the chin.
const shoulders=[-1,1].map(side=>[chest[0]-side*facing[1]*3.3,chest[1]+side*facing[0]*1.15]);
return {heading,lift,tilt,hip,chest,shoulders,legs,facing,release,head:[chest[0],chest[1]-6.7],sway:Math.sin(phase*.7)*speed*.65+lean,flex};
}
function drawTowRope(ride,handle){
const anchor=wakeboardTowPoint(ride.boat,ride.heading);
const ropeDistance=Math.hypot(handle.x-anchor.x,handle.y+6+(ride.lift||0)-anchor.y,towRise(ride.lift)),slack=Math.max(0,WAKEBOARD_ROPE-ropeDistance);
const [x,y]=towPinScreen(ride);
ctx.strokeStyle='#eee6b4';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo((x+handle.x)/2,(y+handle.y)/2+Math.min(14,slack*.5),handle.x,handle.y);ctx.stroke();
}
function watersportsArms(pose,handle){
const [fx,fy]=pose.facing||[handle.dx,handle.dy];
return pose.shoulders.map((shoulder,i)=>{
const side=i?1:-1,hand=[handle.x-handle.dy*side*2.5,handle.y+handle.dx*side*2.5];
const free=pose.release[i];
hand[0]+=(shoulder[0]-fy*side*5+fx*3-hand[0])*free;
hand[1]+=(shoulder[1]+fx*side*5+fy*3+3-hand[1])*free;
const elbow=[shoulder[0]*.48+hand[0]*.52-handle.dy*side*1.3,shoulder[1]*.48+hand[1]*.52+1.2+handle.dx*side*1.3];
return {shoulder,elbow,hand};
});
}
function drawWakeboardShadow(pose,arms,rotation){
// Project the rider onto the water, keeping the light direction fixed during spins.
const height=Math.min(1,pose.lift/52),spread=.35+height*1.25;
const project=([x,y],z)=>{
return [x-player.x+.65*z,y-player.y+pose.lift+1.62*z];
};
function oval(x,y,rx,ry,angle=0){
ctx.moveTo(x+rx*Math.cos(angle),y+rx*Math.sin(angle));
ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.closePath();
}
function limb(a,b,r){
const [x,y]=a,[u,v]=b;
oval((x+u)/2,(y+v)/2,Math.hypot(u-x,v-y)/2+r,r,Math.atan2(v-y,u-x));
}
ctx.save();ctx.translate(player.x+.16*pose.lift,player.y+.1*pose.lift);
ctx.rotate(rotation);
ctx.fillStyle='#04364e';
// Fill the entire silhouette together so overlapping limbs don't darken the deck.
for(const [dx,dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
ctx.save();ctx.translate(dx*spread,dy*spread);
ctx.save();
if(pose.board)ctx.translate(pose.board[0]-player.x,pose.board[1]-player.y+pose.lift);
ctx.rotate(pose.heading);wakeboardDeckPath();ctx.restore();
const chest=14-pose.flex*.5,hip=chest-8;
limb(project(pose.hip,hip),project(pose.chest,chest),3.8);
oval(...project(pose.head,chest+6.7),4.6,4);
for(const leg of pose.legs)limb(project(leg.foot,1),project(leg.hip,hip),1.6);
for(const arm of arms){
const elbow=project(arm.elbow,chest-2);
limb(project(arm.shoulder,chest),elbow,1.3);
limb(elbow,project(arm.hand,chest-3),1.1);
}
ctx.globalAlpha*=Math.min(1,pose.lift/5)*(.108-.046*height);
ctx.fill();ctx.restore();
}
ctx.restore();
}
// Extend from the two-handed grip, then draw the board under the hips again.
function extendWakeboardSuperman(pose,handle,progress){
const reach=Math.sin(Math.PI*progress)**2;
const {x,y,dx,dy}=handle;
// Sweep the lower body sideways when the extended spine would project
// directly back over the chest halfway through a camera-facing jump.
const sweep=5*Math.max(0,dy)**4*4*reach*(1-reach);
const stretch=(point,back,side,z)=>{
point[0]+=(x-dx*back-dy*side-point[0])*reach+sweep*Math.max(0,Math.min(1,(back-8)/8));
point[1]+=(y-dy*back+dx*side-z-point[1])*reach;
};
stretch(pose.chest,8,0,2);stretch(pose.head,5,0,9);
stretch(pose.hip,16,0,2);
pose.facing=[dx,dy];
pose.board=[player.x,player.y-pose.lift];
stretch(pose.board,26,0,4);
const target=Math.atan2(dy,dx)+Math.PI/2,delta=target-pose.heading;
pose.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*reach;
pose.tilt*=1-reach;
for(const [i,leg] of pose.legs.entries()){
const side=i?1:-1;
stretch(pose.shoulders[i],8,side*3.3,2+side*dx*2.15);
stretch(leg.hip,16,side*2,2);
stretch(leg.knee,21,side*3,3);
const along=WAKEBOARD_STANCE[i];
leg.foot=[pose.board[0]+Math.cos(pose.heading)*along,pose.board[1]+(Math.sin(pose.heading)-pose.tilt)*along-1];
leg.toe=pose.heading+Math.PI/2-side*WAKEBOARD_BOOT_ANGLE+Math.PI*reach;
}
}
function drawWatersportsRider(ride,handle){
const pose=watersportsRiderPose(ride),colors=characterColors(),skin='#edc18f';
const trick=ride.spin?.trick;
const roll=trick==='f'||trick==='b';
if(trick==='r')extendWakeboardSuperman(pose,handle,ride.spin.progress);
const arms=watersportsArms(pose,handle);
const rotation=roll?(trick==='f'?1:-1)*ride.spin.direction*ride.spin.progress*Math.PI*2:0;
if(pose.lift)drawWakeboardShadow(pose,arms,rotation);
if(ride.landing){
const t=1-ride.landing/320,{x,y,heading}=ride.touchdown;
ctx.save();ctx.globalAlpha=1-t;
for(const side of [-1,1])for(let i=0;i<10;i++){
const along=t*(i*3-12),across=side*(3+t*(14+9*Math.sin(i*4)));
const z=4*t*(1-t)*(4+i%4*3)*(ride.touchdown.force??1);
characterEllipse(x+along*Math.cos(heading)-across*Math.sin(heading),y+along*Math.sin(heading)+across*Math.cos(heading)-z,1.2,1.7,'#edfff7');
}
ctx.restore();
}
// Rotate around the grip so the tow eye and line remain in world space.
if(roll){
drawTowRope(ride,handle);
ctx.save();ctx.translate(handle.x,handle.y);
ctx.rotate(rotation);
ctx.translate(-handle.x,-handle.y);
}
ctx.save();
const c=Math.cos(pose.heading),s=Math.sin(pose.heading);
const sink=ride.sink||0;
ctx.transform(c,s-pose.tilt,-s,c,pose.board?.[0]??player.x,pose.board?.[1]??(player.y-pose.lift+4*sink));
if(sink){
// Keep the nose dry as the waterline travels from the tail to the bindings.
const line=-18+19*Math.sqrt(sink);
ctx.save();ctx.beginPath();ctx.rect(-20,-8,20+line,16);ctx.clip();
ctx.globalAlpha*=1-.85*sink;
drawTowEquipment(ride.equipment);ctx.restore();
ctx.save();ctx.beginPath();ctx.rect(line,-8,20-line,16);ctx.clip();
drawTowEquipment(ride.equipment);ctx.restore();
ctx.globalAlpha*=.85*sink;
ctx.strokeStyle='#dcfffb';ctx.lineWidth=.65;
ctx.beginPath();ctx.moveTo(line-3,-6);ctx.quadraticCurveTo(line+1,-5,line,0);
ctx.quadraticCurveTo(line+1,5,line-3,6);ctx.stroke();
}else drawTowEquipment(ride.equipment);
ctx.restore();
ctx.save();
for(const leg of [...pose.legs].sort((a,b)=>a.foot[1]-b.foot[1])){
characterLimb([leg.hip,leg.knee],colors.shirt,3.5);
characterLimb([leg.knee,leg.foot],skin,2.5);
const toe=leg.toe;
const rear=sink&&leg===pose.legs[0];
if(rear){ctx.save();ctx.globalAlpha*=1-.7*sink;}
characterLimb([leg.foot,[leg.foot[0]+Math.cos(toe)*2,leg.foot[1]+Math.sin(toe)*2]],'#263e49',2.8);
if(rear)ctx.restore();
characterEllipse(...leg.knee,1.35,1.2,'#f6d5a6');
}
if(sink){
ctx.save();ctx.globalAlpha=.65*sink;
ctx.strokeStyle='#dcfffb';ctx.lineWidth=.8;
ctx.beginPath();ctx.ellipse(player.x-7*c,player.y-pose.lift-7*s,8+4*sink,3,0,0,Math.PI*2);ctx.stroke();ctx.restore();
}
if(!roll)drawTowRope(ride,handle);
const [fx,fy]=pose.facing;
const drawArm=({shoulder,elbow,hand})=>{
const cuff=shoulder.map((v,i)=>v+(elbow[i]-v)*.55);
characterLimb([shoulder,cuff],colors.shirt,3.1);
characterLimb([cuff,elbow,hand],skin,2.1);
characterEllipse(...hand,1.15,1.1,'#f5d1a0');
};
// Hide the far upper arm behind the vest in profile.
const far=Math.abs(fx)>.55?(fx>0?0:1):-1;
const behind=i=>handle.dy<-.55||i===far;
const drawGrip=()=>{
characterLimb([[handle.x-handle.dy*4,handle.y+handle.dx*4],[handle.x+handle.dy*4,handle.y-handle.dx*4]],'#304c55',1.7);
characterLimb([[handle.x-handle.dy*1.5,handle.y+handle.dx*1.5],[handle.x+handle.dy*1.5,handle.y-handle.dx*1.5]],'#99b8b8',.65);
};
if(handle.dy<-.55)drawGrip();
arms.forEach((arm,i)=>{if(behind(i))drawArm(arm);});
// Build both edges perpendicular to the spine, including during horizontal tricks.
const {hip,chest}=pose;
const angle=Math.atan2(hip[1]-chest[1],hip[0]-chest[0]);
const vest=(t,w)=>[chest[0]+(hip[0]-chest[0])*t+Math.sin(angle)*w,chest[1]+(hip[1]-chest[1])*t-Math.cos(angle)*w];
const width=2.6+Math.abs(fy)*1.1;
characterLimb([chest,pose.head],skin,2.5);
characterLimb([vest(.07,1-width),vest(.07,width-1)],colors.shirt,2.5);
polygon([vest(.07,-width),vest(.07,width),vest(1,2.6),vest(1,-2.6)],colors.shirt);
characterLimb([vest(.1,-width*.5),vest(.85,-1.2)],colors.accent,1.9);
characterLimb([vest(.08,.8),vest(.9,.8)],'#344e56',.7);
characterLimb([vest(.45,0),vest(.45,1.6)],'#e5d9a5',.6);
const facing=Math.abs(fx)>.55?(fx<0?'left':'right'):(fy<0?'up':'down');
if(handle.dy>=-.55){
drawGrip();
if(far>=0&&!pose.release[far])characterEllipse(...arms[far].hand,1.15,1.1,'#f5d1a0');
}
arms.forEach((arm,i)=>{if(!behind(i))drawArm(arm);});
characterHead(...pose.head,colors.hair,skin,facing,currentProfile().character==='girl',pose.sway);
ctx.restore();
if(roll)ctx.restore();
}
function drawWatersportsBoat(){
const ride=wakeboardRide;
if(!ride){if(wakeboardBoatTrip)drawWakeboardBoat(wakeboardBoatTrip.boat.x,wakeboardBoatTrip.boat.y,wakeboardBoatTrip.heading,true);else drawWakeboardBoat(WATERSPORTS_DOCK.x+40,WATERSPORTS_DOCK.y+18,wakeboardDockHeading);}
else drawWakeboardBoat(ride.boat.x,ride.boat.y,ride.heading,true);
}
function drawWatersports(){
if(wakeboardBoatTrip?.loose)drawLooseTowLine(wakeboardBoatTrip);
const ride=wakeboardRide;if(!ride)return;
if(ride.pickup){drawWakeboardPickup(ride);return;}
const handle=wakeboardHandle(ride);
drawWatersportsRider(ride,handle);
}
$('#mapWakeboardJump').onclick=()=>jumpWakeboard();
$('#wakeGrab').onclick=grabWakeboardLine;
for(const key of WAKEBOARD_TRICKS)$('#wakeTrick'+key).onclick=e=>{
// Pointer presses start Superman on pointerdown so a hold can be timed.
if(key!=='r'||!e?.detail)jumpWakeboard(key);
};
const supermanButton=$('#wakeTrickr');
supermanButton.onpointerdown=e=>{
if(e.button!==0||!wakeboardRide?.airborne)return;
e.preventDefault();
supermanButton.setPointerCapture(e.pointerId);
jumpWakeboard('r',e.pointerId);
};
supermanButton.onpointerup=supermanButton.onpointercancel=supermanButton.onlostpointercapture=e=>releaseSuperman(e.pointerId);
$('#buyWakeboardDock').onclick=buyWakeboard;$('#buyWaterskisDock').onclick=buyWaterskis;$('#mapWaterskisStart').onclick=()=>startWakeboarding('waterskis');$('#mapWatersportsCall').onclick=callWatersportsBoat;$('#mapWakeboardStart').onclick=()=>startWakeboarding('wakeboard');$('#mapWakeboardStop').onclick=finishWakeboarding;
const PET_DRAGON_HOME={x:268,y:174},FLYING_DRAGON_SPEED=.30,SWIMMING_DRAGON_SPEED=.11;
let petDragonPosition={...PET_DRAGON_HOME},dragonFlight=null,petDragonPhase=0,petDragonFire=null,petDragonWet=null,playerHairEffect=null,nextPetDragonFire=2000+Math.random()*3000;
function resetPetDragon(){for(const net of volleyballNets)net.burnAge=null;for(const vessel of new Set([...boatExplosions.keys(),...boatRepairs.keys()]))restoreRebuiltBoat(vessel);boatRepairs.clear();boatExplosions.clear();for(const t of [...burnableTrees.values(),...burnableUmbrellas.values(),...burnableLifeguardChairs.values()]){t.burnAge=null;t.regrowAge=0;}resetBeachLifeguards();for(const [i,r] of sunbatherReactions)if(r.kind==='flee')sunbatherReactions.delete(i);dragonFlight=null;petDragonPosition={...PET_DRAGON_HOME};petDragonPhase=0;petDragonFire=null;petDragonWet=null;playerHairEffect=null;nextPetDragonFire=2000+Math.random()*3000;}
function advancePetDragonWet(dt){
if(!petDragonWet||dt<=0||document.querySelector('dialog[open]'))return;
petDragonWet.elapsed+=dt;if(petDragonWet.elapsed>=2800)petDragonWet=null;
}
function sprayPetDragon(spray){
const position=dragonFlight?player:petDragonPosition,heading=dragonFlight?.heading||0,altitude=dragonFlight?.altitude||0,c=Math.cos(heading),s=Math.sin(heading);
for(const drop of spray){
const start=drop.dragonCheckedAge??0,end=Math.min(drop.age,drop.life);
if(end<=start)continue;
const steps=Math.max(1,Math.ceil((end-start)/.01));
for(let step=0;step<=steps&&!petDragonWet;step++){
const t=start+(end-start)*step/steps,z=Math.max(0,(drop.z||0)+drop.vz*t-drop.gravity*t*t/2);
if(z<altitude||z>altitude+12)continue;
const dx=drop.x+drop.vx*t-position.x,dy=drop.y+drop.vy*t-position.y;
const x=dx*c+dy*s,y=-dx*s+dy*c;
if(((x+3)/31)**2+(y/12)**2<=1)petDragonWet={elapsed:0};
}
drop.dragonCheckedAge=end;
}
}
function drawPetDragonWater(){
if(!petDragonWet)return;
const age=petDragonWet.elapsed,wetness=age<800?1:Math.max(0,1-(age-800)/1800);
const heading=dragonFlight?.heading||0,mirror=Math.cos(heading)<0?-1:1;
// Small clear beads pick up the scales beneath them and a pinpoint of sky light.
const beads=[[-22,3,.45],[-12,1,.65],[-7,4,.5],[5,-2,.55],[9,4,.7],[14,-4,.4],[19,-1,.6],[-8,-12,.5],[1,12,.65],[11,-1,.35],[-15,4,.35]];
ctx.save();
for(let i=0;i<beads.length;i++){
const [x,y,r]=beads[i],slide=Math.min(1,age/1800)*(.2+r*.6);
const bx=x+Math.sin(heading)*slide,by=y+Math.cos(heading)*mirror*slide;
const remaining=wetness*(age<800?1:Math.max(.15,1-(age-800)/(650+i*85)));
ctx.globalAlpha=remaining*.22;ellipse(bx+.15,by+.25,r*1.15,r*.8,'#354561');
ctx.globalAlpha=remaining*.28;ellipse(bx,by,r,r*.85,'#a8e9f5');
ctx.globalAlpha=remaining*.7;ellipse(bx-r*.25,by-r*.3,r*.28,r*.22,'#f0ffff');
}
// Uneven releases follow the shake, then fall under screen-space gravity.
if(age>=800&&age<2400)for(let i=0;i<24;i++){
const delay=i*37+(Math.sin(i*7.13)+1)*18,t=(age-800-delay)/1000;
if(t<0||t>.65)continue;
const [ox,oy]=beads[i%beads.length],side=i%2?1:-1;
const vx=Math.sin(i*4.7)*17,vy=side*(16+(Math.sin(i*2.3)+1)*13);
const gravity=48*t*t,dx=ox+vx*t+Math.sin(heading)*gravity,dy=oy+vy*t+Math.cos(heading)*mirror*gravity;
const r=.3+(Math.sin(i*8.1)+1)*.2;
ctx.globalAlpha=(1-t/.65)*.48;ellipse(dx,dy,r,r*(1+Math.min(.6,t)),'#c5f4ff');
ctx.globalAlpha=(1-t/.65)*.7;ellipse(dx-r*.2,dy-r*.3,r*.3,r*.25,'#f0ffff');
}
ctx.restore();
}
function petDragonBlocks(x,y){
if(dragonFlight)return false;
// A steady footprint for the folded wings, head and tapering tail, independent of animation.
const dx=x-petDragonPosition.x,dy=y-petDragonPosition.y;
return ((dx+4)/24)**2+(dy/16)**2<1||((dx-18)/13)**2+(dy/10)**2<1||((dx+24)/12)**2+(dy/6)**2<1;
}
function dismountPetDragon(){
dragonFlight=null;
petDragonPosition={x:player.x,y:player.y};
stepClearOfPetDragon();
}
function stepClearOfPetDragon(){
const island=islandPolys.find(poly=>inside(player.x,player.y,poly));
// Step off on the same island, close enough to ride again even at a narrow shore.
for(const radius of [20,28,36,40])for(let i=0;i<16;i++){
const angle=i*Math.PI/8,x=player.x+Math.sin(angle)*radius,y=player.y-Math.cos(angle)*radius;
if(island&&inside(x,y,island)&&canWalkOnGround(x,y)){
player.x=x;player.y=y;return;
}
}
// Keep the safe landing point for the explorer if there is no room for both.
petDragonPosition={...PET_DRAGON_HOME};
}
function canMountPetDragon(){
return !wakeboardCrash&&!frisbeeGame&&!volleyball&&!wakeboardRide&&!dragonFlight&&!swimming&&!boating&&!voyage&&!fishingActive&&!diveAnimation&&!shoreClimb&&!shoreRecovery&&!document.querySelector('dialog[open]')&&Math.hypot(player.x-petDragonPosition.x,player.y-petDragonPosition.y)<=42;
}
function mountPetDragon(){
if(!requireActivityPower())return;
if(!canMountPetDragon())return;
const safe={x:player.x,y:player.y};
stopFishing();closeMapPanel();clearSharkRide();goggleToss=null;timberStep=null;
dragonFlight={stage:'takeoff',elapsed:0,altitude:0,heading:0,safe};
player.x=petDragonPosition.x;player.y=petDragonPosition.y;keys.clear();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function recordIslandArrival(islandId=boatIslands.find((_,i)=>inside(player.x,player.y,islandPolys[locations.length+i]))?.id){
state.boatIsland=islandId||null;
if(islandId&&!state.boatIslandsVisited.includes(islandId))state.boatIslandsVisited.push(islandId);
}
function dragonGroundTarget(x,y,island){
return island>=0&&canWalk(x,y)?{x,y}:null;
}
function petDragonLandingPoint(){
for(const distance of [0,8,16,24])for(let i=0;i<(distance?16:1);i++){
const angle=i*Math.PI/8,x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
const island=islandPolys.findIndex(poly=>inside(x,y,poly));
const target=dragonGroundTarget(x,y,island);
if(target)return target;
}
return null;
}
function petDragonSwimWater(x,y,heading=dragonFlight?.heading||0){
return [[0,0],[32,0],[-28,0],[0,12],[0,-12]].every(([forward,side])=>sharkWater(x+Math.cos(heading)*forward-Math.sin(heading)*side,y+Math.sin(heading)*forward+Math.cos(heading)*side));
}
function beginPetDragonLanding(to,water=false){
const flight=dragonFlight;
flight.fromSwimming=flight.stage==='swimming';flight.startAltitude=flight.altitude;
flight.stage=water?'splashdown':'landing';flight.elapsed=0;flight.from={x:player.x,y:player.y};flight.to=to;keys.clear();updateWaterControls();
}
function landPetDragon(){
if(!dragonFlight)return;
if(dragonFlight.stage==='swimming'){
dragonFlight.stage='takeoff';dragonFlight.elapsed=0;keys.clear();updateWaterControls();return;
}
if(dragonFlight.stage!=='flying')return;
const to=petDragonLandingPoint();
if(to){beginPetDragonLanding(to);return;}
if(petDragonSwimWater(player.x,player.y)){if(!hasSwimPower()){toast('Solve a problem to restore energy before swimming with your dragon.');return;}beginPetDragonLanding({x:player.x,y:player.y},true);return;}
toast('Find clear ground or open water to land, or choose Return to cottage.');
}
function returnPetDragonHome(){
if(!dragonFlight)return;
player.x=PET_DRAGON_HOME.x;player.y=PET_DRAGON_HOME.y;
dragonFlight.stage='landing';dragonFlight.fromSwimming=false;dragonFlight.startAltitude=30;dragonFlight.elapsed=0;dragonFlight.altitude=30;dragonFlight.from={...PET_DRAGON_HOME};dragonFlight.to={...PET_DRAGON_HOME};keys.clear();updateWaterControls();
}
function advancePetDragon(dt,advanceFire=true){
if(dt<=0)return;
petDragonPhase+=dt*.007;if(advanceFire)advancePetDragonFire(dt);
if(!dragonFlight)return;
const flight=dragonFlight;flight.elapsed+=dt;
flight.swimWake=(flight.swimWake||[]).filter(w=>{w.age+=dt;return w.age<1400;});
if(flight.stage==='takeoff'){
const t=Math.min(1,flight.elapsed/650);flight.altitude=30*t*t*(3-2*t);
if(t===1){flight.stage='flying';flight.elapsed=0;}
}else if(flight.stage==='landing'||flight.stage==='splashdown'){
const t=Math.min(1,flight.elapsed/500),ease=t*t*(3-2*t);
player.x=flight.from.x+(flight.to.x-flight.from.x)*ease;player.y=flight.from.y+(flight.to.y-flight.from.y)*ease;flight.altitude=(flight.startAltitude??30)*(1-ease);
if(t===1){
if(flight.stage==='splashdown'){flight.stage='swimming';flight.elapsed=0;flight.waterEntryAge=0;flight.altitude=0;keys.clear();updateWaterControls();return;}
dismountPetDragon();recordIslandArrival();
if(flight.fromSwimming)startGoggleToss(flight.from);keys.clear();save();updateWaterControls();
}
}else if(flight.stage==='swimming'){flight.altitude=0;flight.waterEntryAge=(flight.waterEntryAge||0)+dt;}
else flight.altitude=30+Math.sin(petDragonPhase*.55)*2;
}
function moveFlyingDragon(dx,dy){
if(!dragonFlight||!dx&&!dy)return;
if(dragonFlight.stage==='swimming'){moveSwimmingPetDragon(dx,dy);return;}
if(dragonFlight.stage!=='flying')return;
player.x=Math.max(WORLD.left+32,Math.min(WORLD.right-32,player.x+dx));player.y=Math.max(50,Math.min(WORLD.height-32,player.y+dy));
dragonFlight.heading=Math.atan2(dy,dx);faceMovement(dx,dy);
}
function moveSwimmingPetDragon(dx,dy){
const length=Math.hypot(dx,dy),heading=Math.atan2(dy,dx),flight=dragonFlight;
let remaining=length;
while(remaining>0){
const step=Math.min(2,remaining),x=player.x+dx/length*step,y=player.y+dy/length*step;
if(!petDragonSwimWater(x,y,heading)){
// Climb only where there is clear beach beyond the waterline.
for(let ahead=2;ahead<=36;ahead+=2){
const px=player.x+dx/length*ahead,py=player.y+dy/length*ahead,island=islandPolys.findIndex(p=>inside(px,py,p));
if(island<0)continue;
const to={x:px+dx/length*8,y:py+dy/length*8};
if(!swimmingTimberAt(player.x,player.y)&&!swimmingTimberAt(px,py)&&!swimmingTimberAt(to.x,to.y)&&inside(to.x,to.y,islandPolys[island])){
const target=dragonGroundTarget(to.x,to.y,island);if(target)beginPetDragonLanding(target);
}
return;
}
return;
}
player.x=x;player.y=y;flight.heading=heading;flight.swimDistance=(flight.swimDistance||0)+step;
if(flight.swimDistance>=6){flight.swimDistance%=6;(flight.swimWake??=[]).push({x:x-Math.cos(heading)*26,y:y-Math.sin(heading)*26,heading,age:0});flight.swimWake=flight.swimWake.slice(-36);}
remaining-=step;
}
faceMovement(dx,dy);
}
function drawPetDragonSwimWake(){
for(const w of dragonFlight?.swimWake||[]){
const t=w.age/1400,spread=5+t*11;ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.heading);ctx.globalAlpha=(1-t)*(1-t)*.4;ctx.strokeStyle='#e1f5e9';ctx.lineWidth=.9;
ctx.beginPath();ctx.moveTo(-5-t*9,-spread);ctx.quadraticCurveTo(-2,-spread*.7,3,-3);ctx.moveTo(-5-t*9,spread);ctx.quadraticCurveTo(-2,spread*.7,3,3);ctx.stroke();ctx.restore();
}
}
function advancePetDragonFire(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
advanceBoatRepairs(dt);
for(const net of volleyballNets)if(net.burnAge!==null)net.burnAge+=dt;
for(const [vessel,blast] of boatExplosions){
blast.elapsed+=dt;
if(blast.elapsed>=BOAT_EXPLOSION_DURATION){
boatExplosions.delete(vessel);
boatRepairs.set(vessel,createBoatRepair(vessel));
advanceBoatRepair(boatRepairs.get(vessel),blast.elapsed-BOAT_EXPLOSION_DURATION);
}
}
for(const t of [...burnableTrees.values(),...burnableUmbrellas.values(),...burnableLifeguardChairs.values()])if(t.burnAge!==null){
const elapsed=t.burnAge+dt;
t.burnAge=Math.min(TREE_BURN_DURATION,elapsed);
if(t.kind!=='umbrella'&&t.kind!=='lifeguardChair')t.regrowAge=Math.min(TREE_REGROW_DURATION,t.regrowAge+Math.max(0,elapsed-TREE_BURN_DURATION));
if(t.regrowAge>=TREE_REGROW_DURATION){t.burnAge=null;t.regrowAge=0;}
}
if(petDragonFire){
petDragonFire.elapsed+=dt;
if(petDragonFire.elapsed>=petDragonFire.duration)petDragonFire=null;
else{checkPlayerDragonFireHit();checkTreeDragonFireHits();checkDragonFireSceneryHits(burnableUmbrellas);checkDragonFireSceneryHits(burnableLifeguardChairs);checkDragonFireSceneryHits(volleyballNets);checkBoatDragonFireHits();checkRocketDragonFireHit();}
return;
}
nextPetDragonFire-=dt;
if(nextPetDragonFire<=0){petDragonFire={elapsed:0,duration:850};nextPetDragonFire=2000+Math.random()*3000;}
}
function petDragonFireEnvelope(){
if(!petDragonFire)return 0;
const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);},t=petDragonFire.elapsed/petDragonFire.duration;
return smooth(t/.16)*smooth((1-t)/.32);
}
function checkPlayerDragonFireHit(){
if(!petDragonFire||petDragonFire.hitPlayer||playerHairEffect||dragonFlight||boating||swimming||wakeboardRide||surfSession||beachTransfer||shoreClimb||shoreRecovery)return;
const envelope=petDragonFireEnvelope(),length=58*envelope,mouth={x:petDragonPosition.x+26,y:petDragonPosition.y-1};
if(length<3||player.x+5<mouth.x||player.x-5>mouth.x+length)return;
const s=Math.max(0,Math.min(1,(player.x-mouth.x)/length)),time=petDragonFire.elapsed/1000;
const curl=Math.sin(s*13-time*16)*s*2.5+Math.sin(s*29-time*24)*s*s*1.7;
const spread=(.8+8*Math.sin(Math.PI*Math.pow(s,.75)))*(1-.7*s)+2;
const feetY=player.y-(walkableTimberAt(player.x,player.y)?3:0),fireY=mouth.y+curl;
if(feetY+2<fireY-spread||feetY-21>fireY+spread)return;
petDragonFire.hitPlayer=true;playerHairEffect={elapsed:0};
}
function advancePlayerHairEffect(dt){
if(!playerHairEffect||dt<=0||document.querySelector('dialog[open]'))return;
playerHairEffect.elapsed+=dt;
if(playerHairEffect.elapsed>=1700)playerHairEffect=null;
}
function drawPlayerHairEffect(){
if(!playerHairEffect||boating||swimming||dragonFlight||surfSession||wakeboardRide||shoreClimb||shoreRecovery||beachTransfer)return;
const elapsed=playerHairEffect.elapsed,x=player.x,y=player.y-21-(walkableTimberAt(player.x,player.y)?3:0);
ctx.save();
if(elapsed<650){
const flicker=Math.sin(elapsed*.025)*1.2;
ctx.globalAlpha=Math.min(1,(650-elapsed)/120);
polygon([[x-3,y+1],[x-2,y-3],[x-1,y-7-flicker],[x+1,y-3],[x+3,y-6+flicker],[x+3,y],[x+1,y+2]],'#e88437');
polygon([[x-1,y+1],[x,y-4-flicker*.5],[x+2,y],[x+1,y+2]],'#ffe293');
}else{
for(let i=0;i<5;i++){
const age=elapsed-650-i*130,life=1050-i*130;if(age<0||age>=life)continue;
const t=age/life,spread=1+t*4;
ctx.globalAlpha=Math.sin(t*Math.PI)*Math.pow(1-t,1.2)*.6;
// Expanding puffs lift into a taller column and become transparent as they rise.
ellipse(x+Math.sin(i*1.9+t*3)*spread+age*.002,y-3-age*.03,2.2+t*4.8,2.4+t*3.7,i%2?'#a4a59d':'#92938b');
}
}
ctx.restore();
}
function drawPetDragonFire(){
if(!petDragonFire)return;
const elapsed=petDragonFire.elapsed;
const envelope=petDragonFireEnvelope(),length=58*envelope;
if(envelope<=0)return;
ctx.save();ctx.translate(26,-1);
rect(-3,0,3,2,'#523d59');
drawDragonFlame(elapsed,envelope,length,dragonFlight?.heading||0);
ctx.restore();
}
// Share rippling flame layers, tongues and embers between dragon breath and trees.
function drawDragonFlame(elapsed,envelope,length=58,heading=0){
if(envelope<=0)return;
const time=elapsed/1000;
ctx.save();
// Convect the ripples away from the mouth, with a narrow hot jet and cooler edges.
const curl=s=>Math.sin(s*13-time*16)*s*2.5+Math.sin(s*29-time*24)*s*s*1.7;
ctx.globalAlpha=envelope*.08;ellipse(length*.45,0,length*.62,13,'#ffb34c');
for(const [reach,width,color,opacity] of [[1,8,'#dd5d2e',.68],[.92,6.4,'#f48732',.9],[.78,4.3,'#ffc75b',1],[.43,1.8,'#fff2b1',1]]){
ctx.globalAlpha=envelope*opacity;ctx.fillStyle=color;ctx.beginPath();
for(let i=0;i<=18;i++){
const s=i/18,x=s*length*reach;
const spread=(.8+width*Math.sin(Math.PI*Math.pow(s,.75)))*(1-.7*s);
const y=curl(s*reach)-spread*(.88+.12*Math.sin(s*23-time*30));
if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
}
for(let i=18;i>=0;i--){const s=i/18,spread=(.8+width*Math.sin(Math.PI*Math.pow(s,.75)))*(1-.7*s);ctx.lineTo(s*length*reach,curl(s*reach)+spread*(.85+.15*Math.sin(s*19-time*26+2)));}
ctx.closePath();ctx.fill();
}
// Detached flame tongues stretch and cool as they move beyond the main plume.
for(let i=0;i<7;i++){
const age=elapsed-i*62;if(age<0||age>500)continue;
const progress=age/500,x=8+progress*59,y=curl(progress)+(i%2?1:-1)*progress*5;
ctx.globalAlpha=Math.sin(progress*Math.PI)*envelope*.65;
ctx.fillStyle=i%2?'#ee8939':'#f9b74e';ctx.beginPath();ctx.moveTo(x-5,y);
ctx.quadraticCurveTo(x,y-3,x+8+progress*5,y-1);ctx.quadraticCurveTo(x+2,y+3,x-5,y);ctx.fill();
}
// Ember lift is screen-up, even when the dragon turns its head in flight.
const upright=Math.cos(heading)<0?-1:1;
for(let i=0;i<9;i++){
const age=elapsed-i*49;if(age<0||age>650)continue;
const progress=age/650,lift=progress*progress*14;
ctx.globalAlpha=Math.sin(progress*Math.PI)*(1-progress)*.85;
const x=5+progress*76-Math.sin(heading)*lift,y=Math.sin(i*2.1)*progress*8-Math.cos(heading)*lift*upright;
rect(x,y,progress<.55?2:1,1,i%3?'#ffce73':'#fff0ab');
}
for(let i=0;i<3;i++){
const age=elapsed-400-i*90;if(age<0)continue;
const drift=age/600;ctx.globalAlpha=Math.max(0,1-drift)*.055;
ellipse(48+drift*12-Math.sin(heading)*drift*15,-Math.cos(heading)*drift*15*upright,4+drift*5,2+drift*3,'#777477');
}
ctx.restore();
}
// One pose drives the skin and ground silhouette; drawing never advances animation.
function petDragonPose(){
const stage=dragonFlight?.stage,water=stage==='swimming',air=!!stage&&!water;
const phase=petDragonPhase,beat=Math.sin(phase),recovery=Math.sin(phase-.65);
const settle=['takeoff','landing','splashdown'].includes(stage)?Math.min(1,dragonFlight.altitude/18):1;
return {water,air,overhead:dragonFlight?Math.sin(dragonFlight.heading)**2:0,breath:Math.sin(phase*.32)*.35,
span:water?7+beat*.7:air?6+(4+(beat+1)*7)*settle:6+Math.sin(phase*.32)*.35,
sweep:air?recovery*4:water?Math.sin(phase*.7):0,
tailPhase:phase*(water?.9:.32),
flightBeat:air?settle:0,
tuck:air?settle:0,blink:phase%27>26.2,
bob:air?Math.sin(phase-.5)*.6:water?Math.sin(phase*.7)*.4:0};
}
function drawPetDragonBody(pose,inWater,shadow=false){
const {span,sweep,tailPhase,flightBeat,breath,tuck,blink,overhead}=pose;
const viewY=(side,top)=>side+(top-side)*overhead;
// Curves use consistent winding so the single filled shadow has no overlap seams.
const shape=(color,trace)=>{if(!shadow){ctx.beginPath();ctx.fillStyle=color;}trace();ctx.closePath();if(!shadow)ctx.fill();};
const oval=(x,y,rx,ry,color)=>shape(color,()=>{ctx.moveTo(x+rx,y);ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);});
const poly=(points,color)=>{
const area=points.reduce((a,p,i)=>{const q=points[(i+1)%points.length];return a+p[0]*q[1]-q[0]*p[1];},0);
const contour=area<0?points.slice().reverse():points;
shape(color,()=>contour.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)));
};
const line=(points,color,width=.65)=>{if(shadow)return;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
const outline='#493365',shade='#64458b',violet='#8961b5',light='#b48ad9',cream='#ffe5af';
if(shadow)ctx.beginPath();
// Reverse the far wing's curves to keep the shadow winding consistent.
for(const side of [-1,1]){
const wrist=[-5+sweep+7*flightBeat,side*(span+7)];
const tip=[-22+sweep*1.4,side*(span+11)];
const root=[9,side*3],elbow=[6+sweep*.5,side*(span*.56+6)];
const fingers=[[-19+sweep,side*(span*.68+7)],[-16+sweep*.6,side*(span*.32+6)]];
const edge=[root,elbow,wrist,tip,...fingers,[-10,side*3]];
const arm=[9,side*(span*.32+5)],forearm=[3+sweep,side*(span+6)];
const bends=[arm,forearm,[-12+sweep,side*(span+7)],
[-13+sweep,side*(span*.85+6)],[-11+sweep,side*(span*.5+5)],[-9,side*5]];
if(side<0){edge.reverse();bends.reverse();}
shape(side<0?'#9871bf':light,()=>{
ctx.moveTo(...edge[0]);
bends.forEach((bend,i)=>ctx.quadraticCurveTo(...bend,...edge[i+1]));
});
if(shadow)continue;
ctx.strokeStyle=outline;ctx.lineWidth=.85;ctx.stroke();
for(const end of fingers)line([wrist,end],shade,.85);
ctx.beginPath();ctx.moveTo(...root);
ctx.quadraticCurveTo(...arm,...elbow);
ctx.quadraticCurveTo(...forearm,...wrist);
ctx.strokeStyle=shade;ctx.lineWidth=2.4;ctx.stroke();
}
// A single band of light follows the tail through its ripple.
const upper=[],lower=[],ridge=[];
for(let i=0;i<=12;i++){
const t=i/12,x=-11-32*t;
const sway=Math.sin(tailPhase-2.4*t)*(inWater?6:2.5);
const follow=Math.sin(petDragonPhase-2.4*t)*5*flightBeat;
const y=t*t*(sway+follow)-Math.sin(Math.PI*t)*viewY(2,0);
const radius=4.9*(1-t)**1.18;
upper.push([x,y-radius]);lower.push([x,y+radius]);
ridge.push([x,y-radius*viewY(.55,0)]);
}
poly(lower.concat(upper.slice().reverse()),shade);
if(!shadow)poly(upper.concat(ridge.slice().reverse()),violet);
const [tx,ty]=ridge[12],midY=(ty+ridge[10][1])*.5;
poly([ridge[10],[tx+3,midY-2.2],[tx-1,ty],[tx+3,midY+2.2]],shade);
// Rounded feet tuck against the flanks in flight.
for(const side of [-1,1])for(const x of [-10,7]){
const paddle=inWater?Math.sin(petDragonPhase+side+(x<0?1.5:0))*3:0;
const footX=x-1.5-tuck+paddle,footY=side*(10-tuck*3.5);
oval(x,side*5,4,3.5-tuck,shade);
poly([[x-2,side*4],[x+2,side*5],[footX+2,footY],[footX-2,footY]],shade);
oval(footX,footY,2.6,1.65,shade);
if(!shadow)oval(footX+.5,footY-.35,1.8,.85,violet);
}
oval(-2,viewY(.6,0),16,7+breath,shade);
oval(-2,viewY(-.6,0),15.5,6+breath,violet);
if(!shadow){
if(overhead<1){
ctx.save();ctx.globalAlpha*=1-overhead;
shape(light,()=>{ctx.moveTo(-6,4);ctx.quadraticCurveTo(6,6,14,0);ctx.quadraticCurveTo(8,11,-6,4);});
ctx.restore();
}
for(const [x,y] of [[-12,0],[-9,1.5],[-6,0]])line([[x-1.2,y],[x,y+.9],[x+1.2,y]],light,.8);
}
// The far horn passes behind the skull as the view turns overhead.
const horn=(x,y,tip)=>{
const side=Math.sign(tip[1]-y);
shape(cream,()=>{
ctx.moveTo(x+side*2,y);
ctx.quadraticCurveTo(x-1+side,y+side*4,...tip);
ctx.quadraticCurveTo(x-1-side,y+side*4,x-side*2,y);
});
};
horn(viewY(18,12),viewY(-6,5),[viewY(13,6),viewY(-12,11)]);
// Taper the brow into the nose, widening both cheeks in dorsal view.
const skull=(back,upper,lower)=>[
[7,back],[12,upper],[17,upper+.4],[21,-3.4],[25,-2.8],[27,-1.4],
[26.5,1.6],[24,2.6],[19,lower],[13,lower+.3],[8,3]
];
poly(skull(viewY(-4,-3),viewY(-8,-6),viewY(4,6)),shade);
poly(skull(viewY(-3,-2),viewY(-7.5,-5.5),viewY(2.6,5)),violet);
horn(12,viewY(-6,-4),[6,viewY(-13,-10)]);
if(!shadow){
const eye=(y,side)=>{
const ridge=points=>points.map(([x,d])=>[x,y+side*d]);
poly(ridge([[10,1],[15,1.8],[21,.2],[17,-1.6],[13,-1.7]]),shade);
poly(ridge([[13,.9],[17,1.7],[21,.2],[17,.8]]),light);
if(blink)line(ridge([[15,.5],[18,0],[20,.2]]),outline,.8);
else{
poly(ridge([[14.5,.7],[17,1],[20.5,.2],[18,-1.4],[16,-1]]),outline);
poly(ridge([[15.6,.5],[17,.65],[19.6,.1],[18,-.9],[16.6,-.6]]),'#ffbf52');
oval(17.8,y,.38,.9,'#281e40');
}
line([[23.7,side*1.1],[25,side*1.6]],outline,.75);
};
eye(viewY(-3.5,-3),-1);
if(overhead>.6){
ctx.save();ctx.translate(19,3);ctx.scale(1,Math.min(1,(overhead-.6)/.25));ctx.translate(-19,-3);
eye(3,1);ctx.restore();
}
poly([[19,viewY(-2.8,0)],[22,viewY(-3,-.65)],[23.5,-.55],[22,viewY(-2,.65)]],light);
if(overhead<1){
ctx.save();ctx.globalAlpha*=1-overhead;
poly([[16,.7],[26,1],[24,2.2],[19,2.8]],light);
poly([[21,1],[22.5,1],[21.4,3]],cream);
// The dorsal view hides the jaw. Keep the fire origin fixed at the nose.
line([[15,0],[19,1],[26,1]],outline,.75);
ctx.restore();
}
drawPetDragonFire();
}
if(shadow)ctx.fill();
}
function drawPetDragon(){
const flight=dragonFlight,x=flight?player.x:petDragonPosition.x,y=flight?player.y:petDragonPosition.y;
const pose=petDragonPose(),inWater=pose.water,height=(flight?flight.altitude:0)-pose.bob,heading=flight?flight.heading:0;
drawPetDragonSwimWake();
if(inWater&&flight.waterEntryAge<650){const t=flight.waterEntryAge/650;ctx.save();ctx.globalAlpha=(1-t)*.65;ctx.strokeStyle='#e0f6ea';ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(x,y,12+t*16,5+t*6,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
ctx.save();ctx.translate(x+height*.2,y+5);ctx.scale(1,.65);ctx.rotate(heading);
if(Math.cos(heading)<0)ctx.scale(1,-1);
ctx.fillStyle=inWater?'#377c8a44':'#315b4844';drawPetDragonBody(pose,inWater,true);ctx.restore();
const shake=petDragonWet&&petDragonWet.elapsed>=800&&petDragonWet.elapsed<2000?Math.sin((petDragonWet.elapsed-800)*.045)*.12:0;
ctx.save();ctx.translate(x+shake*12,y-height);ctx.rotate(heading+shake);
// Mirror the left-facing view so the horns and face remain upright.
if(Math.cos(heading)<0)ctx.scale(1,-1);
drawPetDragonBody(pose,inWater);
drawPetDragonWater();
if(inWater){ctx.globalAlpha=.5;ctx.strokeStyle='#d3efe3';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(0,2*(1-pose.overhead),21,7,0,0,Math.PI*(1+pose.overhead));ctx.stroke();ctx.globalAlpha=1;}ctx.restore();
if(flight){
// Foreshorten the rider when flying north so the snout stays visible.
const north=Math.max(0,-Math.sin(heading))**2;
ctx.save();ctx.translate(x,y-height-4+9*north);ctx.scale(1,1-.13*north);
character(0,0,false,0,false);if(inWater)directionalSwimGear(0,-15);
ctx.restore();
}
else{
const behind=Math.abs(player.x-x)<34&&player.y<y&&player.y>y-44;
ctx.fillStyle='#f7e3ad';ctx.font='700 8px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText('PET DRAGON',x,behind?y+29:y-34);
}
}
$('#mapDragonMount').onclick=mountPetDragon;$('#mapDragonLand').onclick=landPetDragon;$('#mapDragonHome').onclick=returnPetDragonHome;
// Keep Loch Ness encounters disabled; other sea mounts and the pet dragon remain available.
const LOCH_NESS_ENABLED=false;
// Rare sightings are timed in active play, never rerolled every frame.
let lochDragon=null,nextLochDragon=30000+Math.random()*30000,dragonLatchCooldown=0;
function clearLochDragon(){lochDragon=null;nextLochDragon=30000+Math.random()*30000;dragonLatchCooldown=0;}
function advanceLochDragon(dt){
if(!LOCH_NESS_ENABLED){lochDragon=null;return;}
if(dt<=0||document.querySelector('dialog[open]'))return;
dragonLatchCooldown=Math.max(0,dragonLatchCooldown-dt);
if(lochDragon){
lochDragon.age+=dt;
if(lochDragon.age>=lochDragon.duration){lochDragon=null;return;}
const step=.018*dt,x=lochDragon.x+Math.cos(lochDragon.heading)*step,y=lochDragon.y+Math.sin(lochDragon.heading)*step;
if(sharkWater(x,y)&&sharkWater(x+Math.cos(lochDragon.heading)*25,y+Math.sin(lochDragon.heading)*25)){
lochDragon.x=x;lochDragon.y=y;
}else lochDragon.heading+=Math.min(dt*.001,Math.PI/2);
return;
}
if(sharkRide||voyage||diveAnimation||shoreClimb)return;
nextLochDragon-=dt;if(nextLochDragon>0)return;
nextLochDragon=30000+Math.random()*30000;
if(Math.random()>.7)return;
for(let attempt=0;attempt<24;attempt++){
const angle=Math.random()*Math.PI*2,distance=70+Math.random()*65;
const x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance,heading=angle+Math.PI/2;
// The whole silhouette and its short route must fit in open water.
if(![-30,0,30,55].every(d=>sharkWater(x+Math.cos(heading)*d,y+Math.sin(heading)*d)))continue;
lochDragon={x,y,heading,age:0,duration:18000};break;
}
}
function latchLochDragon(){
if(!LOCH_NESS_ENABLED||!hasSwimPower()||!lochDragon||!swimming||boating||voyage||diveAnimation||shoreClimb||sharkRide||dragonLatchCooldown>0||document.querySelector('dialog[open]'))return;
if(lochDragon.age<500||lochDragon.duration-lochDragon.age<700||Math.hypot(lochDragon.x-player.x,lochDragon.y-player.y)>22)return;
sharkRide={kind:'dragon',x:player.x,y:player.y,heading:lochDragon.heading,distance:0,phase:0,diveElapsed:0,surfaceWake:[],surfaceDistance:0};
lochDragon=null;sharkWake=[];closeMapPanel();keys.clear();updateWaterControls();
}
function drawLochDragonBody(x,y,heading,phase=0,surface=1,ridden=false){
ctx.save();ctx.translate(x,y);ctx.rotate(heading);
// A traveling wave passes from neck to tail rather than bobbing the whole body.
const wave=along=>Math.sin(phase+along*.085)*2.8;
ctx.globalAlpha=surface*.28;ctx.strokeStyle='#c7e5d6';ctx.lineWidth=.6;
ctx.beginPath();ctx.moveTo(-32,-3);ctx.quadraticCurveTo(-24,-5,-19,-2);ctx.moveTo(-32,3);ctx.quadraticCurveTo(-24,5,-19,2);ctx.stroke();
// The connecting body stays underwater, leaving two separate humps above it.
ctx.globalAlpha=surface*.18;
ctx.strokeStyle='#3c7867';ctx.lineWidth=7;ctx.beginPath();
ctx.moveTo(-32,wave(-32));ctx.bezierCurveTo(-22,wave(-22),-9,wave(-9),3,wave(3));ctx.quadraticCurveTo(12,wave(12),17,wave(17));ctx.stroke();
ctx.globalAlpha=surface*(ridden?1:.85);
polygon([[-24,wave(-24)],[-36,wave(-36)-1],[-31,wave(-31)+2],[-23,wave(-23)+2]],'#477e68');
for(const [center,width,height] of [[-16,7,10],[2,8,12]]){
const sway=wave(center);
ctx.fillStyle='#52866b';ctx.beginPath();ctx.moveTo(center-width,sway+1);
ctx.bezierCurveTo(center-width,sway-height,center+width-2,sway-height,center+width,sway+1);
ctx.quadraticCurveTo(center,sway+3,center-width,sway+1);ctx.fill();
ctx.strokeStyle='#8bb08a';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(center-width+2,sway-2);ctx.quadraticCurveTo(center-1,sway-height+1,center+width-3,sway-3);ctx.stroke();
ctx.globalAlpha=surface*.35;ctx.strokeStyle='#cae8d8';ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(center,sway+2,width+2,1.7,0,0,Math.PI);ctx.stroke();ctx.globalAlpha=surface*(ridden?1:.85);
}
// A smooth S-neck and rounded, hornless head look along the travel axis.
const neck=wave(22)*.65;
ctx.strokeStyle='#5d9274';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(13,wave(13)+1);
ctx.bezierCurveTo(25,neck+3,20,neck-11,29,neck-12);ctx.stroke();
ellipse(31,neck-12,5,3.3,'#6d9f7d');rect(33,neck-13,7,3,'#6d9f7d');
ellipse(33,neck-13,1,1,'#183d35');rect(38,neck-13,1,1,'#315b48');rect(35,neck-10,5,1,'#416d55');
ctx.restore();
}
function drawLochDragon(){
if(!LOCH_NESS_ENABLED||!lochDragon)return;
const surface=Math.max(0,Math.min(1,lochDragon.age/900,(lochDragon.duration-lochDragon.age)/1600));
drawLochDragonBody(lochDragon.x,lochDragon.y,lochDragon.heading,lochDragon.age*.002,surface);
}
let blueMarlins=[],nextBlueMarlin=7000+Math.random()*7000,marlinLatchCooldown=0;
function clearBlueMarlin(){blueMarlins=[];nextBlueMarlin=7000+Math.random()*7000;marlinLatchCooldown=0;}
function advanceBlueMarlin(dt){
if(dt<=0)return;
marlinLatchCooldown=Math.max(0,marlinLatchCooldown-dt);
if(!swimming){blueMarlins=[];return;}
if(diveAnimation||shoreClimb||shoreRecovery||sharkRide?.landing)return;
blueMarlins=blueMarlins.filter(f=>{
f.age+=dt;
advanceSeaFishCruise(f,dt,.028,'marlin');
return f.age<f.duration&&(!f.escapeDive||f.escapeDive.elapsed<f.escapeDive.duration)&&Math.hypot(f.x-player.x,f.y-player.y)<220;
});
nextBlueMarlin-=dt;if(nextBlueMarlin>0||blueMarlins.length>=2)return;
nextBlueMarlin=10000+Math.random()*10000;
for(let attempt=0;attempt<20;attempt++){
const angle=Math.random()*Math.PI*2,distance=55+Math.random()*45,heading=angle+Math.PI/2;
const x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
if(![0,16].every(d=>seaFishPoseClear(x+Math.cos(heading)*d,y+Math.sin(heading)*d,heading,'marlin')))continue;
blueMarlins.push({x,y,heading,age:0,duration:20000});break;
}
}
function latchBlueMarlin(){
if(!hasSwimPower())return;
if(!swimming||boating||voyage||diveAnimation||shoreClimb||shoreRecovery||sharkRide||marlinLatchCooldown>0||document.querySelector('dialog[open]'))return;
const fish=blueMarlins.find(f=>!f.escapeDive&&f.age>=300&&f.duration-f.age>500&&Math.hypot(f.x-player.x,f.y-player.y)<=22);
if(!fish)return;
sharkRide={kind:'marlin',x:player.x,y:player.y,heading:fish.heading,wake:fish.wake||[],distance:0,phase:fish.phase||0,diveElapsed:0,surfaceWake:[],surfaceDistance:0};
blueMarlins=blueMarlins.filter(f=>f!==fish);sharkWake=[];faceMovement(Math.cos(fish.heading),Math.sin(fish.heading));
closeMapPanel();keys.clear();updateWaterControls();
}
// One water-plane model for sharks and marlins. Height always projects screen-up.
function seaFishPoint(x,y,heading,along,across,height=0){
return {x:x+Math.cos(heading)*along-Math.sin(heading)*across,y:y+Math.sin(heading)*along+Math.cos(heading)*across-height};
}
function seaFishBend(along,phase){
const t=Math.max(0,Math.min(1,(14-along)/46));
return Math.sin(phase-t*2.8)*t*t*4.4;
}
function seaFishHull(x,y,heading,kind='shark'){
// Two pixels beyond the silhouette allow close passes without fin or bill contact.
const front=kind==='marlin'?44:27;
return [[front,0],[21,-7],[7,-9],[-10,-17],[-15,-7],[-39,-19],[-39,19],[-15,7],[-10,17],[7,9],[21,7]].map(([u,v])=>{
const p=seaFishPoint(x,y,heading,u,v);return [p.x,p.y];
});
}
function seaFishBoatObstacles(){return boatObstacles('seaFish');}
function seaFishPoseClear(x,y,heading,kind='shark'){
const hull=seaFishHull(x,y,heading,kind);
if(hull.some(([px,py])=>px<WORLD.left+2||py<2||px>WORLD.right-2||py>WORLD.height-2))return false;
if(islandPolys.some(poly=>boatPolygonsOverlap(hull,poly)))return false;
const timber=[...activePiers(),...activeSharkBridges()];
if(timber.some(b=>boatPolygonsOverlap(hull,[[b.x-2,b.y-2],[b.x+b.w+2,b.y-2],[b.x+b.w+2,b.y+b.h+2],[b.x-2,b.y+b.h+2]])))return false;
return !seaFishBoatObstacles().some(poly=>boatPolygonsOverlap(hull,poly));
}
function seaFishRouteRoom(fish,speed,turn,kind){
let x=fish.x,y=fish.y,heading=fish.heading;
// Predict the whole moving silhouette through a turn, rather than only its nose.
for(let elapsed=100;elapsed<=1600;elapsed+=100){
heading+=turn*SHARK_TURN_RATE*.1;
x+=Math.cos(heading)*speed*100;y+=Math.sin(heading)*speed*100;
if(!seaFishPoseClear(x,y,heading,kind))return elapsed-100;
}
return 1600;
}
function startSeaFishEscapeDive(fish,kind){
if(fish.escapeDive)return;
const rise=kind==='marlin'?2400:2000,fall=kind==='marlin'?3200:2600;
const t=Math.max(0,Math.min(1,fish.age/rise,(fish.duration-fish.age)/fall));
fish.escapeDive={elapsed:0,duration:fall,depth:1-t*t*(3-2*t),resurfacing:fish.age<rise};
}
function advanceSeaFishCruise(fish,dt,speed,kind='shark'){
fish.heading??=Math.atan2(fish.vy,fish.vx);
if(fish.escapeDive)fish.escapeDive.elapsed+=dt;
advanceSeaFishSwim(fish,dt,0);
fish.avoidFor=Math.max(0,(fish.avoidFor||0)-dt);
const forwardRoom=seaFishRouteRoom(fish,speed,0,kind);
if(fish.avoidTurn&&fish.avoidFor===0&&forwardRoom===1600)fish.avoidTurn=0;
if(forwardRoom<1600||fish.avoidTurn){
const left=seaFishRouteRoom(fish,speed,-1,kind),right=seaFishRouteRoom(fish,speed,1,kind);
// No usable arc ahead: submerge before the animal is pinned against an object.
if(forwardRoom<1000&&Math.max(left,right)<500)startSeaFishEscapeDive(fish,kind);
const preferred=fish.avoidTurn||1,preferredRoom=preferred>0?right:left,otherRoom=preferred>0?left:right;
if(!fish.avoidTurn||otherRoom>preferredRoom){
fish.avoidTurn=right===left?preferred:right>left?1:-1;fish.avoidFor=650;
}
}
for(let remaining=dt;remaining>0;){
const elapsed=Math.min(16,remaining),step=speed*elapsed;remaining-=elapsed;
const heading=fish.heading+(fish.avoidTurn||0)*SHARK_TURN_RATE*elapsed/1000;
const x=fish.x+Math.cos(heading)*step,y=fish.y+Math.sin(heading)*step;
// Collision checks remain a final guard; prediction starts the swimming arc early.
if(seaFishPoseClear(x,y,heading,kind)){fish.heading=heading;fish.x=x;fish.y=y;advanceSeaFishSwim(fish,0,step);}
else{
startSeaFishEscapeDive(fish,kind);
if(seaFishPoseClear(fish.x,fish.y,heading,kind))fish.heading=heading;
fish.phase=(fish.phase||0)+elapsed*.003;
}
}
}
function advanceSeaFishSwim(fish,dt,distance){
fish.phase=(fish.phase||0)+distance*.115;
fish.wake=(fish.wake||[]).filter(w=>{w.age+=dt;return w.age<1500;});
fish.wakeDistance=(fish.wakeDistance||0)+distance;
if(distance>0&&fish.wakeDistance>=3){
fish.wakeDistance%=3;
const heading=fish.heading??Math.atan2(fish.vy,fish.vx);
const tail=seaFishPoint(fish.x,fish.y,heading,-28,seaFishBend(-28,fish.phase));
fish.wake.push({...tail,heading,age:0});
}
fish.wake=fish.wake.slice(-56);
}
function drawSeaFishWake(fish,opacity=1){
for(const w of fish.wake||[]){
if(underSharkBridge(w.x,w.y))continue;
const t=w.age/1500,spread=1.5+t*12;
ctx.save();ctx.globalAlpha=opacity*(1-t)*(1-t)*.24;ctx.strokeStyle='#d8f3eb';ctx.lineWidth=.7;
// These points stay in world space: a turn leaves a curved trail behind it.
for(const side of [-1,1]){
const a=seaFishPoint(w.x,w.y,w.heading,-2-t*5,side*spread),b=seaFishPoint(w.x,w.y,w.heading,2,side*(spread*.65));
ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
}ctx.restore();
}
}
function drawSeaFishBody(x,y,heading,phase=0,opacity=1,kind='shark',ridden=false){
const marlin=kind==='marlin',back=marlin?'#387eaa':'#658794',fin=marlin?'#2c5e84':'#416674';
const point=(u,v,z=0)=>{const p=seaFishPoint(x,y,heading,u,v+seaFishBend(u,phase),z);return [p.x,p.y];};
const shape=(points,color)=>polygon(points.map(([u,v,z])=>point(u,v,z||0)),color);
const tailFade=color=>{
if(!ridden)return color;
const tail=seaFishPoint(x,y,heading,-36,0),middle=seaFishPoint(x,y,heading,-3,0);
const gradient=ctx.createLinearGradient(tail.x,tail.y,middle.x,middle.y);
if(!gradient?.addColorStop)return color;
gradient.addColorStop(0,color+'38');gradient.addColorStop(.45,color+'77');gradient.addColorStop(1,color);
return gradient;
};
ctx.save();
// A soft submerged silhouette follows the fish; the light offset never rotates.
ctx.globalAlpha=opacity*.10;
for(const [spread,alpha] of [[1.2,.07],[1,.12]]){
ctx.globalAlpha=opacity*alpha;
const shadow=[];
for(let i=0;i<=20;i++){const u=24-i*2.8,t=i/20,w=Math.sin(Math.PI*t)*7*spread;shadow.push(point(u,-w));}
for(let i=20;i>=0;i--){const u=24-i*2.8,t=i/20,w=Math.sin(Math.PI*t)*7*spread;shadow.push(point(u,w));}
polygon(shadow.map(([px,py])=>[px+3,py+5]),'#244f65');
}
ctx.globalAlpha=opacity*.48;
shape([[7,-3],[-9,-15],[-5,-5],[-13,-3]],fin);
shape([[7,3],[-9,15],[-5,5],[-13,3]],fin);
// A delayed traveling wave grows toward the tail; the head remains steady.
shape([[-22,0],[-37,-(marlin?12:10)],[-33,-2],[-29,0],[-33,2],[-37,marlin?12:8]],tailFade(fin));
const outline=[];
for(let i=0;i<=24;i++){const u=25-i*2,t=i/24;outline.push(point(u,-(.65+Math.sin(Math.PI*t)*6.3)));}
for(let i=24;i>=0;i--){const u=25-i*2,t=i/24;outline.push(point(u,.65+Math.sin(Math.PI*t)*6.3));}
ctx.globalAlpha=opacity*.72;polygon(outline,tailFade(back));
// Screen-space illumination keeps the same side bright through every heading.
ctx.save();ctx.beginPath();outline.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.clip();
ctx.globalAlpha=opacity*.24;ctx.strokeStyle=tailFade('#d4e8e7');ctx.lineWidth=3;ctx.beginPath();
for(let i=0;i<=20;i++){const [px,py]=point(23-i*2.3,0);if(i===0)ctx.moveTo(px-1.5,py-2);else ctx.lineTo(px-1.5,py-2);}ctx.stroke();ctx.restore();
if(marlin){ctx.globalAlpha=opacity*.8;shape([[19,-1],[42,0],[19,1]],'#578da8');}
ctx.globalAlpha=opacity*.45;ctx.strokeStyle=marlin?'#91c6d9':'#355963';ctx.lineWidth=.65;
for(let i=0;i<(marlin?6:5);i++){
const u=(marlin?9:12)-i*2.5,a=point(u,-4),b=point(u,4);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
}
// The dorsal fin is a vertical sail, never a flat triangle spinning underwater.
ctx.globalAlpha=opacity;
const dorsal=[[7,0],[-7,0],[-2,0,marlin?15:12],[2,0,marlin?9:5]].map(([u,v,z])=>point(u,v,z||0));
// Retain a narrow edge in a head-on view.
if(Math.abs(Math.cos(heading))<.12){dorsal[0][0]+=.6;dorsal[1][0]-=.6;}
polygon(dorsal,fin);
ctx.save();ctx.beginPath();dorsal.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.clip();
ctx.globalAlpha=opacity*.38;ctx.strokeStyle='#a1bbc5';ctx.lineWidth=1;
const tip=dorsal[2],left=dorsal.reduce((a,b)=>a[0]<b[0]?a:b);
ctx.beginPath();ctx.moveTo(tip[0]-.4,tip[1]);ctx.lineTo(left[0]-.4,left[1]);ctx.stroke();ctx.restore();
for(const side of [-1,1]){const eye=point(19,side*2.8);ctx.globalAlpha=opacity*.8;ellipse(eye[0],eye[1],.8,.8,'#183e48');}
// Small bow waves attach to the waterline, independently of the raised fin.
ctx.globalAlpha=opacity*.3;ctx.strokeStyle='#d4eee6';ctx.lineWidth=.65;
for(const side of [-1,1]){const a=point(15,side*4),b=point(6,side*8),c=point(-3,side*8);ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...b,...c);ctx.stroke();}
ctx.restore();
}
function drawWildSeaFish(fish,kind){
const marlin=kind==='marlin',rise=marlin?2400:2000,fall=marlin?3200:2600;
const t=Math.max(0,Math.min(1,fish.age/rise,(fish.duration-fish.age)/fall));
const dive=fish.escapeDive,progress=dive?Math.min(1,dive.elapsed/dive.duration):0;
const surface=dive?1-progress*progress*(3-2*progress):t*t*(3-2*t);
const heading=fish.heading??Math.atan2(fish.vy,fish.vx);
drawSeaFishWake(fish,surface*(dive?1-dive.depth:1));
drawSeaMountTransition(fish.x,fish.y,heading,1-surface,dive?false:fish.age<rise,marlin?44:29,
opacity=>drawSeaFishBody(fish.x,fish.y,heading,fish.phase,opacity*(marlin?.75:.8),kind),dive);

}
function drawBlueMarlins(){for(const fish of blueMarlins)drawWildSeaFish(fish,'marlin');}
function clearSharkRide(){sharkRide=null;sharkWake=[];sharkLatchCooldown=0;}
function sharkWater(x,y){return x>WORLD.left+15&&x<WORLD.right-15&&y>15&&y<WORLD.height-15&&!islandPolys.some(p=>inside(x,y,p));}
function latchShark(){
if(!hasSwimPower()||!swimming||boating||voyage||diveAnimation||shoreClimb||sharkRide||sharkLatchCooldown>0||document.querySelector('dialog[open]'))return;
const fin=sharkFins.filter(f=>!f.escapeDive&&f.age>=150&&f.duration-f.age>300&&Math.hypot(f.x-player.x,f.y-player.y)<=SHARK_LATCH_DISTANCE).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
if(!fin)return;
// Stay at the swimmer's position rather than jumping across nearby land.
sharkRide={x:player.x,y:player.y,heading:Math.atan2(fin.vy,fin.vx),wake:fin.wake||[],distance:0,phase:fin.phase||0,diveElapsed:0,surfaceWake:[],surfaceDistance:0};sharkFins=sharkFins.filter(f=>f!==fin);sharkWake=[];
faceMovement(Math.cos(sharkRide.heading),Math.sin(sharkRide.heading));
closeMapPanel();keys.clear();updateWaterControls();
}
function dismountShark(){
if(!sharkRide||sharkRide.landing)return;
const heading=sharkRide.heading,isDragon=sharkRide.kind==='dragon',isMarlin=sharkRide.kind==='marlin';
if(isDragon)dragonLatchCooldown=2500;
if(isMarlin)marlinLatchCooldown=2000;
if(!isDragon&&!isMarlin)sharkFins.push({x:player.x,y:player.y,vx:Math.cos(heading)*.024,vy:Math.sin(heading)*.024,age:2000,duration:7950});
sharkRide=null;sharkWake=[];sharkLatchCooldown=1500;keys.clear();save();updateWaterControls();canvas.focus({preventScroll:true});
}
function activeSharkBridges(){return state.upgrades.includes('bridge')?[...crossings,woodlandBridge]:crossings;}
function underSharkBridge(x,y,padding=0){
return activeSharkBridges().some(b=>x>=b.x-padding&&x<=b.x+b.w+padding&&y>=b.y-padding&&y<=b.y+b.h+padding);
}
function sharkBridgeDepth(ride){
if(!Number.isFinite(ride?.x)||!Number.isFinite(ride?.y))return 0;
let depth=0;
for(const b of activeSharkBridges()){
const distance=Math.hypot(Math.max(b.x-ride.x,0,ride.x-b.x-b.w),Math.max(b.y-ride.y,0,ride.y-b.y-b.h));
const t=Math.max(0,Math.min(1,(distance-24)/48));depth=Math.max(depth,1-t*t*(3-2*t));
}
return depth;
}
function sharkBridgeAhead(heading){
for(let distance=0;distance<=60;distance+=2){
const x=player.x+Math.cos(heading)*distance,y=player.y+Math.sin(heading)*distance;
if(underSharkBridge(x,y,2))return true;
if(islandPolys.some(p=>inside(x,y,p)))return false;
}
return false;
}
function sharkShoreLanding(heading){
// Timber above the water is an underpass, rather than a beach landing.
if(swimmingTimberAt(player.x,player.y)||sharkBridgeAhead(heading))return null;
// Begin near the beach so the rider only travels a short distance to shore.
const dx=Math.cos(heading),dy=Math.sin(heading);
for(let distance=2;distance<=30;distance+=2){
const x=player.x+dx*distance,y=player.y+dy*distance;
const island=islandPolys.findIndex(poly=>inside(x,y,poly));
if(island<0)continue;

// Roll a little way onto the beach, away from the water's edge.
for(let inset=4;inset<=8;inset+=2){
const to={x:x+dx*inset,y:y+dy*inset};
if(!swimmingTimberAt(x,y)&&!swimmingTimberAt(to.x,to.y)&&inside(to.x,to.y,islandPolys[island])&&canWalk(to.x,to.y))return to;
}
return null;
}
return null;
}
function advanceSharkLanding(dt){
const landing=sharkRide.landing;landing.elapsed+=dt;
const t=Math.max(0,Math.min(1,landing.elapsed/landing.duration)),ease=1.5*t-.5*t*t*t;
player.x=landing.from.x+(landing.to.x-landing.from.x)*ease;
player.y=landing.from.y+(landing.to.y-landing.from.y)*ease;
// Carry the shark forward beneath the water as the rider rolls off its back.
const glide=8*ease;
sharkRide.x=landing.from.x+Math.cos(sharkRide.heading)*glide;
sharkRide.y=landing.from.y+Math.sin(sharkRide.heading)*glide;
if(t===1){
const heading=sharkRide.heading;
shoreRecovery={elapsed:Math.max(0,landing.elapsed-landing.duration),heading};
swimming=false;recordIslandArrival();startGoggleToss(landing.from);clearSharkRide();keys.clear();save();advanceShoreRecovery(0);updateWaterControls();
}
}
function advanceSharkRide(dt){
if(!sharkRide||dt<=0)return;
if(sharkRide.landing){advanceSharkLanding(dt);return;}
const previousDepth=sharkDiveDepth();
sharkRide.diveElapsed=(sharkRide.diveElapsed||0)+dt;
advanceSeaFishSwim(sharkRide,dt,0);
sharkRide.surfaceWake=(sharkRide.surfaceWake||[]).filter(w=>{w.age+=dt;return w.age<1100;});
sharkWake=sharkWake.filter(w=>{w.age+=dt;return w.age<900;});
const {dx,dy}=travelInput();
// Integrate turns in small time steps so steering follows a gentle arc.
let remaining=dt;
while(remaining>0){
const elapsed=Math.min(16,remaining),step=SHARK_RIDE_SPEED*elapsed,heading=sharkRide.heading;
const shore=sharkShoreLanding(heading);
if(shore){sharkRide.x=player.x;sharkRide.y=player.y;sharkRide.landing={elapsed:0,from:{x:player.x,y:player.y},to:shore,duration:280};keys.clear();advanceSharkLanding(remaining);return;}
let target=dx||dy?Math.atan2(dy,dx):heading;
const clear=angle=>[step,12,24].every(distance=>sharkWater(player.x+Math.cos(angle)*distance,player.y+Math.sin(angle)*distance));
if(!clear(target)){
const turn=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI].find(angle=>clear(heading+angle));
if(turn!==undefined)target=heading+turn;
}
const difference=Math.atan2(Math.sin(target-heading),Math.cos(target-heading)),limit=SHARK_TURN_RATE*elapsed/1000;
sharkRide.heading+=Math.max(-limit,Math.min(limit,difference));
const x=player.x+Math.cos(sharkRide.heading)*step,y=player.y+Math.sin(sharkRide.heading)*step;
remaining-=elapsed;
// Wait for the turn to clear the shoreline instead of snapping sideways.
if(!sharkWater(x,y))continue;
player.x=x;player.y=y;sharkRide.distance+=step;advanceSeaFishSwim(sharkRide,0,step);
sharkRide.surfaceDistance=(sharkRide.surfaceDistance||0)+step;
if(sharkRide.surfaceDistance>=4){
sharkRide.surfaceDistance%=4;const depth=sharkDiveDepth();
if(depth>0&&depth<1)sharkRide.surfaceWake.push({kind:'body',x:player.x,y:player.y+1,heading:sharkRide.heading,age:0,strength:.35+.65*Math.sin(depth*Math.PI)});
if(depth>.2)sharkRide.surfaceWake.push({kind:'snorkel',x:player.x+(player.facing==='left'?-7:7),y:player.y-17+depth*16,heading:sharkRide.heading,age:0,strength:depth});
}
if(sharkRide.distance>=7){sharkRide.distance-=7;sharkWake.push({x:player.x-Math.cos(sharkRide.heading)*29,y:player.y-Math.sin(sharkRide.heading)*29,heading:sharkRide.heading,age:0});}
}
faceMovement(Math.cos(sharkRide.heading),Math.sin(sharkRide.heading));
sharkRide.x=player.x;sharkRide.y=player.y;sharkWake=sharkWake.slice(-32);
sharkRide.resurfacing=sharkDiveDepth()<previousDepth;
sharkRide.surfaceWake=sharkRide.surfaceWake.slice(-64);
}
function sharkDiveDepth(ride=sharkRide){
if(!ride)return 0;
const phase=(ride.diveElapsed||0)%10000;
const smooth=t=>t*t*(3-2*t);
let periodic=0;
if(phase>=5000&&phase<5800)periodic=smooth((phase-5000)/800);
else if(phase>=5800&&phase<7600)periodic=1;
else if(phase>=7600&&phase<8400)periodic=1-smooth((phase-7600)/800);
return Math.max(periodic,sharkBridgeDepth(ride));
}
function drawSharkSurfaceWake(){
for(const w of sharkRide.surfaceWake||[]){
if(underSharkBridge(w.x,w.y))continue;
const t=w.age/1100,body=w.kind==='body',spread=(body?6:1.3)+t*(body?14:5),length=(body?7:2)+t*(body?19:9);
ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.heading);ctx.globalAlpha=(1-t)*(1-t)*w.strength*(body?.5:.7);
ctx.strokeStyle='#e2f8ee';ctx.lineWidth=body?1:.65;
// Paired spreading trails stay at their world positions as the rider moves on.
ctx.beginPath();ctx.moveTo(-length,-spread);ctx.quadraticCurveTo(-length*.45,-spread*.8,1,-(body?3:.6));
ctx.moveTo(-length,spread);ctx.quadraticCurveTo(-length*.45,spread*.8,1,body?3:.6);ctx.stroke();
if(body){ctx.globalAlpha*=.5;ctx.beginPath();ctx.ellipse(-length*.25,0,spread,spread*.42,0,0,Math.PI*2);ctx.stroke();}
ctx.restore();
}
}
function sharkSegmentOpacity(localX,depth,resurfacing=false){
const position=Math.max(0,Math.min(1,(localX+40)/68)),along=resurfacing?1-position:position;
const visible=Math.max(0,Math.min(1,(1.25-1.5*depth-along)/.25));
return visible*visible*(3-2*visible);
}
function drawSeaFishTransitionWake(x,y,heading,depth,resurfacing,bodyEnd){
if(depth<=0||depth>=1)return;
const strength=Math.sin(Math.PI*depth);
const crossing=1.125-1.5*depth;
const position=Math.max(0,Math.min(1,resurfacing?1-crossing:crossing));
const along=-36+(bodyEnd+36)*position;
const center=seaFishPoint(x,y,heading,along,0);
if(underSharkBridge(center.x,center.y))return;
ctx.save();ctx.translate(center.x,center.y);ctx.rotate(heading);
ctx.strokeStyle='#def6ed';ctx.lineWidth=.7;
// Two small spreading ripples follow the head-to-tail waterline crossing.
for(let ring=0;ring<2;ring++){
const spread=2+Math.sin(Math.PI*position)*4+ring*2;
ctx.globalAlpha=strength*(ring?.13:.32);
ctx.beginPath();ctx.ellipse(-ring*2,0,2+ring*1.7,spread,0,.2,Math.PI-.2);
ctx.moveTo(-ring*2-(2+ring*1.7)*Math.cos(.2),-spread*Math.sin(.2));
ctx.ellipse(-ring*2,0,2+ring*1.7,spread,0,Math.PI+.2,Math.PI*2-.2);ctx.stroke();
}
ctx.restore();
}
function drawSeaMountTransition(x,y,heading,depth,resurfacing,bodyEnd,drawBody,visibilityCap=null){
ctx.save();
if(depth<=0&&!visibilityCap)drawBody(1);
else if(depth<1){
// Sweep along the animal's heading so both ends follow every turn.
for(let left=-40;left<bodyEnd;left+=3){
const localX=bodyEnd===29?left+1.5:(left+41.5)/(bodyEnd+39)*68-40;
let opacity=sharkSegmentOpacity(localX,depth,resurfacing);
if(visibilityCap)opacity=Math.min(opacity,sharkSegmentOpacity(localX,visibilityCap.depth,visibilityCap.resurfacing));
if(opacity<=0)continue;
ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.beginPath();ctx.rect(left,-48,3,96);ctx.clip();ctx.rotate(-heading);ctx.translate(-x,-y);drawBody(opacity);ctx.restore();
}
}
ctx.restore();
drawSeaFishTransitionWake(x,y,heading,depth,resurfacing,bodyEnd);
}
// Project the grip and knees onto the mount. The upper body follows the tail beat
// with a small delay, settling back onto the snorkel wake as the rider submerges.
function seaRiderPose(ride,depth){
const phase=(ride.phase||0)*(ride.kind==='dragon'?.5:1),h=ride.heading;
const c=Math.cos(h),s=Math.sin(h),beat=Math.sin(phase-.7)*(1-depth);
const project=(along,across,z)=>{
const p=seaFishPoint(0,0,h,along,across+seaFishBend(along,phase),z);
return [p.x,p.y];
};
const hip=project(0,0,5.4),dx=(c*(2.45+beat*.55)-s*beat*1.4)*(1-depth);
const head=[hip[0]*(1-depth)+dx,-19+s*1.65*(1-depth)+beat*.8];
const limbs=[-1,1].map(sign=>({
sign,knee:project(3,sign*5.2,3),foot:project(-1.8,sign*6.5,.25),
shoulder:[hip[0]+dx*.52-s*sign*3.45,hip[1]-6+c*sign*1.1+beat*.45],
elbow:project(2,sign*5.5,7+beat),hand:project(5.6,sign*3.4,4.2)
}));
if(c<0)limbs.reverse();
return {ride,hip,head,limbs,beat};
}
function drawSeaRider(x,y,colors,pose){
const {hip,head,limbs,beat}=pose,facing=player.facing,side=facing==='left'||facing==='right';
ctx.save();ctx.translate(x,y);
characterEllipse(...hip,5.6,2.2,'#193d5255');
for(const [i,l] of limbs.entries()){
if(!i&&side)continue; // The fish hides the opposite shin.
characterLimb([hip,l.knee,l.foot],i?'#49656a':'#354d52',2.85);
characterLimb([hip,l.knee],'#638189',3.25);
characterShoe(...l.foot,side?(facing==='left'?-1:1):0);
}
const arm=i=>{const l=limbs[i];characterArm(l.shoulder,l.elbow,l.hand,colors,!i);};
if(side||facing==='up')arm(0);
if(facing==='up')arm(1);
ctx.save();ctx.translate(...hip);ctx.rotate(Math.atan2(head[0]-hip[0],hip[1]-head[1]));
ctx.scale(facing==='left'?-1:1,(hip[1]-head[1])/13);ctx.translate(0,2.6);
characterShirt(colors,side,facing==='up');ctx.restore();
if(facing==='down')arm(0);
if(facing!=='up')arm(1);
characterHead(...head,colors.hair,'#f2c992',facing,colors.longHair,beat-1);
ctx.restore();
}
function drawSharkRide(){
// Every sea mount uses the same dive, wake, rider, and landing animation.
const drawBody=(phase,opacity)=>{
if(sharkRide.kind==='dragon')drawLochDragonBody(sharkRide.x,sharkRide.y,sharkRide.heading,phase*.5,opacity,true);
else drawSeaFishBody(sharkRide.x,sharkRide.y,sharkRide.heading,phase,opacity,sharkRide.kind,true);
};
const bodyEnd=sharkRide.kind==='dragon'||sharkRide.kind==='marlin'?44:29;
const submerge=sharkDiveDepth(),landing=sharkRide.landing,depth=Math.max(submerge,landing?Math.min(1,landing.elapsed/Math.min(400,landing.duration)):0);
// Reverse the visibility sweep on ascent so the head leads in both directions.
const cycle=(sharkRide.diveElapsed||0)%10000;
const resurfacing=!landing&&(sharkRide.resurfacing||(cycle>=7600&&cycle<8400&&sharkBridgeDepth(sharkRide)<submerge+1e-9));
drawSeaFishWake(sharkRide,1-submerge);
drawSeaMountTransition(sharkRide.x,sharkRide.y,sharkRide.heading,depth,resurfacing,bodyEnd,opacity=>drawBody(sharkRide.phase,opacity));
drawSharkSurfaceWake();
if(landing){
drawFastShoreTumble(landing,sharkRide.heading);
}else{
const pose=seaRiderPose(sharkRide,submerge),y=player.y+submerge*16;
const gx=player.x+pose.head[0],gy=y+pose.head[1];
if(submerge<1){
ctx.save();ctx.globalAlpha=1-submerge;character(player.x,y,false,0,false,pose);
directionalSwimGear(gx,gy,false);ctx.restore();
}
// The breathing tube stays at the surface, hidden by the timber when underneath.
if(!underSharkBridge(player.x,player.y,2)){
const side=player.facing==='left'?-1:1;
swimSnorkel(gx,gy,side);
if(submerge>0){const ripple=2.4+Math.sin((sharkRide.diveElapsed||0)*.012)*.4;ctx.save();ctx.globalAlpha=submerge*.65;ctx.strokeStyle='#e2f8ee';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(gx+side*7,gy+2,ripple,ripple*.4,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
}
}
}
function advanceSharkFins(dt){
if(!swimming){sharkFins=[];nextSharkFin=800+Math.random()*1400;return;}
if(diveAnimation||sharkRide?.landing||dt<=0)return;
sharkLatchCooldown=Math.max(0,sharkLatchCooldown-dt);
sharkFins=sharkFins.filter(fin=>{
fin.age+=dt;
const speed=Math.hypot(fin.vx,fin.vy);
advanceSeaFishCruise(fin,dt,speed);
fin.vx=Math.cos(fin.heading)*speed;fin.vy=Math.sin(fin.heading)*speed;
return fin.age<fin.duration&&(!fin.escapeDive||fin.escapeDive.elapsed<fin.escapeDive.duration)&&Math.hypot(fin.x-player.x,fin.y-player.y)<190&&sharkWater(fin.x,fin.y);
});
nextSharkFin-=dt;if(nextSharkFin>0)return;
nextSharkFin=1800+Math.random()*3000;
if(sharkFins.length+(sharkRide?1:0)>=3)return;
for(let attempt=0;attempt<16;attempt++){
const angle=Math.random()*Math.PI*2,distance=45+Math.random()*70,x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
if(x<WORLD.left+15||x>WORLD.right-15||y<15||y>WORLD.height-15||islandPolys.some(p=>inside(x,y,p)))continue;
const heading=angle+Math.PI/2+(Math.random()-.5)*.7,speed=.012+Math.random()*.012;
if(![0,16].every(d=>seaFishPoseClear(x+Math.cos(heading)*d,y+Math.sin(heading)*d,heading)))continue;
sharkFins.push({x,y,vx:Math.cos(heading)*speed,vy:Math.sin(heading)*speed,age:0,duration:6650+Math.random()*2000});break;
}
}
function drawSharkFins(){
if(!swimming)return;
for(const fin of sharkFins)drawWildSeaFish(fin,'shark');
}

function formatRideTime(ms){const seconds=Math.ceil(Math.max(0,ms)/1000);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
function vesselHasPower(){return activeVessel==='ferry'?state.ferryRemaining>0:currentProfile().fuel[activeVessel]>0;}
function stopBoatPropulsion(){boatMotion.sternSlide=0;boatMotion.velocity=0;boatMotion.turnRate=0;boatMotion.throttle=0;boatMotion.power=0;boatMotion.movingFor=0;boatMotion.engineStage='off';}
function warnIfBoatEmpty(){if(activeVessel!=='ferry'&&!vesselHasPower())toast('Out of gas!');}
function applyReserveGas(){
if(activeVessel==='ferry')return;
const profile=currentProfile(),amount=Math.min(100-profile.fuel[activeVessel],profile.reserveGas);
profile.fuel[activeVessel]+=amount;profile.reserveGas-=amount;
}
function returnExpiredFerry(){
if(state.ferryRemaining>0||boating&&activeVessel==='ferry')return;
ferryPosition=ferryBerth(dock);ferryHeading=Math.PI/2;
if(activeVessel==='ferry'){
boatPosition={...ferryPosition};boatMotion.heading=ferryHeading;boatAnchor=null;
if(state.parkedBoat?.vessel==='ferry')state.parkedBoat=null;
if(state.beachAnchor?.vessel==='ferry')state.beachAnchor=null;
}
state.ferryAboard=false;delete state.ferryPose;
}
let ferrySaveClock=0,boatFuelSaveClock=0;
function advanceFerryRide(dt){
if(snow||ferryCrossing||dt<=0||fishingActive||document.querySelector('dialog[open]')||state.ferryRemaining<=0)return;
state.ferryRemaining=Math.max(0,state.ferryRemaining-dt);
ferrySaveClock+=dt;
if(state.ferryRemaining===0){
if(boating&&activeVessel==='ferry'){stopBoatPropulsion();toast('Your ferry ride has ended. Exit the ferry so it can return to its dock.');}
else if(!beachTransfer)returnExpiredFerry();
save();ferrySaveClock=0;
}else if(ferrySaveClock>=1000){save();ferrySaveClock=0;}
}
function totalCatches(){return Object.values(state.catches).reduce((a,b)=>a+b,0);}
function sponsored(){return totalCatches()>=5;}
function checkSponsorship(){
if(!sponsored()||state.sponsorshipAnnounced)return;
state.sponsorshipAnnounced=true;save();$('#sponsorName').textContent=FISHING_SPONSOR;$('#sponsorship').showModal();chime();
}
// Jet ski: permanent explorer gear, with jet propulsion and fixed neutral pitch.
function updateJetskiUI(){
$('#buyJetski').textContent=state.jetski?'Jet ski owned ✓':'Buy jet ski · 150 ◆';
$('#buyJetski').disabled=state.jetski||state.crystals<JETSKI_COST;
}
function buyJetski(){
if(state.jetski)return;
if(state.crystals<JETSKI_COST){toast('A jet ski costs 150 crystals. Find its dock on Crystal Cavern island.');return;}
state.crystals-=JETSKI_COST;state.jetski=true;currentProfile().jetski=true;update();chime();toast('Jet ski ready! Launch from its dock on Crystal Cavern island.');
}
function useJetskiDock(){if(!state.jetski){buyJetski();return;}launchJetski();}
function launchJetski(){
if(!state.jetski||boatUnavailable('jetski')||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame||surfSession||beachTransfer||shoreRecovery||voyage||boating)return;
if(Math.hypot(player.x-JETSKI_DOCK.x,player.y-JETSKI_DOCK.y)>42)return;
stopFishing();parkCurrentVessel();state.beachAnchor=null;state.boatIsland=null;state.parkedBoat=null;
activeVessel='jetski';swimming=false;diveAnimation=null;shoreClimb=null;timberStep=null;resetBoatMotion();
const berth=dockedBoatPose(JETSKI_DOCK,'jetski');boatPosition={...berth};boatMotion.heading=berth.heading;parkCurrentVessel();player.x=berth.x;player.y=berth.y;boating=true;
startBoatEngines();closeMapPanel();keys.clear();save();updateFishing();updateWaterControls();canvas.focus({preventScroll:true});
warnIfBoatEmpty();
}
function jetskiSurfaceBounce(motion){
if(motion.waveHeight>0)return 0;
const speed=Math.min(1,Math.abs(motion.velocity)/boatTopSpeed(0,'jetski'));
return (1-Math.cos(motion.bouncePhase||0))*1.1*speed**1.5;
}
function jetskiArt(x,y,rebuilding=false){
if(!rebuilding&&boatUnderConstruction('jetski'))return;
const burning=boatExplosions.get('jetski');if(burning){x=burning.x;y=burning.y;}
const active=boating&&activeVessel==='jetski',heading=burning?.heading??vesselPose('jetski')[2],roll=active?boatMotion.roll||0:0;
if(activeVessel==='jetski')drawBoatWake();
drawBoatShadow(x,y,heading,'jetski');
if(!rebuilding&&!burning)drawIdleBoatSplash(x,y,heading,'jetski');drawBoatBowWake(x,y,heading,'jetski');drawBoatTrimSpray(x,y,heading,'jetski');drawBoatWaveSplashes('jetski');
if(active&&!burning)y-=(boatMotion.waveHeight||0)+jetskiSurfaceBounce(boatMotion);
if(boatBuildPart(rebuilding,'deck')){
const nozzle=jetskiNozzlePose(x,y,heading,active?boatMotion.steering:0,roll);
const exposure=active?Math.min(1,Math.abs(boatMotion.velocity)/boatTopSpeed(0,'jetski')+(boatMotion.waveHeight||0)/4):0;
ctx.save();ctx.globalAlpha*=.18+.62*exposure;ctx.translate(nozzle.x,nozzle.y-nozzle.height);ctx.rotate(nozzle.angle);
polygon([[-3,-1.3],[0,-.85],[0,.85],[-3,1.3]],boatBuildColor(rebuilding,'#48616a'));
characterLimb([[0,-.85],[0,.85]],'#344f56',.75);
ctx.restore();
}
beginBoatWavePose(x,y,heading,'jetski');beginBoatHull(x,y,heading,'jetski',roll,rebuilding);
polygon([[-14,-4],[1,-5],[12,-3],[17,0],[12,3],[1,5],[-14,4]],boatBuildColor(rebuilding,'#f0bd46'));
if(boatBuildPart(rebuilding,'deck')===2){
// Ribbed footwells either side of the two-tone saddle.
for(const side of [-1,1]){
characterLimb([[-12,side*4],[-1,side*4.9]],'#344e5a',2.4);
for(let a=-11;a<0;a+=2)characterLimb([[a,side*3.8],[a+.5,side*4.9]],'#829599',.6);
}
polygon([[-13,-3],[-7,-3],[4,-1.6],[4,1.6],[-7,3],[-13,3]],'#192f43');
polygon([[-11,-2],[-7,-2.5],[2,-1],[2,1],[-7,2.5],[-11,2]],'#466d7e');
rect(-10,-2,2,4,'#ff7039');
characterLimb([[-13,-2],[-14,0],[-13,2]],'#f9f5cd',1);
}
ctx.restore();
const riderX=x-Math.cos(heading)*5,riderY=y-Math.sin(heading)*5-2;
const hood=()=>drawJetskiHood(x,y,heading,roll,rebuilding);
if(Math.sin(heading)<0)hood();
if(active&&!fishingActive)drawSeatedBoatRider(riderX,riderY,heading,roll,boatMotion,'jetski');
else drawJetskiHandlebars(riderX,riderY,heading,roll,0,boatBuildPart(rebuilding,'wheel'));
if(Math.sin(heading)>=0)hood();
ctx.restore();
}

function qualifiesForSpeedboat(progress){return Math.max(Number(progress?.crystals)||0,Number(progress?.earnedCrystals)||0)>=SPEEDBOAT_UNLOCK_CRYSTALS;}
function speedboatUnlocked(){return state.speedboat===true||currentProfile().speedboat===true||qualifiesForSpeedboat(state);}
function updateSpeedboatUI(){
const unlocked=speedboatUnlocked(),newUnlock=unlocked&&!state.speedboat&&!currentProfile().speedboat;
if(unlocked){state.speedboat=true;currentProfile().speedboat=true;}
if(newUnlock)toast('100-crystal milestone! Your speedboat dock is open — triple outboards and 25% more speed!');
}
function outboardOffsets(vessel,spacing){return ['jetski','tow','board'].includes(vessel)?[0]:vessel==='speedboat'?[-spacing,0,spacing]:[-spacing,spacing];}
function vesselPose(vessel){
if(vessel===activeVessel)return [boatPosition.x,boatPosition.y,boatMotion.heading];
const position=vessel==='jetski'?jetskiPosition:vessel==='ferry'?ferryPosition:vessel==='speedboat'?speedboatPosition:fishingBoatPosition;
return [position.x,position.y,vessel==='jetski'?jetskiHeading:vessel==='ferry'?ferryHeading:vessel==='speedboat'?speedboatHeading:fishingBoatHeading];
}
function parkCurrentVessel(){
if(activeVessel==='jetski'){jetskiPosition={...boatPosition};jetskiHeading=boatMotion.heading;}
else if(activeVessel==='ferry'){ferryPosition={...boatPosition};ferryHeading=boatMotion.heading;}
else if(activeVessel==='speedboat'){speedboatPosition={...boatPosition};speedboatHeading=boatMotion.heading;}
else{fishingBoatPosition={...boatPosition};fishingBoatHeading=boatMotion.heading;}
}
function launchSpeedboat(){
if(!speedboatUnlocked()){toast('Earn or hold 100 crystals to unlock the speedboat dock.');return;}
if(boatUnavailable('speedboat')){toast('The speedboat is being rebuilt at its home dock. Repairs are free.');return;}
if(wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame||surfSession||beachTransfer||shoreRecovery||voyage||boating)return;

stopFishing();parkCurrentVessel();state.beachAnchor=null;state.boatIsland=null;state.parkedBoat=null;
activeVessel='speedboat';swimming=false;diveAnimation=null;shoreClimb=null;timberStep=null;beachTransfer=null;
resetBoatMotion();boatMotion.heading=Math.PI/2;const berth=dockedBoatPose(SPEEDBOAT_DOCK,'speedboat');boatPosition={...berth};speedboatPosition={...berth};speedboatHeading=Math.PI/2;player.x=berth.x;player.y=berth.y;boating=true;
startBoatEngines();closeMapPanel();keys.clear();save();updateFishing();updateWaterControls();canvas.focus({preventScroll:true});
warnIfBoatEmpty();
}
function drawSignBoard(x,bottom,title){
const width=Math.max(28,title.length*3+4);
rect(x-width/2,bottom-10,width,10,'#245d72');rect(x-width/2+1,bottom-9,width-2,1,'#88dcdd');
ctx.save();ctx.font='600 5px "Barlow Condensed",sans-serif';ctx.fillStyle='#e8faff';ctx.textAlign='center';ctx.fillText(title,x,bottom-3);ctx.restore();
}
function drawSiteSign({x,y},title){
rect(x-10,y-14,2,7,'#6f6349');rect(x+8,y-14,2,7,'#6f6349');
drawSignBoard(x,y-11,title);
}
function drawDockSign(left,right,title,postHeight=32){
const base=left.y,bottom=base-postHeight;
for(const {x} of [left,right]){
rect(x-1,bottom,3,base-bottom,'#604c37');
rect(x,bottom,1,base-bottom-2,'#c99e61');
rect(x-2,base-4,5,2,'#5e4b35');rect(x-1,base-4,3,1,'#d6b477');
}
drawSignBoard((left.x+right.x+1)/2,bottom,title);
}
function drawWindsurferRack(){
if(!islandInView(locations[1]))return;
ctx.save();ctx.translate(SAILING_DOCK.x+48,SAILING_DOCK.y+7);
ellipse(1,0,21,3,'#41654755');
rect(-13,-17,26,3,'#745438');rect(-13,-17,26,1,'#d5b27a');
for(const x of [-12,12]){
rect(x-2,-29,4,29,'#654c35');rect(x-1,-28,2,27,'#b58a56');
rect(x-2,-29,4,1,'#ebce90');
rect(x-4,-2,8,3,'#674e38');rect(x-4,-2,8,1,'#d4ac73');
for(const y of [-26,-20,-4]){
rect(x-2,y,5,2,'#745438');rect(x-2,y,5,1,'#e1be80');
}
}
if(!windsurfSession&&!parkedWindsurfer){
// The tapered mast rests above the strapped sail roll.
polygon([[-24,-29],[24,-28],[24,-27],[-24,-26]],'#815432');
rect(-23,-28,46,1,'#f6be49');rect(-24,-29,3,3,'#344951');
characterEllipse(-20,-22.5,1.5,2.5,'#ed963f');
rect(-20,-25,40,5,'#b65a31');rect(-20,-25,40,4,'#ed963f');
polygon([[-13,-25],[-3,-25],[-6,-21],[-16,-21]],'#e84832');
polygon([[-7,-25],[9,-25],[6,-21],[-10,-21]],'#dbecef');
polygon([[1,-25],[9,-25],[6,-21],[-2,-21]],'#147f98');
for(const x of [8,10])characterLimb([[x,-21],[x+2,-25]],'#193e55',1.1);
rect(-20,-25,40,1,'#fff4bd99');
for(const x of [-15,13]){
rect(x,-25,2,5,'#24394b');rect(x,-24,2,2,'#ffc750');rect(x,-28,2,1,'#263d50');
}
characterEllipse(20,-22.5,2.2,2.8,'#99492b');
characterEllipse(20,-22.5,1.6,2.2,'#ffda98');
characterEllipse(20,-22.5,.8,1.2,'#b65a31');
// Both arms of the wishbone boom meet at the mast clamp and clew.
ctx.beginPath();ctx.moveTo(-12,-15);
ctx.bezierCurveTo(-10,-20,4,-18,12,-15);
ctx.bezierCurveTo(4,-12,-10,-10,-12,-15);
ctx.strokeStyle='#293d49';ctx.lineWidth=1.7;ctx.stroke();
ctx.strokeStyle='#92b7bc';ctx.lineWidth=.65;ctx.stroke();
for(const y of [-17.2,-12.8])characterLimb([[-8,y],[-2,y]],'#243e4e',1.55);
rect(-14,-17,3,4,'#344951');rect(-14,-16,3,2,'#f6be49');
ctx.translate(0,-8);drawSurfShortboard(false,.66,false);drawWindsurferDeck();
}
ctx.restore();
}
function drawSpeedboatDock(){
const x=SPEEDBOAT_DOCK.x,y=SPEEDBOAT_DOCK.y;
for(const side of [-1,1]){rect(x+side*10-1,y+9,2,13,'#425d63');rect(x+side*10-2,y+9,4,2,'#eef0c7');}
}
function drawSpeedboatDeck(build){
polygon([[-26,-10],[4,-11],[23,-6],[30,0],[23,6],[4,11],[-26,10]],boatBuildColor(build,'#edf5e9'));
polygon(BOAT_INNER_DECKS.speedboat,boatBuildColor(build,'#1694ab'));
polygon([[1,-8],[24,-3],[28,0],[24,3],[1,8],[9,0]],boatBuildColor(build,'#d8f0e7'));
polygon([[7,-6],[24,-2],[27,0],[24,2],[7,6],[13,0]],boatBuildColor(build,'#ee6341'));
const step=boatBuildPart(build,'deck');
if(!step)return;
polygon([[-22,-7],[-2,-8],[3,0],[-2,8],[-22,7]],'#193c51');
if(step===1)return;
// Twin stitched buckets and paired intakes flanking the racing stripe.
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
polygon([[-19,1],[-10,1],[-8,3],[-8,6],[-19,7]],'#b7cfca');
rect(-18,1,8,5,'#fffae1');rect(-19,1,3,6,'#fff3ca');rect(-16,1,1,5,'#e4a46b');
rect(-14,2,3,3,'#f6d7a1');
polygon([[5,7],[11,5],[17,4.2],[10,7]],'#193c51');
for(const a of [8,10,12])characterLimb([[a,6.8-(a-8)*.35],[a+1,6-(a-8)*.35]],'#93cfd5',.55);
characterLimb([[-21,9],[-10,9.4]],'#29bbbe',1.1);
ctx.restore();
}
polygon([[10,-3],[25,0],[10,3],[16,0]],'#ffc35c');
drawBoatRunningLights(3,10.8);
}
function drawSpeedboatWindscreen(point,step){
if(!step)return;
// Raked wraparound glass with a center mullion and polished upper frame.
const base=[[-4,-8],[2,-7],[5,0],[2,7],[-4,8]];
const lower=base.map(([a,b])=>point(a,b,2));
const upper=base.map(([a,b],i)=>point(a-3,b*.92,i===0||i===4?4:8));
const mid=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
characterLimb([lower[0],upper[0]],'#c2e1dc',.85);
for(let i=1;i<base.length;i++){
const a=lower[i-1],b=lower[i],c=upper[i],d=upper[i-1];
if(step===2){
polygon([a,b,c,d],i===1||i===4?'#20647ec9':'#3a9fbacf');
polygon([mid(a,b,.42),mid(a,b,.64),mid(d,c,.4),mid(d,c,.18)],'#bafbf5a8');
}
characterLimb([a,b],'#153e51',1.2);
characterLimb([b,c],'#c2e1dc',.85);
}
characterLimb(upper,'#234956',1.7);
characterLimb(upper,'#e4fffa',.85);
}
function speedboatArt(x,y,rebuilding=false){
if(!rebuilding&&boatUnderConstruction('speedboat'))return;
const burning=boatExplosions.get('speedboat');if(burning){x=burning.x;y=burning.y;}
const active=boating&&activeVessel==='speedboat',heading=burning?.heading??(activeVessel==='speedboat'?boatMotion.heading:speedboatHeading);
if(activeVessel==='speedboat')drawBoatWake();
drawBoatShadow(x,y,heading,'speedboat');
if(!rebuilding&&!burning)drawIdleBoatSplash(x,y,heading,'speedboat');drawBoatBowWake(x,y,heading,'speedboat');drawBoatExhaust(x,y,heading,'speedboat');drawBoatTrimSpray(x,y,heading,'speedboat');
drawBoatWaveSplashes('speedboat');
if(active&&!burning)y-=boatMotion.waveHeight||0;
beginBoatWavePose(x,y,heading,'speedboat');
const roll=activeVessel==='speedboat'&&!burning?(boatMotion.roll||0):0;
beginBoatHull(x,y,heading,'speedboat',roll,rebuilding);
drawSpeedboatDeck(rebuilding);
drawOutboardMotors('speedboat',active,boatMotion,rebuilding);
if(active&&boatMotion.power>.1){ctx.globalAlpha=boatMotion.power*.6;for(const side of [-9,0,9])ellipse(-34,side,5,1.8,'#e6fff3');}
ctx.restore();
const screen=()=>drawSpeedboatWindscreen(boatFittingProjection(x,y,heading,roll),boatBuildPart(rebuilding,'windscreen'));
if(Math.sin(heading)<0)screen();
if(active&&!fishingActive){
const riderX=x-Math.cos(heading)*11,riderY=y-Math.sin(heading)*11-2;
drawSeatedBoatRider(riderX,riderY,heading,roll,boatMotion,'speedboat',projectedBoatDeck('speedboat',x,y,heading,roll));
}else drawBoatSteeringWheel(x-Math.cos(heading)*11,y-Math.sin(heading)*11-2,heading,0,boatBuildPart(rebuilding,'wheel'));
if(Math.sin(heading)>=0)screen();
ctx.restore();
}
function launchBoat(){
if(boatUnavailable('fishing')){toast('The boat is being rebuilt at its home dock. Repairs are free.');return;}
if(beachTransfer||volleyball||frisbeeGame)return;
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
if(!sponsored()||voyage||boating||shoreRecovery)return;stopFishing();
state.beachAnchor=null;state.boatIsland=null;state.parkedBoat=null;parkCurrentVessel();activeVessel='fishing';closeMapPanel();swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;boating=true;resetBoatMotion();boatMotion.heading=Math.PI/2;const berth=dockedBoatPose(fishingDock,'fishing');player.x=berth.x;player.y=berth.y;boatPosition={...berth};startBoatEngines();keys.clear();save();updateFishing();canvas.focus({preventScroll:true});warnIfBoatEmpty();
}
function boatHomeDock(){return activeVessel==='jetski'?JETSKI_DOCK:activeVessel==='speedboat'?SPEEDBOAT_DOCK:activeVessel==='fishing'&&sponsored()?fishingDock:dock;}
function returnBoat(){if(!boating&&!swimming)return;waterChute=null;state.beachAnchor=null;state.boatIsland=null;state.parkedBoat=null;const wasSwimming=swimming;stopFishing();boating=false;swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;const home=boatHomeDock();const berth=dockedBoatPose(home);boatPosition={x:berth.x,y:berth.y};resetBoatMotion();boatMotion.heading=berth.heading;stopBoatPropulsion();parkCurrentVessel();player.x=home.x;player.y=home.y-(home===fishingDock?8:18);if(wasSwimming)startGoggleToss();keys.clear();save();updateFishing();canvas.focus({preventScroll:true});toast(activeVessel==='jetski'?'Jet ski safely moored at its Crystal Cavern dock.':activeVessel==='speedboat'?'Speedboat safely moored at its dock.':activeVessel==='fishing'&&sponsored()?'Fishing boat safely moored at the fishing dock.':'Back on shore at the main ferry dock.');}
function openSea(x,y){return x>WORLD.left+10&&x<WORLD.right-10&&y>10&&y<WORLD.height-10&&!islandPolys.some(p=>inside(x,y,p))&&!canWalk(x,y);}
function canFishAtDock(){return !boating&&!swimming&&!voyage&&!shoreRecovery&&!beachTransfer&&!wakeboardCrash&&!dragonFlight&&!wakeboardRide&&!volleyball&&!frisbeeGame&&!surfSession&&Math.hypot(player.x-fishingDock.x,player.y-fishingDock.y)<45;}
function dockDiveTarget(){
const timber=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
const contains=(b,x,y)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
const launch=timber.filter(b=>contains(b,player.x,player.y));
const boats=boatObstacles('diver');
const blocked=(x,y)=>!sharkWater(x,y)||boats.some(poly=>inside(x,y,poly));
const clearLanding=(x,y)=>Array.from({length:9},(_,i)=>i===8?[x,y]:[x+Math.cos(i*Math.PI/4)*8,y+Math.sin(i*Math.PI/4)*8]).every(([px,py])=>!blocked(px,py)&&!timber.some(b=>contains(b,px,py)));
const facing=player.facing||'down',forward=facing==='left'?{x:-1,y:0}:facing==='right'?{x:1,y:0}:facing==='up'?{x:0,y:-1}:{x:0,y:1};
const target=direction=>{
for(let distance=2;distance<=64;distance+=2){
const x=player.x+direction.x*distance,y=player.y+direction.y*distance;
// The airborne path may cross the launching deck, but never land, hulls, or another structure.
for(const across of [-3,0,3]){
const px=x-direction.y*across,py=y+direction.x*across;
if(blocked(px,py)||timber.some(b=>!launch.includes(b)&&contains(b,px,py)))return null;
}
if(distance>=32&&clearLanding(x,y))return {x,y};
}
return null;
};
const ahead=target(forward);if(ahead)return ahead;
const sides=[target({x:forward.y,y:-forward.x}),target({x:-forward.y,y:forward.x})].filter(Boolean);
// Prefer the nearer clear side; equal openings consistently choose the character's left.
sides.sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y));
return sides[0]||null;
}
function shoreDiveTarget(){
if(waterChute?.haul)return null;
if(wakeboardCrash||frisbeeGame||volleyball||wakeboardRide||dragonFlight||!hasSwimPower()||boating||swimming||voyage||fishingActive||diveAnimation||shoreClimb||shoreRecovery||!canWalk(player.x,player.y))return null;
if(walkableTimberAt(player.x,player.y))return dockDiveTarget();
for(let distance=8;distance<=32;distance+=8)for(let i=0;i<32;i++){
const angle=i*Math.PI/16,x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
if(openSea(x,y))return {x,y};
}
return null;
}
function beginWaterEntry(to,style){
faceMovement(to.x-player.x,to.y-player.y);
waterEntrySplash=null;swimming=true;diveAnimation={elapsed:0,from:{x:player.x,y:player.y},to,style};keys.clear();sharkFins=[];nextSharkFin=800+Math.random()*1400;
}
function startDive(to){
if(wakeboardRide||volleyball||frisbeeGame)return;
if(!hasSwimPower()){toast('Out of energy! Rest or help a neighbor.');return;}
state.boatIsland=null;
beginWaterEntry(to,['roll','backflip','dive'][Math.floor(Math.random()*3)]);
save();updateFishing();canvas.focus({preventScroll:true});
}
function diveFromIsland(){
if(document.querySelector('dialog[open]'))return;
const to=shoreDiveTarget();if(!to)return;closeMapPanel();startDive(to);
}
function swimmingTimberAt(x,y){
// Physical decks remain overhead regardless of tickets or island access.
return [...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])].some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
}
function swimShoreContact(dx,dy){
if(swimmingTimberAt(player.x,player.y))return null;
const length=Math.hypot(dx,dy);if(!length)return null;
const normal={x:dx/length,y:dy/length};
// Reach for the beach before the swimmer's body crosses the shoreline.
for(let distance=1;distance<=12;distance++){
const edge={x:player.x+normal.x*distance,y:player.y+normal.y*distance};
const island=islandPolys.findIndex(poly=>inside(edge.x,edge.y,poly));
if(island<0)continue;
if(swimmingTimberAt(edge.x,edge.y)||!canWalk(edge.x,edge.y))return null;
for(let inset=8;inset>=4;inset-=2){
const to={x:edge.x+normal.x*inset,y:edge.y+normal.y*inset};
if(!swimmingTimberAt(to.x,to.y)&&inside(to.x,to.y,islandPolys[island])&&canWalk(to.x,to.y))return {edge,to,normal,islandId:allIslands[island].id};
}
return null;
}
return null;
}
function boatHull(x,y,heading,vessel=activeVessel){
const [back,front,halfWidth]=vessel==='plane'?[22,21,23]:vessel==='jetski'?[17,20,8]:vessel==='speedboat'?[36,34,14]:vessel==='ferry'?[40,40,17]:vessel==='tow'?[TOW_PROP+1,TOW_BOW+1,13]:[32,27,12];
const c=Math.cos(heading),s=Math.sin(heading);
return [[-back,-halfWidth],[front,-halfWidth],[front,halfWidth],[-back,halfWidth]].map(([along,side])=>[x+c*along-s*side,y+s*along+c*side]);
}
function boatPolygonsOverlap(a,b){
const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
const aa=bounds(a),bb=bounds(b);
if(aa[2]<bb[0]||bb[2]<aa[0]||aa[3]<bb[1]||bb[3]<aa[1])return false;
if(a.some(([x,y])=>inside(x,y,b))||b.some(([x,y])=>inside(x,y,a)))return true;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
const p=a[i],q=a[(i+1)%a.length],r=b[j],t=b[(j+1)%b.length];
if(Math.max(p[0],q[0])<Math.min(r[0],t[0])||Math.max(r[0],t[0])<Math.min(p[0],q[0])||Math.max(p[1],q[1])<Math.min(r[1],t[1])||Math.max(r[1],t[1])<Math.min(p[1],q[1]))continue;
if(cross(p,q,r)*cross(p,q,t)<=0&&cross(r,t,p)*cross(r,t,q)<=0)return true;
}
return false;
}
// Hulls of vessels that can explode carry a vessel tag so collisions can find them.
function boatObstacles(vessel=activeVessel){
const boats=[],tagged=(hull,name)=>Object.assign(hull,{vessel:name});
if(vessel!=='ferry'&&!boatIsExploding('ferry'))boats.push(tagged(boatHull(...vesselPose('ferry'),'ferry'),'ferry'));
if(vessel!=='fishing'&&sponsored()&&!boatIsExploding('fishing'))boats.push(tagged(boatHull(...vesselPose('fishing'),'fishing'),'fishing'));
if(vessel!=='jetski'&&state.jetski&&!boatIsExploding('jetski'))boats.push(tagged(boatHull(...vesselPose('jetski'),'jetski'),'jetski'));
if(vessel!=='speedboat'&&speedboatUnlocked()&&!boatIsExploding('speedboat'))boats.push(tagged(boatHull(...vesselPose('speedboat'),'speedboat'),'speedboat'));
const tow=wakeboardRide||wakeboardBoatTrip;
if(vessel!=='tow'&&!boatIsExploding('tow'))boats.push(tagged(boatHull(tow?.boat.x??WATERSPORTS_DOCK.x+40,tow?.boat.y??WATERSPORTS_DOCK.y+18,tow?.heading??wakeboardDockHeading,'tow'),'tow'));
if(!boatIsExploding('yacht'))boats.push(tagged(yachtObstacle(boatExplosions.get('yacht')),'yacht'));
const repair=boatRepairs.get('yacht');
if(repair)boats.push(yachtWorkboatHull(repair));
if(planeRepair)boats.push(planeWorkboatHull(planeRepairFrame()));
// A pilotless plane on the water is a solid, explodable hull wherever it drifts.
if(vessel!=='plane'&&planeGhost&&planeGhost.alt<3)boats.push(tagged(boatHull(planeGhost.x,planeGhost.y,planeGhost.heading,'plane'),'plane'));
if(vessel!=='plane'&&!planeSession&&!planeGhost){
const p=state.parkedPlane||PLANE_BERTH,hull=boatHull(p.x,p.y,p.heading,'plane');
// The berth stays blocked while the crew rebuilds a wrecked plane there.
boats.push(planeRepair?hull:tagged(hull,'plane'));
}
return boats;
}
// Returns the first explodable vessel whose hull overlaps the given hull.
function vesselHitBy(hull,obstacles){
return obstacles.find(other=>other.vessel&&boatPolygonsOverlap(hull,other))?.vessel||null;
}
// A fast crash into another vessel blows up both. Gentle bumps only stop the boat.
const VESSEL_CRASH_SPEED=40;
function explodeVessel(vessel,message){
if(vessel==='plane'){wreckParkedPlane();return;}
const boat=explodableBoats().find(b=>b.vessel===vessel);
if(boat)destroyBoat(boat,false,{instant:true,message});
}
function boatHullOutsideWorld(hull){
return hull.some(([x,y])=>x<WORLD.left+10||y<10||x>WORLD.right-10||y>WORLD.height-10);
}
function boatPoseClear(x,y,heading,vessel=activeVessel,airborne=false){
const hull=boatHull(x,y,heading,vessel);
if(vessel==='fishing'&&hull.some(([x,y])=>deepWater(x,y)))return false;
if(boatHullOutsideWorld(hull)||channelBlocked(hull,vessel))return false;
if(!airborne&&islandPolys.some(poly=>boatPolygonsOverlap(hull,poly)))return false;
const timber=[...activePiers(),...crossings,...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
if(timber.some(b=>boatPolygonsOverlap(hull,[[b.x-2,b.y-2],[b.x+b.w+2,b.y-2],[b.x+b.w+2,b.y+b.h+2],[b.x-2,b.y+b.h+2]])))return false;
return !boatObstacles(vessel).some(other=>boatPolygonsOverlap(hull,other));
}
function clearBoatBerth(position,heading=0,vessel=activeVessel){
if(boatPoseClear(position.x,position.y,heading,vessel))return {...position};
for(let distance=2;distance<=100;distance+=2)for(let i=0;i<32;i++){
const angle=i*Math.PI/16,x=position.x+Math.cos(angle)*distance,y=position.y+Math.sin(angle)*distance;
if(boatPoseClear(x,y,heading,vessel))return {x,y};
}
return {...position};
}
let deepWaterHintShown=false;
function hintDeepWater(dx,dy,heading){
if(!boating||activeVessel!=='fishing')return;
const {west,east}=DEEP_WATER;
const hull=boatHull(player.x,player.y,heading),left=Math.min(...hull.map(p=>p[0])),right=Math.max(...hull.map(p=>p[0]));
if(left>west+120&&right<east-120)deepWaterHintShown=false;
if(!deepWaterHintShown&&(dx<0&&left+dx<=west+80||dx>0&&right+dx>=east-80)){
deepWaterHintShown=true;toast('Deep water ahead! The small fishing boat needs to stay in shallow water.');
}
}
function moveBoat(dx,dy,hullHeading=null){
if(!(dx||dy)||!vesselHasPower())return;
let target=hullHeading??Math.atan2(dy,dx);hintDeepWater(dx,dy,target);const from={x:player.x,y:player.y};
// Check the entire turn, then sweep the hull so even long moves cannot tunnel.
const difference=Math.atan2(Math.sin(target-boatMotion.heading),Math.cos(target-boatMotion.heading));
const turns=Math.max(1,Math.ceil(Math.abs(difference)/.04)),initial=boatMotion.heading;
for(let i=1;i<=turns;i++){
const heading=initial+difference*i/turns;
if(!boatPoseClear(player.x,player.y,heading,activeVessel,boatMotion.waveHeight>0)){
// Back away from an obstacle without swinging the stern through it.
if(Math.abs(difference)>Math.PI*.95){target=initial;boatMotion.heading=initial;break;}
boatMotion.movingFor=0;return;
}
boatMotion.heading=heading;
}
const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));
for(let i=0;i<steps;i++){
const x=from.x+dx*(i+1)/steps,y=from.y+dy*(i+1)/steps;
if(!boatPoseClear(x,y,target,activeVessel,boatMotion.waveHeight>0))break;
player.x=x;player.y=y;
if(crossWestChannel(from))return true;
}
recordBoatMovement(from,target);boatPosition={x:player.x,y:player.y};advanceSwimming(0);
}
// Checks the blocked pose for another vessel. On a hit, both vessels explode.
function crashIntoVessel(x,y,heading){
const hit=vesselHitBy(boatHull(x,y,heading),boatObstacles());
if(!hit)return false;
const message=hit==='plane'?'Crash! Your boat and the floatplane exploded. Repair crews are on the way.':'Crash! Both boats exploded. Free repair crews will rebuild them at their home docks.';
explodeVessel(hit,message);
destroyBoat({x:player.x,y:player.y,heading,vessel:activeVessel},false,{instant:true,message});
return true;
}
function boatTrimLevel(){if(activeVessel==='jetski')return 0;const step=boatMotion.trimStep||0;return step<=5?step:10-step;}
function boatTopSpeed(trim=boatTrimLevel(),vessel=activeVessel){
if(vessel==='jetski')return 250;
// Trim 4 is the sweet spot; at 5 the raised props lose their grip.
const topSpeed=140*(vessel==='speedboat'?1.25:1)*(trim===5?.75:1+.18*trim/4);
return vessel==='speedboat'&&trim===4?topSpeed*1.44:topSpeed;
}
function cycleBoatTrim(){
if(activeVessel==='jetski'||!boating||fishingActive||boatControlsBusy()||beachTransfer||voyage)return;
boatMotion.trimStep=((boatMotion.trimStep||0)+1)%10;
updateWaterControls();
}
function boatVelocityStep(velocity,throttle,step,vessel,trim=0,maxForward=boatTopSpeed(trim,vessel)){
if(throttle){
const maxReverse=-65;
if(velocity>maxForward&&throttle>0)return Math.max(maxForward,velocity-65*step);
// A backward landing can carry more speed than the engine can produce in reverse.
if(velocity<maxReverse&&throttle<0)return Math.min(maxReverse,velocity+65*step);
const braking=velocity*throttle<0,grip=trim===5?.15:1;
// Nearly exposed props churn water instead of building speed from a stop.
const acceleration=braking?110:(throttle>0?65*(vessel==='jetski'?1.8:vessel==='speedboat'?1.25:1):45)*grip;
const next=velocity+throttle*acceleration*step;
// Opposite thrust must cancel momentum before engaging the other direction.
velocity=braking&&next*velocity<0?0:Math.max(Math.min(maxReverse,velocity),Math.min(maxForward,next));
}else{velocity*=Math.exp(-.85*step);if(Math.abs(velocity)<.15)velocity=0;}
return velocity;
}
function driveBoat(dt,throttle,steer,courseError=null){
if(ferryCrossing||waterChute?.haul)return;
const previousThrottle=boatMotion.throttle;
boatMotion.throttle=0;
if(boatMotion.engineStage==='starting'||boatMotion.engineStage==='off'){boatMotion.velocity=0;boatMotion.turnRate=0;return;}
if(!boating||fishingActive||!vesselHasPower()||boatAnchorBusy()||beachTransfer||voyage){stopBoatPropulsion();return;}
// Replay the startup exhaust when the motors pick up again from a stopped idle.
if(throttle&&!previousThrottle&&Math.abs(boatMotion.velocity)<.15&&boatMotion.engineAge>=1000)boatMotion.engineAge=0;
boatMotion.throttle=throttle;
const jetski=activeVessel==='jetski',speedboat=activeVessel==='speedboat'||jetski;
const airSpin=jetski&&boatMotion.waveHeight>0;
if(airSpin&&boatMotion.flightHeading==null){
const sliding=boatMotion.sternSlide;
boatMotion.flightHeading=sliding?boatMotion.travelHeading:boatMotion.heading;
if(sliding)boatMotion.velocity=boatMotion.slideTravelSpeed||0;
boatMotion.sternSlide=0;
}
// Small time steps keep acceleration, braking, and swept hull checks consistent.
for(let remaining=dt/1000;remaining>0;){
const step=Math.min(.01,remaining);remaining-=step;
let velocity=boatMotion.velocity||0;
if(!airSpin)velocity=boatVelocityStep(velocity,throttle,step,activeVessel,boatTrimLevel());
// Keep wheel and outboard steering consistent in forward, reverse, and coasting.
const motorTarget=-steer*(speedboat?.58:.48);
boatMotion.steering+=(motorTarget-boatMotion.steering)*(1-Math.exp(-step/(speedboat?.08:.12)));
// Reverse changes hull yaw so the stern follows the steering input when backing up.
// Use actual motion so braking does not flip the turn before the boat reverses.
const targetTurn=airSpin?steer*2*Math.PI:steer*(jetski?3.5:speedboat?1.9:1.15)*Math.max(-1,Math.min(1,velocity/(jetski?28:speedboat?40:55)));
boatMotion.turnRate=(boatMotion.turnRate||0)+(targetTurn-(boatMotion.turnRate||0))*(1-Math.exp(-step/(jetski?.055:speedboat?.09:.18)));
// Allow a touch turn from rest without driving away from the target.
if(courseError!=null){
  const limit=airSpin?2*Math.PI:jetski?5:4;
  boatMotion.turnRate=seaClamp(courseError/step,-limit,limit);
  courseError-=boatMotion.turnRate*step;
}
const previousHeading=boatMotion.heading,heading=previousHeading+boatMotion.turnRate*step;
// Check each increment of the turn, even while the boat is almost stationary.
if(boatPoseClear(player.x,player.y,heading,activeVessel,boatMotion.waveHeight>0))boatMotion.heading=heading;
else boatMotion.turnRate=0;
const from={x:player.x,y:player.y},travelHeading=airSpin?boatMotion.flightHeading:boatMotion.heading;
let dx=Math.cos(travelHeading)*velocity*step,dy=Math.sin(travelHeading)*velocity*step;
if(jetski&&!airSpin){
const slide=boatMotion.sternSlide||0;
const target=Math.sign(steer)*Math.max(0,(Math.abs(steer)-.65)/.35)*Math.max(0,Math.min(1,(velocity-45)/80));
const building=slide*target>=0&&Math.abs(target)>Math.abs(slide);
boatMotion.sternSlide=slide+Math.sign(target-slide)*Math.min(Math.abs(target-slide),step*(building?.65:2.5));
const fraction=Math.abs(boatMotion.sternSlide);
// Blend forward travel into rotation around the bow, 19 units ahead of the hull center.
dx=dx*(1-fraction)+19*fraction*(Math.cos(previousHeading)-Math.cos(travelHeading));
dy=dy*(1-fraction)+19*fraction*(Math.sin(previousHeading)-Math.sin(travelHeading));
}
const edgeHull=boatHull(from.x+dx,from.y+dy,boatMotion.heading);
if(velocity&&boatHullOutsideWorld(edgeHull)){
const redirected=boatEdgeCourse(from,edgeHull,Math.abs(velocity)*step,Math.sign(velocity),travelHeading);
if(redirected){
boatMotion.heading=redirected.heading;
boatMotion.turnRate=0;
boatMotion.sternSlide=0;
if(airSpin)boatMotion.flightHeading=redirected.heading;
dx=redirected.dx;dy=redirected.dy;
}
}
if(moveBoat(dx,dy,boatMotion.heading))return; // Transferred to the West Passage.
const traveled=Math.hypot(player.x-from.x,player.y-from.y);
if(traveled+.00001<Math.hypot(dx,dy)&&Math.abs(velocity)>=VESSEL_CRASH_SPEED&&crashIntoVessel(from.x+dx,from.y+dy,boatMotion.heading))return;
if(jetski&&!airSpin)boatMotion.slideTravelSpeed=traveled/step;
if(traveled+.00001<Math.hypot(dx,dy)){velocity=0;if(jetski)boatMotion.sternSlide=0;}
boatMotion.velocity=velocity;
if(!adminMode&&activeVessel!=='ferry'&&boatMotion.engineStage==='running'){
const fuel=currentProfile().fuel;
fuel[activeVessel]=Math.max(0,fuel[activeVessel]-step*1000/FUEL_TANK_DURATION*100*Math.min(1,Math.abs(velocity)/boatTopSpeed(4)));
if(fuel[activeVessel]<=0){stopBoatPropulsion();save();toast('Out of gas! Fish here to refill your tank.');break;}
}
}
}
function boatEdgeCourse(from,hull,distance,direction,heading){
const inwardX=Number(hull.some(([x])=>x<WORLD.left+10))-Number(hull.some(([x])=>x>WORLD.right-10));
const inwardY=Number(hull.some(([,y])=>y<10))-Number(hull.some(([,y])=>y>WORLD.height-10));
const airborne=boatMotion.waveHeight>0;
// Try the smallest turn that points into every contacted edge and gives the hull room.
for(let turn=1;turn<=18;turn++)for(const side of [-1,1]){
const course=heading+side*turn*Math.PI/18,c=Math.cos(course),s=Math.sin(course);
if((inwardX&&c*inwardX<.15)||(inwardY&&s*inwardY<.15))continue;
const bow=course+(direction<0?Math.PI:0),dx=c*distance,dy=s*distance;
if(boatPoseClear(from.x,from.y,bow,activeVessel,airborne)&&boatPoseClear(from.x+dx,from.y+dy,bow,activeVessel,airborne))return {heading:bow,dx,dy};
}
return null;
}
function moveExplorer(dx,dy){
if(planeSession||skydive||waterChute?.haul)return;
if(yachtSession)return;
if(rocketSession)return;
if(windsurfSession)return;
if(boatAnchorBusy())return;
if(wakeboardCrash)return;
walkMotion.moving=false;
if(surfSession)return;
if(frisbeeGame){moveFrisbeePlayer(dx,dy);return;}
if(volleyball){moveVolleyballPlayer(dx,dy);return;}
if(wakeboardRide)return;
if(dragonFlight){moveFlyingDragon(dx,dy);return;}
if(beachTransfer||diveAnimation||shoreClimb||shoreRecovery||sharkRide)return;
if(boating){moveBoat(dx,dy);return;}
if(walkingHop)return;
// A saved position or activity exit can coincide with a dragon parked later.
if(!swimming&&petDragonBlocks(player.x,player.y))stepClearOfPetDragon();
faceMovement(dx,dy);
const approach=!swimming?timberApproachTarget(player.x,player.y,dx,dy):null;
const x=approach?.x??player.x+dx,y=approach?.y??player.y+dy;
const contact=swimming?swimShoreContact(dx,dy):null;
if(contact){
shoreClimb={elapsed:0,from:{x:player.x,y:player.y},...contact};keys.clear();return;
}
if(!boating&&!swimming&&(dx||dy)&&canWalk(player.x,player.y)&&!walkableTimberAt(player.x,player.y)&&openSea(x,y)){
if(!hasSwimPower()){toast('Out of energy! Rest or help a neighbor.');return;}
const length=Math.hypot(dx,dy),landing={x:x+dx/length*24,y:y+dy/length*24};
closeMapPanel();startDive(openSea(landing.x,landing.y)?landing:{x,y});return;
}
const from={x:player.x,y:player.y};
// Sweep the feet so even a long movement cannot tunnel through scenery.
const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));
for(let i=0;i<steps;i++){
const sx=dx/steps,sy=dy/steps;
const entry=!swimming?timberApproachTarget(player.x,player.y,sx,sy):null;
if(entry){player.x=entry.x;player.y=entry.y;continue;}
if(!swimming&&lowWalkingObstacleAt(player.x+sx,player.y+sy)&&startWalkingHop(dx,dy))break;
if(canWalk(player.x+sx,player.y))player.x+=sx;
if(canWalk(player.x,player.y+sy))player.y+=sy;
}
if(!swimming&&!boating&&!voyage){
const wasRaised=!!walkableTimberAt(from.x,from.y),nowRaised=!!walkableTimberAt(player.x,player.y);
if(wasRaised!==nowRaised)timberStep={elapsed:0,from:wasRaised?3:0,to:nowRaised?3:0};
}
recordWalkingMovement(from);
recordBoatMovement(from);
recordSwimMovement(from);
advanceSwimming(0);
}
let boatAnchor=null;
function boatAnchorCasting(){return !!boatAnchor?.casting;}
function boatAnchorBusy(){return !!(boatAnchor?.casting||boatAnchor?.retrieving);}
function boatControlsBusy(){return boatAnchorBusy()||!!waterChute?.haul;}
function boatAnchorTarget(x,y,heading){
const water=(x,y)=>sharkWater(x,y)&&!underSharkBridge(x,y,4);
const pathClear=(angle,distance)=>{
for(let d=12;d<=distance;d+=4)if(!water(x+Math.cos(angle)*d,y+Math.sin(angle)*d))return false;
return true;
};
// Clock positions are relative to the bow: 11/1 forward, 7/5 astern.
const landAhead=!pathClear(heading,84);
const groups=landAhead?[[5*Math.PI/6,-5*Math.PI/6]]:[[-Math.PI/6,Math.PI/6],[5*Math.PI/6,-5*Math.PI/6]];
for(const angles of groups)for(const distance of [72,88,104,128])for(const offset of angles){
const angle=heading+offset,target={x:x+Math.cos(angle)*distance,y:y+Math.sin(angle)*distance};
if(!pathClear(angle,distance))continue;
if(Array.from({length:8},(_,j)=>j*Math.PI/4).every(a=>water(target.x+Math.cos(a)*10,target.y+Math.sin(a)*10)))return target;
}
return null;
}
function retrieveBoatAnchor(){
if(!boatAnchor||boatAnchorBusy())return;
boatAnchor.casting=false;boatAnchor.retrieving=true;boatAnchor.retrieveElapsed=0;
keys.clear();
}
function restoreBeachAnchor(){
const a=state.beachAnchor;if(!a)return;
const target=a.anchorPoint||boatAnchorTarget(a.x,a.y,a.heading);if(!target)return;
boatAnchor={origin:{x:a.x,y:a.y-8},...target,elapsed:FISH_CAST_DURATION+600,casting:false,action:'beach',vessel:a.vessel,owner:profileId,level:ageLevel};
}
function throwBoatAnchor(action='dive'){
if(boatAnchorBusy())return;
const origin={x:player.x,y:player.y-8},target=boatAnchorTarget(player.x,player.y,boatMotion.heading);
if(!target){toast('Move into clearer water before dropping the anchor.');return;}
stopFishing();keys.clear();boatPosition={x:player.x,y:player.y};
boatAnchor={origin,...target,elapsed:0,casting:true,action,vessel:activeVessel,owner:profileId,level:ageLevel};
closeMapPanel();updateWaterControls();canvas.focus({preventScroll:true});
}
const ANCHOR_RETRIEVE_DURATION=2200;
function anchorRetrievalMotion(elapsed){
const durations=[220,240,265,295,330,375,475],reaches=[0,.24,.44,.61,.75,.86,.94,1];
let remaining=Math.max(0,elapsed);
for(let i=0;i<durations.length;i++){
if(remaining>=durations[i]){remaining-=durations[i];continue;}
// A quick tug followed by a hand-changing pause. Near the boat, strokes
// cover less rope, take longer, and spend more time on the pull itself.
const phase=remaining/durations[i],pullTime=.42+i*.055,u=Math.min(1,phase/pullTime);
const ease=1-Math.pow(1-u,3);
return {progress:reaches[i]+(reaches[i+1]-reaches[i])*ease,tension:u<1?Math.sin(u*Math.PI):0};
}
return {progress:1,tension:0};
}
function advanceBoatAnchor(dt){
if(!boatAnchorBusy()||dt<=0)return;
advanceBoatSpray(dt);advanceBoatWaves(dt);
if(boatAnchor.retrieving){
boatAnchor.retrieveElapsed+=dt;
if(boatAnchor.retrieveElapsed>=ANCHOR_RETRIEVE_DURATION){boatAnchor=null;if(boating)startBoatEngines(false);keys.clear();}
return;
}
boatAnchor.elapsed+=dt;
if(boatAnchor.elapsed>=FISH_CAST_DURATION){boatAnchor.casting=false;if(boatAnchor.action==='beach')anchorBoatAtBeach(true);else exitBoat(true);}
}
function drawBoatAnchor(){
const a=boatAnchor;if(!a||a.owner!==profileId||a.level!==ageLevel||a.vessel!==activeVessel)return;
const haul=a.retrieving?anchorRetrievalMotion(a.retrieveElapsed):null;
const t=haul?1-haul.progress:Math.min(1,a.elapsed/FISH_CAST_DURATION),ease=haul?t:t*t*(3-2*t);
const tip={x:a.origin.x,y:a.origin.y},end={x:tip.x+(a.x-tip.x)*ease,y:tip.y+(a.y-tip.y)*ease-(haul?0:Math.sin(t*Math.PI)*30)};
// Rope snaps taut on each pull, relaxing slightly while hands change over.
const loop=haul?(1-haul.tension)*Math.sin(t*Math.PI)*2.5:Math.sin(t*Math.PI)*12;
const points=fishingLinePoints(tip,end,haul?1:t,loop);
ctx.save();ctx.globalAlpha=a.casting||a.retrieving?1:.55;ctx.strokeStyle='#e5d3a1';ctx.lineWidth=1;
ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
// Point the shank along the rope, with its eye attached to the rope's end.
const previous=points[points.length-2],ropeAngle=Math.atan2(end.y-previous.y,end.x-previous.x)-Math.PI/2;
ctx.translate(end.x,end.y);ctx.rotate(ropeAngle+(a.casting?Math.sin(t*Math.PI)*1.2:0));ctx.translate(0,5);
// Settle the flukes into the seabed, then expose them as the anchor is hauled up.
const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
const buried=a.retrieving?1-smooth(haul.progress/.2):a.casting?smooth((t-.85)/.15):1;
if(buried>0){ctx.beginPath();ctx.rect(-10,-9,20,22-buried*12);ctx.clip();}
ctx.strokeStyle='#435d64';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-5,1.7,0,Math.PI*2);ctx.moveTo(0,-3);ctx.lineTo(0,7);ctx.moveTo(-6,2);ctx.quadraticCurveTo(0,13,6,2);ctx.moveTo(-6,2);ctx.lineTo(-6,5);ctx.moveTo(6,2);ctx.lineTo(6,5);ctx.moveTo(-3,-1);ctx.lineTo(3,-1);ctx.stroke();ctx.restore();
if(!a.casting&&!a.retrieving&&a.elapsed<FISH_CAST_DURATION+600){const p=(a.elapsed-FISH_CAST_DURATION)/600;ctx.save();ctx.globalAlpha=(1-p)*.6;ctx.strokeStyle='#e2f8ee';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(a.x,a.y,4+p*12,2+p*5,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
}
function boatDockBerth(landing){return landing===JETSKI_DOCK?JETSKI_MOORING:landing===fishingDock?BOAT_MOORING:landing===SPEEDBOAT_DOCK?SPEEDBOAT_MOORING:ferryBerth(landing);}
// Piers run south from shore: lie alongside them, stern toward land.
function dockedBoatPose(landing,vessel=activeVessel){
const heading=Math.PI/2,position=boatDockBerth(landing);
const pier=activePiers().find(p=>p.dock===landing);
if(pier){
const hull=boatHull(0,0,heading,vessel),beam=Math.max(...hull.map(p=>Math.abs(p[0])));
const stern=Math.min(...hull.map(p=>p[1])),bow=Math.max(...hull.map(p=>p[1]));
const preferred=landing===dock||landing===fishingDock?-1:1,gap=vessel==='ferry'?2.5:4;
let best=null,bestScore=Infinity;
// Keep the ferry snug to the pier and leave a small hull gap. Slide along it,
// rather than pushing the boat sideways out into the harbour.
for(const side of [preferred,-preferred])for(let offset=-80;offset<=80;offset+=2){
const x=side<0?pier.x-beam-gap:pier.x+pier.w+beam+gap,y=position.y+offset;
const overlap=Math.min(y+bow,pier.y+pier.h)-Math.max(y+stern,pier.y);
const score=Math.abs(offset)+(side===preferred?0:6);
if(overlap<10||score>=bestScore||!boatPoseClear(x,y,heading,vessel))continue;
best={x,y,heading};bestScore=score;
}
if(best)return best;
}
return {...clearBoatBerth(position,heading,vessel),heading};
}
function restoreDockedFerryBerth(){
if(activeVessel!=='ferry'||!state.parkedBoat||state.ferryAboard||state.beachAnchor||state.ferryRemaining<=0)return;
// A saved explorer on a pier identifies a docked ferry; offshore and beach
// moorings retain their saved positions.
const landing=[dock,farDock,fishingDock,WATERSPORTS_DOCK,JETSKI_DOCK,...(speedboatUnlocked()?[SPEEDBOAT_DOCK]:[]),...boatIslands.map(l=>l.dock)].find(d=>Math.hypot(state.x-d.x,state.y-d.y)<30&&Math.hypot(boatPosition.x-d.x,boatPosition.y-d.y)<DOCK_BOARD_REACH);
if(!landing)return;
const pier=activePiers().find(p=>p.dock===landing),hull=boatHull(boatPosition.x,boatPosition.y,boatMotion.heading,'ferry');
const gap=boatPosition.x<landing.x?pier.x-Math.max(...hull.map(p=>p[0])):Math.min(...hull.map(p=>p[0]))-(pier.x+pier.w);
if(Math.abs(boatMotion.heading-Math.PI/2)<.001&&Math.abs(gap-2.5)<.001)return;
const berth=dockedBoatPose(landing,'ferry');boatPosition={x:berth.x,y:berth.y};boatMotion.heading=berth.heading;
parkCurrentVessel();state.parkedBoat={...boatPosition,heading:berth.heading,vessel:'ferry'};
}
function nearbyBoatDock(){
const docks=[dock,farDock,fishingDock,WATERSPORTS_DOCK,JETSKI_DOCK,...(speedboatUnlocked()?[SPEEDBOAT_DOCK]:[]),...boatIslands.map(l=>l.dock)];
// Include the approach to the berth, rather than requiring the hull's center
// to squeeze beside the pier. Pick the nearest berth when harbours overlap.
return docks.filter(landing=>Math.hypot(player.x-landing.x,player.y-landing.y)<120).map(landing=>{
const berth=boatDockBerth(landing),distance=Math.hypot(player.x-berth.x,player.y-berth.y);
return {landing,distance,near:Math.hypot(player.x-landing.x,player.y-landing.y)<70||distance<70};
}).filter(d=>d.near).sort((a,b)=>a.distance-b.distance)[0]?.landing;
}
function nearbyBoatShore(){
const near=islandPolys.filter((poly,i)=>!allIslands[i].mainland&&islandShoreDistance(player.x,player.y,poly)<BOAT_SHORE_REACH);
if(!near.length)return null;
let closest=null,best=BOAT_SHORE_REACH+1;
for(let i=0;i<24;i++){
const angle=i*Math.PI/12,dx=Math.cos(angle),dy=Math.sin(angle);
for(let distance=2;distance<best;distance+=2){
const x=player.x+dx*distance,y=player.y+dy*distance;
if(swimmingTimberAt(x,y))break;
const poly=near.find(poly=>inside(x,y,poly));
if(!poly)continue;
const to={x:x+dx*4,y:y+dy*4};
if(distance+4<best&&inside(to.x,to.y,poly)&&canWalkOnGround(x,y)&&canWalkOnGround(to.x,to.y)){
best=distance+4;closest={...to,name:allIslands[islandPolys.indexOf(poly)].name};
}
break;
}
}
return closest;
}
function exitBoat(anchorReady=false){
if(!boating||voyage||boatControlsBusy())return;
const landing=nearbyBoatDock();
if(!landing&&beachApproach()){anchorBoatAtBeach();return;}
const shore=landing?null:nearbyBoatShore();
if(!landing&&!shore){
if(!hasSwimPower()){toast('Move closer to shore to step off the boat.');return;}
if(anchorReady!==true){throwBoatAnchor();return;}
}
sharkFins=[];nextSharkFin=800+Math.random()*1400;
stopFishing();
if(landing){const berth=dockedBoatPose(landing);resetBoatMotion();boatMotion.heading=berth.heading;boatPosition={x:berth.x,y:berth.y};stopBoatPropulsion();}
else boatPosition={x:player.x,y:player.y};
parkCurrentVessel();if(activeVessel==='jetski')state.parkedBoat={...boatPosition,heading:boatMotion.heading,vessel:activeVessel};boating=false;keys.clear();

if(landing){recordIslandArrival(landing.islandId||null);swimming=false;diveAnimation=null;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;player.x=landing.x;player.y=landing.y-(landing===fishingDock?8:18);toast('Boat docked stern-first.');}
else if(shore){
const heading=boatMotion.heading;resetBoatMotion();boatMotion.heading=heading;stopBoatPropulsion();
state.parkedBoat={...boatPosition,heading:boatMotion.heading,vessel:activeVessel};
player.x=shore.x;player.y=shore.y;recordIslandArrival();toast('You stepped ashore on '+shore.name+'.');
}
else{const offset=[[24,10],[-24,10],[0,25],[0,-25]].find(([x,y])=>openSea(player.x+x,player.y+y))||[0,0];startDive({x:player.x+offset[0],y:player.y+offset[1]});return;}
save();updateFishing();canvas.focus({preventScroll:true});
}
function boardOwnBoat(){
if(waterChute?.haul)return;
if(boatUnavailable(activeVessel)){toast('Repairs are underway at the home dock.');return;}
if(state.beachAnchor&&!swimming){returnToAnchoredBoat();return;}
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
if(!canUseCurrentVessel()||(!swimming&&!canBoardIslandBoat())||diveAnimation||shoreClimb||sharkRide?.landing||Math.hypot(player.x-boatPosition.x,player.y-boatPosition.y)>(swimming?44:DOCK_BOARD_REACH))return;
const water=waterChute&&{x:player.x,y:player.y};
retrieveBoatAnchor();state.beachAnchor=null;stopFishing();swimming=false;boating=true;boatPosition=clearBoatBerth(boatPosition,boatMotion.heading);player.x=boatPosition.x;player.y=boatPosition.y;
if(water)startChuteHaul(water);
startBoatEngines();keys.clear();save();updateFishing();canvas.focus({preventScroll:true});warnIfBoatEmpty();
}
function openBeachPassShop(){
if(activeSubmenu!=='water')toggleSubmenu('water');
updateBeachPassGear();
}
function buyBeachPass(){
if(state.beachPass||currentProfile().beachPass===true){state.beachPass=true;currentProfile().beachPass=true;updateBeachPassGear();return;}
if(state.crystals<50)return;
state.crystals-=50;state.beachPass=true;currentProfile().beachPass=true;update();chime();
toast('Beach pass purchased! Anchor any boat near Mainland Beach and go ashore.');
}
function updateBeachPassGear(){
$('#buyBeachPass').disabled=state.beachPass||state.crystals<50;
$('#buyBeachPass').textContent=state.beachPass?'✓ Beach pass owned':'Buy beach pass · 50 ◆';
}
function beachShoreY(x){
for(let i=0;i<beachPoly.length-3;i++){
const a=beachPoly[i],b=beachPoly[i+1];
if(x>=a[0]&&x<=b[0])return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
}
return WORLD.height-100;
}
function onMainlandBeach(){return inside(player.x,player.y,beachPoly);}
function beachApproach(){
if(!boating||beachTransfer||player.x<WORLD.left+20||player.x>WORLD.right-20)return null;
const shore=beachShoreY(player.x),distance=shore-player.y;
return distance>=0&&distance<=105?{x:player.x,y:shore+16}:null;
}
function anchorBoatAtBeach(anchorReady=false){
if(boatControlsBusy())return;
const landing=beachApproach();if(!landing)return;
if(!state.beachPass){openBeachPassShop();toast('Buy a beach pass for 50 crystals to visit Mainland Beach.');return;}
if(anchorReady!==true){throwBoatAnchor('beach');return;}
stopFishing();boatPosition={x:player.x,y:player.y};state.boatIsland=null;
state.beachAnchor={...boatPosition,heading:boatMotion.heading,vessel:activeVessel,landing,anchorPoint:boatAnchor?{x:boatAnchor.x,y:boatAnchor.y}:null};
beachTransfer={elapsed:0,from:{...boatPosition},to:landing,boarding:false};
boating=false;swimming=false;keys.clear();closeMapPanel();save();updateWaterControls();
toast('Anchor down! Your boat is safely moored while you visit the beach.');
}
function canReturnToAnchoredBoat(){
const anchor=state.beachAnchor;
return !!anchor&&canUseCurrentVessel()&&!surfSession&&!volleyball&&!boating&&!swimming&&!dragonFlight&&!wakeboardRide&&!beachTransfer&&onMainlandBeach()&&Math.hypot(player.x-anchor.landing.x,player.y-anchor.landing.y)<70;
}
function returnToAnchoredBoat(){
if(boatUnavailable(activeVessel))return;
if(!canReturnToAnchoredBoat()||!canUseCurrentVessel())return;

stopFishing();keys.clear();const anchor=state.beachAnchor;
beachTransfer={elapsed:0,from:{x:player.x,y:player.y},to:{x:anchor.x,y:anchor.y},boarding:true};save();
}
function advanceBeachTransfer(dt){
if(!beachTransfer)return;
const transfer=beachTransfer;transfer.elapsed+=dt;
const t=Math.min(1,transfer.elapsed/900),ease=t*t*(3-2*t);
player.x=transfer.from.x+(transfer.to.x-transfer.from.x)*ease;player.y=transfer.from.y+(transfer.to.y-transfer.from.y)*ease;
if(t<1)return;
if(transfer.boarding){const anchor=state.beachAnchor;activeVessel=anchor.vessel;boatPosition={x:anchor.x,y:anchor.y};const mooring=boatAnchor;resetBoatMotion();boatAnchor=mooring;boatMotion.heading=anchor.heading;boating=true;startBoatEngines();if(!boatAnchor)restoreBeachAnchor();retrieveBoatAnchor();state.beachAnchor=null;}
beachTransfer=null;keys.clear();save();updateWaterControls();
}
function updateBeachControls(){
$('#mapAnchor').hidden=!beachApproach();
$('#mapAnchor').textContent=state.beachPass?'Anchor & go ashore · Q ↗':'Get beach pass · 50 ◆ ↗';
$('#mapBeachBoat').hidden=!canReturnToAnchoredBoat();
$('#mapBeachPass').hidden=!beachPassApproach()||boating;
}
function drawBeachTransfer(){
const t=beachTransfer.elapsed/900;
character(player.x,player.y-Math.sin(t*Math.PI)*2,false,Math.abs(Math.sin(t*Math.PI*5))*2);
}
function drawBeachAnchorage(){
const anchor=state.beachAnchor;if(!anchor)return;
ctx.save();
const {x,y}=anchor.landing;rect(x-1,y-14,2,17,'#846a46');polygon([[x+1,y-14],[x+13,y-11],[x+1,y-7]],'#df9b62');ctx.restore();
}
$('#mapBeachPass').onclick=openBeachPassShop;$('#buyBeachPass').onclick=buyBeachPass;$('#mapAnchor').onclick=anchorBoatAtBeach;$('#mapBeachBoat').onclick=returnToAnchoredBoat;
function canUseCurrentVessel(){if(boatUnavailable(activeVessel))return false;return activeVessel==='jetski'?state.jetski:activeVessel==='speedboat'?speedboatUnlocked():activeVessel==='ferry'?state.ferryRemaining>0:sponsored();}
function canBoardIslandBoat(){
if(waterChute?.haul||state.beachAnchor||swimming||boating||!canUseCurrentVessel())return false;
const distance=Math.hypot(player.x-boatPosition.x,player.y-boatPosition.y);
if(distance>=DOCK_BOARD_REACH)return false;
return !!state.boatIsland||activeVessel==='ferry'||!!state.parkedBoat&&(activeVessel==='jetski'||distance<=BOAT_SHORE_REACH);
}
function restoreParkedBoat(){
activeVessel=['ferry','speedboat','jetski'].includes(state.parkedBoat?.vessel)?state.parkedBoat.vessel:'fishing';fishingBoatPosition={...BOAT_MOORING};fishingBoatHeading=Math.PI/2;ferryPosition=ferryBerth(dock);ferryHeading=Math.PI/2;
boatPosition=state.parkedBoat?{x:state.parkedBoat.x,y:state.parkedBoat.y}:{...BOAT_MOORING};
speedboatPosition={...SPEEDBOAT_MOORING};speedboatHeading=Math.PI/2;jetskiPosition={...JETSKI_MOORING};jetskiHeading=Math.PI/2;
resetBoatMotion();boatMotion.heading=state.parkedBoat?.heading??Math.PI/2;restoreBeachAnchor();restoreDockedFerryBerth();
}
function visitBoatIsland(index){
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
const island=boatIslands[index];if(!island)return;
if(boating||swimming||!inside(player.x,player.y,islandPolys[locations.length+index])){
toast(`${island.name} has a practice stop. Go ashore to visit it.`);return;
}
stopFishing();keys.clear();openDiscoverySite({...island,ids:[island.practice]});
}
function advanceSwimming(dt){
if(snow){advancePower(dt);return;}
if(ferryCrossing){advancePower(dt);advancePetDragonFire(dt);if(ferryCrossing)advanceCrossing(dt);return;}
if(redlineRace){advancePower(dt);if(redlineRace)advanceRedline(dt);return;}
if(bajaRace){advancePower(dt);if(bajaRace)advanceBaja(dt);return;}
advanceWalkingHop(dt);
advancePower(dt);
advancePetDragonFire(dt);
advanceFerryRide(dt);
if(dt>0&&!document.querySelector('dialog[open]'))ageBoatWake(watersportsRiderWake,dt);
advanceSunbathers(dt);
advanceBeachGust(dt);
advanceBeachLifeguards(dt);
advanceVolleySprayReactions(dt);
advancePetDragonWet(dt);
if(boatAnchor&&!boatAnchorBusy())boatAnchor.elapsed+=dt;
if(waterEntrySplash){
waterEntrySplash.elapsed+=dt;
if(waterEntrySplash.elapsed>=1050||!swimming||waterEntrySplash.owner!==profileId||waterEntrySplash.level!==ageLevel)waterEntrySplash=null;
}
advancePlayerHairEffect(dt);
advanceReturningWakeboardBoat(dt);
advanceRocket(dt);
advanceSurfClock(dt);
advanceFlight(dt);if(planeSession||advanceSkydive(dt))return;
if(waterChute)advanceWaterChute(dt);
if(yachtSwim&&!swimming&&!shoreClimb)yachtSwim=false;
if(yachtSession){advanceYacht(dt);return;}
if(rocketSession){updateWaterControls();return;}
if(wakeboardCrash){advanceWakeboardCrash(dt);updateWaterControls();return;}
advanceSurfing(dt,false);if(surfSession)return;
if(windsurfSession){advanceWindsurfing(dt);updateWaterControls();return;}
if(frisbeeGame){advanceFrisbee(dt);updateWaterControls();return;}
if(volleyball){advanceVolleyball(dt);updateWaterControls();return;}
advanceBeachTransfer(dt);
if(wakeboardRide){advanceWakeboarding(dt);updateWaterControls();return;}
advancePetDragon(dt,false);if(dragonFlight){updateWaterControls();return;}
advanceGoggleToss(dt);
advanceTimberStep(dt);
// Only the rider waits for the anchor; ambient world updates keep running.
if(boatAnchorBusy()){
advanceLochDragon(dt);advanceBlueMarlin(dt);advanceSharkFins(dt);
advanceBoatAnchor(dt);updateWaterControls();return;
}
advanceBoatMotion(dt);
advanceShoreRecovery(dt);
advanceSwimMotion(dt);
if(shoreClimb){
shoreClimb.elapsed+=dt;const t=Math.min(1,shoreClimb.elapsed/650),pull=Math.max(0,(t-.25)/.75),ease=pull*pull*(3-2*pull);
player.x=shoreClimb.from.x+(shoreClimb.to.x-shoreClimb.from.x)*ease;player.y=shoreClimb.from.y+(shoreClimb.to.y-shoreClimb.from.y)*ease;
if(t===1){
recordIslandArrival();
const water=shoreClimb.from;shoreClimb=null;shoreRecovery=null;timberStep=null;beachTransfer=null;swimming=false;startGoggleToss(water);keys.clear();save();}
}
else if(sharkRide&&swimming)advanceSharkRide(dt);
else if(diveAnimation){
const dive=diveAnimation;dive.elapsed+=dt;
// Reach the landing point when the airborne pose first meets the surface.
const travel=Math.min(1,dive.elapsed/434);
player.x=dive.from.x+(dive.to.x-dive.from.x)*travel;player.y=dive.from.y+(dive.to.y-dive.from.y)*travel;
if(dive.elapsed>=434&&!dive.impacted){
dive.impacted=true;waterEntrySplash={x:dive.to.x,y:dive.to.y,elapsed:dive.elapsed-434,owner:profileId,level:ageLevel,scale:dive.style==='dive'?1.7:2.2};
}
if(dive.elapsed>=700)diveAnimation=null;
}
else if(swimming&&!swimmingTimberAt(player.x,player.y)&&islandPolys.some(poly=>inside(player.x,player.y,poly))){swimming=false;if(canWalk(player.x,player.y)){recordIslandArrival();startGoggleToss();save();}else swimming=true;}
if(boating)boatPosition={x:player.x,y:player.y};
advanceLochDragon(dt);advanceBlueMarlin(dt);advanceSharkFins(dt);if(swimming&&!sharkRide){latchLochDragon();latchBlueMarlin();latchShark();}updateWaterControls();
}
function suggestionMarkup(text){
const parts=text.replace(/\s*↗\s*$/,'').split(' · ');
const key=parts.length>1?(parts[0]==='E'?parts.shift():parts.pop()):'Go';
return `<span class="suggestion-label">${escapeHTML(parts.join(' · '))}</span><span class="suggestion-separator" aria-hidden="true"> - </span><kbd>${escapeHTML(key)}</kbd>`;
}
function setSuggestionContent(button,text){
if(button.suggestionText===text)return;
button.suggestionText=text;
button.textContent=text;
button.innerHTML=suggestionMarkup(text);
}
function updateSpeedGauge(velocity,maximum,reverse=velocity<0){
const speed=Math.min(100,Math.round(Math.abs(velocity)/maximum*100));
$('#boatSpeedValue').textContent=`${reverse?'REV ':''}${speed}%`;
$('#boatSpeedBar').style.width=`${speed}%`;
$('#boatSpeedGauge').setAttribute('aria-valuenow',String(speed));
$('#boatSpeedGauge').setAttribute('aria-valuetext',`${speed}% of top speed${reverse?', reversing':''}`);
}
function updateBoatInstruments(){
const vehicle=snow?.sled?'Snowmobile':'Boat';
$('#boatInstruments').setAttribute('aria-label',vehicle+' instruments');
$('#boatSpeedInstrument').setAttribute('aria-label',vehicle+' speed');
$('#boatSpeedGauge').setAttribute('aria-label',vehicle+' speed as a percentage of top speed');
if(snow){
$('#boatInstruments').hidden=!snow.sled;
$('#boatSpeedInstrument').hidden=!snow.sled;
$('#boatTrimInstrument').hidden=$('#boatFuelInstrument').hidden=true;
$('#planeThrottleInstrument').hidden=$('#ferryTimerInstrument').hidden=true;
if(snow.sled)updateSpeedGauge(snow.sled.speed,snowmobileTopSpeed);
return;
}
// A taxiing floatplane shares the speed and gas gauges, with a throttle lever for trim.
const plane=planeOnWater();
$('#planeThrottleInstrument').hidden=!plane;
if(plane){
const p=planeSession,fuel=adminMode?100:currentProfile().planeFuel,speed=Math.min(100,Math.round(Math.abs(p.speed)/PLANE_LIFTOFF*100)),throttle=Math.round(p.throttle*100);
$('#boatInstruments').hidden=false;$('#ferryTimerInstrument').hidden=true;$('#boatTrimInstrument').hidden=true;
$('#boatFuelInstrument').hidden=false;$('#boatSpeedInstrument').hidden=false;
$('#boatFuelValue').textContent=adminMode?'∞':`${Math.ceil(fuel)}%`;$('#boatFuelBar').style.width=`${fuel}%`;
$('#boatFuelGauge').setAttribute('aria-valuenow',String(Math.ceil(fuel)));$('#boatFuelInstrument').setAttribute('data-level',fuel<=20?'low':'ready');
$('#boatSpeedValue').textContent=`${p.speed<-.5?'REV ':''}${speed}%`;$('#boatSpeedBar').style.width=`${speed}%`;
$('#boatSpeedGauge').setAttribute('aria-valuenow',String(speed));
$('#boatSpeedGauge').setAttribute('aria-valuetext',`${speed}% of takeoff speed${p.speed<-.5?', reversing':''}`);
$('#planeThrottleValue').textContent=`${throttle}%`;$('#planeThrottleBar').style.width=`${throttle}%`;
$('#planeThrottleGauge').setAttribute('aria-valuenow',String(throttle));
$('#planeThrottleGauge').setAttribute('aria-valuetext',`${throttle}%. Space raises the throttle; Shift+Space lowers it.`);
$('#planeThrottleLever').setAttribute('transform',`rotate(${-40+throttle*.8} 32 45)`);
return;
}
const showTimer=state.ferryRemaining>0||boating&&activeVessel==='ferry';
$('#boatInstruments').hidden=!boating&&!showTimer;
$('#ferryTimerInstrument').hidden=!showTimer;
$('#ferryTimeValue').textContent=formatRideTime(state.ferryRemaining);
$('#ferryTimeGauge').setAttribute('aria-valuenow',String(Math.ceil(state.ferryRemaining/1000)));
$('#ferryTimeGauge').setAttribute('aria-valuemax',String(FERRY_RIDE_DURATION/1000));
$('#ferryTimeBar').style.width=`${state.ferryRemaining/FERRY_RIDE_DURATION*100}%`;
$('#ferryTimerInstrument').setAttribute('data-level',state.ferryRemaining<=60000?'low':'ready');
$('#boatFuelInstrument').hidden=!boating||activeVessel==='ferry';
$('#boatSpeedInstrument').hidden=!boating;$('#boatTrimInstrument').hidden=!boating||activeVessel==='jetski';
if(!boating)return;
const fuel=activeVessel==='ferry'?100:currentProfile().fuel[activeVessel];
$('#boatFuelValue').textContent=`${Math.ceil(fuel)}%`;
$('#boatFuelBar').style.width=`${fuel}%`;
$('#boatFuelGauge').setAttribute('aria-valuenow',String(Math.ceil(fuel)));
$('#boatFuelInstrument').setAttribute('data-level',fuel<=20?'low':'ready');
updateSpeedGauge(boatMotion.velocity||0,boatTopSpeed(4),boatMotion.velocity<-.5);
const trim=boatTrimLevel();
$('#boatTrimValue').textContent=`${trim} / 5`;
$('#boatTrimBar').style.width=`${trim*20}%`;
$('#boatTrimGauge').setAttribute('aria-valuenow',String(trim));
$('#boatTrimGauge').setAttribute('aria-valuetext',`${trim} of 5. Space changes motor trim.`);
$('#boatTrimMotor').setAttribute('transform',`rotate(${-trim*6} 32 25)`);
}
function updateWaterControls(){
$('#mapVillage').hidden=!canVisitVillage();
$('#villagePass').hidden=!currentProfile().villagePass;
updateFerryPassUI();updateSailingWindUI();
if(activeVessel==='ferry'&&!boating&&state.ferryRemaining<=0&&!beachTransfer){const hadPose=!!state.ferryPose;returnExpiredFerry();if(hadPose)save();}
$('#mapBoatTrim').hidden=!boating||fishingActive||activeVessel==='jetski';$('#mapBoatTrim').disabled=!vesselHasPower()||boatControlsBusy()||!!beachTransfer||!!voyage;
$('#mapFishingReel').hidden=!fishingActive||!hookedFish;
$('#stopFishing').hidden=!fishingActive;
$('#mapDockFishing').hidden=!canFishAtDock()||fishingActive;
$('#mapFishingBoat').hidden=!sponsored()||!canFishAtDock();
$('#mapFishingBoat').disabled=false;
updateBoatInstruments();
updateVolleyballUI();updateFrisbeeUI();
updateBeachControls();
updateWakeboardUI();
$('#mapDragonMount').hidden=!canMountPetDragon();$('#mapDragonLand').hidden=!dragonFlight;$('#mapDragonLand').disabled=!['flying','swimming'].includes(dragonFlight?.stage);setSuggestionContent($('#mapDragonLand'),dragonFlight?.stage==='swimming'?'Take off · X ↗':dragonFlight?.stage==='flying'&&petDragonSwimWater(player.x,player.y)?'Swim dragon · X ↗':'Land dragon · X ↗');$('#mapDragonHome').hidden=!dragonFlight;
if(!swimming){sharkFins=[];clearSharkRide();resetSwimMotion();}
$('#mapSharkExit').hidden=!sharkRide||!!sharkRide.landing;
setSuggestionContent($('#mapSharkExit'),sharkRide?.kind==='marlin'?'Hop off marlin · X ↗':sharkRide?.kind==='dragon'?'Hop off monster · X ↗':'Hop off shark · X ↗');
const exitDock=boating&&nearbyBoatDock();
const landingIsland=exitDock?boatIslands.find(island=>island.id===exitDock.islandId):boating&&!beachApproach()&&nearbyBoatShore();
$('#mapDive').hidden=(!walkableTimberAt(player.x,player.y)&&!canFishAtDock())||!shoreDiveTarget();$('#mapBoatExit').hidden=!boating||!!boatAnchor?.retrieving;$('#mapBoatExit').disabled=boatControlsBusy();setSuggestionContent($('#mapBoatExit'),boatAnchorCasting()?'Throwing anchor · X ↗':landingIsland?'Step onto '+landingIsland.name+' · X ↗':activeVessel==='ferry'?'Exit ferry · X ↗':'Exit boat · X ↗');$('#mapBoatBoard').hidden=(!swimming&&!canBoardIslandBoat())||!canUseCurrentVessel()||!!diveAnimation||Math.hypot(player.x-boatPosition.x,player.y-boatPosition.y)>(swimming?44:DOCK_BOARD_REACH);
const hint=wakeboardRide?.pickup?wakeboardPickupHint(wakeboardRide.pickup):wakeboardCrash?.kind==='release'?'WATERSPORTS · Dropping the rope…':wakeboardCrash?'WIPEOUT · The boat is completing its route back to the watersports dock.':wakeboardRide?(wakeboardRide.equipment==='waterskis'?'WATERSKIS · Arrows / WASD steer the rider':'WAKEBOARD · Arrows / WASD to carve · Space at the lip to jump · High jumps · Space ×1/2/3 for 360/540/720 · F front roll · B back roll · Hold R for Superman, release to land')+' · X drops the rope to swim.':dragonFlight?.stage==='swimming'?'DRAGON SWIM · Arrows / WASD swim · X or Take off flies again · Swim toward a beach to climb ashore.':dragonFlight?'DRAGON FLIGHT · Arrows / WASD fly · X lands on ground or water · Return to cottage brings you home.':shoreRecovery?'SHORE · '+(shoreRecovery.elapsed<1000?'Catching your breath…':shoreRecovery.elapsed<1450?'Shaking it off…':'Getting back up…'):shoreClimb?'SHORE · Pulling yourself onto the beach…':sharkRide?.landing?'SHORE LANDING · Your mount dives as you roll onto the beach.':sharkRide?.kind==='marlin'?'BLUE MARLIN RIDE · Arrows / WASD steer · X or Hop off to swim · Head to shore to land.':sharkRide?.kind==='dragon'?'LOCH NESS MONSTER · Arrows / WASD steer · X or Hop off to swim · Ride toward shore to roll onto land.':sharkRide?'SHARK RIDE · Arrows / WASD steer · X or Hop off to swim · Ride toward shore to roll onto land.':swimming?(sponsored()?'SWIMMING · Get close to a shark or blue marlin to ride · Arrows / WASD swim · E beside your boat to climb in · Swim onto shore to walk.':'SWIMMING · Get close to a shark or blue marlin to ride · Arrows / WASD swim · Swim onto shore to walk.'):fishingActive?'FISHING · Click water to cast · Arrows aim; Enter/Space casts · Tap R to reel · Esc stops fishing.':boating?(activeVessel==='ferry'&&state.ferryRemaining<=0?'FERRY RIDE ENDED · The ferry is stopped. X exits; it returns to the main dock after you leave.':activeVessel!=='ferry'&&!vesselHasPower()?'OUT OF GAS · Press F to fish and refill your tank. X exits your boat.':`BOAT · Up/W forward · Down/S brake then reverse · Left/Right or A/D steer · ${activeVessel==='jetski'?'':'Space trim '+boatTrimLevel()+'/5'+(boatTrimLevel()===5?' · ROOSTER TAIL':'')+' · '}F to fish · X or Exit boat to get out.`):'ISLAND · Walk off the shoreline to dive & swim · X or Dive near shore · Visit the fishing dock to fish.';
if(windsurfSession||waterChute?.haul){$('#mapBoatBoard').hidden=true;$('#mapDive').hidden=true;}
const sailingHint=windsurfSession?'SAILING · Wind NW ↘ SE · Up/W catches wind · Space sheets in on a beam reach · Down/S slows · Left/Right or A/D steer · X returns to the Sailing dock.':hint;
$('#mapBoatFish').disabled=!!waterChute?.haul;
const controlsHint=waterChute?.haul?'Pulling in the parachute…':planeOnWater()?planeWaterHint(planeSession):sailingHint;
if($('#waterControls').textContent!==controlsHint)$('#waterControls').textContent=controlsHint;
}
function stopFishing(){const restart=fishingActive&&boating;fishingActive=false;if(restart)startBoatEngines(false);$('#mapFishingReel').hidden=true;pendingCast=null;hookedFish=null;fishingSplash=null;keys.clear();$('#fishingFeedback').hidden=true;$('#stopFishing').hidden=true;$('#mapBoatFish').hidden=!boating;canvas.setAttribute('aria-label','Seventeen-island map. Move with arrows or WASD. Swim, sail, or ride to the outer islands. Press E to interact.');}
function updateFishing(){updateWaterControls();
setSuggestionContent($('#mapBoatFish'),activeVessel==='ferry'?'Fish from ferry · F ↗':'Fish from boat · F ↗');$('#mapBoatFish').hidden=!boating||fishingActive;
$('#buyRod').textContent=sponsored()?'✓ Sponsored · Unlimited bait':state.bait?'Bait ready · '+state.bait+' casts':'Buy 5 bait · 5 ◆';
$('#buyRod').hidden=state.fishingLure||sponsored();
$('#buyRod').disabled=state.fishingLure||sponsored()||state.bait>0||state.crystals<5;
$('#buyLure').textContent=state.fishingLure?'✓ Lures owned':'Buy lures · 20 ◆';
$('#buyLure').hidden=sponsored()&&!state.fishingLure;
$('#buyLure').disabled=state.fishingLure||state.crystals<20;

updateCatchHistory();
}
function updateCatchHistory(){
const total=Object.values(currentProfile().lifetimeCatches).reduce((sum,count)=>sum+count,0);
$('#fishCatchTotal').textContent=`${total} fish caught across all ages and adventures.`;
const retired=[['barracuda','Barracuda'],['stingray','Stingray'],['marlin','Blue Marlin']].filter(([id])=>currentProfile().lifetimeCatches[id]>0).map(([id,name])=>({id,name,icon:'🐟'}));
$('#fishBadges').innerHTML=[...fishSpecies.filter((f,i)=>i<3||i>=6||currentProfile().lifetimeCatches[f.id]>0),...retired].map(f=>{const count=currentProfile().lifetimeCatches[f.id]||0;return `<li class="fish-badge ${count?'caught':'uncaught'}"><span aria-hidden="true">${count?f.icon:'?'}</span><strong>${f.name}</strong><small>${count?'Lifetime × '+count:'Not caught yet'}</small></li>`;}).join('');
}
function openFishing(){
if(!requireActivityPower())return;
if(boatControlsBusy())return;
if(beachTransfer||volleyball||frisbeeGame)return;
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
if(voyage||swimming||shoreRecovery)return;closeMapPanel();if(!boating){player.x=fishingDock.x;player.y=fishingDock.y-8;}keys.clear();save();pendingCast=null;hookedFish=null;fishingSplash=null;lastCatch=null;updateFishing();$('#fishingFeedback').textContent=state.fishingLure?'Your lures let you cast without using bait.':sponsored()?'Your sponsor supplies unlimited bait. Cast as often as you like!':state.bait?'Watch for underwater shadows and brief surface ripples. Lead a fish and cast into its path!':'Buy five bait for 5 crystals to get five casts. Each cast uses one bait, hit or miss.';fishingActive=true;if(boating)stopBoatPropulsion();$('#fishingFeedback').hidden=false;$('#stopFishing').hidden=false;chooseFishingZone();fishingAim={x:fishingZone.x+80,y:fishingZone.y+48};canvas.setAttribute('aria-label','Fishing on the island map. Click water to cast. Arrows aim; Enter or Space casts; tap R repeatedly to reel a hooked fish; Escape stops fishing.');$('#mapBoatFish').hidden=true;canvas.focus({preventScroll:true});draw();
}
function buyRod(){if(state.fishingLure||sponsored()||state.bait>0||state.crystals<5)return;state.crystals-=5;state.bait=5;update();$('#fishingFeedback').textContent='Five fresh baits! Aim ahead of a swimming fish and cast.';}
function buyLure(){if(state.fishingLure||state.crystals<20)return;state.crystals-=20;state.fishingLure=true;update();$('#fishingFeedback').textContent='Lures ready! Cast without using bait. Shore catches stay the same; boats reach larger fish.';}
function chooseFishingZone(){
if(!boating){fishingZone={x:30,y:270};return;}
const options=[[20,20],[-175,20],[20,-125],[-175,-125],[-80,30],[-80,-130]].map(([x,y])=>({x:Math.max(WORLD.left+10,Math.min(WORLD.right-170,player.x+x)),y:Math.max(10,Math.min(WORLD.height-110,player.y+y))}));
fishingZone=options.find(z=>[0,40,80,120,150].every(x=>[0,35,70,100].every(y=>!islandPolys.some(p=>inside(z.x+x,z.y+y,p)))))||{x:30,y:270};
}
function castFishing(x,y){
if(!fishingActive||pendingCast||hookedFish||!hasSwimPower())return;
if(!state.fishingLure&&!sponsored()&&!state.bait){$('#fishingFeedback').textContent='Out of bait! Buy five more bait for 5 crystals.';return;}
if(islandPolys.some(p=>inside(x,y,p))){$('#fishingFeedback').textContent='Aim for the open water.';return;}
if(!Number.isFinite(x)||!Number.isFinite(y)||x<WORLD.left||x>WORLD.right||y<0||y>WORLD.height)return;
if(!state.fishingLure&&!sponsored())state.bait--;pendingCast={x,y,elapsed:0,origin:{x:fishingAngler().x+4,y:fishingAngler().y-9},lure:state.fishingLure};lastCatch=null;update();$('#fishingFeedback').textContent='Backswing… watch the line unfurl. Lead the fish’s path!';
}
function reelFishing(){
if(!fishingActive||!hookedFish||document.querySelector('dialog[open]'))return;
if(hookedFish.idle>=2000||hookedFish.elapsed-hookedFish.lastPull<140)return;
hookedFish.idle=0;hookedFish.lastPull=hookedFish.elapsed;
hookedFish.target=Math.min(1,hookedFish.target+1/6);
$('#fishingFeedback').textContent=`Reeling in ${hookedFish.fish.name} · ${Math.round(hookedFish.target*100)}% · Keep tapping R!`;
}
$('#mapFishingReel').onclick=()=>{reelFishing();canvas.focus({preventScroll:true});};
function landHookedFish(){
const hit=hookedFish.fish;hookedFish=null;
state.catches={...state.catches,[hit.id]:(state.catches[hit.id]||0)+1};
const lifetime=currentProfile().lifetimeCatches;lifetime[hit.id]=(lifetime[hit.id]||0)+1;
const [minimum,maximum]=hit.gas||[2,5],gas=minimum+Math.floor(Math.random()*(maximum-minimum+1));
const tank=boating&&activeVessel!=='ferry'?activeVessel:null;
const added=tank?Math.min(gas,100-currentProfile().fuel[tank]):gas;
if(tank)currentProfile().fuel[tank]+=added;else currentProfile().reserveGas+=gas;
lastCatch=hit;chime();
$('#fishingFeedback').textContent=`Caught a ${hit.name}! Lifetime: ${lifetime[hit.id]}. +${Math.round(added)}% gas ${tank?'to your tank':'to reserve'}. ${state.fishingLure?'Lures ready—keep casting!':sponsored()?'Unlimited bait—keep casting!':state.bait?state.bait+' casts left.':'Bait is gone—refill for 5 crystals.'}`;
update();checkSponsorship();
}
function advanceFishing(dt){
if(!fishingActive){pendingCast=null;hookedFish=null;return;}
if(document.querySelector('dialog[open]'))return;
fishingTime+=dt;if(fishingSplash){fishingSplash.elapsed+=dt;if(fishingSplash.elapsed>900)fishingSplash=null;}
if(hookedFish){
hookedFish.elapsed+=dt;hookedFish.idle+=dt;
if(hookedFish.idle>=2000){hookedFish=null;$('#fishingFeedback').textContent='The fish shook free! Tap R repeatedly to reel; two seconds without reeling lets it escape.';updateFishing();}
else{hookedFish.progress=Math.min(hookedFish.target,hookedFish.progress+dt/900);if(hookedFish.progress>=1-1e-9)landHookedFish();}
}
if(pendingCast){pendingCast.elapsed+=dt;if(pendingCast.elapsed>=FISH_CAST_DURATION){const cast=pendingCast;pendingCast=null;fishingSplash={x:cast.x,y:cast.y,elapsed:0};const hit=fishingTargets().find(f=>((cast.x-f.x)/f.radius)**2+((cast.y-f.y)/(f.radius*.65))**2<=1);
if(hit){hookedFish={fish:hit,from:{x:cast.x,y:cast.y},elapsed:0,idle:0,lastPull:-Infinity,target:0,progress:0};$('#fishingFeedback').textContent=`${hit.name} hooked! Tap R repeatedly to reel it in. Don't pause for two seconds!`;}
else $('#fishingFeedback').textContent=`Splash! The fish slipped past. Aim a little ahead. ${state.fishingLure?'Lures ready—try again!':sponsored()?'Unlimited bait—try again!':state.bait?state.bait+' casts left.':'Out of bait—refill for 5 crystals.'}`;
update();checkSponsorship();}}
}
function fishingLinePoints(tip,bait,flight,loop){
const dx=bait.x-tip.x,dy=bait.y-tip.y,length=Math.hypot(dx,dy)||1;
return Array.from({length:33},(_,i)=>{const u=i/32,envelope=Math.sin(Math.PI*u),wave=Math.sin(u*Math.PI*3-flight*12)*loop*envelope;return {x:tip.x+dx*u-dy/length*wave,y:tip.y+dy*u+dx/length*wave+envelope*length*.08*(1-flight)};});
}
function fishingCastPose(cast){
const t=Math.max(0,Math.min(1,cast.elapsed/FISH_CAST_DURATION)),origin=cast.origin||{x:fishingAngler().x+4,y:fishingAngler().y-9};
const heading=Math.atan2(cast.y-origin.y,cast.x-origin.x),windup=Math.min(1,t/.22),flight=Math.max(0,Math.min(1,(t-.22)/.78));
const side=Math.cos(heading)>=0?1:-1;
const angle=t<.22?heading-side*(1.4+Math.sin(windup*Math.PI/2)*1.3):heading+side*(-2.7*Math.exp(-flight*9)+Math.sin(flight*11)*.18*Math.exp(-flight*4));
// Both hands travel with the rod through the backswing and forward release.
const baseY=fishingAngler().y-(boating?6:0);
const hand={x:origin.x-4+side*6.6+Math.cos(angle)*1.7,y:baseY-12+Math.sin(angle)*4.5};
const lean=.21*Math.sin(windup*Math.PI/2)*Math.exp(-flight*8)-.14*Math.sin(flight*Math.PI*2)*Math.exp(-flight*2);
const tip={x:hand.x+Math.cos(angle)*25,y:hand.y+Math.sin(angle)*25};
const start={x:hand.x+Math.cos(heading-side*2.7)*28,y:hand.y+Math.sin(heading-side*2.7)*28};
const bait=t<.22?{x:tip.x+Math.cos(angle-.8)*5,y:tip.y+Math.sin(angle-.8)*5}:{x:start.x+(cast.x-start.x)*flight,y:start.y+(cast.y-start.y)*flight-Math.sin(flight*Math.PI)*Math.min(45,Math.hypot(cast.x-start.x,cast.y-start.y)*.3)};
const loop=t<.22?6:Math.sin(flight*Math.PI)*18+Math.sin(flight*16)*7*(1-flight);
const line=fishingLinePoints(tip,bait,flight,loop);
return {t,hand,tip,bait,line,side,lean,bend:Math.sin(t*Math.PI*2)*8};
}
// Species anatomy is drawn in local coordinates so fins, tails, and arms move independently.
function drawFishAnatomy(f){
const c=ctx,beat=f.tail||0,time=fishingTime*.008;
const shape=(points,color)=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
const eye=(x,y)=>{c.fillStyle='#e7dfb0';c.beginPath();c.arc(x,y,1.15,0,Math.PI*2);c.fill();c.fillStyle='#182f37';c.beginPath();c.arc(x+.25,y,.6,0,Math.PI*2);c.fill();};
const stroke=(color,width,draw)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();draw();c.stroke();};
if(f.id==='octopus'){
// Eight tapered, curling arms, individual suckers, and luminous blue rings.
for(let arm=0;arm<8;arm++){
 const angle=arm*Math.PI/4,sway=Math.sin(time+arm*.8)*.3,reach=12+(arm%3)*2;
 const x=Math.cos(angle)*reach,y=Math.sin(angle)*reach*.68;
 stroke('#92663f',2.7,()=>{c.moveTo(Math.cos(angle)*3,Math.sin(angle)*3);c.bezierCurveTo(x*.5-y*.3,y*.5+x*.15,x-y*sway,y+x*sway,x+Math.sin(time+arm)*2,y-2);});
 for(let i=1;i<4;i++){const t=i/4;c.fillStyle='#dfbe87';c.beginPath();c.arc(x*t,y*t,.65,0,Math.PI*2);c.fill();}
}
c.fillStyle='#c39a5e';c.beginPath();c.ellipse(0,-1,6,7,.2,0,Math.PI*2);c.fill();
c.fillStyle='#e1b973';c.beginPath();c.ellipse(1,-3,3,4,.2,0,Math.PI*2);c.fill();
for(let i=0;i<11;i++){const angle=i*2.4,r=2+(i%3)*1.4;stroke('#3460b6',.9,()=>c.ellipse(Math.cos(angle)*r,Math.sin(angle)*r-1,1.15,.9,angle,0,Math.PI*2));}
eye(3,2);eye(-2,3);return;
}
if(f.id==='stingray'){
const flap=beat*3;
c.fillStyle='#7c8199';c.beginPath();c.moveTo(11,0);c.bezierCurveTo(4,-5,-1,-11+flap,-13,-13+flap);c.quadraticCurveTo(-8,-3,-9,0);c.quadraticCurveTo(-8,3,-13,13-flap);c.bezierCurveTo(-1,11-flap,4,5,11,0);c.fill();
c.fillStyle='#aaa8b5';c.beginPath();c.ellipse(1,0,6,4,0,0,Math.PI*2);c.fill();
stroke('#646a83',1.3,()=>{c.moveTo(-6,0);c.bezierCurveTo(-16,2,-22,beat*5,-29,beat*6);});
stroke('#b8b7c2',.6,()=>{c.moveTo(4,0);c.quadraticCurveTo(-3,-4,-10,-10+flap);c.moveTo(4,0);c.quadraticCurveTo(-3,4,-10,10-flap);});
for(let i=0;i<9;i++){c.fillStyle='#d2c8ba';c.beginPath();c.arc(-6+i%3*4,-5+Math.floor(i/3)*5,.55,0,Math.PI*2);c.fill();}eye(5,-2);eye(5,2);return;
}
const shark=f.id==='shark',marlin=f.id==='marlin',snook=f.id==='snook';
const tier=Math.floor(FISH_IDS.indexOf(f.id)/3),length=marlin?18:shark?22:tier===0?12:tier===1?15:tier===2?20:23,depth=f.id==='tuna'?8:shark?6:snook?5:tier===0?4:4.5;
const back=shark?'#607a89':marlin?'#306895':f.color||'#7d9e9b';
const belly=shark?'#cbd6ce':marlin?'#a0d2d3':snook?'#d4d7b0':'#d2ddd1';
// Flexing forked/crescent tail, separate from the body.
c.save();c.translate(-length+3,0);c.rotate(beat*.22);
shape([[3,0],[-9,-(shark||marlin?10:7)],[-6,-2],[-4,0],[-6,2],[-9,shark||marlin?10:7]],back);c.restore();
shape([[-5,-2],[-4,-(shark?15:marlin?12:7)],[2,-(marlin?11:4)],[7,-2]],back);
shape([[2,2],[-4,shark?12:8],[4,5],[8,1]],back);
if(marlin)for(let i=0;i<5;i++)stroke('#4a9abd',.5,()=>{c.moveTo(-4+i*2,-3);c.lineTo(-4+i*2,-10+i);});
c.fillStyle=back;c.beginPath();c.moveTo(-length,0);c.bezierCurveTo(-length+6,-depth-1,length-7,-depth-2,length,0);c.bezierCurveTo(length-6,depth+1,-length+6,depth,-length,0);c.fill();
c.fillStyle=belly;c.beginPath();c.moveTo(-length+2,1);c.quadraticCurveTo(0,depth+3,length-1,0);c.quadraticCurveTo(2,depth-1,-length+2,1);c.fill();
stroke(snook?'#384f46':'#afc4bc',snook?1.1:.55,()=>{c.moveTo(-length+4,0);c.quadraticCurveTo(0,-.5,length-3,.3);});
if(['bass','trout','wahoo','kingfish'].includes(f.id))for(let i=0;i<7;i++){const x=-length+5+i*(length*2-10)/7;stroke('#456b6c',.8,()=>{c.moveTo(x,-depth*.55);c.lineTo(x+1,depth*.35);});}
if(f.id==='redfish'){c.fillStyle='#344f4b';c.beginPath();c.arc(-length+5,0,1.6,0,Math.PI*2);c.fill();}
if(f.id==='catfish')for(const side of [-1,1])stroke('#536c67',.65,()=>{c.moveTo(length-1,1);c.quadraticCurveTo(length+5,side*5,length+9,side*6);});
if(f.id==='tuna')for(let i=0;i<4;i++)shape([[-12+i*4,-4],[-14+i*4,-7],[-10+i*4,-4]],'#e0c868');
if(f.id==='barracuda'){
for(let i=0;i<8;i++){const x=-12+i*3;stroke('#4f7475',.75,()=>{c.moveTo(x,-2.1);c.lineTo(x+1,-.5);});}
shape([[length-2,0],[length+4,1],[length,2],[length-5,1]],'#b7cbc0');
for(let i=0;i<3;i++)shape([[length-3+i,1],[length-2.5+i,2],[length-2+i,1]],'#e7eee0');
}
if(marlin){shape([[length-3,-1],[length+15,-1],[length+4,.1],[length-3,1]],'#6b9aaf');for(let i=0;i<7;i++)stroke('#82c2d1',.65,()=>{const x=-10+i*3;c.moveTo(x,-2.3);c.lineTo(x+1,1.5);});}
const gills=shark?5:2;for(let i=0;i<gills;i++)stroke('#435e64',.45,()=>{const x=length-8-i*1.2;c.moveTo(x,-depth*.6);c.quadraticCurveTo(x-1,0,x,depth*.6);});
eye(length-3,-1);
stroke('#38535a',.45,()=>{c.moveTo(length-3,1.6);c.lineTo(length,1);});
// Broken highlights suggest scales without turning the swimmer into a flat symbol.
for(let i=0;i<8;i++){c.fillStyle='#e4e9cc66';c.fillRect(-length+6+i*2.5,-1.7+(i%2)*.5,.8,.45);}
}
function drawSwimmingFish(f){
if(!f.nearSurface)return;
const c=ctx;c.save();c.translate(f.x,f.y);c.scale(f.direction,1);c.rotate(Math.sin(fishingTime*.004)*.035);
// The complete anatomy remains water-tinted and submerged.
c.save();c.globalAlpha=.22+f.surface*.25;drawFishAnatomy(f);c.restore();
if(f.surface>.12){
// Only a narrow strip of anatomy breaks the water during a surface pass.
c.save();c.globalAlpha=f.surface*.8;c.beginPath();c.rect(-40,-3-f.surface*3,85,4+f.surface*2);c.clip();drawFishAnatomy(f);c.restore();
c.globalAlpha=f.surface*.5;c.strokeStyle='#d7efe6';c.lineWidth=.6;
for(let i=0;i<3;i++){c.beginPath();c.ellipse(-6-i*5,2+i,9+i*5,1.3+i*.7,0,.15,Math.PI*.95);c.stroke();}
}
c.restore();
}

function fishingAngler(){
const height=boating?(boatMotion.waveHeight||0):0;
if(boating&&activeVessel==='ferry')return {x:player.x-Math.cos(boatMotion.heading)*19,y:player.y-Math.sin(boatMotion.heading)*19-height-FERRY_DECK_OFFSET};
return {x:player.x,y:player.y-height};
}
function hookedFishingPose(){
const angler=fishingAngler(),h=hookedFish,pull=Math.max(0,1-(h.elapsed-h.lastPull)/420),time=h.elapsed/1000;
const dx=h.from.x-angler.x,dy=h.from.y-angler.y,length=Math.hypot(dx,dy)||1,side=dx>=0?1:-1;
const struggle=(Math.sin(time*19)*4+Math.sin(time*31)*2)*(1-h.progress*.65);
const fish={...h.fish,x:h.from.x+(angler.x+side*20-h.from.x)*h.progress-dy/length*struggle,y:h.from.y+(angler.y+12-h.from.y)*h.progress+dx/length*struggle,tail:Math.sin(time*28),surface:1,nearSurface:true};
const lean=.12+pull*.32,hand={x:angler.x+side*(7.5-lean*8),y:angler.y-(boating?6:0)-12-pull*5};
const tip={x:hand.x+side*(17-pull*12),y:hand.y-19-pull*15};
return {fish,pull,lean,side,hand,tip,time};
}
// One detailed angler supplies idle, casting, and reeling poses on shore and every boat.
function drawFishingAngler(p,reeling=false){
const angler=fishingAngler(),baseY=angler.y-(boating?6:0),colors=characterColors(),side=p.side;
const load=reeling?p.pull:Math.sin(p.t*Math.PI)**2;
const breath=Math.sin(fishingTime*.0035)*.32;
const angle=-side*p.lean,pivot={x:angler.x-side*load*.9,y:baseY-2+load+breath};
const bodyPoint=(x,y)=>[pivot.x+x*Math.cos(angle)-y*Math.sin(angle),pivot.y+x*Math.sin(angle)+y*Math.cos(angle)];
const reel=[p.hand.x-side*1.2,p.hand.y+2.4];
const crank=reeling?(1-p.pull)*Math.PI*4:0;
const reelHand=[reel[0]+side*Math.cos(crank)*2.3,reel[1]+Math.sin(crank)*2.3];
const arm=(shoulder,hand,far)=>{
const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],length=Math.hypot(dx,dy)||1;
const bend=side*Math.sqrt(Math.max(0,5.2**2-length**2/4));
const elbow=[(shoulder[0]+hand[0])/2-dy/length*bend,(shoulder[1]+hand[1])/2+dx/length*bend];
characterArm(shoulder,elbow,hand,colors,far);
};
characterEllipse(angler.x,baseY+3,7,1.8,'#325c4144');
// Weight shifts onto the rear leg while the soles stay planted.
for(const leg of [-1,1]){
const foot=[angler.x+side*leg*3.55,baseY+1.55];
const hip=bodyPoint(leg*side*1.5,-1);
const knee=[foot[0]+side*(.7+load*1.35),baseY-1.15+load*.7];
characterLimb([hip,knee,foot],leg<0?'#354d52':'#49656a',2.85);
characterShoe(...foot,side);
}
arm(bodyPoint(side*2,-6),[p.hand.x,p.hand.y],true);
ctx.save();ctx.translate(pivot.x,pivot.y);ctx.rotate(angle);ctx.scale(side,1);ctx.translate(0,3);
characterShirt(colors,true,false);
ctx.translate(0,-15.8);ctx.rotate(p.lean*.55);
characterHead(0,0,colors.hair,'#f2c992','right',currentProfile().character==='girl',-p.lean*3+breath);
ctx.restore();
// The near arm turns the crank. The other hand holds the rod above the spool.
characterLimb([[p.hand.x,p.hand.y],reel],'#705439',1.5);
characterEllipse(...reel,2.25,2.25,'#526369');
characterEllipse(...reel,1.7,1.7,'#edc875');
characterEllipse(...reel,.95,.95,'#a2714c');
characterLimb([reel,reelHand],'#334951',.85);
arm(bodyPoint(-side*1.1,-6),reelHand,false);
characterEllipse(p.hand.x,p.hand.y,1.3,1.3,'#f2c992');
}
function drawHookedFishing(){
const angler=fishingAngler(),c=ctx,p=hookedFishingPose();
drawFishingAngler(p,true);
// A high, loaded rod curves toward the struggling fish.
c.strokeStyle='#705439';c.lineWidth=1.8;c.beginPath();c.moveTo(p.hand.x,p.hand.y);
c.bezierCurveTo(p.hand.x-p.side*9,p.hand.y-28-p.pull*13,p.tip.x-p.side*14,p.tip.y-15,p.tip.x,p.tip.y);c.stroke();
const mouth={x:p.fish.x-p.side*18,y:p.fish.y};
c.strokeStyle='#f5edcf';c.lineWidth=.8;c.beginPath();c.moveTo(p.tip.x,p.tip.y);c.quadraticCurveTo((p.tip.x+mouth.x)/2,(p.tip.y+mouth.y)/2+(1-p.pull)*4,mouth.x,mouth.y);c.stroke();
c.save();c.translate(p.fish.x,p.fish.y);c.rotate(Math.sin(p.time*17)*.25);c.scale(-p.side,1);drawFishAnatomy(p.fish);c.restore();
c.strokeStyle='#e2f8ee99';c.lineWidth=.8;c.beginPath();c.ellipse(p.fish.x,p.fish.y+2,12+Math.sin(p.time*22)*3,4,0,0,Math.PI*2);c.stroke();
c.fillStyle='#fff2cd';c.font='700 7px "Barlow Condensed",sans-serif';c.textAlign='center';
c.fillText(`TAP R · REEL ${Math.round(hookedFish.progress*100)}%`,angler.x,angler.y-46);
}
function drawFishing(){
if(!fishingActive)return;const c=ctx;
fishingTargets().filter(f=>!hookedFish||f.id!==hookedFish.fish.id).forEach(drawSwimmingFish);
if(hookedFish){c.save();drawHookedFishing();c.restore();return;}
c.save();c.strokeStyle='#e4f1dc88';c.lineWidth=.65;c.beginPath();c.arc(fishingAim.x,fishingAim.y,5,0,Math.PI*2);c.stroke();
const cast=pendingCast||{x:fishingAim.x,y:fishingAim.y,elapsed:FISH_CAST_DURATION,origin:{x:fishingAngler().x+4,y:fishingAngler().y-9}},pose=fishingCastPose(cast);
drawFishingAngler(pose);
c.lineCap='round';c.lineJoin='round';
c.strokeStyle='#705439';c.lineWidth=1.7;c.beginPath();c.moveTo(pose.hand.x,pose.hand.y);c.quadraticCurveTo((pose.hand.x+pose.tip.x)/2+pose.bend,(pose.hand.y+pose.tip.y)/2-pose.bend,pose.tip.x,pose.tip.y);c.stroke();
if(pendingCast){
c.strokeStyle='#f5edcfcc';c.lineWidth=.65;c.beginPath();pose.line.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
c.save();c.translate(pose.bait.x,pose.bait.y);c.rotate(Math.atan2(pendingCast.y-pose.hand.y,pendingCast.x-pose.hand.x)+Math.sin(pose.t*14)*.4);
if(pendingCast.lure){c.fillStyle='#d9c98b';c.fillRect(-2,-.7,4,1.4);c.fillStyle='#b86c55';c.fillRect(1,-.7,1,1.4);}
else{c.strokeStyle='#c78473';c.lineWidth=1.2;c.beginPath();c.moveTo(-2,-1);c.bezierCurveTo(0,-2,0,2,2,1);c.stroke();}
c.strokeStyle='#506063';c.lineWidth=.5;c.beginPath();c.arc(1,1,1.2,0,Math.PI);c.stroke();c.restore();
}
if(fishingSplash){const p=fishingSplash.elapsed/900;c.strokeStyle=`rgba(225,246,235,${(1-p)*.75})`;c.lineWidth=.8;for(let i=0;i<3;i++){const radius=2+p*13+i*3;c.beginPath();c.ellipse(fishingSplash.x,fishingSplash.y,radius,radius*.36,0,0,Math.PI*2);c.stroke();}}
if(lastCatch){c.fillStyle='#fff2cd';c.font='700 9px "Barlow Condensed",sans-serif';c.textAlign='center';c.fillText('✦ '+lastCatch.name+' caught! ✦',fishingZone.x+80,fishingZone.y-12);}
c.restore();
}

canvas.onpointermove=e=>{if(!fishingActive)return;const r=canvas.getBoundingClientRect();fishingAim={x:(e.clientX-r.left)/r.width*WORLD.viewWidth+camera.x,y:(e.clientY-r.top)/r.height*WORLD.viewHeight+camera.y};};
canvas.onkeydown=e=>{if(!fishingActive||document.querySelector('dialog[open]'))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter','Escape'].includes(e.key)){e.preventDefault();if(e.key==='Escape')stopFishing();else if(e.key===' '||e.key==='Enter')castFishing(fishingAim.x,fishingAim.y);else{fishingAim.x=Math.max(WORLD.left,Math.min(WORLD.right,fishingAim.x+(e.key==='ArrowLeft'?-6:e.key==='ArrowRight'?6:0)));fishingAim.y=Math.max(0,Math.min(WORLD.height,fishingAim.y+(e.key==='ArrowUp'?-6:e.key==='ArrowDown'?6:0)));}}};
const boatIslands=[
{id:'palm-cove',name:'Palm Cove',x:1120,y:220,biome:'palm',color:'#9abb75'},
{id:'coral-key',name:'Coral Key',x:1510,y:510,biome:'coral',color:'#a6cba3'},
{id:'turtle-lagoon',name:'Turtle Lagoon',x:1120,y:880,biome:'lagoon',color:'#8ebbb0'},
{id:'sunset-atoll',name:'Sunset Atoll',x:1660,y:1050,biome:'palm',color:'#bbbd7c'},
{id:'mango-isle',name:'Mango Isle',x:2060,y:240,biome:'orchard',color:'#9eb964'},
{id:'starfish-bay',name:'Starfish Bay',x:2500,y:540,biome:'coral',color:'#a8bd87'},
{id:'moonstone',name:'Moonstone Island',x:2900,y:220,biome:'crystal',color:'#aaa5b9'},
{id:'bamboo-retreat',name:'Bamboo Retreat',x:2160,y:1000,biome:'pine',color:'#83a680'},
{id:'ember-island',name:'Ember Island',x:2860,y:1080,biome:'crystal',color:'#b0a078'},
{id:'aurora-cay',name:'Aurora Cay',x:2600,y:1530,biome:'crystal',color:'#96b3b0'},
{id:'pearl-haven',name:'Pearl Haven',x:1690,y:1550,biome:'lagoon',color:'#b0c69d'},
{id:'driftwood-isle',name:'Driftwood Isle',x:650,y:1280,biome:'pine',color:'#92aa78'}
].map((island,index)=>({...island,dock:{x:island.x,y:island.y+103,islandId:island.id},practice:index*7%100}));
const mainlandBeach={id:'mainland-beach',name:'Mainland Beach',x:1600,y:WORLD.height-55,mainland:true,color:'#ead6a1'};
const beachPoly=[[WORLD.left,1698],[0,1698],[240,1686],[520,1702],[820,1688],[1120,1700],[1450,1684],[1780,1700],[2110,1688],[2460,1702],[2800,1687],[3200,1700],[WORLD.right,1700],[WORLD.right,WORLD.height],[WORLD.left,WORLD.height]];
const BEACH_DISCOVERIES=[
{name:'Maritime Museum',x:900,y:1750,color:'#638e9a'},
{name:'Snack Shack',x:1950,y:1750,color:'#cc8266'},
{name:'Aquarium',x:3000,y:1750,color:'#659b8b'}
].map((building,index)=>({...building,ids:Array.from({length:QUESTION_COUNT},(_,i)=>i).filter(i=>i%3===index)}));
function nearbyBeachDiscovery(){
if(wakeboardCrash||surfSession||frisbeeGame||volleyball||beachTransfer||wakeboardRide||dragonFlight||shoreRecovery||shoreClimb||diveAnimation||voyage||fishingActive||boating||swimming||!onMainlandBeach()||!state.beachPass)return -1;
return BEACH_DISCOVERIES.findIndex(b=>Math.hypot(player.x-b.x,player.y-b.y-12)<52);
}
function visitBeachDiscovery(index){
if(index<0||nearbyBeachDiscovery()!==index||document.querySelector('dialog[open]'))return;
openDiscoverySite(BEACH_DISCOVERIES[index]);
}
function openDiscoverySite(site){
keys.clear();
offerRequest(site);
}
const allIslands=[...locations,...boatIslands,bajaLand,redlineLand,mainlandBeach];

const camera={x:0,y:0};
const dock=MAIN_DOCK,farDock={x:740,y:535};
const islandPolys=[mainPoly,...allIslands.slice(1).map(l=>l===bajaLand?bajaCoast:l===redlineLand?redlineCoast:l.mainland?beachPoly:[[-100,-55],[-72,-92],[-20,-103],[45,-92],[88,-58],[108,-5],[96,55],[54,88],[-18,96],[-80,66],[-109,10]].map(([x,y])=>[l.x+x,l.y+y]))];
function trimTimberToShore(timber,pier=false){
const horizontal=timber.w>timber.h,length=horizontal?timber.w:timber.h,water=[];
for(let along=0;along<=length;along++){
const x=timber.x+(horizontal?along:timber.w/2),y=timber.y+(horizontal?timber.h/2:along);
if(!islandPolys.some(poly=>inside(x,y,poly)))water.push(along);
}
if(!water.length)return null;
// Three pixels of beach contact anchor each end without extending inland.
const start=Math.max(0,water[0]-3),end=pier?length:Math.min(length,water[water.length-1]+3);
return {...timber,x:timber.x+(horizontal?start:0),y:timber.y+(horizontal?0:start),w:horizontal?end-start:timber.w,h:horizontal?timber.h:end-start};
}
// Pier bases meet the shoreline; their seaward tips stay in place.
const piers=[
{dock,sign:'FERRY',x:dock.x-9,y:dock.y-28,w:18,h:53},
{dock:farDock,sign:'FERRY',x:farDock.x-9,y:farDock.y-28,w:18,h:46},
{dock:fishingDock,sign:'FISHING',x:fishingDock.x-9,y:fishingDock.y-11,w:18,h:42},
{dock:JETSKI_DOCK,sign:'JET SKI',x:JETSKI_DOCK.x-9,y:JETSKI_DOCK.y-28,w:18,h:53},
{dock:SAILING_DOCK,sign:'SAILING',x:SAILING_DOCK.x-9,y:SAILING_DOCK.y-28,w:18,h:53},
{dock:WATERSPORTS_DOCK,sign:'WATERSPORTS',x:WATERSPORTS_DOCK.x-9,y:WATERSPORTS_DOCK.y-28,w:18,h:53},
{dock:YACHT_DOCK,sign:'CARNIVAL YACHT',x:YACHT_DOCK.x-10,y:632,w:20,h:57},
{dock:PLANE_DOCK,sign:'FLOATPLANE',x:PLANE_DOCK.x-9,y:1320,w:18,h:104},
...boatIslands.map(l=>({dock:l.dock,x:l.dock.x-9,y:l.dock.y-28,w:18,h:46}))
].map(p=>trimTimberToShore(p,true));
const speedboatPier=trimTimberToShore({dock:SPEEDBOAT_DOCK,sign:'SPEEDBOAT',x:SPEEDBOAT_DOCK.x-9,y:SPEEDBOAT_DOCK.y-28,w:18,h:53},true);
function activePiers(){return speedboatUnlocked()?[...piers,speedboatPier]:piers;}
let voyage=null;
let activeVessel=['ferry','speedboat','jetski'].includes(state.parkedBoat?.vessel)?state.parkedBoat.vessel:'fishing';
let ferryPosition=activeVessel==='ferry'?{...boatPosition}:ferryBerth(dock),ferryHeading=activeVessel==='ferry'?(state.parkedBoat?.heading??Math.PI/2):Math.PI/2;
let fishingBoatPosition=activeVessel==='fishing'?{...boatPosition}:{...BOAT_MOORING},fishingBoatHeading=activeVessel==='fishing'?(state.parkedBoat?.heading??Math.PI/2):Math.PI/2;
let speedboatPosition=activeVessel==='speedboat'?{...boatPosition}:{...SPEEDBOAT_MOORING},speedboatHeading=activeVessel==='speedboat'?(state.parkedBoat?.heading??Math.PI/2):Math.PI/2;
let jetskiPosition=activeVessel==='jetski'?{...boatPosition}:{...JETSKI_MOORING},jetskiHeading=activeVessel==='jetski'?(state.parkedBoat?.heading??Math.PI/2):Math.PI/2;
const crossings=[{x:320,y:155,w:88,h:14},{x:595,y:155,w:72,h:14}].map(b=>trimTimberToShore(b)).filter(Boolean);
const woodlandBridge=trimTimberToShore({x:locations[4].x-7,y:locations[2].y+74,w:14,h:120});
const WAKEBOARD_COURSE=buildWakeboardCourse();
// Fixed, island-specific planting plans keep each destination recognizable.
// Coordinates are relative to its discovery marker, followed by tree scale.
const islandTreeLayouts=[
// Cottage: loose shade trees around the outer clearing.
[[-110,-15,.85],[-125,46,.75],[-66,74,.7],[78,8,.8],[82,58,.7]],
// Moonwater: a crescent around the pond's open eastern bank.
[[-60,-24,.75],[-40,-48,.8],[-5,-51,.7],[32,-39,.8],[59,-11,.65],[63,27,.7],[40,65,.6]],
// Sunseed: two orchard columns framing the garden beds.
[[-56,-40,.7],[58,-40,.7],[-56,48,.7],[58,48,.7],[-44,66,.65],[44,66,.65]],
// Whispering woods: uneven groves surrounding a central clearing.
[[-62,-30,.85],[-36,-37,.75],[0,-43,.9],[45,-27,.8],[65,5,.7],[-70,10,.8],[-43,4,.7],[-64,45,.75],[-26,48,.85],[30,63,.8],[56,50,.7]],
// Cavern: sparse, small trees along the lower rocky rim.
[[-68,26,.55],[-48,65,.6],[67,43,.5]]
];
// Track every planted tree independently of camera visibility or rendering.
const BOAT_IGNITION_DURATION=1800,BOAT_EXPLOSION_DURATION=11800;
const boatExplosions=new Map();
// Session-only repair clocks, in active simulation milliseconds.
const BOAT_REPAIR_TIMING=Object.freeze({arrival:3000,departure:7000,crewSpacing:900,jump:800,jetski:15000,fishing:20000,tow:30000,speedboat:40000,ferry:60000,yacht:180000-BOAT_EXPLOSION_DURATION-3000});
const boatRepairs=new Map();
function boatUnavailable(vessel){return boatExplosions.has(vessel)||!!boatRepairs.get(vessel)&&!boatRepairs.get(vessel).complete;}
function boatUnderConstruction(vessel){return boatIsExploding(vessel)||!!boatRepairs.get(vessel)&&!boatRepairs.get(vessel).complete;}
function boatRepairHome(vessel){
if(vessel==='yacht')return {dock:YACHT_DOCK,berth:yachtPose(0)};
return vessel==='jetski'?{dock:JETSKI_DOCK,berth:JETSKI_MOORING}:vessel==='ferry'?{dock,berth:ferryBerth(dock)}:vessel==='speedboat'?{dock:SPEEDBOAT_DOCK,berth:SPEEDBOAT_MOORING}:vessel==='tow'?{dock:WATERSPORTS_DOCK,berth:{x:WATERSPORTS_DOCK.x+40,y:WATERSPORTS_DOCK.y+18,heading:wakeboardDockHeading}}:{dock:fishingDock,berth:BOAT_MOORING};
}
function restoreRebuiltBoat(vessel){
if(vessel==='yacht')return; // Its cruise always starts at the home berth.
const {berth}=boatRepairHome(vessel);
if(vessel==='tow'){wakeboardDockWake=null;return;}
if(vessel==='ferry'){ferryPosition={...berth};ferryHeading=Math.PI/2;state.ferryAboard=false;delete state.ferryPose;}
else if(vessel==='jetski'){jetskiPosition={...berth};jetskiHeading=Math.PI/2;}
else if(vessel==='speedboat'){speedboatPosition={...berth};speedboatHeading=Math.PI/2;}
else{fishingBoatPosition={...berth};fishingBoatHeading=Math.PI/2;}
if(state.parkedBoat?.vessel===vessel)state.parkedBoat=null;
if(state.beachAnchor?.vessel===vessel)state.beachAnchor=null;
if(activeVessel===vessel){
boatPosition={...berth};resetBoatMotion();boatMotion.heading=Math.PI/2;state.boatIsland=null;
if(beachTransfer){beachTransfer=null;swimming=!canWalk(player.x,player.y);}
}
}
function advanceBoatRepair(repair,dt){
const before=repair.crewWakes?.map((_,i)=>boatRepairCrewPose(repair,i))||[];
repair.elapsed+=dt;
for(let i=0;i<before.length;i++){
const motion=repair.crewWakes[i];
ageBoatWake(motion,dt);
const crew=boatRepairCrewPose(repair,i);
if(crew.mode==='windsurf'&&before[i].board){
motion.clock=repair.elapsed;const seconds=dt/1000;motion.velocity=seconds>0?Math.hypot(crew.board.x-before[i].board.x,crew.board.y-before[i].board.y)/seconds:0;
recordWindsurferWake(motion,before[i].board,crew.board,crew.heading);
}
}
const finish=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[repair.vessel];
if(!repair.complete&&repair.elapsed>=finish){
repair.complete=true;
// Destruction already cleared parking. Do not disturb a different vessel now in use.
restoreRebuiltBoat(repair.vessel);save();updateWaterControls();
toast('Repair complete! Your '+(repair.vessel==='tow'?'tow boat':repair.vessel==='fishing'?'fishing boat':repair.vessel)+' is ready at its home dock.');
}
if(repair.elapsed>=finish+BOAT_REPAIR_TIMING.departure+(boatRepairCrewSize(repair.vessel)-1)*BOAT_REPAIR_TIMING.crewSpacing)boatRepairs.delete(repair.vessel);
}
function advanceBoatRepairs(dt){for(const repair of boatRepairs.values())advanceBoatRepair(repair,dt);}
function boatBuildPlan(vessel){
if(vessel==='yacht')return ['hull','paint','deck','bridge','flume','funnel'];
const features=['hull','paint','deck'];
if(vessel==='ferry')features.push('cabin','roof','windows','chimney','pole','flag');
if(vessel==='speedboat')features.push('windscreen');
if(vessel==='tow')features.push('tower');
features.push('wheel');
for(let i=0;i<outboardOffsets(vessel,1).length;i++)features.push('engine'+i);
return features;
}
function boatBuildPart(build,feature){
if(!build||build===true)return 2;
const index=build.plan.indexOf(feature);
return index<0?0:Math.max(0,Math.min(2,build.step-index*2+1));
}
function boatBuildColor(build,color){
const paint=boatBuildPart(build,'paint');
return paint===0?'#c7a16b':paint===1?'#e3ddd0':color;
}
function boatRepairFrame(repair){
const buildTime=repair.elapsed-BOAT_REPAIR_TIMING.arrival,duration=BOAT_REPAIR_TIMING[repair.vessel];
const progress=Math.max(0,Math.min(1,buildTime/duration)),plan=boatBuildPlan(repair.vessel),step=Math.min(plan.length*2-1,Math.floor(progress*plan.length*2));
return {phase:buildTime<0?'arriving':buildTime<duration?'building':'departing',progress,travel:buildTime<0?1-repair.elapsed/BOAT_REPAIR_TIMING.arrival:buildTime<duration?0:Math.min(1,(buildTime-duration)/BOAT_REPAIR_TIMING.departure),build:{plan,step},feature:plan[Math.floor(step/2)],featureStep:step%2+1};
}
function boatRepairWindsurfRoute(vessel,index){
const {dock:home,berth}=boatRepairHome(vessel),side=berth.x<home.x?1:-1;
const from=vessel==='yacht'?{x:yachtWorkStation(index).x,y:berth.y+70}:{x:home.x+side*(17+index*13),y:home.y+34+index*3};
const obstacles=boatObstacles('crew');
const clear=(x,y)=>openSea(x,y)&&!obstacles.some(poly=>inside(x,y,poly));
let best={from,heading:Math.PI/2,distance:0};
// Pick a clear sea lane away from the pier and the rebuilt hull, never across an island.
for(const offset of [0,.3,-.3,.6,-.6,.9,-.9,1.2,-1.2,1.5,-1.5]){
const heading=Math.PI/2+offset*side;let distance=0;
for(let d=0;d<=240;d+=6){
const x=from.x+Math.cos(heading)*d,y=from.y+Math.sin(heading)*d;
if(![-5,0,5].every(across=>clear(x-Math.sin(heading)*across,y+Math.cos(heading)*across)))break;
distance=d;
}
if(distance>best.distance)best={from,heading,distance};
if(distance===240)break;
}
return best;
}
function boatRepairCrewSize(vessel){return vessel==='yacht'?7:2;}
function createBoatRepair(vessel){
const crewRoutes=Array.from({length:boatRepairCrewSize(vessel)},(_,i)=>boatRepairWindsurfRoute(vessel,i));
return {vessel,elapsed:0,complete:false,crewRoutes,crewWakes:crewRoutes.map(()=>({wake:[],bowWake:[],distance:0}))};
}
function boatRepairCrewPose(repair,index){
const clamp=t=>Math.max(0,Math.min(1,t)),{dock:home,berth}=boatRepairHome(repair.vessel),side=berth.x<home.x?-1:1;
const ground=repair.vessel==='yacht'?yachtWorkStation(index):{x:home.x+side*(index?-3:3),y:home.y+12-index*16};
const buildEnd=BOAT_REPAIR_TIMING.arrival+BOAT_REPAIR_TIMING[repair.vessel];
if(repair.elapsed<BOAT_REPAIR_TIMING.arrival){
const t=clamp((repair.elapsed-index*180)/(BOAT_REPAIR_TIMING.arrival-600-index*180));
return {mode:'parachute',x:ground.x+Math.sin(repair.elapsed*.004+index)*9*(1-t),y:ground.y-120*(1-t)*(1-t),ground,canopy:1-clamp((repair.elapsed-BOAT_REPAIR_TIMING.arrival+600)/600),height:120*(1-t)*(1-t),heading:0,alpha:1};
}
const elapsed=repair.elapsed-buildEnd-index*BOAT_REPAIR_TIMING.crewSpacing;
if(elapsed<0)return {mode:'work',...ground,ground,height:0,alpha:1};
const route=repair.crewRoutes?.[index]||boatRepairWindsurfRoute(repair.vessel,index);
const jump=clamp(elapsed/BOAT_REPAIR_TIMING.jump),sail=clamp((elapsed-BOAT_REPAIR_TIMING.jump)/(BOAT_REPAIR_TIMING.departure-BOAT_REPAIR_TIMING.jump));
const distance=route.distance*sail*sail;
const board={x:route.from.x+Math.cos(route.heading)*distance,y:route.from.y+Math.sin(route.heading)*distance};
const height=jump<1?Math.sin(jump*Math.PI)*24:0;
return {mode:jump<1?'jump':'windsurf',x:jump<1?ground.x+(board.x-ground.x)*jump:board.x,y:(jump<1?ground.y+(board.y-ground.y)*jump:board.y)-height,ground:board,board,heading:route.heading,height,alpha:1-clamp((sail-.85)/.15),sail};
}
function drawRepairParachute(crew,index){
if(crew.canopy<=0)return;
const {x,y}=crew,spread=28*crew.canopy,top=y-27-21*crew.canopy;
ctx.save();ctx.globalAlpha=crew.canopy;
for(const side of [-1,1])for(const fan of [.5,1]){
characterLimb([[x+side*7,y-25],[x+side*spread*fan,top]],'#fff4ce',.65);
}
ctx.fillStyle=index?'#ed9251':'#71b9d2';ctx.beginPath();ctx.ellipse(x,top,spread,18*crew.canopy,0,Math.PI,Math.PI*2);
for(let i=3;i>=0;i--){const right=x-spread+i*spread/2;ctx.quadraticCurveTo(right+spread/4,top-5*crew.canopy,right,top);}
ctx.closePath();ctx.fill();
for(const side of [-1,0,1])characterLimb([[x,top-18*crew.canopy],[x+side*spread*.55,top]],'#fff4cb',.65);
ctx.restore();
}
function windsurferCurvePoint(curve,t){
const q=1-t;
return [0,1].map(axis=>q*q*q*curve[0][axis]+3*q*q*t*curve[1][axis]+3*q*t*t*curve[2][axis]+t*t*t*curve[3][axis]);
}
function windsurferRig(x,y,heading,clock=0,m=null,wave=null){
const c=Math.cos(heading),s=Math.sin(heading),sail=windsurferSailPose(heading,clock,m);
const water=windsurferBoardPose(m,clock),pitchCos=Math.cos(water.pitch),pitchSin=Math.sin(water.pitch);
water.lift+=wave?.lift||0;
const world=(along,across,height)=>[x+c*along*pitchCos-s*across,y+s*along*pitchCos+c*across,height+water.lift+(along+18)*pitchSin];
const air=m?.air,flipT=air?.flipElapsed===null||!air?0:Math.min(1,air.flipElapsed/air.flipDuration);
// Pitch the whole solved rig about the board, keeping grips and feet attached.
// Airborne front loops retain their higher pivot through the rider.
const rotation=wave?.pitch||-Math.PI*2*flipT*flipT*(3-2*flipT);
const ca=Math.cos(rotation),sa=Math.sin(rotation);
const center=wave?[x,y,water.lift]:[x-c*4,y-s*4,16];
const heightAt=v=>center[2]+((v[0]-center[0])*c+(v[1]-center[1])*s)*sa+(v[2]-center[2])*ca+(air?.height||0);
const project=v=>{
const dx=v[0]-center[0],dy=v[1]-center[1],a=dx*c+dy*s,b=-dx*s+dy*c,z=v[2]-center[2];
const along=a*ca-z*sa;
return [center[0]+c*along-s*b,center[1]+s*along+c*b-heightAt(v)];
},point=(a,b,h)=>project(world(a,b,h));
const cameraAlong=s*ca+sa,cameraRay=[c*cameraAlong-s*c,s*cameraAlong+c*c,-s*sa+ca];
// The universal joint lets the mast rake toward the rider, keeping a compact boom
// within human reach while the clew still takes the outside arc around the bow.
const speed=Math.min(1,(m?.velocity??70)/(WINDSURFER_MAX_SPEED*(1+WINDSURFER_TRIM_BOOST)));
const rakeAngle=(.08+speed*.45+(water.aftLean||0)*.36+(m?.trim||0)*.12+(m?.wreckFold||0)*1.3)*(1-sail.release);
const rake=44*Math.sin(rakeAngle),heightScale=Math.cos(rakeAngle);
// The universal joint absorbs most of the hull pitch so the mast stays
// upright on steep faces. Rotate the sail and boom together before solving grips.
const counter=-(wave?.pitch||0)*.72,cos=Math.cos(counter),sin=Math.sin(counter);
const spar=(a,b,h)=>{
const v=world(a-rake*h/44,b,h*heightScale),lean=9.5*h/44;
v[0]-=SAILING_WIND.x*lean;v[1]-=SAILING_WIND.y*lean;
if(!counter)return v;
const foot=world(6,0,1),along=(v[0]-foot[0])*c+(v[1]-foot[1])*s,z=v[2]-foot[2];
const shift=along*(cos-1)-z*sin;
return [v[0]+c*shift,v[1]+s*shift,foot[2]+along*sin+z*cos];
};
// Rotate the entire rig about the mast foot in the sail plane. The same
// rotation carries the boom, fabric and grips down to the water.
const dip=.53*sail.idle,dipCos=Math.cos(dip),dipSin=Math.sin(dip);
const sailPoint3=(u,h)=>{
const span=u*dipCos+(h-1)*dipSin;
const height=1+(h-1)*dipCos-u*dipSin;
return spar(6-span*Math.cos(sail.angle),span*Math.sin(sail.angle),height);
};
const clewSpan=23*dipCos+12*dipSin;
const along=6-clewSpan*Math.cos(sail.angle),across=clewSpan*Math.sin(sail.angle);
const clampU=-3.6,mastGripU=-.65,clewU=23;
const headSweep=1+sail.flutter*.1;
// Curved luff, broad swept head, rounded leech and low, scooped foot.
const shape=[
[[0,3.5],[-.5,15],[-.5,32],[headSweep,44]],
[[headSweep,44],[4,44.6],[8,44.1],[10,43]],
[[10,43],[16,37],[18.5,23],[23,13]],
// The loose lower edge rests on the surface as the clew dips.
[[23,13],[21,6.5+5*sail.idle],[10,2.8+3*sail.idle],[0,3.5]]];
const sailCurves=shape.map(curve=>curve.map(([u,h])=>project(sailPoint3(u,h))));
const outlineLocal=shape.flatMap((curve,index)=>Array.from({length:9},(_,i)=>windsurferCurvePoint(curve,i/8)).slice(index?1:0));
const clamp3=sailPoint3(clampU,18),boomStart3=sailPoint3(mastGripU,18),clew3=sailPoint3(clewU,13),tack3=sailPoint3(0,3.5),tip3=sailPoint3(headSweep,44);
const u=tip3.map((v,i)=>v-tack3[i]),v=clew3.map((a,i)=>a-tack3[i]);
const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const length=Math.hypot(...cross)||1,sailNormal=cross.map(v=>v/length);
// A transverse tangent at the clamp rounds the front and leaves a long, flatter aft run.
const railControl3=side=>clamp3.map((v,i)=>v+side*5.6*sailNormal[i]);
const rail3=(t,side)=>{
// Grips are spaced along the boom. Invert the quadratic’s longitudinal coordinate.
const u=Math.sqrt((mastGripU-clampU+(clewU-mastGripU)*t)/(clewU-clampU)),q=1-u;
return railControl3(side).map((v,i)=>q*q*clamp3[i]+2*q*u*v+u*u*clew3[i]);
};
// Raking the rig over the rider never changes which rail they hold. Only
// catching the opposite rail during a sail flip transfers them to its side.
const riderSide=m?.flip?(sail.catchFront===1?m.flip.to:m.flip.from):sail.tack;
const grip3=t=>rail3(t,riderSide),grip=t=>project(grip3(t));
return {point,world,project,heightAt,spar,heading,sail,water,cameraRay,grip,grip3,clamp3,railControl3,boomStart3,clew3,tack3,tip3,sailNormal,rail3,riderSide,sailPoint3,sailCurves,outlineLocal,rakeAngle,
mast:point(6,0,1),tip:project(tip3),clew:project(clew3),tack:project(tack3),along,across};
}
function windsurferSailPath(rig){
ctx.moveTo(...rig.sailCurves[0][0]);
for(const curve of rig.sailCurves)ctx.bezierCurveTo(...curve[1],...curve[2],...curve[3]);
ctx.closePath();
}
function drawWindsurferDeck(){
// Split traction pads leave a channel between the two stances.
for(const side of [-1,1]){
ctx.save();ctx.scale(1,side);
polygon([[-16,.3],[-16,2.1],[-7,3.3],[1,3.4],[3,.3]],'#183d54');
for(let x=-14;x<=0;x+=2)characterLimb([[x,.8],[x-.6,x<-10?1.8:2.6]],'#477483',.55);
for(const x of [-10,0]){
characterLimb([[x-1.7,2.4],[x-.2,1.6],[x+1.2,1.7]],'#132c40',1.9);
characterLimb([[x-1.6,2.1],[x-.2,1.2],[x+1,1.3]],'#92e1db',.95);
characterLimb([[x-.5,1.5],[x,1.3]],'#148b9b',1.15);
}
polygon([[8,2.7],[18,0],[11,1],[5,3.2]],side<0?'#1095ab':'#f25637');
ctx.restore();
}
// Slotted mast track, universal joint, and a high-visibility nose stripe.
characterLimb([[3,0],[9,0]],'#193a4f',2.1);
characterLimb([[3,0],[9,0]],'#94b4b5',.7);
characterEllipse(6,0,1.8,1.8,'#22485c');characterEllipse(6,0,1,1,'#fbb33e');
polygon([[11,-1.4],[17,0],[11,1.4],[13,0]],'#f79c2f');
}
function drawWindsurferPanels(rig){
// Work in the plane of the fabric. The entire print narrows to a line
// when the sail swings edge-on, even during a pitched or inverted jump.
const project=(u,h)=>rig.project(rig.sailPoint3(u,h));
const o=project(0,0),u=project(1,0),h=project(0,1);
ctx.save();ctx.transform(u[0]-o[0],u[1]-o[1],h[0]-o[0],h[1]-o[1],...o);
polygon([[0,45],[11,45],[15,36],[8,31],[0,34]],'#183c55');
polygon([[0,35],[9,31],[17,38],[18,34],[9,28],[0,33]],'#ff6638');
polygon([[1,28],[9,23],[19,33],[19,27],[10,19],[1,25]],'#fff2c6');
// Opaque window with diagonal highlights and a reinforced lower edge.
polygon([[1,5],[20,10],[15,22],[9,19],[1,25]],'#dbecef');
polygon([[1,5],[1,18],[6,9],[17,10],[20,10]],'#80c6ce');
polygon([[2,23],[6,20],[12,10],[9,10]],'#fffdf0');
polygon([[8,19],[9,18.5],[15,11],[13,11]],'#fffdf0');
polygon([[0,2],[0,6],[17,10],[24,15],[24,6]],'#147f98');
polygon([[1,3],[1,5],[14,8],[7,3]],'#1ec2bd');
polygon([[19,8],[14,24],[19,32],[25,13]],'#e84832');
polygon([[23,9],[17,23],[23,16]],'#ffc440');
polygon([[0,1],[0,12],[5,4]],'#193e55');
// A four-point star and twin stripes on the swept head.
polygon([[6,42],[7,39],[10,38],[7,37],[6,34],[5,37],[2,38],[5,39]],'#fff5cf');
for(const x of [8,10])polygon([[x,44.5],[x+1,44.5],[x+3,40],[x+2,40]],'#44d6cf');
characterLimb([[1,5],[17,9],[14,24],[9,20],[1,26]],'#1a5265',.55);
for(const [y,end] of [[8,22],[15,24],[25,20],[34,17],[42,12]]){
characterLimb([[0,y+.45],[end,y-.35]],'#fff5cd',.44);
characterLimb([[0,y],[end,y-.8]],'#24435a',.74);
}
characterLimb([[1,4],[.6,24],[1.8,44]],'#f8dc76',.85);
ctx.restore();
}
function drawWindsurferSail(rig){
const nearSide=rig.sailNormal.reduce((sum,v,i)=>sum+v*rig.cameraRay[i],0)>=0?1:-1;
const rail=side=>{
ctx.save();ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...rig.project(rig.clamp3));
ctx.quadraticCurveTo(...rig.project(rig.railControl3(side)),...rig.clew);
ctx.strokeStyle='#193748';ctx.lineWidth=1.65;ctx.stroke();
ctx.strokeStyle='#92b7bc';ctx.lineWidth=.65;ctx.stroke();
// Wrap both grips on the very same rail curve used by the rider's hands.
const at=t=>rig.project(rig.rail3(t,side));
characterLimb([at(0),at(.15),at(.32),at(.5)],'#183847',1.7);
for(const t of [.02,.25,.47])characterLimb([at(t),at(t+.045)],'#ffae35',1.5);
ctx.restore();
};
rail(-nearSide);
ctx.save();ctx.beginPath();windsurferSailPath(rig);ctx.fillStyle=rig.sailColor||'#ed963f';ctx.fill();ctx.clip();
drawWindsurferPanels(rig);
ctx.restore();
ctx.beginPath();windsurferSailPath(rig);ctx.strokeStyle='#18394d';ctx.lineWidth=.75;ctx.stroke();
// The mast follows the curved luff instead of cutting across the sail as a straight pole.
const luff=rig.sailCurves[0];ctx.beginPath();ctx.moveTo(...rig.mast);ctx.lineTo(...luff[0]);ctx.bezierCurveTo(...luff[1],...luff[2],...luff[3]);
ctx.strokeStyle='#203e50';ctx.lineWidth=2;ctx.stroke();ctx.strokeStyle='#ffb634';ctx.lineWidth=1.15;ctx.stroke();
for(const t of [0,.32,.93]){
characterLimb([windsurferCurvePoint(luff,t),windsurferCurvePoint(luff,t+.07)],'#214256',1.9);
}
rail(nearSide);
for(const joint of [rig.project(rig.clamp3),rig.clew,rig.mast]){
characterEllipse(...joint,1.48,1.48,'#1c3d52');characterEllipse(...joint,.78,.78,'#f9e5a0');
}
if(rig.sail.idle&&rig.clew3[2]<1){
const [x,y]=rig.clew;
ctx.save();ctx.globalAlpha*=Math.min(1,1-rig.clew3[2]);
ellipse(x,y,4.8,1.2,'#d8faf3');ellipse(x,y,3.3,.65,'#68bfc7');
ctx.restore();
}
}
function drawWindsurfer(x,y,heading,clock=0,index=0,m=null,wave=null){
const rig=windsurferRig(x,y,heading,clock,m,wave);rig.sailColor=index?'#e3ad52':'#ed963f';
ctx.save();ctx.translate(x,y-(wave?.lift||0)+2);ctx.rotate(heading);ctx.globalAlpha=m?.air?.height>0?.28:.55;
ellipse(-1,0,19,4,'#3c7e80');ctx.restore();
const origin=rig.point(0,0,0),along=rig.point(1,0,0),across=rig.point(0,1,0);
const ax=along[0]-origin[0],ay=along[1]-origin[1],bx=across[0]-origin[0],by=across[1]-origin[1];
// In deck coordinates (-bx, ax) projects straight down. Reverse it when
// the board turns over, letting the shaded edge narrow through edge-on.
const facing=Math.sign(ax*by-ay*bx);
ctx.save();ctx.transform(ax,ay,bx,by,...origin);
drawSurfShortboard(false,.7,false,0,{sin:-bx*facing,cos:ax*facing});
drawWindsurferDeck();
if(m&&!m.air)drawWindsurferBowWake(rig.water,m.velocity,clock);
ctx.restore();
drawWindsurferSail(rig);return rig;
}
function drawRepairWindsurfer(crew,clock,index,motion=null){
ctx.save();ctx.globalAlpha=crew.alpha;
const rig=drawWindsurfer(crew.board.x,crew.board.y,crew.heading,clock,index,motion);
ctx.restore();return rig;
}
function drawWorkboatFender(x,y){
characterLimb([[x-2,y-4],[x,y],[x+2,y-4]],'#634d39',1);
characterEllipse(x,y,3.8,3.8,'#1d3644');
characterEllipse(x,y-.4,2.9,2.9,'#49606a');
characterEllipse(x,y,2,2,'#202f3a');
characterEllipse(x,y+.4,1.25,1.25,'#ba7752');
}
function drawRepairSprite(x,y,skin,facing,uniform){
const chute=uniform.pose==='parachute',ink='#24394b',leather='#874825',gold='#ffca36';
const swing=chute?0:(1-Math.cos(uniform.work*.018))/2;
const lean=swing*2,drop=swing*1.6;
ctx.save();ctx.translate(x,y);if(facing==='left')ctx.scale(-1,1);
// Keep the boots planted as the shoulders follow the hammer.
for(const side of [-1,1]){
const foot=side*4,knee=chute?side*5:foot+1+lean;
characterLimb([[side+lean,-9+drop],[knee,-5],[foot,-1.5]],ink,3.6);
characterLimb([[side+lean,-9+drop],[knee,-5]],side<0?'#385770':'#51748b',2.8);
characterRect(foot-1.6,-2.6,3.2,2,leather);
characterLimb([[foot-1,-.7],[foot+(chute?side:2),-.7]],'#302c32',1.8);
}
ctx.translate(lean,drop);
if(!chute)characterLimb([[1,-16],[4,-11],[7,-10]],leather,2.8);
characterRect(-4,-18,8,10,'#ce5426');
characterRect(-3,-18,7,8,uniform.shirt);
for(const side of [-1,1]){
characterLimb([[side*3,-17],[side*1.7,-10]],chute?ink:'#fff6a5',1.5);
if(chute){
characterLimb([[side*3,-16],[side*7,-25]],ink,1.2);
characterLimb([[side*4,-16],[side*6.5,-19]],'#eb7427',3.4);
characterLimb([[side*6.5,-19],[side*7,-24]],skin,2.5);
characterEllipse(side*7,-25,1.8,2,leather);
characterRect(side*7-1,-26,2,.8,'#ffbd58');
}
}
characterRect(-4.5,-11,9,2,ink);
characterRect(-1,-11,2,1.6,'#ffd669');
characterRect(-5,-10,3.6,3.6,leather);
characterRect(-5,-10,3.6,1.2,'#dd9046');
// Safety glasses, ear defenders and a ribbed hard hat.
characterEllipse(0,-20.8,3.8,4,skin);
characterRect(-3.8,-22,8,2.4,ink);
for(const lens of chute?[-3,1]:[1])characterRect(lens,-21.8,2,1.2,'#96e4ed');
if(!chute){characterEllipse(-2.7,-20.8,1.6,2,ink);characterEllipse(-2.7,-21,1,1.4,'#ef732c');}
characterRect(chute?-1:1,-18.6,2,.65,'#814532');
ctx.fillStyle=uniform.hat;ctx.beginPath();ctx.ellipse(0,-23.5,4.3,3.6,0,Math.PI,2*Math.PI);ctx.fill();
characterRect(-1,-27.5,2,4,'#fff297');
characterRect(-5,-24,chute?10:11,1.6,'#e78b19');
characterRect(-5,-24,chute?10:11,.8,gold);
if(!chute){
// Rotate the head and handle together around the gloved grip.
const gx=6+2*swing,gy=-20+9*swing;
characterLimb([[0,-16],[3,-14+3*swing],[gx,gy]],skin,2.7);
characterLimb([[0,-16],[2,-15+2*swing]],'#ed752b',3.6);
ctx.translate(gx,gy);ctx.rotate(.12+1.43*swing);
characterRect(-.8,-6,1.6,8,leather);
characterRect(-2.6,-7,5.5,2.5,ink);
characterRect(-2.6,-7,5.5,1.2,'#d2eced');
characterRect(2,-7.4,1.5,3.3,'#8da8b5');
characterEllipse(0,0,1.9,1.7,leather);
characterRect(-1.5,-1,3,1,'#ffb949');
}
ctx.restore();
}
function drawBoatRepairWorker(x,y,pose,clock,index,workFacing='right'){
const mode=pose.workerPose||'work';
drawLifeguardSprite(x,y,index?'#c9916c':'#e9bc8f',workFacing,0,false,false,{shirt:'#ed9f35',trousers:'#304a60',hat:'#f7ce43',pose:mode,rig:pose.rig,clock,work:mode==='work'?clock+index*200:null});
}
function drawBoatRepairCrew(repair,pose,direction){
for(let i=boatRepairCrewSize(repair.vessel)-1;i>=0;i--){
const crew=boatRepairCrewPose(repair,i);
ctx.save();ctx.globalAlpha=crew.alpha;
if(crew.mode==='parachute'){ellipse(crew.ground.x,crew.ground.y+2,5,1.5,'#284b4555');drawRepairParachute(crew,i);}
if(repair.crewWakes?.[i])drawBoatWake(repair.crewWakes[i]);
const rig=crew.board?drawRepairWindsurfer(crew,repair.elapsed,i,repair.crewWakes?.[i]):null;
if(crew.mode==='work')ellipse(crew.x,crew.y+2,5,1.5,'#284b4555');
drawBoatRepairWorker(crew.x,crew.y,{...pose,rig,workerPose:crew.mode},repair.elapsed,i,crew.mode==='parachute'?'down':crew.board?(Math.cos(crew.heading)<0?'left':'right'):direction<0?'left':'right');
ctx.restore();
}
}
function drawBoatRepairs(){
for(const repair of boatRepairs.values()){
const {vessel}=repair,{dock:home,berth}=boatRepairHome(vessel),pose=boatRepairFrame(repair),{progress,phase,travel,build}=pose;
if(vessel==='yacht'){
if(phase==='building')drawYachtHull(berth,build);
drawYachtWorkboat(repair);
}else if(phase==='building'){
ctx.save();ctx.translate(berth.x,berth.y);
if(vessel==='tow')ctx.rotate(berth.heading);
const [back,front,width]=vessel==='jetski'?[16,19,7]:vessel==='ferry'?[40,40,17]:vessel==='speedboat'?[28,33,12]:vessel==='tow'?[TOW_TRANSOM,TOW_BOW,12]:[25,25,10];
for(const dx of [-18,18]){rect(dx-2,-16,4,35,'#72573c');rect(dx-6,16,12,3,'#b59663');}
const frameOnly=boatBuildPart(build,'hull')===1;
if(frameOnly){
rect(-back,-1,back+front,2,'#dfb473');
for(let rib=-back+5;rib<front-4;rib+=8){ctx.strokeStyle='#e6c58a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(rib-2,-width);ctx.lineTo(rib,width);ctx.stroke();}
}
ctx.restore();
if(!frameOnly){
if(vessel==='ferry')ferryArt(berth.x,berth.y,build);
else if(vessel==='jetski')jetskiArt(berth.x,berth.y,build);
else if(vessel==='speedboat')speedboatArt(berth.x,berth.y,build);
else if(vessel==='tow')drawWakeboardBoat(berth.x,berth.y,berth.heading,false,build);
else fishingBoatArt(berth.x,berth.y,build);
}
}
const direction=berth.x<home.x?-1:1;
drawBoatRepairCrew(repair,pose,direction);
if(phase==='building'){
rect(home.x-7,home.y-3,12,5,'#9b663c');rect(home.x-6,home.y-4,10,1,'#dfb77b');
const feature=pose.feature.startsWith('engine')?'ENGINE '+(Number(pose.feature.slice(6))+1):pose.feature.toUpperCase();
ctx.save();ctx.font='700 6px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff2ba';ctx.fillText(feature+' '+pose.featureStep+'/2',berth.x,berth.y-42);ctx.restore();
}else if(phase==='arriving'){
ctx.save();ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff2ba';ctx.fillText('REPAIR CREW',home.x,home.y-75-travel*120);ctx.restore();
}
}
}

function boatBlastRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function createBoatBlast(boat){
const random=boatBlastRandom((boat.x*7919+boat.y*104729)>>>0),c=Math.cos(boat.heading),s=Math.sin(boat.heading);
const scale=boat.vessel==='yacht'?2.4:1;
const debris=Array.from({length:Math.round(64*scale)},(_,i)=>{
const angle=random()*Math.PI*2,speed=(40+random()*115)*scale,along=(random()-.5)*(boat.vessel==='ferry'?65:43)*scale,side=(random()-.5)*18*scale;
const p={kind:i%8,x:boat.x+c*along-s*side,y:boat.y+s*along+c*side,z:5+random()*9,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.8,vz:65+random()*105,angle:random()*Math.PI*2,spin:(random()-.5)*17,size:(.65+random()*.9)*Math.sqrt(scale)};
p.flight=(p.vz+Math.sqrt(p.vz*p.vz+320*p.z))/160;
const travel=(1-Math.exp(-.25*p.flight))/.25;
p.landX=p.x+p.vx*travel;p.landY=p.y+p.vy*travel;
p.land=islandPolys.some(poly=>inside(p.landX,p.landY,poly));
return p;
});
return {...boat,scale,elapsed:0,debris,cloud:Array.from({length:72},()=>({angle:random()*Math.PI*2,r:random(),size:5+random()*14,drift:random()-.35,delay:random()*.22})),sparks:Array.from({length:100},()=>({angle:random()*Math.PI*2,speed:45+random()*190,life:.35+random()*1.3}))};
}
function boatDebrisPose(p,time){
const airborne=time<p.flight,t=Math.min(time,p.flight),travel=(1-Math.exp(-.25*t))/.25;
const settled=Math.max(0,time-p.flight),slide=p.land?(1-Math.exp(-settled*5))*3:0;
return {x:p.x+p.vx*travel+p.vx*.035*slide,y:p.y+p.vy*travel+p.vy*.035*slide,
z:airborne?Math.max(0,p.z+p.vz*t-80*t*t):p.land?Math.abs(Math.sin(settled*12))*Math.exp(-settled*6)*5:0,
angle:p.angle+p.spin*(airborne?t:p.flight+(1-Math.exp(-settled*7))*.1),airborne,settled};
}
function boatBlastGlow(x,y,rx,ry,stops){
ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
if(gradient?.addColorStop)for(const [offset,color] of stops)gradient.addColorStop(offset,color);
ctx.fillStyle=gradient||stops[0][1];ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
}
function boatIsExploding(vessel){const blast=boatExplosions.get(vessel);return !!blast&&blast.elapsed>=BOAT_IGNITION_DURATION;}
function dragonFireHits(touches){
const length=58*petDragonFireEnvelope();if(length<3)return false;
// Match the translated, rotated, upright dragon sprite, including its altitude.
const flight=dragonFlight,heading=flight?.heading||0,upright=Math.cos(heading)<0?-1:1;
const origin=flight?player:petDragonPosition,c=Math.cos(heading),sn=Math.sin(heading),time=petDragonFire.elapsed/1000;
for(let d=0;d<=Math.ceil(length);d++){
const distance=Math.min(d,length),s=distance/length;
const curl=Math.sin(s*13-time*16)*s*2.5+Math.sin(s*29-time*24)*s*s*1.7;
const spread=(.8+8*Math.sin(Math.PI*Math.pow(s,.75)))*(1-.7*s);
for(const edge of [-1,0,1]){
const localX=26+distance,localY=(-1+curl+edge*spread)*upright;
const x=origin.x+c*localX-sn*localY,y=origin.y-(flight?.altitude||0)+sn*localX+c*localY;
if(touches(x,y))return true;
}
}
return false;
}
function dragonFireTouchesBoat(boat){
const hull=boat.vessel==='yacht'?yachtObstacle(boat):boatHull(boat.x,boat.y,boat.heading,boat.vessel);
// Include the raised cabin and outboards above the water-plane hull.
return dragonFireHits((x,y)=>inside(x,y,hull)||inside(x,y+8,hull)||inside(x,y+16,hull));
}
function explodableBoats(){
const ferry=activeVessel==='ferry'?boatPosition:ferryPosition;
const fishing=activeVessel==='fishing'?boatPosition:fishingBoatPosition;
const speed=activeVessel==='speedboat'?boatPosition:speedboatPosition;
const tow=wakeboardRide||wakeboardBoatTrip;
const boats=[{...yachtPose(yachtSession?.clock||0),vessel:'yacht'},{...ferry,heading:activeVessel==='ferry'?boatMotion.heading:ferryHeading,vessel:'ferry'},
...(sponsored()?[{...fishing,heading:activeVessel==='fishing'?boatMotion.heading:fishingBoatHeading,vessel:'fishing'}]:[]),
...(state.jetski?[{x:vesselPose('jetski')[0],y:vesselPose('jetski')[1],heading:vesselPose('jetski')[2],vessel:'jetski'}]:[]),
...(speedboatUnlocked()?[{...speed,heading:activeVessel==='speedboat'?boatMotion.heading:speedboatHeading,vessel:'speedboat'}]:[]),
{x:tow?.boat.x??WATERSPORTS_DOCK.x+40,y:tow?.boat.y??WATERSPORTS_DOCK.y+18,heading:tow?.heading??wakeboardDockHeading,vessel:'tow'}];
return boats;
}
function checkBoatDragonFireHits(){
if(!petDragonFire)return;
for(const boat of explodableBoats()){
if(boatExplosions.has(boat.vessel)||boatRepairs.has(boat.vessel)||!dragonFireTouchesBoat(boat))continue;
destroyBoat(boat);
}
}
function destroyBoat(boat,landed=false,{instant=landed,message=null}={}){
if(boatUnavailable(boat.vessel))return;
const blast=createBoatBlast(boat);
if(instant)blast.elapsed=BOAT_IGNITION_DURATION;
boatExplosions.set(boat.vessel,blast);
if(boat.vessel==='yacht'&&yachtSession)leaveYacht(false);
if(boat.vessel===activeVessel&&boating){
stopFishing();boating=false;swimming=true;diveAnimation=null;resetBoatMotion();keys.clear();
}
if(boat.vessel==='tow'){
if(wakeboardRide){stopFishing();wakeboardRide=null;swimming=true;keys.clear();save();updateWaterControls();}
wakeboardBoatTrip=null;wakeboardDockWake=null;watersportsRiderWake={wake:[],bowWake:[]};
}
restoreRebuiltBoat(boat.vessel);
if(landed){
// Throw the rider into nearby clear water, including beside restricted islands.
let safe=null;
for(let radius=8;radius<=512&&!safe;radius+=8)for(let i=0;i<64;i++){
const angle=i*Math.PI/32,x=boat.x+Math.cos(angle)*radius,y=boat.y+Math.sin(angle)*radius;
if(sharkWater(x,y)&&!swimmingTimberAt(x,y)){safe={x,y};break;}
}
if(safe){player.x=safe.x;player.y=safe.y;}
else{const home=boatRepairHome(boat.vessel).dock;player.x=home.x;player.y=home.y-18;swimming=false;}
}
save();updateWaterControls();
toast(message||(landed?'You landed on an island! Your boat exploded. A free repair crew will rebuild it at its home dock.':'The boat is catching fire! A free repair crew will rebuild it at its home dock.'));
}
function drawBoatDebris(p,time){
const pose=boatDebrisPose(p,time),{x,y,z,airborne,settled}=pose;
const wood=p.kind<=2;
if(!airborne&&!p.land&&settled>(wood?5.5:1.1))return;
ctx.save();
if(airborne){ctx.globalAlpha=.18/(1+z*.025);ctx.fillStyle='#243c3b';ctx.beginPath();ctx.ellipse(x,y,4*p.size,1.8*p.size,0,0,Math.PI*2);ctx.fill();}
if(!airborne&&!p.land){
// Each fragment makes its own impact crown and expanding water rings.
if(settled<1.3){
ctx.globalAlpha=(1-settled/1.3)*.8;ctx.strokeStyle='#dbfff4';ctx.lineWidth=.65;
for(let ring=0;ring<2;ring++){ctx.beginPath();ctx.ellipse(x,y,2+settled*15+ring*3,1+settled*6+ring,0,0,Math.PI*2);ctx.stroke();}
for(let i=0;i<7;i++){
const a=i*Math.PI*2/7,age=Math.min(settled,.65),height=Math.max(0,32*age-48*age*age);
ctx.fillStyle=i%2?'#effff8':'#9bd4d7';ctx.beginPath();ctx.ellipse(x+Math.cos(a)*age*17,y+Math.sin(a)*age*6-height,.65,1.2,0,0,Math.PI*2);ctx.fill();
}
}
ctx.globalAlpha=wood?Math.min(1,(5.5-settled)/1.5):Math.max(0,1-settled/1.1);
}else ctx.globalAlpha=airborne?1:Math.max(0,Math.min(1,(8.7-settled)/1.5));
if(ctx.globalAlpha<=0){ctx.restore();return;}
const bob=!airborne&&!p.land?Math.sin(time*3+p.angle)*.6:0;
ctx.translate(x,y-z+bob);ctx.rotate(pose.angle);ctx.scale(p.size,p.size);
// Recognizable broken planks, painted hull panels, glass, engines and rails.
if(p.kind<=2){
polygon([[-6,-1.8],[3,-2],[6,-.7],[3,0],[5,1.7],[-5,1.5]],p.kind===0?'#d3ac70':p.kind===1?'#795438':'#f0d09b');
ctx.strokeStyle='#493a2a';ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(-5,-.6);ctx.lineTo(3,-.3);ctx.moveTo(-3,.8);ctx.lineTo(2,.6);ctx.stroke();
}else if(p.kind===3){polygon([[-6,-4],[5,-3],[7,1],[1,4],[-4,2]],'#497c7e');polygon([[-5,-3],[4,-2],[5,0],[-3,1]],'#b7c9b6');}
else if(p.kind===4){polygon([[-3,-4],[4,-2],[2,3],[-2,2]],'#b5e8e6');ctx.strokeStyle='#f4ffff';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(2,0);ctx.stroke();}
else if(p.kind===5){polygon([[-4,-5],[3,-4],[4,2],[1,5],[-3,3]],'#303d40');ctx.fillStyle='#899a9d';ctx.fillRect(-2,-3,3,2);ctx.fillStyle='#172a2e';for(let i=0;i<3;i++)ctx.fillRect(-2,i,4,.5);}
else if(p.kind===6){ctx.strokeStyle='#d6d9ce';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-7,2);ctx.lineTo(-4,-3);ctx.lineTo(5,-3);ctx.lineTo(7,1);ctx.stroke();}
else{polygon([[-3,-3],[4,-2],[3,3],[-4,2]],'#a7603e');ctx.fillStyle='#e7b36a';ctx.fillRect(-2,-2,4,1);}
ctx.restore();
}
function drawBoatExplosions(blasts=boatExplosions.values()){
for(const blast of blasts){
const age=blast.elapsed/1000,t=(blast.elapsed-BOAT_IGNITION_DURATION)/1000,x=blast.x,y=blast.y;
const scaleBlast=()=>{if(blast.scale>1){ctx.translate(x,y);ctx.scale(blast.scale,blast.scale);ctx.translate(-x,-y);}};
ctx.save();scaleBlast();
if(t<0){
const heat=age/(BOAT_IGNITION_DURATION/1000),c=Math.cos(blast.heading),sn=Math.sin(blast.heading);
// Hot reflections, spreading flame tongues, and soot build before detonation.
ctx.globalAlpha=.25+heat*.25;boatBlastGlow(x,y+4,25+heat*17,8,[[0,'#ff9e48'],[1,'#ff6a1000']]);ctx.globalAlpha=1;
for(let i=0;i<2+Math.floor(heat*10);i++){
const along=(i%6-2.5)*7,side=i<6?-5:5,fx=x+c*along-sn*side,fy=y+sn*along+c*side-4;
const height=(8+heat*25)*( .65+.35*Math.sin(age*19+i*2));
boatBlastGlow(fx,fy-height*.45,5+heat*3,height*.7,[[0,'#ffbd52bb'],[.45,'#eb5a1b66'],[1,'#cf3d0800']]);
ctx.beginPath();ctx.moveTo(fx-3,fy);ctx.bezierCurveTo(fx-7,fy-height*.35,fx+Math.sin(age*15+i)*7,fy-height*.75,fx+Math.sin(age*12+i)*4,fy-height);ctx.bezierCurveTo(fx+3,fy-height*.45,fx+7,fy-height*.3,fx+3,fy);ctx.closePath();ctx.fillStyle=i%2?'#f98127':'#ffb541';ctx.fill();
ctx.beginPath();ctx.moveTo(fx-1.6,fy);ctx.quadraticCurveTo(fx-3,fy-height*.4,fx+1,fy-height*.6);ctx.quadraticCurveTo(fx+4,fy-height*.2,fx+1.5,fy);ctx.fillStyle='#ffe5a0';ctx.fill();
}
for(let i=0;i<18;i++){
const q=(age*.65+i/18)%1;ctx.globalAlpha=q*(1-q)*heat*1.4;
boatBlastGlow(x+Math.sin(i*2+q*3)*13+q*10,y-15-q*62,5+q*13,7+q*15,[[0,'#353738'],[.6,'#4e4d49cc'],[1,'#5b585300']]);
}
ctx.restore();continue;
}
// Water-level pressure ring and a brief reflected flash.
if(t<1.8){
ctx.globalAlpha=Math.max(0,1-t/1.8);ctx.strokeStyle='#e5fff1';ctx.lineWidth=1.7*(1-t/1.8)+.2;
ctx.beginPath();ctx.ellipse(x,y,15+t*95,6+t*34,0,0,Math.PI*2);ctx.stroke();
ctx.globalAlpha=Math.max(0,1-t/.8)*.8;boatBlastGlow(x,y+7,65+t*60,18+t*12,[[0,'#fff7c3'],[.4,'#fda65b88'],[1,'#f07b3200']]);
}
ctx.globalAlpha=1;
// Many overlapping turbulent lobes use native, subpixel canvas gradients.
if(t<1.5){
const expansion=1-Math.exp(-t*9),fade=Math.max(0,1-t/1.5);
ctx.globalCompositeOperation='screen';ctx.globalAlpha=fade*.8;
boatBlastGlow(x,y-15-t*15,18+expansion*57,18+expansion*48,[[0,'#fff5c6'],[.25,'#ffcc6dbb'],[.65,'#f36a2444'],[1,'#d9420000']]);ctx.globalCompositeOperation='source-over';
for(const [i,p] of blast.cloud.entries()){
const a=t-p.delay*.5;if(a<0)continue;
const r=(8+expansion*44)*Math.sqrt(p.r),px=x+Math.cos(p.angle)*r,py=y-12+Math.sin(p.angle)*r*.7-a*26;
const radius=p.size*(.5+expansion)*Math.max(.15,1-a*.45);
ctx.globalAlpha=fade*(.65+p.r*.3);
boatBlastGlow(px,py,radius,radius*1.15,[[0,i%3?'#ffe3a5':'#fff5d4'],[.24,'#ffbc55'],[.52,'#f46d26'],[.78,'#b8361588'],[1,'#702d1400']]);
}
if(t<.13){ctx.globalAlpha=(1-t/.13)*.9;boatBlastGlow(x,y-8,38,30,[[0,'#ffffff'],[.4,'#fff6cb'],[1,'#ffe09b00']]);}
}
// Incandescent fragments streak outward, cooling along their trajectories.
for(const p of blast.sparks){if(t>p.life)continue;
const distance=p.speed*t,px=x+Math.cos(p.angle)*distance,py=y-8+Math.sin(p.angle)*distance*.7-25*t+35*t*t;
ctx.globalAlpha=Math.pow(1-t/p.life,1.5);ctx.strokeStyle=t<.25?'#fff2b6':'#e88c44';ctx.lineWidth=t<.3?1:.55;
ctx.beginPath();ctx.moveTo(px-Math.cos(p.angle)*5,py-Math.sin(p.angle)*3);ctx.lineTo(px,py);ctx.stroke();
}
ctx.restore();
// Discrete boat pieces follow gravity, with independent land/water impacts.
for(const p of [...blast.debris].sort((a,b)=>boatDebrisPose(a,t).y-boatDebrisPose(b,t).y))drawBoatDebris(p,t);
ctx.save();scaleBlast();
// Soot rolls upward and drifts, with lit lower edges giving way to dark smoke.
for(const [i,p] of blast.cloud.entries()){
const a=t-p.delay-.1;if(a<0||a>5.5)continue;
const expand=1-Math.exp(-a*2),px=x+Math.cos(p.angle)*Math.sqrt(p.r)*(15+expand*40)+a*(5+p.drift*12),py=y-14-a*23+Math.sin(p.angle)*18*expand;
const r=p.size*(.65+expand*1.1+a*.35);
ctx.globalAlpha=Math.min(1,a*3)*Math.max(0,1-a/5.5)*.47;
const lit=a<.8;
boatBlastGlow(px,py,r,r*1.15,[[0,lit?'#896447':'#414647'],[.45,lit?'#5c5045ee':'#525656dd'],[.8,'#66665f66'],[1,'#77766e00']]);
}
ctx.restore();
}
}
const TREE_BURN_DURATION=4200;
const TREE_REGROW_DURATION=5*60*1000;
const burnableTrees=new Map();
function registerBurnableTree(x,y,scale=1,kind='tree'){
const t={x,y,scale,kind,burnAge:null,regrowAge:0};burnableTrees.set(`${x},${y}`,t);
}
islandTreeLayouts.forEach((layout,i)=>layout.forEach(([dx,dy,scale])=>registerBurnableTree(locations[i].x+dx,locations[i].y+dy,scale)));
function boatIslandPlantings(island){
return island.id==='driftwood-isle'?[[-57,-29],[23,-41],[69,35],[-51,37]]:[[-57,-29],[38,-38],[62,16],[-51,37]];
}
for(const island of boatIslands)if(island.biome!=='crystal')for(const [dx,dy] of boatIslandPlantings(island))registerBurnableTree(island.x+dx,island.y+dy,island.biome==='pine'||island.biome==='palm'?1:.65,island.biome);
function checkTreeDragonFireHits(){checkDragonFireSceneryHits(burnableTrees);}
function checkDragonFireSceneryHits(targets){
if(58*petDragonFireEnvelope()<3)return;
for(const t of targets.values()){
if(t.burnAge!==null)continue;
const net=t.kind==='volleyballNet';
const halfWidth=(net?VOLLEYBALL_COURTS[t.index].w/2-3:t.kind==='lifeguardChair'?24:t.kind==='umbrella'?18:t.kind==='palm'?18:t.kind==='pine'?9:13)*t.scale;
const top=t.y-(net?20:t.kind==='lifeguardChair'?66:t.kind==='umbrella'?22:t.kind==='palm'?13:t.kind==='pine'?20:28)*t.scale,bottom=t.y+(net?4:t.kind==='lifeguardChair'?4:t.kind==='umbrella'?7:t.kind==='palm'?18:13)*t.scale;
const hit=dragonFireHits((x,y)=>{
if(x<t.x-halfWidth||x>t.x+halfWidth||y<top||y>bottom)return false;
if(net)t.ignitionX=x;
return true;
});
if(hit){t.burnAge=0;
if(net){volleySprayReactions.delete(t.index);if(volleyball?.index===t.index)leaveVolleyball();}
if(t.kind==='umbrella')sunbatherReactions.set(t.sunbather,{kind:'flee',elapsed:0});if(t.kind==='lifeguardChair')igniteLifeguardChair(t);}
}
}
function drawBurningTree(x,y){return drawBurningScenery(burnableTrees.get(`${x},${y}`));}
function drawBurningScenery(t){
if(!t||t.burnAge===null)return false;
const {x,y}=t;
const progress=t.burnAge/TREE_BURN_DURATION,s=t.scale;
const base=t.kind==='lifeguardChair'?y+4*s:t.kind==='umbrella'?y+7*s:treeRootY(t),top=y-(t.kind==='lifeguardChair'?66:t.kind==='umbrella'?22:t.kind==='palm'?13:t.kind==='pine'?20:28)*s;
// Keep the original geometry; progressively consume it from the crown downward.
const consumed=Math.max(0,(progress-.3)/.7),burnLine=top+(base-top)*consumed;
ctx.save();
if(progress>0){
ctx.globalAlpha=Math.min(1,progress*3)*(1-t.regrowAge/TREE_REGROW_DURATION);
ellipse(x,base,14*s,4*s,'#45443c88');
for(let i=0;i<5;i++)rect(x+(i-2)*4*s,base+(i%2)*s,3*s,2*s,i%2?'#77736a':'#3e3a35');
ctx.globalAlpha=1;
}
if(progress>=1&&t.regrowAge>0){
const growth=.04+.96*t.regrowAge/TREE_REGROW_DURATION;
// Anchor the new tree at its roots as its original sprite grows back.
ctx.save();ctx.translate(x,base);ctx.scale(growth,growth);ctx.translate(-x,-base);
if(t.kind==='lifeguardChair')drawLifeguardChair(t);
else if(t.kind==='umbrella')drawBeachUmbrellaSprite(x,y,t.color);
else if(t.kind==='palm')drawPalmSprite(x,y);
else if(t.kind==='pine')drawPineSprite(x,y);
else drawTreeSprite(x,y,s,t.kind==='orchard');
ctx.restore();
}
if(progress<1){
ctx.save();ctx.beginPath();ctx.rect(x-(t.kind==='lifeguardChair'?26:22)*s,burnLine,(t.kind==='lifeguardChair'?52:44)*s,base-burnLine+5*s);ctx.clip();
ctx.filter=`brightness(${1-progress*.75}) saturate(${1-progress*.9})`;
if(t.kind==='lifeguardChair')drawLifeguardChair(t);
else if(t.kind==='umbrella')drawBeachUmbrellaSprite(x,y,t.color);
else if(t.kind==='palm')drawPalmSprite(x,y);
else if(t.kind==='pine')drawPineSprite(x,y);
else drawTreeSprite(x,y,s,t.kind==='orchard');
ctx.restore();
if(t.burnAge===0){ctx.restore();return true;}
const intensity=Math.min(1,t.burnAge/180)*Math.min(1,(1-progress)*5);
for(let i=0;i<4;i++){
const fx=x+(i-1.5)*(t.kind==='palm'?7:5)*s;
const fy=Math.min(base,burnLine+(base-burnLine)*(.35+(i%2)*.35));
ctx.save();ctx.translate(fx,fy);ctx.rotate(-Math.PI/2);ctx.scale(.42*s,.48*s);
drawDragonFlame(180+(t.burnAge+i*137)%650,intensity,38+8*Math.sin(t.burnAge*.007+i),-Math.PI/2);
ctx.restore();
}
for(let i=0;i<5;i++){
const phase=(t.burnAge/1500+i/5)%1;ctx.globalAlpha=(1-phase)*.32*intensity;
ellipse(x+Math.sin(i*2+phase*3)*5*s+phase*8,burnLine-10*s-phase*35*s,(3+phase*6)*s,(4+phase*7)*s,'#96948b');
}
}
ctx.restore();return true;
}
function drawIslandTrees(walkers){
islandTreeLayouts.forEach((layout,i)=>{const l=locations[i];
if(!islandInView(l))return;
[...layout].sort((a,b)=>a[1]-b[1]).forEach(([x,y])=>drawIslandTree(l.x+x,l.y+y,walkers));
});
}
function onFinalIsland(){return inside(player.x,player.y,islandPolys[4]);}
function updateFerryPassUI(){
const active=state.ferryRemaining>0,ready=state.ferryTicket;
$('#buyFerryPass').hidden=active||ready;
$('#buyFerryPass').disabled=state.crystals<FERRY_PRICE;
$('#useFerryPass').hidden=!active&&!ready;
$('#useFerryPass').textContent=active?(boating&&activeVessel==='ferry'?'Aboard ferry':'Return to your ferry'):'Board ferry';
$('#useFerryPass').disabled=boating||!!beachTransfer;
}
function openFerry(boardImmediately=false){
if(boatUnavailable('ferry')){toast('The ferry is being rebuilt at its home dock. Repairs are free.');return;}
if(beachTransfer||volleyball||frisbeeGame)return;
if(wakeboardCrash||dragonFlight||wakeboardRide||surfSession){toast('Finish your current ride first.');return;}
if(voyage||shoreRecovery||boating)return;
stopFishing();
if(state.ferryRemaining>0){boardFerry();return;}
if(!onFinalIsland()&&!swimming){state.boatIsland=null;player.x=dock.x;player.y=dock.y-12;save();}
if(boardImmediately===true&&state.ferryTicket){boardFerry();return;}
const ready=state.ferryTicket,affordable=state.crystals>=FERRY_PRICE;
$('#ticketInfo').textContent=ready?'Use your ticket for a 5-minute ferry ride?':affordable?'Buy and use a ferry ticket · 25 crystals · 5 minutes?':'Ferry ticket · 25 crystals needed. Keep exploring to earn more.';
$('#buyTicket').hidden=ready||!affordable;
$('#boardFerry').hidden=!ready;
openMapPanel('ferry');canvas.focus({preventScroll:true});
}
function confirmFerryBoarding(){
if(activeMapPanel!=='ferry')return;

if(boatUnavailable('ferry')){closeMapPanel();toast('The ferry is being rebuilt at its home dock. Repairs are free.');return;}
if(!state.ferryTicket){if(state.crystals<FERRY_PRICE)return;buyFerryTicket();}
boardFerry();
}
function buyFerryTicket(){
if(state.ferryTicket||state.ferryRemaining>0||state.crystals<FERRY_PRICE)return;
state.crystals-=FERRY_PRICE;state.ferryTicket=true;update();chime();
}
function ferryBerth(departure){return {x:departure.x+(departure===dock?-28.5:28.5),y:departure.y+15};}
function nearbyFerryDock(){
return [dock,farDock].find(d=>Math.hypot(player.x-d.x,player.y-d.y)<35);
}
function boardFerry(){
if(waterChute?.haul)return;
if(boatUnavailable('ferry')){toast('The boat is being rebuilt at its home dock. Repairs are free.');return;}
if(beachTransfer||volleyball||frisbeeGame)return;
if(windsurfSession||wakeboardCrash||dragonFlight||wakeboardRide||volleyball||frisbeeGame){toast('Finish your current ride first.');return;}
if(shoreRecovery||boating)return;
const resume=state.ferryRemaining>0;
const landing=!swimming&&nearbyFerryDock();
if(resume){
if(diveAnimation||shoreClimb)return;
// Keep local reboarding (including the anchor haul) at the parked position.
const besideFerry=activeVessel==='ferry'&&Math.hypot(player.x-boatPosition.x,player.y-boatPosition.y)<=DOCK_BOARD_REACH;
if(besideFerry&&!(landing&&state.beachAnchor)){
if(state.beachAnchor){returnToAnchoredBoat();return;}
const water=waterChute&&{x:player.x,y:player.y};
retrieveBoatAnchor();stopFishing();swimming=false;boating=true;player.x=boatPosition.x;player.y=boatPosition.y;
if(water)startChuteHaul(water);
startBoatEngines();keys.clear();closeMapPanel();save();updateFishing();return;
}
if(!landing){toast('Reboard beside your ferry or visit either ferry dock to resume your ride.');return;}
}else{
if(!state.ferryTicket)return;
state.ferryTicket=false;state.ferryRemaining=FERRY_RIDE_DURATION;
}
// Either ferry pier can recall a live ride after a vessel switch or reload.
// Only a new ticket starts the clock.
state.beachAnchor=null;state.boatIsland=null;stopFishing();
const departure=landing||(onFinalIsland()?farDock:dock);
const parkedClose=activeVessel==='ferry'&&Math.hypot(boatPosition.x-departure.x,boatPosition.y-departure.y)<90;
parkCurrentVessel();
activeVessel='ferry';boating=true;swimming=false;diveAnimation=null;shoreClimb=null;timberStep=null;
const berth=resume?dockedBoatPose(departure,'ferry'):clearBoatBerth(parkedClose?boatPosition:ferryBerth(departure),ferryHeading);
if(resume)ferryHeading=berth.heading;
player.x=berth.x;player.y=berth.y;boatPosition={x:berth.x,y:berth.y};ferryPosition={...boatPosition};
resetBoatMotion();boatMotion.heading=ferryHeading;startBoatEngines();keys.clear();closeMapPanel();save();updateFishing();canvas.focus({preventScroll:true});
}
function cavernFlag(x,y,height=36,travelHeading=null,poleStep=2,flagStep=2){
if(!poleStep)return;
if(poleStep===1){rect(x-1,y-height/2,2,height/2,"#705d43");return;}
// Keep the pole upright; a moving ferry's pennant streams aft in world space.
const top=y-height,wave=Math.sin(frame/12)*2;
const direction=travelHeading===null?0:travelHeading+Math.PI;
const point=(along,down)=>[x+Math.cos(direction)*along,top+down+Math.sin(direction)*along*.55];
rect(x-1,top,2,height,'#705d43');rect(x-2,top-2,4,3,'#e9cc80');
if(!flagStep)return;
if(flagStep===1){polygon([point(1,2),point(6,5),point(1,14)],'#8266aa');return;}
// The middle of the cloth billows out even when its trailing edge is
// directly behind the mast in the map projection.
const billow=Math.sin(direction)**4*(8+wave);
if(billow>.25){
const fold=down=>{const [u,v]=point(11,down);return [u-billow,v];};
polygon([point(1,2),fold(2+wave),fold(14+wave),point(1,14)],'#9878bd');
polygon([fold(2+wave),point(20,3+wave),point(19,15+wave),fold(14+wave)],'#6f539d');
}
polygon([point(1,2),point(20,3+wave),point(19,15+wave),point(1,14)],'#8266aa');
polygon([point(2,3),point(4,3),point(4,13),point(2,13)],'#bda6db');
polygon([point(10,5),point(14,9),point(10,13),point(7,9)],'#f6e5ab');
}
// Sample the same repeating crest and peeling lip used by drawBeachWaves().
function boatWaveContact(x,y,heading,vessel,index,time,along=BOAT_WAKE_HULLS[vessel].edge[0][0]){
const bx=x+Math.cos(heading)*along,by=y+Math.sin(heading)*along;
const distance=beachShoreY(bx)-by;
if(distance<18||distance>SURF_SWELL_START+30)return null;
const recovery=islandSwellStrength(bx,by);if(!recovery)return null;
const local=820+((bx-820)%600+600)%600,profile=beachWaveProfile(local,index,time,state.surfRental);
const collapse=Math.max(0,1-surfWaveDistance(index,time)/45);
return {x:bx,y:by,offset:by-beachWaveSurfaceY(bx,index,time),
strength:recovery*coastalWaveSize(index,surfWaveDistance(index,time),time)*(1-collapse*.92)*(.25+.75*profile.breaking)};
}
function boatWaveImpulse(strength,heading,velocity,vessel){
// The shore slopes gently: its outward normal points mostly north on the map.
const slope=(beachShoreY(player.x+2)-beachShoreY(player.x-2))/4;
const direction=Math.sign(velocity),into=(Math.cos(heading)*slope-Math.sin(heading))*direction/Math.hypot(slope,1);
const size=vessel==='jetski'?2:vessel==='ferry'?.28:vessel==='speedboat'?.72:1;
const trimLift=1+boatTrimLevel()*.12;
return (24+Math.min(180,Math.abs(velocity))*.65)*Math.sqrt(strength)*(.4+.6*Math.max(0,into))*size*trimLift;
}
function boatSprayHullWidth(edge,along){
const segment=Math.max(1,edge.findIndex(p=>p[0]<=along));
const [ax,ay]=edge[segment-1],[bx,by]=edge[segment];
return ay+(by-ay)*(ax-along)/(ax-bx);
}
function emitBoatWaveSpray(x,y,heading,impact,landing=false,section=null,effect=null){
const motion=effect?.motion||boatMotion,scale=effect?.scale??1;
const edge=effect?.edge||BOAT_WAKE_HULLS[activeVessel].edge,bow=edge[0][0],stern=edge.at(-1)[0];
const perSection=effect?.perSection??(landing?5:6),count=landing?Math.round(40*scale):Math.ceil(bow-stern)*perSection;
motion.spray??=[];
for(let i=section===null?0:section*perSection;i<(section===null?count:section*perSection+perSection);i++){
const noise=n=>surfFoamNoise(i*17+n+(motion.waveSerial||0)*53);
const angle=landing?noise(1)*Math.PI*2:heading+(i%2?1:-1)*(Math.PI/2+(noise(1)-.5)*.36);
const mist=!landing&&i%perSection<2,gravity=landing?180:320;
const speed=(landing?18+noise(2)*35:8+noise(2)*20)*(.5+impact/100)*scale;
const vz=(landing?20+noise(3)*35:mist?16+noise(3)*16:28+noise(3)*50)*(.6+impact/120)*Math.sqrt(scale);
// Wave impact pushes water sideways, with only a little forward carry.
const inherited=landing?0:Math.sign(motion.velocity||0)*Math.min(Math.abs(motion.velocity||0)*.06,speed*.18);
let px=x,py=y,z=0,vx=Math.cos(angle)*speed+Math.cos(heading)*inherited,vy=Math.sin(angle)*speed+Math.sin(heading)*inherited;
if(!landing){
// Follow the actual tapered gunwale, including the pointed bow.
const t=Math.floor(i/perSection)/(count/perSection-1),along=bow+(stern-bow)*t;
const width=boatSprayHullWidth(edge,along),side=i%2?1:-1,across=(width+.4)*side;
// Push water clear of the widening hull instead of moving its origin offshore.
const relative=(motion.velocity||0)-(Math.cos(heading)*vx+Math.sin(heading)*vy);
const widening=Math.max(0,...edge.filter(p=>(along-p[0])*relative>0).map(p=>(p[1]-width)/Math.abs(along-p[0])));
const outward=(-Math.sin(heading)*vx+Math.cos(heading)*vy)*side;
const extra=Math.max(0,Math.abs(relative)*widening+4-outward);
vx-=Math.sin(heading)*side*extra;vy+=Math.cos(heading)*side*extra;
px+=Math.cos(heading)*(along-bow)-Math.sin(heading)*across;
py+=Math.sin(heading)*(along-bow)+Math.cos(heading)*across;
if(effect?.railPoint)[px,py,z]=effect.railPoint(along,across);
}
const life=(vz+Math.sqrt(vz*vz+2*gravity*z))/gravity;
motion.spray.push({x:px,y:py,z,vx,vy,vz,gravity,life,age:0,size:(landing?.7+noise(4)*1.3:mist?.2+noise(4)*.6:.45+noise(4)**2*4.4)*scale,trim:.8,wave:true,bow:!landing,mist});
}
if(section===null||section===0)motion.waveSerial=(motion.waveSerial||0)+1;
if(landing){motion.waveSplashes??=[];motion.waveSplashes.push({x,y,age:0,impact,scale:effect?.scale});}
}
function advanceBoatLanding(dt){
const landing=boatMotion.waveLanding;if(!landing)return;
landing.elapsed=Math.min(landing.duration,landing.elapsed+dt);
const edge=BOAT_WAKE_HULLS[activeVessel].edge,stern=edge.at(-1)[0],bow=edge[0][0];
// Water contact runs aft to forward as the raised bow slaps down.
while(landing.next<8&&landing.next/7<=landing.elapsed/landing.duration){
const section=landing.next++,along=stern+(bow-stern)*section/7;
emitBoatWaveSpray(player.x+Math.cos(boatMotion.heading)*along,player.y+Math.sin(boatMotion.heading)*along,boatMotion.heading,landing.impact*(.65+.35*section/7),true,section);
}
if(landing.elapsed>=landing.duration)boatMotion.waveLanding=null;
}
function boatWavePitch(vessel){
if(!boating||activeVessel!==vessel)return 0;
const landing=boatMotion.waveLanding;
if(landing)return landing.pitch*(1-landing.elapsed/landing.duration)**2;
return boatMotion.waveHeight>0?(boatMotion.wavePitch||0)*Math.min(1,(boatMotion.waveFlightAge||0)/100):0;
}
function beginBoatWavePose(x,y,heading,vessel){
ctx.save();
const tilt=Math.sin(boatWavePitch(vessel))*.85,c=Math.cos(heading),s=Math.sin(heading),stern=BOAT_WAKE_HULLS[vessel].edge.at(-1)[0];
// Pivot the complete hull, cabin and rider around the stern; shadows stay on water.
ctx.transform(1,-c*tilt,0,1-s*tilt,0,tilt*(c*x+s*y+stern));
}
function advanceBoatWaveSpray(time,effect=null){
const motion=effect?.motion||boatMotion,sweep=motion.waveSpraySweep;if(!sweep)return;
if(!effect&&(!boating||activeVessel!==sweep.vessel||fishingActive||boatAnchorBusy())){motion.waveSpraySweep=null;return;}
const edge=effect?.edge||BOAT_WAKE_HULLS[activeVessel].edge,bow=edge[0][0],stern=edge.at(-1)[0],sections=Math.ceil(bow-stern);
for(;sweep.next<sections;sweep.next++){
const section=sweep.reverse?sections-1-sweep.next:sweep.next;
const along=bow+(stern-bow)*section/(sections-1);
const contact=boatWaveContact(player.x,player.y,motion.heading,effect?'fishing':activeVessel,sweep.index,time,along);
// Each hull section emits only when it reaches this crest, even during a jump.
if(!contact||Math.abs(contact.offset)>60){motion.waveSpraySweep=null;return;}
if(contact.offset*sweep.direction<0)break;
const heading=motion.heading;
emitBoatWaveSpray(player.x+Math.cos(heading)*bow,player.y+Math.sin(heading)*bow,heading,sweep.impact,false,section,effect);
}
if(sweep.next>=sections)motion.waveSpraySweep=null;
}
function advanceBoatWaves(dt){
if(dt<=0)return;
const motion=boatMotion,step=dt/1000;
motion.waveSplashes=(motion.waveSplashes||[]).filter(p=>{p.age+=dt;return p.age<850;});
if(!boating){motion.flightHeading=null;motion.waveHeight=0;motion.waveVelocity=0;motion.waveContacts=null;motion.waveSpraySweep=null;motion.waveLanding=null;motion.wavePitch=0;return;}
advanceBoatLanding(dt);
if((motion.waveHeight||0)>0){
motion.waveFlightAge=(motion.waveFlightAge||0)+dt;
const velocity=motion.waveVelocity||0;
motion.waveHeight+=velocity*step-90*step*step;
motion.waveVelocity=velocity-180*step;
if(motion.waveHeight<=0){
const impact=Math.abs(motion.waveVelocity);motion.waveHeight=0;motion.waveVelocity=0;
if(islandPolys.some(poly=>boatPolygonsOverlap(boatHull(player.x,player.y,motion.heading),poly))){
destroyBoat({x:player.x,y:player.y,heading:motion.heading,vessel:activeVessel},true);return;
}
if(activeVessel==='jetski'){
// Water catches the hull sideways, leaving the momentum along the ski.
motion.velocity*=Math.cos((motion.flightHeading??motion.heading)-motion.heading);
// The stern digs into the water and sheds most of the backward speed on impact.
if(motion.velocity<0)motion.velocity*=.4;
motion.flightHeading=null;motion.turnRate=0;
}
if(motion.wavePitch>0){
motion.waveLanding={elapsed:0,duration:100+motion.wavePitch/.065*40,next:0,impact,pitch:motion.wavePitch};
advanceBoatLanding(0);
}else emitBoatWaveSpray(player.x,player.y,motion.heading,impact,true);
}
}
const time=state.surfRental?surfClock:frame*16.667,previous=motion.waveContacts||[];
advanceBoatWaveSpray(time);
const contacts=Array.from({length:3},(_,i)=>boatWaveContact(player.x,player.y,motion.heading,activeVessel,i,time));
motion.waveContacts=contacts;
if(fishingActive||boatAnchorBusy()||Math.abs(motion.velocity||0)<12||motion.waveHeight>0||motion.waveLanding)return;
for(let i=0;i<contacts.length;i++){
const hit=contacts[i],before=previous[i];if(!hit)continue;
// A crest can meet the bow from either side. Ignore the offshore wave wrap.
const crossing=before&&Math.abs(hit.offset-before.offset)<60&&hit.offset*before.offset<=0;
if(!crossing)continue;
const impulse=boatWaveImpulse(hit.strength,motion.heading,motion.velocity,activeVessel);
emitBoatWaveSpray(hit.x,hit.y,motion.heading,impulse,false,0);
motion.waveSpraySweep={vessel:activeVessel,index:i,next:1,impact:impulse,direction:Math.sign(hit.offset-before.offset)};
advanceBoatWaveSpray(time);
motion.waveHeight=.1;motion.waveVelocity=impulse;
motion.wavePitch=boatTrimLevel()*.065;motion.waveFlightAge=0;
break;
}
}
function drawBoatWaveSplashes(vessel,effect=null){
if(!effect&&activeVessel!==vessel)return;
const motion=effect?.motion||boatMotion,scale=effect?.scale??1;
ctx.save();
for(const p of motion.waveSplashes||[]){
const t=p.age/850,r=(8+t*(18+p.impact*.15))*(p.scale??scale);
ctx.globalAlpha=(1-t)*.65;ctx.strokeStyle='#e7fff6';ctx.lineWidth=(2*(1-t)+.5)*(p.scale??scale);
ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*.45,0,0,Math.PI*2);ctx.stroke();
}
ctx.restore();
}
function jetskiNozzlePose(x,y,heading,steering=0,roll=0){
const angle=heading+Math.PI+steering,dx=Math.cos(angle),dy=Math.sin(angle);
// Keep the outlet close to the transom centerline as the hull banks.
return {x:x-15*Math.cos(heading)+3*dx,y:y-15*Math.sin(heading)+3*dy,height:1+boatHullLift(roll)*.85,angle,dx,dy};
}
// A water-fed jet keeps a small idle tail and drains briefly after takeoff.
function advanceJetskiJet(dt){
if(dt<=0)return;
const motion=boatMotion;
if(activeVessel!=='jetski'||!boating||fishingActive||boatAnchorBusy()||!vesselHasPower()||motion.engineStage!=='running'){
motion.jetWaterRemaining=0;motion.jetSprayClock=0;return;
}
const wet=(motion.waveHeight||0)<=2,remaining=wet?450:(motion.jetWaterRemaining||0);
motion.jetWaterRemaining=wet?450:Math.max(0,remaining-dt);
const emitting=wet?dt:Math.min(dt,remaining);
if(emitting<=0){motion.jetSprayClock=0;return;}
const strength=(.28+.72*Math.max(Math.abs(motion.velocity||0)/250,Math.max(0,motion.throttle||0)))*(wet?1:remaining/450);
motion.jetSprayClock=(motion.jetSprayClock||0)+emitting;
const nozzle=jetskiNozzlePose(player.x,player.y,motion.heading,motion.steering,motion.roll);
const travel=motion.flightHeading??(motion.sternSlide?motion.travelHeading:motion.heading);
const carry=motion.sternSlide?motion.slideTravelSpeed:motion.velocity;
const carryX=Math.cos(travel)*carry,carryY=Math.sin(travel)*carry;
while(motion.jetSprayClock>=12){
motion.jetSprayClock-=12;
for(let i=0;i<5;i++){
const seed=motion.spraySerial=(motion.spraySerial||0)+1,random=n=>{const v=Math.sin(seed*127.1+n*311.7)*43758.5453;return v-Math.floor(v);};
const gravity=180,z=(motion.waveHeight||0)+jetskiSurfaceBounce(motion)+nozzle.height,height=(5.6+random(1)*8)*strength,vz=Math.sqrt(2*gravity*height);
const life=(vz+Math.sqrt(vz*vz+2*gravity*z))/gravity;
const jet=(120+random(2)*96)*(.5+strength*.5),sideways=(random(3)-.5)*(5+strength*9);
motion.spray.push({jet:true,x:nozzle.x,y:nozzle.y,z,
vx:carryX+nozzle.dx*jet-nozzle.dy*sideways,vy:carryY+nozzle.dy*jet+nozzle.dx*sideways,
vz,gravity,life,age:motion.jetSprayClock/1000,size:.55+random(4)*.75,trim:.8,reach:jet*life,height});
}
}
}
function advanceBoatSpray(dt){
const spray=boatMotion.spray??=[];
for(const p of spray)p.age+=dt/1000;
advanceJetskiJet(dt);
spraySunbathers(spray);
sprayPetDragon(spray);
sprayVolleyballers(spray);
sprayBeachLifeguards(spray);
boatMotion.spray=spray.filter(p=>p.age<p.life+.22).slice(-1000);
const trim=boatTrimLevel()/5,maximumTrim=trim===1;
// Exposed props throw a full rooster tail under forward thrust, even at rest.
const maximumThrust=maximumTrim&&boatMotion.throttle>0&&boatMotion.engineStage==='running'&&boatMotion.velocity>=0;
const speed=maximumThrust?1:Math.min(1,(boatMotion.velocity||0)/140);
if(!boating||fishingActive||boatAnchorBusy()||trim<=0||speed<.06||(!maximumThrust&&boatMotion.power<.05)){boatMotion.sprayClock=0;return;}
boatMotion.sprayClock=(boatMotion.sprayClock||0)+dt;
const interval=18-8*trim,heading=boatMotion.heading,c=Math.cos(heading),sn=Math.sin(heading);
const stern=activeVessel==='ferry'?41:activeVessel==='speedboat'?32:25,spacing=activeVessel==='ferry'?8:activeVessel==='speedboat'?9:6;
while(boatMotion.sprayClock>=interval){
boatMotion.sprayClock-=interval;
for(const side of outboardOffsets(activeVessel,spacing))for(let i=0;i<(maximumTrim?5:3);i++){
const seed=++boatMotion.spraySerial,random=n=>{const v=Math.sin(seed*127.1+n*311.7)*43758.5453;return v-Math.floor(v);};
// Higher trim lengthens the jet much more than its rise, flattening the rooster tail.
const reach=(20+trim*80+random(1)*(12+trim*34))*speed*(maximumTrim?1.8:1);
const height=(8+trim*6)*speed*(.65+random(2)*.35)*(maximumTrim?1.6:1);
const gravity=180,life=Math.sqrt(8*height/gravity),jet=reach/life;
const sideways=(random(3)-.5)*(5+trim*17)*(maximumTrim?1.5:1),inherited=boatMotion.velocity,jetHeading=heading+(boatMotion.steering||0);
boatMotion.spray.push({x:player.x-c*stern-sn*side,y:player.y-sn*stern+c*side,
vx:c*inherited-Math.cos(jetHeading)*jet-sn*sideways,vy:sn*inherited-Math.sin(jetHeading)*jet+c*sideways,
vz:gravity*life/2,gravity,life,age:boatMotion.sprayClock/1000,size:(.45+random(4)*(.55+trim*.55))*(maximumTrim?1.25:1),trim,reach,height});
}
}
boatMotion.spray=boatMotion.spray.slice(-1000);
spraySunbathers(boatMotion.spray);
sprayPetDragon(boatMotion.spray);
sprayVolleyballers(boatMotion.spray);
sprayBeachLifeguards(boatMotion.spray);
}
function clipBoatWaveSpray(vessel){
if(!boating||activeVessel!==vessel)return;
const edge=BOAT_WAKE_HULLS[vessel].edge,outline=[...edge.map(([a,b])=>[a,-b]),...edge.slice(1).reverse()];
const project=boatHullProjection(boatMotion.heading,boatMotion.roll||0),height=(boatMotion.waveHeight||0)+(vessel==='ferry'?FERRY_DECK_OFFSET:0);
// Raised spray on the far side passes behind the deck, never over its interior.
ctx.beginPath();ctx.rect(WORLD.left-1000,-1000,WORLD.width+2000,WORLD.height+2000);
outline.forEach(([along,across],i)=>{
const p=project(along,across);
const tilt=Math.sin(boatWavePitch(vessel))*.85;
p[1]-=(Math.cos(boatMotion.heading)*p[0]+Math.sin(boatMotion.heading)*p[1]-edge.at(-1)[0])*tilt;
const x=boatPosition.x+p[0],y=boatPosition.y-height+p[1];
if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
});
ctx.closePath();ctx.clip('evenodd');
}
function drawBoatTrimSpray(x,y,heading,vessel,foreground=false,effect=null){
if(!effect&&activeVessel!==vessel)return;
const motion=effect?.motion||boatMotion;
ctx.save();ctx.lineCap='round';
for(const bowPass of [false,true]){
if(bowPass&&!foreground)continue;
ctx.save();if(bowPass){if(effect)effect.clip?.();else clipBoatWaveSpray(vessel);}
for(const p of motion.spray||[]){
if(!!p.bow!==bowPass)continue;
const t=Math.min(p.age,p.life),progress=t/p.life;
const px=p.x+p.vx*t,py=p.y+p.vy*t,z=Math.max(0,(p.z||0)+p.vz*t-p.gravity*t*t/2);
const dragon=dragonFlight?player:petDragonPosition,altitude=dragonFlight?.altitude||0;
const overDragon=!effect&&p.age<p.life&&z>=altitude&&Math.abs(px-dragon.x)<42&&Math.abs(py-z-(dragon.y-altitude))<35;
// Bow impact spray rises in front of the hull and the breaking wave.
if((p.bow||overDragon)!==foreground)continue;
if(p.mist){
// Fine mist expands into a translucent haze and fades close to the hull.
if(p.age<p.life){
const radius=p.size*(1+progress*4);
ctx.globalAlpha=.22*(1-progress)**2;
ellipse(px,py-z,radius,radius*.7,'#e7fff8');
}
continue;
}
if(p.age<p.life){
// A narrow jet breaks into fine droplets; gravity brings each one back down.
const tail=Math.min(t,.014+progress*.022),prev=t-tail;
const prevZ=Math.max(0,(p.z||0)+p.vz*prev-p.gravity*prev*prev/2);
ctx.globalAlpha=(p.bow?.95:.35+p.trim*.4)*(1-progress*.5);ctx.strokeStyle=p.bow?'#f2fff9':progress<.3?'#cceee8':'#f2fff9';
ctx.lineWidth=p.size*(progress<.25?1.7:1);
ctx.beginPath();ctx.moveTo(p.x+p.vx*prev,p.y+p.vy*prev-prevZ);ctx.lineTo(px,py-z);ctx.stroke();
if(p.bow||progress>.2)ellipse(px,py-z,p.size,p.size*.7,'#f5fffc');
}else{
const splash=(p.age-p.life)/.22;
ctx.globalAlpha=(1-splash)*.32;ctx.strokeStyle='#e6faf3';ctx.lineWidth=.7;
ctx.beginPath();ctx.ellipse(px,py,1+splash*3,.5+splash,0,0,Math.PI*2);ctx.stroke();
}
}
ctx.restore();
}
ctx.restore();
}
function drawBoatExhaust(x,y,heading,vessel){
if(!boating||activeVessel!==vessel||boatMotion.engineAge>=1000)return;
const age=boatMotion.engineAge/1000,stern=vessel==='ferry'?41:vessel==='speedboat'?32:25,spacing=vessel==='ferry'?8:vessel==='speedboat'?9:6;
ctx.save();
for(const side of outboardOffsets(activeVessel,spacing))for(let i=0;i<5;i++){
const delay=i*.055,t=age-delay;if(t<0)continue;
const aft=stern+3+t*14+i*1.2,across=side+Math.sin(i*2.1)*t*5;
const px=x-Math.cos(heading)*aft-Math.sin(heading)*across;
const py=y-Math.sin(heading)*aft+Math.cos(heading)*across-3-t*15;
ctx.globalAlpha=Math.max(0,1-t/.8)*.22;
ellipse(px,py,1.8+t*6,1.4+t*5,i%2?'#d5ded6':'#a4b3ac');
}
ctx.restore();
}
function drawOutboardMotors(vessel,active,motion=boatMotion,build=false){
const stern=vessel==='ferry'?35:vessel==='speedboat'?26:vessel==='tow'?TOW_TRANSOM-3:20,spacing=vessel==='ferry'?8:vessel==='speedboat'?9:6;
const trimStep=motion.trimStep||0,trim=active?(trimStep<=5?trimStep:10-trimStep)/5:0;
for(const [index,side] of outboardOffsets(vessel,spacing).entries()){
const step=boatBuildPart(build,"engine"+index);if(!step)continue;
ctx.save();
const vibration=active?(motion.engineStage==='starting'?Math.sin(motion.engineAge*.075)*.55:motion.engineStage==='running'?Math.sin(frame*.9+side)*(.12+motion.power*.2):0):0;
ctx.translate(-stern+vibration,side);
// Stern brackets, separate engine cowlings, and trimmed lower units.
rect(-1,-4,4,8,'#526261');
ctx.save();ctx.rotate(active?(motion.steering||0):0);ctx.translate(-trim*2,0);
const ferry=vessel==='ferry',size=ferry?1.4:1;ctx.scale(size*(1-trim*.12),size);
// Keep the gearcase behind the bevelled cover as the motor swivels.
if(ferry){
rect(-6,-2,5,4,'#496474');rect(-8,-2,2,4,'#86a5ad');
}else{
rect(-8,-2,4,5-trim*2,'#4b6369');
rect(-9,-1,1.5,3-trim,'#a1bec3');
}
if(step===2){
polygon([[-7,-2.6],[-5,-4],[1,-4],[3,-2],[3,2],[1,4],[-5,4],[-7,2.6]],'#34494f');
polygon([[-6,-2.4],[-4,-3.4],[.5,-3.4],[2,-2],[2,2],[-6,2]],'#587787');
polygon([[-7,-2.5],[-4,-2],[-4,2],[-7,2.6]],'#132939');
for(const a of [-5.9,-4.9])characterLimb([[a,-1.6],[a,1.6]],'#8ca9b2',.48);
characterLimb([[-2.6,-2.6],[-1.6,0],[-2.6,2.6]],'#f6f7dc',.8);
const stripe=vessel==='speedboat'?'#4ce3e1':vessel==='fishing'?'#ffbf58':'#fa704b';
characterLimb([[-3.5,-2.3],[-2.6,0],[-3.5,2.3]],stripe,.6);
}
ctx.restore();ctx.restore();
}
}
// Roll is a damped spring driven by lateral acceleration, in radians.
function advanceHullRoll(motion,dt,target){
for(let remaining=dt/1000;remaining>0;){
const step=Math.min(.01,remaining);remaining-=step;
motion.rollVelocity=(motion.rollVelocity||0)+(70*(target-(motion.roll||0))-12*(motion.rollVelocity||0))*step;
motion.roll=(motion.roll||0)+motion.rollVelocity*step;
}
}
function advanceTowHullRoll(motion,oldHeading,velocity,dt){
const turn=Math.atan2(Math.sin(motion.heading-oldHeading),Math.cos(motion.heading-oldHeading));
advanceHullRoll(motion,dt,boatRollTarget('fishing',velocity,turn*1000/dt));
}
function boatRollTarget(vessel,velocity,turnRate){
const limit=vessel==='speedboat'?.48:vessel==='ferry'?.22:.36;
return Math.max(-limit,Math.min(limit,velocity*turnRate*.0018));
}
// The outside chine lifts clear of the water as the boat banks.
function boatHullLift(roll){return Math.sin(roll)**2*26;}
function boatHullProjection(heading,roll){
const c=Math.cos(heading),s=Math.sin(heading),cr=Math.cos(roll),sr=Math.sin(roll);
// Elevation projects vertically on screen; the low gunwale leans into the turn.
return (along,across,height=2)=>{
const side=across*cr+height*sr,z=height*cr-across*sr+boatHullLift(roll);
return [c*along-s*side,s*along+c*side-z*.85];
};
}
// The ferry carries its deck higher than the open boats. Shift the entire
// superstructure together, keeping the clipping plane at sea level.
const FERRY_DECK_RISE=5.5,FERRY_DECK_OFFSET=FERRY_DECK_RISE*.85;
function ferryHullSection([along,across]){
const edge=BOAT_WAKE_HULLS.ferry.edge,bow=edge[0][0],stern=edge.at(-1)[0];
const forward=Math.max(0,along)/bow;
const chine=[along+.65-forward*3.8,across*(.96-.07*forward),-FERRY_DECK_RISE-1.2];
// Sharper V under the bow, shallower sections approaching the transom.
const keel=[chine[0],0,chine[2]-Math.abs(chine[1])*(.34+.92*(along-stern)/(bow-stern))];
return {deck:[along,across,2],chine,keel};
}
const OPEN_BOAT_PAINT={
fishing:{rim:'#295861',stripe:'#f6b248',side:'#197879'},
speedboat:{rim:'#173c55',stripe:'#fc6944',side:'#1299ae'},
tow:{rim:'#225068',stripe:'#ff8145',side:'#387d98'},
jetski:{rim:'#193c52',stripe:'#ffb634',side:'#cc5031'}
};
function openBoatHullSection([along,across],edge,vessel){
// Taper each section inward and rake the lower stern toward the bow.
const t=(edge[0][0]-along)/(edge[0][0]-edge.at(-1)[0]);
const chine=[along+t*2,across*.72,-2.5*Math.sin(t*Math.PI*.7)];
const keel=[along+t*5,0,-(vessel==='speedboat'?10:8)*Math.sin(t*Math.PI*.75)];
return {deck:[along,across,2],chine,keel};
}
function beginBoatHull(x,y,heading,vessel,roll=0,build=false,deckHeight=null){
const edge=BOAT_WAKE_HULLS[vessel].edge;
const outline=[...edge.map(([a,b])=>[a,-b]),...edge.slice(1).reverse()];
const project=boatHullProjection(heading,roll),cr=Math.cos(roll),sr=Math.sin(roll);
const lift=boatHullLift(roll)+(vessel==='ferry'?FERRY_DECK_RISE:0);
// Clip facets at the water surface so submerged keel faces never show through water.
const aboveWater=vertices=>{
const result=[];
for(let i=0;i<vertices.length;i++){
const a=vertices[i],b=vertices[(i+1)%vertices.length],az=a[2]*cr-a[1]*sr+lift,bz=b[2]*cr-b[1]*sr+lift;
if(az>=0)result.push(a);
if((az>=0)!==(bz>=0)){const t=az/(az-bz);result.push(a.map((v,j)=>v+(b[j]-v)*t));}
}
return result.map(p=>project(...p));
};
ctx.save();ctx.translate(x,y);
const faces=[];
const panel=(vertices,color)=>{
const points=aboveWater(vertices);
const area=points.reduce((sum,p,j)=>{const q=points[(j+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
if(points.length>=3&&area>0.01)faces.push({points,color,depth:Math.max(...points.map(p=>p[1]))});
};
const paint=OPEN_BOAT_PAINT[vessel];
const sections=outline.map(p=>vessel==='ferry'?ferryHullSection(p):openBoatHullSection(p,edge,vessel));
if(deckHeight)for(const section of sections)section.deck[2]=deckHeight(section.deck[0]);
for(let i=0;i<outline.length;i++){
const a=outline[i],b=outline[(i+1)%outline.length];
const left=sections[i],right=sections[(i+1)%outline.length];
// Use the same sloping side for the paint bands so they follow the bank
// and disappear independently below the water on the low side.
const at=(section,t)=>section.deck.map((v,j)=>v+(section.chine[j]-v)*t);
const band=(lo,hi,color)=>panel([at(left,lo),at(right,lo),at(right,hi),at(left,hi)],boatBuildColor(build,color));
if(paint){
band(0,.25,paint.stripe);
band(.25,1,paint.side);
panel([left.chine,right.chine,right.keel,left.keel],boatBuildColor(build,a[1]+b[1]<0?'#c2cead':'#8eafa4'));
}else{
band(0,.15,'#fff0be');
band(.15,.42,a[0]===b[0]?'#17364c':a[0]>10||b[0]>10?'#1b435e':'#20516a');
band(.42,.59,'#ed563b');
band(.59,1,'#12374f');
panel([left.chine,right.chine,right.keel,left.keel],boatBuildColor(build,'#0b263e'));
}
}
faces.sort((a,b)=>a.depth-b.depth).forEach(face=>polygon(face.points,face.color));
const origin=project(0,0,deckHeight?.(0)),along=project(1,0,deckHeight?.(1)),across=project(0,1,deckHeight?.(0));
ctx.transform(along[0]-origin[0],along[1]-origin[1],across[0]-origin[0],across[1]-origin[1],origin[0],origin[1]);
if(paint)polygon(outline,boatBuildColor(build,paint.rim));
}
// The deck transform handles flat paint. Raised fittings need all three hull axes.
function boatFittingProjection(x,y,heading,roll){
const project=boatHullProjection(heading,roll);
return (along,across,height)=>{
const [dx,dy]=project(along,across,height);
return [x+dx,y+dy];
};
}
function drawBoatRunningLights(along,across){
for(const side of [-1,1]){
characterEllipse(along,side*across,1.85,1.1,'#193c49');
characterEllipse(along,side*across,1.35,.78,side<0?'#ff5539':'#43eeae');
characterEllipse(along+.4,side*across,.46,.4,'#fffada');
}
}
const JETSKI_COWL_HEIGHT=9;
function jetskiHandleGrip(side,steering=0){
const angle=-steering;
return [8.4-Math.sin(angle)*side*4.8,Math.cos(angle)*side*4.8,6.6];
}
function drawJetskiHandlebars(x,y,heading,roll,steering=0,buildStep=2){
if(!buildStep)return null;
const project=boatHullProjection(heading,roll);
const point=(along,across,height)=>{const p=project(along,across,height/.85);return [x+p[0],y+p[1]];};
// The rider origin sits five units aft and two screen pixels above the hull origin.
const mount=project(3.6,0,JETSKI_COWL_HEIGHT),hub=point(8.4,0,6.6);
characterLimb([[x+5*Math.cos(heading)+mount[0],y+5*Math.sin(heading)+2+mount[1]],hub],'#52676c',2.2);
if(buildStep===2){
characterLimb([point(...jetskiHandleGrip(-1,steering)),hub,point(...jetskiHandleGrip(1,steering))],'#c6dadd',1.5);
for(const side of [-1,1]){
const grip=jetskiHandleGrip(side,steering),inside=jetskiHandleGrip(side*.68,steering);
characterLimb([point(...inside),point(...grip)],'#243b42',2.4);
}
}
return {point};
}
function drawJetskiHood(x,y,heading,roll,rebuilding=false){
const step=boatBuildPart(rebuilding,'deck');
if(!step)return;
const point=boatFittingProjection(x,y,heading,roll);
const nose=point(18,0,1.5);
const nearSide=Math.cos(heading)>=0?1:-1;
for(const side of [-nearSide,nearSide]){
const base=point(2,side*5,1.8),rim=point(4,side*4.6,4.9),bow=point(12,side*3,3.3);
const crown=point(3.6,side*1.7,JETSKI_COWL_HEIGHT),ridge=point(9,side*1.4,6);
polygon([base,point(12,side*4,1.8),nose,bow,rim],boatBuildColor(rebuilding,'#b95735'));
polygon([base,rim,crown],boatBuildColor(rebuilding,'#344b53'));
polygon([rim,bow,nose,ridge,crown],boatBuildColor(rebuilding,side<0?'#dd7943':'#eb914c'));
characterLimb([rim,bow,nose],'#ffd48a',.65);
if(step===2){
polygon([point(5,side*4,5.4),point(6,side*2.3,7),point(12,side*2.3,4)],'#293e4b');
characterLimb([point(11,side*2.6,4.2),point(14.8,side*1.4,2.9)],'#fffad8',1.15);
}
}
polygon([point(3.6,-1.7,JETSKI_COWL_HEIGHT),point(9,-1.4,6),nose,point(9,1.4,6),point(3.6,1.7,JETSKI_COWL_HEIGHT)],boatBuildColor(rebuilding,'#f3be50'));
if(step===2){
polygon([point(5,-1.4,8.5),point(14,0,3.4),point(5,1.4,8.5),point(7,0,7)],'#ee5232');
}
if(Math.sin(heading)<0){
polygon([point(2,-5,1.8),point(2,5,1.8),point(3.6,1.7,JETSKI_COWL_HEIGHT),point(3.6,-1.7,JETSKI_COWL_HEIGHT)],boatBuildColor(rebuilding,'#344b53'));
if(step===2)characterLimb([point(3,-1.4,6),point(3,1.4,6)],'#87e7e2',1.4);
}
}
const BOAT_INNER_DECKS={
fishing:[[-20,-7],[6,-8],[16,-4],[21,0],[16,4],[6,8],[-20,7]],
speedboat:[[-24,-8],[6,-9],[24,-3],[28,0],[24,3],[6,9],[-24,8]],
ferry:[[-34,-10],[10,-13],[28,-6],[35,0],[28,6],[10,13],[-34,10]],
tow:[[-28,-9],[10,-9],[22,-6],[29,0],[22,6],[10,9],[-28,9]],
};
function projectedBoatDeck(vessel,x,y,heading,roll){
const project=boatHullProjection(heading,roll);
return BOAT_INNER_DECKS[vessel].map(([along,across])=>{
const [dx,dy]=project(along,across);
return [x+dx,y+dy];
});
}
function drawSeatedBoatRider(x,y,heading,roll,motion=boatMotion,vessel='boat',deck=null){
if(waterChute?.haul&&motion===boatMotion)return;
const jetski=vessel==='jetski';
y-=boatHullLift(roll)*.85;
const colors=characterColors(),girl=currentProfile().character==='girl';
const project=boatHullProjection(heading,roll),lift=boatHullLift(roll)*.85;
// Every joint and garment vertex uses the hull's longitudinal, lateral, and vertical axes.
const point=(along,across,height=0)=>{const p=project(along,across,height/.85);return [x+p[0],y+p[1]+lift];};
if(deck){
ctx.save();ctx.beginPath();ctx.moveTo(...deck[0]);
for(const corner of deck.slice(1))ctx.lineTo(...corner);
ctx.closePath();ctx.clip();
}
characterLimb([point(-2,-4,-1),point(-2,4,-1)],'#344f58',3.5);
for(const leg of [-1,1]){
const knee=point(4,leg*(jetski?3.6:2),jetski?1:-1);
const heel=jetski?point(2,leg*4,0):point(5,leg*2,-4);
const toe=jetski?point(5,leg*4,0):point(7,leg*2,-4);
characterLimb([point(0,leg*2),knee,heel],leg<0?'#354d52':'#49656a',2.6);
characterLimb([heel,toe],'#293e43',2.8);
characterEllipse(heel[0],heel[1]-.5,.85,.48,'#a5c3bd');
characterEllipse(toe[0],toe[1]+.6,.97,.45,'#e4d4ac');
}
if(deck)ctx.restore();
const backView=Math.sin(heading)<0;
// The motor points against forward yaw. Follow actual yaw so reverse also reads correctly.
const speed=Math.min(1,Math.abs(motion.velocity||0)/100);
const turn=Math.max(-.55,Math.min(.55,(motion.turnRate||0)*.48));
const wind=speed*(1.2+.55*Math.sin((motion.phase||0)*.22));
const head=()=>drawBoatRiderHead(x,y,heading,roll,colors.hair,girl,turn*.42,wind);
const drawControl=()=>jetski?drawJetskiHandlebars(x,y,heading,roll,motion.steering||0):drawBoatSteeringWheel(x,y,heading,motion.steering||0,2,roll);
const rearWheel=backView?drawControl():null;
const drawArm=side=>{
const shoulder=point(.6,side*3.4,5.7);
const grip=jetski?jetskiHandleGrip(side,motion.steering||0):null;
// Brace the outside elbow in a turn without slipping off the rim.
const brace=speed*(.6-side*turn);
const elbow=grip?point(grip[0]*.4,side*(6+brace),4.2+brace):point(3.2,side*(3.2+brace),2.7+brace);
const angle=(side<0?Math.PI*.75:Math.PI*.25)+(motion.steering||0)*.3;
const hand=grip?point(...grip):point(5.5+Math.sin(angle)*1.2,Math.cos(angle)*3.5,5+Math.sin(angle)*2.8);
characterArm(shoulder,elbow,hand,colors);
};
const farSide=Math.cos(heading)>=0?-1:1;
drawArm(farSide);
const bottom=[[1.4,-2.8,0],[1.4,2.8,0],[-1.6,2.8,0],[-1.6,-2.8,0]];
const top=[[1.5,-3.5,6.6],[1.5,3.5,6.6],[-.9,3.5,6.6],[-.9,-3.5,6.6]];
// Cull hidden garment panels instead of swapping between flat sprites at a heading threshold.
const panels=[];
for(let i=0;i<4;i++){
const j=(i+1)%4,vertices=[bottom[i],bottom[j],top[j],top[i]],points=vertices.map(v=>point(...v));
const area=points.reduce((sum,p,k)=>{const q=points[(k+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
if(area>.01)panels.push({i,points});
}
for(const {i,points} of panels){
polygon(points,colors.shirt);
const mid=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
polygon([mid(points[0],points[3],.46),mid(points[1],points[2],.46),mid(points[1],points[2],.71),mid(points[0],points[3],.71)],colors.accent);
characterLimb([points[0],points[1]],'#344e56',.85);
characterLimb([mid(points[0],points[3],.28),mid(points[1],points[2],.28)],'#f9dd9a',.75);
if(i===0){characterLimb([point(1.6,0,.7),point(1.6,0,6)],'#e2d6b3',.6);characterEllipse(...point(1.7,0,3.5),.65,.65,'#344e56');}
characterLimb([mid(points[3],points[2],.15),mid(points[3],points[2],.85)],'#ffffff25',.65);
}
polygon(top.map(v=>point(...v)),colors.accent);
characterLimb([point(.2,0,6),point(.2,0,8.7)],'#e4bd88',2.5);
if(!backView)head();
if(!rearWheel)drawControl();
drawArm(-farSide);
if(backView)head();
}
function drawBoatDriverFace(x,y,hair,girl,heading,wind=0){
const c=Math.cos(heading),s=Math.sin(heading),front=Math.max(0,s),skin='#f2c992';
ctx.save();ctx.translate(x,y);
if(girl){
const tip=-c*(3.8+wind*1.45);
characterLimb([[-c*2.9,0],[tip,4.6-wind]],hair,4.65);
characterLimb([[-c*4,1],[tip-c,5-wind]],'#ffffff30',.75);
}
// The scalp occludes the ears on rear views and the far ear at every heading.
for(const side of [-1,1])characterEllipse(s*side*4,.8,1,1.4,skin);
characterEllipse(0,0,4.5,5,hair);
// Facial features travel around the round head continuously as the bow changes direction.
const visibility=Math.max(0,Math.min(1,(s+.59)/.64));
ctx.save();ctx.globalAlpha=visibility;
characterEllipse(c*1.65,.8,2.85+front*1.1,3.8,skin);
characterEllipse(c*2,.4,1.8,2.7,'#fff8dc24');
for(const side of [-1,1]){
const visible=side*c>=0?1:Math.max(0,Math.min(1,(s-.37)*2.7));
ctx.globalAlpha=visibility*visible;
const eye=c*2.25-s*side*1.65;
characterEllipse(eye-.5*side,1.8,1,.65,'#df795957');
characterLimb([[eye-.66,-.95],[eye+.55,-1.1]],'#6b483a',.49);
characterEllipse(eye,.5,.67,.95,'#283c40');
characterEllipse(eye-.15,.17,.25,.27,'#fff8e5');
}
ctx.globalAlpha=visibility;
characterEllipse(c*3.6,1.3,1.1,.85,skin);
characterLimb([[c*3-.8,2.6],[c*3,2.95],[c*3+.8,2.6]],'#a66554',.55);
ctx.restore();
// Bring only the near ear forward as the face turns toward the camera.
ctx.save();ctx.globalAlpha=Math.min(1,front*4);
characterEllipse(s*(c>=0?1:-1)*4,.8,1,1.4,skin);
ctx.restore();
polygon([[-4.4,-1.6],[-4,-3.9],[-1.8,-5.3],[1.8,-5.3],[4,-3.6],[4.4,-1.5],[c*2,-2.5],[-c*2,-1.8]],hair);
polygon([[-c*1.6,-4.2],[-c*(3.2+wind),-5.95+wind*.52],[c*1.2,-4.6],[c*2.5,-1.6]],hair);
characterLimb([[-2.8,-3.6],[0,-4.3],[2,-3.8]],'#ffdbad42',.85);
ctx.restore();
}
function drawBoatRiderHead(x,y,heading,roll,hair,girl,look=0,wind=0){
// Follow the banked neckline, but rotate the round head without stretching it.
const lean=Math.sin(roll)/.85,vx=Math.sin(heading)*lean,vy=Math.cos(roll)-Math.cos(heading)*lean;
ctx.save();ctx.translate(x-8*vx,y-8*vy);ctx.rotate(Math.atan2(-vx,vy));
drawBoatDriverFace(0,-3.8,hair,girl,heading+look,wind);ctx.restore();
}
function drawBoatSteeringWheel(x,y,heading,steering=0,buildStep=2,roll=0){
if(!buildStep)return;
const radius=3.5;
const project=boatHullProjection(heading,roll),lift=boatHullLift(roll)*.85;
const mountedPoint=(along,across,height)=>{const p=project(along,across,height/.85);return [x+p[0],y+p[1]+lift];};
const center=mountedPoint(5.5,0,5);
// An upright, slightly raked wheel projects differently from each viewing angle.
const point=angle=>{
const across=Math.cos(angle)*radius,along=Math.sin(angle)*1.2;
return mountedPoint(5.5+along,across,5+Math.sin(angle)*2.8);
};
ctx.save();
characterLimb([mountedPoint(7,0,-1),center],'#52676c',1.8);
if(buildStep===1){ctx.restore();return {point};}
const rim=Array.from({length:33},(_,i)=>point(i*Math.PI/16));
characterLimb(rim,'#263e48',1.8);characterLimb(rim,'#b5c7bd',.65);
for(let i=0;i<3;i++)characterLimb([center,point(i*Math.PI*2/3+steering*1.5)],'#d5d9bd',.9);
characterEllipse(center[0],center[1],1.15,1.15,'#415e66');
ctx.restore();return {point};
}

// Draw fittings that lie flat in the deck plane before the elevated rails.
function drawFerryDeck(build){
const deck=BOAT_INNER_DECKS.ferry;
polygon([[-37,-13],[10,-16],[29,-8],[39,0],[29,8],[10,16],[-37,13]],boatBuildColor(build,'#234656'));
polygon(deck,boatBuildColor(build,'#efbd77'));
const step=boatBuildPart(build,'deck');
if(!step)return;
if(step===1){rect(-31,-9,5,18,'#c7a16b');return;}
const edge=deck.slice(3);
for(let a=-30;a<=32;a+=4){
const b=boatSprayHullWidth(edge,a);
characterLimb([[a,-b],[a,b]],'#bd814a',.65);
characterLimb([[a+1,-b+.6],[a+1,b-.6]],'#ffda92',.6);
}
characterLimb([...deck,deck[0]],'#fff2c2',1.2);
rect(-33,-10,3,20,'#fff2ce');
// Foredeck winch and a recessed hatch behind the wheelhouse.
rect(27,-2,4,4,'#3a565e');ellipse(29,0,1.4,1.4,'#c3d8ce');
rect(-14,-5,9,10,'#ae7443');rect(-13,-4,7,8,'#ffd996');
for(const b of [-2,0,2])rect(-12,b,5,.8,'#cf975b');
}
function drawFerryRails(x,y,heading,roll,foreground){
const project=boatHullProjection(heading,roll);
const along=Math.sin(heading),across=Math.cos(heading)*Math.cos(roll)-Math.sin(roll)/.85;
const posts=[[-31,11],[-20,12],[-9,13],[1,13.7],[10,14.6],[20,10.6],[28,7],[36,0]];
for(const side of [-1,1]){
const point=(a,b,z)=>{const p=project(a,b*side,z);return [x+p[0],y+p[1]];};
// The bow curves around the cabin. Test each run against the camera so
// the far rail passes behind the wheelhouse even when looking straight aft.
for(let i=1;i<posts.length;i++){
const [a,b]=posts[i-1],[c,d]=posts[i];
if(((c-a)*side*across-(d-b)*along>0)!==foreground)continue;
characterLimb([point(a,b,2),point(a,b,7)],'#fff2c6',1);
characterLimb([point(a,b,7),point(c,d,7)],'#fff8db',1.4);
if(i===posts.length-1)characterLimb([point(c,d,2),point(c,d,7)],'#fff2c6',1);
}
// A striped life ring on the outside of each aft rail.
if((side*across>0)!==foreground)continue;
const ring=j=>point(-9+3.2*Math.cos(j*Math.PI/8),13.6,5.4+3.2*Math.sin(j*Math.PI/8));
for(let j=0;j<16;j++)characterLimb([ring(j),ring(j+1)],j%4?'#f45130':'#fffde8',1.8);
}
}
function drawFerryCabin(x,y,heading,roll,rebuilding=false,travelHeading=heading){
const project=boatHullProjection(heading,roll);
const point=vertex=>{const p=project(...vertex);return [x+p[0],y+p[1]];};
const face=(vertices,color)=>{
const points=vertices.map(point);
const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
if(area<=.001)return false;
polygon(points,color);return true;
};
// Every wall, window and roof corner shares the hull's local axes and elevation.
const box=(a0,a1,b0,b1,z0,z1,color,windows=0,top=color)=>{
const corners=[[a0,b0],[a1,b0],[a1,b1],[a0,b1]];
for(let i=0;i<4;i++){
const a=corners[i],b=corners[(i+1)%4];
if(!face([[...a,z0],[...b,z0],[...b,z1],[...a,z1]],color)||!windows)continue;
const edge=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const band=(lo,hi,c)=>face([[...a,lo],[...b,lo],[...b,hi],[...a,hi]],c);
band(3,5,'#d74e34');band(8,21,'#223f50');band(22,24,'#d6ac76');
if(windows===1)continue;
const count=i%2?3:4;
for(let j=0;j<count;j++){
const left=edge((j+.13)/count),right=edge((j+.87)/count);
face([[...left,9.2],[...right,9.2],[...right,19.6],[...left,19.6]],'#7bb8bc');
face([[...left,9.2],[...right,9.2],[...right,15]],'#467f99');
face([[...left,15],[...edge((j+.72)/count),19.6],[...left,19.6]],'#c6f2e5');
}
}
face(corners.map(p=>[...p,z1]),top);
};
const cabinStep=boatBuildPart(rebuilding,'cabin'),windowStep=boatBuildPart(rebuilding,'windows');
if(cabinStep)box(-3,23,-9,9,2,24,cabinStep===1?'#c7a16b':'#fff0c6',windowStep);
const roofStep=boatBuildPart(rebuilding,'roof');
if(roofStep)box(-6,26,-12,12,24,28,roofStep===1?'#c7a16b':'#a43d32',0,roofStep===1?'#c7a16b':'#bc7056');
if(roofStep===2){
face([[-5.4,-11.4,28],[25.4,-11.4,28],[25.4,11.4,28],[-5.4,11.4,28]],'#ed6844');
const stripe=(a,b,c,w)=>characterLimb([point(a),point(b)],c,w);
for(const side of [-1,1]){
stripe([-5,side*10.8,28],[25,side*10.8,28],'#ffb272',.85);
box(19,23,side*10-1,side*10+1,28,29.5,'#203b47',0,side<0?'#ff3932':'#58eda6');
}
// Raised skylight with two glazed panes and an ivory frame.
box(0,8,0,8,28,29.4,'#a44232',0,'#ffe4ac');
for(const b of [1,4.4])face([[1,b,29.4],[7,b,29.4],[7,b+2.6,29.4],[1,b+2.6,29.4]],'#397282');
}
const chimneyStep=boatBuildPart(rebuilding,'chimney');
if(chimneyStep)box(13,19,-3,3,28,chimneyStep===1?33:38,'#203947');
if(chimneyStep===2){
box(12.9,19.1,-3.1,3.1,31,35,'#f25936');
box(12,20,-4,4,37,39,'#142c40',0,'#64818a');
face([[13.2,-2.8,39],[18.8,-2.8,39],[18.8,2.8,39],[13.2,2.8,39]],'#142835');
if(!rebuilding&&boating&&activeVessel==='ferry'&&boatMotion.power>.1){
const [sx,sy]=point([16,0,39]);
ctx.save();
for(let i=0;i<5;i++){
const age=(frame/75+i/5)%1,drift=age*18;
ctx.globalAlpha=.38*(1-age)*boatMotion.power;
characterEllipse(sx-Math.cos(travelHeading)*drift+Math.sin(age*7)*2,sy-(17+Math.sin(travelHeading)*9)*age,2+age*3,2+age*2,'#fff8da');
}
ctx.restore();
}
}
const mount=point([-3,-7,28]),sr=Math.sin(roll),cr=Math.cos(roll);
ctx.save();ctx.translate(...mount);
ctx.transform(1,0,-Math.sin(heading)*sr/.85,cr-Math.cos(heading)*sr/.85,0,0);
cavernFlag(0,0,31,travelHeading,boatBuildPart(rebuilding,'pole'),boatBuildPart(rebuilding,'flag'));
ctx.restore();
}
function drawIdleBoatRipples(x,y,heading,bow,stern,beam,strength){
const phase=frame/144+x*.013+y*.017;
ctx.save();ctx.translate(x,y+2);ctx.rotate(heading);
ctx.lineCap='round';ctx.strokeStyle='#dcfff7';
for(let ring=0;ring<2;ring++){
const age=(phase+ring*.5)%1,spread=2+age*13;
ctx.globalAlpha=strength*.53*Math.sin(Math.PI*age)*(1-age*.55);
ctx.lineWidth=1.45-age*.7;
for(let i=0;i<6;i++){
const angle=i*Math.PI/3+.16*Math.sin(phase*2+i*4+ring);
const span=i%3?.32:.48;
ctx.beginPath();
ctx.ellipse((bow+stern)/2,0,(bow-stern)/2+spread,beam+spread,0,angle-span,angle+span);
ctx.stroke();
}
}
ctx.restore();
}
// Sample the exposed side of the tapered hull as the southbound crest passes.
// Wave phase drives the spray even on an unattended boat with no motion clock.
function drawIdleBoatSplash(x,y,heading,vessel){
if(x<camera.x-60||x>camera.x+WORLD.viewWidth+60||y<camera.y-60||y>camera.y+WORLD.viewHeight+90)return;
const motion=vessel==='tow'?wakeboardRide||wakeboardBoatTrip:vessel==='plane'?planeSession&&{velocity:planeSession.speed,waveHeight:planeSession.alt}:boating&&activeVessel===vessel?boatMotion:null;
if(motion&&(Math.abs(motion.velocity)>=12||motion.waveHeight>0))return;
const edge=BOAT_WAKE_HULLS[vessel].edge;
if(vessel!=='plane')drawIdleBoatRipples(x,y,heading,edge[0][0],edge.at(-1)[0],Math.max(...edge.map(p=>p[1])),1-Math.abs(motion?.velocity||0)/12);
if(y<beachShoreY(x)-SURF_SWELL_START-65)return;
const time=state.surfRental?surfClock:frame*16.667;
const c=Math.cos(heading),s=Math.sin(heading);
const hull=[...edge.slice(1).reverse().map(([a,b])=>[a,-b]),...edge].map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);
ctx.save();ctx.lineCap='round';
for(let i=0;i<3;i++){
if(Math.abs(y-beachWaveSurfaceY(x,i,time))>75)continue;
const fade=Math.min(1,(SURF_SWELL_START-surfWaveDistance(i,time))/30);
for(let j=0;j<hull.length;j++){
const [ax,ay]=hull[j],[bx,by]=hull[(j+1)%hull.length],dx=bx-ax,dy=by-ay;
// The clockwise outline faces the incoming water where its normal points north.
if(dx<=0)continue;
const length=Math.hypot(dx,dy),nx=dy/length,ny=-dx/length;
for(let d=1;d<length;d+=3){
const px=ax+dx*d/length,py=ay+dy*d/length;
const hit=boatWaveContact(px,py,heading,vessel,i,time,0);
if(!hit||hit.offset>12||hit.offset< -20)continue;
const grain=surfFoamNoise(j*71+d+i*29),age=(10-hit.offset-grain*3)/26;
if(age<=0||age>=1)continue;
const strength=fade*Math.sqrt(hit.strength*(-ny)),burst=4*age*(1-age);
ctx.globalAlpha=Math.min(1,strength*burst*1.6);
ellipse(px+nx*2,py+ny*2,3,1.8,'#d7f9ef');
// The bow splits the sheet sideways. A broadside impact sends it straight up.
const fan=burst*strength;
ctx.fillStyle='#d7f9ef';
ctx.beginPath();ctx.moveTo(px-2,py);
ctx.quadraticCurveTo(px+nx*5,py-4*fan,px+nx*18*fan,py-(6+grain*7)*fan);
ctx.quadraticCurveTo(px+nx*9,py-2*fan,px+2,py);ctx.fill();
for(let k=0;k<3;k++){
const rand=surfFoamNoise(d*31+j*127+k),reach=age*(10+rand*22)*strength+fan*12;
const spread=(surfFoamNoise(d+k*17+j*97)-.5)*18;
const sx=px+nx*reach+spread*age,sy=py+ny*reach*.35-burst*(6+rand*16)*strength;
ctx.strokeStyle=k?'#f4fff9':'#bdece8';ctx.lineWidth=.6+rand;
ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx-nx-spread*.08,sy+(1-2*age)*4);ctx.stroke();
}
}
}
}
ctx.restore();
}
function drawBoatShadow(x,y,heading,vessel){
// A soft water shadow must not read as a second, box-shaped hull while banking.
const drift=Math.sin(frame*.035+x*.012+y*.009),edge=BOAT_WAKE_HULLS[vessel].edge;
const bow=edge[0][0],stern=edge.at(-1)[0],beam=Math.max(...edge.map(p=>p[1]));
ctx.save();ctx.translate(x+1.5+drift*.35,y+2+drift*.45);ctx.rotate(heading);
ctx.globalAlpha=.1;ellipse((bow+stern)/2,0,(bow-stern)*.51,beam*.9,'#275b67');
ctx.globalAlpha=.1;ellipse((bow+stern)/2,0,(bow-stern)*.46,beam*.7,'#285d68');ctx.restore();
}
const BOAT_WAKE_HULLS={
ferry:{edge:[[39,0],[29,8],[10,16],[-37,13]],planingContact:-8},
fishing:{edge:[[25,0],[17,6],[6,11],[-23,9]],planingContact:-10},
speedboat:{edge:[[33,0],[24,7],[4,13],[-28,12]],planingContact:-15},
jetski:{edge:[[19,0],[12,5],[0,7],[-16,6]],planingContact:-6},
tow:{edge:[[TOW_BOW,0],[23,8],[10,12],[-TOW_TRANSOM,12]],planingContact:-19},
board:{edge:[[24,0],[5,11],[-23,10]],planingContact:-10},
plane:{edge:PLANE_FLOAT_EDGE,planingContact:-8}
};
function towWakeLoad(motion){
// Displacement grows with speed until the stern is fully loaded.
return Math.min(1,Math.max(0,(motion.velocity||0)/boatTopSpeed(0,'tow')))**2;
}
function boatHullWake(vessel,motion=boatMotion){
const speed=Math.min(1,Math.max(0,(motion.velocity||0)/boatTopSpeed(4,vessel)));
const {edge,planingContact}=BOAT_WAKE_HULLS[vessel],bow=edge[0][0],stern=edge.at(-1)[0];
// The bow clears the water gradually as the hull comes onto plane.
const rise=Math.max(0,Math.min(1,(speed-.18)/.58));
const contact=bow+(planingContact-bow)*rise*rise*(3-2*rise);
const strength=Math.sqrt(speed);
const load=vessel==='tow'?towWakeLoad(motion):0;
const wakeSize=vessel==='jetski'?.6:vessel==='ferry'?1.7:1+1.55*load;
return {speed,strength,wakeSize,load,point(t){
const along=contact+(stern-9-contact)*t;
const segment=edge.findIndex(([x])=>x<=along);
let across=edge.at(-1)[1];
if(segment>0){
const [frontX,frontY]=edge[segment-1],[rearX,rearY]=edge[segment];
across=frontY+(rearY-frontY)*(frontX-along)/(frontX-rearX);
}else if(segment===0)across=edge[0][1];
return [along,across+.6+t*(5+speed*9)];
}};
}
function drawBoatBowWake(x,y,heading,vessel,motion=boatMotion){
if((motion===boatMotion&&(!boating||activeVessel!==vessel||motion.waveHeight>2))||!(motion.velocity>.5))return;
const {speed,strength,point,wakeSize,load}=boatHullWake(vessel,motion);
ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.lineCap='round';
for(const side of [-1,1]){
const [along,across]=point(0);
if(vessel==='tow'){
const [end,width]=point(.35);
ctx.globalAlpha=strength*.48;
characterLimb([[along,side*across],[end,side*width]],'#89d8d2',2+speed);
continue;
}
if(vessel==='jetski'){
// A small pressure patch joins the rail to the newest water left behind it.
ctx.globalAlpha=strength*.28;
characterEllipse(along,side*across,1.5+speed,1,'#a9dbd4');
continue;
}
ctx.globalAlpha=strength*.34;ctx.strokeStyle='#438e9d';ctx.lineWidth=(3+speed*4)*wakeSize;
ctx.beginPath();ctx.moveTo(along,side*across);
for(let j=1;j<=4;j++){const [x,y]=point(j/14);ctx.lineTo(x,side*y);}
ctx.stroke();
for(let j=0;j<7;j++){
const t=j/7,a=point(t),b=point((j+.72)/7);
ctx.globalAlpha=strength*(1-t)*(.5+.12*Math.sin(motion.phase*.7+j*2+side));
ctx.strokeStyle=j<3?'#edfff5':'#c2e8df';ctx.lineWidth=(1.3+speed*2.5)*(1-t*.55)*wakeSize;
ctx.beginPath();ctx.moveTo(a[0],side*a[1]);ctx.lineTo(b[0],side*b[1]);ctx.stroke();
if(j>0&&j<5){
ctx.globalAlpha=strength*(1-t)*.6;
const size=wakeSize-load;
ellipse(a[0]-1.5,side*(a[1]+1+speed*2),(1.4+speed*1.4)*size,(.8+speed*.4)*size,'#f2fff8');
}
}
}
ctx.restore();
}
function drawFerryMotorLegs(x,y,heading,roll,active,build){
const project=boatHullProjection(heading,roll),steer=active?boatMotion.steering:0;
const trim=active?boatTrimLevel()/5:0;
ctx.save();ctx.translate(x,y);
for(const [i,side] of [-8,8].entries()){
if(!boatBuildPart(build,'engine'+i))continue;
const along=-35-6*Math.cos(steer),across=side-6*Math.sin(steer);
const water=(across*Math.sin(roll)-boatHullLift(roll)-FERRY_DECK_RISE)/Math.cos(roll);
const top=project(along,across),bottom=Math.max(water,-9+trim*2);
const [u,v]=project(along-trim*2,across,bottom);
polygon([[top[0]-3,top[1]],[top[0]+3,top[1]],[u+1.5,v],[u-1.5,v]],'#172f40');
polygon([[top[0]-2,top[1]],[top[0],top[1]],[u,v],[u-1.5,v]],'#55717b');
if(bottom===water&&!(active&&boatMotion.waveHeight>2))characterEllipse(u,v,3,.65,'#c6f2efbc');
}
ctx.restore();
}
function ferryArt(x,y,rebuilding=false){
if(!rebuilding&&boatUnderConstruction('ferry'))return;
const burning=boatExplosions.get('ferry');if(burning){x=burning.x;y=burning.y;}
const active=boating&&activeVessel==='ferry',heading=burning?.heading??(activeVessel==='ferry'?boatMotion.heading:ferryHeading);
if(activeVessel==='ferry')drawBoatWake();
drawBoatShadow(x,y,heading,'ferry');
if(!rebuilding&&!burning)drawIdleBoatSplash(x,y,heading,'ferry');
drawBoatBowWake(x,y,heading,'ferry');
drawBoatExhaust(x,y,heading,'ferry');
drawBoatTrimSpray(x,y,heading,'ferry');
drawBoatWaveSplashes('ferry');
// The prop wash stays on the water while the engine covers rise with the deck.
if(active&&boatMotion.power>.1&&!(boatMotion.waveHeight>2)){
ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.globalAlpha=boatMotion.power*.6;
for(const side of [-8,8]){
const churn=Math.sin(boatMotion.phase+side)*1.4;
ellipse(-43,side+churn,9,3.8,'#d2f4ec');
ellipse(-47,side-churn*.6,6,2.5,'#f3fff7');
for(let i=0;i<3;i++)ellipse(-42-i*4,side+Math.sin(boatMotion.phase*1.7+i+side)*3,1.7,1,'#ffffff');
}
ctx.restore();
}
y-=FERRY_DECK_OFFSET;
if(active&&!burning)y-=boatMotion.waveHeight||0;
beginBoatWavePose(x,y,heading,'ferry');
const roll=activeVessel==='ferry'&&!burning?(boatMotion.roll||0):0;
drawFerryMotorLegs(x,y,heading,roll,active,rebuilding);
beginBoatHull(x,y,heading,'ferry',roll,rebuilding);
drawFerryDeck(rebuilding);
drawOutboardMotors('ferry',active,boatMotion,rebuilding);
ctx.restore();
const drawDriver=()=>{
if(active&&!fishingActive){
const angler=fishingAngler();drawSeatedBoatRider(angler.x,angler.y-2,heading,roll,boatMotion,'ferry',projectedBoatDeck('ferry',x,y,heading,roll));
}else drawBoatSteeringWheel(x-Math.cos(heading)*19,y-Math.sin(heading)*19-2,heading,0,boatBuildPart(rebuilding,'wheel'));
};
// The driver sits aft of the cabin. Draw the nearer one last so solid cabin
// walls and roof hide overlapping parts of the driver when the bow faces down.
const cabinInFront=Math.sin(heading)>0;
const rails=boatBuildPart(rebuilding,'deck')===2;
if(rails)drawFerryRails(x,y,heading,roll,false);
if(cabinInFront)drawDriver();
// At rest the pennant follows the breeze, clear of the boarding sign.
drawFerryCabin(x,y,heading,roll,rebuilding,active?(boatMotion.travelHeading??heading):.55);
if(!cabinInFront)drawDriver();
if(rails)drawFerryRails(x,y,heading,roll,true);
ctx.restore();
}
let boatMotion={heading:state.parkedBoat?.heading??Math.PI/2,phase:0,movingFor:0,power:0,velocity:0,turnRate:0,roll:0,rollVelocity:0,steering:0,engineStage:'running',engineAge:1000,throttle:0,trimStep:0,distance:0,wake:[],bowWake:[],spray:[],sprayClock:0,spraySerial:0};
function resetBoatMotion(){deepWaterHintShown=false;boatAnchor=null;boatMotion={heading:0,phase:0,movingFor:0,power:0,velocity:0,turnRate:0,roll:0,rollVelocity:0,steering:0,engineStage:'running',engineAge:1000,throttle:0,trimStep:0,distance:0,wake:[],bowWake:[],spray:[],sprayClock:0,spraySerial:0};}
function startBoatEngines(boarding=true){
if(boarding)applyReserveGas();
if(!vesselHasPower()){stopBoatPropulsion();return;}
boatMotion.engineStage='starting';boatMotion.engineAge=0;
boatMotion.velocity=0;boatMotion.turnRate=0;boatMotion.power=0;boatMotion.movingFor=0;
}
function advanceBoatMotion(dt){
if(dt<=0)return;
if(boating&&activeVessel!=='ferry'){boatFuelSaveClock+=dt;if(boatFuelSaveClock>=1000){save();boatFuelSaveClock=0;}}
if(!boating||fishingActive||!vesselHasPower()||boatAnchorBusy()){boatMotion.engineStage='off';boatMotion.engineAge=1000;}
else{
boatMotion.engineAge=Math.min(1000,(boatMotion.engineAge??1000)+dt);
if(boatMotion.engineStage==='starting'&&boatMotion.engineAge>=550)boatMotion.engineStage='running';
}
if(!boating||fishingActive||boatAnchorBusy()){boatMotion.velocity=0;boatMotion.turnRate=0;boatMotion.throttle=0;}
const rollTarget=boating&&!fishingActive&&!boatAnchorBusy()&&vesselHasPower()?boatRollTarget(activeVessel,boatMotion.velocity,boatMotion.turnRate):0;
advanceHullRoll(boatMotion,dt,rollTarget);
boatMotion.movingFor=boating?Math.max(0,boatMotion.movingFor-dt):0;
const powered=boatMotion.movingFor>0?1:0;
boatMotion.power+=(powered-boatMotion.power)*(1-Math.exp(-dt/120));
boatMotion.phase+=dt*.06*boatMotion.power;
ageBoatWake(boatMotion,dt);
advanceBoatSpray(dt);
advanceBoatWaves(dt);
}
function recordBoatMovement(from,hullHeading=null){
if(!boating)return;
const dx=player.x-from.x,dy=player.y-from.y,distance=Math.hypot(dx,dy);
if(distance<.001)return;
const heading=hullHeading??Math.atan2(dy,dx);boatMotion.heading=heading;boatMotion.movingFor=100;
boatMotion.travelHeading=Math.atan2(dy,dx);
if(activeVessel==='jetski')boatMotion.bouncePhase=((boatMotion.bouncePhase||0)+distance*.065)%(2*Math.PI);
faceMovement(dx,dy);
recordHullWake(boatMotion,from,player,heading,activeVessel,boatTrimLevel());
}
function ageBoatWake(motion,dt){
motion.wake=(motion.wake||[]).filter(w=>{w.age+=dt;return w.age<1800;});
motion.bowWake=(motion.bowWake||[]).filter(w=>{w.age+=dt;return w.age<3600;});
}
function recordHullWake(motion,from,to,heading,vessel,trim=0,age=0,scale=1,inWater=sharkWater){
const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy);
if(distance<.001)return;
motion.wake??=[];motion.bowWake??=[];motion.distance??=0;
if(motion===boatMotion&&motion.waveHeight>2)return;
const hullWake=motion.velocity>.5?boatHullWake(vessel,motion):null;
const stern=vessel==='jetski'?18:vessel==='ferry'?41:vessel==='speedboat'?32:vessel==='tow'?TOW_PROP:25,spacing=vessel==='ferry'?8:vessel==='speedboat'?9:6;
const effectScale=vessel==='jetski'?scale*.6:scale;
const c=Math.cos(heading),s=Math.sin(heading),sampleSpacing=6*scale;
for(let d=sampleSpacing-motion.distance;d<=distance;d+=sampleSpacing){
const sampleX=from.x+dx*d/distance,sampleY=from.y+dy*d/distance;
if(hullWake){
const [along,across]=hullWake.point(vessel==='jetski'?0:.12);
for(const side of [-1,1]){
const x=sampleX+(c*along-s*side*across)*scale;
const y=sampleY+(s*along+c*side*across)*scale;
if(!inWater(x,y))continue;
const sample={x,y,heading,side,age,scale:effectScale,wakeSize:hullWake.wakeSize,speed:hullWake.speed,velocity:motion.velocity};
if(motion.breakBefore)sample.breakBefore=true;
if(hullWake.load){
sample.towLoad=hullWake.load;
sample.toTransom=TOW_TRANSOM+along;
}
if(vessel==='jetski'){
// Record the loading at contact so old spray follows the turn that produced it.
const turn=Math.max(-1,Math.min(1,(motion.turnRate||0)/3.5));
sample.railLoad=1-side*turn*hullWake.speed*.65;
}
motion.bowWake.push(sample);
}
if(motion.breakBefore)motion.breakBefore=false;
}
for(const side of outboardOffsets(vessel,spacing)){
const x=sampleX-(c*stern+s*side)*scale;
const y=sampleY-(s*stern-c*side)*scale;
if(inWater(x,y))motion.wake.push({x,y,heading:heading+(motion.steering||0),age,trim,jet:vessel==='jetski',scale:effectScale*(1+1.55*(hullWake?.load||0)),serial:motion.wakeSerial=(motion.wakeSerial||0)+1});
}
}
motion.distance=(motion.distance+distance)%sampleSpacing;
motion.wake=motion.wake.slice(-112);
motion.bowWake=motion.bowWake.slice(-256);
}
function drawBoatHullSpray(w,seed){
if(w.speed<.12)return;
// Keep contact spray low along the tow hull, separate from the breaking lip.
const scale=(w.scale??1)*(w.towLoad ? .48 : 1),life=.24+w.speed*.2,age=w.age/1000;
if(age>life)return;
const count=2+Math.floor(w.speed*4);
const c=Math.cos(w.heading),s=Math.sin(w.heading);
for(let i=0;i<count;i++){
const variation=(Math.sin(seed+i*17.3)+1)/2;
const duration=life*(.65+variation*.35),t=age/duration;
if(t>=1)continue;
const height=(2+w.speed*10)*(.5+variation*.5)*scale;
const forward=(w.velocity??w.speed*140)*.3-14,lateral=w.side*(12+w.speed*35)*(.6+variation*.8)*scale;
const vx=c*forward-s*lateral,vy=s*forward+c*lateral;
const x=w.x-(c*i*.7+s*w.side*i*.5)*scale,y=w.y-(s*i*.7-c*w.side*i*.5)*scale;
const z=4*height*t*(1-t),tail=Math.max(0,t-.09);
const previousZ=4*height*tail*(1-tail),previousAge=tail*duration;
ctx.globalAlpha=w.speed*(1-t)*(w.towLoad ? .28 : .65);ctx.strokeStyle='#f1fff9';ctx.lineWidth=.65+w.speed*.7;
ctx.beginPath();ctx.moveTo(x+vx*previousAge,y+vy*previousAge-previousZ);ctx.lineTo(x+vx*age,y+vy*age-z);ctx.stroke();
ellipse(x+vx*age,y+vy*age-z,.6+w.speed*.65,.5+w.speed*.35,'#f4fffc');
}
}
function drawJetskiBreakingCrest(crest){
const {w,seed,width,fade}=crest,age=w.age/1000;
const variation=surfFoamNoise(seed);
// Each patch steepens, spills over its outer face, and dissolves on its own clock.
const phase=Math.min(1,age/(.32+variation*.35));
const curl=Math.sin(phase*Math.PI)*w.speed*w.railLoad;
const lip=width*(.35+(1+variation)*curl);
const length=(2.3+variation*2.8)*Math.min(1,.25+age*8);
ctx.save();ctx.translate(crest.x,crest.y);ctx.rotate(w.heading);ctx.scale(1,w.side);
ctx.globalAlpha=fade*(.16+.36*curl);
ctx.fillStyle='#bce7df';ctx.beginPath();ctx.moveTo(length,0);
ctx.quadraticCurveTo(length*.1,lip*2,-length,lip*.45);
ctx.quadraticCurveTo(-length*.25,-width*.5,length,0);ctx.fill();
ctx.globalAlpha=fade*(.17+.7*curl)*(.4+.6*variation);
ctx.fillStyle='#f1fff6';ctx.beginPath();ctx.moveTo(length*.65,lip*.42);
ctx.quadraticCurveTo(-length*.15,lip*1.9,-length,lip*.45);
ctx.quadraticCurveTo(-length*.22,lip*1.1,length*.65,lip*.42);ctx.fill();
ctx.restore();
}
function drawJetskiRailSpray(crest){
const {w,seed,width}=crest,age=w.age/1000;
if(w.speed<.12||age>.72)return;
const scale=w.scale,load=w.railLoad;
ctx.save();ctx.translate(crest.x,crest.y);ctx.rotate(w.heading);
const outsideLoad=Math.max(0,load-1);
const count=Math.ceil(3+w.speed*load*9+outsideLoad*42);
for(let i=0;i<count;i++){
const noise=(Math.sin(seed+i*17.3)+1)/2;
const flight=(.13+.23*w.speed)*(.7+.5*noise)*Math.sqrt(load);
const t=age/flight;
const origin=(surfFoamNoise(seed+i*3)-.5)*5*scale;
const along=origin-surfFoamNoise(seed+i*5+1)*(3+8*w.speed)*scale;
const across=w.side*(.2+noise*2.6)*width;
if(t<1){
// Project vertical lift on the screen axis while the base travels with the crest.
const lift=4*t*(1-t)*(2+13*w.speed)*scale*load*(.45+.55*noise);
const x=origin+(along-origin)*t-Math.sin(w.heading)*lift,y=across*t-Math.cos(w.heading)*lift;
ctx.globalAlpha=w.speed*(.42+.35*noise);
characterEllipse(x,y,.45+.5*noise,.4+.35*noise,'#effff8');
}else{
const impact=(age-flight)/.14;
if(impact>=1)continue;
ctx.globalAlpha=w.speed*(1-impact)*.45;
characterEllipse(along,across,(.7+impact*1.7)*scale,.45,'#e3faf0');
}
}
ctx.restore();
}
// Keep the long V smooth. Only the foam breaks up, so the board and the drawn
// lip follow the same expanding wave, including after a change of course.
function towWakeSection(w){
const age=w.age/1000,t=age/3.6,nx=-Math.sin(w.heading)*w.side,ny=Math.cos(w.heading)*w.side;
const spread=age*(5+30*w.towLoad),rise=Math.min(1,age/.42)*(1-t*t);
// A hull length is roughly twenty feet. Start the curl just before the
// break and let the lip spill progressively as the wake travels aft.
const aft=age*w.velocity-w.toTransom;
const ramp=(start,end)=>{
const u=Math.max(0,Math.min(1,(aft-start)/(end-start)));
return u*u*(3-2*u);
};
const curl=ramp(44,68),foam=ramp(56,76);
const seed=w.x*.73+w.y*1.17+w.side*2.3;
return {w,curl,foam,nx,ny,x:w.x+nx*spread,y:w.y+ny*spread,width:(4+4*rise+3*t)*w.wakeSize,
height:10*rise*w.towLoad,fade:(1-t*t)*Math.sqrt(w.speed),seed};
}
function towWakeAt(ride,rider){
let best=null;
for(const side of [-1,1]){
let a=null;
for(const w of ride.bowWake){
if(w.side!==side||!w.towLoad)continue;
const b=towWakeSection(w);
if(a&&!w.breakBefore){
// Interpolate between adjacent cross sections along the boat's recorded track.
const u=(rider.x-a.x)*a.ny*side-(rider.y-a.y)*a.nx*side;
const v=(rider.x-b.x)*b.ny*side-(rider.y-b.y)*b.nx*side;
if(u>=0&&v<=0&&Math.hypot(b.x-a.x,b.y-a.y)<=40){
const t=u/(u-v||1),mix=(x,y)=>x+(y-x)*t;
const offset=(rider.x-mix(a.x,b.x))*mix(a.nx,b.nx)+(rider.y-mix(a.y,b.y))*mix(a.ny,b.ny);
const width=mix(a.width,b.width),crest=mix(a.height,b.height);
const slope=Math.max(0,1-Math.abs(offset)/(width*(offset>0?1.25:.85)));
const height=crest*slope*slope;
if(height>0&&(!best||height>best.height))best={side,offset,crest,height};
}
}
a=b;
}
}
return best;
}
function drawTowWakeFace(a,b){
const section=p=>(offset,z)=>{
const reach=p.width*(offset-.55*p.curl*z*(1-z));
return [p.x+p.nx*reach,p.y+p.ny*reach-z*p.height];
};
const left=section(a),right=section(b);
const band=(u,h,v,k,color,opacity)=>{
ctx.globalAlpha=b.fade*b.w.towLoad*opacity*(.45+.55*b.curl);
polygon([left(u,h),right(u,h),right(v,k),left(v,k)],color);
};
// Dark trough, steep inner wall, narrow curling lip and a longer outer ramp.
band(-1.12,0,-.85,0,'#156581',.16);
band(-.85,0,-.43,.25,'#105f80',.47);
band(-.43,.25,-.18,.62,'#197e98',.67);
band(-.18,.62,0,1,'#37babb',.93);
band(0,1,.32,.55,'#adeadd',.89);
band(.32,.55,.65,.23,'#7fd4ce',.68);
band(.65,.23,1.25,0,'#9ae0d7',.34);
if(!b.foam&&!a.foam)return;
band(-.07,.93,.1,.9,'#edfff7',(a.foam+b.foam)/2);
// Froth spills down the outer face in uneven, wind-broken streaks.
for(let i=0;i<9;i++){
const n=surfFoamNoise(b.seed+i*19),t=i/9;
const foam=a.foam+(b.foam-a.foam)*t;
const spill=foam*n*n*(.8+.2*Math.sin(b.seed+b.w.age*.006));
const p=left(spill-.05,1-spill),q=right(spill-.05,1-spill);
ctx.globalAlpha=b.fade*b.w.towLoad*foam*(1-spill*.8);
characterEllipse(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,1+n*1.5,.65+n*.85,'#f1fffa');
}
}
function drawBoatWakeArm(side,motion=boatMotion){
const points=(motion.bowWake||[]).filter(w=>w.side===side).map(w=>{
if(w.towLoad)return towWakeSection(w);
const scale=w.scale??1,wakeSize=w.wakeSize??1,age=w.age/1000,t=w.age/3600;
let spread=age*(4+w.speed*20)*scale*wakeSize;
if(w.railLoad!==undefined){
// The initial sheet of displaced water fans out quickly, then travels as a surface wave.
spread=(spread+(1-Math.exp(-age*4))*w.speed*13*scale)*w.railLoad;
}
const seed=w.x*.73+w.y*1.17+side*2.3;
const ripple=Math.sin(seed+age*3)*(.35+t)*scale;
return {x:w.x-Math.sin(w.heading)*side*(spread+ripple),
y:w.y+Math.cos(w.heading)*side*(spread+ripple),
width:(2+w.speed*3+t*7)*scale*wakeSize*(w.railLoad??1),fade:Math.pow(1-t,1.2)*Math.sqrt(w.speed),seed,w};
});
ctx.save();
// Overlapping sections join into the long whitewater arms left by the hull.
for(let layer=0;layer<2;layer++)for(let i=1;i<points.length;i++){
const a=points[i-1],b=points[i];
if(b.w.breakBefore||Math.hypot(b.x-a.x,b.y-a.y)>40)continue;
if(layer&&b.w.railLoad!==undefined)continue;
if(a.w.towLoad&&b.w.towLoad){if(layer)drawTowWakeFace(a,b);continue;}
ctx.globalAlpha=b.fade*(layer?.55:.22);
const aw=a.width*(layer?.5:1.25),bw=b.width*(layer?.5:1.25);
const ax=-Math.sin(a.w.heading)*aw,ay=Math.cos(a.w.heading)*aw;
const bx=-Math.sin(b.w.heading)*bw,by=Math.cos(b.w.heading)*bw;
polygon([[a.x+ax,a.y+ay],[b.x+bx,b.y+by],[b.x-bx,b.y-by],[a.x-ax,a.y-ay]],layer?'#dff6eb':'#83c5c5');
}
for(const p of points){
const {w,seed,width,fade}=p,c=Math.cos(w.heading),s=Math.sin(w.heading);
if(w.towLoad)continue;
if(w.railLoad!==undefined){
drawJetskiBreakingCrest(p);
drawJetskiRailSpray(p);
continue;
}
// Fine, uneven foam spills outward from the connected crest into the surrounding water.
for(let i=0;i<7;i++){
const noise=(Math.sin(seed+i*31.7)+1)/2;
const along=(i/6-.5)*8*(w.scale??1),across=side*(noise-.25)*width*1.6;
const x=p.x+c*along-s*across,y=p.y+s*along+c*across;
ctx.globalAlpha=fade*(.35+noise*.4);
ellipse(x,y,.45+noise*.8,.4+noise*.55,i%3?'#effff6':'#aedfd8');
}
}
ctx.restore();
}
function drawJetWashFoam(u,pulse,side=0){
ctx.globalAlpha=(1-u)*.48;
characterEllipse(0,0,8+u*12,4+u*10,'#4da8a9');
characterEllipse(1,Math.sin(pulse)*3,6+u*7,3+u*6,'#b7e9de');
ctx.globalAlpha=(1-u)*.9;
for(let j=0;j<4;j++){
const eddy=pulse*1.74+j*2.4+side;
const spread=3+u*12;
characterEllipse(Math.cos(eddy)*spread,Math.sin(eddy*.7)*spread,2.8+Math.sin(eddy),1.4+Math.cos(eddy)*.6,'#f0ffef');
}
}
function drawBoatWake(motion=boatMotion){
drawBoatWakeArm(-1,motion);drawBoatWakeArm(1,motion);
ctx.save();
for(const w of (motion.bowWake||[]))if(w.railLoad===undefined)drawBoatHullSpray(w,w.x*.73+w.y*1.17+w.side*2.3);
ctx.restore();
// The propeller wash broadens into an aerated, turbulent streak between the outer arms.
for(const w of (motion.wake||[])){
const trim=(w.trim||0)/5,t=w.age/1800,fade=(1-t)*(1-t);
const width=(2.5+t*6)*(1+trim*.5),length=8+t*14;
const seed=w.x*.31+w.y*.47;
ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.heading);ctx.scale(w.scale??1,w.scale??1);
if(w.jet){
const pulse=w.serial*.84;
ctx.translate(-40*t,Math.sin(pulse*.8)*t*7);
drawJetWashFoam(t,pulse);
ctx.restore();
continue;
}
ctx.lineCap='butt';
ctx.globalAlpha=fade*.22;ctx.strokeStyle='#a3d9d2';ctx.lineWidth=width*2;
ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(3,0);ctx.stroke();
ctx.globalAlpha=fade*.42;ctx.strokeStyle='#e2f8ee';ctx.lineWidth=width;
ctx.beginPath();ctx.moveTo(-length,.5*Math.sin(seed));ctx.lineTo(3,0);ctx.stroke();
for(let i=0;i<8;i++){
const noise=(Math.sin(seed+i*23.1)+1)/2;
const along=3-length*i/7,across=Math.sin(seed+i*7.4+w.age*.002)*width*.8;
ctx.globalAlpha=fade*(.3+noise*.35);
ellipse(along,across,.5+noise, .4+noise*.6,i%3?'#ecfff5':'#b4e2db');
}
ctx.restore();
}
}
function drawFishingBoatDeck(build){
const deck=BOAT_INNER_DECKS.fishing;
polygon(deck,boatBuildColor(build,'#e9af64'));
const step=boatBuildPart(build,'deck');
if(!step)return;
const edge=deck.slice(3);
for(let x=-17;x<=19;x+=4){
const w=boatSprayHullWidth(edge,x);
characterLimb([[x,-w],[x,w]],'#ad6b3d',.65);
characterLimb([[x+.7,-w],[x+.7,w]],'#ffd78e',.55);
}
if(step===1)return;
characterLimb([...deck,deck[0]],'#fff1ba',1.3);
// Slatted bench, insulated catch box with a clasp, and a brass bow cleat.
rect(-9,-7,5,14,'#985330');rect(-9,-7,4,14,'#fff3cf');rect(-8,-7,1,14,'#dfbc89');
rect(6,-5,8,10,'#7e4c34');rect(6,-5,7,10,'#bd402e');rect(6,-5,6,9,'#f06038');
rect(7,-4,4,7,'#ff9751');rect(6,-1,2,2,'#fff9d3');
ellipse(18,0,1.85,1.6,'#815631');ellipse(18,0,1.25,1.1,'#ffe192');
drawBoatRunningLights(6,9.45);
}
function drawFishingBoatGear(point){
// The two spare rods lean out of sockets behind the seat.
for(const side of [-1,1]){
const rod=t=>point(-13-11*t,side*(7.6+6*t),2+17*t);
characterLimb([rod(0),rod(1)],'#203946',.95);
characterLimb([rod(0),rod(.19)],'#ffe2b1',2);
characterEllipse(...rod(.25),1.55,1.55,'#234456');
characterEllipse(...rod(.25),.85,.85,'#ffb54d');
characterLimb([rod(.83),rod(1)],'#ff633c',1.1);
characterEllipse(...rod(1),.72,.72,'#fff9cd');
const rail=[[8,8.5],[16,5],[22,0]].map(([a,b])=>{
const top=point(a,b*side,6);
characterLimb([point(a,b*side,2),top],'#d7dcca',1);
return top;
});
characterLimb(rail,'#fff5d8',1.25);
}
}
function fishingBoatArt(x,y,rebuilding=false){
if(!rebuilding&&boatUnderConstruction('fishing'))return;
const burning=boatExplosions.get('fishing');if(burning){x=burning.x;y=burning.y;}
const active=boating&&activeVessel==='fishing',heading=burning?.heading??(activeVessel==='fishing'?boatMotion.heading:fishingBoatHeading);
if(activeVessel==='fishing')drawBoatWake();
drawBoatShadow(x,y,heading,'fishing');
if(!rebuilding&&!burning)drawIdleBoatSplash(x,y,heading,'fishing');
drawBoatBowWake(x,y,heading,'fishing');
drawBoatExhaust(x,y,heading,'fishing');
drawBoatTrimSpray(x,y,heading,'fishing');
drawBoatWaveSplashes('fishing');
if(active&&!burning)y-=boatMotion.waveHeight||0;
beginBoatWavePose(x,y,heading,'fishing');
const roll=activeVessel==='fishing'&&!burning?(boatMotion.roll||0):0;
beginBoatHull(x,y,heading,'fishing',roll,rebuilding);
drawFishingBoatDeck(rebuilding);
drawOutboardMotors('fishing',active,boatMotion,rebuilding);
if(active&&boatMotion.power>.1){
ctx.globalAlpha=boatMotion.power*.55;for(const side of [-6,6])ellipse(-26,side+Math.sin(boatMotion.phase)*.4,3,1.5,'#eafff2');
}
ctx.restore();
if(boatBuildPart(rebuilding,'deck')===2)drawFishingBoatGear(boatFittingProjection(x,y,heading,roll));
if(active&&!fishingActive){
const riderX=x-Math.cos(heading)*3,riderY=y-Math.sin(heading)*3-2;
drawSeatedBoatRider(riderX,riderY,heading,roll,boatMotion,'fishing',projectedBoatDeck('fishing',x,y,heading,roll));
}else drawBoatSteeringWheel(x-Math.cos(heading)*3,y-Math.sin(heading)*3-2,heading,0,boatBuildPart(rebuilding,'wheel'));
ctx.restore();
}
function swimSnorkel(x,y,side=1){
// Slim J-shaped tube follows the cheek, with a small angled air opening.
ctx.save();ctx.translate(x,y);ctx.scale(side,1);x=0;y=0;ctx.lineCap='round';ctx.lineJoin='round';
ctx.beginPath();ctx.moveTo(x+6,y-8);ctx.quadraticCurveTo(x+7,y-7,x+7,y-5);
ctx.lineTo(x+7,y+1);ctx.quadraticCurveTo(x+7,y+3,x+5,y+3);ctx.lineTo(x+4,y+2);
ctx.strokeStyle='#345362';ctx.lineWidth=2;ctx.stroke();
ctx.strokeStyle='#d8b773';ctx.lineWidth=1;ctx.stroke();
rect(x+6,y-1,1,2,'#63818a');
ellipse(x+6,y-8,.8,.5,'#254450');ellipse(x+4,y+2,.8,.7,'#345362');
ctx.restore();
}
function swimGoggles(x,y,withSnorkel=true){
// Dark strap and twin aqua lenses stay legible at the map's pixel scale.
rect(x-5,y-1,11,2,'#345362');
rect(x-4,y-2,4,4,'#e9e5bd');rect(x+1,y-2,4,4,'#e9e5bd');
rect(x-3,y-1,2,2,'#77d5df');rect(x+2,y-1,2,2,'#77d5df');
rect(x,y-1,1,1,'#e9e5bd');rect(x-3,y-1,1,1,'#e6ffff');rect(x+2,y-1,1,1,'#e6ffff');
if(withSnorkel)swimSnorkel(x,y);
}
function directionalSwimGear(x,y,withSnorkel=true){
const facing=player.facing||'down';
if(facing==='down'){swimGoggles(x,y,withSnorkel);return;}
ctx.save();ctx.translate(x,y);
if(facing==='up'){
rect(-5,-1,11,2,'#345362');rect(-2,-1,3,2,'#63818a');
}else{
ctx.scale(facing==='left'?-1:1,1);
rect(-4,-1,9,2,'#345362');rect(2,-2,4,4,'#e9e5bd');rect(3,-1,2,2,'#77d5df');
}
if(withSnorkel)swimSnorkel(0,0);
ctx.restore();
}
let swimMotion={phase:0,time:0,heading:Math.PI/2,targetHeading:Math.PI/2,movingFor:0,effort:0,distance:0,wake:[]};
function resetSwimMotion(){
const heading={up:-Math.PI/2,down:Math.PI/2,left:Math.PI,right:0}[player.facing]??Math.PI/2;
swimMotion={phase:0,time:0,heading,targetHeading:heading,movingFor:0,effort:0,distance:0,wake:[]};
}
function advanceSwimMotion(dt){
if(!swimming||boating||sharkRide||diveAnimation||shoreClimb){resetSwimMotion();return;}
advanceSwimmingStroke(swimMotion,dt);
}
function advanceSwimmingStroke(motion,dt){
if(dt<=0)return;
motion.time+=dt;motion.movingFor=Math.max(0,motion.movingFor-dt);
const active=motion.movingFor>0?1:0;
motion.effort+=(active-motion.effort)*(1-Math.exp(-dt/160));
motion.phase+=dt/1000*Math.PI*2*(.28+.82*motion.effort);
const turn=Math.atan2(Math.sin(motion.targetHeading-motion.heading),Math.cos(motion.targetHeading-motion.heading));
motion.heading+=turn*(1-Math.exp(-dt/95));
motion.wake=motion.wake.filter(w=>{w.age+=dt;return w.age<1400;});
}
function recordSwimMovement(from){
if(!swimming||boating||sharkRide||diveAnimation||shoreClimb)return;
recordSwimTrail(swimMotion,from,player);
}
function recordSwimTrail(motion,from,to){
const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy);
if(distance<.001)return;
const heading=Math.atan2(dy,dx);
motion.targetHeading=heading;motion.movingFor=100;
// Place ripples along the traveled segment, never in front of the swimmer.
for(let d=5-motion.distance;d<=distance;d+=5){
const x=from.x+dx*d/distance-Math.cos(heading)*12,y=from.y+dy*d/distance-Math.sin(heading)*12;
if(sharkWater(x,y))motion.wake.push({x,y,heading,age:0});
}
motion.distance=(motion.distance+distance)%5;
motion.wake=motion.wake.slice(-40);
}
function drawSwimmerWake(motion=swimMotion){
for(const w of motion.wake||[]){
const t=w.age/1400,spread=3+t*10,length=3+t*9;
ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.heading);
ctx.globalAlpha=(1-t)*(1-t)*.42;ctx.strokeStyle='#e4f7e8';ctx.lineWidth=.8;
ctx.beginPath();ctx.moveTo(-length,-spread);ctx.quadraticCurveTo(-length*.35,-spread*.8,2,-2);
ctx.moveTo(-length,spread);ctx.quadraticCurveTo(-length*.35,spread*.8,2,2);ctx.stroke();
ctx.globalAlpha*=.45;ellipse(-length*.5,0,1+t,Math.max(.4,.7-t*.3),'#e8fff3');ctx.restore();
}
}
function drawSwimKickSplash(foot,spread,side,cycle,effort,onBoard){
if(effort<=.08)return;
// The toes cross the surface on the downbeat at cycle zero.
const age=(cycle%(Math.PI*2))/(Math.PI*1.35);if(age>=1)return;
const power=Math.min(1,(effort-.08)/.7),fade=Math.min(1,age*10)*(1-age)*(1-age)*power;
const x=onBoard?Math.min(-20,foot-2):foot-.5,y=spread;
ctx.save();ctx.globalAlpha=fade*.7;ctx.strokeStyle='#e4f7e8';ctx.lineWidth=.85;ctx.lineCap='round';
if(onBoard){
const size=1.5+.6*power;
ctx.translate(x,y);ctx.scale(size,size);ctx.translate(-x,-y);
}
ctx.beginPath();ctx.ellipse(x-age*5,onBoard?y+side*age*2:y,2+age*6,1+age*2.5,0,0,Math.PI*2);ctx.stroke();
const drops=onBoard?6:4;
for(let i=0;i<drops;i++){
const travel=age*(4+i*2)*(.5+power*.5),lift=Math.sin(age*Math.PI)*(2+i*.7);
const dx=x-travel-i*.7,dy=onBoard?y+side*(1+travel*(.3+i*.12))-lift:y+(i-1.5)*lift*.42;
ctx.globalAlpha=fade*(.9-i*.1);
ellipse(dx,dy,.65+(1-age)*.5,.5+(1-age)*.3,'#f1fff5');
}
ctx.restore();
}
function swimmingHandPose(cycle,side,effort){
const sweep=Math.sin(cycle);
return {x:2+Math.cos(cycle)*(4+effort*7.5),y:side*(5+Math.max(0,sweep)*(2+effort*4)),sweep};
}
function drawSwimHandRipples(cycle,side,effort,visibility){
if(effort<=.08||cycle>=Math.PI)return;
ctx.save();ctx.strokeStyle='#e4f7e8';ctx.lineWidth=.7;
// Expanding rings follow the hand from the forward catch through the backward pull.
for(let i=0;i<3;i++){
const previous=cycle-i*.22;if(previous<0)continue;
const {x,y,sweep}=swimmingHandPose(previous,side,effort);
ctx.globalAlpha=(.2+.5*sweep)*effort*visibility*(1-i*.27);
ctx.beginPath();ctx.ellipse(x,y,2+i*1.5,1.2+i*.8,0,0,Math.PI*2);ctx.stroke();
}
ctx.restore();
}
function swimmingLegPose(phase,effort,side,onBoard=false){
// Six alternating downbeats per arm cycle. The thigh starts down while the heel is still rising.
const cycle=phase*3+(side<0?Math.PI:0),power=effort*(onBoard?.45:1);
const thigh=power*(-.1-.19*Math.sin(cycle+.85));
const bend=power*.45*(.5+.5*Math.cos(cycle+.6))**2;
const shin=thigh+bend,hip={x:-5.5,y:side*1.65,z:0};
const knee={x:hip.x-Math.cos(thigh)*6.3,y:hip.y,z:Math.sin(thigh)*6.3};
const ankle={x:knee.x-Math.cos(shin)*5.8,y:hip.y,z:knee.z+Math.sin(shin)*5.8};
const footAngle=shin*.7+power*.17*Math.cos(cycle-.2);
const toe={x:ankle.x-Math.cos(footAngle)*3,y:hip.y,z:ankle.z+Math.sin(footAngle)*3};
return {hip,knee,ankle,toe,cycle};
}
function projectSwimmingLeg(leg){
// Foreshorten toward the hip as the heel rises. Keep each leg in its own lane through turns.
const project=p=>({x:leg.hip.x+(p.x-leg.hip.x)*Math.cos(.5)+p.z*Math.sin(.5),y:p.y,z:p.z});
return {...leg,hip:project(leg.hip),knee:project(leg.knee),ankle:project(leg.ankle),toe:project(leg.toe)};
}
function drawSwimmingLeg(p,side,visibility,onBoard){
const segment=(from,to,fromWidth,toWidth,color)=>{
const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
polygon([[from.x+nx*fromWidth,from.y+ny*fromWidth],[to.x+nx*toWidth,to.y+ny*toWidth],
[to.x-nx*toWidth,to.y-ny*toWidth],[from.x-nx*fromWidth,from.y-ny*fromWidth]],color);
};
// Water obscures the lower leg first, leaving the hips steady through the kick.
ctx.globalAlpha=visibility*(onBoard?1:.6);
segment(p.hip,p.knee,1.55,1.15,side<0?'#354d52':'#3e5555');
characterEllipse(p.knee.x,p.knee.y,1.2,1.15,'#3e5555');
ctx.globalAlpha=visibility*(onBoard?1:.56+.12*p.ankle.z);
segment(p.knee,p.ankle,1.1,.65,side<0?'#3e5555':'#49656a');
characterLimb([[p.hip.x-.8,p.hip.y-.55],[p.knee.x,p.knee.y-.4],[p.ankle.x+.5,p.ankle.y-.3]],'#ffffff20',.55);
ctx.globalAlpha=visibility*(onBoard?1:.58+.16*p.toe.z);
segment(p.ankle,p.toe,.85,.35,'#dfb88b');
characterEllipse(p.ankle.x,p.ankle.y,.85,.85,'#e9c496');
characterLimb([[p.ankle.x-.4,p.ankle.y-.4],[p.toe.x+.3,p.toe.y-.2]],'#f7d6a8',.6);
if(!onBoard&&p.ankle.z>0){
// A short waterline curls around the heel as it clears the surface.
ctx.globalAlpha=visibility*p.ankle.z*.36;
ctx.strokeStyle='#e1fff8';ctx.lineWidth=.6;
ctx.beginPath();ctx.ellipse(p.ankle.x,p.ankle.y,1.6,1.15,0,-1.8,1.8);ctx.stroke();
}
}
function drawSwimmerShadow(visibility,heading){
// Keep the light direction fixed as the swimmer turns.
ctx.save();
ctx.translate(1.5*Math.sin(heading),1.5*Math.cos(heading));
const shade=(x,rx,ry,opacity)=>{
for(const scale of [1.3,1.15,1,.85,.7,.55]){
ctx.globalAlpha=opacity*(1.5-scale);
ellipse(x,0,rx*scale,ry*scale,'#104b60');
}
};
shade(8*visibility,6,5,.09);
if(visibility>0){
shade(-1,10,5.7,.095*visibility);
shade(-12,10,3.6,.07*visibility);
}
ctx.restore();
}
function drawSwimmingCharacter(x,y,motion=swimMotion,onBoard=false){
const colors=characterColors(),phase=motion.phase,effort=motion.effort;
const bodyVisibility=onBoard?1:Math.max(0,Math.min(1,(effort-.025)/.6));
const roll=Math.sin(phase)*effort,bob=Math.sin(motion.time*.002)*.5;
if(!onBoard)drawSwimmerWake(motion);
ctx.save();ctx.translate(x,y+bob);ctx.rotate(motion.heading);
if(!onBoard){
clipBeachWaveOccupant(x,y);
drawSwimmerShadow(bodyVisibility,motion.heading);
}
if(bodyVisibility>0){
for(const side of [-1,1]){
const leg=projectSwimmingLeg(swimmingLegPose(phase,effort,side,onBoard));
drawSwimmingLeg(leg,side,bodyVisibility,onBoard);
drawSwimKickSplash(leg.toe.x,leg.toe.y,side,leg.cycle,effort,onBoard);
}
ctx.globalAlpha=(onBoard?1:.9)*bodyVisibility;
// Defined hips, a tapered waist, broad shoulders, and a small neck join the existing arms.
const twist=roll*.5;
polygon([[-7,-2],[-4,-2.35],[-2,-2.5+twist],[1,-3.8+twist],[3,-3.6],[5,-2.5],[5.8,-1.25],
[7,-1.1],[7,1.1],[5.8,1.25],[5,2.5],[3,3.6],[1,3.8+twist],[-2,2.5+twist],[-4,2.35],[-7,2]],colors.shirt);
polygon([[-4,-1.9],[-1,-2.05+twist],[1,-3.05+twist],[3.4,-2.9],[2.8,-1.1+twist],[-1.4,-.6+twist],[-4,-.8]],colors.accent);
characterLimb([[-3.8,1.6+twist],[-.5,2.5+twist],[2,2.8]],'#35474444',.65);
characterLimb([[-3.5,-1.75],[-1,-1.9+twist],[1.2,-2.9+twist]],'#ffffff33',.6);
// Waistband and centre seam keep the hips distinct from the shirt and legs.
polygon([[-7,-2],[-5.6,-2.2],[-5.6,2.2],[-7,2]],'#354d52');
characterLimb([[-6.5,0],[-4.7,0]],'#739092',.5);
characterLimb([[4.8,-1.3],[6.7,-1]],'#f2c992',1.6);
characterLimb([[4.8,1.3],[6.7,1]],'#dfb88b',1.6);
// Opposite arms cycle through forward recovery, catch, and underwater pull.
for(const side of [-1,1]){
const cycle=(phase+(side<0?Math.PI:0))%(Math.PI*2);
const {x:handX,y:handY,sweep}=swimmingHandPose(cycle,side,effort);
// Keep the recovering elbow behind the hand as it passes the shoulder.
const elbowX=(handX+2)*.5-.85-2*effort*Math.min(0,sweep)**2;
const elbowY=side*(5.5+Math.abs(sweep)*2.5);
ctx.globalAlpha=(sweep>0?.55:.95)*bodyVisibility;ctx.strokeStyle='#e4bd88';ctx.lineWidth=2.5;ctx.lineCap='round';
ctx.beginPath();ctx.moveTo(2,side*3);ctx.lineTo(elbowX,elbowY);ctx.lineTo(handX,handY);ctx.stroke();
ellipse(handX,handY,1.6,1.2,'#f2c992');
drawSwimHandRipples(cycle,side,effort,bodyVisibility);
}
}
ctx.globalAlpha=1;
// Settle upright over the swimmer's position as the body slips below the surface.
ctx.save();ctx.translate(8*bodyVisibility-8,0);
if(currentProfile().character==='girl'){polygon([[5,-3],[1,-4],[-2,-2],[3,0],[5,3]],colors.hair);}
ellipse(8,0,4.5,3.5,'#f2c992');ellipse(6.5,0,2.5,3.7,colors.hair);
// Goggles face the swimming direction; the breathing tube stays above water.
if(!onBoard){ctx.save();ctx.translate(10,0);ctx.rotate(Math.PI/2);swimGoggles(0,0);ctx.restore();}
ctx.restore();
if(!onBoard){
const ripple=(motion.time%1600)/1600;
ctx.globalAlpha=.25;ctx.strokeStyle='#d4efdf';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(8*bodyVisibility,0,4+7*bodyVisibility,2+3*bodyVisibility,0,-1,1);ctx.stroke();
if(bodyVisibility<1){ctx.globalAlpha=(1-bodyVisibility)*(1-ripple)*.3;ctx.beginPath();ctx.ellipse(8*bodyVisibility,1,5+ripple*5,2+ripple*2,0,0,Math.PI*2);ctx.stroke();}
}
ctx.restore();
}
function airborneExplorerNormal(){
const facing=player.facing||'down';
return facing==='left'?{x:-1,y:0}:facing==='right'?{x:1,y:0}:facing==='up'?{x:0,y:-1}:{x:0,y:1};
}
function airborneExplorerPose(style,amount){
if(style==='dive'){
const ready=shorePoseFrame([0,13],[0,7],[-1,1],[[1,0],[1,0]],[[0,-2],[0,-2]],[[1,10],[1,10]],[[2,14],[2,14]],.8);
const extended=shorePoseFrame([0,16],[0,9],[0,1.5],[[0,-1],[0,-1]],[[0,-3.5],[0,-3.5]],[[0,21],[0,21]],[[0,28],[0,28]],.75);
// Hands meet above the head while elbows and shoulders straighten into a narrow entry.
extended.elbow0[1]=-1.8;extended.elbow1[1]=1.8;extended.hand0[1]=-.65;extended.hand1[1]=.65;
return blendShorePose(ready,extended,amount);
}
const compact=shorePoseFrame([2,12],[0,7],[-1,3],[[1.4,5],[1,5]],[[-.3,6.7],[-.7,6.7]],[[3,8],[2.7,8]],[[1.8,5.5],[1.4,5.5]],.7);
return blendShorePose(standingShorePose(),compact,amount);
}
function drawAirborneExplorer(pose,x,y,angle){
ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-player.x,-player.y);
drawShoreExplorer(pose,airborneExplorerNormal(),0,null,true);ctx.restore();
}
function rollingCharacter(x,y,angle,tuck){
drawAirborneExplorer(airborneExplorerPose('roll',Math.max(0,Math.min(1,tuck))),x,y+7,angle);
}
function divingCharacter(x,y,angle,extension=1){
drawAirborneExplorer(airborneExplorerPose('dive',Math.max(0,Math.min(1,extension))),x,y,angle);
}
function waterEntryFrame(dive){
const flight=Math.min(1,Math.max(0,dive.elapsed/434)),style=dive.style||'roll';
const direction=dive.to.x>=dive.from.x?1:-1;
const smooth=t=>t*t*(3-2*t);
const extension=smooth(Math.min(1,flight/.5));
const tuck=Math.max(0,Math.min(1,flight/.2,(1-flight)/.25));
const pose=airborneExplorerPose(style,style==='dive'?extension:tuck);
const angle=style==='dive'?smooth(flight)*Math.PI*direction:(style==='backflip'?-1:1)*flight*Math.PI*2*direction;
const normal=airborneExplorerNormal();let bottom=-Infinity,top=Infinity;
// Fit the airborne pose to its arc, then carry it through the waterline at contact.
for(const [key,p] of Object.entries(pose)){
const projected=shoreScreenPoint(p,normal),dx=projected[0]-player.x,dy=projected[1]-player.y;
const y=dx*Math.sin(angle)+dy*Math.cos(angle),radius=key==='head'?5:key.startsWith('foot')?1.8:1.4;
bottom=Math.max(bottom,y+radius);top=Math.min(top,y-radius);
}
const entry=Math.max(0,Math.min(1,(dive.elapsed-434)/180)),sink=entry*(bottom-top+5);
const arc=Math.sin(flight*Math.PI)*(style==='backflip'?25:style==='roll'?16:12);
return {pose,angle,x:player.x,y:player.y-bottom-arc+sink,flight,entry,bottom,top};
}
function drawWaterEntry(){
const dive=diveAnimation,t=Math.min(1,dive.elapsed/700),frame=waterEntryFrame(dive);
if(frame.entry<1){
ctx.save();
if(dive.elapsed>=434){
// Keep the remaining airborne body above the surface as it slips under the impact foam.
ctx.beginPath();ctx.rect(dive.to.x-100,dive.to.y-180,200,181);ctx.clip();
}
drawAirborneExplorer(frame.pose,frame.x,frame.y,frame.angle);ctx.restore();
}
if(t>.8){ctx.save();ctx.globalAlpha=Math.min(1,(t-.8)/.2);drawSwimmingCharacter(player.x,player.y);ctx.restore();}
}
// Shore poses use travel, lateral spacing, and height, keeping elevation upright at every coast.
function shorePoseFrame(head,chest,hip,knees,feet,elbows,hands,width=1){
const pose={head:[head[0],0,head[1]],chest:[chest[0],0,chest[1]],hip:[hip[0],0,hip[1]]};
for(let i=0;i<2;i++){
const side=i?1:-1;
pose['shoulder'+i]=[chest[0],side*4*width,chest[1]];
pose['hip'+i]=[hip[0],side*2*width,hip[1]];
for(const [name,pair,across] of [['knee',knees,2.5],['foot',feet,2.5],['elbow',elbows,5],['hand',hands,5.4]])pose[name+i]=[pair[i][0],side*across*width,pair[i][1]];
}
return pose;
}
function blendShorePose(a,b,t){
const pose={};for(const key of Object.keys(a))pose[key]=a[key].map((value,i)=>value+(b[key][i]-value)*t);return pose;
}
function shorePoseTrack(frames,t){
for(let i=1;i<frames.length;i++)if(t<=frames[i][0]){
const u=Math.max(0,Math.min(1,(t-frames[i-1][0])/(frames[i][0]-frames[i-1][0])));
return blendShorePose(frames[i-1][1],frames[i][1],u*u*(3-2*u));
}
return frames.at(-1)[1];
}
function standingShorePose(){return shorePoseFrame([0,15.8],[0,8.5],[0,1.5],[[0,0],[0,0]],[[0,-1],[0,-1]],[[0,6],[0,6]],[[0,3],[0,3]]);}
function proneShorePose(breath=0){return shorePoseFrame([9,5.5+breath],[2,3+breath],[-4,2],[[-6.5,1],[-6.5,1]],[[-9,0],[-9,0]],[[5,1],[3,1]],[[8,0],[6,0]],.65);}
function shoreScreenPoint(p,normal){
// Keep a little body thickness in side views; height always projects straight up.
const acrossX=(normal.y>0?-1:1)*(.7+.3*Math.abs(normal.y)),acrossY=normal.x*.3;
return [player.x+normal.x*p[0]+acrossX*p[1],player.y+normal.y*p[0]+acrossY*p[1]-p[2]];
}
function fitShoreClimbArms(p,grips){
// Follow the planted hands with the drawn body, leaving the player's travel path alone.
const reach=7;
const offsets=grips.map((hand,i)=>hand.map((v,j)=>v-p['shoulder'+i][j]));
const longest=Math.max(...offsets.map(offset=>Math.hypot(...offset)));
if(longest>reach){
// With both midpoints aligned, the remaining reach is half the difference in arm offsets.
const center=offsets[0].map((v,j)=>(v+offsets[1][j])/2);
const remaining=Math.hypot(offsets[0][0]-center[0],offsets[0][1]-center[1]);
const follow=(longest-reach)/(longest-remaining);
for(const point of Object.values(p)){point[0]+=center[0]*follow;point[1]+=center[1]*follow;}
}
for(let i=0;i<2;i++){
const shoulder=p['shoulder'+i],hint=p['elbow'+i],hand=grips[i];
const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],length=Math.hypot(dx,dy);
const x=shoulder[0]+dx/2,y=shoulder[1]+dy/2;
// Bend toward the animated elbow, straightening as the arm reaches full extension.
const limit=Math.sqrt(Math.max(0,reach*reach-length*length))/2;
const nx=-dy/Math.max(1,length),ny=dx/Math.max(1,length);
const bend=Math.max(-limit,Math.min(limit,(hint[0]-x)*nx+(hint[1]-y)*ny));
p['elbow'+i]=[x+nx*bend,y+ny*bend];
p['hand'+i]=hand;
}
}
function drawShoreExplorer(pose,normal,headShake=0,grips=null,gear=false){
const tangent={x:(normal.y>0?-1:1)*(.7+.3*Math.abs(normal.y)),y:normal.x*.3},colors=characterColors();
const point=p=>shoreScreenPoint(p,normal);
const p={};for(const key of Object.keys(pose))p[key]=point(pose[key]);
if(grips)fitShoreClimbArms(p,grips);
const limb=(a,b,c,color,width)=>characterLimb([a,b,c],color,width);
ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
for(let i=0;i<2;i++){
limb(p['hip'+i],p['knee'+i],p['foot'+i],i?'#49656a':'#354d52',2.8);
characterEllipse(...p['knee'+i],1.35,1.25,'#3e5555');
characterRect(p['foot'+i][0]-1.6,p['foot'+i][1]-.6,3.6,1.8,'#293e43');
characterRect(p['foot'+i][0]-1.3,p['foot'+i][1]+.7,3,.5,'#b1ad93');
}
limb(p.shoulder0,p.elbow0,p.hand0,'#c99e78',2.3);
characterEllipse(...p.hand0,1.3,1.3,'#f2c992');
// The shirt follows the articulated chest and hips instead of stretching an oval.
polygon([p.shoulder0,p.shoulder1,[p.hip1[0]+tangent.x*1.7,p.hip1[1]+tangent.y*1.7],[p.hip0[0]-tangent.x*1.7,p.hip0[1]-tangent.y*1.7]],colors.shirt);
const panel=(side,amount)=>[p.chest[0]+tangent.x*side*3+(p.hip[0]-p.chest[0])*amount,p.chest[1]+tangent.y*side*3+(p.hip[1]-p.chest[1])*amount];
polygon([panel(-1,.1),panel(1,.1),panel(1,.5),panel(-1,.5)],colors.accent);
characterLimb([panel(-1,.2),panel(-1,.85)],'#ffffff30',.65);
characterLimb([[p.hip[0]-tangent.x*3.5,p.hip[1]-tangent.y*3.5],[p.hip[0]+tangent.x*3.5,p.hip[1]+tangent.y*3.5]],'#35474466',.8);
const facing=Math.abs(normal.x)>Math.abs(normal.y)?(normal.x<0?'left':'right'):(normal.y<0?'up':'down');
characterLimb([p.chest,p.head],'#dfb88b',2.5);
ctx.save();ctx.translate(...p.head);ctx.rotate(headShake*.14);
characterHead(headShake*.7,0,colors.hair,'#f2c992',facing,currentProfile().character==='girl',headShake*.4);
if(gear)directionalSwimGear(0,0,false);ctx.restore();
if(!(shoreRecovery&&goggleArmActive())){limb(p.shoulder1,p.elbow1,p.hand1,'#e4bd88',2.5);characterEllipse(...p.hand1,1.3,1.4,'#f2c992');}
ctx.restore();
}
function drawShoreClimb(){
const climb=shoreClimb,t=Math.min(1,climb.elapsed/650),normal=climb.normal,tangent={x:-normal.y,y:normal.x};
const pose=shorePoseTrack([
[0,shorePoseFrame([7,3],[2,0],[-5,-1],[[-7.5,-1.5],[-7,-1.5]],[[-10,-2],[-9.5,-2]],[[3,0],[3,0]],[[5,0],[5,0]],.7)],
[.28,shorePoseFrame([7,7],[3,3],[-4,0],[[-6.5,-.5],[-6.5,-.5]],[[-9,-1],[-9,-1]],[[4,2],[4,2]],[[6,0],[6,0]],.8)],
// Lift the near knee onto the bank while the other leg is still extended in the water.
[.46,shorePoseFrame([5,10],[2,5],[-3,2],[[-5.5,1],[-.2,3]],[[-8,-.2],[-1,0]],[[3,3],[3,3]],[[5,0],[5,0]],.9)],
// Transfer weight onto that knee and plant its foot before bringing the trailing leg through.
[.64,shorePoseFrame([3,12],[1,8],[-1,3.5],[[-3.5,1.8],[1,1.7]],[[-6,.1],[1,0]],[[3,5],[3,5]],[[2,3],[2,3]],.95)],
[.82,shorePoseFrame([1,15],[0,10],[0,4],[[-1.5,2.5],[1,1]],[[-4,.4],[1,-1]],[[2,7],[1,7]],[[1,5],[0,5]])],
[.94,shorePoseFrame([0,15.8],[0,8.5],[0,2],[[0,1],[0,0]],[[-1,0],[0,-1]],[[0,6],[0,6]],[[0,3],[0,3]])],
[1,standingShorePose()]],t);
// Hands stay on the actual edge during the pull, then release individually for the knee plant.
const grips=[];
for(let i=0;i<2;i++){
const side=i?1:-1,grip={x:climb.edge.x+tangent.x*side*3,y:climb.edge.y+tangent.y*side*3};
const start={x:climb.from.x+normal.x*4+tangent.x*side*3,y:climb.from.y+normal.y*4+tangent.y*side*3};
const reach=Math.min(1,t/.23),release=Math.max(0,Math.min(1,(t-(i?.6:.64))/.2));
const hand=[start.x+(grip.x-start.x)*reach,start.y+(grip.y-start.y)*reach];
const resting=shoreScreenPoint(pose['hand'+i],normal);
grips.push(hand.map((v,j)=>v+(resting[j]-v)*release));
}
if(t<.72){ctx.save();ctx.globalAlpha=(1-t)*.5;ctx.strokeStyle='#e2f8ee';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(climb.from.x,climb.from.y+2,5+t*12,2+t*3,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
ctx.save();ctx.globalAlpha=1-Math.max(0,(t-.92)/.08);drawShoreExplorer(pose,normal,0,grips,true);ctx.restore();
// Blend the last small settle into the ordinary explorer so walking starts in the same silhouette.
if(t>.92){ctx.save();ctx.globalAlpha=(t-.92)/.08;character(player.x,player.y);ctx.restore();}
}
function swimmerArt(){
const x=player.x,y=player.y;
if(shoreClimb){drawShoreClimb();return;}
if(sharkRide){drawSharkRide();return;}
if(diveAnimation){drawWaterEntry();return;}
drawSwimmingCharacter(x,y);
}
let waterEntrySplash=null;
let goggleToss=null;
function startGoggleToss(waterHint){
if(waterChute){startChuteHaul(waterHint);return;}
let to=waterHint&&openSea(waterHint.x,waterHint.y)&&Math.hypot(waterHint.x-player.x,waterHint.y-player.y)<=80?{...waterHint}:null;
if(!to){
for(let distance=12;distance<=72&&!to;distance+=4)for(let i=0;i<32;i++){
const angle=i*Math.PI/16,x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
if(openSea(x,y)){to={x,y};break;}
}
}
if(!to)return;
const from=shoreRecovery?{x:player.x+9*(Math.cos(shoreRecovery.heading)>=0?1:-1),y:player.y-6}:{x:player.x,y:player.y-16};
goggleToss={elapsed:0,from,to,owner:profileId,armSide:to.x<player.x?-1:1};
}
function advanceGoggleToss(dt){
if(!goggleToss)return;
if(goggleToss.elapsed<280&&goggleToss.elapsed+dt>=280)goggleToss.releaseFrom={...goggleRemovalPose(goggleToss,280).gear};
goggleToss.elapsed+=dt;
if(goggleToss.elapsed>=1300||goggleToss.owner!==profileId)goggleToss=null;
}
function goggleArmActive(){return !!goggleToss&&goggleToss.elapsed<460&&!swimming&&!boating&&!fishingActive;}
function goggleRemovalPose(toss=goggleToss,elapsed=toss.elapsed){
const side=toss.armSide||1,facing=player.facing||'down',profile=facing==='left'||facing==='right';
let head,shoulder,rest;
if(shoreRecovery){
const normal={x:Math.cos(shoreRecovery.heading),y:Math.sin(shoreRecovery.heading)},pose=proneShorePose();
head=shoreScreenPoint(pose.head,normal);shoulder=shoreScreenPoint(pose.shoulder1,normal);rest=shoreScreenPoint(pose.hand1,normal);
}else{
const direction=facing==='left'?-1:1,pose=walkingPose(facing,walkingPhase()),bob=pose.bob,elevation=walkableTimberAt(player.x,player.y)?3:0;
head=[player.x,player.y-15.8-bob-elevation];
shoulder=[player.x+(profile?-.95*direction:side*4),player.y-9-bob-elevation];
const hand=pose.arms[profile||side>0?1:0].hand;
rest=[player.x+direction*hand[0],player.y+hand[1]-bob-elevation];
}
const dx=toss.to.x-player.x,dy=toss.to.y-player.y,length=Math.hypot(dx,dy)||1;
const contact=[head[0]+side*3,head[1]],lift=[head[0]+side*3,head[1]-5];
const release=[shoulder[0]+dx/length*9,shoulder[1]-8+dy/length*3];
const interpolate=(a,b,t)=>{const u=Math.max(0,Math.min(1,t)),ease=u*u*(3-2*u);return a.map((v,i)=>v+(b[i]-v)*ease);};
const hand=elapsed<100?interpolate(rest,contact,elapsed/100):elapsed<180?interpolate(contact,lift,(elapsed-100)/80):elapsed<280?interpolate(lift,release,(elapsed-180)/100):interpolate(release,rest,(elapsed-280)/180);
const raised=elapsed<100?Math.min(1,elapsed/100):elapsed<280?1:Math.max(0,1-(elapsed-280)/180);
const elbow=[shoulder[0]+(hand[0]-shoulder[0])*.5+side*2*raised,shoulder[1]+(hand[1]-shoulder[1])*.5];
const gear=elapsed<=100?{x:head[0],y:head[1]}:{x:hand[0]-side*3,y:hand[1]};
return {head,shoulder,elbow,hand,gear,released:elapsed>=280};
}
function drawGoggleToss(){
if(!goggleToss)return;
const toss=goggleToss,pose=goggleRemovalPose(toss);
if(goggleArmActive()){
characterLimb([pose.shoulder,pose.elbow,pose.hand],'#e4bd88',2.4);
characterEllipse(...pose.hand,1.35,1.45,'#f2c992');
}
if(toss.elapsed<600){
const flight=Math.max(0,(toss.elapsed-280)/320),origin=toss.releaseFrom||goggleRemovalPose(toss,280).gear;
const x=pose.released?origin.x+(toss.to.x-origin.x)*flight:pose.gear.x;
const y=pose.released?origin.y+(toss.to.y-origin.y)*flight-Math.sin(flight*Math.PI)*18:pose.gear.y;
ctx.save();ctx.translate(x,y);
if(toss.elapsed<=100)directionalSwimGear(0,0,true);
else{ctx.rotate(pose.released?flight*Math.PI*3:Math.min(1,(toss.elapsed-100)/180)*.35);ctx.scale(1-flight*.25,1-flight*.25);swimGoggles(0,0,true);}
ctx.restore();
// Fingertips overlap the strap until release, making the grip visible.
if(!pose.released)characterEllipse(...pose.hand,.9,1.25,'#f7d6a8');
}else drawWaterSplash(toss.to.x,toss.to.y,(toss.elapsed-600)/1000);
}
function drawWaterSplash(x,y,age,scale=1){
if(age<0||age>=.7)return;
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);x=0;y=0;ctx.lineCap='round';
// Pressure rings spread across the surface, with each following the impact.
for(let i=0;i<3;i++){
const time=age-i*.085;if(time<0)continue;
const life=time/(.7-i*.085),r=2+18*Math.sqrt(time);
ctx.globalAlpha=Math.pow(1-life,1.5)*(.6-i*.12);
ctx.strokeStyle=i===0?'#d5f4ed':'#a6dcd9';ctx.lineWidth=1-life*.65;
ctx.beginPath();ctx.ellipse(x,y,r,r*.36,0,0,Math.PI*2);ctx.stroke();
}
// A shallow dark dent and a translucent crown briefly displace the water.
if(age<.24){
const life=age/.24,r=2+life*6,height=Math.sin(life*Math.PI)*7;
ctx.globalAlpha=(1-life)*.55;ellipse(x,y,2+life*3,1.2,'#215d70');
ctx.beginPath();ctx.moveTo(x-r,y);
for(let i=0;i<=12;i++){
const angle=Math.PI+i*Math.PI/12;
ctx.lineTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r*.32-height*(i%2?.48:1));
}
ctx.lineTo(x+r,y);ctx.ellipse(x,y,r,r*.35,0,0,Math.PI);ctx.closePath();
ctx.fillStyle='#b3e3df';ctx.fill();ctx.strokeStyle='#edfff5';ctx.lineWidth=.7;ctx.stroke();
}
// Uneven ballistic droplets fall back individually and leave tiny contact rings.
for(let i=0;i<11;i++){
const angle=i*2.39996,flight=.23+(i%4)*.042,time=age/flight;
const dx=Math.cos(angle)*(5+(i%3)*2.5),dy=Math.sin(angle)*(2+(i%3)*1.2);
if(time<1){
const height=4*(6+(i%4)*1.6)*time*(1-time);
ctx.globalAlpha=Math.min(1,(1-time)*3)*.85;
ctx.strokeStyle=i%3?'#dff9ef':'#a4dcd9';ctx.lineWidth=i%3?1:.7;
const px=x+dx*time,py=y+dy*time-height;
ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-dx*.025,py+(time<.5?1:-1)*(.7+Math.abs(1-2*time)));ctx.stroke();
}else if(age<flight+.15){
const fade=(age-flight)/.15;
ctx.globalAlpha=(1-fade)*.28;ctx.strokeStyle='#c6eee5';ctx.lineWidth=.5;
ctx.beginPath();ctx.ellipse(x+dx,y+dy,1+fade*2,.4+fade*.7,0,0,Math.PI*2);ctx.stroke();
}
}
ctx.restore();
}
function advanceShoreRecovery(dt){
if(!shoreRecovery)return;
shoreRecovery.elapsed+=dt;
if(shoreRecovery.elapsed>=1900){
const wreck=shoreRecovery.windsurfer;
shoreRecovery=null;keys.clear();
if(wreck&&wreck===parkedWindsurfer&&wreck.crash.remountWanted){
wreck.crash.remountWanted=false;remountWindsurfer();
}
}
}
function drawShoreRecovery(){
const r=shoreRecovery,normal={x:Math.cos(r.heading),y:Math.sin(r.heading)};
const shake=r.elapsed>=1000&&r.elapsed<1450?Math.sin((r.elapsed-1000)/450*Math.PI*6):0;
const breath=Math.sin(Math.min(1000,r.elapsed)*.012)*.25*Math.min(1,r.elapsed/150);
const pose=shorePoseTrack([
[0,proneShorePose()],
[1000,proneShorePose(breath)],
[1450,proneShorePose()],
[1570,shorePoseFrame([6,9],[1,6],[-3,3],[[-5.5,1],[-4.5,1]],[[-8,0],[-7,0]],[[4,2],[4,2]],[[7,0],[6,0]],.8)],
[1740,shorePoseFrame([2,13],[0,9],[-1,4],[[1,1.5],[-2,2]],[[-1,0],[-4,0]],[[3,3],[1,5]],[[6,0],[3,2]])],
[1900,standingShorePose()]],r.elapsed);
characterEllipse(player.x,player.y+2,12-5*Math.max(0,(r.elapsed-1450)/450),2.4,'#325c4144');
const settle=Math.max(0,Math.min(1,(r.elapsed-1864)/36));
ctx.save();ctx.globalAlpha=1-settle;drawShoreExplorer(pose,normal,shake);ctx.restore();
if(settle>0){ctx.save();ctx.globalAlpha=settle;character(player.x,player.y);ctx.restore();}
}
function timberApproachTarget(x,y,dx,dy){
return bridgeApproachTarget(x,y,dx,dy)??dockApproachTarget(x,y,dx,dy);
}
function dockApproachTarget(x,y,dx,dy){
if(dy<0||(!dx&&!dy))return null;
const buffer=12;
for(const p of activePiers()){
// Piers run south. On steep beaches the water can start well before the first plank.
const offset=p.dock.x-x,distance=Math.abs(offset);
if(distance>p.w/2+buffer||Math.abs(y-p.y)>2*buffer||dx*offset<0)continue;
if(y>=p.y&&distance<=p.w/2||!dy&&y<p.y)continue;
if((distance<=p.w/2||y<p.y-buffer)&&!openSea(x+dx,y+dy))continue;
// Follow the bank around the entrance without jumping across water or scenery.
const step=Math.hypot(dx,dy),side=Math.sign(offset),diagonal=step/Math.SQRT2;
if(y<p.y&&canWalk(x+side*diagonal,y+diagonal))return {x:x+side*diagonal,y:y+diagonal};
if(canWalk(x+side*step,y))return {x:x+side*step,y};
if(y>p.y&&canWalk(x,y-step))return {x,y:y-step};
}
return null;
}
function bridgeApproachTarget(x,y,dx,dy){
const buffer=12;
for(const b of [...crossings,...(state.upgrades.includes('bridge')?[woodlandBridge]:[])]){
const horizontal=b.w>b.h,along=horizontal?x:y,across=horizontal?y:x;
const start=horizontal?b.x:b.y,length=horizontal?b.w:b.h;
const side=horizontal?b.y:b.x,width=horizontal?b.h:b.w;
const forward=horizontal?dx:dy,nextAcross=across+(horizontal?dy:dx);
// Only catch approaches to the ends, never sideways movement off the deck.
if(!((forward>0&&along>=start-buffer&&along<=start)||(forward<0&&along>=start+length&&along<=start+length+buffer)))continue;
if(across<side-buffer||across>side+width+buffer||nextAcross<side-buffer||nextAcross>side+width+buffer)continue;
const aligned=nextAcross<side||nextAcross>side+width?side+width/2:nextAcross;
const target=horizontal?{x:x+dx,y:aligned}:{x:aligned,y:y+dy};
if(canWalk(target.x,target.y))return target;
}
return null;
}
function walkableTimberAt(x,y){
const spans=[...crossings,...activePiers(),...(state.upgrades.includes('bridge')?[woodlandBridge]:[])];
return spans.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
}
let walkingHop=null;
function lowWalkingObstacleAt(x,y){
return beachSunbathers().find(p=>!sunbatherReactions.has(p.i)&&Math.abs(x-p.x)<11&&y>p.y-21&&y<p.y+15);
}
function fixedWalkingObstacleAt(x,y){
if(petDragonBlocks(x,y))return true;
if(Math.abs(x-FLIGHT_SCHOOL.x)<27&&y>FLIGHT_SCHOOL.y-27&&y<FLIGHT_SCHOOL.y+2)return true;
if(Math.abs(x-SURF_SHACK.x)<36&&y>SURF_SHACK.y-31&&y<SURF_SHACK.y+7)return true;
for(const p of beachSunbathers()){
const reaction=sunbatherReactions.get(p.i);if(!reaction)continue;
const pose=reaction.kind==='flee'?fleeingSunbatherPose(p,reaction.elapsed):{x:p.x,y:p.y+2};
if(!pose.swimming&&Math.abs(x-pose.x)<10&&Math.abs(y-pose.y)<7)return true;
}
for(const t of burnableTrees.values()){
const growth=t.burnAge>=TREE_BURN_DURATION?.04+.96*t.regrowAge/TREE_REGROW_DURATION:1;
const s=t.scale*growth,base=treeRootY(t);
if(((x-t.x)/(5*s+4))**2+((y-base)/(3*s+3))**2<1)return true;
}
for(const t of burnableUmbrellas.values())if(t.burnAge<TREE_BURN_DURATION&&Math.abs(x-t.x)<10&&Math.abs(y-t.y-4)<7)return true;
for(const t of burnableLifeguardChairs.values())if(t.burnAge<TREE_BURN_DURATION&&x>t.x-14&&x<t.x+27&&y>t.y-12&&y<t.y+5)return true;
return false;
}
function startWalkingHop(dx,dy){
const length=Math.hypot(dx,dy);if(!length)return false;
const from={x:player.x,y:player.y},ux=dx/length,uy=dy/length;
let crossed=false,clear=0;
// Check the entire arc and a clear landing; never hop into water or a tall object.
for(let d=2;d<=64;d+=2){
const x=from.x+ux*d,y=from.y+uy*d;
if(!canWalk(x,y,true)||walkableTimberAt(x,y))return false;
if(lowWalkingObstacleAt(x,y)){crossed=true;clear=0;}else if(crossed)clear+=2;
if(crossed&&clear>=8){walkingHop={from,to:{x,y},elapsed:0,duration:Math.max(420,d/.09),owner:profileId,level:ageLevel};return true;}
}
return false;
}
function advanceWalkingHop(dt){
if(!walkingHop||document.querySelector('dialog[open]'))return;
const h=walkingHop,t=h.elapsed/h.duration;
if(h.owner!==profileId||h.level!==ageLevel||swimming||boating||voyage||dragonFlight||surfSession||frisbeeGame||volleyball||wakeboardRide||beachTransfer||shoreClimb||shoreRecovery||Math.hypot(player.x-(h.from.x+(h.to.x-h.from.x)*t),player.y-(h.from.y+(h.to.y-h.from.y)*t))>.01){walkingHop=null;return;}
h.elapsed=Math.min(h.duration,h.elapsed+dt);
const next=h.elapsed/h.duration;
player.x=h.from.x+(h.to.x-h.from.x)*next;player.y=h.from.y+(h.to.y-h.from.y)*next;
if(next===1)walkingHop=null;
}
function advanceTimberStep(dt){
if(swimming||boating||voyage){timberStep=null;return;}
if(timberStep){timberStep.elapsed+=dt;if(timberStep.elapsed>=280)timberStep=null;}
}
function drawWalkingExplorer(){
const t=timberStep?Math.min(1,timberStep.elapsed/280):1,ease=t*t*(3-2*t);
const elevation=timberStep?timberStep.from+(timberStep.to-timberStep.from)*ease:(walkableTimberAt(player.x,player.y)?3:0);
const knee=timberStep?Math.sin(t*Math.PI)*4:0;
const hop=walkingHop?Math.sin(Math.PI*walkingHop.elapsed/walkingHop.duration):0;
if(walkingHop)characterEllipse(player.x,player.y+2,6-hop*2,2,'#325c4144');
ctx.save();ctx.translate(0,-elevation-hop*23);character(player.x,player.y,false,knee+hop*5,!walkingHop);ctx.restore();
}
function drawTimberEntranceSteps({x,y,w,h}){
const horizontal=w>h;
for(const end of [0,1]){
const px=horizontal?x+end*w:x+w/2,py=horizontal?y+h/2:y+end*h;
if(!islandPolys.some(poly=>inside(px,py,poly)))continue;
// A single broad tread sits just below the raised deck at each beach entrance.
if(horizontal){const sx=end?x+w-4:x;rect(sx,y+2,4,h-2,'#765d3d');rect(sx,y+1,4,h-3,'#d2b780');rect(sx,y+1,4,1,'#e6cd98');}
else{const sy=end?y+h-4:y;rect(x+2,sy+2,w-4,4,'#765d3d');rect(x+2,sy+1,w-4,3,'#d2b780');rect(x+2,sy+1,w-4,1,'#e6cd98');}
}
}
function drawTimberShadow({x,y,w,h}){
// Match the islands' down-screen cast shadow, with a darker contact edge.
polygon([[x-2,y+5],[x+w+2,y+5],[x+w+5,y+h+11],[x+2,y+h+11]],'#4d9d9e');
rect(x+2,y+h+5,w+2,3,'#438c9170');
}
function drawRaisedTimber({x,y,w,h,sign},restored=false,walkers=null){
const horizontal=w>h,length=horizontal?w:h,sections=Math.max(1,Math.ceil((length-8)/24)),posts=[];
for(let i=0;i<=sections;i++){
const along=4+(length-8)*i/sections;
if(horizontal)posts.push({x:x+along,y:y},{x:x+along,y:y+h-1});
else posts.push({x:x,y:y+along},{x:x+w-1,y:y+along});
}
// The dark fascia and exposed pile legs sit below the walking deck.
rect(x,y+4,w,h,'#65533c');rect(x+1,y+h,w-2,4,'#554b38');
for(const post of posts){
const px=Math.round(post.x),py=Math.round(post.y);
if(!islandPolys.some(poly=>inside(px,py+9,poly))){
ellipse(px+1,py+10,5,1.8,'#397e8555');
rect(px-4,py+10,3,1,'#b1d8cc88');rect(px+3,py+11,3,1,'#b1d8cc66');
}
rect(px-2,py,4,11,'#604c37');rect(px-1,py+1,1,8,'#a48657');rect(px-2,py+8,4,3,'#405d4e');
}
rect(x,y,w,h,restored?'#ac8c5b':'#89704e');
if(horizontal){for(let px=x+1;px<x+w-1;px+=5){rect(px,y+1,3,h-2,restored?'#d9bc83':'#c9aa75');rect(px,y+2,1,Math.max(1,h-4),'#e2c48a');}}
else{for(let py=y+1;py<y+h-1;py+=5){rect(x+1,py,w-2,3,restored?'#d9bc83':'#c0a471');rect(x+2,py,Math.max(1,w-4),1,'#dfbe83');}}
// Squared pile caps rise above both edges, with a light end-grain centre.
for(const post of posts){rect(post.x-2,post.y-2,5,4,'#5e4b35');rect(post.x-1,post.y-2,3,2,'#d6b477');rect(post.x,post.y-1,1,1,'#a17c4b');}
drawTimberEntranceSteps({x,y,w,h});
if(sign){
// Extend the first pair of piles at the trimmed shore end of the pier.
const paint=()=>drawDockSign(posts[0],posts[1],sign);
if(walkers)walkers.atDepth(posts[0].y,paint);else paint();
}
}
function islandInView(l,margin=0){
if(l.mainland)return camera.y+WORLD.viewHeight>=1680;
const radius=(l===locations[0]?170:150)+margin;
return l.x+radius>=camera.x&&l.x-radius<=camera.x+WORLD.viewWidth&&l.y+radius>=camera.y&&l.y-radius<=camera.y+WORLD.viewHeight;
}
function drawBoatIslandDetails(walkers){
for(const island of boatIslands){
if(!islandInView(island))continue;
const {x,y,biome}=island;
drawOuterLandmarks(island);
if(biome!=='crystal')for(const [dx,dy] of boatIslandPlantings(island))drawIslandTree(x+dx,y+dy,walkers);
if(island.id==='moonstone'){drawIslandTitle('MOONSTONE SPACEPORT',x,y-75);continue;}
drawIslandBadge(x,y-20,state.boatIslandsVisited.includes(island.id));
drawIslandTitle(island.name.toUpperCase(),x,y-73);
if(island.id==='driftwood-isle')drawFlightSchool();
else{
ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillStyle='#365746';ctx.fillText('PRACTICE ASHORE',x,y-62);
}
}
}
function visitorColors(index,shirt){
return {shirt,skin:index%2?'#c9916c':'#efc897',accent:'#fff1c7',hair:sunbatherHair(index),longHair:index%3===1};
}
function beachPerson(x,y,shirt,skin,pose=0,index=0){
// Spray and gust reactions also use the raised-arm pose.
if(typeof pose==='number')pose=volleyPose('down',null,pose);
drawFigure(x,y,{...visitorColors(index,shirt),skin},pose,true,.92);
}
function drawStrollingVisitor(p,shirt='#9dad79',kick=null){
const pose=walkingPose(p.direction<0?'left':'right',p.x*Math.PI/9*p.direction);
if(p.color){
pose.arms[1]={elbow:[2,-6],hand:[5.7,-8]};
pose.disc=p.color;
}
if(kick){
const {swing,weight}=kick;
pose.lean=-.24*swing;
pose.sway+=swing;
pose.bob*=1-weight;
const leg=pose.legs[1];
leg.knee=[leg.knee[0]*(1-weight)+2*swing,-1.3-1.55*Math.abs(swing)];
leg.foot=[leg.foot[0]*(1-weight)+6*swing,1-2.9*Math.abs(swing)];
leg.tilt=-.36*swing;
pose.legs[0].foot[0]*=1-weight;
pose.arms[1]={elbow:[-1-3*swing,-6],hand:[1-7*swing,-4-3*Math.abs(swing)]};
pose.arms[0]={elbow:[1+3*swing,-7],hand:[1+6*swing,-4-4*Math.abs(swing)]};
}
drawFigure(p.x,p.y,visitorColors(p.index,shirt),pose,true,.92);
}
const burnableUmbrellas=new Map(beachSunbathers().map(({x,y,i})=>{
x+=29;y-=7;
return [`${x},${y}`,{x,y,scale:1,kind:'umbrella',sunbather:i,color:['#d58f80','#85adb8','#a7b87c','#d8b96e'][i%4],burnAge:null,regrowAge:0}];
}));
function beachUmbrella(x,y,color){
if(beachGust.props.has('umb'+x+','+y))return;
if(!drawBurningScenery(burnableUmbrellas.get(`${x},${y}`)))drawBeachUmbrellaSprite(x,y,color);
}
function drawBeachUmbrellaSprite(x,y,color,shadow=true){
if(shadow)ellipse(x+6,y+4,17,5,'#aa96604d');rect(x-1,y-13,2,20,'#947448');
ellipse(x,y-14,18,6,'#e9d9a6');
for(let i=0;i<6;i++){
const a=Math.PI+i*Math.PI/6,b=a+Math.PI/6;
polygon([[x,y-22],[x+Math.cos(a)*18,y-14-Math.sin(a)*4],[x+Math.cos(b)*18,y-14-Math.sin(b)*4]],i%2?color:'#f5ebc9');
}
rect(x-1,y-22,2,3,'#846744');
}
// Standalone sprite previews can draw immediately without the beach's depth pass.
function drawImmediately(y,paint){paint();}
function drawBeachVolleyball(x,y,index,atDepth=drawImmediately){
const court=VOLLEYBALL_COURTS[index],net=volleyballNets[index];
if(net.burnAge!==null&&net.burnAge>=TREE_BURN_DURATION){drawBeachSoccer(court,net.burnAge-TREE_BURN_DURATION,atDepth);return;}
if(volleyball?.index===index){drawPlayableVolleyball();return;}
const w=144,h=64,reaction=volleySprayReactions.get(index),rally=ambientVolleyRally(index);
rect(x-2,y-2,w+4,h+4,'#dfc38b');ctx.strokeStyle='#fff1c5';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);
ctx.beginPath();ctx.moveTo(x,y+h/2);ctx.lineTo(x+w,y+h/2);ctx.stroke();
for(const p of rally.players){
const {x:px,y:py,actor}=p;
if(reaction?.actor===actor||beachGust.people.has('court'+index+':'+actor))continue;
const lift=reaction?0:p===rally.from?Math.max(0,1-rally.t*5):p===rally.to?Math.max(0,rally.t*6-5):0;
const pose=volleyPose(actor<2?'down':'up',px*.46,lift,false,p===rally.to?1-lift:0);
atDepth(py,()=>beachPerson(px,py,actor<2?'#d98b70':'#6b9ea9',actor%2?'#d4a879':'#f2c992',pose,actor));
}
atDepth(net.y,()=>{
if(net.burnAge!==null){
const radius=(net.burnAge/TREE_BURN_DURATION)*(w+6);
ctx.save();ctx.beginPath();
ctx.rect(x,y,Math.max(0,net.ignitionX-radius-x),h);
ctx.rect(net.ignitionX+radius,y,Math.max(0,x+w-net.ignitionX-radius),h);
ctx.clip();drawVolleyNet(court);ctx.restore();
for(const edge of [-1,1]){
const flameX=net.ignitionX+edge*radius;
if(flameX<x+3||flameX>x+w-3)continue;
ctx.save();ctx.translate(flameX,net.y);ctx.rotate(-Math.PI/2);ctx.scale(.45,.45);
drawDragonFlame(180+net.burnAge%650,1,37,-Math.PI/2);ctx.restore();
}
return;
}
drawVolleyNet(court);
});
if(net.burnAge!==null)return;
const {x:bx,y:groundY,z:arc}=rally.ball;
if(!reaction&&!beachGust.props.has('ball'+index)){
ellipse(bx+2,groundY+2,3,1.2,'#ac976755');
atDepth(Infinity,()=>{
ellipse(bx,groundY-arc,3,3,'#f9efcf');
ctx.strokeStyle='#bd9459';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(bx,groundY-arc,2,-1,1.8);ctx.stroke();
});
}
ctx.fillStyle='#765735';ctx.font='700 6px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText(reaction||beachCourtBlown(index)?'GETTING THE BALL…':'PLAY VOLLEYBALL · E',x+w/2,y+h+9);
}
// Share the same pass endpoints with the breeze that can lift the ball off the court.
function ambientVolleyRally(index){
const players=ambientVolleyPlayers(index),beat=(frame/50+index*1.9)/Math.PI,t=beat%1;
const order=[0,3,1,2],pass=Math.floor(beat)%4;
const from=players[order[pass]],to=players[order[(pass+1)%4]];
const ball={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,z:22+15*Math.sin(t*Math.PI),kind:'volley'};
return {players,from,to,t,ball};
}
function beachSoccerPlayers(c,elapsed){
const beat=elapsed/1450;
return [[30,17],[87,46],[111,21],[53,47]].map(([dx,dy],i)=>({
index:i,x:c.x+dx+12*Math.sin(beat*1.8+i),y:c.y+dy+4*Math.sin(beat*2+i),
direction:Math.cos(beat*1.8+i)>=0?1:-1
}));
}
function soccerKick(players,index,t){
// Negative time winds up for the next pass. Both feet settle after the follow-through.
if(t<-.28||t>.3)return null;
const direction=Math.sign(players[(index+1)%4].x-players[index].x);
const weight=Math.min(1,(t+.28)*9,(.3-t)*6);
const swing=weight*Math.sin(Math.max(-1,Math.min(1,(t+.055)*8))*Math.PI/2);
return {direction,weight,swing};
}
function beachSoccerBall(c,elapsed,players=beachSoccerPlayers(c,elapsed)){
const beat=elapsed/1450,pass=Math.floor(beat)%4,t=beat%1;
const contact=i=>players[i].x+5.6*Math.sign(players[(i+1)%4].x-players[i].x);
const next=(pass+1)%4,roll=1-(1-t)*(1-t);
return {x:contact(pass)+(contact(next)-contact(pass))*roll,y:players[pass].y+(players[next].y-players[pass].y)*roll+2};
}
// Ambient court ball position on the sand, or null while no loose ball is in play.
function beachCourtBall(index){
const c=VOLLEYBALL_COURTS[index],net=volleyballNets[index];
if(volleyball?.index===index)return null;
if(net.burnAge!==null&&net.burnAge>=TREE_BURN_DURATION)return {...beachSoccerBall(c,net.burnAge-TREE_BURN_DURATION),z:1.5,kind:'soccer'};
if(net.burnAge!==null||volleySprayReactions.has(index))return null;
return ambientVolleyRally(index).ball;
}
function drawBeachSoccer(c,elapsed,atDepth=drawImmediately){
const beat=elapsed/1450,pass=Math.floor(beat)%4,t=beat%1,index=VOLLEYBALL_COURTS.indexOf(c);
rect(c.x-2,c.y-2,c.w+4,c.h+4,'#dfc38b');
ctx.strokeStyle='#fff1c5';ctx.lineWidth=1;ctx.strokeRect(c.x,c.y,c.w,c.h);
const midX=c.x+c.w/2,midY=c.y+c.h/2;
characterLimb([[midX,c.y],[midX,c.y+c.h]],'#fff1c5',1);
ctx.beginPath();ctx.arc(midX,midY,10,0,Math.PI*2);ctx.stroke();
for(const goalX of [c.x,c.x+c.w]){
const back=goalX+(goalX===c.x?-5:5);
characterLimb([[goalX,midY-9],[back,midY-11],[back,midY+9],[goalX,midY+11]],'#fff4d3',1.5);
}
const players=beachSoccerPlayers(c,elapsed);
for(const p of players){
if(beachGust.people.has('court'+index+':'+p.index))continue;
const kick=soccerKick(players,p.index,p.index===pass?t:p.index===(pass+1)%4?t-1:-1);
if(kick)p.direction=kick.direction;
atDepth(p.y,()=>drawStrollingVisitor(p,p.index<2?'#d98b70':'#6b9ea9',kick));
}
const {x:bx,y:by}=beachSoccerBall(c,elapsed,players);
if(beachGust.props.has('ball'+index))return;
atDepth(by,()=>{
ellipse(bx+1,by+1,3.5,1.3,'#ac976755');ellipse(bx,by-1.5,3,3,'#fff8e5');
const spin=beat*14;
for(const offset of [0,Math.PI])ellipse(bx+1.6*Math.cos(spin+offset),by-1.5+1.3*Math.sin(spin+offset),1,.9,'#374645');
});
}
// Each court keeps its own ball until its player has carried it home.
const volleySprayReactions=new Map();
function ambientVolleyPlayers(index){
const c=VOLLEYBALL_COURTS[index],phase=frame/50+index*1.9;
return Array.from({length:4},(_,actor)=>{const lane=actor%2,side=actor<2?-1:1;
return {actor,x:c.x+36+lane*72+Math.sin(phase+lane+side)*3,y:c.y+(side<0?12:48)+Math.cos(phase*.8+lane)*1.5};});
}
function sprayVolleyballers(spray){
if(!boating)return;
const courts=VOLLEYBALL_COURTS.map((c,index)=>({index,people:ambientVolleyPlayers(index)}));
for(const drop of spray){
const start=drop.volleyCheckedAge??0,end=Math.min(drop.age,drop.life);
if(end<=start)continue;
const steps=Math.max(1,Math.ceil((end-start)/.01));
for(let step=0;step<=steps;step++){
const t=start+(end-start)*step/steps,x=drop.x+drop.vx*t,y=drop.y+drop.vy*t,z=Math.max(0,(drop.z||0)+drop.vz*t-drop.gravity*t*t/2);
if(z>20)continue;
for(const {index,people} of courts){
if(volleyballNets[index].burnAge!==null||volleyball?.index===index||volleySprayReactions.has(index))continue;
const hit=people.find(p=>Math.abs(x-p.x)<=7&&Math.abs(y-p.y)<=9);
if(hit)volleySprayReactions.set(index,{actor:hit.actor,npc:{...hit},home:{...hit},phase:'windup',elapsed:0,ball:null,swimming:false});
}
}
drop.volleyCheckedAge=end;
}
}
function advanceVolleySprayReactions(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
for(let remaining=dt;remaining>0;){
const step=Math.min(20,remaining);remaining-=step;
for(const [index,r] of volleySprayReactions){
r.elapsed+=step;
if(r.phase==='windup'){
if(r.elapsed<600)continue;
const target={x:player.x,y:player.y},duration=Math.max(650,Math.min(2200,Math.hypot(target.x-r.npc.x,target.y-r.npc.y)/.22));
r.ball={x:r.npc.x,y:r.npc.y,z:20,from:{...r.npc},target,duration};r.phase='throw';r.elapsed=0;
}else if(r.phase==='throw'){
const b=r.ball,t=Math.min(1,r.elapsed/b.duration);
b.x=b.from.x+(b.target.x-b.from.x)*t;b.y=b.from.y+(b.target.y-b.from.y)*t;b.z=20*(1-t)+Math.sin(t*Math.PI)*35;
if(t===1){r.phase='fetch';r.elapsed=0;}
}else if(r.phase==='fetch'||r.phase==='return'){
const target=r.phase==='fetch'?r.ball:r.home,dx=target.x-r.npc.x,dy=target.y-r.npc.y,distance=Math.hypot(dx,dy);
r.swimming=r.npc.y<beachShoreY(r.npc.x)+2;
const move=Math.min(distance,step*(r.swimming?.045:.075));
if(distance>0){r.npc.x+=dx/distance*move;r.npc.y+=dy/distance*move;}
if(r.phase==='return'){r.ball.x=r.npc.x+5;r.ball.y=r.npc.y;r.ball.z=r.swimming?9:14;}
if(distance<=move){
if(r.phase==='fetch'){r.phase='return';r.elapsed=0;}else volleySprayReactions.delete(index);
}
}
}
}
}
function drawVolleySprayReactions(atDepth=drawImmediately){
for(const r of volleySprayReactions.values()){
const n=r.npc,skin=r.actor%2?'#d4a879':'#f2c992',shirt=r.actor<2?'#d98b70':'#6b9ea9';
atDepth(n.y,()=>{
if(r.swimming){
const stroke=Math.sin(r.elapsed*.012);
ellipse(n.x,n.y+1,8,3,'#bce8df66');ellipse(n.x,n.y-2,5,2.5,shirt);
ellipse(n.x,n.y-7,3,3,skin);rect(n.x-3,n.y-10,6,2,'#66513e');
ctx.strokeStyle=skin;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(n.x-3,n.y-3);ctx.lineTo(n.x-8,n.y-3+stroke*4);ctx.moveTo(n.x+3,n.y-3);ctx.lineTo(n.x+8,n.y-3-stroke*4);ctx.stroke();
ctx.strokeStyle='#dcf8ed';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(n.x,n.y+1,9,3,0,0,Math.PI);ctx.stroke();
}else beachPerson(n.x,n.y,shirt,skin,r.phase==='windup'?1:0);
if(r.phase==='windup'){ctx.fillStyle='#fff3cf';ctx.font='700 9px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText('!',n.x,n.y-28);}
const b=r.ball||{x:n.x+5,y:n.y,z:23},water=b.y<beachShoreY(b.x)+2;
const bob=r.phase==='fetch'&&water?Math.sin(r.elapsed*.005)*.7:0;
if(water&&r.phase==='fetch'){
ctx.strokeStyle='#e3f7ed';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(b.x,b.y+2,6+Math.sin(r.elapsed*.004),2,0,0,Math.PI*2);ctx.stroke();
}else ellipse(b.x+1,b.y+2,3,1.2,'#65705a44');
ellipse(b.x,b.y-b.z+bob,3.5,3.5,'#fff3d3');
ctx.strokeStyle='#c98a4e';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(b.x,b.y-b.z+bob,2.7,-1+r.elapsed*.006,1.8+r.elapsed*.006);ctx.stroke();
});
}
}
const sunbatherReactions=new Map();
function resetSunbathers(){sunbatherReactions.clear();walkingHop=null;}
function beachSunbathers(){
return Array.from({length:22},(_,i)=>({i,x:90+i*145,y:1750+i%2*20}))
.filter(p=>!BEACH_DISCOVERIES.some(b=>Math.abs(p.x-b.x)<88)&&Math.abs(p.x-SURF_SHACK.x)>=75&&!VOLLEYBALL_COURTS.some(c=>p.x>c.x-35&&p.x<c.x+145));
}
function advanceSunbathers(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
for(const [i,reaction] of sunbatherReactions){reaction.elapsed+=dt;if(reaction.kind!=='flee'&&reaction.elapsed>=7200)sunbatherReactions.delete(i);}
}
function spraySunbathers(spray){
const people=beachSunbathers();
for(const drop of spray){
const start=drop.checkedAge??0,end=Math.min(drop.age,drop.life);
if(end<=start)continue;
// Sweep the droplet path so a long frame cannot skip a towel.
const steps=Math.max(1,Math.ceil((end-start)/.02));
for(let step=0;step<=steps;step++){
const t=start+(end-start)*step/steps,x=drop.x+drop.vx*t,y=drop.y+drop.vy*t,z=Math.max(0,(drop.z||0)+drop.vz*t-drop.gravity*t*t/2);
if(z>8)continue;
for(const p of people)if(!sunbatherReactions.has(p.i)&&Math.abs(x-p.x)<=7&&y>=p.y-18&&y<=p.y+10)sunbatherReactions.set(p.i,{elapsed:0});
}
drop.checkedAge=end;
}
}
function sunbatherHair(i){return ['#72533d','#493c36','#b08349','#865344'][i%4];}
function drawSunbatherHead(x,y,i,skin,facing='down'){
ctx.save();ctx.translate(x,y);ctx.scale(.78,.78);
characterHead(0,0,sunbatherHair(i),skin,facing,i%3===1);
if(facing==='down'){
// Small sunglasses, bridge and a highlight remain readable at map scale.
for(const side of [-1,1]){characterRect(side*2-1.4,-.6,2.8,1.8,'#354e53');characterRect(side*2-1,-.4,.8,.45,'#bbd9d5');}
characterLimb([[-1,-.1],[1,-.1]],'#354e53',.6);
}
ctx.restore();
}
function drawSunbatherTorso(x,y,shirt,skin){
characterLimb([[x,y-2],[x,y+1]],skin,2.4);
polygon([[x-3.6,y],[x+3.6,y],[x+4,y+3],[x+2.8,y+9],[x-2.8,y+9],[x-4,y+3]],shirt);
characterLimb([[x-2.6,y+2],[x-2,y+6]],'#ffffff33',.8);
polygon([[x-2.8,y+8],[x+2.8,y+8],[x+3.3,y+11],[x-3.3,y+11]],'#405f6a');
}
function drawSunbatherTowel(x,y,color){
polygon([[x-8,y-20],[x+8,y-20],[x+10,y+12],[x-9,y+12]],'#9f875033');
polygon([[x-9,y-21],[x+8,y-21],[x+9,y+11],[x-9,y+11]],color);
for(const yy of [-18,7]){
characterLimb([[x-7,y+yy],[x+7,y+yy]],'#f6e7b9',1.5);
characterLimb([[x-7,y+yy+2],[x+7,y+yy+2]],'#ffffff44',.6);
}
for(let dx=-7;dx<=7;dx+=2)characterLimb([[x+dx,y+11],[x+dx+.4,y+12.8]],'#f6e7b9',.6);
}
function drawSunbather(p,skin,shirt){
const {x,y,i}=p,reaction=sunbatherReactions.get(i);
if(!reaction){
ctx.save();ctx.translate(x,y);
characterEllipse(1,-1,6,11,'#755f3d22');
// Relaxed elbows and softly bent knees vary between neighboring towels.
for(const side of [-1,1]){
const bent=i%3===0&&side===1;
characterLimb([[side*1.7,0],[side*(bent?4.4:2.3),bent?4:5],[side*(bent?2.6:2.8),9]],skin,2.6);
characterEllipse(side*(bent?2.6:2.8)+.4,9.3,1.4,1.9,skin);
const arm=i%3===1?[[side*3.3,-7],[side*6.4,-12],[side*2.5,-15]]:
[[side*3.3,-7],[side*5.5,-3],[side*5,1]];
characterLimb(arm,skin,2.1);
characterEllipse(...arm[2],1,1.3,skin);
}
drawSunbatherTorso(0,-9,shirt,skin);
drawSunbatherHead(0,-13,i,skin);
ctx.restore();
return;
}
if(reaction.kind==='flee'){drawFleeingSunbather(p,skin,shirt,reaction.elapsed);return;}
const age=reaction.elapsed,rise=age<650?age/650:age>6500?(7200-age)/700:1;
const drying=age>=650&&age<5700,wipe=drying?Math.sin((age-650)/140):0;
ellipse(x,y+3+4*(1-rise),6,2,'#a48e6344');
ctx.save();ctx.translate(x,y+8-6*rise);ctx.scale(1,.65+.35*rise);
for(const side of [-1,1]){characterLimb([[side*1.7,-7],[side*2.3,-3],[side*2.4,0]],skin,2.5);characterEllipse(side*2.4,0,1.3,1.7,skin);}
drawSunbatherTorso(0,-17,shirt,skin);drawSunbatherHead(0,-21,i,skin);
const towelY=drying?-19+wipe*6:-10;
ctx.strokeStyle=skin;ctx.lineWidth=2;ctx.beginPath();
for(const side of [-1,1]){ctx.moveTo(side*4,-15);ctx.lineTo(side*6,towelY+3);ctx.lineTo(side*4,towelY);}ctx.stroke();
rect(-5,towelY-2,10,6,'#f5ebcf');rect(-5,towelY+2,10,1,'#85adb8');
ctx.restore();
if(age<1400)for(const side of [-1,1])ellipse(x+side*(5+age/180),y-10+age/180,1,1.8,'#dff8f3');
}
// Fleeing sunbathers finish in the sea and remain there until the beach resets.
function fleeingSunbatherPose(p,elapsed){
const targetY=beachShoreY(p.x)-22,distance=Math.max(0,p.y-targetY);
const travel=Math.min(distance,Math.max(0,elapsed-1400)*.095);
return {x:p.x,y:p.y-travel,swimming:travel>=distance};
}
function drawFleeingSunbather(p,skin,shirt,elapsed){
const n=fleeingSunbatherPose(p,elapsed),wave=(Math.sin(elapsed*.022)+1)/2;
if(n.swimming){
const stroke=Math.sin(elapsed*.012);
ellipse(n.x,n.y+2,9,3,'#dff8f366');ellipse(n.x,n.y-2,5,2.5,shirt);
drawSunbatherHead(n.x,n.y-8,p.i,skin,'up');
characterLimb([[n.x-3,n.y-4],[n.x-8,n.y-3+stroke*4]],skin,2);
characterLimb([[n.x+3,n.y-4],[n.x+8,n.y-3-stroke*4]],skin,2);
ctx.strokeStyle='#dcf8ed';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(n.x,n.y+2,10,3,0,0,Math.PI);ctx.stroke();
return;
}
const rise=Math.min(1,elapsed/500),running=elapsed>=1400;
ctx.save();ctx.translate(n.x,n.y+5*(1-rise));ctx.scale(1,.6+.4*rise);
// Drive the gait from active reaction time, so dialogs freeze the animation.
const gait=running?Math.sin(elapsed*.025)*3:0;
for(const side of [-1,1])characterLimb([[side*2,-4],[side*3,-1],[side*2,2+side*gait]],skin,2.3);
drawSunbatherTorso(0,-16,shirt,skin);
drawSunbatherHead(0,-20,p.i,skin,running?'up':'down');
for(const side of [-1,1]){
const lift=elapsed<500?rise: .7+wave*.6;
characterLimb([[side*4,-14],[side*7,-12-lift*8],[side*6,-10-lift*15]],skin,2);
}
ctx.restore();
if(elapsed>=500&&elapsed<1400){ctx.fillStyle='#fff3cf';ctx.font='700 10px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText('!',n.x,n.y-33);}
}
// Lifeguards and approach reminders are session-only beach state.
const LIFEGUARD_LADDER_DURATION=1500;
const LIFEGUARD_SPACING=1280;
const BEACH_LIFEGUARDS=Array.from({length:WORLD.width/LIFEGUARD_SPACING},(_,i)=>{
const x=WORLD.left+LIFEGUARD_SPACING*(i+.5);
return {x,y:beachShoreY(x)+65};
});
const burnableLifeguardChairs=new Map(BEACH_LIFEGUARDS.map((station,i)=>[i,{...station,i,kind:'lifeguardChair',scale:1,burnAge:null,regrowAge:0}]));
const LIFEGUARD_BUILD_DURATION=20000,LIFEGUARD_JUMP_DURATION=800;
function lifeguardStation(i){
const station=BEACH_LIFEGUARDS[i];
return beachLifeguards[i].sandcastle?{x:station.x+48,y:station.y+4}:station;
}
function igniteLifeguardChair(chair){
const guard=beachLifeguards[chair.i],station=BEACH_LIFEGUARDS[chair.i];
const climbing=guard.phase==='ascending'||guard.phase==='descending';
const progress=Math.min(1,guard.elapsed/LIFEGUARD_LADDER_DURATION);
const from=climbing?lifeguardLadderPose(station,guard.phase==='descending'?progress:1-progress):{x:guard.x,y:guard.y-(guard.phase==='seated'?27:0)};
Object.assign(guard,from);guard.rebuild={elapsed:0,from};guard.phase='jumping';guard.elapsed=0;delete guard.sprayReaction;
}
function advanceLifeguardRebuild(guard,i,dt){
const r=guard.rebuild,station=BEACH_LIFEGUARDS[i],site={x:station.x+48,y:station.y+4};
const previousElapsed=r.elapsed;
r.elapsed+=dt;
if(previousElapsed<LIFEGUARD_JUMP_DURATION&&r.elapsed>=LIFEGUARD_JUMP_DURATION){
for(const p of beachSunbathers()){
// Compare the castle base with the reclining sunbather's visible bounds.
if(Math.abs(p.x-site.x)<29&&site.y>=p.y-17&&site.y<=p.y+11&&sunbatherReactions.get(p.i)?.kind!=='flee'){
sunbatherReactions.set(p.i,{kind:'flee',elapsed:0});
}
}
}
if(r.elapsed<LIFEGUARD_JUMP_DURATION){
const t=r.elapsed/LIFEGUARD_JUMP_DURATION;
guard.x=r.from.x+(site.x+24-r.from.x)*t;guard.y=r.from.y+(site.y-r.from.y)*t-Math.sin(t*Math.PI)*24;
guard.phase='jumping';
}else if(r.elapsed<LIFEGUARD_JUMP_DURATION+LIFEGUARD_BUILD_DURATION){
guard.phase='building';guard.x=site.x+24;guard.y=site.y;guard.facing='left';
}else{
guard.sandcastle=true;
const t=Math.min(1,(r.elapsed-LIFEGUARD_JUMP_DURATION-LIFEGUARD_BUILD_DURATION)/LIFEGUARD_LADDER_DURATION);
Object.assign(guard,lifeguardLadderPose(site,1-t));guard.phase='castleClimbing';
if(t===1){guard.x=site.x;guard.y=site.y;guard.phase='seated';guard.elapsed=0;guard.facing='up';delete guard.rebuild;}
}
}
let beachLifeguards=BEACH_LIFEGUARDS.map(station=>({...station,phase:'seated',elapsed:0,facing:'up',gait:0}));
let beachPassHintShown=false;
function resetBeachLifeguards(){
for(const chair of burnableLifeguardChairs.values()){chair.burnAge=null;chair.regrowAge=0;}
beachLifeguards=BEACH_LIFEGUARDS.map(station=>({...station,phase:'seated',elapsed:0,facing:'up',gait:0}));
beachPassHintShown=false;
}
function beachPassApproach(range=110){
if(state.beachPass||(!boating&&!swimming)||surfSession||beachTransfer)return false;
if(player.x<WORLD.left+10||player.x>WORLD.right-10)return false;
const distance=beachShoreY(player.x)-player.y;
return distance>=-8&&distance<=range;
}
function sprayBeachLifeguards(spray){
if(!boating||document.querySelector('dialog[open]'))return;
const targets=beachLifeguards.map((guard,i)=>{
const station=lifeguardStation(i),climbing=guard.phase==='descending'||guard.phase==='ascending';
const progress=Math.min(1,guard.elapsed/LIFEGUARD_LADDER_DURATION);
const pose=climbing?lifeguardLadderPose(station,guard.phase==='descending'?progress:1-progress):guard;
const lift=guard.phase==='seated'?27:climbing?station.y-pose.y:0;
return {guard,x:pose.x,y:climbing?station.y:guard.y,lift};
});
for(const drop of spray){
const start=drop.lifeguardCheckedAge??0,end=Math.min(drop.age,drop.life);
if(end<=start)continue;
const steps=Math.max(1,Math.ceil((end-start)/.01));
for(let step=0;step<=steps;step++){
const t=start+(end-start)*step/steps,x=drop.x+drop.vx*t,y=drop.y+drop.vy*t,z=Math.max(0,(drop.z||0)+drop.vz*t-drop.gravity*t*t/2);
for(const target of targets){
// Match the visible droplet to the elevated sprite. Real rooster tails peak below
// a seated guard's physical elevation, but still visibly cross their body.
const screenY=y-z,footY=target.y-target.lift,padding=Math.min(3,drop.size||1);
if(target.guard.rebuild||target.guard.sprayReaction||Math.abs(x-target.x)>6+padding||screenY<footY-27-padding||screenY>footY+padding)continue;
target.guard.sprayReaction={remaining:12000,vessel:activeVessel};
toast('You splashed a lifeguard! Watch your boat spray near the beach.');
}
}
drop.lifeguardCheckedAge=end;
}
}
function advanceBeachLifeguards(dt){
if(dt<=0||document.querySelector('dialog[open]'))return;
const approach=beachPassApproach();
if(approach&&!beachPassHintShown){
beachPassHintShown=true;
toast('Mainland Beach needs a beach pass! Buy one for 50 crystals in Fishing & travel.');
}else if(!beachPassApproach(220))beachPassHintShown=false;
const swimmer=approach&&swimming&&!boating;
const nearest=swimmer?BEACH_LIFEGUARDS.reduce((best,p,i)=>Math.abs(p.x-player.x)<Math.abs(BEACH_LIFEGUARDS[best].x-player.x)?i:best,0):-1;
for(let i=0;i<beachLifeguards.length;i++){
const guard=beachLifeguards[i],station=lifeguardStation(i);
if(guard.rebuild){advanceLifeguardRebuild(guard,i,dt);continue;}
if(guard.sprayReaction){
guard.sprayReaction.remaining-=dt;
const shoreDistance=beachShoreY(player.x)-player.y;
if(guard.sprayReaction.remaining<=0||!boating||activeVessel!==guard.sprayReaction.vessel||shoreDistance<0||shoreDistance>320||Math.abs(player.x-station.x)>1000)delete guard.sprayReaction;
}
const blast=lifeguardComplaining(i),alert=!!guard.sprayReaction||i===nearest||blast;
guard.warning=guard.sprayReaction?'spray':blast?'plane':'pass';
let step=170*dt/1000;
if(guard.phase==='running'||guard.phase==='returning'||guard.phase==='waving')step=lifeguardWindStep(guard,step,dt);
else guard.windLean=guard.windStrength=0;
guard.elapsed+=dt;
if(alert&&guard.phase==='seated'){guard.phase='descending';guard.elapsed=0;}
if(!alert&&(guard.phase==='running'||guard.phase==='waving')){guard.phase='returning';guard.elapsed=0;}
if(alert&&guard.phase==='returning'){guard.phase='running';guard.elapsed=0;}
if(guard.phase==='descending'){
if(guard.elapsed<LIFEGUARD_LADDER_DURATION)continue;
Object.assign(guard,lifeguardLadderPose(station,1));
guard.phase=alert?'running':'returning';guard.elapsed=0;continue;
}
if(guard.phase==='running'||guard.phase==='returning'){
const shoreX=Math.max(WORLD.left+12,Math.min(WORLD.right-12,player.x+(guard.warning==='plane'?6:24)));
const target=guard.phase==='running'?{x:shoreX,y:beachShoreY(shoreX)+12}:lifeguardLadderPose(station,1);
const dx=target.x-guard.x,dy=target.y-guard.y,distance=Math.hypot(dx,dy);
if(distance>.1)guard.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
// Legs keep pumping in a headwind even when the guard barely moves.
guard.gait+=Math.min(distance,Math.max(Math.abs(step),170*dt/1000*.7*(guard.windStrength||0)));
if(distance<=step){guard.x=target.x;guard.y=target.y;guard.phase=alert?'waving':'ascending';guard.elapsed=0;if(alert)guard.facing='up';
if(alert&&blast&&!beachGust.complaint.told){beachGust.complaint.told=true;toast('The lifeguard is yelling: "Stop blasting sand at my beach!"');}}
else{guard.x+=dx/distance*step;guard.y+=dy/distance*step;
// Follow the sand along the entire uneven shoreline.
guard.y=Math.max(guard.y,beachShoreY(guard.x)+6);}
}else if(guard.phase==='waving'&&Math.abs(guard.x-player.x)>48){guard.phase='running';guard.elapsed=0;}
else if(guard.phase==='ascending'&&guard.elapsed>=LIFEGUARD_LADDER_DURATION){guard.x=station.x;guard.y=station.y;guard.phase='seated';guard.elapsed=0;guard.facing='up';}
}
}
function drawLifeguardSandcastle(site,progress){
if(progress<=0)return;
const {x,y}=site,h=27*progress;
ellipse(x+3,y+3,25,6,'#ac8e5e55');
// Excavation pit and a growing packed-sand lookout tower.
ellipse(x+32,y+5,8,3,'#ad8b59');ellipse(x+32,y+4,5,1.5,'#907345');
polygon([[x-22,y],[x-15,y-h*.65],[x+14,y-h*.65],[x+22,y]],'#d3b476');
rect(x-12,y-h,24,h,'#e3c58b');rect(x+7,y-h,5,h,'#c4a16b');rect(x-12,y-h,24,2,'#f4dda7');
if(progress>.45){
for(const dx of [-12,-3,6])rect(x+dx,y-h-4,6,5,'#edd29a');
rect(x-3,y-7,6,7,'#aa8456');ellipse(x,y-7,3,2,'#aa8456');
}
// Packed sand steps support the existing return-and-climb behavior.
for(let j=0;j<5;j++){
const stepH=h*(1-j/5),sx=x+10+j*2.5;
rect(sx,y-stepH,4,stepH,'#d8b97f');rect(sx,y-stepH,4,1,'#f4dda7');
}
if(progress>.8){rect(x-9,y-h-9,1,9,'#987348');polygon([[x-8,y-h-9],[x,y-h-6],[x-8,y-h-3]],'#d95449');}
}
function drawRebuildingLifeguard(guard,site,skin){
const r=guard.rebuild;
if(guard.phase==='castleClimbing'){
const t=Math.min(1,(r.elapsed-LIFEGUARD_JUMP_DURATION-LIFEGUARD_BUILD_DURATION)/LIFEGUARD_LADDER_DURATION);
drawClimbingLifeguard(site,1-t,skin);return;
}
if(guard.phase==='jumping'){
drawLifeguardSprite(guard.x,guard.y,skin,'right',0,true,false,{shirt:'#f7edce',trousers:'#c94d43',hat:'#d94f43',pose:'jump'});return;
}
drawDiggingLifeguard(guard.x,guard.y,skin,r.elapsed-LIFEGUARD_JUMP_DURATION,
Math.min(1,(r.elapsed-LIFEGUARD_JUMP_DURATION)/LIFEGUARD_BUILD_DURATION));
}
function lifeguardDigPose(elapsed){
// Hip, forward torso lean, rear-hand offset from shoulder, and shaft angle.
// Both hands stay in front of the chest as the legs drive the loaded blade up.
const keys=[
[0,0,-10,.28,-5,3,-1.12],
[.2,-1,-9,.48,-5,4,-1.17],
[.34,-2,-7,.68,-4,5,-1.12],
[.49,-1,-8,.55,-3,5,-.78],
[.67,0,-11,.22,-3,3,-.22],
[.8,-1,-11,.32,-6,2,.34],
[.9,0,-10,.23,-4,3,-.35],
[1,0,-10,.28,-5,3,-1.12]
];
const t=((Math.max(0,elapsed)%2600)/2600),index=keys.findIndex((k,i)=>i<keys.length-1&&t>=k[0]&&t<keys[i+1][0]);
const a=keys[Math.max(0,index)],b=keys[Math.max(0,index)+1],u=(t-a[0])/(b[0]-a[0]),ease=u*u*(3-2*u);
const v=a.map((value,i)=>value+(b[i]-value)*ease);
const hip=[v[1],v[2]],shoulder=[hip[0]-9*Math.sin(v[3]),hip[1]-9*Math.cos(v[3])];
const upper=[shoulder[0]+v[4],shoulder[1]+v[5]],angle=v[6];
const grip=d=>[upper[0]-d*Math.cos(angle),upper[1]-d*Math.sin(angle)];
return {t,hip,shoulder,angle,upper,lower:grip(8),blade:grip(16),top:grip(-1.5)};
}
function lifeguardDigJoint(start,end,length,bend){
const dx=end[0]-start[0],dy=end[1]-start[1],distance=Math.max(.001,Math.hypot(dx,dy));
const height=Math.sqrt(Math.max(0,length*length-distance*distance/4));
return [(start[0]+end[0])/2-dy/distance*height*bend,(start[1]+end[1])/2+dx/distance*height*bend];
}
function drawDiggingLifeguard(x,y,skin,elapsed,progress){
const p=lifeguardDigPose(elapsed),{hip,shoulder,blade,angle,upper,lower,top}=p;
const facing=-1;
ctx.save();ctx.translate(x,y);ctx.lineCap='round';ctx.lineJoin='round';
ellipse(0,2,10,2.3,'#a48e6344');
// Staggered feet hold their ground as the knees flex and the pelvis shifts.
for(const [foot,offset] of [[[-6,0],-1],[[7,1],1]]){
const root=[hip[0]+offset,hip[1]],knee=lifeguardDigJoint(root,foot,7,1);
characterLimb([root,knee,foot],offset<0?'#bb8e68':skin,2.8);
characterLimb([[foot[0]-1.5,foot[1]],[foot[0]+1.5,foot[1]],[foot[0]+facing*3,foot[1]]],'#775342',2.3);
}
// Far arm is behind the torso; hands grip different points on one rigid shaft.
const farShoulder=[shoulder[0]-facing,shoulder[1]+1];
characterLimb([farShoulder,lifeguardDigJoint(farShoulder,upper,6,-1),upper],'#bc9069',2.4);
polygon([[shoulder[0]-3,shoulder[1]-1],[shoulder[0]+3,shoulder[1]+1],[hip[0]+4,hip[1]],[hip[0]-3,hip[1]]],'#f7edce');
characterLimb([[shoulder[0]+facing,shoulder[1]+1],[hip[0]+facing,hip[1]-3]],'#c9473d',1.5);
characterLimb([[hip[0]-2,hip[1]],[hip[0]+3,hip[1]+1]],'#c94d43',4);
// The head follows the forward lean while the gaze stays on the shovel.
const lean=Math.atan2(shoulder[0]-hip[0],hip[1]-shoulder[1]);
ctx.save();ctx.translate(shoulder[0],shoulder[1]-4);ctx.rotate(lean*.5);
characterEllipse(0,-2.5,3.3,3.8,skin);characterRect(-2*facing-1,-6,2,5,'#775342');
characterEllipse(3*facing,-2,1.1,1.3,skin);characterRect(3*facing-1,-4,2,2,'#36535b');
characterRect(-4,-7,8,2.5,'#d94f43');characterRect(facing-4,-5,8,1,'#fff1ce');ctx.restore();
characterLimb([top,blade],'#85613f',1.6);
// Blade rotation follows the shaft, including the loaded scoop before release.
ctx.save();ctx.translate(...blade);ctx.rotate(angle+Math.PI/2);
polygon([[-3,-2],[3,-2],[3,3],[0,5],[-3,3]],'#a8b7b0');
characterLimb([[0,-1],[0,3]],'#d9e2d6',.7);
if(p.t>=.34&&p.t<.8)ellipse(0,1,2.8,1.7,'#e8cc91');ctx.restore();
const nearShoulder=[shoulder[0]+2*facing,shoulder[1]+2];
characterLimb([nearShoulder,lifeguardDigJoint(nearShoulder,lower,7,-1),lower],skin,2.5);
characterEllipse(...upper,1.3,1.3,skin);characterEllipse(...lower,1.4,1.4,skin);
// Sand leaves the scoop once per cycle and falls onto the current castle height.
if(p.t>=.8){
const flight=(p.t-.8)/.2,release=lifeguardDigPose(.8*2600).blade;
for(let j=0;j<5;j++){
const endY=-27*progress+3+j*.6;
const sx=release[0]+(-24-12*(j/5)-release[0])*flight,sy=release[1]+(endY-release[1])*flight-Math.sin(flight*Math.PI)*9;
ellipse(sx,sy,1.1, .8,'#e8cc91');
}
}
ctx.restore();
}

function drawLifeguardChair(station){
const {x,y}=station;
ellipse(x+3,y+3,17,4,'#a48e6344');
// Tall white timber legs, red elevated seat, ladder and striped sunshade.
for(const side of [-1,1]){
polygon([[x+side*7,y-29],[x+side*10,y],[x+side*7,y],[x+side*4,y-29]],'#f5edda');
}
rect(x-9,y-28,18,3,'#b5453d');rect(x-9,y-43,3,16,'#fff6df');rect(x+6,y-43,3,16,'#fff6df');
rect(x-8,y-44,16,3,'#c94d43');
ctx.strokeStyle='#e9dec5';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+8,y-26);ctx.lineTo(x+18,y);ctx.moveTo(x+13,y-26);ctx.lineTo(x+23,y);
for(let j=0;j<4;j++){const t=j/4;ctx.moveTo(x+8+t*10,y-26+t*26);ctx.lineTo(x+13+t*10,y-26+t*26);}ctx.stroke();
rect(x-1,y-62,2,19,'#a08053');
polygon([[x-23,y-57],[x,y-66],[x+23,y-57]],'#f8efdc');
polygon([[x-13,y-57],[x,y-66],[x+3,y-57]],'#d95449');
rect(x-8,y-22,16,10,'#fff5da');rect(x-1,y-21,3,8,'#c94d43');rect(x-4,y-18,9,3,'#c94d43');
}
function lifeguardLadderPose(station,progress){
const t=Math.max(0,Math.min(1,progress));
// Turn out of the seat, grip the top rails, then descend to the ladder foot.
if(t<.2)return {x:station.x+10.5*t/.2,y:station.y-27+t/.2};
if(t<.9){const down=(t-.2)/.7;return {x:station.x+10.5+10*down,y:station.y-26+26*down};}
return {x:station.x+20.5+3.5*(t-.9)/.1,y:station.y};
}
function drawLifeguardSprite(x,y,skin,facing,gait=0,waving=false,seated=false,uniform=null){
if(uniform?.pose==='parachute'||uniform?.work!=null){drawRepairSprite(x,y,skin,facing,uniform);return;}
if(uniform?.pose==='windsurf'&&uniform.rig){drawWindsurfRider(uniform.rig,uniform.clock,null,{...uniform,skin,hair:'#775342'});return;}
const sideView=facing==='left'||facing==='right',back=facing==='up',side=facing==='left'?-1:1;
const airborne=uniform?.pose==='jump',sailing=uniform?.pose==='windsurf';
const stride=Math.sin(gait*.34),bob=Math.abs(Math.sin(gait*.34))*1;
ctx.save();ctx.translate(x,y-bob);ctx.lineCap='round';ctx.lineJoin='round';
const limb=(points,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.stroke();};
// The far limbs sit behind a narrower profile torso; front/back feet alternate in depth.
for(const leg of [-1,1]){
const offset=stride*leg;
if(airborne)limb([[leg*2,-8],[leg*4,-4],[leg*3,-1]],uniform.trousers,2.6);
else if(sailing)limb([[0,-8],[leg*4,-5],[leg*6,-1]],uniform.trousers,2.6);
else if(sideView)limb([[0,-8],[offset*3,-4],[offset*5,-1]],uniform?.trousers||skin,2.6);
else limb([[leg*2,-8],[leg*2+offset,-4-offset],[leg*2,-offset*2]],uniform?.trousers||skin,2.6);
characterRect((airborne?leg*3:sailing?leg*6:sideView?offset*5:leg*2)-1.8,-1-(sideView?0:offset*2),3.5,2,uniform?'#293e43':'#775342');
}
if(sideView&&!airborne&&!sailing)limb([[0,-16],[-stride*4,-12],[-stride*6,-9]],skin,2.3);
characterRect(sideView?-3:-4,-18,sideView?6:8,9,uniform?.shirt||'#f7edce');characterRect(sideView?-3:-4,-10,sideView?6:8,4,uniform?.trousers||'#c94d43');
if(uniform){for(const stripe of [-2,2])characterRect(stripe,-17,1,7,'#fff3a2');}
else if(!sideView){characterRect(-1,-17,2,6,'#c9473d');characterRect(-3,-15,6,2,'#c9473d');}
characterEllipse(0,-21,3.4,3.8,skin);characterEllipse(-.8,-21.5,1.6,2,'#ffffff20');
if(back){characterRect(-3,-24,6,4,'#775342');characterRect(-3,-20,6,1,'#775342');}
else if(sideView){characterRect(side>0?-3:1,-24,2,5,'#775342');characterRect(side*3-(side<0?2:0),-22,2,3,skin);characterRect(side>0?1:-3,-23,2,2,'#36535b');}
else characterRect(-2,-22,5,2,'#36535b');
characterRect(-4,-26,8,3,uniform?.hat||'#d94f43');characterRect(sideView?(side<0?-6:-3):-5,-24,sideView?9:10,1,uniform?.hat||'#fff1ce');
if(airborne){
for(const arm of [-1,1])limb([[arm*3,-16],[arm*5,-22],[arm*4,-28]],skin,2.4);
}else if(sailing){
for(const arm of [-1,1])limb([[0,-16],[side*4,-19+arm*2],[side*8,-19+arm*2]],skin,2.4);
}else if(sideView)limb([[side,-16],[stride*4,-12],[stride*6,-9]],skin,2.5);
else for(const arm of [-1,1]){
const wave=waving?Math.sin(gait*.014+arm*.8):0;
limb([[arm*4,-16],[arm*(waving?6.5:5),waving?-21-wave*1.5:-12+stride*arm*2],[arm*(waving?7.5+wave:5),waving?-25-wave*2:seated?-10:-9+stride*arm*3]],skin,2.5);
}
ctx.restore();
}
function drawClimbingLifeguard(station,progress,skin){
const p=lifeguardLadderPose(station,progress),cycle=Math.sin(progress*Math.PI*10),crouch=2+Math.abs(cycle)*2;
ctx.save();ctx.translate(p.x,p.y);ctx.lineCap='round';ctx.lineJoin='round';
// Face into the ladder: hands grip opposite rails while knees tuck onto alternate rungs.
const limb=(points)=>{ctx.strokeStyle=skin;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.stroke();};
for(const side of [-1,1]){
const step=cycle*side;
limb([[side*2,-8-crouch],[side*4-2,-5-crouch+step*2],[side*2-3,-1-crouch+step*3]]);
}
polygon([[-4,-18-crouch],[2,-19-crouch],[5,-9-crouch],[-2,-8-crouch]],'#f7edce');
characterRect(-2,-11-crouch,7,4,'#c94d43');characterRect(-1,-18-crouch,2,6,'#c9473d');characterRect(-3,-16-crouch,6,2,'#c9473d');
characterRect(-6,-25-crouch,6,6,skin);characterRect(-6,-25-crouch,3,5,'#775342');characterRect(-7,-27-crouch,8,3,'#d94f43');characterRect(-8,-25-crouch,9,1,'#fff1ce');
for(const side of [-1,1]){
const reach=cycle*side*3;
limb([[side*3-1,-17-crouch],[side*5-4,-20-crouch+reach],[side*3-5,-23-crouch+reach]]);
characterRect(side*3-6,-24-crouch+reach,3,2,skin);
}
ctx.restore();
}
function drawBeachLifeguards(atDepth=drawImmediately){
for(let i=0;i<beachLifeguards.length;i++){
const guard=beachLifeguards[i],station=BEACH_LIFEGUARDS[i];
if(Math.max(guard.x,station.x)<camera.x-60||Math.min(guard.x,station.x)>camera.x+WORLD.viewWidth+60)continue;
const chair=burnableLifeguardChairs.get(i);
atDepth(station.y,()=>{if(!drawBurningScenery(chair))drawLifeguardChair(station);});
const skin=['#efc897','#c9916c','#b98261'][i%3];
if(guard.rebuild||guard.sandcastle){
const site={x:station.x+48,y:station.y+4},build=guard.rebuild?Math.max(0,Math.min(1,(guard.rebuild.elapsed-LIFEGUARD_JUMP_DURATION)/LIFEGUARD_BUILD_DURATION)):1;
atDepth(site.y,()=>drawLifeguardSandcastle(site,build));
if(guard.rebuild){atDepth(site.y,()=>drawRebuildingLifeguard(guard,site,skin));continue;}
}
const seatStation=lifeguardStation(i);
if(guard.phase==='descending'||guard.phase==='ascending'){
const t=Math.min(1,guard.elapsed/LIFEGUARD_LADDER_DURATION);
atDepth(seatStation.y,()=>drawClimbingLifeguard(seatStation,guard.phase==='descending'?t:1-t,skin));continue;
}
const seated=guard.phase==='seated',x=guard.x,y=guard.y-(seated?27:0);
atDepth(guard.y,()=>{
if(!seated)ellipse(x,y+2,6,2,'#a48e6344');
const walking=guard.phase==='running'||guard.phase==='returning',waving=guard.phase==='waving';
// Lean into any propwash, pivoting on the feet.
ctx.save();if(!seated&&guard.windLean){ctx.translate(x,y);ctx.rotate(guard.windLean);ctx.translate(-x,-y);}
drawLifeguardSprite(x,y,skin,waving?'up':guard.facing,walking?guard.gait:waving?guard.elapsed:0,waving,seated);
ctx.restore();
});
}
}
function drawBeachDiscoveries(atDepth=drawImmediately){
for(const [index,b] of BEACH_DISCOVERIES.entries()){
const {x,y}=b;if(x<camera.x-95||x>camera.x+WORLD.viewWidth+95)continue;
ellipse(x+3,y+3,48,9,'#bd9f69');rect(x-6,y,12,32,'#f6e5b8');
ctx.textAlign='center';ctx.font='700 7px "Barlow Condensed",sans-serif';ctx.fillStyle='#365d53';ctx.fillText(b.name.toUpperCase(),x,y-59);
ctx.font='600 6px "Barlow Condensed",sans-serif';ctx.fillText('DISCOVERIES · +50 ENERGY',x,y+13);
if(nearbyBeachDiscovery()===index){rect(x-48,y+19,96,12,'#fff3cf');ctx.fillStyle='#365d53';ctx.font='700 7px "Barlow Condensed",sans-serif';ctx.fillText('E · VISIT',x,y+28);}
atDepth(y,()=>drawBeachBuilding(b,index));
}
}
// Hip roof with raised seams, a lit ridge and a shadow under the eaves.
function drawHipRoof(x,y,w,color){
ctx.save();ctx.translate(x,y);
const ridge=w-9;
rect(-w+6,0,w*2-12,5,'#54363250');
polygon([[-w,0],[-ridge,-15],[ridge,-15],[w,0]],color);
polygon([[-w,0],[-ridge,-15],[-ridge+7,-15],[-ridge,0]],'#fff1ad44');
polygon([[w,0],[ridge,-15],[ridge-8,-15],[ridge-2,0]],'#23384555');
const seams=Math.floor((ridge-7)/7);
for(let i=-seams;i<=seams;i++){
const u=i*7,v=u*(w-6)/(ridge-7);
polygon([[u,-14],[u+1,-14],[v+1,0],[v,0]],'#fff2c64a');
polygon([[u+1,-14],[u+2,-14],[v+2,0],[v+1,0]],'#321f282e');
}
rect(-ridge,-15,2*ridge,1,'#fff2bc88');
rect(-w,-1,2*w,3,'#543e37');rect(-w,-1,2*w,1,'#ffdb96');
ctx.restore();
}
function drawStripedAwning(x,y,count,color){
for(let i=0;i<count;i++){
const left=x+(i-count/2)*9,c=i%2?'#fff0cb':color;
rect(left,y,9,6,c);characterEllipse(left+4.5,y+5,4.5,2.5,c);
rect(left,y+3,9,1,'#78383840');
}
}
// Baja and Redline share two kinds of roadside buildings at different scales.
function drawRoadsideBuilding(x,y,w,school){
ctx.save();ctx.translate(x,y);
rect(-w,-23,2*w,24,'#945632');rect(-w+2,-22,2*w-4,20,school?'#ffe0a2':'#eda966');
rect(w-5,-21,4,20,'#91473460');
drawHipRoof(0,-22,w+6,school?'#307e79':'#c74c31');
if(school){
for(const side of [-1,1])drawPane((w-7)*side-3,-15,6,8);
rect(-6,-17,12,17,'#663d30');rect(-5,-16,10,16,'#327074');
rect(-4,-15,8,5,'#8bd2cf');rect(2,-8,2,2,'#ffd363');
}else{
// Roll-up garage door and a checkered band over the service bay.
rect(-11,-17,22,18,'#4a3430');rect(-9,-15,18,15,'#283943');
for(let dy=0;dy<3;dy++)rect(-9,-15+2*dy,18,1,'#a3b4aa');
for(let i=0;i<12;i++)for(let j=0;j<2;j++)rect(3*i-18,3*j-19,3,3,(i+j)%2?'#333540':'#ffeecc');
for(const side of [-1,1]){
ellipse((w-6)*side,-5,4,5,'#37343a');
ellipse((w-6)*side,-5,2.5,3,'#a89778');
ellipse((w-6)*side,-5,1,1.6,'#463934');
}
}
rect(-9,0,18,2,'#b97847');rect(-9,0,18,1,'#ffdf9a');
ctx.restore();
}
function drawGlassDoors(x,y){
rect(x-10,y-24,20,24,'#473d37');
for(const dx of [-9,0]){
rect(x+dx,y-23,9,23,'#356371');rect(x+dx+1,y-22,7,14,'#61aab8');
polygon([[x+dx+1,y-22],[x+dx+8,y-22],[x+dx+1,y-13]],'#abdfda');
rect(x+dx+1,y-6,7,4,'#264854');rect(x+dx+(dx?7:1),y-12,1,5,'#ffd87f');
}
rect(x-13,y-1,26,3,'#9f7655');rect(x-13,y-1,26,1,'#ffedbc');
}
function drawBeachBuilding(b,index){
const {x,y,color}=b;
ctx.save();ctx.translate(x,y);
rect(-43,-36,86,37,'#916447');rect(-41,-35,82,33,'#f6dc9f');
for(let i=-32;i<0;i+=5)rect(-41,i,82,1,'#b2734330');
rect(35,-35,6,34,'#66412e42');rect(-41,-4,82,3,'#c89360');
drawHipRoof(0,-36,48,color);
if(index!==1)drawGlassDoors(0,0);
if(index===0){
for(const side of [-1,1]){
drawPane(side*18-4,-24,8,14);
const x=side*31;
rect(x-4,-30,9,28,'#b38152');rect(x-4,-30,7,28,'#fff2c9');
rect(x-2,-26,1,22,'#e9cb8d');
for(const y of [-32,-5]){rect(x-6,y,13,4,'#bf8d54');rect(x-6,y,13,2,'#fff6d3');}
}
// A gilded model under sail on a navy pediment.
polygon([[-23,-32],[0,-53],[23,-32]],'#ffdc95');
polygon([[-19,-33],[0,-50],[19,-33]],'#284b60');
rect(0,-47,1,11,'#ffcf73');
polygon([[-1,-46],[-9,-39],[-1,-39]],'#fff6da');
polygon([[2,-44],[8,-39],[2,-39]],'#efa445');
polygon([[-11,-38],[11,-38],[7,-35],[-7,-35]],'#ec8c46');
rect(-22,-33,44,2,'#f4c275');
}else if(index===1){
rect(-31,-27,62,20,'#a6613f');rect(-29,-26,58,16,'#325961');
rect(-28,-24,56,4,'#264551');rect(-2,-26,3,16,'#203b45');
drawStripedAwning(0,-35,10,'#e8603d');
for(const dx of [-39,32]){
rect(dx,-26,7,20,'#b45b37');rect(dx+1,-25,4,18,'#e39750');
}
rect(-35,-10,70,6,'#965033');rect(-35,-10,70,2,'#ffcc71');
for(const dx of [-24,-9]){
rect(dx,-14,12,4,'#e49647');rect(dx,-15,12,2,'#9cc647');rect(dx,-17,12,2,'#803f28');
ellipse(dx+6,-18,6,2.5,'#ffbb55');rect(dx+4,-20,2,1,'#fff09f');
}
for(const dx of [9,19]){
rect(dx+4,-24,1,8,'#ffe5aa');rect(dx,-19,7,9,dx===9?'#f96a4b':'#4bbbad');
rect(dx-1,-20,9,2,'#fff2ce');rect(dx+1,-17,1,5,'#fff5cd88');
}
}else{
for(const side of [-1,1]){
ctx.save();ctx.translate(25*side,-17);ctx.scale(-side,1);
ellipse(0,0,12,12,'#a46438');ellipse(0,-1,11,11,'#ffd077');
ellipse(0,-1,9.5,9.5,'#245a72');ellipse(0,-2,8.5,7.5,'#3aa3b6');
polygon([[-7,-6],[-4,-9],[3,-9],[-6,-3]],'#b7f4e588');
polygon([[-3,0],[-7,-3],[-7,3]],'#f88d37');ellipse(1,0,5,3,'#ffad3d');
rect(0,-2,1.5,5,'#fff0b7');ellipse(4,-1,.85,.85,'#413530');
for(const [x,y] of [[6,-4],[4,-6],[-4,5]])ellipse(x,y,1,1,'#cdf7e5');
ctx.restore();
}
}
ctx.restore();
}
// Compare the same small patch of the explorer before and after foreground
// sprites paint. This follows gaps in foliage and moving sprites without
// separate collision shapes for every roof, sign and tree.
let explorerProbe,lastExplorerCheck;
function sampleExplorer({x,y},column){
const m=ctx.getTransform();
if(!m)return;
if(!explorerProbe){
const patch=document.createElement('canvas');
patch.width=10;patch.height=7;
explorerProbe=patch.getContext('2d',{willReadFrequently:true});
}
explorerProbe.drawImage(canvas,m.a*(x-4)+m.e,m.d*(y-4)+m.f,8*m.a,12*m.d,column,0,5,7);
return explorerProbe;
}
function explorerCovered(probe){
const pixels=probe.getImageData(0,0,10,7).data;
let changed=0;
for(let row=0;row<7;row++)for(let col=0;col<5;col++){
const k=4*(10*row+col);
const delta=Math.abs(pixels[k]-pixels[k+20])+Math.abs(pixels[k+1]-pixels[k+21])+Math.abs(pixels[k+2]-pixels[k+22]);
if(delta>60)changed++;
}
return changed>=18;
}
function drawExplorerPointer(x,y){
ctx.save();ctx.translate(x,y-9+1.3*Math.sin(frame*.09));
polygon([[-6,-8],[6,-8],[0,1]],'#253b47');
polygon([[-4,-7],[4,-7],[0,-1]],'#ffce41');
ctx.restore();
}
function groundLayer(){
const sprites=[];
const atDepth=(y,paint,explorer=null)=>sprites.push({y,paint,explorer});
function paint(){
sprites.sort((a,b)=>a.y-b.y);
let head,probe,covered=false;
for(const sprite of sprites){
sprite.paint();
if(sprite.explorer&&sprite!==sprites.at(-1)){
head=sprite.explorer;
// Reuse a nearby result briefly to avoid a canvas readback every frame.
const last=lastExplorerCheck;
if(last&&frame>=last.frame&&frame-last.frame<4&&Math.hypot(head.x-last.x,head.y-last.y)<3){
covered=last.covered;
}else probe=sampleExplorer(head,0);
}
}
if(probe){
sampleExplorer(head,5);
covered=explorerCovered(probe);
lastExplorerCheck={...head,frame,covered};
}
if(covered)drawExplorerPointer(head.x,head.y);
}
return {atDepth,paint};
}
function addWalkers(atDepth){
atDepth(petDragonPosition.y,drawPetDragon);
atDepth(player.y,()=>{drawWalkingExplorer();drawGoggleToss();drawPlayerHairEffect();},{x:player.x,y:player.y-16});
}
function drawMainlandBeach(walking=false){
if(!islandInView(mainlandBeach))return;
polygon(beachPoly,'#d8bd83',5);polygon(beachPoly,'#ead6a1');
drawBeachShoreWash();
rect(WORLD.left,WORLD.height-18,WORLD.width,18,'#dfc58d');
// Paint flat ground first. Sort upright sprites by feet or base, never by head height.
const {atDepth,paint}=groundLayer();
for(const p of beachSunbathers()){
const {i,x,y}=p;if(x<camera.x-50||x>camera.x+WORLD.viewWidth+50)continue;
const color=['#d58f80','#85adb8','#a7b87c','#d8b96e'][i%4],skin=['#f0c896','#d6a174','#b98261'][i%3];
drawSunbatherTowel(x,y,color);
if(!beachGust.people.has('sun'+i)){
const reaction=sunbatherReactions.get(i);
const feet=reaction?.kind==='flee'?fleeingSunbatherPose(p,reaction.elapsed).y:y+2;
const paint=()=>drawSunbather(p,skin,i%2?'#698f9c':'#cb8d71');
if(reaction)atDepth(feet,paint);else paint(); // Walkers hop over reclining sunbathers.
}
atDepth(y,()=>beachUmbrella(x+29,y-7,color));
}
VOLLEYBALL_COURTS.forEach(({x,y,w},index)=>{if(x+w+6>=camera.x&&x-25<=camera.x+WORLD.viewWidth)drawBeachVolleyball(x,y,index,atDepth);});
for(let i=0;i<6;i++){
if(frisbeeGame?.hostIndex===i)continue;
const p=frisbeeHost(i);if(p.x<camera.x-20||p.x>camera.x+WORLD.viewWidth+20||beachGust.people.has('walk'+i))continue;
atDepth(p.y,()=>drawStrollingVisitor(p));
if(p.color){
if(nearbyFrisbeeHost()===i){ctx.fillStyle='#765735';ctx.font='700 7px "Barlow Condensed",sans-serif';ctx.textAlign='center';ctx.fillText('X · PLAY FRISBEE',p.x,p.y-27);}
}
}
drawBeachGustPeople(atDepth);drawBeachLifeguards(atDepth);drawBeachDiscoveries(atDepth);
atDepth(SURF_SHACK.y+3,drawSurfShack);
ctx.textAlign='center';ctx.font='700 8px "Barlow Condensed",sans-serif';ctx.fillStyle='#856742';
for(const x of [320,SURF_SHACK.x,2050,2920]){
if(x<camera.x-100||x>camera.x+WORLD.viewWidth+100)continue;
ctx.fillText(x===SURF_SHACK.x&&nearSurfShack()?'E · GO SURFING':'MAINLAND BEACH',x,beachShoreY(x)+14);
}
if(walking){
drawVolleySprayReactions(atDepth);
addWalkers(atDepth);
}
paint();
}
// A seamless patch of light and shade. Integer cycles across both axes let
// the warped bands meet at the tile edges, even west of the world origin.
let oceanPattern;
function createOceanPattern(){
const size=384,pixels=ctx.createImageData(size,size);
if(!pixels)return null;
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
const u=x*Math.PI*2/size,v=y*Math.PI*2/size;
const bend=Math.sin(u*3+v*2)+.5*Math.sin(u*7-v*4)+.23*Math.sin(u*13+v*9);
const pool=Math.sin(u*2+v+bend)+Math.cos(u-v*3+bend);
const swell=Math.sin(u*9+v*2+bend*3)+Math.cos(u*17-v*3+bend*4);
const chop=Math.sin(u*37+v*5+bend*7)+Math.cos(u*51-v*11+bend*9);
const light=Math.round(pool*1.7+swell+chop*.7),i=(y*size+x)*4;
pixels.data[i]=91+light*3;pixels.data[i+1]=181+light*2;pixels.data[i+2]=191+light;
pixels.data[i+3]=255;
}
const tile=document.createElement('canvas');
tile.width=tile.height=size;tile.getContext('2d').putImageData(pixels,0,0);
return ctx.createPattern(tile,'repeat');
}
function drawOceanDepth(){
// Fade into deep water over 160 world pixels at each fishing boundary.
const {west,east}=DEEP_WATER;
const gradient=ctx.createLinearGradient(WORLD.left,0,WORLD.right,0);
if(!gradient?.addColorStop)return;
for(const [x,alpha] of [[WORLD.left,.34],[west-160,.34],[west,0],[east,0],[east+160,.34],[WORLD.right,.34]])gradient.addColorStop((x-WORLD.left)/WORLD.width,`rgba(25,83,119,${alpha})`);
ctx.fillStyle=gradient;ctx.fillRect(camera.x,camera.y,WORLD.viewWidth,WORLD.viewHeight);
}
function drawIslandShallows(){
// Stroke all visible coasts together so narrow channels get one tint per band.
const widths=[90,66,46,30,18];
ctx.beginPath();
islandPolys.forEach((poly,i)=>{
const l=allIslands[i];
if(l.mainland||!islandInView(l,widths[0]/2))return;
ctx.moveTo(poly[0][0],poly[0][1]+4);
for(let j=1;j<poly.length;j++)ctx.lineTo(poly[j][0],poly[j][1]+4);
ctx.closePath();
});
ctx.lineJoin='round';ctx.strokeStyle='#a3f3cd29';
for(const width of widths){
ctx.lineWidth=width;ctx.stroke();
}
}
function drawWindRipples(time){
const wind=SAILING_WIND;
// Use fixed world cells with independent phases. Each crest fades out before
// restarting upwind. Include neighbouring cells for crests drifting into view.
const spacing=25,margin=45;
for(let row=Math.floor((camera.y-margin)/spacing);row*spacing<camera.y+WORLD.viewHeight+margin;row++){
for(let col=Math.floor((camera.x-margin)/spacing);col*spacing<camera.x+WORLD.viewWidth+margin;col++){
const seed=row*397+col,grain=surfFoamNoise(seed),size=surfFoamNoise(seed+137);
const phase=(time*(.24+.15*grain)+surfFoamNoise(seed+71))%1;
const fade=Math.sin(phase*Math.PI),travel=(phase-.5)*42;
if(fade<.12)continue;
const x=(col+grain)*spacing+wind.x*travel,y=(row+surfFoamNoise(seed-39))*spacing+wind.y*travel;
const length=(3+size*size*13)*fade,light=fade*fade*(.15+.29*size);
const bend=Math.sin(phase*2*Math.PI+grain*10)*2;
ctx.save();ctx.translate(x,y);ctx.rotate(wind.heading-Math.PI/2+grain*.75-.14);
ctx.globalAlpha=light*.6;
ctx.fillStyle='#196e87';ctx.beginPath();ctx.moveTo(-length,1);
ctx.bezierCurveTo(-length*.35,-4,0,bend,length,0);
ctx.quadraticCurveTo(-length*.25,4,-length,1);ctx.fill();
ctx.globalAlpha=light;ctx.fillStyle='#dbfff4';ctx.beginPath();ctx.moveTo(-length,1);
ctx.bezierCurveTo(-length*.4,-5,1,bend,length*.8,-.5);
ctx.bezierCurveTo(-1,bend+1,-length*.2,-2,-length,1);ctx.fill();
if(size>.55){
ctx.fillRect(-length*.65,-4,length*.36,.8);
ctx.fillRect(length*.3,3+bend,length*.4,1);
ctx.fillRect(length*.82,2+bend,1.4,.8);
}
ctx.restore();
if(grain>.82){
const flash=Math.pow(fade,18),radius=(1+size*2)*flash;
ctx.globalAlpha=flash*.84;ctx.fillStyle='#fffedf';
ctx.fillRect(x-radius,y-1,radius*2,1);
ctx.fillRect(x-.55,y-.5-radius*.65,1.1,radius*1.3);
ctx.fillRect(x+3,y-2.5,1.2,.8);
}
}
}
}
function drawOceanSurface(){
if(oceanPattern===undefined)oceanPattern=createOceanPattern();
const time=frame/60;
ctx.save();
// Define the viewport before turning the repeating texture into the wind.
ctx.beginPath();ctx.rect(camera.x,camera.y,WORLD.viewWidth,WORLD.viewHeight);
ctx.translate(SAILING_WIND.x*time*5,SAILING_WIND.y*time*5);
ctx.rotate(SAILING_WIND.heading);ctx.imageSmoothingEnabled=true;
ctx.fillStyle=oceanPattern||'#79bfc1';ctx.fill();ctx.restore();
drawOceanDepth();
ctx.save();drawIslandShallows();drawWindRipples(time);ctx.restore();
}
function draw(){
if(snow){drawVillage();return;}
if(ferryCrossing){drawCrossing();return;}
if(redlineRace){drawRedlineRace();return;}
if(bajaRace){drawBajaRace();return;}
if(yachtSession&&yachtSession.phase!=='cruise'){frame++;if(yachtSession.sling)drawSlingshot(yachtSession);else drawYachtSlide();return;}
if(planeCockpitView()){frame++;drawFlightView(planeSession);return;}
if(skydive){frame++;drawSkydiveView();return;}
if(rocketSession&&!['boarding','egress'].includes(rocketSession.phase)){frame++;drawRocketGame();return;}
if(surfSession&&surfSession.phase!=='paddling'){frame++;drawSurfGame();return;}
frame++;const focus=frisbeeGame?{x:(player.x+frisbeeGame.partner.x)/2,y:(player.y+frisbeeGame.partner.y)/2}:volleyball?{x:volleyball.court.x+volleyball.court.w/2,y:volleyball.court.y+volleyball.court.h/2}:wakeboardRide?{x:(player.x+wakeboardRide.boat.x)/2,y:(player.y+wakeboardRide.boat.y)/2}:fishingActive?{x:(player.x+fishingZone.x+85)/2,y:(player.y+fishingZone.y+50)/2}:player;camera.x=Math.max(WORLD.left,Math.min(WORLD.right-WORLD.viewWidth,focus.x-WORLD.viewWidth/2));camera.y=Math.max(0,Math.min(WORLD.height-WORLD.viewHeight,focus.y-WORLD.viewHeight/2));
ctx.save();ctx.translate(-camera.x,-camera.y);
drawOceanSurface();drawWestChannel();
const waveTime=state.surfRental?surfClock:frame*16.667;
drawCoastalCrumble(waveTime);
drawWakeboardWake();
if(planeRepairWake)drawBoatWake(planeRepairWake);
if(planeSession?.phase==='taxi'||planeSession?.phase==='liftoff')drawPlaneWake(planeSession);
crossings.forEach(drawTimberShadow);activePiers().forEach(drawTimberShadow);
if(state.upgrades.includes('bridge'))drawTimberShadow(woodlandBridge);
islandPolys.forEach((poly,i)=>{
const island=allIslands[i];
if(!island.mainland&&islandInView(island))drawIslandGround(island,poly,i);
});
if(camera.y+WORLD.viewHeight>=1615-SURF_SWELL_START)drawIslandShoreBreak();
// Water occupants and their splashes pass beneath timber decks and boat hulls.
const airborneDive=swimming&&diveAnimation&&diveAnimation.elapsed<434;
drawLochDragon();drawBlueMarlins();drawSharkFins();drawFloatingSurfboard();
if(waterChute&&swimming)drawWaterChute();
if(swimming&&!airborneDive&&!windsurfSession)swimmerArt();
if(waterEntrySplash&&swimming&&waterEntrySplash.owner===profileId&&waterEntrySplash.level===ageLevel)drawWaterSplash(waterEntrySplash.x,waterEntrySplash.y,waterEntrySplash.elapsed/1500,waterEntrySplash.scale);
if(dragonFlight?.stage==='swimming')drawPetDragon();
drawSurfingWorld();if(wakeboardRide||wakeboardBoatTrip)drawWatersportsBoat();drawWatersports();
if(wakeboardCrash?.kind!=='land')drawWakeboardCrash();
const boardWave=windsurferWavePose(windsurfSession,waveTime);
const aboveWave=windsurfSession&&!windsurfSession.crash&&!boardWave?.wash;
if(windsurfSession)drawBoatWake(windsurfSession);
const wetRig=aboveWave?null:drawPlayerWindsurfer(boardWave);
// The breaking sheet covers low objects but cannot cross elevated sailcloth.
ctx.save();
if(wetRig&&boardWave?.wash)clipWindsurferWhitewater(wetRig,boardWave.wash);
drawBeachWaves();
ctx.restore();
crossings.forEach(b=>drawRaisedTimber(b));
// Restored woodland bridge links Sunseed Island and Crystal Cavern.
if(state.upgrades.includes('bridge'))drawRaisedTimber(woodlandBridge,true);
drawHomeLandmarks();
const onFoot=!planeSession&&!yachtSession&&!rocketSession&&!wakeboardCrash&&!surfSession&&!voyage&&!boating&&!swimming&&!dragonFlight&&!wakeboardRide&&!volleyball&&!frisbeeGame;
const walking=onFoot&&!beachTransfer&&!shoreRecovery&&!fishingActive&&!waterChute?.haul;
const beachWalker=walking&&onMainlandBeach();
const islandWalkers=walking&&!beachWalker?groundLayer():null;
drawIslandTrees(islandWalkers);drawBoatIslandDetails(islandWalkers);drawBajaHut();drawBajaQuestionHut();drawRedlineCoast();drawRocketWorld();drawRocketSplash();drawMainlandBeach(beachWalker);drawSurfOcean();
activePiers().forEach(p=>drawRaisedTimber(p,false,islandWalkers));
drawWindsurferRack();drawFloatplaneWorld();
if(planeRepair)drawPlaneRepair();
drawCarnivalYacht();
rect(farDock.x+10,farDock.y-8,9,3,'#78694e');cavernFlag(farDock.x+14,farDock.y-9,44);
const ferryAt=activeVessel==='ferry'?boatPosition:ferryPosition;ferryArt(ferryAt.x,ferryAt.y);
if(sponsored()){const fishingAt=activeVessel==='fishing'?boatPosition:fishingBoatPosition;fishingBoatArt(fishingAt.x,fishingAt.y);}
if(state.jetski){const at=vesselPose('jetski');jetskiArt(at[0],at[1]);}
if(speedboatUnlocked()){const speedAt=activeVessel==='speedboat'?boatPosition:speedboatPosition;speedboatArt(speedAt.x,speedAt.y);drawSpeedboatDock();}

for(const site of [...locations,...boatIslands,...BEACH_DISCOVERIES,bajaQuestionHut,redlineSchool,specialistRequest(true),specialistRequest(false)])drawFriendFlag(site);
locations.forEach((l,i)=>{
if(!islandInView(l))return;
const bob=Math.floor(Math.sin(frame/22+i)*2);
drawIslandBadge(i===0?214:l.x,l.y-(i===4?28:20)+bob,l.ids.every(n=>state.solved.includes(n)));
drawIslandTitle(['MAIN ISLAND','MOONWATER ISLAND','SUNSEED ISLAND','WHISPERING ISLAND','CRYSTAL CAVERN'][i],l.x,l.y-(i===0?65:79));
});
if(airborneDive)drawWaterEntry();
drawFishing();
if(islandWalkers){
addWalkers(islandWalkers.atDepth);
islandWalkers.paint();
}else if(onFoot&&!beachWalker){
if(beachTransfer)drawBeachTransfer();else if(shoreRecovery)drawShoreRecovery();
}
if(waterChute?.haul)drawWaterChute();
if(wakeboardCrash?.kind==='land')drawWakeboardCrash();
drawFrisbeeGame();if(!walking)drawGoggleToss();drawBoatAnchor();drawBeachAnchorage();if(!walking&&dragonFlight?.stage!=='swimming')drawPetDragon();if(!wakeboardRide&&!wakeboardBoatTrip)drawWatersportsBoat();
if(aboveWave)drawPlayerWindsurfer(boardWave);
if(!beachWalker)drawVolleySprayReactions();
drawBeachGust();drawBoatTrimSpray(player.x,player.y,boatMotion.heading,activeVessel,true);
if(!walking)drawPlayerHairEffect();
drawBoatExplosions();drawBoatRepairs();ctx.restore();
drawMiniMap();
}
let miniMapBottom=7;
function drawMiniMap(){
const width=Math.min(108,WORLD.viewWidth-24),scale=(width-10)/WORLD.width,height=WORLD.height*scale+10;
const x=WORLD.viewWidth-width-7,y=WORLD.viewHeight-height-miniMapBottom,mx=x+5,my=y+5;
rect(x,y,width,height,'#368fc4');
ctx.strokeStyle='#d8e5ba88';ctx.lineWidth=.7;ctx.strokeRect(x,y,width,height);
const point=(wx,wy)=>[mx+(wx-WORLD.left)*scale,my+wy*scale];
const [gx,gy]=point(WORLD.left+WEST_CHANNEL.inset,WEST_CHANNEL.y);
for(const side of [-1,1]){
ellipse(gx,gy+side*2.5,2,2,'#153f3b');ellipse(gx,gy+side*2.5,1.5,1.5,side<0?'#ff604c':'#39ffa7');
}
islandPolys.forEach((poly,i)=>{const points=poly.map(([wx,wy])=>point(wx,wy));polygon(points,'#ddca92',1.5);polygon(points,allIslands[i].mainland?'#ead6a1':'#95b47b');});
crossings.forEach(b=>rect(mx+(b.x-WORLD.left)*scale,my+b.y*scale,Math.max(1,b.w*scale),Math.max(1,b.h*scale),'#e6c38e'));
if(state.upgrades.includes('bridge'))rect(mx+(woodlandBridge.x-WORLD.left)*scale,my+woodlandBridge.y*scale,Math.max(1,woodlandBridge.w*scale),woodlandBridge.h*scale,'#e6c38e');
ctx.strokeStyle='#e3f4ecaa';ctx.lineWidth=.6;ctx.strokeRect(mx+(camera.x-WORLD.left)*scale,my+camera.y*scale,WORLD.viewWidth*scale,WORLD.viewHeight*scale);
activePiers().forEach(p=>{const [dx,dy]=point(p.x,p.y);rect(dx,dy,Math.max(2,p.w*scale),p.h*scale,'#e6c38e');});
if(boating){const [bx,by]=point(boatPosition.x,boatPosition.y);rect(bx-2,by-1,4,2,'#efb77c');}
const [px,py]=point(player.x,player.y);ellipse(px,py,2.5,2.5,'#153f3b');ellipse(px,py,1.6,1.6,'#fff8da');
}

function canWalk(x,y,overLowObstacle=false){
if(boating)return boatPoseClear(x,y,boatMotion.heading);
return canWalkOnGround(x,y,overLowObstacle,swimming);
}
function canWalkOnGround(x,y,overLowObstacle=false,inWater=false){
if(x<WORLD.left||y<0||x>=WORLD.right||y>=WORLD.height)return false;
const island=islandPolys.findIndex(poly=>inside(x,y,poly));
if(allIslands[island]?.mainland&&!state.beachPass)return false;
if(inWater&&island<0)return hasSwimPower();
const crossing=crossings.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)||(state.upgrades.includes('bridge')&&x>=woodlandBridge.x&&x<=woodlandBridge.x+woodlandBridge.w&&y>=woodlandBridge.y&&y<=woodlandBridge.y+woodlandBridge.h);
const pier=activePiers().some(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h);

if(island<0&&!crossing&&!pier)return false;
if(redlineBuildingBlocks(x,y))return false;
if(Math.abs(x-bajaLand.x)<23&&y>bajaLand.y-26&&y<bajaLand.y+3)return false;
if(Math.abs(x-bajaQuestionHut.x)<21&&y>bajaQuestionHut.y-24&&y<bajaQuestionHut.y+1)return false;
if(BEACH_DISCOVERIES.some(b=>x>b.x-43&&x<b.x+43&&y>b.y-36&&y<b.y))return false;
if(x>187&&x<241&&y>93&&y<148)return false;
if(((x-480)/25)**2+((y-186)/14)**2<1)return false;
if(x>731&&x<750&&y>405&&y<432)return false;
if(fixedWalkingObstacleAt(x,y))return false;
if(!overLowObstacle&&lowWalkingObstacleAt(x,y))return false;
return true;
}
function nearby(){if(snow)return villageNearby();if(ferryCrossing||planeSession||skydive||waterChute?.haul)return -1;const flightSite=nearFlightSite();if(flightSite>=0)return flightSite;if(bajaRace||redlineRace)return -1;const redline=nearRedlineSite();if(redline)return redline.prompt;if(nearBajaQuestionHut())return 112;if(nearBajaHut())return 111;if(nearFloatingSurfboard())return 110;if(yachtSession)return -1;if(nearYachtDock())return 109;if(rocketSession)return -1;const spaceSite=nearSpaceSite();if(spaceSite>=0)return spaceSite;if(windsurfSession)return -1;if(nearSailingDock())return 106;if(wakeboardCrash||surfSession||frisbeeGame)return -1;if(nearSurfShack())return 103;if(volleyball||beachTransfer||wakeboardRide||dragonFlight)return -1;const discovery=nearbyBeachDiscovery();if(discovery>=0)return 300+discovery;const court=nearbyVolleyballCourt();if(court>=0)return 200+court;if(canReturnToAnchoredBoat())return 102;if(nearWatersportsDock())return 101;if(canMountPetDragon())return 100;if(shoreRecovery)return -1;if(canBoardIslandBoat())return 7;if(swimming)return canUseCurrentVessel()&&!diveAnimation&&Math.hypot(player.x-boatPosition.x,player.y-boatPosition.y)<44?7:-1;if(boating)return -1;if(Math.hypot(player.x-JETSKI_DOCK.x,player.y-JETSKI_DOCK.y)<42)return 105;if(speedboatUnlocked()&&Math.hypot(player.x-SPEEDBOAT_DOCK.x,player.y-SPEEDBOAT_DOCK.y)<42)return 104;if(Math.hypot(player.x-fishingDock.x,player.y-fishingDock.y)<32)return 6;if(nearbyFerryDock())return 5;const outer=boatIslands.findIndex((l,i)=>inside(player.x,player.y,islandPolys[locations.length+i])&&Math.hypot(l.x-player.x,l.y-player.y)<65);if(outer>=0)return 8+outer;return locations.findIndex(l=>Math.hypot(l.x-player.x,l.y+20-player.y)<48);}
function interact(){if(snow){useVillageSite();return;}if(ferryCrossing||planeSession||skydive||waterChute?.haul)return;if(near===115||near===116){useFlightSite();return;}if(near===113||near===114){visitRedlineSite(near);return;}if(near===112){visitBajaQuestionHut();return;}if(near===111){startBajaRace();return;}if(near===110){remountSurfboard();return;}if(near===109){boardYacht();return;}if(near===107){useRocket();return;}if(near===108){openSpaceMuseum();return;}if(near===106){useSailingDock();return;}if(near===105){useJetskiDock();return;}if(near>=300){visitBeachDiscovery(near-300);return;}if(near===104){launchSpeedboat();return;}if(near===103){openSurfShack();return;}if(near>=200){startVolleyball(near-200);return;}if(near===102){returnToAnchoredBoat();return;}if(near===101){if(canCallWatersportsBoat()){callWatersportsBoat();return;}if(state.wakeboard)startWakeboarding('wakeboard');return;}if(near===100){mountPetDragon();return;}if(near>=8){visitBoatIsland(near-8);return;}if(near===7)boardOwnBoat();else if(near===6)launchBoat();else if(near===5)openFerry();else if(near>=0)visit(near);}
let lastPrompt='',last=0;
// The captured pad supplies continuous axes. Direction keys still gate them so
// keys.clear() also stops movement on activity changes.
let stickInput=null;
function inputAxis(negative,positive,minusKey,plusKey,analog){
  const minus=keys.has(minusKey)||keys.has('arrow'+negative);
  const plus=keys.has(plusKey)||keys.has('arrow'+positive);
  if(!minus&&!plus&&analog!=null&&(keys.has(negative)||keys.has(positive)))return analog;
  return Number(plus||keys.has(positive))-Number(minus||keys.has(negative));
}
function steeringInput(){
  return inputAxis('left','right','a','d',stickInput?.steer);
}
// Read the live pad directions so a release or keys.clear() also drops auto gas.
function steeringPower(){
  return stickInput&&(keys.has('left')||keys.has('right'))?stickInput.power:0;
}
// Overhead vehicles aim at a screen direction. Wrap the difference so a
// target across the -pi/pi boundary always takes the shorter turn.
function stickCourse(heading,verticalScale=1){
  if(!stickInput||!stickInput.power||!(keys.has('left')||keys.has('right')||keys.has('up')||keys.has('down')))return null;
  const delta=Math.atan2(stickInput.dy/verticalScale,stickInput.dx)-heading;
  const error=Math.atan2(Math.sin(delta),Math.cos(delta));
  return {error,steer:seaClamp(error*2,-1,1),power:stickInput.power*Math.max(0,Math.cos(error))};
}
function travelInput(driving=false){
  if(driving){
    const course=stickCourse(snow?.sled?Math.atan2(snow.dy,snow.dx):boatMotion.heading);
    if(course){
      const reverse=keys.has('reverse')||keys.has('arrowdown')||keys.has('s');
      return {dx:course.steer,dy:reverse?1:-course.power,error:reverse?null:course.error};
    }
    return {dx:steeringInput(),dy:keys.has('reverse')?1:inputAxis('up','down','w','s')};
  }
  const dx=inputAxis('left','right','a','d'),dy=inputAxis('up','down','w','s');
  if(stickInput&&(dx||dy)&&!keys.has('w')&&!keys.has('s')&&!keys.has('a')&&!keys.has('d')
    &&!keys.has('arrowleft')&&!keys.has('arrowright')&&!keys.has('arrowup')&&!keys.has('arrowdown'))return stickInput;
  const length=Math.hypot(dx,dy)||1;
  return {dx:dx/length,dy:dy/length};
}
const reverseButton=$('#touchReverse');
let drivingPad=false;
function tick(t){
const dt=Math.min(40,t-last||16);last=t;
if(talkingToNeighbor())advancePower(dt,null);else if(!document.querySelector('dialog[open]'))advanceSwimming(dt);
advanceFishing(dt);
const driving=!!(snow?.sled||boating&&!ferryCrossing&&!fishingActive);
if(driving!==drivingPad){
  drivingPad=driving;
  reverseButton.hidden=!driving;
  keys.delete('reverse');
}
if(!ferryCrossing&&!planeSession&&!skydive&&!bajaRace&&!redlineRace&&!fishingActive&&!diveAnimation&&!document.querySelector('dialog[open]')){
  const {dx,dy,error}=travelInput(driving);
  if(snow)advanceVillage(dt,dx,dy,error);
  else if(boating)driveBoat(dt,-dy,dx,error);
  else{
    const speed=dt*(dragonFlight?(dragonFlight.stage==='swimming'?SWIMMING_DRAGON_SPEED:FLYING_DRAGON_SPEED):swimming?.065:.09);
    moveExplorer(dx*speed,dy*speed);
  }
}
draw();near=voyage||fishingActive?-1:nearby();
const prompt=near>=0&&(snow||near!==6&&near!==101)?`<button id="interactBtn">${suggestionMarkup(snow?villagePrompt(villageSites[near]):near===116?planePrompt():near===115?'E · Flight School · earn gas':near===114?'E · Visit Learning Center':near===113?(currentProfile().dirtBike?'E · Race your dirt bike':'E · Buy dirt bike & race · 50 ◆'):near===112?'E · Help a neighbor for crystals':near===111?(currentProfile().quad?'E · Race your quad':'E · Buy quad & race · 50 ◆'):near===110?'E · Remount surfboard ↗':near===109?(boatUnavailable('yacht')?'Yacht repairs underway':currentProfile().yachtPass?'E · Board Carnival Yacht':'E · Carnival Yacht lifetime pass · 500 ◆'):near===108?'E · Visit Space Museum · earn fuel ↗':near===107?(rocketRepair?'Rocket crew rebuilding…':rocketFireLaunchElapsed!==null?'Rocket launching…':!rocketAccess()?'E · Permanent rocket ticket · 250 ◆':!(currentProfile().rocketFuel>0)?'E · Rocket · earn museum fuel first':'E · Climb rocket ladder ↗'):near===106?(state.windsurfer?'E · Launch windsurfer ↗':'E · Buy windsurfer · 50 ◆'):near===105?(state.jetski?'E · Launch jet ski ↗':'E · Buy jet ski · 150 ◆'):near===104?'E · Launch speedboat ↗':near===103?'E · '+surfCommandLabel()+' ↗':near>=300?'E · Visit '+BEACH_DISCOVERIES[near-300].name+' ↗':near>=200?'E · Play beach volleyball ↗':near===102?'E · Return to anchored boat ↗':near===100?'E · Fly on your pet dragon ↗':near===7?'E · Climb into your boat ↗':near===5?'E · Board the ferry ↗':'E · '+(near>=8?boatIslands[near-8].name:locations[near].name)+' ↗')}</button>`:'';
// Preserve the target between pointerdown and click while the same action is available.
if(prompt!==lastPrompt){
lastPrompt=prompt;
$('#interaction').innerHTML=prompt;
if(prompt)$('#interactBtn').onclick=interact;
}
$('#region').textContent=snow?'Frostpine · '+snow.ride:skydive?(skydive.chute?'Under canopy!':'Skydiving!'):planeSession?'Driftwood Floatplane':rocketSession?'Rocket · '+rocketSession.phase:windsurfSession?'Windsurfing!':frisbeeGame?'Playing frisbee on the beach!':volleyball?'Playing beach volleyball!':wakeboardRide?(wakeboardRide.equipment==='waterskis'?'Waterskiing behind the tow boat!':'Wakeboarding behind the tow boat!'):dragonFlight?(dragonFlight.stage==='swimming'?'Swimming on your pet dragon!':'Flying on your pet dragon!'):sharkRide?(sharkRide.kind==='dragon'?'Riding the Loch Ness monster!':sharkRide.kind==='marlin'?'Riding a blue marlin!':'Riding a shark!'):swimming?(diveAnimation?'Diving into the sea…':'Swimming · head to shore or your boat'):boating?(activeVessel==='jetski'?'Riding your jet ski':activeVessel==='speedboat'?'Driving your triple-outboard speedboat':activeVessel==='ferry'?'Driving the ferry':'Your sponsored fishing boat'):voyage?'Sailing the Skyseed sea…':near===6?'Fishing dock':near===5?'Ferry landing':allIslands[islandPolys.findIndex(p=>inside(player.x,player.y,p))]?.name||'Island crossing';requestAnimationFrame(tick);}
window.addEventListener('keydown',e=>{if(crossingKey(e)||planeKey(e)||skydiveKey(e)||redlineKey(e)||bajaKey(e)||yachtKey(e)||rocketKey(e))return;if(document.querySelector('dialog[open]'))return;const k=e.key.toLowerCase();if(activeMapPanel==='ferry'&&(k==='enter'||k==='e')){e.preventDefault();if(!e.repeat)confirmFerryBoarding();return;}if(activeMapPanel==='ferry'&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))closeMapPanel();if(k==='escape'&&(activeMapPanel||activeSubmenu)){e.preventDefault();closeMapPanel();keys.clear();canvas.focus({preventScroll:true});return;}if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable)return;
if(snow){villageKey(e,k);return;}
if(k==='e'&&wakeboardRide?.pickup){e.preventDefault();if(!e.repeat)grabWakeboardLine();return;}
if(wakeboardRide?.airborne&&WAKEBOARD_TRICKS.includes(k)){e.preventDefault();if(!e.repeat)jumpWakeboard(k,'keyboard');return;}
if(k===' '&&wakeboardRide?.equipment==='wakeboard'){e.preventDefault();if(!e.repeat)jumpWakeboard();return;}
if(k==='v'&&canVisitVillage()){e.preventDefault();if(!e.repeat)enterVillage();return;}
if(windsurfSession&&['x','escape','e','f','q','t',' '].includes(k)){e.preventDefault();if(!e.repeat){if(k===' ')jumpWindsurfer();else if(k==='t')trimWindsurfer();else if(k==='e')remountWindsurfer();else if(['x','escape'].includes(k))finishWindsurfing();}return;}
if(k==='e'&&canRecoverParkedWindsurfer()){e.preventDefault();if(!e.repeat)remountWindsurfer();return;}
if(k==='e'&&canCallWatersportsBoat()){e.preventDefault();if(!e.repeat)callWatersportsBoat();return;}
if(nearWatersportsDock()&&((k==='e'&&state.wakeboard)||(k==='r'&&state.waterskis))){e.preventDefault();if(!e.repeat)startWakeboarding(k==='r'?'waterskis':'wakeboard');return;}
if(e.target?.tagName==='BUTTON')return;
if(frisbeeGame&&['x','escape'].includes(k)){e.preventDefault();if(!e.repeat){if(k==='escape')leaveFrisbee();else frisbeeAction();}return;}if(k==='x'&&nearbyFrisbeeHost()>=0){e.preventDefault();if(!e.repeat)startFrisbee();return;}if(volleyball&&[' ','enter','x','escape'].includes(k)){e.preventDefault();if(!e.repeat){if(k==='x'||k==='escape')leaveVolleyball();else hitVolleyball();}return;}if(k===' '&&boating&&!fishingActive){e.preventDefault();if(!e.repeat)cycleBoatTrim();return;}if(k==='q'&&boating){e.preventDefault();if(!e.repeat)anchorBoatAtBeach();return;}if(k==='x'&&wakeboardRide){e.preventDefault();if(!e.repeat)finishWakeboarding();return;}if(k==='x'&&dragonFlight){e.preventDefault();if(!e.repeat)landPetDragon();return;}if(k==='x'&&sharkRide){e.preventDefault();if(!e.repeat)dismountShark();return;}if(k==='x'&&!swimming&&!voyage&&!fishingActive){e.preventDefault();if(!e.repeat){if(boating)exitBoat();else diveFromIsland();}return;}if(k==='f'&&!swimming&&(boating||fishingActive||canFishAtDock())){e.preventDefault();if(!e.repeat){if(fishingActive)stopFishing();else openFishing();}return;}if(k==='e'&&sponsored()&&canFishAtDock()){e.preventDefault();if(!e.repeat)launchBoat();return;}if(fishingActive){if(k==='r'){e.preventDefault();if(!e.repeat)reelFishing();}return;}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e'].includes(k)){e.preventDefault();keys.add(k);if(k==='e'&&near>=0&&!e.repeat)interact();}});window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='r')releaseSuperman('keyboard');keys.delete(e.key.toLowerCase());save();});window.addEventListener('blur',()=>{releaseSuperman();keys.clear();save();});document.addEventListener('visibilitychange',()=>{releaseSuperman();keys.clear();save();});
function initJoystick(pad){
  const horizontal=pad.hasAttribute('data-horizontal');
  let pointer=null, touchHeld=false, bounds;
  const input={dx:0,dy:0,steer:0,power:0};
  function steer(e){
    if(e.pointerId!==pointer)return;
    const radius=bounds.width/2;
    let x=e.clientX-bounds.left-radius;
    let y=horizontal?0:e.clientY-bounds.top-radius;
    const distance=Math.hypot(x,y);
    // Scale from a quiet center to full travel near the rim. Keep straight
    // lines easy and allow small steering corrections at full throttle.
    const strength=value=>Math.min(1,Math.max(0,(value/radius-.16)/.49));
    if(distance<=radius*.16)x=y=0;
    if(Math.abs(x)<distance*.12)x=0;
    if(Math.abs(y)<distance*.12)y=0;
    input.power=strength(distance);
    const gain=input.power/(Math.hypot(x,y)||1);
    input.dx=x*gain;
    input.dy=y*gain;
    input.steer=Math.sign(x)*strength(Math.abs(x));
    stickInput=input;
    // Other activities still consume eight digital directions.
    const threshold=horizontal||ferryCrossing?radius*.16:distance*Math.sin(Math.PI/8);
    const set=(dir,pressed)=>pressed?keys.add(dir):keys.delete(dir);
    set('left',-x>threshold);
    set('right',x>threshold);
    if(!horizontal){
      set('up',-y>threshold);
      set('down',y>threshold);
    }
    const scale=distance?Math.min(1,radius*.57/distance):0;
    pad.style.setProperty('--dx',x*scale+'px');
    pad.style.setProperty('--dy',y*scale+'px');
  }
  function reset(){
    if(pointer===null)return;
    pointer=null;
    if(stickInput===input)stickInput=null;
    touchHeld=false;
    keys.delete('left');
    keys.delete('right');
    if(!horizontal){keys.delete('up');keys.delete('down');}
    pad.style.removeProperty('--dx');
    pad.style.removeProperty('--dy');
    pad.classList.remove('held');
  }
  pad.onpointerdown=e=>{
    e.preventDefault();
    if(e.button!==0)return;
    // A new primary touch means the previous touch sequence has ended.
    if(touchHeld&&e.pointerType==='touch'&&e.isPrimary)reset();
    if(pointer!==null)return;
    if(activeMapPanel==='ferry')closeMapPanel();
    try{pad.setPointerCapture(e.pointerId);}
    catch{return;} // The contact may already be gone.
    pointer=e.pointerId;
    touchHeld=e.pointerType==='touch';
    bounds=pad.getBoundingClientRect();
    pad.classList.add('held');
    steer(e);
  };
  pad.onpointermove=steer;
  function release(e){
    if(e.pointerId!==pointer)return;
    reset();
    save();
  }
  pad.onlostpointercapture=release;
  window.addEventListener('pointerup',release,{capture:true});
  window.addEventListener('pointercancel',release,{capture:true});
  // Fall back to the last finger lifting if the browser drops the pointer release.
  function endTouches(e){
    if(touchHeld&&!e.touches.length)reset();
  }
  window.addEventListener('touchend',endTouches,{capture:true,passive:true});
  window.addEventListener('touchcancel',endTouches,{capture:true,passive:true});
  // Opening a challenge while steering must not leave a held direction behind.
  document.addEventListener('focusin',e=>{
    if(pointer!==null&&e.target.closest('dialog'))reset();
  });
  window.addEventListener('blur',reset);
  window.addEventListener('resize',reset);
  document.addEventListener('visibilitychange',reset);
}
function initTouchFullscreen(){
  const coarse=window.matchMedia?.('(any-pointer: coarse)');
  function enable(){
    coarse?.removeEventListener?.('change',detectTouch);
    window.removeEventListener?.('touchstart',enable,true);
    setupFullscreenButton();
  }
  function detectTouch(){
    if(window.navigator?.maxTouchPoints||coarse?.matches)enable();
  }
  // Hybrid devices can report touch capability after the page loads.
  coarse?.addEventListener?.('change',detectTouch);
  window.addEventListener('touchstart',enable,{capture:true,passive:true,once:true});
  detectTouch();
}
function setupFullscreenButton(){
  const root=document.documentElement,button=$('#fullscreenBtn'),notice=$('#displayNotice');
  const enter=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const orientation=window.screen?.orientation;
  const active=()=>document.fullscreenElement===root||document.webkitFullscreenElement===root;
  let timer,locked=false;
  function message(text){
    clearTimeout(timer);
    notice.textContent=text;notice.hidden=false;
    timer=setTimeout(()=>{notice.hidden=true;},4500);
  }
  async function changed(){
    const full=active();
    notice.hidden=true;
    button.title=full?'Exit fullscreen':'Enter fullscreen';
    button.setAttribute('aria-label',button.title);
    button.querySelector('path').setAttribute('d',full?
      'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3':
      'M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7');
    resizeMap();
    if(!full){
      if(locked)orientation.unlock?.();
      locked=false;
      return;
    }
    try{
      if(orientation?.lock){
        await orientation.lock('landscape');
        if(active())locked=true;
        else orientation.unlock?.();
        return;
      }
    }catch{ /* Fullscreen can work even when orientation locking is denied. */ }
    if(active()&&window.innerHeight>window.innerWidth)message('Rotate your device to play in landscape.');
  }
  button.hidden=false;
  button.onclick=async()=>{
    if(!enter||!exit){
      message('Fullscreen is unavailable here. Rotate your device to play in landscape.');
      return;
    }
    try{
      if(active())await exit.call(document);
      else await enter.call(root);
    }catch{message('Could not change fullscreen. Check your browser settings.');}
  };
  document.addEventListener(root.requestFullscreen?'fullscreenchange':'webkitfullscreenchange',changed);
}
initTouchFullscreen();
document.querySelectorAll('.joystick').forEach(initJoystick);
const gameControls='#crossingHud,.map-suggestions,.map-corner-icons,.surf-touch-controls,.surf-session-actions,#planeControls,#rocketControls,#yachtControls';
document.addEventListener('contextmenu',e=>{
  if(e.pointerType!=='mouse'&&e.target.closest('.joystick,'+gameControls))e.preventDefault();
});
// Mobile browsers can omit click for a second finger while the first holds the stick.
// Only activate tap buttons on release inside them. Hold controls handle pointerdown.
document.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||e.isPrimary)return;
  const button=e.target.closest('button');
  if(!button||button.onpointerdown||!button.closest(gameControls))return;
  if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))button.click();
});
document.querySelectorAll('[data-dir]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.dir);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{if(keys.delete(b.dataset.dir))save();};});
canvas.onclick=e=>{if(ferryCrossing||planeSession||skydive||redlineRace||bajaRace||yachtSession||rocketSession||document.querySelector('dialog[open]'))return;if(snow){villageClick(e);return;}const spaceSite=nearSpaceSite();if(spaceSite===108){openSpaceMuseum();return;}if(spaceSite===107){useRocket();return;}if(windsurfSession)return;if(frisbeeGame){frisbeeAction();return;}if(volleyball){hitVolleyball();canvas.focus({preventScroll:true});return;}if(voyage||shoreRecovery||dragonFlight||wakeboardRide)return;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*WORLD.viewWidth+camera.x,y=(e.clientY-r.top)/r.height*WORLD.viewHeight+camera.y;const flight=nearFlightSite();if(flight===115&&Math.hypot(x-FLIGHT_SCHOOL.x,y-FLIGHT_SCHOOL.y+15)<36||flight===116&&Math.hypot(x-player.x,y-player.y)<80){useFlightSite();return;}const redline=nearRedlineSite();if(redline&&Math.abs(x-redline.x)<30&&y>redline.y-38&&y<redline.y+24){visitRedlineSite(redline.prompt);return;}if(nearBajaQuestionHut()&&Math.abs(x-bajaQuestionHut.x)<26&&y>bajaQuestionHut.y-38&&y<bajaQuestionHut.y+24){visitBajaQuestionHut();return;}if(nearBajaHut()&&Math.hypot(x-bajaLand.x,y-bajaLand.y+10)<38){startBajaRace();return;}if(fishingActive){fishingAim={x,y};castFishing(x,y);return;}const discovery=nearbyBeachDiscovery();if(discovery>=0){const b=BEACH_DISCOVERIES[discovery];if(Math.abs(x-b.x)<50&&y>b.y-65&&y<b.y+32){visitBeachDiscovery(discovery);return;}}if(nearYachtDock()&&Math.hypot(x-YACHT_DOCK.x,y-YACHT_DOCK.y)<45){boardYacht();return;}if(Math.hypot(x-SURF_SHACK.x,y-SURF_SHACK.y)<45){openSurfShack();return;}const court=nearbyVolleyballCourt();if(court>=0){const c=VOLLEYBALL_COURTS[court];if(x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h){startVolleyball(court);return;}}if(Math.hypot(x-WATERSPORTS_DOCK.x,y-WATERSPORTS_DOCK.y)<30){openWatersports();return;}if(canMountPetDragon()&&Math.hypot(x-petDragonPosition.x,y-petDragonPosition.y)<30){mountPetDragon();return;}if(swimming){if(Math.hypot(x-boatPosition.x,y-boatPosition.y)<30)boardOwnBoat();return;}if(Math.hypot(x-SAILING_DOCK.x,y-SAILING_DOCK.y)<32){useSailingDock();return;}if(Math.hypot(x-JETSKI_DOCK.x,y-JETSKI_DOCK.y)<32){useJetskiDock();return;}if(speedboatUnlocked()&&Math.hypot(x-SPEEDBOAT_DOCK.x,y-SPEEDBOAT_DOCK.y)<32){launchSpeedboat();return;}if(Math.hypot(x-fishingDock.x,y-fishingDock.y)<28){openFishing();return;}if([dock,farDock].some(d=>Math.hypot(d.x+30-x,d.y-y)<48)){openFerry();return;}const outer=boatIslands.findIndex(l=>Math.hypot(l.x-x,l.y-16-y)<24);if(outer>=0){visitBoatIsland(outer);return;}const i=locations.findIndex(l=>Math.hypot(l.x-x,l.y-16-y)<24);if(i>=0)visit(i);else{canvas.focus({preventScroll:true});}};

function resizeMap(){
const width=window.innerWidth||960,height=window.innerHeight||600,dpr=Math.min(window.devicePixelRatio||1,3);
const zoom=snow?Math.max(width/VILLAGE.width,height/VILLAGE.height,Math.min(width/320,height/300)):
  Math.max(width/WORLD.width,height/WORLD.height,Math.min(width/480,height/300));
WORLD.viewWidth=width/zoom;WORLD.viewHeight=height/zoom;
// Convert the stick's CSS footprint to canvas units only when the viewport changes.
const stick=window.getComputedStyle?.($('.map-stage > .joystick'));
miniMapBottom=7+((parseFloat(stick?.height)+parseFloat(stick?.bottom))/zoom||0);
canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(zoom*dpr,0,0,zoom*dpr,0,0);ctx.imageSmoothingEnabled=false;draw();
}
window.addEventListener('resize',resizeMap);
window.matchMedia?.('(pointer: coarse)').addEventListener?.('change',resizeMap);
for(const group of RAIL_GROUPS)$('#'+group+'MenuBtn').onclick=()=>toggleSubmenu(group);
document.querySelectorAll('[data-submenu-close]').forEach(button=>button.onclick=closeSubmenu);
for(const id of ['stashBtn','journalBtn','exploreBtn']){const button=$('#'+id),action=button.onclick;button.onclick=()=>{closeMapPanel();keys.clear();action();};}
$('#crossingExit').onclick=leaveCrossing;
$('#crossingReturn').onclick=leaveCrossing;
$('#crossingEnter').onclick=enterVillage;
$('#mapVillage').onclick=enterVillage;
$('#villagePass').onclick=()=>{
  closeMapPanel();
  if(canVisitVillage())enterVillage();
  else toast('Visit either ferry pier on foot for a free trip to Frostpine.');
};
$('#weatherQuiz').onclick=()=>visitWeatherStation(true);
$('#requestSnowfall').onclick=()=>visitWeatherStation();
$('#confirmReplant').onclick=replantVillage;
$('#villagePlow').onclick=toggleVillagePlow;
$('#villageSkis').onclick=()=>villageRide('skis');
$('#redlineRemount').onclick=remountRedline;
$('#redlineLeave').onclick=()=>{leaveRedlineRace();canvas.focus();};
$('#bajaLeave').onclick=()=>{leaveBaja();canvas.focus();};
restoreBeachAnchor();restoreDockedFerryBerth();initSurfing();initRocket();initFlight();initSkydive();initYacht();if(!canWalk(player.x,player.y)){player.x=230;player.y=176;}restoreVillage(false);if(state.ferryAboard&&state.ferryPose&&Number.isFinite(state.ferryPose.x)&&Number.isFinite(state.ferryPose.y)){activeVessel='ferry';boating=true;swimming=false;boatPosition={x:state.ferryPose.x,y:state.ferryPose.y};player.x=boatPosition.x;player.y=boatPosition.y;boatMotion.heading=state.ferryPose.heading||0;startBoatEngines();}resizeMap();update();checkSponsorship();requestAnimationFrame(tick);
