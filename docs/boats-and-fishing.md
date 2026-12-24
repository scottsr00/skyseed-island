# Boats and fishing

## Code map

All entry points are in `dist/app.js`.

| Area | Entry points |
| --- | --- |
| Boats | `launchBoat()`, `launchSpeedboat()`, `boardOwnBoat()`, `exitBoat()`, `returnBoat()`, `driveBoat()`, `moveBoat()`, `boatPoseClear()` |
| Ferry | `openFerry()`, `confirmFerryBoarding()`, `buyFerryTicket()`, `boardFerry()`, `advanceFerryRide()` |
| Anchorage | `buyBeachPass()`, `anchorBoatAtBeach()`, `returnToAnchoredBoat()`, `restoreBeachAnchor()` |
| Fishing | `fishingTier()`, `fishingTargets()`, `castFishing()`, `reelFishing()`, `landHookedFish()`, `advanceFishing()`, `sponsored()` |

See [world and travel](world-and-travel.md) for island access, swimming, energy, and mounts.
See [saves and profiles](saves-and-profiles.md) for ownership and migration,
[rendering](rendering-and-effects.md#boat-motors-and-spray) for motors and spray, and
[activities](activities.md#activity-index) for watersports and beach games.

## Beach anchoring

Every boat includes an anchor for ordinary offshore exits. Buy a permanent 50-crystal beach
pass directly in the Fishing & travel menu to access Mainland Beach, including swimming ashore. The pass stays with the explorer
across age levels, adventure resets, and reloads. Older purchased anchors automatically become
beach passes without another charge; a full profile reset removes the pass.

With a pass, within 105 world pixels of the shore, Q or Anchor & go ashore parks the fishing boat,
speedboat, or ferry and animates the trip ashore. Without a pass, the action opens Fishing & travel to buy one.
Return to the mooring flag and press E or Return to anchored boat to reboard. Boat position, type,
and beach mooring persist across reloads.

Arriving offshore without a pass shows a 50-crystal reminder once per approach. Swimmers also
get a Beach pass required purchase action that opens Fishing & travel. Six lifeguard chairs
span the entire coast at equal intervals. The nearest guard climbs down, runs along the sand
to the swimmer’s shoreline position, and waves both arms with a beach-pass reminder. Guards
return to their chairs after the swimmer leaves or buys a pass. They do not restrict ordinary
boat anchors; the beach pass still gates going ashore.

## Ferry

A ferry waits at the main island dock. A 25-crystal ticket buys one five-minute ride, consumed on
boarding. Fishing & Travel groups its purchase and ownership buttons under Fishing supplies,
Passes, and Watersports. The jet ski button includes its dock location. Ferry Pass switches from purchase to boarding after purchase.
Buying a pass here does not move the player or start the timer.
E at the dock shows a compact map confirmation: Enter/E uses the ticket (or buys and
boards for 25 crystals), and Escape cancels. The upper-right countdown matches the speed and trim
instruments. Time pauses during fishing, question dialogs and the West Passage, but continues ashore.
While time remains, reboard beside the parked ferry or use either ferry dock to recall it
and resume the ride. This also works after switching boats or reloading. Reboarding
costs no crystals and keeps the remaining time. At zero the ferry stops in place and cannot be controlled, but
fishing and disembarking still work. After its rider leaves, the expired ferry returns to the main
dock. Occupied rides and remaining time survive reloads. Legacy permanent passes are removed;
Crystal Cavern no longer requires one.

The red and green buoys on the western edge and minimap mark the
[West Passage](activities.md#west-passage). `channelBlocked()` keeps other boats out
and gives the ferry clearance between the markers. `moveBoat()` checks the swept path
for westbound entry before the world-edge turn. Ordinary ferry travel remains free at
zero energy, including the return from a crossing.

Finishing West Passage unlocks a separate [Frostpine](world-and-travel.md#frostpine-village)
trip at either pier. The crossing ferry parks at the main pier when the explorer steps
ashore. The ride timer stays paused in Frostpine. Returning from the village leaves the
explorer on the departure pier with the remaining ferry time intact.

Tickets and remaining time belong to the current age save. See the save document for migration
from obsolete permanent passes.

## Owned boats

Five total catches unlock a Skyseed Angling Co. sponsorship celebration, unlimited bait, and a
steerable fishing boat at the fishing dock. The fishing boat launches and returns there, with a
Launch fishing boat action in the normal map actions near the fishing dock, outside the fishing menu.
Dock commands are Go fishing (F), Launch fishing boat (E, once sponsored), and Dive into the sea
(X, when clear water is within reach). `canFishAtDock()` gates the dock actions and fishing shortcut. Boarding and reboarding skip control tips. An empty tank still triggers a warning after reserve gas is applied. X /
Exit boat automatically moors at a nearby dock, parallel to the pier, with the stern toward land and bow facing open
water, then steps ashore. `nearbyBoatDock()` includes the berth approach and picks the closest
berth; dock exits take priority over beach anchoring. `dockedBoatPose()` keeps a small hull gap (2.5 pixels for the ferry, four for owned boats) alongside the pier, sliding along its length
to clear shore and trying the other side when occupied. It provides hull clearance
and the same stern-first pose for Return boat. Dock boarding reach includes the clearance
needed by parallel hulls beside narrow island shorelines. Saved ferries parked beside a dock
adopt the snug berth on reload. At clear island shoreline away from a dock, X steps ashore
without spending energy and leaves the boat within reboarding reach. The offshore boat position
and heading persist on reload. Farther from shore, the rider first throws an anchor with an unfurling
rope, then dives into the sea. The boat stays still during the throw and the rope remains while it
is moored. Anchor throws land in clear water at least 72 pixels from the boat. Reboarding
automatically hauls the rope and anchor aboard before steering resumes. Ambient world updates
continue during both throwing and hauling; only the rider and boat controls wait. Beach moorings retain their
anchor position across reloads. Swim with WASD/arrows, walk onto shore, or use E beside your parked
boat to reboard. Fish from your boat or return it to the dock; Crystal Cavern can be reached without
a ferry pass. Sponsorship is saved per age level.

Earn or hold 100 crystals to unlock the main island’s new speedboat dock, southeast of the original
harbour. No crystals are spent. The unlock stays with that explorer across age levels, adventure
resets, and reloads; existing saves with 100 earned crystals or a balance of at least 100 also
qualify, including admin grants. Launch with E at the dock or tap the dock. Fishing & travel
provides supplies, beach pass, ferry pass, and watersports purchases.
The teal-and-white speedboat has three outboards with
coordinated steering, exhaust, wakes, and trim spray. Its forward acceleration and untrimmed top
speed are 25% above the fishing boat, with quicker steering response and a tighter turning circle
even at full speed. At 80% trim (4 of 5), the speedboat reaches 297.36 world pixels per second.
Fishing, anchoring at the beach, outer-island docking, saved
parking, reboarding, and dragon-fire explosions work with the speedboat.

## Jet ski

Buy a jet ski for 150 crystals in Fishing & travel or at the signed jet ski dock on the
southeast shore of Crystal Cavern island, separate from the main island. Buying spends
crystals once; ownership belongs to the explorer across ages, adventure resets, and reloads.
Full profile reset removes it. `buyJetski()`, `launchJetski()`, and `jetskiArt()` own the flow.
E or tapping the dock buys it first, then launches on a subsequent interaction nearby.

The gold-and-coral personal watercraft has a raised solid front hood, steering handlebars,
and a straddling rider with feet visible outside the hood when facing the camera.
At speed, holding a tight turn swings the stern outward. After about 1.5 seconds at full steering and sufficient speed, the bow stays in place as the hull spins around it. Easing the steering restores forward travel.
The hands follow the turning grips; hood/rider draw order follows the heading. It has
a compact collision/wake hull, one jet wash,
and uses `recordHullWake()` with the shared effect scaler at 0.6. Jet propulsion adds a
wider, longer center wash and a constant center rooster tail while the engine runs, with
throttle increasing the spray. `advanceJetskiJet()` feeds the shared world-space spray
renderer: after takeoff the raised nozzle expels its remaining water for up to 450 ms,
fading as it drains, then refills on landing. Droplets retain their launch elevation and
fall to the water independently. Stopping, fishing, anchoring, fuel exhaustion and boat
motion resets stop emission; already emitted droplets finish their arcs. Its fixed top speed is
250 world pixels/second, with 1.8× fishing
boat acceleration, 3.5 radian/second steering and quicker turn response. Beach wave launch
impulse is twice the neutral fishing boat impulse, exceeding even fully trimmed boats.
It has no trim setting, trim action, trim instrument, or Space trim effect.

Docking, offshore anchors, beach passes, fishing, outer-island parking/reload and reboarding
use the shared boat flows. Its separate persistent fuel tank follows the owned-boat fuel
and reserve rules. Dragon fire and
free repairs use its home dock with 15 seconds of construction.

## Automatic boat repairs

The Carnival Yacht reopens at Whispering Island exactly three minutes of active play after
dragon fire ignites it. This includes ignition, debris, and crew arrival. Its blast and
debris spread scale to the larger hull. Seven workers parachute onto a crane-equipped
workboat moored alongside and rebuild the hull, paint, deck, bridge, flume, and funnel.
They leave on windsurfers 900 ms apart. The workboat casts off after the last jump.

Dragon fire can destroy the sponsored fishing boat, speedboat, ferry, and watersports tow boat.
After the existing 11.8-second ignition/explosion/debris sequence, two repair workers parachute onto
that vessel's home dock over 3 seconds and rebuild it for free. Construction gives every feature two distinct steps: frame then hull, primer then paint,
unfinished then finished deck, steering column then wheel, and each engine's mounting/lower unit
then its cowling, one engine at a time. The speedboat adds its windscreen frame then glass; the
tow boat fits then finishes its tower. The ferry separately builds cabin walls, roof, windows,
chimney, flagpole, and flag, each in two steps. Dock labels name the current feature and step.
The crew descends under colored parachutes, lands on the pier, and folds the canopies before
construction starts. Workers grip the risers during descent. `drawRepairSprite` keeps their boots planted as they lean into staggered hammer swings while building. On completion, each worker jumps
onto a waiting windsurfer and sails away through a clear sea lane, leaving an independent,
0.42-scale shared boat foam wake. The bow-mounted mast and aft sail follow the heading,
using the same surfboard, northwest wind-oriented rig, and articulated upwind rider
as player sailing. `BOAT_REPAIR_TIMING` keeps all
durations together: fishing 20 seconds, tow 30 seconds, speedboat 40 seconds, ferry 60 seconds,
measured from crew arrival. The second worker jumps 900 ms after the first. Each departure takes 7 seconds, including an 800 ms jump. The vessel is usable
as soon as construction finishes, subject to ordinary sponsorship, ownership, energy, and ticket rules.

`boatUnavailable()` guards launching, ferry confirmation, reboarding, beach returns, and tow
activities through destruction, crew arrival, and construction. Dock interactions explain that
repairs are underway. Each vessel has an independent session-only `boatRepairs` entry; repeated
fire cannot restart a repair. Repairs progress offscreen and during other activities, but modal
dialogs pause their clocks. Rendering never advances construction.

`restoreRebuiltBoat()` returns the vessel to its home berth and clears its stale parking, beach
mooring, and anchor references as soon as destruction is registered. Offshore occupants stay
swimming; interrupted fishing, driving, or towing never resumes automatically. Rebuilding does
not change sponsorship, unlocks, equipment, fuel tanks/reserve, tickets, or remaining ferry time.
Existing ferry countdown rules continue during repairs. Reload ends the session-only effects,
with one docked vessel and the usual safe saved explorer position. Profile/age switches and
adventure/full-profile resets clear explosions and crews through `resetPetDragon()`.

## Driving and trim

Boat hull collision checks cover land, docks, built bridges, and other boats, including the tow
boat. Airborne fishing boats, speedboats, ferries, and jet skis can pass over islands.
`advanceBoatWaves()` checks the whole hull at touchdown: any island overlap immediately
triggers the shared fire explosion and free home-dock repairs through `destroyBoat()`.
The rider is thrown into nearby clear water. Water landings keep their usual splash.
Docks, bridges, other vessels, and deep-ocean access still block airborne travel.
At the map edge, `driveBoat()` redirects the driven vessel into clear water at its current speed
when there is room. In reverse, the stern leads the turn back into the map.
Turns and long moves stop before contact; reverse lets a boat move away. Boarding positions
provide hull clearance beside docks. `boatObstacles()` tags each explodable hull with its
`vessel`. When `driveBoat()` is stopped by another vessel at `VESSEL_CRASH_SPEED` or faster,
`crashIntoVessel()` explodes both: the other through `explodeVessel()` and the driven boat
through `destroyBoat()`, each skipping the ignition delay. Slower bumps only stop the boat.
Ramming the parked floatplane calls `wreckParkedPlane()`, which sends its rebuild crew.

Boat driving: Up/W applies forward thrust, Down/S brakes before reversing, and Left/A or Right/D
steers smoothly relative to travel. The steering wheel and outboards keep the same input direction
while reversing; hull rotation reverses so the stern follows that input when backing up.
On the overhead map, point the joystick where you want to go. The bow can turn
from rest and holds that heading once aligned. Drag farther for more power.
Lift to coast. Hold Brake / Rev to slow down and keep holding to reverse.
Keyboard steering follows actual velocity, including coasting and braking before a direction change.
During a jet ski jump, Left/A and Right/D spin the ski while it carries its takeoff speed
and direction. On splashdown, the water absorbs sideways momentum. A stern-first landing
also sheds most of the backward speed, leaving a shorter slide before forward thrust can
accelerate the ski again.
The vessels accelerate gradually, coast when released, and lose momentum when an obstacle blocks their course.

Press Space while driving a boat to trim the outboard motors: five separate presses raise trim from
0 to 5, then five lower it back to 0. Trim positions 1–4 widen the spray and add up to 18% forward
speed before the speedboat's additional boost at position 4, the fastest setting. At position 5
the props are nearly out of the water, so the boat slows to 75% of its untrimmed top speed while
throwing larger twin rooster tails. Starting from rest
at maximum trim takes about 11 seconds to reach its reduced forward top speed. The maximum-trim
rooster tail stays full-sized under forward throttle even from a standstill. Lowering back to 4
restores propulsion; spray fades after releasing the throttle. Holding Space does not repeat trim
changes, and Space still casts while fishing.

In calm water, `drawIdleBoatRipples()` draws expanding arcs around floating hulls,
including unattended boats and the docked yacht. The arcs fade as boats accelerate
and disappear at 12 units of speed or when the hull lifts clear of the water.

Beach waves pass behind boat hulls. Below the 12-unit launch threshold,
`drawIdleBoatSplash()` samples the wave-facing edges of the tapered hull and
throws foam and droplets outward as the crest reaches each section. The wave
clock also drives parked and unattended hulls. This has no effect on motion,
fuel, or anchoring.

Coastal crests launch moving boats through `advanceBoatWaves()`, using the same wave surface
and repeating breaking lips as the beach renderer. Heading offshore into the break, proximity
to the lip, wave size, speed, and motor trim increase the jump. Each trim level adds 12% of
the neutral-trim launch velocity, so trim 5 reaches about 2.56 times the jump height of trim 0
at the same impact speed. Fishing boats jump highest, speedboats less,
and ferries make a small hop. `advanceBoatWaveSpray()` emits spray progressively from bow
to stern as each hull section crosses the same crest, including during a jump. The dense
sheets cover both sides of the full hull with six particles per section: a mix of fine drops,
larger splashes, and translucent mist. Spray travels mostly outward with slight forward carry,
but falls sooner to keep it close to the boat; mist expands and fades quickly. Droplets start on the tapered hull outline, including the pointed bow. Their outward
velocity clears the widening hull as the boat advances. Far-side spray is masked behind the raised deck; ballistic landings throw a radial splash
and expanding foam ring. Higher trim also raises the bow around the stern during flight.
Trimmed boats touch down stern-first, then flatten over 140–300 ms as landing spray and foam
travel along the hull from stern to bow. Neutral trim retains the flat radial landing splash.
Hull, cabin, and rider share the pitch motion above water-fixed shadows, with no
new wake emitted while airborne. These effects are session-only and reset with boat motion.

## Fuel and fishing

Fishing boats, speedboats, and jet skis start with separate full tanks. Each tank supplies five minutes
at maximum speed; consumption is proportional to speed, including reverse, and stops while fishing
or with engines off. Empty boats stop and can still fish to recover gas. Catches refill the current
owned boat up to 100%; catches from shore or the ferry build a reserve that transfers into the next
owned boat boarded, retaining any overflow. Tanks and reserve belong to the explorer and persist
across age levels, resets, and reloads. Relaunching never grants free gas. The Settings admin
override refills all three tanks and pauses gas consumption for the admin session.

Fishing takes place directly on the map, without a fishing panel or distance labels. Buy supplies
in the left Fishing & travel submenu. Start fishing from the dock or boat actions, or with F. Five crystals buys five bait; lures
cost 20 crystals, are used automatically once owned, and do not use bait. There is no tackle
selector. Shore fishing always catches Bass, Salmon, and Catfish (+2–5% gas), with bait or lures.
Existing Snook, Redfish, and Trout catch records remain in the lifetime log. The permanent
bottom-left fish icon toggles `catchHistory`; `updateCatchHistory()` shows the selected explorer’s
lifetime species counts and total, across ages and adventures. Feedback appears above the normal
map actions; Reel appears when a fish is hooked, and Stop fishing remains available throughout.
Click/tap water to cast, use arrows to aim, Enter/Space to cast, R to reel, and Escape to stop.
There is no separate tackle selector, shop popup, or catch log inside the fishing activity. From any boat in shallow water, bait or lure
catches Tarpon, Wahoo, and Kingfish (+10–15%). The small fishing boat warns the player before its hull reaches the
deep-water boundary and must stay in shallow water. Every other boat can enter the darker
outer ocean. Fishing there yields Tuna,
Blue-ringed Octopus, and Shark (+10–15%). Lead moving fish with a 0.9-second cast; tap R six times
to reel, with no two-second pauses. Catch badges show lifetime counts for the explorer across age
levels, adventure resets, and reloads. Existing counts migrate once into lifetime totals.

Fishing on an owned boat fills only available tank capacity; excess from that catch is not added
to reserve. Shore and ferry catches accumulate reserve; boarding an owned boat transfers only
what fits and retains unused reserve. Sponsorship uses the current age's catches, not the
explorer-wide lifetime badge total.

`fishingCastPose()` drives the rod and gripping hand through backswing, release, and follow-through.
`drawFishingAngler()` renders the detailed explorer, braced legs, jointed arms, and attached reel for
idle aiming, casting, and hooked-fish retrieval on shore and all three boats. `hookedFishingPose()`
drives the loaded-rod lean and reel crank from elapsed simulation time and each accepted pull.
The angler shifts weight over planted shoes, braces the rod with the far hand and turns
the crank with the near hand. The head stays angled toward the water as the torso leans.
Fishing replaces the ordinary walking/boat occupant sprite so no static arms remain beneath the pose.
Drawing does not advance fishing state; dialogs pause the cast and reel animation clocks.

## Verification

See [testing](testing.md). Focus test names on `boat`, `ferry`, `gas`, `fish`, or `anchor`.
Verify launch/boarding, hull collision, exit/reboarding, parked vessel type and reload, fuel
ownership, and age/profile cleanup. Visually check dock clearance, anchoring, controls, and spray.
