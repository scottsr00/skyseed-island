# World and travel

## Code map

The island entry points below are in `dist/app.js`.

| Area | Entry points |
| --- | --- |
| Map and access | `WORLD`, `locations`, `boatIslands`, `islandPolys`, `canWalk()`, `nearby()`, `interact()`, `visitBoatIsland()` |
| Swimming and energy | `diveFromIsland()`, `advanceSwimming()`, `advancePower()`, `restorePower()`, `returnToShoreWithoutPower()` |
| Mounts | `mountPetDragon()`, `landPetDragon()`, `resetPetDragon()`, `advanceSharkRide()`, `dismountShark()` |

See [boats and fishing](boats-and-fishing.md) for vessels, ferry rides, fuel, and beach anchoring.
See [saves and profiles](saves-and-profiles.md) for persistence and ownership,
[activities](activities.md) for beach games, and [rendering](rendering-and-effects.md) for effects.

## Map and access

The 7,680 × 1,800 world spans x = −2,952 to 4,728. The western ocean gives the
tow boat room for long passes. Baja Bonanza and the West Passage buoys follow
`WORLD.left`. The seventeen islands and the `DEEP_WATER` fishing boundaries
stay at their original coordinates. Whispering Island sits southwest of the main island at
`(160, 555)`, leaving a broad channel beyond the ferry pier for boats to turn. Walkways link the
main island, Moonwater, and Sunseed. The former Whispering Island crossing is now a shorter ferry
pier, with the ferry berthed in open water on its west side. Swim to Whispering Island. Restoring
the woodland bridge connects Sunseed Island to Crystal Cavern; ferry tickets pay for rides and do
not gate island access. Twelve outer islands have individual biomes, boat docks, and practice
markers: Palm Cove, Coral Key, Turtle Lagoon, Sunset Atoll, Mango Isle, Starfish Bay, Moonstone
Island, Bamboo Retreat, Ember Island, Aurora Cay, Pearl Haven, and Driftwood Isle. Swim or ride
toward a clear shoreline on any island to climb or tumble ashore. From a boat, press X near a
dock or a clear stretch of beach to step onto land. Use E or Climb into boat to reboard.
Outer-island visits and parked boats persist across reloads. Mainland Beach has its own beach pass.

Walk off any island shoreline to dive into the sea with the same animation as a boat dive. Bridges
and docks keep walkers on the timber; press X or the Dive button to enter the water explicitly.
`bridgeApproachTarget()` gives both ends of built bridges a 12-pixel approach buffer, guiding
slightly off-center walkers onto the deck before shoreline movement can trigger a dive.
`dockDiveTarget()` first checks the facing direction for a clear jump of at least 32 world pixels
and an eight-pixel landing margin from land, timber, and boat hulls. If blocked, it chooses a
clear perpendicular side, preferring the nearer opening. The path may cross the launching deck
but cannot pass through land, a hull, or another structure. With no safe opening the explorer stays
on the dock. `startDive()` turns the explorer toward the chosen landing point.
Ordinary shoreline walking enters the water automatically and does not show a Dive suggestion. No
sponsorship is required. Swimmers and swimming mounts pass underneath bridges, docks, and boat
hulls, with their bodies and splashes hidden by the structures above. Swim onto land to reach onto
the beach and pull yourself up before walking again.
The swimming action list has no Return to dock shortcut; swim ashore or reboard a nearby boat.
Baja Bonanza occupies the northwest corner. Redline Ridge sits in the northeast corner.
Swim ashore and approach either shop on foot. The Redline Learning Center is next to the bike shop.
Driftwood Isle has a second pier for the [floatplane](activities.md#driftwood-flight-school).
The compact, text-free miniature chart shows the islands, crossings, docks, your position, and
the camera footprint.

Walking checks the ground along each step. Buildings, tree trunks, beach umbrellas, lifeguard
chairs and the resting pet dragon block walking and hops. Canopies do not block empty ground
beneath their edges. When the explorer reaches a reclining sunbather, `startWalkingHop()`
chooses a short jump in the walking direction only if the path avoids fixed scenery and ends
on clear accessible land. `advanceWalkingHop()` carries the explorer across while `drawWalkingExplorer()` supplies
the raised pose and ground shadow. Hops pause with dialogs, cost no energy, and save the safe
takeoff position; profile/age changes clear them. Movement input resumes after landing.

## Frostpine Village

Finish the [West Passage](activities.md#west-passage) once and choose Step ashore on skis.
After that, stand at either island ferry pier and press V or tap Frostpine to travel free.
Use E or tap the village terminal to return. Neither direction requires energy or another
ticket. Sailing the timed ferry and replaying West Passage remain available separately.

The explorer wears the same winter hat while walking, skiing, shovelling and driving in Frostpine.
Move with WASD, arrows or the joystick. Push the stick farther to ski or drive the snowcat faster. Cross-country skis work at zero energy. On marked trails,
skis glide twice as fast as in deep snow. `trailDistance()` blends speed and stride
across the trail edge. Off trail the skier lifts each ski and kicks up powder.
In deep snow, `advanceVillage()` records alternating ski impressions at each
landing. `drawSkiPrint()` shades the compressed grooves and displaced snow.
On uphill meadow slopes and jump ramps, `skiGrade()` triggers a herringbone
step even on packed snow. The tips spread apart, each ski lifts in turn and the
angled prints follow the foot plants. On ramps, each ski rotates as a rigid
unit around its binding to preserve its length across slope changes. Stopping holds the stance without sliding.
Downhill, the skier glides with parallel skis and trailing poles, leaving twin
tracks even in powder. On level ground the usual stride resumes. `drawVillageSkier()` keeps the
ski shadows on the ground as the feet lift and projects the poles to their tips.
Each boot pivots at its toe binding. The trailing heel rises during push-off
and settles as the ski comes forward. The knee follows the moving ankle.
The skier and snowmobile rider reuse the walking explorer’s profile colors, head, shirt and arms.
Their limb positions follow the ski poles and handlebars.
Snow falls vertically over fixed ground positions as the camera follows the rider.
Pines stay fully opaque as you approach. Passing close on skis shakes snow loose once per pass.
On skis or in a vehicle, hitting a snowman scatters its pieces and clears the path.
Snowmen reset on a new visit or reload unless the explorer is standing on one.

Snowmobiles and snowcats can drive through split-rail fences with either blade
position on the snowcat. `breakFenceRails()` knocks down the struck section.
`sledSupport()` lifts the front and rear over the logs on each crossing.
Skiers and walkers can use the gap. Fences reset on the next visit or reload
except where a rail would trap the explorer.

Snowmobiles, snowcats with either blade position and road plows knock over
lightposts on contact. The lamp goes dark and falls in the direction of travel.
Skiers and walkers can pass over it. Posts stand again on the next visit or
reload unless the explorer is at the base.

`villageWalkable()` checks trees and uses `villageGround()` for fixed obstacles such as
buildings, parking bays and ice venues. Approach the boards to interact with either rink.
Freestanding dock-style signs stand beside each chalet and along the north edge of
each rink. Tap a sign to guide the explorer or use the site when nearby. Signs and
chalets stay opaque as the explorer passes behind them.
A snowmobile glances off pine trunks in either gear, keeping its speed and turning toward the nearest clear side.
The western snowmobile shack lends the fastest ride. The eastern snowcat shack lends a tracked plow.
Press E or tap nearby to borrow a vehicle. X or Back to skis returns it from anywhere.
Head west past the snowmobile shack into open rolling fields. The meadows
extend to x = −2880, with open snow west of the five original jumps for
building and long runs. Snow gets deeper farther
west. The sled starts facing west. Up/W accelerates along its heading, releasing
coasts, and Down/S brakes then reverses. Left/A and Right/D turn relative to the
rider. Point the joystick in the desired map direction. The sled turns toward
that heading and accelerates as it lines up. Hold Brake / Rev to brake and then reverse. Hold Space to stand slightly
forward for a 15% increase in forward speed under throttle. Release to sit.
On packed snow the sled tops out at 240 world units per second seated and 276 standing (100% on the speedometer). The track throws snow behind the
sled, leaving a curved plume through turns. On packed trails and snowcat tracks the skis
ease into wider turns, with a slower response to short steering taps. In powder, hold the new direction through the turn so the rider leans
into it automatically. The sled banks with the rider, lifting the outside ski and
pressing the inside ski into the snow. As powder deepens, steering responds more slowly and a
sustained turn takes longer even at full lean. The speedometer marks reverse with REV. In deep snow the rear settles into the powder, the track spins and throws
a denser plume, and both skis kick up more spray. `drawSnowmobile()` draws the far
ski’s spray behind the sled and rider. It projects the track, body and ski
shadows onto the snow surface and softens them as the sled rises. Flat-out speed in the deepest
snow is about half the packed-trail maximum.
`driveSnowmobile()` blends steering and weight transfer and adjusts speed on slopes.
Snowcat trails give the sled packed snow handling even in the far west.

The middle of each jump stays clear of overhanging pine branches. A snowcat
grooming this lane leaves side trees in place. Trunks directly in the lane
still block a snowmobile or a raised snowcat blade.

Orange triangles mark the five starting jumps and any new jumps in the western meadows. Ride east or west
between the flags at speed to launch. Enter on the east or west ramps.
The north and south sides are vertical. `clearJumpBase()` leaves space
for boots and skis below the visible front wall. `snowcatWallY()` keeps
the snowcat’s blade and trailing groomer clear of both side walls, allowing
for the height of the far lip and tapering near ramp entrances. The far lip
can obscure the tips of the attachments while the cab stays visible.
`jumpSideMove()` blocks grounded
entry there but allows a drop from above. On foot, skis or a snowcat, going over either side triggers
a fall from the local snow height, a wipeout and automatic recovery.
The far lip hides the explorer during a fall off the north side. A gold
triangle marks the landing until recovery, then follows the usual visibility
check behind foreground scenery. On foot or on skis, `drawExplorerFall()` animates
flailing, a faceplant, a head lift, a push with both hands and two separate
foot plants before standing. Walkers leave boot marks in place of ski grooves. The last twelve
impact prints remain in the snow for the visit. Only the landing position
is saved, so reloading restores the skier upright. Airborne snowmobiles can clear the sides.

On a snowmobile, angled hits deflect the sled along the wall. Moderate head-on
hits stop the sled with the rider aboard. Only fast, nearly square forward hits
throw the rider and tip the sled. Lower ramp edges tolerate more speed.
The sled rights itself and the rider remounts automatically. Driving off the
top over either side starts a nose-first drop. The front runners touch down
first and the rider stays aboard. Tricks are reserved for ramp launches.
While grounded, `sledSupport()` samples
the snow under the rear track and front skis to set the sled’s height and
pitch. It levels out on the tabletop and pitches down on the descent.
`drawJumpTracks()` projects ski marks, vehicle treads and groomed paths onto
each slope and the tabletop as the jump changes shape. Marks made beside
a vertical wall stay at ground level even when a ski overlaps the edge.
`jumpPasses()` clips each groomed centerline to the jump footprint before
drawing the wide trail or calculating packed snow on the jump. Saved paths and the
minimap stay in ground coordinates. Airborne snowmobiles leave no tracks.
On high jumps, `drawVillage()` uses `sledAirLift()` to zoom out as the rider
approaches the top of the screen and back in on descent. The minimap stays
the same size and its outline shows the expanded view.
The rider stands and reaches over the bars
as the nose rises. The sled holds its heading in flight. On a ramp launch the rear track lands first,
cutting speed roughly in half. Hold the throttle to build speed again as the skis
settle. `advanceSledJump()` keeps flight and landing state on the borrowed sled.

Each shovel starts in level snow in front of its jump. A passing snowcat
can knock it flat with the blade, tracks or rear groomer. Fallen shovels
remain usable and stand up again when returned or on the next visit.
Press E or tap Pick up shovel beside it to take off your skis
and walk. The explorer drags the blade through the snow with one hand.
`trailingBlade()` adjusts the angle of the fixed-length shovel to follow
ramps. The blade swings free during a fall. Boot prints alternate with the
stride and the blade leaves a continuous scrape only while touching snow.
The walking shadow follows the planted and lifted feet and the shovel shaft.
To start a jump, carry the shovel into open snow in the western meadows.
A dashed outline shows the proposed footprint north of the explorer.
Press Space or tap Build new jump to make a 10-unit peak. Stay in place
to raise it with the next stroke. Trees and nearby jumps can block placement.
New jumps have their own shovel and use the same editing and launch rules.

Press Space or tap the displayed action for one stroke. Your
position determines the edit in `shovelAction()`.

| Where you stand | Effect |
| --- | --- |
| Just beyond the left or right ramp on flat snow | Extend that end by 12 units |
| Beside the north or south wall on flat snow | Raise the jump by 5 units |
| On the tabletop or pointed crest | Lower the jump by 5 units |
| On a sloping ramp | Shorten that end by 12 units |

New jumps start at height 10 and can reach 50. At height 5, press Space
on top or tap Remove jump to clear the whole jump, including both ramps.
You can build again in the cleared area. If you remove every jump, a spare
shovel stays at the original shovel spot near the eastern end of the lower
meadow. Neither end can shrink past the original crest.
Extensions leave at least 12 units of flat snow between neighbouring ramps.
A blocked stroke costs no energy.
After extending an end, step back onto flat snow if the ramp now reaches you.
`drawShovelStroke()` animates the two-handed scoop and throw. Each stroke
takes 0.9 seconds. `finishShovelStroke()` applies the edit and charges energy
only when the stroke ends. Returning to skis sooner cancels it. Walking is free. Each successful scoop costs one second
of activity. X or Back to skis returns the shovel. Running out of
energy also returns you to skis. Each scoop saves the jump’s shape to your explorer
profile across trips, reloads, math levels and adventure restarts. A snowmobile launches at the first lip it crosses.

Press Space once in the air for a random trick. If already standing, release
Space and press it again after takeoff. Each jump allows one trick. Below 80%
at takeoff the rider takes one arm or one leg off. Groom the approach with the
snowcat to build speed. At 80% or higher on the speedometer, the trick is
a Superman, backflip, Superman tailgrab, or barrel roll. For the tailgrab, the
rider grips the back of the seat, extends both legs behind the sled, then
pulls back to the handlebars. The rider recovers
automatically before landing.

The snowcat shares the road plows’ directional rendering in `drawRoadPlow()`.
`drawPlowShadow()` follows the slope beneath the treads and attachments.
Raising the blade and groomer softens their shadows on the snow.
Its tracks, cab and blade follow the direction of travel, including diagonal
and joystick turns. The shallow V-blade pushes snow from its center
out along both wings. Each solid wing hides the snow behind it.
Snow sprays past the tips only while moving with
the blade down. Each wing samples the snow ahead of it. Packed roads kick
up a light dusting while deeper powder rolls higher and sprays farther. The snowcat starts with its front blade and rear groomer down.
Space or the plow button raises or lowers both. The rear comb leaves fine
parallel grooves on snowcat trails. The automatic road plows have no groomer.
Driving with the blade down grooms a fast ski trail on the ground and minimap.
`pushVillageTrees()` moves contacted pines together until a stop, raised blade or
dismount leaves them in place. Fixed obstacles stop the pile. With the blade up,
the snowcat travels 50% faster, leaves no groomed trail and stops at trees.

At the ski shack, press E or tap the building to open `openSkiShack()`.
Choose short, medium or long skis and paint six stripes on each ski. Surprise me
makes a matching pair. Wear skis saves the design and returns any borrowed vehicle.
Closing the workshop or choosing Take quiz discards edits. Length changes the
appearance of the skis without changing speed or handling.

The Weather Station is west of Cocoa House. Look for the rooftop windsock,
spinning anemometer, thermometer, precipitation gauge and scanning radar dish.
Press E nearby or tap the station
and choose Request snowfall. Heavy snow falls for 30 seconds of play.
`visitWeatherStation()` ends the active plow pass. All existing roads, including the original routes,
fade on the ground, jumps and minimap as `villagePowder()` gradually restores
powder depth. Roads plowed during the storm stay clear. When snowfall
ends, two snowplows leave the Weather Station and snowcat shack. Orange dots
on the minimap show their progress. The cab, tracks and blade follow the
heading of each road segment, including diagonals. Each stretch of the original road network
becomes fast again as the blade passes. The plows leave old player-made paths
buried and never change jump shapes or pine positions. Another storm can be
requested when both plows return. Take quiz opens a discovery.

Reforestation House sits northeast of the ski shack. Find it in the field journal
or press E or tap the house nearby. Confirm to restore this explorer’s original
pine positions across math levels. Replanting leaves groomed trails intact.

Both machines use energy while occupied, including while stationary. At zero the explorer switches to skis after stopping. The field journal can point to any stop with a gold arrow.

`dist/village.js` defines `villageSites`, `villageNearby()`, `useVillageSite()` and
`advanceVillage()`. Summit Lodge, the skating rink and curling club offer [village quizzes](learning-and-rewards.md#discoveries-and-upgrades) at their doors.

### Downhill skiing

Press E or tap Ride lift beside the lower tower to the right of Summit Lodge.
The chair takes six seconds to reach the summit. `liftPoint()` anchors the
camera and straight cable spans. `liftPath()` circulates twelve chairs around
a continuous loop with a one-second half-turn at each station. `liftWheelOffset()`
gives the chair grips and rotating bullwheels the same projected curve.
`liftCablePoint()` positions the cable above the rider’s hat.
`liftChair()` turns each seat with its direction of travel. On the uphill span
the rider faces the summit with the backrest visible behind them. While occupied, `queueVillageLift()` uses the ride clock and sorts the
the chairs behind the tower supports and station fronts. `villagePeaks()` queues
the upper station at its base depth. The camera zooms from a wide
view of the slope to the skier before the summit menu opens. Select a run and
a game style (Race, Freestyle or Free ski), then choose Start run. Timing and
energy use begin when the run starts. Expand How to ski to review controls.
Steer with WASD, arrows or the stick. Push forward to tuck or back to brake.
Hold left or right to load the ski edges and carve an arc. Start the next turn
before reaching the gate to allow time for the weight transfer. Release to
gradually return downhill. `carveSlope()` uses speed, edge pressure and snow
conditions to bend the path. `skiEdgePoint()` locates each track and spray plume.
Hold Space or Jump and release to jump. Steer in flight to build rotation.
Release a little early to coast through the end of the spin. Land facing either
direction. A half-turn switches stance, and another half-turn switches back.
Backward skiing keeps left and right controls but reduces steering and lean.
Press Space again for a grab, F for a front flip, R for a roll or B for a back
flip. Touch players use Grab and the airborne trick buttons. Combine a grab, a roll, a steering spin and either flip on one jump.
Each trick runs on its own timer. Front and back flips share one timer. Start early enough to finish before touchdown. The scoreboard previews the combo in flight. On touchdown, `scoreSkiJump()` awards
40 points per metre of peak height, 100 per grab and 150 per flip or roll.
A 180 earns 50 points, a 360 earns 100 and each further half-turn adds 100.
Soft landings earn up to 100 more and alignment with the slope earns up to
150 in either stance. Wipeouts forfeit only the current jump. The HUD shows
the landing award, run total and trail best.
`racerPose()` bends the knees and elbows around the boots and grips, tucks the
skis toward the body at the apex and extends the legs for touchdown. `racerMesh()`
projects the clothing and equipment from the same joints through spins and falls.
Its `garment()` helper sweeps continuous sleeves and pant legs around bent
joints. `fabricShade()` blends the lighting from shared vertices.
`drawRacerShadow()` casts the posed skier, skis and poles onto the snow before
drawing spray. The shadow softens with height and follows the curved jumps.
Race flags and red-and-white jump pennants bend at a spring collar near the
snow. `strikeSkiGates()` checks the skier’s reach and clearance. `gateBend()`
drives the knockdown and rebound in `drawSkiGate()`. These impacts leave
speed and balance unchanged. The two-second missed-gate penalty still depends
on the skier’s position at the timing line. Paired pennants mark sculpted snow jumps. The packed centre gives full lift
and the rounded shoulders give smaller hops. `jumpSurface()` supplies the
same curved profile for rendering and takeoff. `skiDrop()` combines the sustained
grade of each trail with rolling terrain. Clover Glade, Bluebird and Raven Ridge
drop 68, 78 and 88 metres per 100 horizontal metres on average, respectively.
The local grade drives the chase camera and acceleration.
Raven Ridge has five one-sided drops in the woods and two full-width cliffs.
The wooded edges taper toward the trail, which descends gradually over 48 metres
to meet the lower snow. DANGER signs stand 14 metres uphill in the marked
glades and on the piste for full-width drops. The skier carries
forward over the edge without an upward push. A charged jump still adds lift.
`cliffElevation()` applies the cumulative drops from `ravenCliffs` to the camera,
terrain and airborne clearance. Striped poles mark cleared lines in the trees.
Carving and braking throw powder from the edges. A clean landing compresses the
skier’s legs. All three modes allow skiing through the glades on either side.
`powderDepth()` blends to deeper snow over six metres. The steeper trails
keep the skier moving through powder, where drag is higher, edge grip is lower
and tracks are deeper than on the groomed run. An arrow shows the direction and distance
back to the nearest trail edge. The same downhill distance finishes a run in
the forest, and missed race gates still count.

`forestRow()` places the same firs and cabins for rendering and collision checks.
Hitting a fir makes the skier flinch and shakes snow from the branches.
The hit leaves speed, steering and trick scoring unchanged.
Hitting a cabin or landing sideways starts a 1.65-second wipeout. `startSkiFall()`
captures impact speed and direction. `tumble()` carries the skier into a shoulder
slide with a second burst of powder on contact. Deep snow shortens the slide.
The skier braces, gathers the skis and glides toward the trail. Race time
continues during recovery.

Race adds two seconds per missed flag pair. Beat an average of 15 m/s for a bonus.
Freestyle gives one bonus crystal per 300 points up to three. Every finish pays
one, two or three crystals by trail difficulty. Clover Glade unlocks gold skis and
Bluebird, which unlocks a glacier jacket and Raven Ridge. Uncheck Wear unlocked gear
to use the explorer's usual clothing and ski design.

`boardLift()`, `advanceSlope()` and `drawSlope()` in `dist/downhill.js` own the
temporary `snow.ski` session. Runs use shared energy and can finish at zero.
Escape or Exit returns to the boarding spot. Reloading does the same.

## Energy

A full 100-point meter covers ten minutes of active play at the shared rate in
`advancePower()`. Free time, including walking, skiing, ordinary boat travel and
neighbor conversations, restores 20 energy every five minutes of simulated time.
Requests and repeat answers add up to 20 according to the
[retry schedule](learning-and-rewards.md#discoveries-and-upgrades). Flash answers
add 20 because an incorrect answer ends the streak. The meter caps at 100.
Admin energy remains unlimited. There is no offline recharge.

`currentEnergyActivity()` classifies each activity. Block new paid activities at zero
with `requireActivityPower()`. Walking and ordinary boat travel remain available.
`finishingTurn()` lets players finish a race, match, surf heat, slingshot round,
crossing attempt or patrol sector. A moving snow vehicle or floatplane can stop safely,
and a cast or frisbee throw can resolve. Free-form swimming, tow sports and creature
rides use the safe returns in `finishExhaustedActivity()`. Test entry, completion,
pauses, recovery and re-entry when adding an activity.

## Sea mounts and pet dragon

Swim within reach of a surfaced shark to automatically latch on. The shark cruises at a relaxed
roughly 1.5 times swimming speed, with gradual turns and an animated tail beat; WASD/arrows steer it
around islands. A fading foam wake trails behind the rider. Every ten seconds the shark smoothly
submerges and resurfaces, briefly leaving only the rider’s bright snorkel above water; steering
continues underwater. All swimmers also wear the snorkel alongside their goggles. X or Hop off shark
returns to swimming, with a brief cooldown before another latch. Approaching a clear shoreline
makes the shark dive offshore while the rider rolls onto walkable beach. Shark rides clear when
returning to shore, boarding a boat, or changing profiles/age levels.

When riding a shark or blue marlin at the surface, the rear body fades into the water toward
the tail fin. All sea animal rides (shark, blue marlin, and Loch Ness monster) share steering and shoreline
avoidance, a ten-second dive cycle, head-first submerging beneath bridges, snorkel and foam wakes,
and the same quick shore tumble, prone pause, head shake, and recovery.

Loch Ness monster encounters are currently disabled by `LOCH_NESS_ENABLED`: sightings do not
spawn or render, and swimmers cannot mount the monster. The dormant encounter and ride code
remains available for re-enabling later. Sharks, blue marlin, and the cottage pet dragon
remain available.

Blue marlin also surface near swimmers, with a blue back, silver belly, forked tail, and long bill.
Swim within reach to ride one; arrows/WASD steer and X or Hop off dismounts. Marlin dive beneath
bridges and land riders safely on clear beaches. Riding does not award a fishing catch or require
a lure.

A violet pet dragon waits beside the cottage. `petDragonBlocks()` follows the resting dragon's
position and clears its footprint while mounted. Press E nearby or tap Fly on pet dragon, then steer
with WASD/arrows. It flaps its wings, casts a ground shadow, and flies over land and water. X
descends onto clear island ground or splashes down in open water. In water the dragon
folds its wings, paddles, and leaves a wake; X takes off again, and swimming toward a clear
beach climbs ashore. Swimming uses the rider’s energy; Return to cottage brings the rider home.
After landing or running out of energy, `dismountPetDragon()` places the explorer on clear
ground on the same island within mounting range. If there is no room, the explorer keeps
the landing spot and the dragon returns to the cottage.
Landings on the outer islands record the visit, including on Moonstone near the spaceport.
Flight saves use the last safe takeoff point, and
the pet returns to the cottage on profile/age changes or reload.

## Verification

See [testing](testing.md). Focus test names on `island`, `bridge`, `swim`, `shark`, `marlin`,
`dragon`, or `energy`. Check access boundaries, water entry/exit, mount/dismount, safe positions,
and profile/age cleanup. Inspect shoreline transitions and layering in a browser.
