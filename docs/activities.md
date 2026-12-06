# Activities

## Code map and integration

In `dist/app.js`: `nearWatersportsDock()`, `updateWakeboardUI()`, `startWakeboarding()`, `buyWakeboard()`,
`buyWaterskis()`, `canCallWatersportsBoat()`, `callWatersportsBoat()`, `advanceWakeboarding()`, `finishWakeboarding()`, `resetWatersports()`,
`startVolleyball()`, `hitVolleyball()`, `advanceVolleyball()`, `leaveVolleyball()`,
`resetVolleyball()`, `startFrisbee()`, `frisbeeAction()`, `advanceFrisbee()`, `leaveFrisbee()`,
and `resetFrisbee()`.

The `wakeboardRide`, `volleyball`, and `frisbeeGame` globals own active sessions. Their updates
are dispatched through `advanceSwimming()`; keyboard and touch handlers provide matching actions.
Changes must account for `nearby()`/`interact()`, UI availability, entry exclusions, draw order,
safe exit positions, and cleanup in profile/age/reset handlers.

Surfing has its own [document](surfing.md). Boat access and beach anchoring are documented in
[world and travel](world-and-travel.md); persisted ownership is in [saves and profiles](saves-and-profiles.md).

## Watersports

Buy waterskis for 100 crystals or a wakeboard for 25 crystals in Fishing & travel
beneath the Watersports equipment heading, alongside owned status. Purchases stay in this menu;
there is no separate equipment popup. Watersports gear is not listed in Island upgrades. At the Moonwater dock,
normal bottom-screen actions show Start wakeboarding (E) for an owned wakeboard and Start
waterskiing (R) for owned waterskis. Both actions appear when both are owned; either launches
directly without an equipment chooser. E and R work at the dock while a button has keyboard focus.
While the empty tow boat is away, Call watersports boat (E) replaces the launch actions
at the dock. The button and keyboard command bring it straight back to its berth for another
ride, without spending energy or crystals. A blocked berth must be cleared first. The call
is unavailable during a ride, recovery, dialogs, or boat destruction/repairs. When the Woodland Bridge crosses the
usual launch position, the rider starts closer to the tow boat with slack in the rope.
Waterskis appear as twin skis and use the same towing controls. Both purchases save per
explorer and age level. The boat automatically follows the center of the island channel to a
repeating open-water circuit with over 200 pixels of island clearance. WASD/arrows control the
wakeboarder; momentum and stern-mounted rope tension carry the rider through turns. X / Finish
wakeboarding animates the rope dropping and the rider settling into the water, then resumes swimming
at your current position while the empty boat returns to the dock. Hitting an obstacle releases the
rider while the empty boat finishes its programmed route and docks; land crashes use the shark
tumble, prone pause, head shake, and get-up animation. The tow boat uses the same acceleration/coasting helper, hull roll, outboard steering,
planing waterline, hull spray, spreading whitewater, and prop wash as the owned boats. Its
own motion and wake samples stay independent of the player's parked vessel. Course lookahead
slows it before bends; shared swept hull checks stop it before land, timber, or another boat.
The return approach gives the dock more clearance, brakes before the final low-speed docking
maneuver, and leaves foam fading in the water after it parks. Dialogs pause the motion and wakes;
profile, age, and adventure changes clear them. Board ownership and safe reload positions are saved.

## Sailing

Buy a windsurfer for 50 crystals in Fishing & travel or at the Sailing dock on
Moonwater Island, west of the Watersports dock. Ownership follows the other watersports
gear: per explorer and age, retained on reload and removed by adventure/profile resets.
E or tapping the dock buys it first; a second interaction launches into its clear berth.
Up/W accelerates, Down/S brakes, and Left/Right or A/D steers. Touch arrows use the same
controls; X/Escape or Return to Sailing dock ends the session safely on the pier.
Windsurfing uses strenuous energy scaling and returns to this dock on exhaustion.

`windsurfSession`, `startWindsurfing()`, `advanceWindsurfing()`, and `finishWindsurfing()` own
the session. Swimming marks the water occupancy, while the dispatcher bypasses swimmer
movement and sea mounts. Windsurfers can sail, land jumps and remount in both shallow
and deep water. Swept board hull checks still detect islands, piers, bridges, other boats
and the outer world boundary. Saves record the safe dock position; activity resets clear the session.

Impacts call `crashWindsurfer()` instead of simply setting speed to zero. The board
stops at the last clear hull position; the rider releases both hands and pitches forward
with their incoming horizontal velocity. `advanceWindsurferCrash()` applies gravity,
water/ground drag and a splash for water contact. The rider then pauses to collect
 themselves. A water landing then enters a normal steerable swim state while the board stays in place; arrows/WASD move the swimmer, E starts recovery, and X returns to the dock. The rig collapses separately while the articulated rider leaves the board.
`windsurferFlightClear()` permits high jumps over low obstacles, checks timber below
10 units and boats below 24, and restores full hull checks near the surface. Touchdown
also checks the complete hull before accepting a landing. A blocked low flight or
landing starts the same momentum wipeout. Controls cannot launch, trim or steer during
the fall. E or Get back on queues `remountWindsurfer()`; early presses wait for the
fall and 700 ms collect-yourself animation. In water, `drawSwimmingCharacter()` renders the ordinary idle tread while collecting
and waiting, and the ordinary swimming strokes while returning to the board.
The crash owns independent stroke/wake state, advanced through shared
`advanceSwimmingStroke()` and `recordSwimTrail()` helpers; the usual swimmer state
is preserved. The swimmer continues into the first part of the mount, then the
articulated climb emerges from the water instead of beginning from a standing pose.
Land and timber recovery retain their articulated poses. The rider returns to the board, lifts
the rig and steps aboard one foot at a time. Fixed-length limb solves keep the hands
and knees natural through the climb. A board stranded on an obstacle is retrieved
to nearby clear water, facing away from the impact. Remounting rechecks hull clearance
before restoring sailing at zero speed. Repeated E does not restart recovery. Without E
the rider stays ready; X/Escape or Return to Sailing dock still ends the ride. Crashes pause in dialogs, retain safe-dock saves
and ownership, and clear with exit, exhaustion, profile/age changes and reset.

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
takeoff, holds a raised bow on descent, and pivots around the tail at first water contact.
`advanceWindsurferLanding()` settles the bow over several hundred milliseconds while
the shared splash progresses from tail to nose. The tracked peak height and downward
impact speed scale droplet count, size, reach and water rings; higher jumps make a
significantly larger splash. Completed rolls return to this tail-first landing attitude.
Landing restores normal sailing with a small speed loss. `advanceWindsurferWaves()` detects the same visible crest
crossings as boats and passes a board-sized hull through `advanceBoatWaveSpray()`.
`windsurferSprayEffect()` supplies independent particles, half-sized droplets/mist,
scaled water rings and fewer particles per section to the shared boat emitter/renderers.
The spray sweeps from bow to tail as sections cross water, clips behind the narrow deck,
and stops emitting high in the air. Jump landings use `emitBoatWaveSpray()` too.
Existing particles fall and fade while sailing or stopped; dialogs freeze them, and
session cleanup removes them. Dialogs pause flight; exiting, exhaustion, profile/age changes,
and resets clear it with the session. Saves retain the safe dock, never an airborne pose.


As speed builds the hips settle toward the rear foot and lower into a loaded stance.
The rear leg bends under the rider while the front leg extends; during a foot switch the
hips return toward center. The mast rakes toward the tail as speed increases.
Sheeting in adds rake and draws the clew closer, keeping the hands on the rider-facing rail.
The freeride rig reaches about 37° of aft rake at maximum speed and full trim; the
mast foot stays attached to the board and the rig comes upright during a flip for boom clearance.
`windsurferWaterPose()` raises the nose as the board planes, reducing the wet length
from the full hull to its last three board units (about a foot). Irregular, speed-scaled
skips lift the board, feet and rig together. `recordWindsurferWake()` uses that same
contact model to emit narrow tail foam, omit airborne samples and vary landing spray.
The shared boat wake renderer respects these gaps instead of joining across skips;
ordinary boat wakes keep their continuous strips.
Rig handling briefly reduces drive. `advanceWindsurfing()` uses steps of at most 20 ms.

`windsurferRig()` keeps the mast forward and the clew aft. `drawWindsurfer()` directly reuses
`drawSurfShortboard()` from surfing, including the rails, tail, deck colors and graphics.
`windsurferRiderPose()` solves the skeleton in world space before projecting it onto the
screen. The stance rests on the upwind rail; two 5.4-unit leg segments form each bent leg.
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
vest panels, hands, neck and hair share the joint positions.

The freeride sail has a curved luff, broad swept head, rounded leech and low curved
foot, with dark battens and orange and pale panels. Its cubic outline also defines
the rider occlusion boundary. Sail fabric and inset panels use opaque colors. The boom has two curved rails, one on
each side of the fabric; both hands target the rail facing the rider. `windsurfSailSide()`
classifies geometry against the actual sail plane and camera projection. Arms split at
plane crossings, and `withWindsurfSailOcclusion()` clips only their hidden overlap with the
fabric. Both arms, sleeves and hands respect this mask; there is no always-visible arm.

Crossing either wind axis starts an 1100 ms sail flip through `advanceWindsurferRig()`:
release the back hand, guide the clew around the outside of the bow with the front hand, then regrip and
exchange hand roles and lead foot. Every transition uses the same two-step sequence in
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

## Beach volleyball

Mainland Beach spans the southern edge of the map, with colorful umbrellas, sunbathers, strolling
visitors, and three volleyball courts. Walk up to any intact court and press E / Play volleyball to join a
doubles match with your selected character and an AI beach teammate against two beach players.
WASD/arrows move, Space / Enter / Hit times a return, and X / Escape leaves. A landing ring guides
returns, ball arcs and the net affect play, and the first team to five wins. Matches can be replayed
and preserve access to your anchored boat. A compact top-center scoreboard shows both team
scores; play and leave actions remain in the bottom controls. Game messages are announced to
screen readers without a persistent instruction panel.

If dragon fire burns through a net, the four players switch to beach soccer on that court
and pass a ball between two small goals. Other courts keep playing volleyball. The net
returns when the dragon scenery resets or the game reloads.

## Frisbee

Mainland Beach walkers face their direction of travel and turn at either end of their stroll. Some carry frisbees. Stand near one and press X to play catch. Move with
WASD/arrows, press X to throw or catch a nearby disc, and Esc to leave. The compact top-center
scoreboard shows the current catch streak and best streak, with play and leave actions below.

## Verification

See [testing](testing.md). Focus test names on `wakeboard`, `waterski`, `watersports`,
`volleyball`, `frisbee`, `windsurf`, or `Sailing dock`. Verify launch eligibility, controls and touch equivalents, exit,
safe saves, profile/age cleanup, and boat access after returning to the map. For watersports,
check both equipment choices, rope release, collision recovery, and the empty boat returning.

## Moonstone Spaceport

Moonstone Island has a Space Museum west of a rocket launchpad and boarding ladder. Sail to its
existing dock and step ashore. E / the nearby action visits the museum or rocket. A permanent
rocket ticket costs 250 crystals once per explorer, across age levels and adventure resets.
Each correct museum answer earns one launch fuel (maximum 999 stored) and restores 50 energy;
wrong answers can be retried and a completed exhibit cannot award twice before moving on.
There are 20 reusable multiple-choice questions each for ages 9–10 and 11–12, with explanations.
The museum cycles all exhibits in order, independently per age. It does not alter math discovery
IDs, crystal rewards, or solved progress. Science references are linked inside the museum.

`dist/rocket.js` loads before `surfing.js` and `app.js`, sharing the classic-script game bindings.
`rocketSession`, `advanceRocket()`, `rocketKey()`, `drawRocketGame()`, and `drawRocketWorld()` own
flight, input, and rendering. During boarding, the explorer alternates handholds and footholds on the ladder, then steps across the gantry toward the cabin before the captain’s cockpit opens
onto blue sky and occasional birds. Hold Space / Hold to launch for 10 uninterrupted seconds.
Fuel is consumed at ignition; climbing down before ignition costs none. The sky darkens, stars
appear, and the cabin jitters. Releasing thrust during ascent starts a fall, safely evacuates the
explorer, reuses `createBoatBlast()` / `drawBoatExplosions()` artwork, and starts a free 22-second
crew rebuild. Its independent clock does not register or damage a boat. The pad blocks boarding
until rebuilding completes; the ticket remains owned, and the failed launch uses its fuel.

Dragon fire can launch the unoccupied rocket from the map. This launch uses no ticket, fuel, or
rocket activity energy. Boarding is unavailable during the countdown, ascent, and twelve-second
rebuild. The launch clears on reload, profile or age change, and adventure reset.

Successful ascent starts Moonstone Star Patrol. Hold Space to fire and steer horizontally with arrows or A/D, or hold and drag on the canvas to steer and fire. Each sector cycles through scouts, paired dives, a ten-second comet bonus, and a flagship that sights the ship’s position with a dim targeting ray for one second before firing a bright laser along that path. Clear the flagship formation to continue into a faster sector with the same score and remaining shields, explore the planets, or return. Formation targets score 100, divers 200, and flagships 1,000. Every third consecutive diving kill earns 300 extra points and clearing all comets earns 500. Three hits trigger capsule recovery, with brief immunity after each hit. Active patrol uses the rocket energy rate. The checkpoint pauses energy use.

Comet tails use the shared `drawDragonFlame()` animation and point back along the figure eight. Shot impacts spark on surviving targets. Destroyed targets shed fragments and a fading shockwave, with a larger blast for the flagship that continues into the checkpoint.

Returning from patrol or its checkpoint starts with an exterior dive. The rocket banks away from its current lane toward Earth, then the camera swings alongside and enters through the side window. The cockpit shakes more as Earth approaches. The globe projects the minimap’s island coastlines onto its visible hemisphere and turns from the main island toward Moonstone. Manual return, depleted shields, and energy exhaustion share this approach and the existing splashdown timeline.

In cockpit exploration, arrows / WASD / touch arrows steer the forward-moving cockpit past the Sun, Moon,
and planets. Flight uses the moderate three-minute energy scaling. R / Return to island animates
a cockpit button press, Earth centering and approaching, re-entry, water landing, a look up at the circular pressure hatch as it unlatches and swings open to daylight,
and the selected explorer pulling up on the rim, planting a knee and standing on the floating capsule before launching with the shore jump’s backflip. At splashdown the launchpad crew starts the same twelve-second reconstruction used after the explosion clears. Boarding resumes when repairs finish. The capsule bobs for five seconds, sinks over six seconds, as a moving waterline clips the hull. Foam narrows around the hatch, trapped air breaks into bubbles, and the last ripples spread after the vessel disappears. The shared water-entry animation carries the explorer into the impact splash and normal swimming. Energy exhaustion
starts automatic return from space or a safe failed launch during ascent; recovery animations
use no energy. Swim toward the open shoreline to climb back onto Moonstone. Rocket recovery saves safe launchpad ground. Modal dialogs
pause flight and effects; profile, age, and reset cleanup clears transient sessions and repairs.

Checks: `node --test --test-name-pattern=rocket tests/game.test.cjs`, plus directly affected energy,
profile, persistence, island access, and explosion rendering checks. Browser checks should include
held and released thrust, keyboard/button-focus input, museum questions, hatch exit, and swimming
back ashore.

## Carnival Yacht and waterslides

Whispering Island’s south pier sells an explorer-wide Carnival Yacht pass for 500 crystals.
Dragon fire closes the yacht for three minutes while a seven-person crew rebuilds it. Existing passes remain valid.
Press E to buy it and board, or to reboard with an existing pass. The captain cruises a
sheltered loop automatically. W selects Waterslides and X returns to the dock. The same
actions have onscreen buttons. Twin waterjets leave a turbulent trail that follows the turn. Cruising costs no energy.

A raised chase camera follows just behind the seated explorer, keeping the rider and upcoming turns in view. The near flume wall hides any part of the rider it passes in front of. The rider sits feet-first with bent knees and leans from the hips as the flume banks. The flume takes 20 seconds at cruising speed. Hold the left or right arrow, A/D, or the onscreen arrows to steer. Release to drift back toward the middle. Banking high on the outside wall of a bend builds speed, widening the wake and throwing more spray off the rider’s feet and calves. A faster exit sends the rider higher, with extra height for a timed Space jump. At the lip the rider unfolds from the seated pose. Spins and flips tuck at the hips and knees. A missed jump pitches the rider chest-first with arms spread, and that pose continues into the splash. Each queued spin or flip completes before impact. The explorer plunges through a crown of spray and resurfaces inside expanding ripples before the scorecard appears. Press Space once during the final 360 milliseconds when “Jump now!” appears, then chain
up to three arrow presses in the air. Left and right spin, up and down flip. Consecutive
identical inputs count once. An early, late, or missed press sends the rider flailing into a bellyflop with a wider splash and locks out tricks for that run. Judges give two landing points, two for jumping, one per trick,
and one per distinct trick, up to ten. Each point earns two crystals. X on the scorecard
starts an ordinary swim back to Whispering Island. Waterslides use watersports effort and
exhaustion returns the rider to the pier. See `dist/yacht.js` for activity input, route,
simulation, scoring and rendering.

## Baja Bonanza quad racing

Swim ashore at the northwest mainland and walk to the quad hut. The first race costs 50
crystals and buys a permanent quad for the explorer. Return to the hut for free replays.
Each race randomly selects one of five dirt circuits. The entire circuit stays in view.
The orange quad with the white marker is yours. The HUD shows speed as a percentage of
full throttle speed and your current place.
Use Up or W for gas, Down or S to brake, and Left/Right or A/D to steer relative to your
heading. Touch players can hold gas and steering together. Dirt allows sideways slip,
banked turns give extra grip, and the ridges launch a fast quad into the air. Mesa Oval and
Copper Canyon each have a tabletop with a takeoff ramp, a flat deck, and a landing slope.
On jumps, the front wheels rise first. The quad tips forward in the air and touches down
on its front tires before the rear settles.

Beat three rivals over three laps to earn 10 crystals for the current adventure.
Racing uses moderate energy. The Esc button, Escape key, or exhaustion ends the race at the
hut. Reloading returns the explorer there. The race simulation lives in `dist/baja.js`.

## Redline Ridge motocross

Swim ashore in the northeast and walk to the bike shop. A dirt bike costs 50 crystals
and belongs to the explorer across age levels. Each free replay randomly selects one of
five side-scrolling courses. Each course has three equal-length sections with different jump
sequences and gravel lanes. Race three computer riders to the finish. First place awards
10 crystals. The neighboring Learning Center offers discovery crystals and restores energy.

Press Right or D for gas and Up/Down or W/S to change lanes on the ground. Release gas
to coast. Opening the throttle briefly bogs the motor before it pulls hard. A standing start
produces a series of bright exhaust bursts and a puff of smoke. In the air, Left or A leans back to lift the nose and Right leans forward to lower it. Hold Space to boost with a flickering exhaust flame and build engine
heat. Each bike leaves a slightly uneven tire track through lane changes and over slopes, with gaps at jumps. Faster riding throws more dirt from the rear tire. Tracks last for the race. Dark gravel patches slow grounded bikes. Change lanes to pass them. Release boost to cool the bike and avoid overheating. An overheated bike trails dark exhaust smoke that thins as the engine cools. The fork and rear shock absorb landings independently. Land rear-wheel first on a downslope
for extra speed. Landing too far back causes a wipeout. Press E or tap Remount to get up, lift the bike, and swing back onto the seat. An early press queues the remount until the rider settles. Touch buttons provide all five inputs. Race at moderate energy cost and
return to the shop with Esc or on exhaustion. The simulation lives in `dist/redline.js`.
