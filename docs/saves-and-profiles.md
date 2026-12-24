# Saves and profiles

## Code map

In `dist/app.js`, start with `PROFILE_KEY`, `AGE_LEVELS`, `defaults`, `progressKey()`,
`loadProgress()`, `save()`, `createProfile()`, `switchProfile()`, `switchAge()`,
`requestProfileAction()`, and `confirmProfileAction()`. The current-adventure reset is the
`#confirmReset` click handler. Admin behavior is in `applyAdminOverride()` and `exitAdminMode()`.

## Storage and ownership

All storage is browser `localStorage`, scoped to the page origin. A deployment on the same
origin retains access to saves; a different origin has separate storage. Failed saves display
“Session only.”

| Scope | Contents / behavior |
| --- | --- |
| Profile registry | `skyseed-profiles-v1`: active profile ID and explorer records |
| Legacy explorer age saves | `skyseed-v1` for 11–12; `skyseed-v1-${age}` for other ages |
| Other explorer age saves | `skyseed-profile-${id}-${age}` |
| Legacy age preference | `skyseed-age`; selected age is also kept in each profile |
| Explorer across ages/adventure resets | Name, character, selected age, beach pass, speedboat unlock, jet ski, Baja quad, and Redline dirt bike ownership, energy, lifetime fish, fishing/speedboat/jet ski fuel tanks, reserve gas, floatplane gas, permanent rocket ticket, earned launch fuel, free Frostpine travel, ski designs, pine positions and jump shapes |
| Per explorer and age | Solved IDs, crystals, earned reward total, upgrades, collection inventory/tickets, bait/lure, sponsorship progress, watersports gear (including the 50-crystal windsurfer), surf rental/best score, wakeboarding best score (`wakeboardBest`), island visits, Flight School lesson, parked floatplane and boarding point, space museum exhibit cursor, and saved travel state |
| Session only | Active mini-game simulation, creature rides, effects, admin mode with unlimited energy and boat gas |

The age save holds `friends` (completed favors by venue name) and `practice` (skill scores from −2 to 3). Missing maps start empty. Adventure resets clear both. Flags, Parcel Run and vehicle trim derive from the favor counts. The age save also stores `answerMisses` (0–2, absent means zero) by math ID,
specialist lesson stream or route mode. Each specialist stream has one active lesson.
Closing a dialog or regenerating a route preserves misses until success or adventure reset.
Only saves without this map use the legacy five-crystals-per-discovery minimum for
`earnedCrystals`. The active dialog and route layout remain session-only.

Some profile-wide values are mirrored into `state` for runtime use. Field location alone does
not establish ownership: inspect normalization and `save()` too. Travel state includes a
single-use ferry ticket and remaining ride time; ferry access is not permanent gear.

The first successful West Passage saves `villagePass` on the explorer, including when
the player immediately sails back. Changing age or restarting the adventure keeps access.
A full profile reset clears it. The age save holds `village` coordinates only while ashore
in Frostpine. The usual `x` and `y` remain the island return position. Reloading in the
village restores skis, with invalid coordinates falling back to the terminal. The borrowed
vehicle, blade position, temporary tracks and destination arrow last only for the session.
The explorer’s `skis` store the length index and twelve palette indices. Missing or invalid designs use medium teal skis.
The age save keeps `downhill` completion, best race time and highest run score per trail across modes. Each landing saves a new best immediately, even on an unfinished trail with `complete: false`. Gear and trail access derive from completion. Adventure resets clear these records.
The age save keeps `groomedTrails` as polylines until a Weather Station snowfall or adventure reset.
Requesting snow commits the reset immediately. The storm and plow runs last only for
the visit. Leaving or reloading restores the original roads immediately. The explorer
profile keeps `plowedTrees` keyed by forest generator index across ages, ferry trips,
reloads and adventure resets. `loadVillageForest()` imports older age saves once,
preferring the active level on conflicts. An empty profile map records a restored
forest so older saves cannot undo a visit to Reforestation House.

Each successful shovel stroke saves the height and both tabletop edges in
the explorer’s `jumpShapes`, keyed by the original peak coordinates. These
survive age changes and adventure restarts. A full profile reset clears them.
Player-built jumps use the same format with `custom: true` and integer
peak coordinates in the western meadows. `jumpOrigins()` includes those
locations alongside the five original peaks when loading. `normalizeJumpShapes()`
ignores malformed builds and unmarked locations outside the original five.
When older builds crowd another ramp, it trims the longer facing extension
one stroke at a time until the required clearance is restored. Heights and
unrelated ends are preserved.
`restoreMeadowJumps()` uses the original shape for any missing jump.
Height 5 saves the last step before removal. At zero, a custom jump’s entry
is deleted. An original peak keeps a `removed: true` marker so it stays
absent and its site is available for new builds across reloads.
The shovel and walking mode are temporary.

## Profile management and resets

Settings contains named explorer profiles with boy/girl character choices and a character preview.
Create a profile, rename it, or switch players from the saved profile picker. Characters appear
while walking, boating, diving, and swimming. Each profile saves its own selected age level and
independent progress for all four age levels, including crystals, collections, trading tickets,
upgrades, and fish. Existing browser progress belongs to the initial Explorer profile and can be
renamed. Profiles use browser localStorage; no account or backend. In Settings, the compact
profile grid keeps the edit fields and actions together. Reset profile clears all four math
levels, permanent gear, lifetime fish, records, and reserve gas while keeping the name,
character, and selected level. Delete profile
removes the player and every age save. Both require a confirmation naming the player. Full resets
restore starting energy and fuel; deleting the last player creates a fresh Explorer. The journal’s
Start again option still resets only the current adventure.

`confirmProfileAction()` snapshots storage and attempts rollback if persistence fails.

## Compatibility rules

- `worldLeft` records the map edge in each age save. For older saves without it,
  `loadProgress()` moves explorers on Baja, planes parked on its shore and nearby
  parked boats 1,280 pixels west. Other islands and open-water ferry positions stay fixed.

- On startup, selected ages 5–6 and 7–8 migrate to 9–10 for every saved profile, including
  inactive players and the legacy `skyseed-age` preference. The next save persists the upgraded
  profile registry. Ages 9–10 and 11–12 stay unchanged. Each age's progress remains separate:
  existing 9–10 progress loads normally, and younger-level saves remain untouched rather than
  copying solved IDs or rewards into a different curriculum. Settings disables the younger levels.
- Question IDs 0–99 retain their original meaning; expansion adds IDs 100–199. Preserve solved
  progress when changing curriculum. `loadProgress()` filters and deduplicates valid IDs.
- `travelRules: 2` marks single-ride ferry saves. Old permanent passes are discarded;
  `loadProgress()` clears old ticket ownership and does not convert it into a free ride.
- Jet ski ownership is a permanent 150-crystal purchase mirrored into the explorer and age save.
  Missing jet ski fuel initializes to a full tank; purchases never auto-unlock from earnings.
- Beach pass and speedboat ownership migrate from any age save to the explorer. Legacy purchased
  anchors (`anchor: true`) in either a profile or age save become permanent beach passes
  (`beachPass: true`) without charging again. New saves use `beachPass`; anchoring itself is basic
  boat equipment. Full reset removes
  all age saves before loading fresh state so permanent gear cannot migrate back.
- Lifetime catch counts migrate once from age saves when the profile lacks lifetime totals.
  Subsequent catches update both the age count and explorer lifetime count.
- Fuel tanks initialize only when absent. Relaunching or resetting the adventure must not refill
  them. Full profile reset creates fresh tanks.
- `save()` chooses safe activity exit/takeoff positions rather than persisting every transient
  animation. Parked vessel type, location, heading, beach anchorage, and occupied ferry state
  have separate restoration paths. Test reloads as well as ordinary exits.

Boat explosions and repair crews are session-only. `restoreRebuiltBoat()` clears the destroyed
vessel's offshore/beach parking and anchor references immediately and returns its position to the
home dock, so `save()` records safe dock recovery rather than a wreck or mid-build animation.
Remaining ferry time and tickets, fuel/reserve, ownership, and unlocks retain their usual ownership
and countdown rules. Reload restores one docked boat; `resetPetDragon()` clears crews on profile,
age, and adventure/full-profile resets. See [boats and fishing](boats-and-fishing.md).

The [floatplane](activities.md#driftwood-flight-school) starts with an empty `planeFuel`
tank on each new or fully reset profile. Admin mode allows unlimited flight without
changing earned gas. `flightIndex` and `parkedPlane` are adventure fields. Reloading
during taxi, flight or rescue returns the player and plane to Driftwood. Reloading
after stepping ashore preserves the aircraft and boarding spot. A plane left afloat after a
wing dive reloads in place with `afloat: true` and no shore, and the swimmer reloads at the
usual safe dock. The active simulation
and repair timer clear on reload, age or profile changes and resets.

## Admin override

While active, the Jump to controls call `adminTravel()` to end the current activity and save a new location on Main Island, Mainland Beach, Rocket Island, the yacht dock, or Frostpine Village.

Settings → Admin override accepts password `admin`. Unlocking sets the active explorer’s current
math level to 100,000 crystals and grants all crystal purchases without charging the balance.
The current level receives all island upgrades, a surfboard rental, one ferry ticket, five bait,
lures, a windsurfer, a wakeboard, and waterskis. The explorer receives the beach pass, jet ski,
permanent rocket ticket, Carnival Yacht pass and free Frostpine travel without a crossing. The balance also unlocks the speedboat.
The grants save immediately under their normal ownership and reset rules. Unlocking leaves the
explorer in place and preserves any running ferry timer.

Unlocking admin mode refills and saves the explorer’s energy and all three boat gas tanks at 100%.
Energy and boat gas stay full while admin mode is active. Exiting admin mode, changing player or age,
resetting the adventure, or reloading resumes normal consumption. The saved refills survive a page
refresh. Unlocking again requires the password.

The password is a client-side convenience control in this browser-local game. Discoveries, lifetime
crystal rewards, fishing sponsorship, and rocket launch fuel follow their ordinary earning rules.

## Verification

See [testing](testing.md). Focused test names include `profile`, `legacy`, `migrate`, `reload`,
`age`, `reset`, `gas`, and `admin`. For new fields, verify another player and another age, reload,
current-adventure reset, and full profile reset according to the ownership table.

Rocket access (`currentProfile().rocketPass`) and launch fuel (`rocketFuel`, 0–999) belong to the
explorer, persist across ages/adventure resets, and clear on full profile reset/deletion. Missing
fields initialize to no ticket and zero fuel. Star Patrol saves the personal best (`patrolBest`) per explorer and age as points are earned. Old saves start at zero. Waves, shields, and the active score are session-only. The per-age `spaceQuestionIndex` cycles 20 museum
exhibits. Ignition consumes one fuel immediately and saves; abandoning a launch does not refund
it. Flight, capsule, rocket recovery, and repair crews are transient. Saves during
flight/recovery point to safe Moonstone launchpad ground with the island ID retained.

The Carnival Yacht pass (`currentProfile().yachtPass`) survives reloads, age changes, and
current-adventure resets. A new or fully reset explorer starts without a pass. Cruises,
waterslide runs, and the return swim reload at the Whispering Island pier. Judged crystal
rewards save immediately to the current age.
