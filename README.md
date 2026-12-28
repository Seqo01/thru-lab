# Thru Lab

**Learn. Experiment. Build.**

[Live demo](https://thru-lab.vercel.app/) · [Thru Docs](https://thru.org/docs/) · [Thru GitHub](https://github.com/Unto-Labs/thru) · [Thru Scan](https://scan.thru.org/)

Predict how a C program changes an account, run it in your browser and compare the result with a real Thru Betanet transaction. No wallet, registration or local toolchain required.

Thru Lab is an **independent community project**. It is not affiliated with or endorsed by the Thru team.

[![Thru Lab homepage showing the program, ThruVM and account layers above the three steps of the introductory lesson](docs/screenshots/release/home.png)](https://thru-lab.vercel.app/)

## Try it in five minutes

1. Start [Your first transaction](https://thru-lab.vercel.app/learn/first-transaction). Predict what happens when the program adds 3 to an account holding 9.
2. Open [Replay step 6](https://thru-lab.vercel.app/replay?step=6). Compare the saved account and event bytes with the local WebAssembly calculation.
3. In [Edit C](https://thru-lab.vercel.app/playground?mode=edit), choose **Try double input** and **Run**. The original returns **12** and your edit returns **15**. Both advance the counter from 4 to 5. Only the original has a matching Betanet record.

| Explore | What you can do |
| --- | --- |
| [Learn](https://thru-lab.vercel.app/learn) | Work through six lessons on ThruVM, accounts, permissions, proofs, resources and transactions. Investigate a [failed initialization](https://thru-lab.vercel.app/learn/when-transactions-fail). |
| [Challenges](https://thru-lab.vercel.app/challenges) | Solve 12 exercises with hints and retries. Your browser saves correct answers separately from lesson completion. |
| [Playground](https://thru-lab.vercel.app/playground) | Run five operations in WASM or edit the Add calculation in C. The [token transfer exercise](https://thru-lab.vercel.app/lab) uses simulated balances. |
| [Replay](https://thru-lab.vercel.app/replay) | Inspect eight archived transactions, including fees, resource usage and state changes. |
| [Live](https://thru-lab.vercel.app/live) | Browse recent Betanet activity or look up a signature through the public read-only RPC. |

<details>
<summary>Screenshots and launch artwork</summary>

[Mobile homepage](docs/screenshots/release/mobile.png) · [C editor](docs/screenshots/release/editor.png) · [Mobile editor](docs/screenshots/release/mobile-editor.png) · [Replay](docs/screenshots/release/replay.png) · [Live](docs/screenshots/release/live.png)

![Thru Lab launch cover with the three layers of a transaction](docs/screenshots/release/launch.png)

</details>

## Local development and checks

Use **Node.js 24.x** and npm. From the repository root, run

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the URL printed by Vite. The web app needs no environment variables or API keys. Use a browser with WebAssembly, module Workers and Web Crypto. The 3D transfer exercise also requires WebGL 2.

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

The build type-checks the app and writes static files to `dist/`. See the [release checklist](docs/release.md) for hosting and verification.

<details>
<summary>Optional browser, native C, WASM and SDK tests</summary>

For optional browser checks leave preview running and use another terminal. The following installs the browser harness outside the project on Linux.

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

</details>

## Verified Betanet transactions

The [C program](program/trace/program.c) was deployed as **Thru Trace** on Thru Betanet (chain ID 2).

- Program address `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V`
- [ABI](program/trace.abi.yaml) address `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5`

All eight finalized transactions matched the local engine’s state and reconstructed event bytes. The total was **301,154 CU**. The fees below apply only to these transactions.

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

[Saved records](src/replay/records.json) · [Integration report](docs/betanet-results.md) · [Earlier failed attempt](docs/initialize-failure.md)

## How it works

- **Web app** — React, TypeScript and Vite power the [curriculum](src/lab). Progress stays in browser storage. Clearing site data resets it.
- **Local execution** — [Replay](src/replay) runs a portable C engine compiled to WASM. It models arithmetic and serialization. It cannot emulate the full ThruVM, verify state proofs or measure network fees.
- **Browser compiler** — [Edit C](src/compiler) loads [XCC/WCC](experiments/browser-c/README.md) on demand. It accepts a small fragment inside Add. Separate disposable Workers compile and execute the code with timeouts, input limits and module validation. The generated module has one 64 KiB memory page and no host imports.
- **Network access** — [Live](src/trace) uses Thru SDK definitions and Connect gRPC-Web. The public RPC can see your IP and enforce [rate limits](https://thru.org/docs/api-ref/rate-limits/). Replay works from saved records. The web app never signs or broadcasts transactions.

## Thru ecosystem

Thru Lab uses the [Thru SDK](https://github.com/Unto-Labs/thru) and real Betanet data. Explore [Thru Network](https://thru.org/), follow the [official documentation](https://thru.org/docs/) or inspect transactions on [Thru Scan](https://scan.thru.org/).

## Contributing and licensing

Read the [contribution guide](CONTRIBUTING.md) and [security policy](SECURITY.md). Never paste secrets into the editor or commit credentials. The historical deployment tools in `program/betanet` are separate from the web app.

Copyright (c) 2026 Seqo01. Original code is available under the [MIT License](LICENSE). [Third-party notices](THIRD_PARTY_NOTICES.md) apply to bundled dependencies.
