# Thru Trace · Phase 2B · Runtime validation

The [Phase 2C live preflight](betanet-deployment.md) lists successful transactions with zero and positive fees, the selected seed and the updated sequence of steps. The cost estimate below assumes zero fees.

**23 December 2026 UTC · Ubuntu 24.04.5 x86-64 · Thru 0.5.7**

**No actual ThruVM executions took place during this phase.** The official release reviewed here included no local ThruVM runner. [Step 5 of the official development lifecycle](https://thru.org/docs/program-development/program-development-lifecycle/) describes the lack of local network support and directs developers to a live development network. Any accessible developer network could serve this purpose, including Betanet. This program had no verified deployment address at the time. Work stopped before deployment.

## Tool capabilities

At the time of review, [v0.5.7](https://github.com/Unto-Labs/thru/releases/tag/v0.5.7) and the [main branch](https://github.com/Unto-Labs/thru/tree/e06bf2659c48983da0d425bc014c13ee936ca72c) pointed to the same source. The review covered the public [Unto Labs](https://github.com/Unto-Labs) repositories, release assets, installed SDK and CLI.

| Source | Findings |
| --- | --- |
| [C SDK](https://github.com/Unto-Labs/thru/tree/v0.5.7/sdks/c) | Provides build rules, startup code and system calls. The `unit-test` and `run-unit-test` targets found no tests to run in the project or SDK. |
| [LiteVM example](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/perp/sdk/litevm-fixture.test.ts) | The official TypeScript test prepares C fixtures for another program and shows evidence of LiteVM use. Both the `test_cross.c` file mentioned in comments and the LiteVM runner were absent from this source tree and the release packages. |
| [CLI end-to-end test](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/tests/thru_cli_e2e.sh) | Requires a running node, RPC access and, in some scenarios, signing. The default local address does not start a node. The script was not run. |
| CLI `0.5.7+e06bf265` | `dev` sets up the toolchain, SDK and project. `validator` manages the on-chain validator program. `txn execute` signs and submits a transaction. CLI help listed no option to run a .bin file locally. |
| [DebugService](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/debug_service.proto), [CommandService](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/command_service.proto) | `DebugReExecute` requires an existing transaction signature and accepts neither a local program nor initial accounts. CommandService submits transactions to the network. `thru txn debug` expects a confirmed transaction. `thru debug resolve` expects a trace and the corresponding ELF. [thru-replay](https://thru.org/docs/program-development/debugging/) also uses an earlier transaction. |
| GNU SIM and QEMU | General-purpose RISC-V tools. They provide no Thru account context, Thru system calls, proof verification or transaction rollback guarantees. |

## Unsupported instruction

The failure occurred in the standard startup code of `build/test-engine-rv.elf` before `main`. GNU SIM 17.1 stopped at `0x10fa4` on opcode `0xc119` (`c.beqz a0`), reporting `UNHANDLED EXTENSION: 2` and exit status 4. It never reached the following `csrrw` instruction.

A [minimal reproduction](../program/tests/sim-branch.S) uses neither libc nor the SDK. The same condition exited with status 0 using 32-bit `beq` and reproduced the error with status 4 using 16-bit `c.beqz`. This isolated the failure to GNU SIM’s handling of that instruction. The [ThruVM instruction set](https://thru.org/docs/spec/vm/instruction-set/) supports compressed branches. The SDK target flags remained unchanged.

To reproduce the experiment on Ubuntu, start in the repository root.

```bash
source .qa/ubuntu/env.sh
cd program
rv="$RISCV_TOOLCHAIN_ROOT/bin/riscv64-unknown-elf"
for arch in rv64im rv64imc; do
  "$rv-gcc" -nostdlib -Wl,--no-relax -march="$arch" -mabi=lp64 tests/sim-branch.S -o "build/$arch.elf"
  "$rv-objdump" -d -M no-aliases "build/$arch.elf"
  "$rv-run" --trace-insn "build/$arch.elf" && echo "status=0" || echo "status=$?"
done
```

## Pre-deployment results

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `program/build/thruvm/bin/thru_trace_c.bin` | 5,384 | `723b9159f3a5a9c0a07bce4674adaf1d1a5bfba6f5fca06383a737f809886cf1` |
| [trace.abi.yaml](../program/trace.abi.yaml) | 7,219 | `9c329d3526cb4e28a055fd80b31db2b4d8b62fcffaa3f6ab4ca93af43228559e` |

- The [static check](../program/tests/check-binary.mjs) verified the ELF64 little-endian RISC-V entry point, [CLI size and version requirements](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program.rs), eight trailing zero bytes and a byte-for-byte match with the binary extracted from the ELF. The [SDK startup code](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/c/entrypoint.S) begins at `_start=0x3000000`. After checking transaction version 1 and setting up the stack, the instruction at `0x3000054` executes `jal` to reach `start=0x3000060`.
- The CLI analyzed nine ABI types. The `abi prep-for-publish` command produced local output without publishing it. The plan uses the original YAML because the ABI has no local imports. The CLI’s `abi reflect` command correctly decoded Add with index 2 and operand 18,446,744,073,709,551,615.
- [Four offline tests](../program/tests/adapter.test.mjs) passed. CLI-generated TypeScript encoded all five instructions. Ubuntu GCC linked the actual [program.c](../program/trace/program.c) with the SDK headers and [test doubles](../program/tests/adapter.c). Each call ran in a separate process with the previous account bytes. The 58-byte account and 37-byte event in memory matched the 25-byte WASM state in their state fields. Checks covered the account discriminator, authority address, counter and event fields.
- The test harness takes the address from the JS SDK and supplies account ownership and syscall results. The synthetic 104-byte proof tests framing only. The SDK treats the payer at index 0 as authorized. The adapter also checks the derived address and stored authority. Signature verification and on-chain persistence were outside these tests.
- The adapter rejected overflow, underflow, counter exhaustion, reinitialization, incorrect accounts, ownership or authority, read-only accounts, nested calls and malformed proofs. Syscall failures produced codes 15–18. On event failure, the program requested `revert(18)` after updating the in-memory value from 9 to 10. The test double leaves the write intact. **VM rollback remained unverified.**
- Regression checks passed. Native C and WASI each passed 142 checks, standalone WASM passed 220 calls, and all 3 ABI and 8 web tests passed. The TypeScript and Vite build succeeded. Node still flagged WASI as experimental and Vite warned about large chunks.

After loading the environment, run these checks in `program/`.

```bash
make -f GNUmakefile all check-binary
make -f adapter.mk adapter
make -f host.mk test abi wasm wasi
```

## Deployment plan subject to approval

**This plan was not executed during this phase.** Network selection, budget and transaction scope require separate approval before signing. The accounts and addresses below are prerequisites. None were created during this phase.

1. **Select the network.** Prefer an accessible development network you are authorized to use. For Betanet, verify the network name, chain ID, current version, slot progression, manager programs and fee policy at `https://rpc.betanet.thru.org`. Never fall back to a production network automatically.
2. **Separate roles.** Use an existing authorized deployment payer with sufficient funds. In 0.5.7, this payer becomes the program authority. Plan separate test payers A and B. A controls the data and B tests unauthorized access. Each payer has one permanent state account. A fresh start requires a new test identity or program. Keep private keys out of the project and report.
3. **Verify files and addresses.** Recheck the digests in the table. Choose a unique program seed and retain it for upgrades. Check the program, manager metadata, official ABI and temporary upload addresses. Stop on collisions, authority mismatches or incomplete uploads. The program must be permanent because [temporary programs cannot create permanent accounts](https://thru.org/docs/spec/vm/syscalls/account_create/).
4. **Plan the upload.** After approval, use the [combined program and ABI installation flow](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program_abi.rs). For `program create`, supply the selected seed, .bin file and `--abi trace.abi.yaml` option. Use the ELF only for debugging. The CLI writes the binary and YAML to separate buffers, fetches fresh creation proofs and calls both managers in one transaction. This management call is separate from user instructions. Call Trace directly.
5. **Verify installation.** Record each completed transaction’s signature, slot, final status and costs. Read back the program address, executable flag, authority, binary contents, official ABI version and content digest. Confirm cleanup of both temporary buffers. Stop before submitting tests if anything differs.
6. **Prepare the state account.** Use the SDK to derive the address with A’s 32 public address bytes as the seed, the program address as owner and the temporary flag byte set to 0. Confirm the account is absent. Fetch the latest creation proof immediately before the transaction. With one additional writable account, the order is A=0, program=1, state=2. Encode Initialize as `01 | 0200 | u64le(9) | u32le(proof length) | proof`. Omit the proof for [other instructions](state-engine.md#instructions). Review the SDK resource limits before relying on zero defaults.
7. **Run sequentially.** For each step, read the previous finalized state, submit one transaction, wait for the final result and read the account again. After a failure or timeout, inspect the signature, nonce, account and buffers before any resubmission. Never repeat a successful installation because buffer cleanup failed. Cleanup, pausing, upgrades and deletion require separate approval and budget. Rolling back a later transaction leaves earlier finalized transactions intact.

### Estimated transaction count and fees

The estimate assumes a clean installation, the default 30,720-byte chunk size, the original ABI and no retries. For each file, the [uploader](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/uploader.rs) creates a buffer, writes one chunk and finalizes it.

| Stage | Planned transactions |
| --- | ---: |
| Binary and ABI uploads | 2 × 3 = 6 |
| Combined installation through both managers | 1 |
| Cleanup of both buffers | 2 |
| Deployment total | 9 |
| Total including the eight successful calls below | 17 |

Based on the [fee documentation](https://thru.org/docs/cli-reference/abi-commands/) and zero fee fields in the 0.5.7 CLI source, **the expected total header fee for 17 transactions is 0 THRU** if network conditions hold. The network has not guaranteed this estimate. Negative tests, retries and additional cleanup increase the transaction count. At a fixed fee of `f`, the base estimate is `17 × f`. Balance requirements, resource pricing, RPC service costs and other economic effects remained unverified on the live network. If conditions change, stop until a revised budget is approved.

The [combined management transaction](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/thru-base/src/program_abi.rs) requests 500,000,000 compute units and 10,000 memory units. The [page calculation](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/thru-base/src/txn_tools.rs) gives 6 state units for the new program and ABI. The program and its metadata account require 3 units, and the ABI and its metadata account require another 3. Using the reformatted 9,884-byte ABI would raise the total to 7. These are request limits. Actual consumption was not measured.

## Acceptance criteria for ThruVM execution

The table lists **expected** results. Each successful row should preserve the initial value of 9 and emit exactly 1 event.

| Instruction | Value | Counter |
| --- | ---: | ---: |
| Initialize(9) | 9 | 0 |
| Add(1) | 10 | 1 |
| Multiply(20) | 200 | 2 |
| Subtract(29) | 171 | 3 |
| Reset | 9 | 4 |
| Add(3) | 12 | 5 |
| Multiply(5) | 60 | 6 |
| Add(17) | 77 | 7 |

- **WASM comparison.** Pass bytes 33–57 of the previous account to `trace_step`, using 25 zero bytes for the first call. Keep u64 values as BigInt. The Reset operand is zero. On success, check VM and program error fields separately. Verify the account owner, 58-byte length, discriminator and A’s address. The final 25 account bytes and bytes 12–36 of the 37-byte event must match the WASM output exactly. Check the emitting program, call number, type, index, operation and operand. Read the account from the chain again between calls.
- **Authorization.** Expect code 13 when B tries to modify A’s account, 11 for a read-only account, 10 for an invalid index, 19 for a nested call and 5 for a second Initialize call. Conditions that cannot be set up on-chain, such as a forged owner or altered authority, require a separate controlled environment. A rejection before the transaction reaches the program cannot count as a program error.
- **Boundaries.** Starting at 77, use `Add(MAX−77)` to reach the u64 maximum. Expect code 3 for Add(1) and Multiply(2). After Multiply(0), expect code 4 for Subtract(1). Reset should restore 9. State and counter must remain unchanged after each rejected transaction. Avoid flooding the chain to test counter exhaustion.
- **Proofs and rollback.** At a fresh state address, expect code 14 for malformed framing and a creation failure or VM rejection for invalid content. The address must remain unused. To test rollback after a write, limit event memory on a controlled network. Use a trace to establish that the [event syscall](https://thru.org/docs/spec/vm/syscalls/emit_event/) failed after the write. Leave the result open if the trace is inconclusive. Compare persistent account data and finalized events with their pre-transaction values. Changes to the [fee payer’s nonce and fee](https://thru.org/docs/spec/runtime/transaction-execution/) may persist even on failure.
- **Evidence.** Record the network and chain ID, program and ABI digests, slot, transaction signature, instruction, account order, account bytes before and after execution, events, VM error, program result, user error, fee and resource consumption. Distinguishing multiple writes in the same slot may require an execution trace. [DebugReExecute has a weight of 50](https://thru.org/docs/api-ref/rate-limits/), above the anonymous limit. Without authorized access, leave claims that require a trace unverified.
