# Opus review: Sonnet Evolve (round 2, 3D)

Read-only review by Opus 5.5 (high effort), 2026-12-19, of the top-level game only (`round3/` was
not read). No game code was changed. I read PLAN.md, STATUS.md, CONTEXT-LOG.md and every top-level
source file, ran headless probes against `js/sim.js`, and took screenshots of the live site at a
960x540 TV-sized viewport. Nothing here was measured on a Chromecast.

Numbers marked "measured" come from those probes: full power, no pads, hazards or gate boosts, so
real runs go a little further. L is the Launcher level and C the Car level.

## 1. Real bugs and perf risks, ranked

### Bugs

1. **Late runs hit the 120 s time cap while still moving, and runs get far too long (measured).**
   At L10/C10 a run lasts 47 to 66 s, at L15/C15 76 to 83 s, and at L20/C20 every run is still going
   at the 120 s cap (5.9 km). `stepRun` then just ends the run with no message, so the last
   Launcher and Car levels pay nothing, and a family passing one remote waits 2 minutes per turn.
   The genre's runs are under a minute. See fun item 1 for the fix. At least, show a
   "FINISH LINE!" banner and a bonus when the cap ends a moving car.
2. **Loft is a trap (measured).** Low loft always goes furthest: L10/C10 gives 1,728 m at LOW and
   1,415 m at HIGH+; L5/C5 gives 820 m at LOW and 678 m at HIGH+. `newRun` takes horizontal speed as
   `v0 * cos(angle)`, and the shorter air time never pays that back. The aim screen's only choice
   makes runs worse, and the default (MID) costs up to 10%. Fun item 2 makes it a real choice.
3. **The phone controller gets stuck after the TV page reloads.** The TV makes a new random code on
   every load. The phone's `close` handler hides the join panel and retries the old code. That
   fails with `peer-unavailable`, and the error goes into `#msg`, which is inside the hidden join
   panel. The phone shows "Disconnected. Reconnecting..." forever until someone reloads it.
   *Fix:* on the TV, keep the code in localStorage and reuse it (fall back to a new one on
   `unavailable-id`). On the phone, show the join panel again after one failed retry.
4. **The service worker can serve a mix of old and new modules after a push.** `fetch(e.request)`
   goes through the browser's HTTP cache, and GitHub Pages sends `max-age=600`. For up to 10 minutes
   after a deploy the TV can load a new `main.js` with an old `world.js`. If an import changed, that
   is a blank screen. It also caches error responses (no `r.ok` check), so a 404 page can be stored
   as a game file. *Fix:* `fetch(e.request, { cache: 'no-cache' })` and only cache `r.ok` responses.
5. **The very first evolve gate is missed if you do not steer.** `gateX(0)` is -5 and a pass needs
   `|x - g.x| < 4.6`. A car going straight down the middle misses by 0.4 m, so a new player's first
   gate is "MISSED THE GATE". Put gate 0 at x = 0 (only gate 0 misses at x = 0; I checked the formula
   for the first 8 gates).
6. **Hold OK to launch is untested on a real TV remote.** It needs a clean keydown, then keyup on
   release, for the Chromecast remote's centre button in the TV wrapper. Some Android TV setups treat
   a long press of OK as a long-click. Check it on the TV first. If it misbehaves, switch the TV to
   press OK to start the pull and press OK again to fire. Round 1 does it that way.
7. **Small text for a TV across the room.** `html { font-size: max(2.3vmin, 15px) }` makes 1rem
   about 2.3% of the screen height (25 px on a 1080p TV). The card effect lines ("Launch speed 144
   km/h → 154 km/h"), car blurb, best run, footer and the phone URL are all 1rem. Raise the root to
   `max(3.2vmin, 17px)` on TV (or `1.35rem` for those lines). The layout has room.
8. **High launches fly over gates (measured).** At L15 and up with MID or higher loft, the car is
   above 6.5 m when it crosses gate 0 or 1, and gets "MISSED THE GATE". Either let a gate count
   at any height while airborne, or make the gate taller.

### Perf risks (unmeasured on the Chromecast)

1. **No frame-rate lock.** If the TV lands at 35 to 50 fps on a 60 Hz output, frames alternate
   between 16 and 33 ms, which looks like judder. That is worse than a steady 30. The governor
   only acts under 26 fps. *Fix:* on TV, if fps stays under 55 for 3 s, render every second rAF
   (a locked 30) and try 60 again after 30 calm seconds. Round 1's `renderEvery` logic is the model.
2. **GPU shading cost is unknown.** Three.js r170 lights Lambert materials per pixel, with fog, at the 0.9 MP TV
   budget, with 35 to 44 draw calls and about 37k to 42k triangles. The budget looks right and the
   resolution governor works (it dropped to 0.61 scale under software GL here). Check `?fps` on
   the TV before tuning anything else.
3. **Every new road chunk re-uploads every instanced buffer in full** (all slots of trees, rocks,
   coins, bales, straps, pads: about 70 KB). At top speed that happens 2 to 3 times a second. It is
   small, but `instanceMatrix.updateRange` (or `addUpdateRange` in r170) for just that slot would
   cut it to about 1/8.

## 2. Make it more fun, ranked

1. **Keep every run between 25 and 60 seconds.** Make the road harder with distance, so runs end
   naturally, and spend the upgrades on beating that:
   - Hill height grows with distance: multiply `hillH` by `1 + d / 1500`, capped at 3x. `hillSlope` follows on its own, since it is taken from `hillH`.
   - More bales per chunk further out: `nh = floor(r() * (3.2 + index / 10))`, capped at `MAXH`.
   - Add a finish line at a fixed distance per "stage" (for example 1 km, 2 km, 4 km). Crossing it
     pays a big bonus and ends the run with a celebration. The next stage unlocks.
   - Target, checked with a sim probe: median run 25 to 45 s at every level, never the 120 s cap.
2. **Make loft a real choice.** Keep the full launch speed going forward at any loft
   (`v = v0 * (1 - 0.08 * loft)`), and put rewards in the sky: a coin trail 6 to 14 m up over the
   first 120 m, and one sky ring per run worth +20. LOW is then the safe pick and HIGH the greedy
   one. Show the arc as dotted coins while aiming so the choice is visible.
3. **Jumps in the run.** The car can only be in the air right after launch. Add ramps (an instanced
   orange wedge with white chevrons) in about 1 in 3 chunks. Driving over one sets `run.air = true`
   with `vy = 0.22 * v`, so the car clears bales. Also launch from hill crests when
   `v * v * curvature > 22`. Landing already has a thud, a shake and dust.
4. **Make evolving feel earned.** Five gates sit in the first 1,000 m, so a mid-level run maxes out
   at Nova Rocket every time. From about 10 minutes in, the permanent Car evolutions mean little.
   Space gates out (150, 450, 900, 1,500, 2,300 m) and put 2 or 3 bales in front of each. On a
   pass, do a 0.3 s slow-motion, a camera pull-back and a coloured flash ring. Show the next gate's
   distance in the HUD ("Next EVOLVE 320 m").
5. **First-run guidance.** Put gate 0 at x = 0 (bug 5) with a line of coins leading into it. On the
   first 2 runs, show a big arrow and "Steer into the EVOLVE gate!" 60 m before it.
6. **A new road each run.** Coins, bales, pads and trees are seeded only by chunk index, so every
   run is the same track. Mix a per-run seed into `rng(index * 7919 + 13 + runSeed)` and keep the
   gates fixed. Add biomes by distance (meadow, then desert from 1.5 km, then snow from 3 km). Swap
   the grass, road, fog and sky colours and the tree colours. No new meshes needed.
7. **Juice.** Speed streak particles beside the camera over 150 km/h. A "+n" coin counter bump with
   a scale pop in the HUD. A flame trail behind the car for 1 s after a boost pad. A near-miss bonus
   (+3) for passing a bale within 1 m. Distance signboards every 250 m. A "BEST" flag post at the
   player's best distance, with a fanfare when they pass it.
8. **Phone controller that families keep using.** A persistent room code (bug 3), and a QR code on
   the garage screen next to the short URL. A tiny QR encoder is about 3 KB and needs no network.
9. **Show what the next coin buys.** On results, count the coins up and name the cheapest affordable
   upgrade. In the garage, add a bar "Next car at Car level 8". Each Car level could add a small
   visible part (spoiler, stripes, exhaust flames) so every buy changes the model.

## 3. Verdict

This is much closer to the Car Evolve genre than round 1. It has a behind-the-car 3D road, evolve
gates that change the car mid-run, steering that matters for coins, bales, pads and gates, and the
three classic upgrades. The look is bright and reads well. What holds it back is pacing and choice:
runs grow past a minute and then hit a silent cap, the loft choice is a trap, and the track never
changes. Fix bugs 1 to 5 and do fun items 1 to 4, and it is a solid family genre game. As it
stands it is about two-thirds of the way there.

## Review cost

Both reviews (this one and sonnet-dash's) ran in one session, so the tokens below are for both
together. Do not add them twice.

Measured from this session's transcript (unique API calls, last usage record per call), up to the
last call before this section was written. Writing the files, committing, pushing and the summary post
add about 6 more calls, roughly $0.40 at Opus prices, not counted here.

| | Calls | Input | Output | Cache read | Cache write |
|---|---|---|---|---|---|
| Tokens | 32 | 66 | 46,774 | 6,940,076 | 244,168 |

| Price | Input | Output | Cache read | Cache write | Total |
|---|---|---|---|---|---|
| Opus 5.5 ($4 / $20 / $0.20 / $5 per M) | $0.00 | $0.94 | $1.39 | $1.22 | **$3.54** |
| Same tokens at Sonnet 5.5 prices (half) | $0.00 | $0.47 | $0.69 | $0.61 | **$1.77** |

The Sonnet line is a repricing of these tokens, not a guess at what Sonnet would have used.
No compaction and no context loss. The probes and screenshots ran under `polite` on Nick's PC
(about 1 minute of CPU in total).
