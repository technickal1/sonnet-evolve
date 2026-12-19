# Junk to Jet (round 3): status

Live (once built): https://technickal1.github.io/sonnet-evolve/round3/

## Process for this round

| Step | Who | State |
|---|---|---|
| 1. Make `round3/` | Opus | Done 2026-12-19 |
| 2. Plan (`PLAN.md`) | Opus, high effort | Done 2026-12-19 |
| 3. Build from the plan | Sonnet | Done 2026-12-19 (live, all tasks ticked) |
| 4. Review and fix | Sonnet, fresh eyes | Done 2026-12-19, version 3.0.2 |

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
- [x] Task 5: Input (keys.js, input.js)
- [x] Task 6: Cars and Bolt
- [x] Task 7: World rendering, camera and effects
- [x] Task 8: Game flow, UI and the full loop
- [x] Task 9: Sound
- [x] Task 10: Phones as controllers
- [x] Task 11: PWA
- [x] Task 12: Fun and polish pass
- [x] Task 13: Final check and deploy

Version 3.0.1. Live: https://technickal1.github.io/sonnet-evolve/round3/ (phone page: `controller.html`).

## Test results (all run under `polite`, one at a time, headless Chromium with SwiftShader, so no real GPU)

| Test | Result |
|---|---|
| `node --test tests/*.test.mjs` (economy, physics, worldgen, save, keys, roomcode, service worker file list) | 37 of 37 pass |
| `tests/e2e/smoke.mjs` (boots, no errors, no scroll) | pass, 20 draw calls |
| `tests/e2e/cars.mjs` (all 8 cars plus Bolt) | pass, 26 calls, 8,436 tris |
| `tests/e2e/world.mjs` (road, items, gate, signs) | pass, max 19 calls, 11,128 tris |
| `tests/e2e/loop.mjs` (title to results, buy, evolve, held OK, hidden tab, layout at 5 screen sizes) | pass: see the "Known issues" note on its run time |
| `tests/e2e/controller.mjs` (TV plus two phones, join, GO, PULL, steer, cheer, drop, turn order, buy) | pass |
| `tests/e2e/pwa.mjs` (service worker scope, 38 cached files, offline reload) | pass |
| Live site (`BASE=https://technickal1.github.io/sonnet-evolve/round3/`): `smoke.mjs` and `pwa.mjs` | pass on 3.0.1 |
| Real PeerJS cloud (manual script with two pages, no `?net=local`) | host ready in 0.7 s, phone joined in 1.3 s |
| Pacing (`tests/sim.mjs`, fair player) | evolve on runs 7, 11, 16, 21, 29, 37, 52 (the plan's targets exactly); run 1 = 52 m in 8.4 s; maxed = 3,413 m in 55.8 s |

## Step 4 review (version 3.0.2)

Found and fixed:
- **A phone that said hello again got no screen.** A reload or a dropped link rejoins the same seat, the player list does not change, so the TV sent no state and the phone sat on "Waiting for the TV". The TV now answers every hello with the current screen. The PeerJS client also keeps resending hello every 2 s until the TV answers (the first hello can be refused while the old page still holds the seat).
- **A phone could not resume from pause.** The pause screen on the phone showed the steering buttons. It now shows a big RESUME button (new `resume` button message).
- **PULL / LET GO label could disagree with the TV** after a double tap the TV ignored (150 ms rule). The label now follows the TV (`aim` field in the state message).
- **Resolution governor could keep stepping into slowness.** After a drop it climbed back to full scale in the cheaper garage and aim screens, so each run started too sharp. It now will not climb above the level it just dropped to for 90 s.
- **Engine hum queued two audio automation events every frame.** Now at most about 15 times a second.
- Garage tip said "Press GO" on touch devices; now "Tap GO".

Checked and fine: JS cost per frame is tiny (game update 0.4 ms average at normal speed, about 3 ms at 6x CPU slowdown; chunk build under 1 ms, about 11 ms at 6x; a full road reset about 90 ms at 6x, once after each run and once at GO). The TV's limit is GPU fill, which only the real Chromecast can show.

Not changed, for Nick to judge:
- **Run 1 is an empty road.** Chunk 0 has no items (plan), and a first launch goes about 50 m, so the first runs have nothing to steer for until Launcher upgrades push you past 54 m. A single coin row at z 30 to 42 in chunk 0 would give the first run something to steer for. It changes the plan, the worldgen test and the pacing, so I left it.
- The mute button cannot be reached with the D-pad (M key or touch only).
- A new car model is built the first time it is shown (about 25 ms here, about 300 ms at 6x slowdown); hidden behind the evolve flash, but it is a hitch.
- Service worker is cache first: every deploy must bump `VERSION` in both `js/config.js` and `sw.js` (a unit test checks they match), or players keep the old game.

## Budgets

- Draw calls 19 to 26 (limit 40). Triangles at most 12.3k in a run, 8.4k in the car view (limit 50k). 4 shared materials (limit 5).
- Code: `js` 184 KB, `css` 28 KB, `vendor` 2.3 MB (Three.js is 2.1 MB raw because there is no build step to tree-shake it, as the plan says). First load is about 2.4 MB raw, about 500 KB gzipped on GitHub Pages. After the first visit the service worker serves it from cache.
- No images in the scene, no fonts, no CDN: everything loads from `round3/`.

## Decisions

- Three.js 0.187.0, PeerJS 1.5.5, qrcode-generator 2.0.4, all vendored with licenses in `vendor/LICENSES.md`. `qrcode.js` and `peerjs.min.js` are classic script tags (they set globals); everything else is ES modules with an import map.
- Node 25's `node --test tests/` fails on a directory, so unit tests run as `node --test tests/*.test.mjs`.
- Added `js/device.js` for device and URL-parameter detection. Test and debug parameters: `?tv=1|0`, `?q=low|high`, `?fps=1`, `?seed=N`, `?dev=1` (devRun/jumpTo/world hooks), `?gov=0` (turns off the resolution governor), `?net=local` (BroadcastChannel stand-in for PeerJS in tests) and `?net=off` (no networking at all, TV shows the offline note), `?view=cars`.
- Game space is x = driver's right, z = distance. Three.js looks down -z, so the whole scene is mirrored (`scene.scale.x = -1`) and the camera negates x, so text and steering read correctly.
- Chase camera eases z with k=14 (xy k=6), not 6, to avoid a 10 m lag at 60 m/s.
- Item `z` is the trigger point: a ramp wedge spans z-len to z; pads and obstacles are centered on z.
- Garage car sits at z=-1 on a turntable inside the slingshot; the garage camera is behind and above it so the slingshot posts do not hide the car. Aim car z = -1 - 4p, launch z0 = -1 - pull.
- Double-press protection: second press within 150 ms of an OK is ignored; held-key repeats are ignored; the test uses a 50 ms gap because timers jitter at 30 fps.
- Text outline via `text-shadow` (not `paint-order`) for old Chromium WebViews. All UI sizes are `vh` with a floor (`max(18px, ...)`) so phones stay readable.
- Particle points are cut to circles in the fragment shader (no texture). Far items grow up to 2.6x between 50 m and 220 m ahead so coins and obstacles stay readable at Skylark speeds.
- The BEST gate shows once the best is above 20 m (so from the second run even after a weak first launch).
- A phone's color and shape must come from the palette and the pid must be plain characters (a phone message ends up in the TV's markup). A seat is bound to the connection that took it and can only be taken over after 3 s of silence.
- Service worker is cache first for same-origin GETs, never touches caches that do not start with `jtj3-`, never caches the PeerJS server. Its VERSION must equal `js/config.js` VERSION (a unit test checks it).
- Sun and hemisphere lights are set up in `main.js`; the sun is placed in game coordinates and mirrors with the scene.

## Known issues

- Not tested on a real Chromecast or any real GPU. The frame rates measured here (about 30 fps at 1080p) come from software rendering, so they say nothing about the TV. The governor exists for that.
- Far coins and obstacles are still small dots at 200 to 330 m when you are going 95 m/s; they are readable from about 150 m. A longer item fade-in or a wider fog start could be tried if the TV shows it.
- The `loop.mjs` layout test is slow (about 6 minutes) because the 4K and iPad views run under software rendering, and the results wait is 100 s.
- No gamepad or audio-focus handling beyond pausing on a hidden tab. Sound was only checked for "no errors" (no ears in a headless browser): the volumes are untested.
- iOS Safari: not tested at all (no device). `navigator.vibrate` does nothing there and the wake lock may be refused; both are in try/catch.
- Real PeerJS cloud works from this machine; phones on a different network than the TV still need a working internet connection (WebRTC through the free PeerJS broker), and some strict Wi-Fi setups block it.

## Chromecast check for Nick

After task 13: open the live URL on the TV with `?tv=1&fps=1`, play 3 runs, and note the fps and scale from the corner overlay.

## Finishing pass (Sonnet, 2026-12-19), version 3.0.3

Done from the step 4 "not changed" list:
- **Run 1 has a starter coin row**: 4 coins in the centre lane at z 30 to 39 of chunk 0 (`worldgen.js`; the worldgen test now expects exactly that). Items elsewhere and the pacing model are unchanged.
- **Mute is reachable with the D-pad** in the garage: press Up from the cards and the mute button takes focus, OK toggles it, Down leaves it (`tests/e2e/mute.mjs`).
- **VERSION bumped to 3.0.3** in both `js/config.js` and `sw.js` (the unit test checks they match).
Still open: the hitch when a car model is first built, far items small at top speed, sound volumes unheard, real Chromecast numbers.
Tests: 37 of 37 unit tests, `smoke.mjs`, `pwa.mjs`, `mute.mjs` pass (headless, software GL).

Version 3.0.4: `js/net.js` builds the phone QR and short URL from `window.JTJ_BASE` when it is set (the TV test app, `~/Projects/junk-to-jet-tv`, sets it to the real Pages address because it serves the game from a fake origin). Without it nothing changes.
