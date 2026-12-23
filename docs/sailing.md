# Sailing

## Dock, controls, and session

Buy a windsurfer for 50 crystals in Fishing & travel or at the Sailing dock on
Moonwater Island, west of the Watersports dock. Ownership follows the other watersports
gear: per explorer and age, retained on reload and removed by adventure/profile resets.
E or tapping the dock buys it first; a second interaction launches into its clear berth.
Up/W accelerates, Down/S brakes, and Left/Right or A/D steers. Touch arrows use the same
controls; X/Escape or Return to Sailing dock ends the session safely on the pier.
Windsurfing uses strenuous energy scaling and returns to this dock on exhaustion.

`drawWindsurferRack()` shows the board, boom, rolled sail and mast on land just east
of the pier. The rack stands empty while the windsurfer is in use or left in the water
after a crash. Buying and launching still use the dock.

`windsurfSession`, `startWindsurfing()`, `advanceWindsurfing()`, and `finishWindsurfing()` own
the session. Swimming marks the water occupancy, while the dispatcher bypasses swimmer
movement and sea mounts. Windsurfers can sail, land jumps and remount in both shallow
and deep water. Swept board hull checks still detect islands, piers, bridges, other boats
and the outer world boundary. Saves record the safe dock position; activity resets clear the session.

## Crashes and remounting

Impacts call `crashWindsurfer()` instead of simply setting speed to zero. The board
stops at the last clear hull position; the rider releases both hands and pitches forward
with their incoming horizontal velocity. `advanceWindsurferCrash()` applies gravity,
ground drag and a splash on water contact. On land the rider uses the same prone,
shake-off and stand-up animation as a fish ride landing, then can walk away. In water
the rider collects themselves, then can swim freely, including climbing ashore.
The collapsed rig stays at the impact site.

`windsurferFlightClear()` permits high jumps over low obstacles, checks timber below
10 units and boats below 24, and restores full hull checks near the surface. A blocked
low flight or touchdown starts the same momentum wipeout. E or **Get back on windsurfer**
remounts a board within 180 world units. An early press queues the remount until
recovery finishes. The swimmer uses ordinary strokes on the way back, then climbs
onto the board and lifts the rig. An obstructed board is retrieved to nearby clear water,
facing away from impact. Remounting rechecks hull clearance before restoring sailing
at zero speed. Repeated E does not restart recovery.

X or Escape returns to the dock during the ride. After recovery, ordinary walking and
swimming controls apply. Active windsurfing saves at the Sailing dock and pauses in
dialogs. A parked windsurfer lasts for the current visit and clears on relaunch, reload,
profile or age change, or reset.

## Wind and sail trim

The wind always blows from northwest to southeast. A sailing-only compass HUD shows the
source and direction, plus the current sail-handling stage. `windsurfDrive()` makes a beam
reach fastest at 175 world pixels/second, reduces downwind speed, and removes thrust inside a 40-degree head-to-wind
zone. Coasting bleeds speed in this zone; low-speed steering remains available to turn out.
Press T or Sheet in while sailing within about 12 degrees of a beam reach to bring
the clew in and gain up to 40% more speed (245 world pixels/second on a perfect reach).
Press again to ease the sail. Trimming builds and releases gradually; turning away from
the reach, braking, or flipping automatically eases it. The trim button is disabled
outside this heading window, and the wind HUD announces the available boost. Modal dialogs
pause trim along with sailing. Trim is session-only and resets with the session.

## Wave hops and landings

Space or the Jump button launches a wave hop when sailing offshore from Mainland Beach
at 60+ world pixels/second, within the visible 25–350-unit surf belt. `windsurferJumpWave()`
samples the same crests as `drawBeachWaves()`; meeting a larger breaking crest boosts
launch velocity and airtime. Press Space or Front flip again on any jump to attempt one 360° forward loop.
`windsurferCanFrontFlip()` permits the attempt regardless of remaining airtime. The
820 ms rotation must finish before touchdown: smaller hops or late presses wipe out
if the roll is incomplete, preserving its impact orientation and forward momentum.
The outcome uses the exact water-contact time, including when touchdown and roll
completion occur in the same simulation step. E recovers through the usual collect-yourself
and remount sequence. Key repeats cannot start or restart a roll.

`advanceWindsurferAir()` owns ballistic height, one loop per jump, and landing spray.
Airborne travel retains launch heading and momentum, uses height-aware swept hull checks,
and emits no hull wake. The complete solved rider, board and rig rotate together around
the cross-board axis during projection; sail occlusion uses the rotated camera ray.
The shadow remains on the water. `windsurferBoardPose()` kicks the nose upward on
takeoff. The rider bends their knees and leans toward the tail with the sail raked aft.
The board holds its raised bow on descent and touches down on the tail.
`advanceWindsurferLanding()` settles the bow over several hundred milliseconds while
the rider and rig ease upright. The strongest burst of spray comes from the tail,
with progressively finer spray as the rails and nose settle. The tracked peak height and downward
impact speed scale droplet count, size, reach and water rings; higher jumps make a
significantly larger splash. Completed rolls return to this tail-first landing attitude.
Landing restores normal sailing with a small speed loss. `advanceWindsurferWaves()` detects the same visible crest
crossings as boats and passes a board-sized hull through `advanceBoatWaveSpray()`.
`windsurferSprayEffect()` supplies independent particles, half-sized droplets/mist,
scaled water rings and fewer particles per section to the shared boat emitter/renderers.
Spray starts at whichever end meets the crest first. A passing swell can catch
the tail of a stationary board. Each section emits from the raised rail as the
crest passes it. The spray clips behind the narrow deck and stops emitting high
in the air. Jump landings use `emitBoatWaveSpray()` too.
Existing particles fall and fade while sailing or stopped; dialogs freeze them, and
session cleanup removes them. Dialogs pause flight; exiting, exhaustion, profile/age changes,
and resets clear it with the session. Saves retain the safe dock, never an airborne pose.


## Planing and wake

`windsurferWavePose()` samples the unbroken face near the nose, center and
tail, even at rest. It shares `beachWaveFaceHeight()` with the map renderer.
The face rises and narrows toward the barrel, pitching the board more steeply
on approach. The tail follows over the back. `windsurferRig()` pivots the
board and rider together while the mast joint absorbs most of the pitch.

As the lip peels across the board, a slow rider settles into the whitewater.
`windsurferDrySail()` intersects the tilted cloth with the local wash height
before projection. The dry area is excluded from the foam pass. At 100 world
pixels/second with at least 30% of the heading across the crest, the board
planes over the break. Airborne boards also clear it. The wake, fallen rigs and
parked boards stay below the foam. Wave lift leaves jump controls, collision
height and landing physics unchanged.

As speed builds the hips settle toward the rear foot and lower into a loaded stance.
The rear leg bends under the rider while the front leg extends; during a foot switch the
hips return toward center. The mast rakes toward the tail as speed increases.
Sheeting in adds rake and draws the clew closer, keeping the hands on the rider-facing rail.
The freeride rig reaches about 37° of aft rake at maximum speed and full trim; the
mast foot stays attached to the board and the rig comes upright during a flip for boom clearance.
At low speed the bow pushes a crest of foam down both rails. Above 40 world
pixels per second, `windsurferWaterPose()` gradually shortens the wet length
until only the last three board units (about a foot) touch at full speed.
`drawWindsurferBowWake()` and `recordWindsurferWake()` use the same hull outline
and wet length so the crest and trailing foam move aft together. As the nose rises,
the crest fades into narrow tail spray. Irregular skips lift the board, feet and
rig together, interrupting the foam and varying the spray on landing.
The shared boat wake renderer respects these gaps instead of joining across skips;
ordinary boat wakes keep their continuous strips.
Rig handling briefly reduces drive. `advanceWindsurfing()` uses steps of at most 20 ms.

## Rider pose and sail flips

At rest the rider holds the front grip and bends at the waist with the hips
over the windward rail. The rear elbow tucks behind the ribs as the torso bends,
with the forearm hanging vertically. The sail swings out
to about 79° across the board and the clew dips into the water. As speed builds,
`windsurferSailPose()` brings the sail up and in while the rider straightens
and swings the forearm up to the aft grip.
The clew is raised by 22 world units per second and the back hand closes on the
boom by 30. Slowing down reverses the motion. Turning through a wind axis brings
the rig upright for the handoff, then the new back hand releases at idle.

`windsurferRig()` rotates the sail and boom together about the mast foot. `drawWindsurfer()` directly reuses
`drawSurfShortboard()` from surfing, including the rails, tail, deck colors and graphics.
`drawWindsurferDeck()` adds grooved traction pads, paired foot straps, and a slotted
mast track in board coordinates. The Sailing dock rack uses the same fittings.
`drawWindsurfer()` uses the projected deck axes to shade the near edge through
turns, wave pitch and loops. The water shadow stays below the board as it turns.
`windsurferRiderPose()` solves the skeleton in world space before projecting it onto the
screen. At low speed both feet stay close together near the mast on the upwind rail.
As the board planes, the stance progressively widens, with the rear foot moving aft
and the hips following. Two 5.4-unit leg segments form each bent leg.
The pelvis follows the span between the actual feet as they switch, so each leg remains
attached on its own side rather than crossing toward the other foot. Knees bend forward with the toes, using a continuous pole that does not flip when the
pelvis turns. Rounded kneecaps and short hems keep the calf silhouette natural; legs
render far-to-near by world depth.
Each arm has fixed 6-unit upper/lower segments through `windsurfJoint()`. The shoulder
position fits the held grips before solving elbows, rather than stretching arms. A shorter
boom and a windward-raked mast keep both grips within reach. Sail load shifts the hips
upwind and bends the knees; releasing pressure reduces lean, while steering adds a small
weight shift. The torso remains compact. The shoulders, chest profile, head and gaze follow the board
heading while the feet and weight stay on the upwind side. The head uses the shared
continuous boat-driver face renderer, including a back-of-head view when sailing north. Sleeves, shaped
vest panels, hands, neck and hair share the joint positions. The renderer compares each
arm’s reach with the shoulder in the camera direction to layer it behind or in front of
the torso and head as the rider turns or changes grip.

The freeride sail has a curved luff, broad swept head, rounded leech and low curved
foot. `drawWindsurferPanels()` projects the star, chevrons, battens, and window
highlights from sail coordinates using `sailPoint3()`. The cubic outline clips
the print and defines the rider occlusion boundary. All fabric panels stay opaque.
The padded boom grips follow `rail3()` and the rider's waist harness follows the
hip and shoulder joints. The boom has two curved rails, one on
each side of the fabric. Each rail follows one quadratic curve from the clamp ahead of the mast to the clew.
The tight forward bend gradually straightens aft. Hand grips sample that same curve. The current tack sets the rider’s boom rail through trim, jumps and loops. Only catching
the new front grip during a sail flip switches the rider to the opposite side. `windsurfSailSide()`
classifies geometry against the actual sail plane and camera projection. Arms split at
plane crossings, and `withWindsurfSailOcclusion()` clips only their hidden overlap with the
fabric. When the mounted rider is on the far side, the same curved outline clips
the entire silhouette, including fingers and sleeves during a grip exchange.

Crossing either wind axis starts an 1100 ms sail flip through `advanceWindsurferRig()`:
the back hand releases to let the clew swing around the bow. The old front hand guides
the mast while the released hand catches the opposite boom rail near the mast, becoming
the new front hand. Once that grip is secure, the old front hand opens and reaches aft
on the new rail. Every transition uses the same two-step sequence in
`windsurferFootPose()`: the back foot steps forward onto the new side, alongside the old
front foot. Both feet briefly stand shoulder-width apart and point at the nose. The old
front foot then steps aft onto the new side while the new front foot stays planted.
Only one foot lifts at a time; the hips move forward over the temporary parallel stance,
then settle aft again. Both steps stay within the deck.
The new lead foot persists for the next tack, and stepping shares the paused flip clock.
`windsurferSailPose()` interpolates the swing and grip exchange without
snapping. The boom takes the long arc around the bow, away from the rider standing behind the
forward mast, rather than sweeping through their torso on the shorter sternward arc.
Tack hysteresis prevents repeated flips while hovering near a wind axis. The flip
clock and hand roles are session-only, pause in dialogs, and clear with the sailing session.
Departing repair crews share the board, wind-oriented rig and rider artwork. `recordWindsurferWake()` supplies
the shared boat wake renderer at 0.42 scale, retaining spreading foam and spray without
motor wash. Player and crew wakes have separate simulation-owned samples, age while stopped,
and pause in dialogs. Drawing does not advance their clocks.

## Verification

In `tests/game.test.cjs`, search for `windsurf` or `Sailing dock`. Check purchase
ownership, keyboard and touch controls, collisions, safe exit on exhaustion, and
dock reloads. Use [browser verification](testing.md#browser-verification) for
board, rider, and sail motion. See the [activity integration checklist](activities.md#integration)
for shared requirements.
