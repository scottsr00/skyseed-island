# Architecture

## Source and entry points

| File | Responsibility |
| --- | --- |
| `dist/index.html` | Static page, canvas, HUD, panels, dialogs, touch controls; script order |
| `dist/style.css` | Layout, responsive UI, controls, CSS collection artwork |
| `dist/app.js` | Shared state, persistence, curriculum, world, most activities, input, Canvas rendering |
| `dist/redline.js` | Redline Ridge coast, bike shop, learning center and motocross |
| `dist/baja.js` | Baja Bonanza coast, quad shop, race physics, rivals and circuit rendering |
| `dist/yacht.js` | Carnival Yacht cruise, waterslide controls, judging and chase camera, first-person Seagull Slingshot |
| `dist/flight.js` | Driftwood Flight School, floatplane taxiing, cockpit simulation, landing and rescue |
| `dist/rocket.js` | Space Museum questions, rocket launch, Star Patrol, cockpit exploration, recovery and rendering |
| `dist/crossing.js` | [West Passage](activities.md#west-passage) channel, ferry crossing, chase camera and controls |
| `dist/surfing.js` | Surf rental/session, coastal waves, surfing physics and rendering |
| `dist/neighbors.js` | Resident requests, route games, skill selection and friendship rewards |
| `dist/downhill.js` | [Chairlift and downhill skiing](world-and-travel.md#downhill-skiing) within the village session |
| `dist/village.js` | [Frostpine Village](world-and-travel.md#frostpine-village) travel, equipment, sites, trails and rendering |
| `dist/scenery.js` | Island terrain, destination landmarks, map labels and discovery badges |
| `tests/game.test.cjs` | Node test suite and VM/DOM substitute |
| `package.json` | Server, syntax check, test commands |
| `.openai/hosting.json` | Sites project identity and static directory |

`dist/` is the maintained source, despite its name. There is no bundler, transpiler, dependency
installation, or generated build output. The ZIP is a separate snapshot; the running app uses
`dist/`. Keep the static site self-contained.

## Initialization and shared state

`index.html` loads `redline.js`, `baja.js`, `yacht.js`, `rocket.js`, `flight.js`, `skydive.js`, `crossing.js`, `surfing.js`, `scenery.js`, `village.js` `neighbors.js` and finally `app.js` as classic scripts. Their top-level bindings
share a global lexical environment. Surf functions reference app bindings such as `state`,
`player`, `keys`, `ctx`, and activity flags; these dependencies are resolved when functions run.
This is a file separation, not an isolated module boundary.

`app.js` initializes the profile registry, loads the active age save through `loadProgress()`,
builds the question banks, and initializes world and activity state. Its final startup sequence
restores beach anchorage, calls `initSurfing()`, checks safe player placement, restores an occupied
ferry when applicable, then calls `resizeMap()`, `update()`, `checkSponsorship()`, and schedules
`tick()` with `requestAnimationFrame`.

Persisted age state lives in `state`; explorer-wide fields live in `currentProfile()`. Transient
activities use globals such as `boating`, `swimming`, `dragonFlight`, `wakeboardRide`,
`surfSession`, `volleyball`, and `frisbeeGame`. See [save ownership](saves-and-profiles.md) before
adding fields.

## Frame and input flow

`tick(t)` clamps elapsed time to 40 ms, advances simulation, applies movement, calls `draw()`,
refreshes the nearby interaction prompt, and requests another frame. `advanceSwimming(dt)` is
also the dispatcher for many activities and effects, including surfing, volleyball, frisbee,
watersports, dragons, boat motion, and energy. Its ordering and early returns affect which
systems run together. `advanceFishing(dt)` runs separately.

While `snow` is active, `advanceSwimming()` runs shared energy only. The movement branch of
`tick()` dispatches the direction vector to `advanceVillage()`, and `draw()` uses
`drawVillage()` with its own camera bounds. `restoreVillage()` synchronizes the HUD, zoom
and transient equipment on world changes, startup, player switches and resets.

Keyboard handlers near the end of `app.js`, pointer handlers, `nearby()`, and `interact()` route
actions according to the active activity. `initSurfing()` registers a capture-phase keyboard
handler that takes over during a surf session. Preserve repeat-key handling and focus guards.

On touchscreens, `initTouchFullscreen()` adds a fullscreen toggle beside the
collection buttons. If touch capability is detected later, the toggle appears
when a coarse pointer becomes available or on the first touch.
It requests landscape after fullscreen entry, prompts for
manual rotation if necessary and releases the orientation lock on exit.
The document root keeps dialogs and controls visible alongside the canvas.

On coarse pointers and screens up to 800 CSS pixels wide, hold or drag the lower-right
joystick to move and tap the lower-left action buttons with a second finger. `initJoystick()`
captures one pointer per pad. After a quiet center, drag distance scales movement up to
full speed at 65% of the radius. `travelInput()` follows the drag angle for exploration,
mounts and tow sports. For overhead boats, snowmobiles and quads, `stickCourse()` turns toward
the drag direction by the shortest arc and feeds in power as the vehicle lines up.
The separate Brake / Rev button overrides forward thrust on boats and snowmobiles.
The West Passage chase camera retains relative steering through `steeringInput()`. Direction keys gate the analog
input so clearing keys still stops travel. Other activities retain eight digital sectors.
Horizontal steering pads leave the pedals alone. Returning to
center, lifting, cancellation, lost capture, focus loss or resizing stops joystick input.
The window listens for releases by pointer ID even outside the pad. If the browser
misses a pointer release, lifting the last finger or starting a new primary touch on
the pad clears stale steering. A second finger can still tap actions while steering.
Selection and touch callouts are disabled on the controls so a long hold keeps steering.
`tick()` preserves the nearby button while its prompt stays the same. The pointer-up handler
covers secondary touches that produce no click, skipping controls that act on pointer-down.

Neighbor conversations pause movement while `tick()` advances passive recharge.
Modal dialogs and map panels are different: `document.querySelector('dialog[open]')` gates
simulation/input in several paths, whereas `openMapPanel()` manages nonmodal overlays.
`openMapPanel()`, `closeMapPanel()`, `toggleSubmenu()`, and `keys.clear()` control UI transitions.
Do not assume every open panel pauses the world.

## Rendering and UI

`toast()` updates a visually hidden live region for screen readers. Temporary status messages do not appear over gameplay.

`dist/style.css` defines `--body` (DM Sans for reading and controls), `--display`
(Barlow Condensed for headings and labels), and `--accent` (Knewave for titles and
score highlights). Canvas labels use Barlow Condensed directly. Keep stacked decimal
arithmetic monospaced so columns align. The Latin WOFF2 files and licenses in
`dist/fonts/` come from Fontsource 5.2.5 and ship with the static site.

`draw()` orchestrates Canvas layers; `resizeMap()` sets the backing resolution, world viewport,
and transform. `camera` maps world coordinates into the viewport. See
[rendering and effects](rendering-and-effects.md#layering-boundaries) for layering rules.

`update()` refreshes HUD, profile, inventory, and activity UI, and calls `save()`. It is not a
pure rendering function. `save()` also derives safe player positions and parked-vessel state.
Read their implementations before changing how often either is called.

## Change boundaries

A new activity typically needs entry/eligibility checks, input and touch routing, frame updates,
rendering, HUD controls, safe exit, save/reload behavior, and cleanup on player/age/reset changes.
Use the existing `switchProfile()`, `switchAge()`, and reset handlers as the integration checklist.

For future code extraction, prefer explicit inputs/outputs and small owned state boundaries.
Persistence and question data are candidates, but extraction should preserve script ordering,
existing saves, and behavior verified by the VM tests. Documentation does not imply those
boundaries have already been implemented.

Boat destruction and repair effects advance through `advancePetDragonFire()` at the start of
`advanceSwimming()`, before activity-specific early returns. The later
`advancePetDragon(dt, false)` avoids a second fire update. This keeps offscreen repairs running
during other activities while preserving the modal-dialog pause. See
[boats and fishing](boats-and-fishing.md) for repair timing and availability rules.
