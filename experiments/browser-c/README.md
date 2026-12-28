# Thru Lab · Browser C experiment 4D.1

This is the standalone Phase 4D.1 experiment. The [v1.0 Playground](../../README.md) now shares its compiler, limits and execution Workers. Measurements below refer to the prototype. WCC passed the portable engine tests, so Clang/LLD was unnecessary.

## Try it

From the repository root with Node 24, run `node experiments/browser-c/serve.mjs` and open [the local page](http://127.0.0.1:4194/). Restart after changing source files. The server snapshots an explicit asset list at startup. It strips TypeScript annotations from the existing JS reference adapter, serves fixed GET responses on loopback and accepts no C source or compilation requests.

Click **Compile & run**. The page fetches the compiler on demand. Each click compiles the original portable [engine](../../program/trace/engine.c) and the edited variant in the browser. The locked Add guard remains in both versions. Only the assignment is replaced with the user's statements. Starting from recorded step 6 with value 9, counter 4 and operand 3, the original yields 12 and the checked double-input example yields 15. Both reach counter 5. Try `next = s->value + 3 * n;` to get 18 for this input. Try **Syntax error**, **Loop timeout** and **Restore original**.

## Evidence and interpretation

[Firefox results and raw samples](evidence/firefox/report.json) · [Comparison](evidence/firefox/compare.png) · [Records](evidence/firefox/records.png) · [Diagnostic](evidence/firefox/diagnostic.png) · [Timeout](evidence/firefox/timeout.png) · [Mobile layout](evidence/firefox/mobile.png)

Benchmarks ran on Ubuntu x86-64 with Firefox 142.0.1 in Playwright 1.56.1 under Xvfb. One initial load and nine reloads in one context. Only the compiler asset had a one-hour browser cache. A local Brotli response excludes internet latency. Individual times vary. The median column uses the nine warm samples.

| Measurement | First | Median after reload |
| --- | ---: | ---: |
| WCC asset only, browser Resource Timing | 15 ms | 4 ms |
| Source, compiler, reference and records ready | 36 ms | 17 ms |
| Original compile inside worker | 22 ms | 16 ms |
| Original compile including worker startup and messages | 58 ms | 42 ms |
| Edited compile inside worker | 36 ms | 15 ms |
| Edited execution worker round trip | 53 ms | 28 ms |
| 10,000 original calls including JS input, checks and decoding | 15 ms | 14 ms |
| Full benchmark with both builds, comparisons and timed batch | 276 ms | 185 ms |

WCC was 348,977 bytes raw and 102,741 bytes Brotli encoded. The first transfer including browser-reported overhead was 103,041 bytes. Nine reloads transferred zero bytes for WCC. The six compiler-related files in the report total 106,509 bytes when compressed individually. Headers are actually served together with Trace sources. A single call rounded to 0 ms, so use the batch for throughput. Both the verifier and the app use disposable workers. Only the verifier runs the timed batch.

WCC's exported linear memory ended at 320 KiB and the generated program used one fixed 64 KiB page. These figures exclude JS, JIT, process overhead and reserved virtual address space. Hardware mobile performance and peak browser RSS remain unmeasured. The 390 px screenshot uses desktop Firefox. Chromium Headless Shell 141.0.7390.37 (Playwright 1194) stopped at startup with “No usable sandbox” under Ubuntu. No Chromium timing or compatibility claim. Keep the sandbox enabled when retesting.

### Compatibility boundary

- 220 calls mirror the [WASM smoke test](../../program/tests/wasm.mjs) and two additional invalid states use an independent BigInt model and [existing WASM](../../src/replay/trace.wasm). Three invalid lengths exercise the WCC output directly. Checks cover all five operations, u64 limits, multiplication, rollover prevention, error codes, unchanged bytes on error and 25-byte little-endian encoding at offsets 0, 1, 9 and 17.
- The original WCC output and existing WASM each pass [the Replay comparator](../../src/replay/engine.ts) on all [eight records](../../src/replay/records.json). The last state is 77 with counter 7. Event bytes are reconstructed locally. Edited variants receive no Betanet verification. The test covers the serialized ABI, with guard bytes on each side of the buffer. Native struct padding, RISC-V entry points, syscalls, proof validation, execution costs and full ThruVM behavior are outside scope.
- Restricted C still permits undefined behavior, invalid calculations and deliberate traps. Results of arbitrary edits are untrusted. A successful build alone establishes no semantic correctness.

### Isolation

A fresh compiler worker checks the pinned compiler SHA-256 before instantiation. It supplies a minimal WASI interface with in-memory files only. Temporary writes are limited to six files of 128 KiB each. Source edits are limited to 1,024 ASCII characters and compiler diagnostics to 4 KiB. The compilation watchdog is 5 seconds. The compiler linear memory is capped at 16 MiB.

The separate execution worker validates a maximum 32 KiB module before instantiation. It rejects imports, tables, automatic start, unexpected exports and nonempty data segments. The loader constrains WCC's known memory declaration to one page. The harness tests that growth fails and checks the ABI with actual calls. No WASI, network, storage, host callbacks or filesystem are provided to generated code. Worker responses use a fixed result schema. CSP denies worker connections. A 1.5 second execution watchdog terminates the worker. The UI survives the loop and can run valid code again. Timers depend on browser scheduling. The controls bound guest memory and I/O, not the browser process. Before public exposure review the loader, test supported browsers on real devices and isolate from any future privileged origin.

## Reproduction and attribution

[Official XCC source at the pinned revision](https://github.com/tyfkda/xcc/tree/9e66d65d1a67995bb31cad19f670c67d390ccc20) · [MIT notice](vendor/LICENSE) · [Upstream build rules](https://github.com/tyfkda/xcc/blob/9e66d65d1a67995bb31cad19f670c67d390ccc20/Makefile)

The four files under `vendor/` are WCC built with its bundled runtime, two unmodified XCC headers and the upstream MIT license. Copyright (c) 2024 tyfkda. Keep the complete copyright and permission notice with redistributions. No upstream UI, package manager dependencies or LLVM binaries are distributed. LLVM's archive utility was used only during bootstrap.

With GNU Make, GCC, llvm-ar 18, curl, tar and coreutils on PATH, run `experiments/browser-c/reproduce.sh`. This verifies the pinned source archive, builds the compiler in a fresh temporary directory and byte-compares the results. Set `XCC_ARCHIVE` to an absolute path to repeat offline. The test run confirmed identical compiler bytes, both headers and license. Compiler SHA-256 is `006957a772cb5ee8ab663ffa6927c98f0d5ea22c4ac462c63e58008664a2cbf3`.

For browser checks, leave the local server running. Use the external Playwright Core installation and exports from the [browser test instructions](../../README.md#local-development-and-checks). Run `node experiments/browser-c/verify.mjs firefox`.

Set `CHROMIUM_BIN` to a sandbox-capable Chromium executable and pass `chromium` in place of `firefox` to run the same checks. Reports and screenshots are written to `evidence/<browser>/`. The verifier checks lazy loading, unexpected requests, diagnostic and I/O bounds, corrupted compiler, forbidden imports, malformed modules, loop termination, recovery and a manual edit. No RPC, deployment, signing or wallet is involved.
