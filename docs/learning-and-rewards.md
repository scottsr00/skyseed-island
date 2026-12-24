# Learning and rewards

## Code map

In `dist/app.js`: `QUESTION_COUNT`, `questionsByAge`, `buildEarlyQuestions()`,
`buildAdditionalQuestions()`, `locations`, `openQuestion()`, `renderTool()`, `parseNumber()`,
`checkAnswer()`, `visit()`, `journal()`, `buy()`, `earnedSquishies()`, `syncSquishies()`,
`tradeSquishy()`, and the flash-question functions from `startFlash()` through `finishFlash()`.

Questions contain an answer, skill, title, hints, explanation, and workbench configuration.
`questions` points at the selected age bank; destination `ids` select questions within it.

## Curriculum

200 guided math challenges per age level (800 total, 40 per destination) across five island
destinations.

New questions preserve IDs 0–99 and saved progress. Ages 5–6 have 20 questions in each of ten
concepts; ages 7–8 have 15–20 per concept; ages 9–10 have ten per concept; ages 11–12 have 9–10 per
concept. New questions alternate skills within each destination and include three hints and a worked
explanation.

Ages 5–6 cover counting with dot pictures, number order, addition/subtraction within 10, comparing
numbers, shapes, number bonds, patterns, measuring length, and reading picture charts. Ages 7–8
cover place value, addition/subtraction within 100, the 2/5/10 times tables, equal sharing, time,
money, halves/quarters, perimeter, and simple data. Flash arithmetic also adapts to these brackets.

Ages 9–10 balance arithmetic, fractions and tenths, area/perimeter, metric conversions, sequences,
money, elapsed time, missing numbers, and rounding. Ages 11–12 balance whole-number operations,
negative numbers, fractions/decimals/percentages, comparisons, ratios/rates, equations, sequences,
area/perimeter, volume, and angles.

## Education help

Times tables shows products from 1 × 1 through 12 × 12. Metrics Guide sits directly below it
and pairs unit conversions for length, mass, and liquid volume with illustrated examples.
Money Guide follows Metrics Guide and shows the values of U.S. pennies, nickels, dimes,
quarters, half dollars, and a dollar bill, with examples of how coins add up.

## Discoveries and upgrades

The first completion of a discovery can earn crystals. Repeat practice becomes
eligible for crystals once all 200 discoveries are complete.

| Wrong answers before success | Energy | Eligible crystals |
| --- | ---: | ---: |
| None | 20 | 5 |
| One | 10 | 2 |
| Two or more | 0 | 0 |

`taskReward()` in `neighbors.js` sets the payout. Hints are free. Correct answers
always count toward discoveries and friendship, even during practice. A miss
never removes existing energy or crystals. Finishing clears that task’s misses.
Route games and specialist lessons use the energy column only. Fuel is unchanged.

Restore a cottage (15), garden (20), and bridge (25). The woodland bridge connects Sunseed Island to
Crystal Cavern.

Sprout is disabled for all profiles, including those with eight or more discoveries.

`checkAnswer()` accepts equivalent numeric fractions and percentages through `parseNumber()`;
paired answers preserve order. `answerComplete` prevents duplicate submission rewards.
Already-solved questions give no extra discovery crystals until the entire age bank is solved.
Correct answers also restore energy; see [world and travel](world-and-travel.md).

`offerRequest()` in `neighbors.js` introduces a resident at each discovery venue,
including the outer practice stops, Flight School and Space Museum. A visiting
courier offers every fourth favor. Skip freely or choose a written clue. Follow
directions on a nine-stop local map to find a parcel. The third favor unlocks
Parcel Run, a memory game. Both award friendship and energy without consuming
math IDs or granting discovery crystals. The first favor raises a flag. Five at
one stop turn its flag gold and unlock turquoise racing and snowmobile trim.

`openQuestion()` keeps the original bank and tools. Depending on the skill and
visit, use place-value buttons to fill an order, choose a reply or enter an
exact answer. A miss offers a hint, a different task or a return to play.
`selectRequest()` favors shorter or longer examples within the same age and skill
based on recent first-try success. Reading and memory routes vary from one to
five moves. Flight School and Space Museum retain their own curricula and fuel rewards.

Discovery results show the answer and outcome before rewards/actions. Next discovery selection
stays on the current destination while it has unsolved questions. The journal also lists the outer-island practice stops, which players visit in person.
The field journal shows each island's discovery count as plain text without a surrounding box.

Mainland Beach has three discovery buildings, spaced along the coast: Maritime Museum,
Snack Shack, and Aquarium. Walk to the entrance and press E, tap the building, or use the
interaction button. `BEACH_DISCOVERIES` shares the existing 200 age-appropriate question IDs
across the three buildings, preserving discovery progress and crystal rules. Each correct answer
restores up to 20 energy (including repeat practice), so an exhausted explorer can recharge without
leaving the beach. `visitBeachDiscovery()` requires the explorer to be ashore nearby; it does not
teleport from the journal or bypass the beach pass. Next discovery stays at the same building.
Keep exploring closes the dialog at the entrance.

Baja Bonanza has a Learning Center beside the quad shop. Walk to the entrance and press E,
tap the building, or use the interaction button. The Learning Center offers the full question bank for the
active age level, prioritizes unsolved questions, and follows the usual crystal and energy
rules. Next discovery stays at the hut. Ten first-try discoveries earn enough crystals for a quad.

The Redline Learning Center uses the same age-level question bank and rewards as the Baja
Learning Center. Press E or tap the building once ashore. The bike costs 50 crystals.

In [Frostpine Village](world-and-travel.md#frostpine-village), the ski shack, Cocoa House,
Summit Lodge, hockey rink, curling club, observatory, library and Weather Station offer discoveries.
`villageQuestion()` starts each site at a different point in the same age bank, wrapping to
prioritize unsolved IDs. Next discovery stays at that venue. Energy, crystals, completed
IDs, repeat rewards and collections are shared with the island.

## Collection and trading

Squishees unlock every 50 lifetime crystals: 29 treasures across Common, Uncommon, Hard-to-Find,
Rare, Ultra Rare, and Mythic tiers. Includes the requested NeeDoh catalog, with the original seven
treasures and existing saves preserved. Complete all discoveries to keep earning through repeat
practice.

The permanent bottom-left chest icon, beside the fish catch-history icon, toggles the secret stash
through `quickStashBtn`.
The stash contains an island trading counter and a six-tier catalog. Earn one trading ticket by
answering 10 flash arithmetic questions correctly in a row, with a fresh 15-second deadline for each
question. Wrong answers, timeouts, and leaving end the streak; retries are unlimited. Flash
questions match the selected age level and award tickets separately from discovery crystals.

Spend one ticket to swap one owned squishee for another in the same tier. Tickets and inventory save
independently per age level. The sole Mythic item has no swap partner until more Mythic items are
added.

Here, “lifetime crystals” means the age save's `earnedCrystals` reward total, which survives
spending. It is separate from explorer-wide lifetime fish counts and resets with that adventure.
The inventory and ticket normalization must preserve existing collection saves. See
[save ownership](saves-and-profiles.md) for reset and age boundaries and admin grants.

## Verification

See [testing](testing.md). Focus test names on `curriculum`, `question`, `discovery`, `answer`,
`fraction`, `squish`, `trading`, or `flash`. Verify uniqueness, concept coverage, worked answers,
legacy IDs, reward deduplication, spending versus earned totals, and age/profile separation.
