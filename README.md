# starfall-salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/jajabong/starfall-salvage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/jajabong/starfall-salvage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**STARFALL SALVAGE （星陨打捞）** — a complete 2D space exploration game. You fly the salvage ship *晨星号* through a procedurally generated star system: scan 10 original planets, mine their ore, dodge asteroids and solar storms, sell ore at two space stations for credits, buy fuel and repairs — and light up the whole star chart. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`.

**Controls:** WASD / arrow keys to thrust, click the star map to navigate, `E` to scan a planet, hold `Space` to mine, `Q` to sell ore, `F` to refuel, `R` to repair, `M` to mute, `P` to pause.

**Win:** scan all 10 planets. **Lose:** hull reaches 0, or fuel runs out away from a station.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards
