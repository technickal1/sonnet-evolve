# Junk to Jet: Implementation Plan (round 3)

> **For agentic workers:** Build this plan task by task, in order. Steps use checkbox (`- [ ]`) syntax. Tick them in this file as you go and keep `round3/STATUS.md` current after every task. You see only this plan: everything you need is here. If the plan leaves a choice open, make the reasonable one and write it down in STATUS.md under "Decisions".

**Goal:** A family-friendly 3D slingshot car game in the car-evolve genre: fling a junk car down an endless road, steer through coins and boost pads, earn coins from distance, buy upgrades, and evolve the car from a wooden crate to a jet car. It runs as a web game and PWA and plays well on a TV with a D-pad remote, on phones and iPads by touch, and with phones joining as Wi-Fi controllers by room code.

**Architecture:** Static site, no build step. Plain ES modules in the browser with an import map for a vendored Three.js (WebGLRenderer only). Game rules (economy, physics, world generation, save, input mapping, room codes) live in pure modules with no DOM or Three.js imports, so Node's built-in test runner covers them. Rendering, UI (DOM overlay) and networking (PeerJS, with a BroadcastChannel stand-in for tests) sit on top.

**Tech stack:** HTML, CSS, JavaScript ES2020 modules; Three.js (vendored, pinned); PeerJS 1.5.5 (vendored); qrcode-generator (vendored); Web Audio (synthesised sounds, no audio files); `node --test` for unit tests; Playwright (preinstalled on this machine) for browser tests.

**Spec:** this document. The brief it comes from is quoted in section 0.

---

## 0. The brief (verbatim intent)

Nick wants a game that plays like the mobile game "Car Evolve" and similar car-evolve games: properly 3D (Three.js), behind-the-car camera, slingshot launch, coast and steer, coins from distance, upgrades, and the car evolving. Use our own name, cars, art and UI, and never copy any existing game's name, characters, art, music or levels. Platforms: a web game on GitHub Pages and a PWA on Android and iPad, playable with a TV remote D-pad (arrows plus OK) in a big-screen view, touch on phones, and phones joining as Wi-Fi controllers with a room code. Family friendly: big text, colorblind-safe colors, no scrolling screens, smooth on a Chromecast with Google TV. Aim for a game that is fun, not just working.

## Global constraints

- Everything lives in `round3/` of the `sonnet-evolve` repo. Do not create, edit, read or delete anything outside `round3/`. The repo root holds an older game from earlier rounds: don't import its files, share its `vendor/`, or study its code.
- Served at `https://technickal1.github.io/sonnet-evolve/round3/`. Every URL in the game is relative (`./js/main.js`, never `/js/main.js`).
- Game name: **Junk to Jet** (working title, short name "Junk2Jet"). Internal id prefix `jtj3` (storage keys, cache names, PeerJS ids). Never use the words "Car Evolve", "Ride Evolution" or any other existing game's name in code, UI or files.
- No build step, no npm dependencies in `round3/` at runtime. Vendored libraries are committed files in `round3/vendor/`.
- Three.js: pin the latest release on npm at the time you start (`npm view three version`), and write the version in STATUS.md. Use `WebGLRenderer` only, never `WebGPURenderer`.
- Pure modules (`config.js`, `economy.js`, `physics.js`, `worldgen.js`, `rng.js`, `save.js`, `keys.js`, `roomcode.js`) import nothing from Three.js, `window` or `document`.
- No texture images in the 3D scene: vertex colors only. No external fonts, no CDN loads at runtime (offline PWA).
- Text: TV view minimum 28 px at 1080p for any text (use `vh` units, see section 6). Phone minimum 18 px.
- Colors: the Okabe-Ito palette (section 6) for anything that carries meaning, and every meaning also has a shape or icon, never color alone.
- No screen ever scrolls, in any orientation, at any size from 360×640 to 3840×2160.
- Performance: 30 fps minimum and 60 fps target on a Chromecast with Google TV; draw calls ≤ 40 in normal play (hard limit 60); triangles ≤ 50k on screen.
- All heavy commands on this machine run through `polite` (for example `polite node --test round3/tests/`). Run only the tests your task touches until the final task.
- Commit after every task with a clear message. Push to `main` at the end of tasks 4, 8, 11 and 13 (the site updates from `main`).

## Review focus

Five ways this game will most likely fail a real family, that no feature test would naturally catch. Each one has a pinned test in the task that owns it.

1. **TV remote OK quirks.** The remote's OK can arrive as `Enter`, keyCode 13, keyCode 23 (DPAD_CENTER) or with `event.repeat` set while held. Holding OK must not start and fire the launch in one press, and one press must never buy twice. (Task 5, `keys.test.mjs` and the double-press test in task 8.)
2. **A phone drops off mid-run.** Its last steer message must not leave the car stuck turning. Steer from a remote expires 600 ms after its last message. (Task 10.)
3. **Storage that throws or holds junk.** Safari private mode throws on `localStorage.setItem`; an old or hand-edited save may hold strings, NaN or negative numbers. The game must still start and play. (Task 4.)
4. **Resize and rotate.** Phone rotation, iPad split view and the TV's 4K output must resize the canvas and keep every screen unscrolled and readable. (Task 8 e2e, four viewports.)
5. **Tab hidden mid-run.** TV screensaver, phone lock or app switch gives a huge frame gap. Physics must clamp the gap, pause the run, and resume cleanly without a teleport. (Task 3 physics clamp test and task 8 visibility test.)

---

## 1. How the game plays

One **run** lasts 8 to 55 seconds. A family session is 15 to 30 minutes of runs with garage visits between them.

1. **Garage.** The current car spins on a turntable. Three upgrade cards: **Launcher** (launch speed), **Car** (top speed, fuel, slipperiness; becomes **EVOLVE** at max level) and **Coins** (coins per meter). A big **GO** button. A progress strip says how far you are from the next car ("Evolve at Car level 4").
2. **Aim.** The car sits in a giant slingshot. Press OK once: the car pulls back and a power meter swings up and down (a triangle wave). Press OK again to let go. Higher power gives more launch speed; the top band (power ≥ 0.9) is **PERFECT** and gives a bonus.
3. **Run.** Behind-the-car camera. The car flies out of the slingshot and coasts. Later cars have an engine that keeps pushing for a few seconds of fuel. Steer left and right to grab coin rows, hit blue boost pads, hit ramps for air time, and dodge hay bales and cones (hitting one costs 30% of your speed but never ends the run). A **BEST** flag gate stands at your best distance.
4. **Results.** The distance counts up, then the coins: distance coins, pickups and air time, with a NEW BEST banner when earned. OK goes back to the garage.
5. **Evolve.** When the car card reaches level 4 and you can afford it, EVOLVE turns the car into the next one in a short celebration. The new car resets to level 1, but its level 1 beats the old car's level 4.

Why it's fun (keep these when tuning): the first launch already travels a fair way; something is affordable after almost every run; the first evolve comes in about 7 runs, the third car in about 11; every evolve changes how the car looks, sounds and moves; the PERFECT band and the BEST gate give a reason to try again; boost pads and ramps make steering matter.

## 2. Cars (our own designs)

Eight tiers. Each car is built in code from boxes, cylinders and cones (no model files). Every silhouette must read differently from the others at a glance, even in grayscale.

| Tier | id | Name | Look | roll (m/s²) | drag (1/m) | top (m/s) | thrust (m/s²) | fuel (s) | grip (m/s) |
|---|---|---|---|---|---|---|---|---|---|
| 0 | crate | Crate Cart | Wooden crate on four pram wheels, rope handle, no engine | 1.20 | 0.0040 | 0 | 0 | 0 | 5.0 |
| 1 | putter | Putter | Open go-kart, exposed seat, tiny lawnmower engine, single exhaust | 1.30 | 0.0032 | 16 | 3.0 | 3 | 5.5 |
| 2 | tincan | Tin Can | Rusty round hatchback with a dented door and roof rack | 1.35 | 0.0026 | 22 | 4.0 | 5 | 6.0 |
| 3 | mudpup | Mud Pup | Chunky pickup with big tyres and a bed holding a spare wheel | 1.40 | 0.0021 | 28 | 5.0 | 7 | 6.5 |
| 4 | beachbus | Beach Bus | Tall two-tone camper van with a surfboard on the roof | 1.45 | 0.0017 | 36 | 6.0 | 9 | 7.0 |
| 5 | thunderbug | Thunderbug | Long-hood muscle car with twin stripes and a scoop | 1.50 | 0.0013 | 46 | 8.0 | 11 | 7.5 |
| 6 | dustdevil | Dust Devil | Rally hatch with a roof light bar, mud flaps and number roundel | 1.55 | 0.0010 | 58 | 10.0 | 13 | 8.5 |
| 7 | skylark | Skylark | Jet car: needle nose, stub wings, tail fin, glowing jet nozzle | 1.60 | 0.0007 | 74 | 13.0 | 16 | 9.5 |

Every car from Putter up has a driver: **Bolt**, our mascot, a small round robot head (sphere) with a visor and a little antenna with a ball on top. The Crate Cart has Bolt sitting in the crate with arms up.

Car level `l` (1 to 4) improves the tier's base stats: `top × (1 + 0.08(l−1))`, `fuel × (1 + 0.12(l−1))`, `drag × (1 − 0.05(l−1))`. Roll, thrust and grip stay at the tier value.

## 3. Economy (the numbers)

All values live in `round3/js/config.js` as `TUNING` and are used only through `economy.js`.

- Launch speed: `launchSpeed(L) = 14 × 1.06^(min(L, 30) − 1)` m/s. Launcher level 1 to 30.
- Power: the meter value `p` in [0, 1]. Launch multiplier = `0.6 + 0.4p`, except `p ≥ 0.9` gives **1.10** and `perfect: true`.
- Coins per meter: `coinsPerMeter(C) = 0.6 × (1 + 0.15(C − 1))`. Coins level 1 to 30.
- Coin pickup value: `round((2 + 2·tier) × (1 + 0.15(C − 1)))` each.
- Air time coins: `round(airSeconds × 4 × (1 + tier) × (1 + 0.15(C − 1)))`.
- Run payout total = `floor(distance × coinsPerMeter(C))` + pickups + air coins.
- Costs (round to whole coins):
  - Launcher: `15 × 1.24^(L − 1)` (null when L = 30).
  - Coins: `25 × 1.30^(C − 1)` (null when C = 30).
  - Car level: `20 × 2.3^tier × 1.35^(l − 1)` (null when l = 4).
  - Evolve: `70 × 2.5^tier`, available only when l = 4 and tier < 7.
- New save: 0 coins, tier 0, car level 1, launcher 1, coins level 1, best 0.

Reference pacing. A headless simulation (`round3/tools/pacing-reference.mjs`, run it with `node`) of a fair player (launch multiplier 0.85, which is meter p = 0.625, never perfect, an extra 8% distance from boosts, pickups worth 10% on top, always buying EVOLVE when affordable, otherwise the cheapest upgrade) gives:

| Run | What happens | Run distance | Run time |
|---|---|---|---|
| 1 | Crate, first launch | 52 m | 8 s |
| 7 | Evolve to Putter | 86 m | 11 s |
| 11 | Evolve to Tin Can (third car) | 181 m | 15 s |
| 16 | Evolve to Mud Pup | 395 m | 22 s |
| 21 | Evolve to Beach Bus | 636 m | 27 s |
| 29 | Evolve to Thunderbug | 1.0 km | 33 s |
| 37 | Evolve to Dust Devil | 1.5 km | 39 s |
| 52 | Evolve to Skylark | 2.2 km | 46 s |
| 60+ | All maxed | 3.4 km | 56 s |

Task 2's pacing test pins these within tolerances. If you change any number, the pacing test must still pass.

## 4. Physics

Units are meters and seconds. World axes: `x` is sideways (road center 0, positive to the right of the driver), `y` is up, `z` is distance down the road (the car drives toward +z). The slingshot stands at z = 0.

Fixed timestep 1/60 s with an accumulator; at most 4 steps per frame; the frame delta is clamped to 0.1 s before it enters the accumulator.

Each step, with `stats` from `carStats(tier, level)`:

- **Engine:** if `fuel > 0` and `stats.thrust > 0`: `fuel −= dt`; while `v < stats.top`, longitudinal acceleration is `+stats.thrust` (the engine overcomes all resistance below top speed).
- **Otherwise** (no fuel, no engine, or `v ≥ top`), on the ground: `a = −roll − drag·v²`.
- **In the air:** `a = −drag·v²` (no rolling resistance); engine still works as above. `vy −= 20·dt`; landing when `y ≤ 0`: `y = 0`, `vy = 0`, emit `land` with the air time.
- `v = clamp(v + a·dt, 0, 110)`, `z += v·dt`.
- **Steering:** target sideways speed = `steer × grip` (steer in [−1, 1]; in the air use 30% of grip). `vx` eases toward it: `vx += (target − vx) × (1 − e^(−8·dt))`. `x += vx·dt`, clamped to `±(6 − 0.9)` (road half width 6, car half width 0.9). Hitting the edge zeroes `vx`.
- **Pickups:** test items whose `z` lies in `(zBefore, zAfter]` (swept, so fast cars can't tunnel through) and `|x − item.x| < item.w/2 + 0.9`.
  - coin: collected on the ground or in the air when `y < 2.5`.
  - boost pad: ground only, `v += 6`.
  - ramp: ground only, `vy = min(v × 0.35, 14)`, airborne starts.
  - obstacle: ground only, `v × 0.7`, the obstacle is knocked away (marked taken, flies off in the render layer).
- **Run end:** grounded, `fuel ≤ 0`, and `v < 0.3`, or run time ≥ 60 s. Emit `stop`.

## 5. Road and world

- The road is generated in **chunks of 50 m**, deterministically from `(seed, chunkIndex)`. Each run picks a new random seed (`?seed=N` fixes it for tests).
- Chunk 0 (z 0 to 50) is the launch area: slingshot, no items. Chunks 1 and up get items:
  - Coin row: 60% chance. 5 coins, 3 m apart along z, in one of three lanes (x = −3.5, 0, 3.5) or a gentle diagonal from one lane to the next.
  - Boost pad: 35% chance, 2.4 m wide, 4 m long.
  - Ramp: 25% chance from chunk 2, 3 m wide, 5 m long. No obstacle in the 25 m after a ramp.
  - Obstacles (hay bale or cone pair, 2 m wide): chance 0.20 at chunk 1 rising linearly to 0.45 at 2 km, at most 2 per chunk. Two obstacles in the same chunk are at least 10 m apart in z. Never within 4 m (z) of a boost pad. There is always a clear path: no z where more than one lane is blocked.
- Scenery per chunk: fence posts every 10 m on both sides (a strong speed cue), 4 to 8 trees or cacti or pines (by biome), 1 to 3 rocks, distance signs every 100 m up to 1 km and every 250 m after.
- Biomes by distance, changing ground, road, sky, fog and tree colors (blend sky and fog over 100 m at each boundary):
  - Meadow: 0 to 600 m. Green grass, round trees, blue sky.
  - Desert: 600 to 1500 m. Sand, cacti, warm sky.
  - Snowy pass: 1500 to 2500 m. Snow, pines, pale sky.
  - Sunset city: 2500 m and on. Purple-orange sky, block buildings far off the road, streetlights instead of trees.
- The **BEST gate**: two posts and a banner reading "BEST" with the distance, placed at the player's best distance when it is past chunk 0.
- Float precision is fine to 10 km; no origin shifting is needed.

## 6. Look, feel and sound

**Art direction:** a bright toy world. Chunky low-poly shapes, flat shading, thick silhouettes. Every object in the 3D scene uses vertex colors. Shading is baked into vertex colors at build time for the road, ground and scenery (multiply each face color by `0.55 + 0.45 × max(0, n·L)` for a fixed light from upper left), drawn with `MeshBasicMaterial({vertexColors:true})`, which is the cheapest pixel shader. Cars and coins use `MeshLambertMaterial({vertexColors:true})` with one `HemisphereLight` and one `DirectionalLight`. No real shadows: a dark ellipse (transparent `MeshBasicMaterial`, opacity 0.35) under the car.

**Palette (Okabe-Ito, colorblind-safe), with the shape that also carries each meaning:**

| Meaning | Color | Shape cue |
|---|---|---|
| Coins | yellow `#F0E442` with dark rim `#7A6A00` | round disc with a star cut-out, spinning |
| Boost pad | blue `#0072B2` with sky blue `#56B4E9` | chevrons pointing forward |
| Obstacle | vermillion `#D55E00` with white stripes | striped bale or cone |
| Ramp | orange `#E69F00` | wedge with dark arrow stripes |
| PERFECT band on meter | bluish green `#009E73` | star icon and a hatched pattern |
| Affordable upgrade | bluish green `#009E73` | "BUY" pill with a coin icon |
| Can't afford | gray `#6B6B6B` | lock icon |
| Player colors (phones) | `#E69F00`, `#56B4E9`, `#009E73`, `#F0E442`, `#CC79A7`, `#D55E00` | paired with circle, triangle, square, star, diamond, heart |

UI ink `#1B1B2F`, UI paper `#FFF8E7`, UI panels `#2A2A44`.

**UI style:** chunky rounded cards (radius 2vh), 0.5vh dark outline, a 0.6vh offset drop shadow, font `system-ui, "Segoe UI", Roboto, sans-serif` at weight 800, no web fonts. White text has a dark 0.3vh outline (`paint-order: stroke` or a 4-way text-shadow) so it reads over the 3D scene. The focused control has a 0.8vh yellow `#F0E442` ring plus a white inner ring and scales to 1.06.

**Text sizes:** body `3.2vh` (35 px at 1080p), labels `2.6vh` minimum (28 px at 1080p), headings `7vh`, the HUD distance `8vh`. On phones the CSS `min()` keeps text ≥ 18 px.

**Camera:** chase cam 7 m behind and 3 m above the car, looking at a point 10 m ahead and 1 m up. Position eases with `1 − e^(−6·dt)`. Sideways it follows 60% of the car's x so the road stays readable. FOV is 60° at rest, widens linearly to 75° at 60 m/s (speed feel). Shake: 0.25 m for 0.25 s on an obstacle hit, 0.15 m for 0.2 s on a hard landing. During aim the camera sits at a three-quarter side view showing the slingshot stretch.

**Juice (required, it's what makes it fun):**
- Slingshot band stretches as the car pulls back (up to 4 m) and snaps forward with a twang.
- PERFECT: big text pop, a gold trail behind the car for 2 s, a sparkle burst.
- Coins: pop and spin up into the HUD coin counter (a particle burst, counter bumps).
- Boost: forward chevron flash, short FOV kick (+6° for 0.4 s), whoosh.
- Ramp: car pitches up then noses down; "AIR 1.4s!" text on landing; dust puff.
- Obstacle: bale bursts into straw particles and tumbles away; screen shake; "bonk".
- Engine cars: exhaust puffs scaled with throttle; Skylark gets a flame cone that flickers.
- Fence posts and lane dashes flick past (speed cue); FOV widening.
- BEST gate: confetti when you pass it, "NEW BEST!" banner.
- Evolve: the old car spins faster on the turntable, white flash, burst, the new car rises in with its name and a "stats up" list (TOP SPEED, ENGINE, GRIP arrows).

**Sound (Web Audio, synthesised, no files):** stretch creak (rising square-wave sweep while the meter runs), twang (pluck: triangle oscillator with a fast pitch drop), coin blip (two quick sine notes, pitch rises with each coin in a row), boost whoosh (filtered noise sweep), jump (up-sweep), land thump (low sine + noise), bonk (short low square), engine hum (sawtooth through a low-pass, pitch tied to speed, quiet), evolve fanfare (major arpeggio), UI move tick and buy chime. A master gain with a mute toggle (M key, or the speaker button in the garage). The AudioContext starts on the first user input and suspends when the page is hidden.

## 7. Controls

| Action | TV remote / keyboard | Touch (phone, iPad) | Phone controller |
|---|---|---|---|
| Move focus in menus | Arrows | Tap the button | Big buttons per screen |
| Select / buy | OK (Enter, keyCode 13 or 23, Space) | Tap | Tap |
| Start the pull, then let go | OK, then OK again | Tap anywhere, then tap again | "PULL!" then "LET GO!" (one big button) |
| Steer | Hold Left / Right (also A / D) | Hold the left or right half of the screen | Hold the giant left / right buttons |
| Back / pause | Back (Escape, Backspace, keyCode 4, `GoBack`, `BrowserBack`) | Pause button top-left | Pause button |
| Mute | M | Speaker button | none |

Rules:
- OK edges ignore `event.repeat`, and two OK edges closer than 150 ms count as one.
- The launch needs two separate OK edges: the first starts the meter, the second fires. The meter starts at p = 0 and swings 0 → 1 → 0 with a 1.4 s period.
- Keyboard steer is the sum of held keys (left −1, right +1), cleared on `blur` and `visibilitychange`.
- Back during a run opens the pause screen (Resume / Garage); in the garage Back does nothing (the TV wrapper may handle exit).
- If the meter has run for 8 s with no second press, show a bouncing "Press OK!" hint.

**Device detection:** TV view when `?tv=1`, or the user agent has one of `Android TV`, `GoogleTV`, `Chromecast`, `BRAVIA`, `AFT`, `SMART-TV`, or the device has no touch (`navigator.maxTouchPoints === 0`) and the screen is at least 1280 wide with a coarse-free pointer. Quality is `low` in TV view and `high` elsewhere; `?q=low|high` overrides.

## 8. Phones as controllers

- The TV (the host) shows a **room code** of 4 letters from `BCDFGHJKLMNPQRSTVWXZ` (consonants only, so no words), a QR code, and the URL `…/round3/controller.html?room=CODE`. The code stays the same for the browser session (sessionStorage).
- Transport: PeerJS 1.5.5 on its free public cloud server. Host peer id is `jtj3-` + the code in lowercase. On PeerJS error `unavailable-id`, pick a new code. If the PeerJS server can't be reached within 8 s, the TV shows "Phone play is offline right now. The remote still works." and hides the code; the game is fully playable without phones.
- A test transport uses `BroadcastChannel('jtj3-' + code)` when the page has `?net=local`, so two tabs on one machine can test the whole flow without the internet.
- Joining: the phone opens the controller page (code prefilled from the URL or typed into 4 big letter boxes), picks a name (max 10 characters) and a color+shape pair, and taps JOIN. Up to 6 phones.
- **Turns:** the players list is the TV remote ("Remote") plus each joined phone. The driver rotates to the next player after each run. The TV shows the driver's chip (color, shape, name) in the HUD and garage. Input from the TV remote always counts too, so a parent can help; inputs from the driver's phone and the remote add up, clamped to [−1, 1].
- The driver's phone shows the controls for the current screen: garage (LAUNCHER / CAR or EVOLVE / COINS buttons with prices, and GO), aim (one huge PULL! / LET GO! button), run (two huge steer halves), results (OK). Other phones show "Next up: Name" and a **CHEER!** button that bursts confetti in that player's color on the TV (at most once per second per phone).
- Messages are small JSON objects:
  - phone → TV: `{t:'hello', pid, name, color, shape}`, `{t:'btn', b}` where b is one of `ok`, `back`, `up`, `down`, `left`, `right`, `buy-launcher`, `buy-car`, `buy-coins`, `go`, `cheer`; `{t:'steer', s}` with s in {−1, 0, 1}, sent on change and every 250 ms while not 0; `{t:'ping'}` every 2 s.
  - TV → phone: `{t:'welcome', pid}`, `{t:'state', screen, driver, coins, costs, canEvolve, carName}` whenever any of those change, `{t:'buzz', ms}` for haptics (coin 10 ms, hit 60 ms, perfect 30-30-30).
- The TV drops a phone's steer to 0 when no steer message arrives for 600 ms, and drops the player after 8 s without any message. The phone keeps its `pid` in localStorage and rejoins into the same slot after a reconnect ("Reconnecting…" banner, retry every 2 s).
- The controller page keeps the screen on with the Wake Lock API when available, uses `navigator.vibrate` when available, never scrolls (`100dvh`, `touch-action: none`, `overscroll-behavior: none`) and works in portrait and landscape.

## 9. Performance budget (Chromecast with Google TV)

The Chromecast's GPU is weak and fill rate (pixels) is the main limit, so:

- **Resolution:** TV view renders at 1280×720 times a governor scale (0.6 to 1.0) and the CSS stretches the canvas to full screen. `setPixelRatio(1)`. High quality renders at the CSS size × `min(devicePixelRatio, 1.5)`, capped at 1920 px wide.
- **Governor:** every 2 s, average the frame time. Over 30 ms: scale −0.1 (min 0.6). Under 20 ms for 3 checks in a row: scale +0.1 (max 1.0). Ignore the first 3 s after any screen change.
- **Renderer:** `antialias` only on high quality; `alpha:false`, `stencil:false`, `powerPreference:'high-performance'`. No post-processing, no shadow maps, no environment maps.
- **Draw calls:** each road chunk is one merged mesh (road, shoulders, lines, ground strip); 8 chunks live at once (400 m), recycled. Coins, boost pads, ramps, obstacles, trees, rocks, posts and signs are each one `InstancedMesh` pool. Each car is two meshes (merged body, `InstancedMesh` of wheels). One `Points` object for all particles (pool of 200 on low, 400 on high). Target ≤ 40 calls.
- **Materials:** at most 5 shared material instances in the whole game. `matrixAutoUpdate = false` on static meshes. Instance pools set `frustumCulled = false` and update `instanceMatrix` only when their contents change (coins spin by rewriting their 5 to 40 visible matrices each frame, which is fine).
- **Fog:** linear fog 120 m to 300 m, matching the sky color, so far chunks fade and need no detail.
- **No allocations per frame** in the update and render loops: reuse vectors, arrays and event objects.
- **DOM HUD:** text updates at most 10 times a second and only when the value changed; bars move by `transform: scaleX()`. Garage and results screens are opaque panels at the sides so the 3D scene underneath is small; while a full-screen opaque overlay is up, skip rendering the 3D scene.
- **Load size:** everything except Three.js and PeerJS ≤ 150 KB. Total first load ≤ 1.5 MB.
- **Debug overlay:** `?fps=1` shows fps, frame ms, draw calls, triangles, governor scale and quality in a corner.

## 10. Files

```
round3/
  index.html            game page: import map, canvas, DOM screens, PWA tags
  controller.html       phone controller page
  manifest.webmanifest
  sw.js                 service worker, caches only names starting with "jtj3-"
  css/game.css
  css/controller.css
  icons/icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png (180)
  vendor/three.module.js, three.core.js, BufferGeometryUtils.js, peerjs.min.js, qrcode.js, LICENSES.md
  js/config.js          VERSION, TIERS, TUNING, BIOMES, PALETTE (pure)
  js/rng.js             seeded random (pure)
  js/economy.js         prices, payouts, purchases (pure)
  js/physics.js         car state and step (pure)
  js/worldgen.js        chunk generation and biome lookup (pure)
  js/save.js            load, sanitize, store (pure, storage injected)
  js/keys.js            key event → action mapping (pure)
  js/roomcode.js        room codes and message checks (pure)
  js/input.js           keyboard, touch and remote input → one input state (browser)
  js/render/renderer.js renderer, resize, quality, governor, debug overlay
  js/render/cars.js     the 8 car builders and Bolt
  js/render/world.js    chunk meshes, instance pools, slingshot, BEST gate, biomes
  js/render/fx.js       particles, shake, flashes
  js/render/camera.js   chase, aim and garage cameras
  js/ui.js              DOM screens, focus navigation, HUD
  js/audio.js           synthesised sounds
  js/net.js             transports (PeerJS, local) and host-side player list
  js/controller.js      controller page logic
  js/game.js            state machine tying it all together
  js/main.js            boot and main loop
  tests/*.test.mjs      node --test unit tests
  tests/e2e/*.mjs       Playwright scripts (plain node scripts, not @playwright/test)
  tools/make-icons.mjs  renders icon.svg to PNGs with Playwright
  tools/pacing-reference.mjs  the economy model behind section 3 (reference only)
  .gitignore            ignores tests/e2e/out/
  PLAN.md  STATUS.md  CONTEXT-LOG.md
```

Run a local server from the repo root with `python3 -m http.server 8173` (in the background) and open `http://localhost:8173/round3/`. E2E scripts take the base URL from `BASE` (default `http://localhost:8173/round3/`).

---

## Tasks

### Task 1: Scaffold, vendoring and a spinning crate

**Files:**
- Create: `round3/index.html`, `round3/css/game.css`, `round3/js/main.js`, `round3/js/render/renderer.js`, `round3/js/config.js` (VERSION only for now), `round3/vendor/*`, `round3/vendor/LICENSES.md`, `round3/tests/e2e/smoke.mjs`

**Interfaces:**
- Produces: `createRenderer(canvas, {quality}) → {renderer, scene, camera, resize(), render(), setScale(s), info(): {calls, tris, fps, ms, scale, quality}}` in `renderer.js`; `window.__jtj` debug object (`info()`, later `game`, `setSave(obj)`, `state()`); `export const VERSION = '3.0.0'` in `config.js`.

- [x] **Step 1:** Vendor libraries. In a scratch folder outside the repo, `npm pack three@<latest>` and copy `build/three.module.js`, `build/three.core.js` and `examples/jsm/utils/BufferGeometryUtils.js` into `round3/vendor/`. Do the same for `peerjs@1.5.5` (`dist/peerjs.min.js`) and `qrcode-generator` (`qrcode.js`). Record versions and MIT license notices in `vendor/LICENSES.md`.
- [x] **Step 2:** `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, an import map `{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/"}}`, a full-screen `<canvas id="game">`, an empty `<div id="ui">`, `<script type="module" src="./js/main.js">`. CSS: `html, body {margin:0; height:100%; overflow:hidden; background:#1B1B2F}`, canvas `position:fixed; inset:0; width:100%; height:100%`.
- [x] **Step 3:** `renderer.js` per section 9 (resolution rules, governor, debug overlay on `?fps=1`). `main.js`: create the renderer, a hemisphere and directional light, a placeholder box that spins, run `requestAnimationFrame` with dt clamped to 0.1 s, expose `window.__jtj.info`.
- [x] **Step 4: Write `tests/e2e/smoke.mjs`.** It launches Chromium (if WebGL fails headless, retry with args `--use-angle=swiftshader --enable-unsafe-swiftshader`), opens `BASE + '?tv=1&fps=1'` at 1280×720, waits 2 s and asserts: no console errors or page errors; `__jtj.info().calls >= 1`; `document.scrollingElement.scrollHeight <= innerHeight` and the same for width.
- [x] **Step 5:** Start the server in the background, run `polite node round3/tests/e2e/smoke.mjs`. Expected: exit 0, prints `smoke ok`.
- [x] **Step 6:** Commit `round3: scaffold, vendored three/peerjs/qrcode, renderer with governor`.

### Task 2: Config and economy, with the pacing test

**Files:**
- Create: `round3/js/config.js` (full), `round3/js/economy.js`, `round3/js/rng.js`, `round3/tests/economy.test.mjs`, `round3/tests/sim.mjs` (shared headless run simulator, used by tests only)

**Interfaces:**
- Produces in `config.js`: `TIERS` (array of 8 objects `{id, name, roll, drag, top, thrust, fuel, grip}` from section 2), `TUNING` (every number in sections 3, 4 and 5), `BIOMES` (`[{id, from, ground, road, sky, fog, tree}]`), `PALETTE`.
- Produces in `economy.js`:
  - `launchSpeed(launcherLevel) → number`
  - `launchMultiplier(power) → {mult, perfect}`
  - `coinsPerMeter(coinLevel) → number`
  - `carStats(tier, carLevel) → {roll, drag, top, thrust, fuel, grip}`
  - `upgradeCost(kind, save) → number | null` where kind is `'launcher' | 'coins' | 'car' | 'evolve'`
  - `canBuy(kind, save) → boolean`
  - `applyPurchase(save, kind) → newSave` (pure; throws `Error('cannot buy')` if not affordable or not available; evolve sets `tier+1`, `carLevel=1`)
  - `runPayout({distance, pickups, airSeconds, coinLevel, tier}) → {distanceCoins, pickupCoins, airCoins, total}` where `pickups` is the count of coins collected.
- Produces in `rng.js`: `mulberry32(seed) → () => number in [0,1)`, `hash2(a, b) → uint32`.

- [x] **Step 1: Write `economy.test.mjs`:**
  - `launchSpeed(1) === 14`; `launchSpeed(30)` ≈ 75.9 (±0.5); `launchSpeed(31) === launchSpeed(30)`.
  - `launchMultiplier(0)` → `{mult:0.6, perfect:false}`; `launchMultiplier(0.89).perfect === false`; `launchMultiplier(0.9)` → `{mult:1.1, perfect:true}`.
  - `upgradeCost('launcher', {launcher:1,...})` is 15; `upgradeCost('car', {tier:0, carLevel:4})` is null; `upgradeCost('evolve', {tier:0, carLevel:4})` is 70; `upgradeCost('evolve', {tier:7, carLevel:4})` is null; `upgradeCost('evolve', {tier:2, carLevel:3})` is null.
  - Costs strictly rise with level for each kind.
  - `carStats(1,1).top === 16`; `carStats(1,4).top` ≈ 19.84; `carStats(t,1).top > carStats(t−1,4).top` for t = 2..7.
  - `applyPurchase` subtracts the cost, raises the right level and never mutates its input; throws when coins are short.
  - `runPayout({distance:100, pickups:5, airSeconds:1, coinLevel:1, tier:0})` → distanceCoins 60, pickupCoins 10, airCoins 4, total 74.
  - **Pacing test** using `tests/sim.mjs` (the fair player from section 3, driving `physics.js` once task 3 exists; until then a local integrator with the same formulas): first evolve by run ≤ 9; tier 2 (third car) by run ≤ 14; tier 4 by run ≤ 26; tier 7 not before run 40 and by run ≤ 70; every run at full upgrades lasts ≤ 58 s; first run distance between 40 and 70 m.
- [x] **Step 2:** Run `polite node --test round3/tests/economy.test.mjs`. Expected: fails (module missing).
- [x] **Step 3:** Implement `config.js`, `rng.js` and `economy.js` with the section 3 formulas.
- [x] **Step 4:** Run the test again. Expected: all pass.
- [x] **Step 5:** Commit `round3: economy and pacing`.

### Task 3: Physics

**Files:**
- Create: `round3/js/physics.js`, `round3/tests/physics.test.mjs`
- Modify: `round3/tests/sim.mjs` (use `physics.js`)

**Interfaces:**
- Consumes: `carStats`, `TUNING`.
- Produces:
  - `createCar() → CarState` with fields `{x, y, z, v, vx, vy, fuel, airborne, airTime, airTotal, time, stopped}`
  - `launch(car, v0, stats)` sets `v = v0`, `fuel = stats.fuel`, zeroes the rest.
  - `stepCar(car, steer, dt, stats, items, events)`: advances one fixed step. `items` is an array of `{id, kind, x, z, w, taken}`; `events` is a reusable array the function pushes into: `{type:'coin'|'boost'|'ramp'|'hit'|'land'|'stop', id?, air?}`.
  - `makeStepper(stepFn, fixedDt=1/60, maxSteps=4) → (frameDt) => stepsRun` (accumulator; clamps frameDt to 0.1).

- [x] **Step 1: Write `physics.test.mjs`:**
  - A crate (tier 0, level 1) launched at 14 m/s on an empty road stops between 60 and 65 m, between 9 and 11 s (closed form: 62.8 m, 9.8 s).
  - With fuel, below top speed, speed rises; above top speed it falls.
  - A coin at z = 10, x = 0 is collected exactly once by a car passing at x = 0.5 and 80 m/s (swept test); not collected at x = 2.0.
  - Boost adds 6 m/s; obstacle leaves 70%; an obstacle under an airborne car is not hit.
  - Ramp sets `vy = min(0.35v, 14)` and a `land` event follows with `air > 0`.
  - Steering with `steer = 1` for 3 s keeps `x ≤ 5.1`.
  - A run never lasts past 60 s (`stop` at 60).
  - `makeStepper` given a frame dt of 5 s runs at most 4 steps (the hidden-tab case in Review Focus 5).
- [x] **Step 2:** Run, expect failure. **Step 3:** Implement section 4. **Step 4:** Run `polite node --test round3/tests/physics.test.mjs round3/tests/economy.test.mjs`; all pass with `sim.mjs` now using `physics.js`.
- [x] **Step 5:** Commit `round3: physics`.

### Task 4: World generation and save

**Files:**
- Create: `round3/js/worldgen.js`, `round3/js/save.js`, `round3/tests/worldgen.test.mjs`, `round3/tests/save.test.mjs`

**Interfaces:**
- Produces in `worldgen.js`: `generateChunk(index, seed) → {index, z0, z1, items:[{id, kind, x, z, w, len, taken:false, variant}], scenery:[{kind, x, z, rot, scale}]}` where item ids are `"<index>-<n>"` and scenery kind is `post | tree | rock | sign | light | building`; `biomeAt(z) → biome object from BIOMES`; `biomeBlend(z) → {from, to, t}`.
- Produces in `save.js`: `SAVE_KEY = 'jtj3.save.v1'`, `defaultSave()`, `sanitize(obj) → save`, `loadSave(storage) → save`, `storeSave(storage, save) → boolean` (false when storage throws). Save shape `{v:1, coins, tier, carLevel, launcher, coinLevel, best, runs, muted, players:[{pid, name, color, shape}]}`.

- [x] **Step 1: Write the tests:**
  - Same `(index, seed)` gives deep-equal chunks; different seeds differ.
  - Chunk 0 has no items. Over chunks 1..200 for 5 seeds: never more than one lane blocked at any z (bucket obstacles by 1 m of z and lane); no obstacle within 25 m after a ramp; no obstacle within 4 m of a boost pad; at most 2 obstacles per chunk.
  - Obstacle frequency in chunks 1..10 is lower than in chunks 30..40 (summed over 20 seeds).
  - `biomeAt(0).id === 'meadow'`, `biomeAt(700).id === 'desert'`, `biomeAt(2000).id === 'snow'`, `biomeAt(9000).id === 'city'`.
  - Save: `loadSave` with empty storage gives `defaultSave()`; with `"{bad json"` gives the default; `{coins:'12', tier:99, carLevel:-3, launcher:NaN}` sanitizes to `coins 12, tier 7, carLevel 1, launcher 1`; a storage whose `setItem` throws makes `storeSave` return false without throwing (Review Focus 3).
- [x] **Step 2:** Run, expect failure. **Step 3:** Implement per section 5 and the shapes above. **Step 4:** `polite node --test round3/tests/`; all pass.
- [x] **Step 5:** Commit `round3: world generation and save`, then push to `main`.

### Task 5: Input

**Files:**
- Create: `round3/js/keys.js`, `round3/js/input.js`, `round3/tests/keys.test.mjs`

**Interfaces:**
- Produces in `keys.js`: `mapKey(key, keyCode) → 'left'|'right'|'up'|'down'|'ok'|'back'|'mute'|null`; `createEdgeFilter(minGapMs=150) → (action, isRepeat, nowMs) => boolean` (true when it is a new edge).
- Produces in `input.js`: `createInput({target, isTouch}) → Input` with:
  - `steer` (number, −1..1, keyboard + touch + remote, clamped)
  - `drain() → array of {action, source}` edge events since the last call (actions as `mapKey` plus `buy-launcher`, `buy-car`, `buy-coins`, `go`, `cheer`)
  - `setRemoteSteer(source, s, nowMs)`, `pushRemote(source, action)`, `clearRemote(source)`
  - `update(nowMs)` expires remote steer older than 600 ms
  - `setTouchMode(mode)` where mode is `'none' | 'tap' | 'steer'` (what screen taps mean)
  - `reset()` clears held keys (called on blur and visibility change)

- [x] **Step 1: Write `keys.test.mjs`:** `mapKey('Enter',13)`, `mapKey('',23)`, `mapKey(' ',32)` → ok; `mapKey('Escape',27)`, `mapKey('Backspace',8)`, `mapKey('',4)`, `mapKey('GoBack',0)`, `mapKey('BrowserBack',0)` → back; arrows and `a`/`d` map; `m` → mute; `mapKey('x',88)` → null. Edge filter: a repeat is not an edge; two oks 100 ms apart give one edge; 200 ms apart give two (Review Focus 1).
- [x] **Step 2:** Run, expect failure. **Step 3:** Implement. Touch: in `'steer'` mode pointers held on the left or right half steer (multi-touch: the newest pointer wins); in `'tap'` mode a tap anywhere pushes `ok`. Call `preventDefault` on touch to stop scrolling and zoom.
- [x] **Step 4:** Run, all pass. **Step 5:** Commit `round3: input`.

### Task 6: Cars and Bolt

**Files:**
- Create: `round3/js/render/cars.js`, `round3/tests/e2e/cars.mjs`
- Modify: `round3/js/main.js` (`?view=cars` shows all 8 cars in a row on turntables, for checking)

**Interfaces:**
- Produces: `buildCar(tierIndex, materials) → {group, wheels: InstancedMesh, wheelSpin(radPerSec, dt), setSteer(s), setPitch(rad), flame?: Mesh, exhaustPoint: Vector3, height}`; `createCarMaterials() → {body: MeshLambertMaterial, ...}` (shared, vertex colors).

- [x] **Step 1:** Build each car from primitives per the section 2 descriptions, merged with `BufferGeometryUtils.mergeGeometries` into one body mesh with per-part vertex colors, plus an `InstancedMesh` of wheels (4, the Crate Cart's pram wheels are thin and spoked-looking). Each car ≤ 2,000 triangles and about 3 m long, 1.8 m wide (Skylark 4 m long). Bolt is part of the body mesh. Front of the car faces +z.
- [x] **Step 2: Write `tests/e2e/cars.mjs`:** opens `?view=cars&q=high`, waits 2 s, saves `round3/tests/e2e/out/cars.png` (gitignored folder) and asserts `info().tris < 20000` and no console errors.
- [x] **Step 3:** Run `polite node round3/tests/e2e/cars.mjs`, then look at the screenshot yourself. Check: 8 distinct silhouettes, wheels touching the ground, Bolt visible, colors match section 6. Fix and rerun until they do.
- [x] **Step 4:** Commit `round3: car models`.

### Task 7: World rendering, camera and effects

**Files:**
- Create: `round3/js/render/world.js`, `round3/js/render/camera.js`, `round3/js/render/fx.js`, `round3/tests/e2e/world.mjs`

**Interfaces:**
- Consumes: `generateChunk`, `biomeAt`, `biomeBlend`, `buildCar`.
- Produces:
  - `createWorld(scene, quality) → World` with `reset(seed, bestDistance)`, `update(carZ, dt)` (recycles chunks so 8 cover `[carZ − 50, carZ + 350]`), `itemsNear(z0, z1) → array` (live item objects shared with physics), `removeItem(id, how)` (`'collect' | 'knock'`), `setAimStretch(pull)` (0..4 m), `biomeAt(z)` passthrough, `drawCalls()`.
  - `createChaseCamera(camera) → {mode(name), update(car, dt), shake(amount, seconds), kickFov(deg, seconds)}` with modes `'aim' | 'chase' | 'garage' | 'evolve'`.
  - `createFx(scene, quality) → {burst(kind, position, color?), trail(on), update(dt)}` with kinds `coin | straw | dust | sparkle | confetti | exhaust | flame`.

- [x] **Step 1:** Implement per sections 5, 6 and 9. Chunk meshes are built once per chunk index and rebuilt on recycle (geometry reused when possible). Baked vertex shading for road and scenery. Sky = `scene.background` color, fog the same color, both blended across biome borders. Slingshot: two thick wooden posts with tyre stacks at their bases and an orange-and-white band (a thin box stretched from post tops to the back of the car).
- [x] **Step 2: Write `tests/e2e/world.mjs`:** with `?tv=1&fps=1&seed=7&dev=1`, drive a scripted run through the dev hook (`__jtj.devRun({v0:60})`, added here, available only with `dev=1`), sample `info()` every 500 ms for 10 s and assert max calls ≤ 40, max tris ≤ 50,000; screenshot at 1 s and 6 s into `out/`.
- [x] **Step 3:** Run it, look at the screenshots: road readable, coins and pads clearly visible, fog hides chunk pop-in, speed reads.
- [x] **Step 4:** Commit `round3: world, camera, effects`.

### Task 8: Game flow, UI and the full loop

**Files:**
- Create: `round3/js/game.js`, `round3/js/ui.js`, `round3/tests/e2e/loop.mjs`
- Modify: `round3/index.html` (screens), `round3/css/game.css`, `round3/js/main.js`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `createGame({renderer, world, cam, fx, ui, input, audio, net, storage}) → {update(dt), state(), save(), setSave(obj)}`; states `'title' | 'garage' | 'aim' | 'run' | 'results' | 'evolve' | 'pause'`.
  - `createUI(root) → {show(screen, data), update(screen, data), focus(id), move(dir), activate() → id | null, hud(data), toast(text, kind)}`. Focusable elements carry `data-nav="row,col"`; `move` picks the nearest in that direction.

- [x] **Step 1:** Screens (each one fits the viewport with no scrolling; use CSS grid and `vh`/`vw` units; panels at the sides keep the 3D car visible):
  - **Title:** "JUNK TO JET" logo text in chunky letters with the Crate Cart spinning, "Press OK to play", and a "Play on your phone" panel with the QR, URL and room code (or the offline note).
  - **Garage:** three upgrade cards in a row (icon, name, level dots, effect line such as "Launch 18 → 19 m/s", price pill or lock or MAX), the Car card turns into a pulsing EVOLVE card at level 4. GO button below, focused by default. Coins top-right, room code and player chips top-left, the "next car" progress strip with a dark silhouette of the next car.
  - **Aim:** power meter on the right (vertical, hatched PERFECT band with a star at the top), "Press OK to pull" then "Press OK to let go!".
  - **Run HUD:** distance (big, top center), speed in km/h, coins with a coin icon, fuel bar (engine cars), driver chip, small best marker. Nothing else.
  - **Results:** distance count-up, breakdown rows (Distance, Pickups, Air), total, NEW BEST banner, "OK: Garage".
  - **Evolve:** the cutscene from section 6, skippable with OK after 1 s, ends in the garage.
  - **Pause:** Resume, Garage.
- [x] **Step 2:** State machine: `title → garage → aim → run → results → garage`; `garage → evolve → garage`; Back in a run → pause. On `visibilitychange` to hidden during a run: go to pause and suspend audio. Save after each run and each purchase. The first time ever in the garage, a one-line tip points at GO.
- [x] **Step 3: Write `tests/e2e/loop.mjs`** (TV view, `seed=7`):
  - Press Enter: title → garage. Press Enter (GO): aim. Press Enter, poll `__jtj.state().meter` and press Enter when it is ≥ 0.92 on the way up: run starts and PERFECT shows. Hold ArrowLeft 0.8 s. Wait for results (max 20 s). Coins > 0 in the save. Enter: garage.
  - With `__jtj.setSave({coins: 100000, ...})`: buy Launcher, Car ×3, then EVOLVE; the tier becomes 1 and the evolve screen appears; skip with Enter; garage shows "Putter".
  - Holding Enter with `repeat: true` keydowns for 1 s in aim only starts the meter and does not fire (Review Focus 1).
  - In a run, dispatch `visibilitychange` (hidden) and then visible: state is `pause`, the car's z did not jump (Review Focus 5).
  - For each viewport 1920×1080, 3840×2160 (`deviceScaleFactor` 1), 390×844 and 844×390 (`isMobile`, `hasTouch`) and 1024×1366: each screen (title, garage, aim, run, results) has no scrolling and no text under 18 px computed size (28 px in TV view at 1080p) (Review Focus 4).
- [x] **Step 4:** Run `polite node round3/tests/e2e/loop.mjs` until it passes; also rerun the smoke test.
- [x] **Step 5:** Commit `round3: game loop and UI`, then push to `main`.

### Task 9: Sound

**Files:**
- Create: `round3/js/audio.js`
- Modify: `round3/js/game.js` (calls)

**Interfaces:**
- Produces: `createAudio() → {unlock(), play(name, opts?), engine(speed01, throttle01), setMuted(b), muted(), suspend(), resume()}`; names `stretch | twang | coin | boost | jump | land | bonk | fanfare | tick | buy | deny | perfect | cheer`. `coin` takes `{streak}` and raises the pitch a semitone per streak step (max 12).

- [x] **Step 1:** Implement section 6's sounds with oscillators, a shared noise buffer and short gain envelopes. Never more than 12 voices at once (drop the oldest). Master gain 0.6.
- [x] **Step 2:** Wire them into the game; mute persists in the save.
- [x] **Step 3:** Rerun `loop.mjs` (no console errors with audio). Listen yourself if you can; otherwise note in STATUS that Nick should listen.
- [x] **Step 4:** Commit `round3: sound`.

### Task 10: Phones as controllers

**Files:**
- Create: `round3/js/roomcode.js`, `round3/js/net.js`, `round3/controller.html`, `round3/css/controller.css`, `round3/js/controller.js`, `round3/tests/roomcode.test.mjs`, `round3/tests/e2e/controller.mjs`
- Modify: `round3/js/game.js`, `round3/js/ui.js` (codes, QR, chips, driver rotation)

**Interfaces:**
- Produces in `roomcode.js`: `ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ'`, `makeCode(rand) → string`, `isCode(s) → boolean` (case-insensitive, trims), `peerId(code) → 'jtj3-' + code.toLowerCase()`, `validMessage(obj) → boolean` (checks `t` and field types per section 8; rejects anything else).
- Produces in `net.js`: `createHost({mode, code, onPlayers, onInput}) → {code, status, send(pid, msg), broadcast(msg), players(), close()}` where `status` is `'connecting' | 'ready' | 'offline'`; `createClient({mode, code, hello, onMessage, onStatus}) → {send(msg), close()}`; `mode` is `'peer'` or `'local'`.

- [x] **Step 1: Write `roomcode.test.mjs`:** codes are 4 chars from the alphabet; `isCode(' bcdf ')` is true, `isCode('BCD1')` and `isCode('ABCD')` are false; `validMessage` accepts each message in section 8 and rejects unknown `t`, `steer` outside {−1,0,1}, names over 10 characters and non-objects.
- [x] **Step 2:** Run, fail, implement, pass.
- [x] **Step 3:** Implement `net.js` and the controller page per section 8, and hook the host into the game (players list, driver rotation, cheer confetti, state pushes when they change, buzz events). The TV feeds phone input through `input.setRemoteSteer`/`pushRemote`.
- [x] **Step 4: Write `tests/e2e/controller.mjs`** with `?net=local`: TV page plus two controller pages in the same browser context. Both join; TV shows two chips; the driver phone's GO starts aim, PULL!/LET GO! launch; steer messages move the car's x; the second phone is driver on the next run; CHEER makes confetti (count fx bursts via the dev hook). Then close the driver's page mid-run while it is sending steer 1: within 700 ms the TV's steer is 0 (Review Focus 2). Controller pages at 390×844 and 844×390 do not scroll.
- [x] **Step 5:** Run `polite node --test round3/tests/roomcode.test.mjs` and `polite node round3/tests/e2e/controller.mjs`. Then a manual check with the real PeerJS cloud: TV page on this machine, controller on a second browser profile, join by code. Note the result in STATUS.
- [x] **Step 6:** Commit `round3: phone controllers`.

### Task 11: PWA

**Files:**
- Create: `round3/manifest.webmanifest`, `round3/sw.js`, `round3/icons/*`, `round3/tools/make-icons.mjs`, `round3/tests/e2e/pwa.mjs`
- Modify: `round3/index.html`, `round3/controller.html`, `round3/js/main.js`

**Interfaces:**
- Produces: service worker registered with `navigator.serviceWorker.register('./sw.js', {scope: './'})`; cache name `'jtj3-' + VERSION`.

- [x] **Step 1:** Icon: an original SVG (a little crate with wheels turning into a jet streak, on `#2A2A44`), rendered to 192, 512 and 180 PNGs by `tools/make-icons.mjs`.
- [x] **Step 2:** Manifest: `name "Junk to Jet"`, `short_name "Junk2Jet"`, `start_url "./"`, `scope "./"`, `display "fullscreen"`, `background_color "#1B1B2F"`, `theme_color "#2A2A44"`, icons with a `maskable` purpose for 512. iPad: `apple-touch-icon`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style black-translucent`.
- [x] **Step 3:** `sw.js`: precache every file of the game (list them; include vendor files) on install; on activate delete only caches whose name starts with `jtj3-` and is not the current one (an older service worker at the repo root may exist; never touch its caches); fetch: cache first for same-origin GETs under the scope, falling back to network; navigation requests fall back to the cached `index.html`. Network requests to the PeerJS server are never cached. The game must also work when its cache is gone (plain network).
- [x] **Step 4: Write `tests/e2e/pwa.mjs`:** load the page, wait for `navigator.serviceWorker.ready`, check the registration scope ends with `/round3/`, set the context offline, reload, and the title screen still appears with no errors (the phone panel shows the offline note).
- [x] **Step 5:** Run it, pass. Commit `round3: PWA`, then push to `main`.

### Task 12: Fun and polish pass

**Files:**
- Modify: whatever the checks below need.

- [x] **Step 1:** Play 15 runs yourself through the dev hook at real speed (or by script with screenshots every second) from a fresh save and check each item below. Fix what fails.
  - Something is affordable after nearly every run for the first 20 runs.
  - The first evolve arrives by run 9 and feels like an event (flash, sound, name).
  - Every juice item in section 6 is present and visible on the TV view.
  - Coin rows are reachable by steering at every tier (grip vs speed); if not, widen the rows' lane spacing or raise grip, and keep the pacing test green.
  - Hitting an obstacle is clearly readable but never frustrating.
  - The BEST gate shows from the second run on.
  - At Skylark speeds (60+ m/s) items are still visible early enough to steer for (fog start, item scale).
- [x] **Step 2:** Rerun all unit tests and e2e scripts. Commit `round3: polish`.

### Task 13: Final check and deploy

- [x] **Step 1:** Run every unit test (`polite node --test round3/tests/`) and every e2e script, one at a time, under `polite`.
- [x] **Step 2:** Check the budget: on the TV view with `?fps=1`, calls ≤ 40, tris ≤ 50k, file sizes per section 9 (`du -sh round3/js round3/css round3/vendor`).
- [x] **Step 3:** Bump `VERSION` (and so the cache name). Push to `main`. Wait for GitHub Pages, then run `smoke.mjs` and `pwa.mjs` with `BASE=https://technickal1.github.io/sonnet-evolve/round3/`.
- [x] **Step 4:** Update STATUS.md: what's done, test results, budgets measured, decisions, known issues, and the **Chromecast check for Nick**: open the URL on the TV with `?tv=1&fps=1`, play 3 runs, read the fps and scale from the overlay.

---

## Out of scope for round 3

Accounts, cloud saves, ads, in-app purchases, leaderboards, music tracks, a Unity version, installing anything on the TV, and any file outside `round3/`.
