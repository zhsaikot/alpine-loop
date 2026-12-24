# alpine-loop

Explore a lakeside village, cycle up the hills and stop for tea in this 3D browser game. The game uses Three.js and supports keyboard and touch controls.

## Play

Download the repository and open `game/index.html` in a WebGL-enabled browser. The bundled game works offline. Free-form conversations with villagers require the optional local server and model.

| Key | Action |
| --- | --- |
| W / ↑ | Pedal or walk forward |
| S / ↓ | Brake or walk backwards |
| A / D or ← / → | Turn and leave the road |
| G | Return to the road while cycling |
| B | Dismount or return to the bicycle |
| F | Sit or stand while on foot |
| 1 / 2 / R | Order tea, coffee or take another sip at a café |
| E | Talk to a nearby guide |
| C / P | Change camera or pause |

## Build and test

Use Node.js 24, npm and Bash. Run from the repository root.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm start
```

Open http://localhost:3000. The build bundles the game into one HTML file. The physics tests cover slopes, steering, braking, a full road loop, the shoreline and the summit. Browser checks use Playwright with Chromium at `/usr/bin/chromium`. Run `node playcheck.cjs` with the server running.

## Optional AI dialogue

With Python 3.11+ and curl installed, run `python3 fetch.py` before starting the server. This downloads the [Qwen3.5 4B Q4_K_M model](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF) into `scratch/local.gguf` and verifies its SHA-256 checksum. Allow about 2.75 GB of disk space for the weights. Chat runs on the CPU using a prebuilt node-llama-cpp binary. Without a compatible binary or model the rest of the game still runs.

The server listens on all interfaces. Use it on a trusted network. Chat accepts one request at a time and has no authentication.

## Phase 1

[Play on GitHub Pages](https://zhsaikot.github.io/alpine-loop/) or open the bundled HTML locally. The static and offline builds provide branching Bengali conversations without network requests. The local server advertises arbitrary questions separately when its model is ready.

- Start Journey opens the ride. Continue Journey resumes at the last bicycle position, stationary, including when you saved on foot. Progress stores distance, heading, camera, daylight, discoveries and preferences in local storage on this browser. Private sessions and file URLs can restrict storage. The game warns if saving fails. Restart ride asks before clearing progress and retains preferences.
- C cycles Follow, Side, Wide and Handlebar. Settings controls camera response, reduced motion, quality, auto-pedal and the three opt-in sound layers. Braking stops auto-pedal until you pedal again.
- H or the frame button freezes a HUD-free photo. Use your device's screenshot control and tap the scene or press H to return. Leaving the game pauses the ride.
- Low cuts shadow maps and the view distance. Medium uses a 1024 px shadow map. High uses 2048 px shadows and reduced-rate planar reflections when close to the lake and the render budget permits. Resolution adjusts from measured frame intervals.
- The lighting moves between daylight and sunset. [Audio sources](audio/README.md) are CC0. Terrain, scenery, characters, bicycle and shaders are procedural.

### Verification

Run the static build on localhost for the Playwright checks. Use a separate terminal for the server.

```sh
python3 -m http.server 3010 --bind 127.0.0.1 --directory game
```

```sh
npm run browser
node playcheck.cjs
node free-test.cjs
node cafe-test.cjs
npm run route
node timings.cjs
```

The route check holds auto-pedal through all six landmarks and a return to Lake Village. The off-road check seeds a saved starting direction toward the lake. Both use the production HTML and real animation frames. The timing check samples 24 consecutive frame intervals after warm-up at each viewport. The browser checks use Chromium with SwiftShader in headless mode. For optional model-backed chat run `GAME_URL=http://localhost:3000/ node conversation.cjs` after the server reports chat ready.

Only the tested standalone `game/index.html` and a `.nojekyll` file are published at the root of the `gh-pages` branch. Changes to `main` do not automatically deploy.
