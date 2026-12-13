# emberlake-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/HisyamMahfuDz/emberlake-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/HisyamMahfuDz/emberlake-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Emberlake Angler v1.2

A complete fishing game in the browser: one sunset lake, three places
you walk to along the shore path (Reed Shallows, Ember Deep, Moonlit
Pier), fourteen casts a day. Best on desktop; on phones use landscape.

- **Cast** — aim with the mouse, hold to charge power, release to cast.
  The dotted arc and metre marker show where the bobber will land.
- **Bite** — a shadow circles the bobber and nibbles first; strike on
  the dip and the `!`. Late strikes can slip the hook. What bit stays
  secret — size and movement are your only clues — until it lands and
  leaps into the reveal card.
- **Fight** — hold to reel, release to ease, steer the rod with A/D
  against the run. Red tension held too long snaps the line; full slack
  lets the fish shake the hook. Surge, stamina and species character
  make every catch a read, not a mash.
- **Counted catch** — every landed fish enters the creel counter, the
  catch log (species, kg, stars, spot, value) and the day's worth.
- **Shop** — spend the day's worth on rods (power/control), line
  (snap limit) and bait (bite speed, rare-fish pull).
- **Fair water** — every place holds its own 6 species (18 total) with
  the same 40/40/20 common/mid/rare split; luck decides what bites,
  skill decides what lands. A luck meter fills on ordinary catches and
  raises the rare chance; bait and weather nudge it too.
- **Depth** — species collection with ??? silhouettes, exploring quests
  (land a fish at each place), place palettes and fight styles (darting
  shallows, heavy deep, turning pier), day-end summary, progress saved
  in localStorage, synthesized sound with crickets (M / 🔊 to mute).

Keyboard + mouse and touch; portrait phones get a rotate prompt with a
Play anyway button. No network: every file is under `game/`.

## Run

```sh
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshots in `screenshots/` are real renders of the game staged through
its own rules (`game/src/shots.js`, `?shot=fight|title|map|rare|log`).

Built for the make.fun best-fishing-game bounty. Referral code: 0a6j83jv
