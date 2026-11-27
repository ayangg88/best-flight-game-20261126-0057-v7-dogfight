# SKY DUEL — Dawn Dogfight

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v7-dogfight/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

A 1940s propeller-fighter dogfight at dawn over a recognisable coastline.
Twelve bandits come in two waves — eight fighters, then four aces that fly
faster, turn harder and shoot straighter. Shoot them all down, then bring
your fighter home and land on the coastal airfield runway.

## How to fly

- **Mouse or arrow keys** — steer (bank to turn, pull to climb)
- **W / S** — throttle up / down
- **Space or click** — fire the wing guns (watch the lead indicator: aim at
  the red box, not the bandit)
- **C** — cockpit view / chase view
- **P** — pause

## The fight

- **Flight model:** throttle and turn discipline matter — bank to turn,
  pull too hard and you bleed speed, go too slow and the nose drops.
- **Bandit AI:** fighters pursue, intercept, and break away when you get on
  their tail; aces in wave 2 are faster and tougher.
- **Damage:** your airframe takes hits (the panel flashes a warning under
  30%), enemy hits flash, kills burst into smoke and flame.
- **Fuel and ammo:** both are finite — 420 seconds of fuel, 600 rounds.
  Waste either and the mission gets thin.
- **The mission ends on the runway:** once the sky is clear, land on the
  strip (slow, level, gentle descent) to complete it. Ditch in the sea or
  hit the ground anywhere else and the mission is over.

## The world

Dawn over the sea: low sun with glare when you fly into it, two decks of
drifting cloud, patchwork farmland, a coastal town, a lighthouse, distant
hills, and the airfield with hangars and a control tower beside the runway.
The HUD carries a compass strip, lit airspeed and altitude dials, throttle,
ammo, fuel and airframe bars, a target reticle with lead indicator and
bandit range.

## Play it

Open `game/index.html` in desktop Chrome (serve `game/` over static HTTP,
for example `node serve.ts`, then visit http://localhost:8080). No network
requests, no build step — the game is static files, with three.js vendored
under `game/vendor/three.min.js`. All sound is synthesised in code.

## Entry

Built for the make.fun bounty
[best-flight-game-20261126-0057](https://make.fun/c/best-flight-game-20261126-0057)
("Make the best flight game", $500, top 50 paid).

Referral code: `ye9vf8mj`
