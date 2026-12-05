---
name: replay-game-input
description: Reproduce Skyseed Island boat steering and surf wipeout regressions with fixed simulation steps, boundary checks, and compact state traces.
---

Run the closest scenario from the repository root before and after a physics change.

```sh
node .agents/skills/replay-game-input/scripts/replay.cjs tube-boundary
```

- `reverse-left` and `reverse-right` hold reverse throttle and steering for 192 ms. Inspect signed speed, bow yaw, motor angle, and lateral travel.
- `tube-boundary` coasts from just inside the visible lip. Inspect the last riding frame and the first wipeout frame, including the rightmost lip coordinate and reason.

A failed expectation exits nonzero. For a different maneuver, reuse `game()` from [the VM harness](../../../tests/game-harness.cjs), seed the smallest relevant state, apply the input in fixed steps, and print the values around the transition. Put lasting regression coverage in the existing test suite. These scenarios exercise simulation controls directly. Use a browser for keyboard routing, touch, or visual judgment.
