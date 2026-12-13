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

v1.1 revision 13 Dec 2026 (user critique + Claude review 7.5/7/7):
places-not-tabs with path map + 1.6s travel + per-place palettes,
fair 40/40/20 rarity per place (18 species), silhouette-hidden fish
until leap reveal, creel ??? collection, luck/pity meter, exploring
quest, onboarding hints + fast first bite, strike slip timing, juice
(shake, tension blink, plop/crickets/water ambience, mute persisted),
localStorage progress. Verified: autotest 14/18 landed across places,
rarity ~37/39/24 with weather nudge at all 3 places, CDP matrix
8 sizes centred, 372 frames alpha 255 / 0 dark during clicks,
map travel to Moonlit Pier, save written, 0 console errors.
