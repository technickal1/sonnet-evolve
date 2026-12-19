# Junk to Jet (round 3): status

Live (once built): https://technickal1.github.io/sonnet-evolve/round3/

## Process for this round

| Step | Who | State |
|---|---|---|
| 1. Make `round3/` | Opus | Done 2026-12-19 |
| 2. Plan (`PLAN.md`) | Opus, high effort | Done 2026-12-19 |
| 3. Build from the plan | Sonnet | Not started |
| 4. Review and fix | Opus or Sonnet (per the coordinator) | Not started |

## Plan summary

- Name: **Junk to Jet** (working title; a quick App Store search found no game by that name, but no trademark or domain check was done).
- 8 original cars, Crate Cart → Putter → Tin Can → Mud Pup → Beach Bus → Thunderbug → Dust Devil → Skylark, driven by Bolt, a little round robot.
- Two-press slingshot launch (OK to pull, OK to let go, PERFECT band), coast and steer through coins, boost pads, ramps and hay bales, coins from distance, three upgrades (Launcher, Car, Coins), evolve at Car level 4.
- Pacing target: third car by about run 11, last car about run 52, runs 8 to 56 s (model in `tools/pacing-reference.mjs`).
- Three.js WebGLRenderer at 720p with a resolution governor on TV, ≤ 40 draw calls, vertex colors only, no textures.
- Phones join by a 4-letter room code over PeerJS and take turns driving; other phones can cheer.

## Build progress (implementer: tick as you go)

- [x] Task 1: Scaffold, vendoring and a spinning crate
- [x] Task 2: Config and economy, with the pacing test
- [x] Task 3: Physics
- [x] Task 4: World generation and save
- [~] Task 5 (keys.js done, input.js pending): Input
- [ ] Task 6: Cars and Bolt
- [ ] Task 7: World rendering, camera and effects
- [ ] Task 8: Game flow, UI and the full loop
- [ ] Task 9: Sound
- [ ] Task 10: Phones as controllers
- [ ] Task 11: PWA
- [ ] Task 12: Fun and polish pass
- [ ] Task 13: Final check and deploy

## Decisions

(Implementer: add any choice the plan left open, one line each.)

## Known issues

None yet.

## Chromecast check for Nick

After task 13: open the live URL on the TV with `?tv=1&fps=1`, play 3 runs, and note the fps and scale from the corner overlay.
