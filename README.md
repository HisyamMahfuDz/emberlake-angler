# emberlake-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/HisyamMahfuDz/emberlake-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/HisyamMahfuDz/emberlake-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Emberlake Angler v1.0

A complete fishing game in the browser: one sunset lake, three spots
(Reed Shallows, Ember Deep, Moonlit Pier), fourteen casts a day.

- **Cast** — aim with the mouse, hold to charge power, release to cast.
  The dotted arc and metre marker show where the bobber will land.
- **Bite** — a fish circles the bobber and nibbles first; strike on the
  dip and the `!` for a perfect hook.
- **Fight** — hold to reel, release to ease, steer the rod with A/D
  against the run. Red tension held too long snaps the line; full slack
  lets the fish shake the hook. Surge, stamina and species character
  make every catch a read, not a mash.
- **Counted catch** — every landed fish enters the creel counter, the
  catch log (species, kg, stars, spot, value) and the day's worth.
- **Shop** — spend the day's worth on rods (power/control), line
  (snap limit) and bait (bite speed, rare-fish pull).
- **Depth** — 10 species with their own shapes and patterns, spot and
  weather tables that change what bites, a daily quest, a day-end
  summary of what the day was worth, synthesized sound (M to mute).

Keyboard + mouse and touch; portrait phones get a rotate prompt with a
Play anyway button. No network: every file is under `game/`.

## Run

```sh
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshots in `screenshots/` are real renders of the game staged through
its own rules (`game/src/shots.js`, `?shot=fight|title|shop|rare`).

Built for the make.fun best-fishing-game bounty. Referral code: 0a6j83jv
