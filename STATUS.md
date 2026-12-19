# STATUS

Live: https://technickal1.github.io/sonnet-evolve/  (GitHub Pages, branch main, root)
Phone remote: https://technickal1.github.io/sonnet-evolve/controller.html (type the 4 letter code shown on the big screen)

| Step | State |
|---|---|
| 1. Repo, clone, Pages | done |
| 2. PLAN.md | done |
| 3. Implement and push | done, live, headless checks pass |
| 4. Self-review and fix | done, pushed |

## What works (verified headless, Chromium with software GL)

- Full loop: garage, aim (hold/release with power meter and loft), drive, results, upgrades, saves.
- 3D: chase camera, hills, recycled road chunks, instanced trees/rocks/coins/hay bales/boost pads,
  6 procedural cars, evolve gates, particles, far mountains and clouds. About 36 to 44 draw calls, about 42k triangles.
- Input: keyboard and TV remote keys, touch (hold/release, left/right halves, drag for loft), gamepad,
  phone controller by room code (tested end to end with two pages over the PeerJS broker).
- PWA: manifest, icons, offline service worker (network first). Live site loads with no console errors and no 404s.

## Not verified (cannot be measured on this PC)

- Real Chromecast frame rate. Headless software GL runs about 10 fps, which says nothing about the TV.
  Safeguards: TV mode (UA sniff or `?tv`), pixel budget 0.9 MP, no MSAA, fewer trees, adaptive resolution governor.
  Check on the TV with `?fps` (shows fps, scale, draw calls, triangles).
- Sound (WebAudio) was not listened to, only checked for errors.
- iPad Safari and Android PWA install were not tried on real devices.

## Step 4 review: fixed

1. **Real bug:** after AGAIN the old run was still referenced, so the world streamed to the old distance and the start road vanished. `toAim` now clears it.
2. **Real bug:** evolve gate 0 could stay "passed" from the previous run and never trigger. Gates now reset with the world.
3. Resolution governor ignored the first 4 seconds (shader compile), lowers only under 26 fps, recovers slower. Avoids a TV getting stuck blurry.
4. TV detection also treats Android with no touch points as a TV.
5. HUD and aim meter DOM writes are cached (no per-frame style writes when nothing changed); sling band math no longer allocates per frame.
6. A phone's keep-alive packets no longer flip the on-screen hint from "remote" to "phone".
7. Arc coins no longer peak out of reach (the car cannot jump); clouds sway instead of wrapping with a pop.
8. HUD hidden while aiming (it showed stale numbers, even "-6 m"); distance never shows negative.
9. Service worker version bumped to v2.

## Known gaps (not fixed)

- No QR code for the controller URL; the TV shows the short URL and the 4 letter code.
- Sound needs a real key or touch press on the big screen to start (browser autoplay rule). If only a phone controller or gamepad is used, the TV page stays silent until the remote is pressed once.
- Real Chromecast fps, sound quality, iPad Safari and Android PWA install are untested on hardware.
- Colorblind simulation was not run; shape, pattern and text cues are in place by design.

## Finishing pass (Sonnet, 2026-12-19): OPUS-REVIEW fixes

Bugs fixed (numbers are the review's own):
1. Runs too long: rolling resistance now grows with distance and hills grow with distance (up to 3x), so
   headless probes end at 15 to 52 s from L0 to L20 (was up to the 120 s cap). Added a finish line per stage
   (500, 1000, 1800, 2800, 4000, 5500 m): crossing it pays a bonus and ends the run with a "STAGE n CLEARED" party.
2. Loft is no longer a trap: forward speed is `v0 * (1 - 0.08 * loft)`, so HIGH costs under 1% distance, and the sky now pays.
3. Phone controller stuck after a TV reload: the TV keeps its room code in localStorage and retries the same code if the broker still holds it. The phone retries 3 times and then shows the join panel again with a message.
4. Service worker: `fetch(..., { cache: 'no-cache' })`, and only good (`r.ok`) responses are cached. VERSION is now sevo-v3.
5. Gate 0 is at x = 0 (it was a miss for a straight car).
6. OK-hold on a TV remote is still untested on hardware, so the aim now also accepts a quick TAP of OK to start the pull and a second OK to fire (hold and release still works).
7. TV text: `html.tv` root is `max(3.1vmin, 17px)`; top bar tuned so nothing clips at 960x540, 1280x720 and 1920x1080.
8. A gate counts at any height (the old 6.5 m ceiling made high launches miss gates 0 and 1).
Perf: TV frame lock. If fps stays under 55 for 3 s the TV renders every second frame (a steady 30) and retries 60 after 30 s. `?fps` shows "(30 lock)".
Not done: partial instance-buffer uploads (perf risk 3).

Fun items done: 1 (pacing, finish lines, more bales with distance), 2 (sky coin trail on the real arc, one +20 sky ring at the apex,
dotted arc preview while aiming), 3 (orange ramps in about a third of chunks; hill-crest launches not done), 4 (gates at 150, 450, 900,
1500, 2300 m with two bales ahead of each, 0.3 s slow motion, camera pull-back, flash ring, HUD "EVOLVE n m / FINISH n m"),
5 (coin line into gate 0 and a "Steer into the EVOLVE gate!" prompt on the first two runs).
Not done: fun 6 (new road each run, biomes), 7 (juice), 8 (QR code), 9 (next-coin hints).

Tests: `tests/e2e/smoke2.mjs` (Playwright, needs a static server on :8173 and `PW_MODULE`) covers TV class, aim tap-latch, sky coins, finish line, results.
Verified headless only; nothing was measured on the Chromecast.
