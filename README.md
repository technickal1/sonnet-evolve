# Sonnet Evolve

A family-friendly, properly 3D slingshot car-evolution game. Pull the sling, fire your car down the
road, coast and steer, grab coins, hit boost pads, dodge hay bales, and drive through **evolve gates**
to turn your Rusty Roller into a Nova Rocket. Spend coins on Launcher, Car and Coins upgrades.

Original name, cars, art and UI. Inspired by the "car evolve" genre, copies nothing from it.

**Play:** https://technickal1.github.io/sonnet-evolve/

## Controls

| | Menus | Aim | Drive |
|---|---|---|---|
| TV remote or keyboard | Left/Right choose, OK confirms | Hold OK, release to launch, Up/Down loft | Left/Right steer, Back pauses |
| Touch | Tap | Press and hold, drag up/down for loft | Touch left or right half |
| Gamepad | D-pad + A | Hold A | D-pad or stick |
| Phone as remote | Open `controller.html` on the phone and type the 4 letter code shown on the big screen | | |

URL options: `?fps` shows an fps and draw call overlay (or press F), `?tv` forces TV mode, `?q=low` starts at reduced resolution.

## Tech

Plain ES modules, no build step. Three.js r170 and PeerJS are vendored in `vendor/`.
`js/sim.js` holds pure game rules and physics and can be run in node. See `PLAN.md`, `STATUS.md`, `CONTEXT-LOG.md`.
