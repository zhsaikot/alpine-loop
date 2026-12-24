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
