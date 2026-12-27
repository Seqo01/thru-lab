# Thru Lab

**Learn. Experiment. Build.**

Understand your first Thru transaction in five minutes. Predict what a C program will do, run the calculation locally, then compare the bytes with a real Betanet transaction. No account, wallet or local blockchain setup is required.

![Thru Lab home page with the learning path](docs/screenshots/release/home.png)

## Start exploring

| Area | What to try | Source of the result |
| --- | --- | --- |
| Learn | Follow six lessons on accounts, ThruVM, permissions, state proofs, resources and transactions. Investigate a failed initialization in the bonus case study. | Archived receipts, local calculations and labeled teaching models |
| Challenges | Solve twelve exercises with hints and retries. Lesson completion and correct answers are tracked separately. | Browser-local progress |
| Playground | Try Initialize, Add, Subtract, Multiply and Reset. Change the Add calculation and compare the two outputs. | Precompiled WASM or locally compiled C |
| Replay | Step through the eight transactions, compare state and events, inspect fees and follow Thru Scan links. | Saved Betanet records and a portable WASM cross-check |
| Live | Browse recent activity or look up a transaction by signature. | Public, read-only Betanet RPC |
| Token Transfer | Move tokens between two example accounts in a 3D scene. | [Educational simulation](docs/thru-lab.md) with illustrative timing and balances |

[Replay](docs/screenshots/release/replay.png) · [Live](docs/screenshots/release/live.png) · [Mobile](docs/screenshots/release/mobile.png) · [Mobile editor](docs/screenshots/release/mobile-editor.png)

## Getting started

Use Node.js 24.x and npm. From the repository root run

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. Select **Start learning**. For the code exercise, open **Playground → Edit C → Try double input → Run**. Use a modern browser with WebAssembly, module Workers and Web Crypto on localhost or HTTPS. The 3D transfer experiment needs WebGL 2.

No user environment variables, paid API, Thru CLI or backend are required for the web app. Never put credentials in Vite variables. The production site serves static files. See the [release guide](docs/release.md) for hosting, review and verification.

## Browser C compiler

![Editor comparing the original result of 12 with the edited result of 15](docs/screenshots/release/editor.png)

Replay step six starts after Reset, with value **9**, counter **4** and input **3**. The original Add produces **12**. Doubling the input produces **15**. Both increment the counter to **5**. **Reset** restores the original statement. Try removing an operand to inspect a real compiler diagnostic.

The editor accepts a small C fragment inside the existing Add branch. The outer overflow guard stays fixed. New calculations may need additional checks. Pressing **Run** fetches the pinned [XCC/WCC compiler](experiments/browser-c/README.md) on demand, compiles both versions and runs them in the browser. The original is checked against the reference engine and all eight archived transitions. The edit is a local experiment. No code is executed from a shared URL.

The portable engine models arithmetic and serialized state. It cannot execute arbitrary Thru programs, issue syscalls, verify ledger proofs, measure network fees or emulate the full ThruVM. Event comparisons reconstruct the expected payload from the local result.

## Verified Betanet example

Thru Betanet, chain ID 2. The original program was deployed under the name Thru Trace.

- Program `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V`
- ABI `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5`

| Thru Scan | Slot | Result | Counter | Consumed CU | Raw fee |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Initialize(9)](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet) | 12478415 | 9 | 0 | 38517 | 0 |
| [Add(1)](https://scan.thru.org/tx/ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u?network=betanet) | 13859129 | 10 | 1 | 37559 | 0 |
| [Multiply(20)](https://scan.thru.org/tx/ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q?network=betanet) | 13859222 | 200 | 2 | 37525 | 0 |
| [Subtract(29)](https://scan.thru.org/tx/tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH?network=betanet) | 13859269 | 171 | 3 | 37527 | 0 |
| [Reset](https://scan.thru.org/tx/tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T?network=betanet) | 13859314 | 9 | 4 | 37443 | 0 |
| [Add(3)](https://scan.thru.org/tx/ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5?network=betanet) | 13859363 | 12 | 5 | 37529 | 0 |
| [Multiply(5)](https://scan.thru.org/tx/tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x?network=betanet) | 13859435 | 60 | 6 | 37525 | 0 |
| [Add(17)](https://scan.thru.org/tx/tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J?network=betanet) | 13859516 | 77 | 7 | 37529 | 0 |

These finalized records consumed **301,154 CU** in total. The recorded fees apply only to this sample. Replay works from the [saved data](src/replay/records.json) even when the public RPC or explorer cannot serve historical records. See the [integration report](docs/betanet-results.md) for signature and event evidence. The [earlier failed attempt](docs/initialize-failure.md) is separate. Proof age is a plausible explanation for that failure. The exact failing syscall was never confirmed.

## Architecture

- React, TypeScript and Vite serve a static application. [Curriculum and routing](src/lab) drive lessons and challenges. Progress stays in the current browser and can be lost if site data is cleared.
- [Program](program/trace) contains the portable C engine and the network adapter. [Replay](src/replay) ships the prebuilt module and fixtures. The build reads the portable sources and pinned compiler headers directly.
- [Editor](src/compiler) loads the shared [compiler and execution Workers](experiments/browser-c) on demand. The standard Playground remains available without downloading WCC.
- [Live](src/trace) uses the Thru SDK protocol definitions and Connect gRPC-Web. Public reads go directly to `https://rpc.betanet.thru.org`. Each tab shares in-flight reads, caches recent results and spaces requests. The list polls every 30 seconds while visible. Transient quota errors trigger backoff. Availability depends on the [public RPC limits](https://thru.org/docs/api-ref/rate-limits/).

## Local development and checks

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

The build type-checks the app and writes `dist/`. For optional browser checks leave preview running and use another terminal. The following installs the browser harness outside the project on Linux.

```sh
QA="$(mktemp -d)"
npm install --prefix "$QA" --no-save playwright-core@1.56.1
export PLAYWRIGHT_MODULE="$QA/node_modules/playwright-core/index.mjs"
export PLAYWRIGHT_BROWSERS_PATH="$QA/browsers"
node "$QA/node_modules/playwright-core/cli.js" install firefox chromium
node scripts/browser-check.mjs
node scripts/browser-check.mjs --chromium
```

Keep the browser sandbox enabled. Add `--live` for an optional real public read or `--screenshots` to refresh the release captures. The default harness tests quota handling with simulated failures.

Optional engine checks require Make and a C17 compiler. WASM builds additionally need Clang, LLD and wasm32 compiler builtins. The WASI suite needs a WASI sysroot.

```sh
make -C program -f host.mk test
make -C program -f host.mk wasm wasi
cmp program/build/trace.wasm src/replay/trace.wasm
```

An exact binary comparison depends on matching the original toolchain. For the separate offline SDK suite, configure the [v0.5.7 toolchain](docs/development-environment.md) first. The binary check builds the pinned RISC-V image locally before the artifact tests read it.

```sh
make -C program -f GNUmakefile check-binary
make -C program -f adapter.mk adapter
node --test program/tests/abi.test.mjs program/betanet/*.test.mjs
```

## Security and privacy

Compilation and execution use separate disposable Workers, input and diagnostic limits, a compiler integrity check, a module allowlist and timeouts. Generated modules receive one 64 KiB page and no host imports. Limits on guest memory do not cover browser overhead. Live sends public queries to the network operator, which can see the visitor’s IP. Never paste secrets. Historical command-line deployment tools under `program/betanet` are outside the web app and are unnecessary for learning. Read the [security policy](SECURITY.md).

## Contributing and licensing

Reproduce the issue, keep changes focused and run the relevant checks. Follow the [contribution guide](CONTRIBUTING.md). Preserve the [third-party notices](THIRD_PARTY_NOTICES.md).

Thru Lab’s original code is distributed under the [MIT License](LICENSE). Copyright (c) 2026 Seqo01.

Thru Lab is an independent community learning project. It is unaffiliated with the Thru team and does not represent official Thru documentation or support. Consult the [official documentation](https://thru.org/docs/) for protocol guidance.
