---
name: preview-game-scene
description: Capture repeatable close-ups of Skyseed Island boat turns and surf carves when inspecting rider visibility, board angle, spray, or animation changes.
---

From the repository root, capture the relevant scene before editing. Repeat with the same scene and a fresh PNG path after editing.

```sh
python3 .agents/skills/preview-game-scene/scripts/preview.py surf-right /tmp/rail-before.png
```

Choose `boat-left`, `boat-right`, `surf-left`, or `surf-right`. Left/right identifies steering input. Each PNG shows 128, 256, and 384 ms of held input from left to right. Inspect both directions for asymmetric effects. For boats, look at the feet against the near gunwale. For surf, follow the rail and spray as the turn tightens.

The helper loads the current dist page in a temporary Chrome profile and draws a magnified detail using the game's renderer. Set CHROME_BIN to the local Chrome/Chromium executable if needed. For camera, HUD, actual key routing, or touch behavior, exercise the full page as described in [testing](../../../docs/testing.md).
