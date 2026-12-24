# Activities

## Activity index

Start with the relevant section. Runtime functions are in `dist/app.js` unless
the row names another script under `dist/`. Search the last column in `tests/game.test.cjs`.

| Activity | Behavior | Runtime entry points | Test search terms |
| --- | --- | --- | --- |
| West Passage | [Ferry crossing](#west-passage) | `crossing.js` with `crossWestChannel()`, `advanceCrossing()`, `drawCrossing()` | `west channel`, `West Passage`, `rough seas` |
| Wakeboarding and waterskiing | [Watersports](#watersports) | `startWakeboarding()`, `advanceWakeboarding()`, `finishWakeboarding()` | `wakeboard`, `waterski`, `watersports` |
| Sailing | [Sailing](sailing.md) | `startWindsurfing()`, `advanceWindsurfing()`, `finishWindsurfing()` | `windsurf`, `Sailing dock` |
| Surfing | [Surfing](surfing.md) | `surfing.js`: `startSurfing()`, `advanceSurfing()` | `surf`, `barrel` |
| Volleyball | [Beach volleyball](#beach-volleyball) | `startVolleyball()`, `hitVolleyball()`, `advanceVolleyball()`, `leaveVolleyball()` | `volleyball` |
| Frisbee | [Frisbee](#frisbee) | `startFrisbee()`, `frisbeeAction()`, `advanceFrisbee()`, `leaveFrisbee()` | `frisbee` |
| Floatplane | [Driftwood Flight School](#driftwood-flight-school) | `flight.js` with `useFlightSite()`, `advanceFlight()`, `drawFlightView()` | `floatplane`, `Flight School` |
| Skydiving | [Driftwood Flight School](#driftwood-flight-school) | `flight.js` with `drawPlaneDoorway()`, `skydive.js` with `advanceSkydive()`, `drawSkydiveView()` | `cockpit bailout`, `skydive` |
| Rocket | [Moonstone Spaceport](#moonstone-spaceport) | `rocket.js`: `advanceRocket()`, `updateRocketControls()`, `drawRocketGame()` | `rocket`, `space museum` |
| Yacht | [Carnival Yacht and waterslides](#carnival-yacht-and-waterslides), [Seagull Slingshot](#seagull-slingshot) | `yacht.js`: `boardYacht()`, `advanceYacht()`, `leaveYacht()` | `yacht`, `waterslide`, `slingshot` |
| Quad racing | [Baja Bonanza quad racing](#baja-bonanza-quad-racing) | `baja.js`: `startBajaRace()`, `advanceBaja()`, `leaveBaja()` | `baja`, `quad` |
| Motocross | [Redline Ridge motocross](#redline-ridge-motocross) | `redline.js`: `startRedlineRace()`, `advanceRedline()`, `leaveRedlineRace()` | `redline` |

## Integration

For a new activity, start with the closest existing session in the index and
check the paths that apply:

- Entry and input: check `nearby()` and `interact()`, action availability,
  conflicts with other activities, and keyboard and touch controls.
- Update and render: `advanceSwimming()` dispatches wakeboarding, volleyball,
  and Frisbee. Follow [frame and input flow](architecture.md#frame-and-input-flow)
  for dispatcher changes, and [layering boundaries](rendering-and-effects.md#layering-boundaries)
  when placing new world artwork.
- Energy and exit: follow the shared [energy integration](world-and-travel.md#energy)
  for new activities. Verify the safe return position and continued walking and
  boat access at zero energy. See [beach anchoring](boats-and-fishing.md#beach-anchoring)
  for activities entered from an anchored boat.
- Persistence and cleanup: check [storage and ownership](saves-and-profiles.md#storage-and-ownership)
  for new saved fields, and clear transient sessions on exit, reload, and
  profile, age, or adventure changes as applicable.
- Verification: use the [focused test and browser guidance](testing.md) to
  check launch eligibility, controls, exit, safe reload, and session cleanup.

## West Passage

Drive the [ferry](boats-and-fishing.md#ferry) west between the two flashing buoys.
The camera descends behind the ferry for a 1,800-metre crossing. It cruises automatically.
Steer with Left/Right or A/D, accelerate with Up/W and slow with Down/S. The map joystick
uses the same directions. Steering also accelerates unless braking. A short sideways drag gives a smaller rudder angle. Steer through seven pairs of flashing buoys, keeping the
green can on your left and the red cone on your right. The steering hint shows the
gate number and distance. When both propellers clear the water, the ferry holds its
course even if you turn the wheel. Steering returns gradually as the blades dip
back in. One submerged propeller gives roughly half the usual steering response.

Stability starts at 100. The instruments show the reason for each change while
the steering hint stays visible. Ordinary swells and turns do not cost stability.

| Action | Stability change |
| --- | --- |
| Steer through a gate | +10, up to 100 |
| Miss a gate | −40 |
| Take a big wave at a displayed speed of 25 knots or more | −35 |
| Hold Down, S or the joystick down while below 25 knots | +1 per second, up to 100 |

Automatic cruise exceeds the safe speed for big waves. A warning appears 90 metres
before each breaker. Hold Down until the ferry clears it. The temporary slowdown
from an impact alone does not restore stability.

At zero stability the instruments show the last hit and a tip for the retry.
The engines cut out and the ferry coasts,
rolls toward its lower rail and sinks bow first. The crossing restarts automatically
after 4.4 seconds without another ticket.

Steer between the two harbour lights to unlock free travel to
[Frostpine Village](world-and-travel.md#frostpine-village) for this explorer. Press Enter or
choose Step ashore on skis to disembark. Return to Skyseed Island or Escape resumes the
eastbound ferry. Escape or Leave passage also ends an unfinished run without unlocking travel.
The ferry timer stays paused throughout. Only active sailing uses energy. A crossing can finish at zero energy. Reloading, leaving
or capsizing with an empty meter puts the player aboard the eastbound ferry just outside the channel.
The existing occupied ferry save holds that return position. The run is session-only.

`crossing.js` owns the route and chase view. `crossingWave()` supplies the projected water
surface and the height samples for the ferry’s pitch, roll and lift. `drawPassageGate()`
places each pair on that surface at the coordinates used for steering and scoring
in `CHANNEL_GATES`. `passagePose()`
transforms the same hull geometry for rendering and spray. The camera position in
boat coordinates controls visibility of the deck, underside, sides and railings.
`drawPassageBottom()` joins the two sides at the centre keel. `passageDeadrise()`
sets the bottom angle along the hull, with a deep V forward and a shallower V at
the stern. `passageDryPanel()` clips the exposed panels to the wash beneath the boat.
`passageContact()` locates the first wet point on each side from bow to stern.
`advancePassageSpray()` uses the change in immersion there to throw a wider fan
on bow reentry. Spray remains in world space as the ferry moves away.

During a capsize, `passagePose()` adds the roll and sinking motion while the camera
stays above the surface. The deck, cabin, crew and engines use the same sloping
waterline as the hull. `advanceCapsizeWash()` tracks which parts enter the water
and leaves splashes and foam at those positions until they dissipate or the run resets.

`passageOutboard()` pivots each motor around its stern mount. The propeller position
and shaft direction drive both the artwork and the twin trails of foam.
`advancePassageOutboards()` spins the counter-rotating propellers and leaves wash
only where the blades touch water. Each trail fades independently as the stern lifts.

`advancePassageCaptain()` tracks weight shifts from roll and pitch and braces the driver
on bow impacts. `passageCaptainPose()` solves the limbs in ferry coordinates with the
boots planted on deck and the hands on the turning wheel. Rendering projects that
pose without advancing it. `resetCrossing()` clears the view, driver motion and input
on profile, age and adventure changes.

## Watersports

Dock actions use `nearWatersportsDock()`, `updateWakeboardUI()`,
`canCallWatersportsBoat()`, and `callWatersportsBoat()`. Purchases use
`buyWakeboard()` and `buyWaterskis()`. `resetWatersports()` clears the session.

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
Wakeboards and waterskis share the 140-pixel tow line set by `WAKEBOARD_ROPE`.
Waterskis appear as twin skis. Both purchases save per explorer and age level.
`buildWakeboardCourse()` leads the boat down the island channel and west into
open water. The western loop has two 2,300-pixel straights (about 15 seconds each) and two 140-pixel-radius
U-turns, over 200 pixels from shore. The course, return lane and pickup maneuvers
keep the boat at least 200 pixels north of the first beach swell
(`beachShoreY(x) - SURF_SWELL_START`) to leave room for the rider and spreading wake.

Wakeboarding heats have no time limit. Each failed trick or collision that
starts pickup counts as one wipeout. Missing the rope costs no extra wipeouts.
The fifth wipeout returns the rider and boat to the dock with a score breakdown
and an **Another heat** button. Waterskiing stays unscored.

`scoreWakeboardJump()` awards points only after a safe touchdown. Peak height
earns four points per pixel. A 360 adds 100, a 540 adds 200, and a 720 adds 300.
Only the final spin counts. Either roll adds 150 and Superman adds 200.
A combination earns the sum of its tricks, with height and landing scored once. A soft landing earns up to 100 points based on downward speed.
Taking off from one wake and landing on the other cushions that speed and adds
up to 150 more points at the very top. The scoreboard shares surfing’s points
and wipeouts display. It shows the latest jump and the best score
for this explorer and age. Reloading keeps the record and ends the heat.

WASD/arrows steer the rider. On a wakeboard, steer across the boat's path to carve.
Press Space or tap Jump once the tow line tightens. Crossing a wake alone keeps
the board on the surface. `jumpWakeboard()` gives a small flat-water hop and
more height near the white lip, especially on a fast carve. Jump within three
pixels of either side of the crest for the full boost. It tapers to zero at 15 pixels.
A clean lip launch stretches airtime by up to 16%. Takeoff speed and gravity
scale together to preserve peak height, and reduced sideways speed keeps the
opposite crest within reach. Flat-water hops keep their usual timing.
After takeoff, press Space once for a 360, twice for a 540 or three times for
a 720. The jump press does not count. The touch button shows the next spin.
Press F for a front roll, B for a back roll or R for Superman. Each trick
requires a fresh press. Queue one follow-up while the current move plays.
For example, press Space then F in the air for a 360 into a front roll.
Tap R or Superman for an automatic extension and return. Holding either pauses
the pose at full extension while the jump continues. Release early enough for
the board to swing back under the rider (up to 320 ms). A late release or
holding through touchdown causes a wipeout.
A trick needs a peak of 22 pixels. A 540 requires 10 more pixels and a 720
requires 20 more. Each additional trick in a combination adds 16 pixels to
the required peak. Insufficient height or an unfinished trick at touchdown
wipes out the whole jump.
The unheld animation takes 0.38–0.92 seconds. Holding adds no lift.

On the first four falls, `beginWakeboardPickup()` sends the boat back for the rider. The boat holds its heading for
up to 180 pixels before a U-turn and a parallel return. The second turn circles
the swimmer, sweeping the rope within reach on the inside before the boat
curves back onto its course. It checks both banks and shorter runs near obstacles.
If the circle is blocked, it tries a smaller loop or a short pass. Press E or tap Grab when the line highlights. A rope grab lets the
line slide through the hand until the handle arrives. A handle grab secures it
immediately. The rider stays in place until the boat resumes the tow.
`advanceWakeboardPickup()` takes up any excess distance at bounded speed
before normal towing resumes, so it cannot become a burst of rider velocity.
Missed passes repeat. X leaves the rider swimming and sends the boat home.
Water collisions also offer pickup if the previous rider position remains clear
of obstacles and safely away from the propeller.

`advanceWakeboardJump()` tracks the wake surface for landing.
`tensionWakeboardLine()` lets the board glide with its exit velocity after a hard
cut or boat turn. As slack grows, water drag slows the rider and steering weakens.
Below planing speed the board settles into the water, then rises as speed returns.
A taut line draws the board toward the boat as the rider rises.
Steering back toward the wake during the first 320 ms after landing sets the
inside edge immediately, even on a slack line. With no steering the rider
continues to glide. The line must tighten again before another jump.
The rope draws above the board during towing and release.
Waterskis keep their surface steering.
X / Finish wakeboarding drops the rope and settles the rider into the water, then resumes swimming
at your current position while the empty boat returns to the dock. If a collision leaves no safe pickup, the
rider is released while the empty boat finishes its programmed route and docks. A release
before the circuit lets the boat take the return branch on arrival. Land crashes use the shark
tumble, prone pause, head shake, and get-up animation. The tow boat moors parallel to
the pier so its extended stern and single outboard clear the timber. `TOW_TRANSOM`
locates the back of the hull, with the propeller farther aft. The rope attaches
to the raised center pin on the ski bar. `towSpan()` accounts for the height
difference between pin and grip. A taut line adds a small upward impulse at takeoff.
The boat shares acceleration, roll, and steering with the owned boats. Its stern
rides low and its [wake widens under power](rendering-and-effects.md#boat-motors-and-spray). Its
own motion and wake samples stay independent of the player's parked vessel. Course lookahead
slows it before bends; shared swept hull checks stop it before land, timber, or another boat.
The return approach gives the dock more clearance, brakes before the final low-speed docking
maneuver, and leaves foam fading in the water after it parks. Dialogs pause the motion and wakes;
profile, age, and adventure changes clear them. Board ownership and safe reload positions are saved.

Verify both equipment choices, rope release, collision recovery, and the empty boat
returning. See [rider rendering and wakes](rendering-and-effects.md#watersports-riders-and-wakes).

## Beach volleyball

`volleyball` owns the active match and `resetVolleyball()` clears it.

Mainland Beach spans the southern edge of the map, with colorful umbrellas, sunbathers, strolling
visitors, and three volleyball courts. Walk up to any intact court and press E / Play volleyball to join a
doubles match with your selected character and an AI beach teammate against two beach players.
WASD/arrows move, Space / Enter / Hit times a return, and X / Escape leaves. A landing ring guides
returns, ball arcs and the net affect play, and the first team to five wins. Matches can be replayed
and preserve access to your anchored boat. A compact top-center scoreboard shows both team
scores; play and leave actions remain in the bottom controls. Game messages are announced to
screen readers without a persistent instruction panel.

`volleyPose()` takes the players from a crouch through a two-handed set and landing.
The ball and trail lift from the hands without changing the hit window or landing ring.
NPC strides follow distance traveled. On idle courts, `ambientVolleyRally()` chooses
the hitter and receiver and gives the renderer and floatplane gusts the same ball position.

If dragon fire burns through a net, the four players switch to beach soccer on that court
and pass a ball between two small goals. `soccerKick()` turns the next player toward the
pass, draws the foot back, then swings it through the ball. Other courts keep playing volleyball. The net
returns when the dragon scenery resets or the game reloads.

## Frisbee

`frisbeeGame` owns the active session and `resetFrisbee()` clears it.

Mainland Beach walkers face their direction of travel and turn at either end of their stroll. Some carry frisbees. Stand near one and press X to play catch. Move with
WASD/arrows, press X to throw or catch a nearby disc, and Esc to leave. The compact top-center
scoreboard shows the current catch streak and best streak, with play and leave actions below.
`frisbeePose()` turns both players toward each other. The holder carries the disc in hand,
the thrower follows through, and the receiver reaches for an approaching disc. The flight
and catch checks still use `frisbeeDiscPose()`.

## Driftwood Flight School

On Driftwood Isle, walk east from the practice marker to Flight School. E or the nearby
action starts a lesson. Each question covers aviation or weather at the selected age.
A correct answer earns 20% floatplane gas and up to 20 energy,
both capped at 100. The lesson advances immediately in the save, so closing the dialog
cannot repeat a reward. Lessons cycle independently of math discoveries and crystals.

Walk south from the school door onto the labeled pier. E boards the plane for free
with any gas and some energy. Admin mode bypasses both costs. On the water (taxi and
liftoff, `planeOnWater()`), the stage switches to `data-plane="water"` and the plane uses the
boat HUD: `updateBoatInstruments()` shows gas, speed as a percentage of the 120 takeoff
speed, and a throttle gauge in place of trim. Like other rides, boarding skips the control tip popup. The action buttons offer throttle up and down, plus an X button labeled
"Step ashore" beside a landing (`planeLanding()`) or "Dive off" elsewhere. Touch steering uses
the map joystick.

The throttle lever (`p.throttle`) works on the water and in the air. Space raises it one 25%
notch and Shift+Space lowers it (`stepPlaneThrottle()`). Q and E, or the throttle buttons,
move it smoothly. On the water the lever sets thrust and target speed, so full throttle alone
reaches takeoff. Holding Up/W gives full power, Down/S brakes or reverses, and Left/Right or
A/D steer. Splashdown returns the lever to idle.
Thrust builds gradually and acceleration increases as the floats rise onto the surface.
From rest, full throttle takes about 12 seconds over 595 clear world pixels to reach 120.
The propeller churns the surface before the plane picks up speed. The two float wakes
widen with speed and fade as the floats lift clear.

The overhead view tracks the initial climb for another 145 pixels. Steer clear of
obstacles until the height indicator reaches 10 feet and the cockpit opens. The
initial eastbound heading has room. Slow bumps stop the plane. Above 30, a collision
with land, timber or a boat triggers a crash, including during the initial climb.

Descending below 10 feet returns the flight to the overhead map, using the same
controls and physics. The status line shows speed, altitude, throttle and gas there.
Over Mainland Beach sand, the plane crashes only below 3 feet, not 8, so low passes can sandblast it.
`planeCockpitView()` reopens the cockpit at 12 feet. The 2-foot margin stops the view
from flickering when the pilot holds altitude near 10 feet.

In the cockpit, arrows and WASD climb, descend and bank.
Space and Shift+Space step the throttle; Q and E adjust it smoothly. Reaching 10 feet sets a
65% cruise throttle. Touch uses the right joystick and left throttle buttons.
Release the direction controls to level off. Recover from a stall by adding power.
The instrument panel shows airspeed, altitude above water, attitude, heading, energy,
fuel, throttle and a north-up chart. `drawFlightView()` projects the world polygons
and draws depth-sorted scenery. The chart edge turns the plane back into the map.

To land, keep the default throttle, level the wings and hold Down/S over open sea.
A stall, excessive bank, speed above 105 or descent faster than 16 at touchdown
causes a crash. `planeTerrainHit()` also checks low passes against terrain, trees,
buildings, boats and timber. `crashPlane()` reuses boat blast art, then rescues the
explorer at the home dock for a free 12-second rebuild.

While taxiing, `advancePlaneWaves()` floats the plane on `coastalWaveHeight()`, the height
field behind the drawn coastal faces, rounded by `PLANE_FACE_ROUNDING`. The bow and stern of
the floats set `p.alt` (float-bottom feet) and `p.pitch`. The floats follow the water but climb
no faster than `PLANE_CLIMB_BASE` plus `PLANE_CLIMB_PER_SPEED` times speed, burying into steeper
faces. They go ballistic once the crest falls away faster than gravity, so idle floats ride over
a breaking lip while faster ones catch air, and gentle swells are just ridden. While airborne
(`planeAirborne()`), islands are cleared but docks still block, stepping ashore waits, and an
island touchdown crashes. `emitPlaneFloatSpray()` throws sheets off both sides of each float
where water rises against it. `emitPlaneLanding()` bursts stern-first after nose-up flight and
leaves one foam slick per float. During liftoff the nose rises, and `advancePlaneWake()` moves
each trail sample's `contact` aft to the float sterns before the wake stops.

Below 20 feet, a boat that the
plane hits also explodes through `explodeVessel()`. A boat ramming the parked plane calls
`wreckParkedPlane()`, which plays the blast in place and starts the same berth rebuild.

Two workers arrive by repair boat in three seconds. During the next nine seconds
the deck crane fits the floats, struts, fuselage, tail, left and right wings,
cockpit and propeller. `PLANE_PARTS` sets the order and attachment points for
`drawFloatplanePart()`, which also draws the finished plane. Boarding reopens
as soon as assembly ends. Both workers ride the boat away for three seconds,
even if the explorer boards immediately. `advancePlaneRepair()` runs the clock
and wake, while `planeRepairFrame()` supplies the boat position for rendering
and hull collisions. Dialogs pause the crew. Reloads and resets clear it.

Propwash can sandblast Mainland Beach. `planeWash()` sends a widening cone aft from
the prop while taxiing or lifting off. Below 40 ft, an airborne pass also scours the
sand beneath and behind the plane. `advanceBeachGust()` raises the sand dust and
knocks over sunbathers, volleyball and soccer players, and strollers. It also sends
umbrellas and court balls flying. The nearest lifeguard heads to the plane's tail
to wave. `lifeguardWindStep()` slows them in the headwind, and gusts sometimes push
them back. After a calm spell, visitors get up and walk home, and umbrellas and balls
come back. While a court or stroller is blown over, it can't be joined. All of this
lasts only for the session: `resetFlight()` clears it on full resets, but parking
leaves the aftermath in place.

X exits at any speed. In the cockpit, `drawPlaneDoorway()` follows the pilot through
the side door. It shares `drawSkydiver()` and `skydiverPose()` with the chase camera
so the push off the rails flows into free fall. Left and Right steer, Up tracks
forward and Down slows the fall. Space, E or the chute button starts deployment.
`drawSkydiveCanopy()` uses the same opening fraction as the descent physics to
extend the lines and inflate the wing. Down brakes under canopy. The reserve opens
automatically on exhaustion. A soft landing inside the target rings earns up to
five spendable crystals. Reloading mid-jump returns the explorer to Driftwood.

A sea landing returns to the map with a splash. If the chute has started opening,
`startWaterChute()` carries it into the swim. The wing splashes down separately
and trails the swimmer. Climbing ashore or reboarding a boat starts a short
hand-over-hand retrieval before walking or driving resumes. The wet chute is
session-only and clears on rescue or reset. See [water entry animations](rendering-and-effects.md#water-entry-animations).

In low flight on the map, `dropFromPlane()` carries the pilot into a dive over water
or a roll on land. The empty plane glides on after either type of airborne exit.
On the water at speed 24 or less beside a pier or clear beach, X steps ashore and E
boards again from the same spot. Otherwise X calls `startPlaneEgress()`. The engine idles,
input is ignored, and the plane coasts while the cockpit door opens. The pilot climbs onto
the wing with open water beyond it, walks to the tip and dives off (`PLANE_EGRESS` timings,
`planeEgressFrame()` poses, then `beginWaterEntry()`). The plane coasts until it stops
or hits an obstacle. Once stopped, it stays afloat as
`state.parkedPlane` with `afloat` set and its door open. A swimmer within 44 pixels presses E to
climb aboard. The dive needs swim energy and open water beside a wing. R returns to Driftwood from either view. Boarding at the
home dock recalls a remotely parked plane. An empty energy meter lets the pilot land and stop. Running out of gas returns the explorer safely. A full tank lasts five minutes airborne and taxiing uses gas according to speed.
See [save ownership](saves-and-profiles.md) for parking and reloads.

## Moonstone Spaceport

Moonstone Island has a Space Museum west of a rocket launchpad and boarding ladder. Sail to its
existing dock and step ashore. E / the nearby action visits the museum or rocket. A permanent
rocket ticket costs 250 crystals once per explorer, across age levels and adventure resets.
Each correct museum answer earns one launch fuel (maximum 999 stored) and restores up to 20 energy;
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

Successful ascent starts Moonstone Star Patrol. Hold Space to fire and steer horizontally with arrows or A/D, or hold and drag on the canvas to steer and fire. Each sector cycles through scouts, paired dives, a ten-second comet bonus, and a flagship that alternates between launching a large fireball aimed at the ship and firing a bright laser after a one-second targeting ray. Clear the flagship formation to continue into a faster sector with the same score and remaining shields, explore the planets, or return. Formation targets score 100, divers 200, and flagships 1,000. Every third consecutive diving kill earns 300 extra points and clearing all comets earns 500. Three hits trigger capsule recovery, with brief immunity after each hit. Active patrol uses the rocket energy rate. The checkpoint pauses energy use. At zero energy the player can finish the sector, then returns home when choosing the next route.

Comet tails use the shared `drawDragonFlame()` animation and point back along the figure eight. Shot impacts spark on surviving targets. Destroyed targets shed fragments and a fading shockwave, with a larger blast for the flagship that continues into the checkpoint.

Returning from patrol or its checkpoint starts with an exterior dive. The rocket banks away from its current lane toward Earth, then the camera swings alongside and enters through the side window. The cockpit shakes more as Earth approaches. The globe projects the minimap’s island coastlines onto its visible hemisphere and turns from the main island toward Moonstone. Manual return, depleted shields, and energy exhaustion share this approach and the existing splashdown timeline.

In cockpit exploration, arrows / WASD / the joystick steer the forward-moving cockpit past the Sun, Moon,
and planets. Flight uses the shared ten-minute energy rate. R / Return to island animates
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
sheltered loop automatically. W selects Waterslides, G starts Seagull Slingshot, and X returns to the dock. The same
actions have onscreen buttons. Twin waterjets leave a turbulent trail that follows the turn. Cruising costs no energy.

A raised chase camera follows just behind the seated explorer, keeping the rider and upcoming turns in view. The near flume wall hides any part of the rider it passes in front of. The rider sits feet-first with bent knees and leans from the hips as the flume banks. The flume takes 20 seconds at cruising speed. Hold the left or right arrow or A/D to steer. On mobile, drag the joystick left or right and tap Jump with the other hand. Release to drift back toward the middle. Banking high on the outside wall of a bend builds speed, widening the wake and throwing more spray off the rider’s feet and calves. A faster exit sends the rider higher, with extra height for a timed Space jump. At the lip the rider unfolds from the seated pose. Spins and flips tuck at the hips and knees. A missed jump pitches the rider chest-first with arms spread, and that pose continues into the splash. Each queued spin or flip completes before impact. The explorer plunges through a crown of spray and resurfaces inside expanding ripples before the scorecard appears. Press Space once during the final 360 milliseconds when “Jump now!” appears, then chain
up to three arrow presses in the air. Left and right spin, up and down flip. Consecutive
identical inputs count once. An early, late, or missed press sends the rider flailing into a bellyflop with a wider splash and locks out tricks for that run. Judges give two landing points, two for jumping, one per trick,
and one per distinct trick, up to ten. Each point earns two crystals. X on the scorecard
starts an ordinary swim back to Whispering Island. Waterslides use watersports effort and
exhaustion returns the rider to the pier. See `dist/yacht.js` for activity input, route,
simulation, scoring and rendering.

### Seagull Slingshot

From the bow, drag down on the canvas to pull back a water balloon. Pull farther down to
aim higher and sideways to aim in the opposite direction. Release to launch, or aim with
the arrow keys and press Space. The right hand pulls the leather pouch back during a
drag or a 180 ms keyboard draw. The balloon reaches the flock 320 ms after release.
A splashed gull sheds a few fluttering feathers as it flies away. Each hit awards
two crystals immediately. Misses arc into the
ocean while the next balloon loads. The scorecard waits for the last splash.
Each round has ten balloons.

Enter replays from the results. X or Escape returns to the cruise at any time. Only
active rounds use light effort. Exhaustion and reload return the explorer to the pier.
`startSlingshot()`, `advanceSlingshot()`, and `drawSlingshot()` in `dist/yacht.js` keep
the round within the temporary yacht session.

## Baja Bonanza quad racing

Swim ashore at the northwest mainland and walk to the quad hut. The first race costs 50
crystals and buys a permanent quad for the explorer. Return to the hut for free replays.
Each race randomly selects one of five dirt circuits. The entire circuit stays in view.
The orange quad with the white marker is yours. The HUD shows speed as a percentage of
full throttle speed and your current place.
Use Up or W for gas, Down or S to brake, and Left/Right or A/D to steer relative to your
heading. On mobile, point the joystick in the direction you want to drive on the overhead
track. The quad turns and accelerates automatically. Hold Brake to slow down through
a turn or use Gas to continue straight with the stick released. Dirt allows sideways slip,
banked turns give extra grip, and the ridges launch a fast quad into the air. Mesa Oval and
Copper Canyon each have a tabletop with a takeoff ramp, a flat deck, and a landing slope.
On jumps, the front wheels rise first. The quad tips forward in the air and touches down
on its front tires before the rear settles.

Beat three rivals over three laps to earn 10 crystals for the current adventure.
Racers can finish at zero energy. The Esc button or Escape key ends the race at the
hut. Reloading returns the explorer there. The race simulation lives in `dist/baja.js`.

## Redline Ridge motocross

Swim ashore in the northeast and walk to the bike shop. A dirt bike costs 50 crystals
and belongs to the explorer across age levels. Each free replay randomly selects one of
five side-scrolling courses. Each course has three equal-length laps with different jump
sequences and gravel lanes. A centered countdown fades through 3, 2, 1 and GO. Speed and boost heat appear over the course. Race three computer riders to the finish. Each rider’s place is decided at the line, then the bikes coast to a stop beyond it. First place awards
10 crystals. The neighboring Learning Center offers discovery crystals and restores energy.

Press Right or D for gas and Up/Down or W/S to change lanes on the ground. Release gas
to coast. Opening the throttle briefly bogs the motor before it pulls hard. A standing start
produces a series of bright exhaust bursts and a puff of smoke. In the air, Left or A leans back to lift the nose and Right leans forward to lower it. Hold Space to boost with a flickering exhaust flame and build engine
heat. Each bike leaves a slightly uneven tire track through lane changes and over slopes, with gaps at jumps. Faster riding throws more dirt from the rear tire. Tracks last for the race. Dark gravel patches slow grounded bikes. Change lanes to pass them. Release boost to cool the bike and avoid overheating. Each overheat fills one of the three blocks at the right end of the boost gauge. The newly filled block flashes for two seconds, then stays lit. The third overheat in a single lap makes the bike explode and ends the race. The count resets each lap, and the owned bike is available for the next race. An overheated bike trails dark exhaust smoke that thins as the engine cools. The fork and rear shock absorb landings independently. Land rear-wheel first on a downslope
for extra speed. A steep nose-first landing throws the rider over the bars. A tail-heavy landing can also cause a wipeout. Higher impact speed throws the rider farther, and the sliding bike cuts a sideways skid mark that lasts for the race. Press E or tap Remount to stand up, walk back to the bike, lift it, and swing back onto the seat. An early press queues the remount until the rider settles. On mobile, push the joystick right for gas, up or down for lane changes and left or right for aerial lean. Hold Boost on the left. Finish the race even at zero energy or
return to the shop with Esc. The simulation lives in `dist/redline.js`.
