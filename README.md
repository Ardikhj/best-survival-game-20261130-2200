# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Ardikhj/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Ardikhj/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Ember Isle — a castaway survival game. Survive 5 days on a small island, gather wood, stone, fiber, berries and fish, build a campfire, a shelter and a signal fire, and hold off the wolves that hunt by night. Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is plain static files under `game/`, no build step, no network requests. `main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

## How to play

- **WASD / arrows** — move. **Click** — chop a tree, mine a rock, pick berries, catch fish, attack a wolf, light a fire.
- **1–5** — craft: campfire, shelter, torch, spear, signal fire. **Q** — craft menu.
- **E** — eat berries or cooked fish. **C** — cook raw fish at a lit campfire.
- **Day / night** — days last 90 seconds, nights 45. Wolves spawn at night and fear fire and torches; a shelter heals you while you rest.
- **Win** — build and light the signal fire on day 5. **Lose** — health reaches zero, from hunger or wolf bites.

## Screenshots

Staged, reproducible states via URL query (`?shot=start|gather|night|signal|craft&seed=1`):

1. `1-day-gather.jpg` — day 1, chopping a tree, wood already in the pack.
2. `2-night-wolves.jpg` — night 2, campfire glow, torch in hand, wolves closing in.
3. `3-signal-fire.jpg` — day 5, shelter and signal fire built and lit.
4. `4-craft-menu.jpg` — day 2, crafting menu open.

---

<sub>Entered on [make.fun](https://make.fun/?ref=w0ek3axk&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
