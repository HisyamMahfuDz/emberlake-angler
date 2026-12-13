Original prompt: best fishing game bounty (water, line, fish on the end of it, counted catch, log/shop showing what the day was worth), original art/names, static game/ offline, 3-4 real screenshots.

Design: Emberlake Angler v1.0 — split-view sunset lake (sky + visible underwater),
3 spots, aim/power cast, nibble/bite timing, tension fight with rod steering,
creel counter + catch log + shop (rod/line/bait) + daily quest + day summary.
Skills applied: router (plain canvas, game-feel + game-ui-ux disciplines),
develop-web-game (render_game_to_text + advanceTime, screenshot loop),
gsap-core (easing vocabulary, transform-only motion, reduced motion),
taste-skill (one visual system, equal edges, no generic template look).

Verified 13 Dec 2026 (Playwright headless Chromium, local server):
- 4 dossier screenshots staged through real rules (?shot=fight|title|shop|rare,
  seed 7): cover = mid-fight Lantern Carp on the line, tension meter, creel 4,
  day's worth 231c, quest done, 23 swimmers.
- Real playtest: title -> start -> charge/cast -> bite -> strike -> fight ->
  caught (creel 1) -> shop open/close -> spot switch -> log. No console errors.
- Anti-flicker: canvas opacity stayed "1" across 24 frames around cast clicks.
- Responsive matrix centred at 390x844 / 844x390 / 820x1180 / 1180x820 /
  900x600 / 2560x1080 / 1280x720; portrait shows rotate overlay + Play anyway.
- main.ts dossier builds (774,657 bytes); screenshots 110-150 KiB each, 1280x720.
