# STATUS

Live: https://technickal1.github.io/sonnet-evolve/  (GitHub Pages, branch main, root)
Phone remote: https://technickal1.github.io/sonnet-evolve/controller.html (type the 4 letter code shown on the big screen)

| Step | State |
|---|---|
| 1. Repo, clone, Pages | done |
| 2. PLAN.md | done |
| 3. Implement and push | done, live, headless checks pass |
| 4. Self-review and fix | not started (needs a fresh thread, see below) |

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

## Step 4 review checklist (do in a fresh thread, from the repo files)

1. Read PLAN.md "Review checklist" and run it. Start with the questions below.
2. Governor: quality scale can never recover if the first seconds are slow (shader compile). Consider ignoring the first 3 seconds.
3. `world.collide` uses `run._pd`; after a pause or long frame check nothing is skipped or double counted.
4. Run end: car can stop on a hill crest with v below 1.2 only while grounded; confirm it never soft-locks on grass at the world edge.
5. Garage camera still shows sling posts in front of the car at some orbit angles; consider a fixed 3/4 view.
6. Colorblind check: coins (disc), hazards (striped box), pads (chevrons), gates (arch with text) are shape-distinct. Verify with a simulated filter.
7. TV text sizes at 1920x1080 and 960x540 (dpr 2). Focus ring visible on every focusable item.
8. A QR code for the controller URL would help on the TV. Not built.
9. Service worker precache list must stay in sync with files; bump VERSION when files change.
