# Token Transfer experiment

The Token Transfer page in [Thru Lab](../README.md) is a 3D playground for exploring blockchain concepts in the context of [Thru](https://thru.org). This experiment follows a simulated token transfer between Alice and Bob.

![Token Transfer running in Chrome with two floating accounts and a cube moving through three chrome rings](token-transfer.png)

The four stages, token precision, timing and account balances are teaching choices. They do not describe the exact Thru protocol or represent live network data. This simulation runs in the browser without a wallet, backend, database or blockchain connection.

## Run locally

Use Node.js 24.x, npm and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite with `/lab` appended. All geometry, lighting and animation are generated locally. Inter is bundled through Fontsource.

## Try the experiment

Alice starts with 1,250 THRU and Bob with 500 THRU. Run the default 100 THRU transfer and watch the balances change to 1,150 and 600. Replay it to inspect the animation. Swap direction and run again to return both accounts to their initial balances.

| Stage | Start at 1× | Visual cue |
| --- | ---: | --- |
| Prepare | 0.00 s | The cube forms at the sender. |
| Authorize | 1.60 s | The sender pulses to illustrate approval. |
| Transfer | 3.20 s | The cube follows the arc and activates the rings. |
| Complete | 7.04 s | The receiver lights up. Playback ends at 8.00 s. |

- Drag to orbit. Use the mouse wheel, pinch or the zoom buttons to change distance. Reset restores the original composition.
- Play or pause, change speed, drag the timeline or select a stage. Seeking pauses playback and leaves balances untouched.
- **Run Simulation** starts a fresh transfer. A valid transfer updates balances once when playback reaches the end. Playing a settled transfer again preserves those balances.
- Editing the amount or changing either account clears the current playback. Reloading resets all local state.

## Architecture

| Module | Responsibility |
| --- | --- |
| [Simulation](../src/simulation/transfer.ts) | Pure reducer, fixed-precision amounts, validation, stage boundaries, settlement and animation progress |
| [Application](../src/App.tsx) | Playback clock, fullscreen behavior and coordination between controls and the scene |
| [Controls](../src/ui/Controls.tsx) | Account selectors, validation feedback, documentation and transport |
| [Scene](../src/scene/Scene.tsx) | React Three Fiber canvas, Drei camera controls, projected labels and adaptive rendering |
| [Studio](../src/scene/Studio.tsx) | Procedural HDR environment, floor grid, reflections and light scatter |
| [Platform](../src/scene/Platform.tsx) | Beveled glass plates, machined details and arrival lights |
| [Transfer](../src/scene/Transfer.tsx) | Turned rings, Bézier path, energy shader, particles and transfer cube |

Amounts are stored in integer hundredths. The simulation consumes elapsed milliseconds and user actions. The renderer reads progress and never writes to the ledger. A settled run keeps its settlement flag through seeks and replays.

The 3D scene loads separately from the controls. Static platform parts share geometry by material. Under sustained frame pressure the renderer lowers pixel density, disables multisampling and omits the planar reflection pass. Bloom and ACES filmic tone mapping remain active.

Future experiments can supply their own state model and scene. A future Betanet adapter should handle network I/O separately from the local reducer. Token creation, passkeys, multicall, program deployment and Betanet are outside this release.

## Verification

| Command | Purpose |
| --- | --- |
| `npm test` | Run the deterministic [simulation tests](../tests/transfer.test.ts) with Node's test runner |
| `npm run typecheck` | Check the app, tests and Vite configuration |
| `npm run build` | Type-check and produce a production build in `dist/` |
| `npm run preview` | Serve that build locally |

For visual changes, check the initial view and a paused transfer at desktop and mobile widths. Verify that labels follow the geometry during orbit, the camera resets, and replaying a full-balance transfer leaves the sender at zero.
