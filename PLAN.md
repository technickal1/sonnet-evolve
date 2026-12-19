# Sonnet Evolve: plan

An original, family-friendly, properly 3D slingshot car-evolution game in the style of
"Car Evolve" and similar games. Own name, own cars, own art, own UI; nothing copied.

## What the genre does (from web search)

Car Evolve-style games are short, replayable runs of under a minute:
1. A car sits in a slingshot / catapult. You pull back and fire it down a long track.
2. The car coasts. You steer left and right, hit boosts, dodge hazards, and grab coins.
3. When the car stops, you get coins based on distance. Coins buy upgrades.
4. Three classic upgrade lines: **Launcher** (launch speed), **Car** (top speed / glide),
   **Coins** (income). Passing evolve gates evolves the car into a bigger, faster model.
5. Camera sits behind the car, widens its field of view with speed. Bright, chunky, low-poly look.

Sources: App Store and BlueStacks listings for Car Evolve ("earn cash, upgrade parts, push your
distance record"), GameWith review (catapult launch, runs under a minute), and similar titles
(Car Evolution: Slingshot Drive: upgrades Slingshot / Car / Income).

## Goals and constraints

- **3D** with Three.js (vendored, no CDN, no build step), behind-the-car chase camera.
- **Platforms**: GitHub Pages web game; installable PWA (Android, iPad); big-screen view for
  Chromecast with Google TV driven by a TV remote (arrows + OK); touch on phones;
  phones as Wi-Fi controllers with a room code.
- **Family friendly**: big text (TV-safe sizes), colorblind-safe palette (Okabe-Ito) with shape
  and text cues in addition to color, no screen that scrolls, no violence, no ads.
- **Smooth on a Chromecast with Google TV**: 30+ fps target. Cheap rendering: flat low-poly
  geometry, Lambert/basic materials, no shadows, no post effects, instancing, fog-limited draw
  distance, recycled road chunks, adaptive resolution that drops pixel ratio if fps dips.
- Do not install anything on the TV.

## Game design

**Loop:** Garage (shop) -> Aim -> Launch -> Drive -> Results -> Garage.

- **Aim:** car sits in the sling, camera behind. Hold OK (or touch/hold, or controller button):
  the sling pulls back and the power meter swings up and down. Release to fire.
  Up/Down changes launch loft (low = faster and flatter, high = air time).
- **Drive:** physics is arcade kinematics, not a physics engine (cheap and predictable).
  Speed decays by drag; downhill sections add speed, uphill remove it. Steer with Left/Right.
  Boost pads add speed. Hay-bale and cone hazards slow the car. Coins sit in arcs and lines.
  Evolve gates (ring with a chevron pattern) promote the car one tier for this run.
  The run ends when speed falls near zero.
- **Evolution:** 6 original cars, each a bigger and faster procedural model:
  Rusty Roller, Pip Pickup, Zippy Hatch, Bolt Coupe, Comet GT, Nova Rocket. In-run gates evolve
  the car; the permanent Car level sets the starting tier.
- **Coins:** distance gives coins, plus coins picked up, times the Coins multiplier.
- **Upgrades (3):** Launcher, Car, Coins. Each has levels with rising price and visible effect.
- **Saves:** localStorage (coins, levels, best distance, settings).

## Controls

| Input | Menu | Aim | Drive |
|---|---|---|---|
| TV remote / keyboard | Left/Right pick, OK buys/starts | Hold OK, Up/Down loft | Left/Right steer |
| Touch (phone, iPad) | Tap cards | Press and hold anywhere, release | Left half / right half to steer |
| Gamepad | D-pad + A | A, D-pad | D-pad / stick |
| Phone as controller | D-pad + OK on phone | OK button | Steer pad |

Android TV back button (Escape/Back) pauses and returns to the garage.

## Architecture (ES modules, static files, no build)

```
index.html          game page + DOM overlay (HUD, menus)
controller.html     phone controller page (also reachable from the TV page via QR-less URL + code)
css/style.css       TV-safe type scale, focus rings, no scroll
js/main.js          boot, loop, adaptive quality, state machine
js/game.js          run state, physics, scoring
js/world.js         road chunks, hills, scenery, coins, hazards, gates
js/cars.js          procedural car models by tier
js/input.js         keyboard, remote, touch, gamepad, network -> one input state
js/net.js           room code host (TV) and client (phone) over WebRTC (PeerJS)
js/ui.js            DOM menus and HUD
js/audio.js         WebAudio synth effects, no assets
js/save.js          localStorage
vendor/             three.js module, PeerJS (vendored)
sw.js, manifest.webmanifest, icons/   PWA
```

## Phone controller

TV page shows a 4-letter room code. The phone opens the controller page, types the code, and sends
button state over a WebRTC data channel brokered by the public PeerJS signaling server (peer id
`sonnet-evolve-<code>`). If signaling is unreachable the game still plays with the remote.

## Verification plan

- Headless Chromium (software GL) smoke runs: page loads with no console errors, state machine
  walks Garage -> Aim -> Drive -> Results, screenshots reviewed by eye at 1920x1080 and phone size.
- Frame-time measurement in headless as a sanity proxy only. Real Chromecast fps is not measurable
  here, so the adaptive quality governor and cheap geometry are the safeguards, and the in-game
  fps overlay (hold a key, or `?fps`) lets Nick check on the TV.
- Phone controller test: two pages, join by code, confirm input arrives.
- Step 4: fresh-eyes review pass against the checklist below.

## Review checklist (step 4)

Text size on TV, focus visibility, colorblind cues, no scroll, soft-lock states, run can always
end, back button, pause, saves survive reload, PWA installable, offline cache works, console clean,
draw-call and triangle budget, memory growth over many runs.
