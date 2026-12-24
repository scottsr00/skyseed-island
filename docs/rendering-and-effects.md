# Rendering and effects

## Rendering index

| Change | Sections to read |
| --- | --- |
| Draw order, transforms, or simulation ownership | [Code map and conventions](#code-map-and-conventions), [Layering boundaries](#layering-boundaries) |
| World UI and controls | [Presentation](#presentation), [Action buttons](#action-buttons) |
| Island terrain, landmarks, trees and buildings | [Island scenery](#island-scenery) |
| Map water, wind and shallows | [Ocean surface](#ocean-surface) |
| Swimming and transitions | [Water entry animations](#water-entry-animations), [Shore landings and climbs](#shore-landings-and-climbs), [Removing swimming gear](#removing-swimming-gear), [Swimming characters](#swimming-characters) |
| Boat and watersports effects | [Boat motors and spray](#boat-motors-and-spray), [Watersports riders and wakes](#watersports-riders-and-wakes) |
| Floatplane, cockpit and scenery | [Driftwood Flight School](activities.md#driftwood-flight-school) |
| Dragon | [Dragon animation and shadow](#dragon-animation-and-shadow), [Dragon fire and environmental reactions](#dragon-fire-and-environmental-reactions) |
| Beach lifeguards | [Beach lifeguards](#beach-lifeguards) |

## Code map and conventions

`dist/app.js` contains the main `draw()` orchestration, `resizeMap()`, `drawMiniMap()`,
Canvas primitives (`rect()`, `ellipse()`, `polygon()`), sprites, world effects, and camera logic.
`dist/surfing.js` supplies coastal waves and surfing artwork. `dist/style.css` owns the surrounding
HUD, panels, responsive controls, and CSS collection art; `dist/index.html` owns markup and SVG icons.

The main renderer uses world coordinates under the camera transform. HUD/minimap and the surfing
view have their own coordinate assumptions. Check transforms and viewport dimensions before
adding a draw call. `resizeMap()` reserves the lower-right joystick’s height and bottom inset
in canvas units so `drawMiniMap()` places the minimap above it. It also configures resolution/device-pixel ratio and disables Canvas
image smoothing, with backing resolution up to 3× for high-density displays. Surf water intentionally uses smooth subpixel shapes; island scenery retains
pixel contours. Explorer, companion, and beach character details use fractional coordinates
through `characterRect()`, `characterEllipse()`, `characterLimb()`, and `characterHead()`
for finer silhouettes and continuous joints. `walkingPhase()` distinguishes standing still
from passing through a zero swing mid-stride. `walkingPose()` uses the distance-driven phase
to lift one shoe at a time, bend the knee, shift the hips and counter-swing the arms.
`drawFigure()` draws that pose for explorers and beach visitors, including clothing, hair
and shoes. Sports adjust the joints before drawing so each person has just one pair of arms.
Rendering does not advance the gait.

`seaRiderPose()` projects bent legs and gripping hands along the mount's heading. The
torso follows the tail beat and the head, goggles and snorkel move together. During a
dive the head settles toward the surface wake. Only the tube remains visible at depth.

`drawSeatedBoatRider()` supplies
boat occupants with bent legs and forward arms. Driver shoulders, elbows, vest panels, and
hands use the hull projection continuously through turns. The fishing boat, speedboat, ferry,
and tow boat clip the seat and legs to the projected inner deck so the gunwale hides the feet during a bank. Hidden vest faces are culled,
and the hands grip the corresponding sides of the wheel using that vessel’s steering state.
`drawBoatDriverFace()` moves facial features around a round, banked head continuously with
heading. Drivers look into the turn and brace their outside elbow as speed rises. Hair
streams back with the vessel's motion while the neck follows the hull bank.
Ears draw behind the scalp; only the near ear comes forward as the face turns toward
the camera, keeping rear views occluded. The tow captain shares this renderer with its own motion. Explorer side-view
shoulders sit behind the chest, elbows bend forward, and arms counter-swing against their legs.

## Presentation

Full-window browser map with responsive camera proportions, floating crystal/status displays, a
left-side rail of flat pixel-art icons, grouped submenus, and nonmodal map panels, and fishing
actions over the map. Permanent bottom-left fish and chest icons open lifetime catch history and the secret stash; fishing
supplies live beneath Go fishing in the Fishing & travel submenu. Cast feedback and toast messages reserve space above the
suggested actions, with no fishing popup panel. Suggested action buttons share one horizontal
row, scrolling sideways on narrow screens instead of stacking beneath messages.

Keyboard (WASD/arrows), touch movement, and tappable destination markers.

Optional synthesized sound. All pixel artwork is original Canvas code.

Both ferry landings and the fishing, jet ski, sailing, watersports, yacht, floatplane
and unlocked speedboat piers carry a `sign` title. After shoreline trimming,
`drawRaisedTimber()` passes the first pair of pile caps to `drawDockSign()`.
The board sits 32 pixels above the entrance and sorts with walkers at the post bases,
so the explorer can pass underneath. Baja and Redline use short `drawSiteSign()`
posts with the same blue boards.

## Layering boundaries

`groundLayer()` sorts upright scenery and people by their ground position.
`addWalkers()` queues the explorer and companion separately at their feet. For island and beach walkers and the
Frostpine explorer, `groundLayer()` compares a small head and shoulder sample
before and after foreground scenery draws. `drawExplorerPointer()` paints a
floating gold triangle when most of that sample is covered.
`drawIslandTree()` queues nearby foreground trees at `treeRootY()`, so the walkers
pass behind the foliage until they step in front of the roots. The trunk footprint
and regrowing sprite stay anchored to those same roots.

`drawMainlandBeach()` paints flat sand details, towels, reclining sunbathers and court
lines first. Queue upright scenery and people with `atDepth(y, paint)` using the base
or feet on the sand so walkers pass behind roofs, umbrellas, nets and other people. Hops still
clear reclining sunbathers. Beach transfers, shore recovery and active games keep
their dedicated character renderers.

The beach break washes over swimmers, creatures, loose boards, tow riders and
slow or fallen windsurfers. `clipWindsurferWhitewater()` protects the portion
of a mounted sail above the wash. `drawWatersports()` paints the rider and line before
the break. `drawWatersportsBoat()` and the other hull renderers paint above it.
Boat spray comes from [hull contact](boats-and-fishing.md), while
[windsurfers](sailing.md#planing-and-wake) can rise above the crest.

Swimmers and sea mounts pass beneath bridges, piers, and hulls. Airborne water entries draw
above decks and hulls until the 434 ms contact; submersion returns to the water-occupant layer. Raised-timber shadows, water
clipping, coastal wave masks, boat spray, and dragon altitude all affect visibility. Preserve
`draw()` ordering and paired Canvas save/restore operations. See [surfing](surfing.md) for
wave shape and occupant masking, and [world and travel](world-and-travel.md) for movement rules.

Rendering changes should keep effects tied to simulation state. Check whether an effect is
advanced during update or generated at draw time, especially when adding pause/reload behavior.

## Island scenery

`dist/scenery.js` draws the map's beaches, terrain, paths and landmarks. `islandGroundPlan()`
caches a fixed arrangement of sand, turf and ground details per island. `drawIslandGround()`
uses the original coastline for the waterline. The inset grass, stones, pools, peaks and
garden beds are decorative and leave walking, docking and swimming boundaries unchanged.

`drawHomeLandmarks()` paints the five discovery sites before the trees. `drawSunseedGarden()`
reads the existing garden upgrade to switch the beds and trellis from seedlings to flowers.
`drawOuterLandmarks()` uses each destination's ID to choose its scenery. Koi motion, glints
and ripples follow the map frame counter. `drawIslandBadge()` and `drawIslandTitle()` keep
the discovery state and names visible over the artwork.

`drawTreeSprite()`, `drawPineSprite()` and `drawPalmSprite()` paint the same trees during
normal play, fire and regrowth. Their local root positions match the burn and regrowth
anchors. Broadleaf crowns vary by map position so a regrowing tree keeps its colors.
`drawIslandTrees()` skips distant groves while fire and regrowth continue to advance.

`house()` draws both cottage upgrade states. `drawHipRoof()`, `drawPane()`,
`drawGlassDoors()` and `drawStripedAwning()` supply details for beach and activity
buildings. `drawRoadsideBuilding()` draws the learning centers and garages on Baja
and Redline Ridge. These helpers live in `app.js` and are called at draw time.
`flightSprite()` reuses `drawCrystalCavern()`, trees and building details for nearby scenery in cockpit
and skydive views, keeping simpler shapes for distant objects.

## Ocean surface

`drawOceanSurface()` paints the main map beneath coastal waves, wakes, timber shadows
and water occupants. `createOceanPattern()` builds a seamless tile once. Its light and
shade drift slowly with `SAILING_WIND` from northwest to southeast. `drawWindRipples()`
uses the same wind for faster crests and brief glints. Their positions and phases
come from fixed world cells and the map frame counter, so panning keeps the same
ripples in view and no weather state needs saving.

`drawOceanDepth()` darkens the outer sea. `drawIslandShallows()` follows the island
polygons with bands of turquoise, combining nearby coasts to avoid double tinting
channels. These layers are visual only. `deepWater()` defines gameplay depth and
the [coastal waves](surfing.md) still determine wave contact.

## Water entry animations

`airborneExplorerPose()` and `drawAirborneExplorer()` reuse the detailed shore explorer for
straight dives, forward rolls, and backflips. Dives extend both arms above the head and straighten
the legs; rolls and backflips pull the knees toward the chest, then open before entry.
`waterEntryFrame()` places each pose on its airborne arc and carries the body beneath the
waterline after the existing 434 ms contact. `drawWaterEntry()` clips the submerging body at the
impact surface, then fades into swimming. The existing 700 ms sequence, random style selection,
contact splash, movement path, pause behavior, and cleanup remain in the update code.

For skydiving, `advanceWaterChute()` in `skydive.js` tracks the wing separately
from the swimmer's impact. `drawWaterChute()` reuses the flight canopy colors
and keeps the lines and folded fabric under bridges and hulls during the swim.
After a climb, `chuteHaulFrame()` uses the shore explorer's hand positions to
gather the fabric in four pulls. Draw this pose on land or above the deck in
place of the walker or seated driver. On land, the goggle toss follows retrieval.

## Shore landings and climbs

`shorePoseFrame()`, `shorePoseTrack()`, and `drawShoreExplorer()` share a detailed articulated
explorer across `drawFastShoreTumble()`, `drawShoreRecovery()`, and `drawShoreClimb()`.
Poses use travel direction, body width, and height; `shoreScreenPoint()` preserves side-view
thickness and projects elevation upward. Falls tuck into a forward roll, open onto the ground,
and match the initial prone recovery pose. The roll and recovery keep the combined hip-to-knee
and knee-to-foot length under 6.5 pose units, as in the shore climb. Recovery keeps the breathing pause and head shake,
then plants the hands, brings a knee underneath, and stands.

During the climb, `fitShoreClimbArms()` moves the drawn body toward the planted hands and
bends the elbows so each arm segment stays within 3.5 screen-space game units. The hands
hold the shore edge while the near knee rises, then release one at a time as the leading
foot plants. The trailing leg comes underneath as the explorer stands. Movement timing, access checks,
goggle tosses, and reset/pause behavior remain owned by the travel update paths.

## Removing swimming gear

`goggleRemovalPose()` drives a hand-to-temple reach, pushes the goggles and snorkel above the
head, then swings the hand toward the water. At 280 ms, `advanceGoggleToss()` captures the release
point; the gear flies independently and splashes at 600 ms. The hand follows through and lowers
by 460 ms. `drawGoggleToss()` replaces the corresponding ordinary arm while the gesture is active,
including prone shore recovery. Held gear follows the explorer until release; the release point
and water target stay fixed afterward. The existing 1300 ms cleanup and profile/reset rules apply.

## Swimming characters

`drawSwimmerShadow()` layers soft shading beneath the head, torso and legs. The offset
stays screen-down through turns. Only the head shadow remains at rest, and paddling
on a board skips the swimmer shadow.

`drawSwimmingCharacter()` uses a shaped shirt with shoulders, a tapered waist, a waistband,
and shading that rolls with the arm stroke. `swimmingHandPose()` sets the reach for both hands
and their ripples. The elbows bend back as the hands recover past the shoulders.
`swimmingLegPose()` keeps leg lengths fixed through six alternating downbeats per arm cycle.
The thigh starts down while the heel is still rising. `projectSwimmingLeg()` foreshortens
each raised leg toward its hip before the
swimmer rotates, keeping the feet aligned with the hips through turns. `drawSwimmingLeg()` uses
joint height to fade submerged calves and feet and draw a waterline around each raised heel.
Kick splashes follow the projected toes on the downbeat. Surfboard paddling uses a smaller kick.
All poses derive from the existing swimming/paddling clock and effort. Idle swimmers still settle
to head-only treading, and existing wave clipping, underwater layers, and pauses apply.

## Boat motors and spray

`drawJetskiHandlebars()` and `jetskiHandleGrip()` share grip positions with the seated
rider’s hands and rotate into the rider’s turn on a short mount at the front gunwale. The elbows bend outward as the hands follow the grips. The jet ski rider straddles the seat with both feet planted on the deck just behind the hood.
The hood slopes up from the low bow into a narrow cowl beneath the handlebar pivot. It draws in front when facing the camera and behind when facing away.
Other vessels retain the wheel and seated leg pose.

On the water, the ski and rider bob together with distance traveled. The bounce grows to 2.2 pixels at full speed, and newly emitted jet droplets follow the outlet. Airborne motion uses the wave jump height.

The jet ski’s single stern trail and the yacht’s twin trails use `drawJetWashFoam()`
for spreading patches of foam and eddies. Side spray rises at the ski’s hull contact and falls into each spreading wake crest as short-lived foam.
Each side crest curls outward in tapered patches that break at different times.
More droplets lift off along the hull as speed rises, spreading aft and outward before landing.
As a turn tightens, the outside edge sheds extra droplets. A full-speed hard turn
throws nearly four times as many droplets from its outside edge as a straight run at the same speed.
The jet ski also has an engine-fed center
rooster tail from `advanceJetskiJet()` that shoots aft on a low arc without motor trim. The visible outlet and newly emitted droplets share the low, centered stern mount, hull lift, and direction from `jetskiNozzlePose()`.
The short outlet is faint at idle and becomes clearer at speed or above the water.
During an airborne spin, droplets inherit the ski’s takeoff velocity while the nozzle rotates with the hull. The jet draws through the shared
`drawBoatTrimSpray()` passes. Spray particles may carry an initial `z` elevation;
rendering and swept scenery reactions use it consistently. Airborne jet water drains
for 450 ms and droplets fall from the raised nozzle to the water. All jet clocks and
particles belong to `boatMotion`, advance only in simulation, and clear with its reset.


The ferry and fishing boat display twin outboards with trim-adjusted lower units. Spray uses
individual gravity-driven droplets carried by the boat’s motion, with varied launch speeds, fine
mist, and small landing splashes.

Outboards swivel together with steering, reverse their angle for reverse thrust, and direct spray
with the engines. The ferry carries larger outboards. Boarding a boat starts the motors with a brief
exhaust puff and a 0.55-second startup before propulsion engages.

The speedboat uses three coordinated outboards. Vessel performance and trim rules are owned by
[world and travel](world-and-travel.md).

The ferry, fishing boat, speedboat, and watersports tow boat share `boatHullWake()` for
attached foam and `recordHullWake()` for world-space wake emission. At low forward speed, water breaks at the bow. From 18% to 76% of each vessel's
trim-4 top speed, a smooth transition moves the contact aft along its hull edge as it planes.
Slowing moves the contact forward again. `drawBoatBowWake()` follows that waterline, while
`recordBoatMovement()` and `updateTowBoatMotion()` leave wave fragments at the same contact region. Existing fragments
stay in the water through turns and fade after stopping. The ferry uses 1.7× wider attached
foam and larger foam patches; its recorded fragments retain that size for broader, faster-spreading
whitewater arms as it plows through the water.
Reverse emits no bow foam.

The watersports boat uses `towWakeLoad()` to drive both its pitch and displaced
water. `towDeckHeight()` lowers the transom toward the waterline and raises the bow
with speed. The hull sides, deck, tower, and captain follow that slope.
`drawTowSternFoam()` washes over the low rail in a bank. At full tow speed the
crest width and prop wash scale reach 2.55 times their base values.
`towWakeSection()` uses the speed load saved with each hull sample to spread
two crests outward as they age. The tow wake builds smoothly beside the hull.
The lip curls and starts spilling about 60 pixels (roughly twenty feet) aft of the
transom, using the original contact offset and speed. Motor wash remains at the propeller. `drawTowWakeFace()` shades the dark inner trough,
white lip and longer outer ramp. `towWakeAt()` interpolates between the same
sections for the board, so turns and speed changes leave earlier waves intact.

Hull contact throws short airborne fans of spray through `drawBoatHullSpray()`, with more
droplets and greater height and reach as speed increases, including at neutral motor trim.
The spray derives from the age and recorded velocity of world-space wake fragments.
`drawBoatWakeArm()` connects successive world-space samples into two narrow, diverging
whitewater arms. A broad translucent wash supports each bright crest, with fine foam spilling
outward and dispersing as it ages. Gaps in recorded water samples break the ribbon.
All four vessels leave a widening, aerated propeller wash between the outer arms.
`ageBoatWake()` and `drawBoatWake()` accept each vessel's motion explicitly; the tow boat keeps
its own samples through rider release and leaves residual foam fading after docking. Its single
outboard uses `drawOutboardMotors()` with its own steering, power, and phase. `boatVelocityStep()`
supplies acceleration, braking, and coasting for both manual driving and the course-following tow boat.

Boat turns drive a damped roll through `advanceHullRoll()` and `boatRollTarget()`, using signed
speed times turn rate. The speedboat leans most, the ferry least; straightening, stopping, fishing,
and anchoring let the hull settle level. The tow boat uses course curvature and preserves its roll
when releasing the rider. Roll is transient simulation state and pauses with dialogs.
`beginBoatHull()` projects the deck, motors, chines, and V-shaped keel using heading and roll.
The shallow chine tapers inward to a raked, varying-depth keel, keeping the exposed bottom V-shaped.
`boatHullLift()` uses squared sine of bank so lift eases smoothly through level during turn reversals;
riders, motors, and cabins follow that lift. Back-face culling and water-surface clipping expose only
the raised, visible underside, so the
amount of bottom showing depends on the viewing angle.

On the fishing boat, speedboat, tow boat, and jet ski, `openBoatHullSection()` supplies
the surfaces for the paint bands in `OPEN_BOAT_PAINT`. The deck outline follows the same
edge as the hull and wake. Flat artwork such as planks, seats, and running lights uses
the deck transform. `boatFittingProjection()` places the fishing rods and bow rail,
speedboat windscreen, tow tower, and jet ski hood at their heights above that deck.
The windscreen and hood sit forward of their riders, while the tower sits aft, so
their drawing order reverses with the heading. These details use the existing deck,
windscreen, and tower repair steps.

In `dist/yacht.js`, `drawYachtHull()` lifts the hull bands, bridge, and split funnel
vertically on screen as the yacht turns. The deck, lifeboats, glazing, and pool rotate
with the ship while the explorer stays upright. The yacht and floatplane repair boats
share `drawWorkboatFender()` for the hanging tires along their sides.

On the map, `FERRY_DECK_RISE` raises the ferry deck, cabin and occupants together
above the other boats’ deck height. `ferryHullSection()` joins the deck edge to a
near-vertical side and a V that flattens toward the stern. The paint bands and
bottom are clipped at sea level so a turn exposes more hull on the high side.
The motor legs extend down from the raised covers while the prop wash stays at sea level.
`drawFerryDeck()` paints planking, a hatch and the bow winch in the deck plane.
`drawFerryRails()` splits the rail sections and life rings into far and near passes around
the cabin and rider. `drawFerryCabin()` projects framed windows, skylight, running lights,
striped stack and flag mount through `boatHullProjection()`, so the covered cabin turns
and banks with the hull. The pennant follows a breeze while parked and streams aft
underway. The stack emits wisps under power. These details appear with their parent
parts during repairs. `ferryArt()` orders the aft driver
and steering wheel against the cabin by heading: a bow facing down puts the opaque cabin
in front of the driver, while a bow facing up leaves the driver in front. Seated occupants use the full hull roll for their seat, bent legs,
steering wheel, and upper body at every heading. `beginBoatRiderLean()` projects torso elevation
with the same roll as `boatHullProjection()`; steering reversals follow the actual hull bank
until it settles onto the other side. `drawBoatRiderHead()` follows the banked neckline with
a rigid rotation so the head keeps its proportions instead of stretching with torso foreshortening. `drawBoatSteeringWheel()` supplies a mounted, spoked wheel that stays visible
when parked. Seated riders grip its rim, bending their elbows as they lean; the spokes turn with
outboard steering. The tow-boat driver has a matching wheel. World-space wakes and shadows stay
on the water. Boat shadows use soft oval footprints so a hard-edged shadow cannot resemble
a rectangular hull beneath the banked deck.

## Dragon animation and shadow

While walking, `addWalkers()` sorts the resting dragon with the explorer by ground position.
The name moves below the dragon when the explorer walks behind it.

`petDragonPose()` derives a render-only pose from the simulation phase and flight stage.
The wing wrists swing forward as the wings open. Two ribs fan out across each lavender
wing. The scalloped trailing edge also defines the outline of the shadow.
A ripple travels from the hips to the diamond-shaped tail tip in flight and fades near
touchdown. A violet highlight follows the curve of the tail.
Airborne legs tuck, swimming legs paddle, and the resting dragon breathes and blinks.
Landing progressively folds the wings and extends the feet.
Flight and swimming headings toward screen up/down blend into a dorsal view with
a top-facing skull, paired horns and two eyes. The same pose projects into the shadow.
Horizontal travel retains the side profile. The swimming waterline wraps around the body
as the view moves overhead. The violet body has a pale belly and three small scale marks.
The tapered muzzle has a straight jaw that fades from view overhead. Amber eyes sit beneath
angular brow ridges, with cream accents on the horns and fang.
The far horn passes behind the skull as the view turns. On northward headings the
rider sits farther back so the dragon's face stays visible above the rider.
The mouth remains anchored to the existing fire origin and collision sampling.

`drawPetDragonBody()` supplies the colored dragon and its ground silhouette from the same
wing, tail, body, leg, head, and horn geometry. The shadow follows heading, mirrored facing,
and the current wingbeat, compressed onto the ground with the existing altitude offset.
Its parts form one filled path so overlapping anatomy has uniform opacity. Fire, water droplets,
and the rider are drawn separately from this silhouette.

## Dragon fire and environmental reactions

If a standing explorer is in the pet dragon’s visible fire plume, a small flame flickers in their
hair for 0.65 seconds, then fades into rising smoke. The effect follows the head, is cosmetic only,
triggers once per breath, pauses for dialogs, and clears on explorer or age changes. Mounted riders
are excluded.

Dragon fire ignites trees touched by its plume, including pines and palms on outer islands. Burning
trees keep their original broadleaf, pine, or palm shape, darken, and burn away from the crown down
to ash over 4.2 seconds. Their rising flames use the dragon’s layered, rippling fire renderer,
including flame tongues and embers. Hit detection follows the dragon’s flight heading and altitude.
Tree fires pause for dialogs and reset with the dragon when changing explorers, age levels, or
resetting the adventure. After burning down, trees gradually grow from a small sapling back to their
original size over five minutes of active play, while the ash fades. Regrowth pauses for dialogs
too.

On Moonstone Island, a direct hit on the idle rocket starts a three-second countdown. The booster
erupts in a fireball and sends smoke rolling across the pad. As the rocket clears the pad, the
fireball fades into a downward exhaust plume. The rocket makes a half turn around its upright
axis, carrying the window, vents, panels, and fins around with it. The opaque hull hides details
as they pass behind it. The smoke trail disperses after liftoff.
`checkRocketDragonFireHit()` uses the same plume samples as the boat and scenery reactions,
including the dragon's heading and altitude.
Dialogs pause the launch.

Beach sunbathers use tapered swimwear, rounded articulated limbs, varied hair and sunglasses.
Resting poses vary between relaxed arms and hands behind the head, with occasional bent knees.
`drawSunbatherHead()` and `drawSunbatherTorso()` keep their appearance consistent while resting,
drying off, fleeing and swimming. `drawSunbatherTowel()` adds striped woven edges and fringe.

Dragon fire also ignites beach umbrellas, including those outside the camera view.
`burnableUmbrellas` registers the fixed umbrellas from `beachSunbathers()`;
`checkDragonFireSceneryHits()` shares the tree plume sampling, heading, and altitude checks.
`drawBurningScenery()` preserves each umbrella's colored canopy and pole while darkening and
consuming them from the canopy down over 4.2 seconds, with flames, smoke, and remaining ash.
Umbrellas stay burned for the session; reload, explorer/age changes, and adventure resets restore
them through the dragon reset path. Each canopy has a raised peak above its curved rim.
Ignition replaces that umbrella owner's spray/drying reaction with a fire reaction: they stand up,
wave both arms, and run toward the local shoreline before swimming just offshore.
`fleeingSunbatherPose()` derives travel from active reaction time, including offscreen updates;
they stay in the water until the dragon/beach resets. Dialogs pause burning and reactions.
Trees keep their existing regrowth.

Dragon fire also explodes the ferry, sponsored fishing boat, speedboat, and watersports tow boat when the plume
touches their hull or cabin. The hull stays visible while flames spread for 1.8 seconds, then erupts
into a detailed, smoothly shaded fireball with sparks, rolling smoke, and a water pressure ring.
Sixty-four recognizable pieces (planks, hull panels, glass, engines, rails, and seats) tumble along
gravity-driven trajectories. Each piece checks the shoreline at impact: sea impacts make individual
splash crowns and ripples, with wooden wreckage floating briefly and metal sinking; pieces on land
bounce, slide, and settle. Wreckage fades after 11.8 seconds, then a repair crew arrives at the home dock. Occupants drop
into swimming, and boarding stays blocked through reconstruction. Explosions respect the dragon’s
heading and altitude, pause during dialogs, and clear with explorer, age, or adventure resets.

Spraying a beach volleyball player interrupts that court: the sprayed player throws the ball toward
your position, then walks or swims to collect it and carries it back before play resumes. Balls that
land offshore float with small ripples. Repeated spray does not restart a retrieval; reactions pause
during dialogs and clear on explorer, age, or adventure resets. Boat spray passes in front of a
nearby dragon when the droplets are above his height, and behind him when he flies above them.

Effect entry points include `drawDragonFlame()`, `drawPetDragonFire()`, `drawPlayerHairEffect()`,
`createBoatBlast()`, `drawBoatExplosions()`, `drawBurningTree()`, `drawVolleySprayReactions()`,
and their advance/reset helpers. `advancePetDragonFire()` also owns independent `boatRepairs`
clocks and dispatches crews when debris expires, carrying any excess simulation time forward.
`advanceSwimming()` runs this effect update before activity/anchor early returns; its later
`advancePetDragon(dt, false)` updates the dragon without advancing fire twice.
`boatRepairFrame()` derives arrival, construction, and departure poses without mutation.
`boatBuildPlan()` orders the vessel's features; `boatBuildPart()` gives each feature two discrete
steps. `drawBoatRepairs()` draws the cradle and frame, then calls the matching vessel renderer
with the current build plan. Vessel renderers gate paint, deck, cabin walls/roof/windows/chimney,
flagpole/flag, windscreen/tower, wheel, and individual engines rather than clipping a finished sprite.
`drawOutboardMotors()` installs each engine's bracket/lower unit before its cowling;
`drawBoatSteeringWheel()` installs the column before its wheel. Normal rendering defaults to all
features complete. `drawBoatRepairWorker()` shares `drawLifeguardSprite()` with a work uniform
and suspended, hammering, jumping, or braced windsurfing poses. `boatRepairCrewPose()` derives
parachute descent and canopy folding, an 800 ms jump onto a water-fixed board, then accelerating
sail-off and a short final fade. `drawRepairParachute()` draws the canopy and suspension lines;
`drawRepairWindsurfer()` draws the board, upright mast, filled sail, boom, and wake.
`createBoatRepair()` selects independent clear-water departure routes with
`boatRepairWindsurfRoute()`; no crew collision or movement changes the explorer or repaired vessel.
`drawBoatRepairCrew()` draws all of this above the dock without mutating animation state.
Arrival remains 3 seconds; departure is 7 seconds. All crew/tool motion uses the repair clock,
so dialogs freeze it too.
Timing and recovery policy are detailed in [boats and fishing](boats-and-fishing.md).
`resetPetDragon()` clears tree fires, regrowth, boat explosions, repair crews, and hair effects; `resetVolleyball()` clears spray reactions.

## Beach lifeguards

`BEACH_LIFEGUARDS` places six elevated chairs at 1,280-pixel intervals with red-and-white sunshades
along the full coast. `advanceBeachLifeguards()` controls descending, running, waving, returning,
and climbing back up. `drawBeachLifeguards()` draws the chairs, guards, and waving reminder
inside `drawMainlandBeach()`. `drawLifeguardSprite()` supplies distinct front, back, left, and
right walking poses; facing follows travel and alternating arm/leg strides follow distance moved.
`lifeguardLadderPose()` traces a 1.5-second path from seat to top rails, down the sloped ladder,
and onto the sand. `drawClimbingLifeguard()` alternates hand grips and tucked knees facing the
ladder; returning guards walk to its foot and reverse the climb into their seats.
Animation uses simulation time, pauses for dialogs, and is not saved.
`sprayBeachLifeguards()` sweeps each boat-spray droplet against the guard’s visible sprite bounds using
the rendered `y - z` projection, including seated and climbing guards. Real maximum-trim spray
peaks below the seat height, so requiring that physical elevation would miss visible splashes. A splashed guard uses the same ladder/run/wave sequence without a text popup,
even when the boater owns a beach pass. The reaction lasts up to
12 seconds and ends early when the boater leaves the coast or vessel. Repeated spray does not
restart it. Spray checks use their own per-droplet cursor so other beach reactions still work.
`resetBeachLifeguards()` clears reactions and approach reminders on profile/age/adventure changes.
Dragon fire checks all six `burnableLifeguardChairs` using the shared plume hit test, including
stations outside the camera view. A chair burns to permanent session ash over 4.2 seconds.
`igniteLifeguardChair()` interrupts the guard's current action; they jump clear over 0.8 seconds,
then dig and shovel sand into a growing castle for 20 seconds of active play.
A sunbather in the castle footprint flees into the sea when digging starts, using the
same reaction as when the dragon burns their umbrella.
`lifeguardDigPose()` eases a 2.6-second reach/plant/press/scoop/lift/throw/recover cycle.
`drawDiggingLifeguard()` keeps staggered feet planted while knees, hips, torso and head follow
the effort; articulated elbows keep both hands on one rigid shovel. Sand stays on the blade
until the throw, then arcs onto the growing castle. The guard faces the castle throughout, bends at the hips and knees to dig,
and straightens to toss the sand forward.
All poses use active simulation time.
`advanceLifeguardRebuild()` then sends them up the sand steps over 1.5 seconds to sit facing
the ocean. `lifeguardStation()` makes the finished castle their new lookout, so warnings and
return trips keep working. The castle is sand and does not burn. Dialogs pause the sequence;
dragon reset, reload, and profile/age/adventure changes restore the original chairs and guards.
See [boats and fishing](boats-and-fishing.md) for pass access and approach behavior.

## Watersports riders and wakes

`drawWakeboardDeck()` draws the twin tips, deck graphics, and angled bindings.
It shares `WAKEBOARD_STANCE` and `WAKEBOARD_BOOT_ANGLE` with `watersportsRiderPose()`
so the feet turn with the board through 360, 540 and 720 spins. Each full
rotation includes a handle pass. A 540 opens the shoulders toward the rope
and lands with the other foot leading. As the rider slows,
`drawWatersportsRider()` pitches the nose up and moves the waterline from
the tail toward the middle of the deck in board coordinates.
`drawWakeboardShadow()` projects the deck outline and rider pose onto the water
with a fixed light direction. The shadow softens and fades as the board rises.
`towPinScreen()` projects the ski bar fitting with the same deck height and roll
as `drawTowTower()`. The active boat draws before the rope so the connection
stays visible during towing, release, and recovery.
During recovery, `pickupLine()` supplies the same curved path for drawing and
grab detection. `drawWakeboardPickup()` eases the line down from the ski bar
and joins the projected samples with smooth curves at their midpoints.
The handle follows the tangent at the free end as the line
trails inside the turn and straightens under load. `advanceHandleSkip()` varies
the loose handle’s bounce height, tilt and time between impacts. Only the drawn
rope end lifts, keeping pickup range stable. After release, `advanceLooseHandle()`
lets water drag hold the handle back until the line tightens, then reels it in
during docking.

Waterskis and wakeboards also use `recordHullWake()` and `drawBoatWake()` for their own
world-space whitewater arms, central churn, and speed-driven airborne spray. They
share the smaller `board` hull profile with surfing, independent of the tow boat. The optional
sample scale reduces contact offsets, sample spacing, crest spread, wash size, and spray
height/reach to 55% for skis and 45% for the board. `watersportsRiderWake` follows actual
rider movement independently of the tow boat, pauses with dialogs, and fades through
`ageBoatWake()` after release or a crash. An airborne board stops emitting samples.
The first pair after landing breaks the trail across the jump. Watersports resets
clear the residual samples.

`watersportsRiderPose()` and `drawWatersportsRider()` use fractional character primitives
for detailed heads, life vests, jointed knees/elbows, and hands gripping the tow handle.
The shoulders follow the tow direction and spin, with less visible width in profile.
The vest follows the spine, sleeves extend toward the elbows, and the head draws
over the arms and grip. Rear views place the grip behind the vest.
Skis use a parallel stance; board bindings use a sideways stance. Feet stay on the equipment
while distance-driven knee compression and body bob absorb water chatter. A damped lateral
lean follows rider velocity relative to the boat. `advanceWakeboarding()` owns the transient
phase and lean, so dialogs freeze animation and drawing never advances it. `drawTowEquipment()`
shares curved tips, edge highlights, graphics, and bindings with the release animation.

Watersports riders use a low hip and compact knee bend; the tow grip follows the chest
at a short bent-arm reach, keeping limb proportions compact through turns and body bob.
During a jump the board pitches with vertical speed, the knees tuck and the grip
rises with the torso. A shadow marks the board's position on the water. Touchdown
compresses the legs and sends spray out from the landing point. A cushioned
landing on the opposite wake reduces knee compression and spray height.

## Action buttons

Action buttons share the Catch Wave control's gently rounded rectangular shape.
`--action-button-radius` in `style.css` sets the shared 6px corner radius; the final
button rule keeps it consistent across activity controls, dialogs, and map panels.

## Verification

See [browser verification](testing.md#browser-verification). Check camera edges,
layering above and below structures, paused frames, effects lifecycle, and
recovery after profile, age, or adventure changes.
