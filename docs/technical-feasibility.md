# Thru Trace · Technical feasibility

**23 December 2026 · Phase 2A update.** The [Ubuntu build](ubuntu-handoff.md) produced a RISC-V binary with the Thru 0.5.7 C SDK and official toolchain. Native C, RV64 engine, WASI, standalone WASM and ABI tests passed. ThruVM execution was still unverified. The classifications below reflect the original research date.

**Phase 0 · 2026-12-22 UTC · Betanet.** Independent research for a read-only inspector. The first release can run entirely in a browser. Transaction inspection, historical account reads and full VM replay have different requirements.

## Test record

**VERIFIED BY LIVE TEST** — Public RPC at [rpc.betanet.thru.org](https://rpc.betanet.thru.org) using the official TypeScript client on Windows, Node 26.13 and no API key. GetHeight returned finalized slot 11998387. ListTransactions with page size 8, order `slot desc` and events enabled returned slots 11998394 through 11998388, including two entries at 11998392. A separate GetTransaction with FULL view returned the following sample. These observations are a dated record, never a fallback data source.

[Open the transaction on Thru Scan](https://scan.thru.org/tx/tsW_-jHfqEFR9WJ7OQvCdUoaNbI-JJeKWk96DYatoBrK25ee7gbAMlaGZJUv0Qnv1f9rf0T6KTXvR1Yl1dDvRqCiEA?network=betanet)

| Observed field | Value |
| --- | --- |
| Signature | `tsW_-jHfqEFR9WJ7OQvCdUoaNbI-JJeKWk96DYatoBrK25ee7gbAMlaGZJUv0Qnv1f9rf0T6KTXvR1Yl1dDvRqCiEA` |
| Block slot and byte offset | 11998393 and 168 |
| Block time from GetBlock HEADER_ONLY | 2026-12-22T20:20:54.701335892Z |
| Fee payer | `taqnBEocyqeQ9KD7_7x_mxQAp7PnoK5TCiDAOYbuUI1o0k` |
| Entry program | `taTOKEN7TE2HRGzqz7EjLibc6ieCwuXys5Bhb2-Sq8ZZ_1` |
| Additional writable accounts, in order | `taZR32JnR--ep4qB3WjME38_TxOE_vefn_9lsulCXWQqW-`, `ta-oKkE7LZNUrwp2N42GZIDETMZRrC4UVlZMvtY1qwmSxr` |
| Additional read-only accounts | 0 |
| VM error, execution result, user error, header fee | All zero. Explorer showed Success. |
| Compute units | 21,564 consumed of 300,000 requested |
| Body and instruction | 255 bytes total. SDK extracted 15 instruction bytes, `030300020000004408000000000000`. |
| Event | One 121-byte payload, call 0, program index 1. The official token event binding identified `mint_to`. Thru Scan independently displayed a mint of 2,116 base units. |

The header start slot was 11998388. It is distinct from the inclusion slot. Time is the block timestamp, not an individual execution duration. This sample measures one transaction only.

## Connectivity and tooling

| Capability | Classification | Evidence and implications |
| --- | --- | --- |
| Official SDK | VERIFIED BY LIVE TEST | [SDK](https://thru.org/docs/sdks/web-packages/sdk/) and [public source mirror](https://github.com/Unto-Labs/thru/tree/main/web/packages/sdk). Tested `@thru/sdk@0.5.7`, including `createThruClient`, `ctx.query`, `Transaction.fromProto` and signature/address helpers. Modern ESM and TypeScript bundler resolution work. |
| Package compatibility | VERIFIED BY LIVE TEST | npm metadata on the test date showed [programs](https://www.npmjs.com/package/@thru/programs/v/0.5.7), [wallet](https://www.npmjs.com/package/@thru/wallet/v/0.5.7), [passkey](https://www.npmjs.com/package/@thru/passkey/v/0.5.7), [replay](https://www.npmjs.com/package/@thru/replay/v/0.5.7) and [indexer](https://www.npmjs.com/package/@thru/indexer/v/0.5.7) at 0.5.7, each depending on SDK 0.5.7. Wallet declares React 18 or 19. Only the SDK is needed for Phase 1. Tested programs separately for token event identification. Other package runtime compatibility is UNVERIFIED. |
| Browser gRPC-Web and CORS | VERIFIED BY LIVE TEST | Chrome from http://localhost:5179 received HTTP 200 on binary gRPC-Web GetHeight. OPTIONS for GetTransaction echoed http://localhost:5182 and allowed content-type, x-grpc-web, x-user-agent and grpc-timeout. SDK defaults to gRPC-Web. No proxy required. The app then loaded ListTransactions, GetTransaction and GetBlock from http://localhost:5182 in Chrome, each with HTTP 200, and matched the reference slot, compute figures and timestamp. The inspector displays the instruction bytes and event payloads in hex. Program names use SDK constants. Token event variant decoding was a separate research probe. |
| Connect JSON from localhost with Connect-Protocol-Version | BLOCKED | Chrome preflight rejected this specific header. This does not establish a general ban on JSON or on other origins. |
| Public endpoints and authentication | DOCUMENTED | [Rate limits](https://thru.org/docs/api-ref/rate-limits/) cover rpc.betanet.thru.org and data.thru.org. Anonymous access is allowed. Optional bearer keys support origin restrictions. [Developer portal](https://dev.thru.org/) redirected to sign-in. The [read-only MCP](https://thru.org/docs/api-ref/thru-mcp/overview/) also has a shared free tier. Neither MCP nor data.thru.org was used for the sample. |
| Limits and cost | DOCUMENTED | Anonymous 10 weighted requests/s per IP and 5 MiB/s for metered responses. Default free key 100 weighted requests/s per organization and 5 MiB/s. Most reads cost 1, individual account/transaction/event reads 2, block/list/batch 10, DebugReExecute 50. Region-wide caps still apply. Respect Retry-After on 429. Avoid polling, parallel lists and automatic retries. No key was created. No paid infrastructure is needed for occasional reads. Historical storage, indexing and higher capacity may incur costs. Pricing beyond the published free tier is UNVERIFIED. |

## Transaction semantics

| Capability | Classification | Evidence and implications |
| --- | --- | --- |
| Recent activity and lookup | VERIFIED BY LIVE TEST | [QueryService](https://thru.org/docs/api-ref/grpc/services/query-service/) and [explorer](https://scan.thru.org/). ListTransactions then GetTransaction by decoded signature. Preserve the exact signature returned. Fetch the block separately for its time. |
| Account order and permissions | DOCUMENTED | [Transaction format](https://thru.org/docs/spec/core/transactions/). Index 0 is the fee payer, 1 the entry program, followed by the writable group then the read-only group. Groups are independently sorted by address bytes. Preserve order even when a formatted address sorts differently. Keep special roles distinct. Write permission alone does not prove a balance or data change. |
| Program identification and raw instructions | VERIFIED BY LIVE TEST | The header supplies programPubkey. The SDK recovered instruction data from the serialized transaction body. The [token reference](https://thru.org/docs/core-programs/token-program/) identifies the sample address. An outer instruction can encapsulate several calls. Preserve opaque bytes and entry addresses. |
| Program-specific decoding and ABI availability | DOCUMENTED | [Programs package](https://thru.org/docs/sdks/web-packages/programs/), [SDK reflection](https://thru.org/docs/sdks/web-packages/sdk/) and [C quickstart](https://thru.org/docs/program-development/building-a-c-program/). Typed bindings exist for selected core programs. ABI publication is normally required by the CLI but explicit exclusion is possible. Availability of a matching historical ABI for every contract is UNVERIFIED. Require an address and version match before applying a decoder. |
| Universal instruction or call-tree decoding from transaction bytes alone | UNSUPPORTED | The [transaction schema](https://thru.org/docs/api-ref/grpc/messages/thru/core/v1/transaction/) supplies bytes, not a universal program schema or full CPI trace. Events describe emitted records only. An unknown program remains inspectable as hex. |
| VM result, resource use, fees and events | VERIFIED BY LIVE TEST | [Execution result](https://thru.org/docs/api-ref/grpc/messages/thru/core/v1/transaction-execution-result/) and [execution spec](https://thru.org/docs/spec/runtime/transaction-execution/). Keep VM errors, exit values, program errors and consensus distinct. Requested units and fee are header fields. Consumption and events come from executionResult. Preserve protocol integers including zeros. A header fee alone cannot establish a full economic balance delta. |
| Per-transaction wall-clock duration from GetTransaction | UNSUPPORTED | The response has no start/end execution timestamps. Block time, browser latency and compute units measure different things. |
| Live event stream | VERIFIED BY LIVE TEST | An unfiltered `ctx.streaming.streamEvents` call in Node returned a StreamEventsResponse at slot 11998564 with event ID, payload, program, signature and block timestamp. Aborted after one response. Continuous browser streaming and stream backfill are UNVERIFIED. [API overview](https://thru.org/docs/api-ref/grpc/overview/) |
| Historical account versions | VERIFIED BY LIVE TEST | GetAccount META_ONLY with versionContext set to slot 11998392 returned the payer's version at 11998381 with nonce 5. Slot 11998393 returned version 11998393 with nonce 6. A slot read can return an earlier version. This test does not isolate changes within one slot. |
| Retention and complete archive coverage | UNVERIFIED | No retention window established. [Replay](https://thru.org/docs/sdks/web-packages/replay/) joins ordered data feeds. It does not run the VM. Handle missing history explicitly. |
| Anonymous VM re-execution | BLOCKED | One read-only DebugReExecute request for the sample returned RESOURCE_EXHAUSTED for the anonymous limit. [Debug CLI](https://thru.org/docs/cli-reference/debug-commands/) documents snapshots, traces and DWARF resolution with a matching debug ELF. The method weight exceeds the anonymous rate. Keyed access and available historical depth remain UNVERIFIED. |

## Future modules · research only

| Capability | Classification | Evidence and implications |
| --- | --- | --- |
| Passkeys | DOCUMENTED | [Passkey Manager](https://thru.org/docs/core-programs/passkey-manager-program/) verifies a WebAuthn challenge incorporating the wallet nonce, ordered accounts and trailing action. This is separate from the outer transaction signature. [Wallet](https://thru.org/docs/sdks/web-packages/wallet/) and programs/passkey-manager are possible integration points. No sign-in, keys or signing tested. |
| Multicall | DOCUMENTED | [Multicall binding](https://thru.org/docs/sdks/web-packages/programs/) exposes buildMulticallInstruction for multiple inner calls in one payload. Derive account indices from the actual outer account layout. Compatibility of particular inner writes, their costs and timing remain UNVERIFIED. |
| C SDK and compilation | DOCUMENTED | [DevKit](https://thru.org/docs/program-development/setting-up-thru-devkit/), [build integration](https://thru.org/docs/sdks/c-reference/build-integration/) and [releases](https://github.com/Unto-Labs/thru/releases). Use the Thru CLI, GNU make, `thru dev toolchain install` and `thru dev sdk install c`. Linux prebuilt RISC-V toolchain requires x86-64, glibc 2.38+, GMP, MPFR, MPC and zlib. Ubuntu 24.04 is a documented choice. Build under the Linux home directory or configure RISCV_TOOLCHAIN_ROOT. |
| Windows CLI | DOCUMENTED | The npm CLI has a Windows binary. Native Windows C toolchain compatibility is UNVERIFIED. The CLI and clang were absent from this shell's PATH. |
| WSL build on this machine | BLOCKED | `wsl --list --quiet` reported WSL is not installed. WSL2 with Ubuntu 24.04 x86-64 is a candidate, not a tested configuration. A matching Linux VM is an alternative. No toolchain installed. |
| Deployment | DOCUMENTED | [C quickstart](https://thru.org/docs/program-development/building-a-c-program/). Requires a built RISC-V .bin, seed, authorized funded payer, network configuration and typically YAML ABI. CLI program create and upgrade are separate operations. Funding availability, exact fees and deployment success are UNVERIFIED. |
| Shared C to WASM | DOCUMENTED | [Foundationaries](https://github.com/Euint-Labs/foundationaries) describes building shared computation with Clang targeting wasm32 and running the program on Betanet. Its C toolchain version is historical. Keep pure fixed-width integer computation separate from Thru syscalls, account I/O and host-specific layouts. Use wasm32-capable Clang and a compatible linker such as wasm-ld. A local build and identical results for Thru Trace are UNVERIFIED. |

### Architecture recommendation

Keep read-only RPC transport, pure normalization, and presentation separate. Preserve original protobuf responses with lossless integer and byte serialization. A later scene can consume the same normalized account indices and event records without initiating RPC calls. Keep the existing synthetic transfer lab isolated from live data. Add server-side indexing only if retention or traffic measurements justify it.

The [reference project](https://github.com/Euint-Labs/foundationaries) separates deterministic calculation from rendering and checks account ordering. Its reported compute usage and write failures are project-specific observations. They provide test ideas, not Thru Trace benchmarks. No source or assets were copied.
