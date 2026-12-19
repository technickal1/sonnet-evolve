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
