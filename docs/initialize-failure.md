# Phase 2D · Why did the first Initialize(9) fail?

[Betanet transaction](https://scan.thru.org/tx/tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C?network=betanet) · chain 2 · slot 12,475,134 · block offset 168.

**Confirmed finding** — The program received a nonzero return value from `tsys_account_create` and reverted with `TRACE_CREATE_FAILED`. The [C code](../program/trace/program.c#L65) discards the underlying error code, so the receipt alone cannot identify the syscall error.

**Most likely explanation** — The old preview flow fetched the proof in advance and embedded it in the instruction data. At execution time, the CLI selected a new start slot but left the proof in the opaque hex payload unchanged. The proof was 461 slots old at the CLI start slot and 464 slots old at execution. Only 3 slots elapsed between those points. The `expiry_after = 100` setting controls transaction lifetime. Increasing it cannot refresh an old proof.

## Receipt and proof

| Field | Observation |
|---|---|
| Signature | `tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C` |
| Proof slot | 12,474,670 |
| Transaction start | 12,475,131 |
| Execution | 12,475,134 · approximately 107.9 seconds after the proof slot |
| GetStateRoots pinned to the execution slot | 257 roots spanning 12,474,878–12,475,134. The proof predates the start of this range by 208 slots. |
| Header | The raw body encoded chain ID 2 and the SDK decoded it as 2. The separate RPC header field returned 0. |
| VM / program | `-765 VM_REVERT`, error program index 1, `user_error_code = 15` |
| Execution result | `0xfffffffffffffffc` → signed i64 `-4 SIGFAULT` |
| Actual usage | 36,468 CU, 1 MU, 0 SU. Requested limits were 1,000,000, 64 and 1 respectively. |
| Balance and nonce | Fee 0, balance 10,000 → 10,000 raw units, nonce 1 → 2 |
| Persistent effects | The state account was absent at slots 12,475,133 and 12,475,134 and on the latest read during the investigation. Event count was 0. |

Historical reads used [QueryService](https://thru.org/docs/api-ref/grpc/services/query-service/). The [SDK 0.5.7 protocol](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/query_service.proto#L1038) defines this range of roots for re-execution. The range returned by RPC alone cannot establish the validator’s exact acceptance window or the syscall return code. The leading candidate is `INVALID_PROOF_SLOT (-33)`. Confirming the code requires an authenticated trace.

## Transaction bytes and authorization

The SDK’s `verifyWithDomain` verified the existing signature in the final 64 bytes against the rest of the transaction body and the fee payer’s public address. The account order matched the [SDK account indices](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/sdk/thru-ts-client-sdk/domain/transactions/execution-errors.ts).

| Index | Role | Public address |
|---|---|---|
| 0 | Fee payer and authority trace-a | `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud` |
| 1 | Thru Trace program | `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` |
| 2 | Only additional writable account | `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7` |

There were no additional read-only accounts. The SDK derived the same permanent PDA from the program address and the 32 bytes of the payer’s public key. The C entry point checked the index, writability, authority, PDA, account absence and proof size before calling account creation. All checks passed. The deployment authority’s signature was unnecessary.

| Byte range | Hex | Meaning |
|---|---|---|
| 0 | `01` | Initialize |
| 1–2 | `0200` | Writable account 2 |
| 3–10 | `0900000000000000` | Initial value 9, u64 LE |
| 11–14 | `68000000` | Proof length 104, u32 LE |
| 15–22 | `2e59be0000000080` | The upper two bits encode 2. The lower 62 bits encode slot 12,474,670. |
| 23–118 | 96 repetitions of `00` | Path bits and two leaf fields |

Decoding used the [official proof format](https://thru.org/docs/spec/accounts/account-compression/) and the local ABI. A proof regenerated for the same PDA and historical slot matched the final 104 bytes of the instruction. All 119 re-encoded bytes matched the submitted transaction. A zero-filled suffix alone does not establish that the proof was invalid.

## Interpreting the error codes

- In [protocol.h](../program/trace/protocol.h#L13) and [trace.abi.yaml](../program/trace.abi.yaml#L195), positive 15 is the application’s `create_failed` code. In the [SDK syscall table](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/rust/core/src/syscall.rs#L498), `-15` means the account already exists. The transaction did not reveal that underlying code.
- The [SDK C wrapper](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/c/tn_sdk_syscall.c#L59) invokes [account_create](https://thru.org/docs/spec/vm/syscalls/account_create/) with `a7=4` and returns the result in `a0`. In the local ELF corresponding to the deployed binary, `0x3000e20` is the ecall, `0x30002a8` is the branch on a nonzero return value and `0x300032a` is the `li a0,15` instruction. The call to `tsdk_revert(15)` overwrites the underlying code.
- The [SDK execution codes](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/sdk/thru-ts-client-sdk/domain/transactions/execution-errors.ts) define `-4` as a general halt code. Execution stopped before the data write and event emission. Rollback after a write remains unverified.

## Reproducing the investigation and requesting an authenticated trace

Run these two read-only scripts from the Ubuntu project root. The first checks historical RPC data and the ABI. The second uses [DebugReExecute](https://thru.org/docs/api-ref/grpc/services/debug-service/) to replay one finalized transaction by signature, independently of the CLI timeout. The anonymous request hit the rate limit. The CLI attempt in the user’s SSH session timed out.

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PATH"
node program/betanet/diagnose-init.mjs
node program/betanet/debug-init.mjs 180
```

The [standalone trace script](../program/betanet/debug-init.mjs) requires the `THRU_API_KEY` environment variable. Keep the key out of command arguments and files. The SDK request timeout defaults to 180 seconds and accepts 1–900 seconds. The server or gateway may enforce a shorter timeout. The request excludes full memory dumps and account data. It never prints credentials, headers or raw RPC errors.

The script saves the trace to a new owner-readable file at `program/build/betanet/init-debug-*/initialize.trace`. The parser looks for the instructions between the ELF’s ecall and branch and reads `a0(10)` at the branch. It reports no underlying code if the sequence does not match. A return value of `-33` would confirm an invalid proof slot. Other possibilities require separate investigation, including `-23` for proof verification, `-22` for a memory address error and `-16` for a derived address error. Register values at the halt alone are insufficient.

## Client fix

The initial preview no longer generates a fixed hex payload. The [plan](../program/betanet/plan.mjs) prints a single Bash command for review. When run manually, [init-data](../program/betanet/integration.mjs) rechecks the deployment and account state, then fetches the latest proof. The RPC slot must match the proof header slot. The client rejects proofs from the future or more than 32 slots behind the latest local execution height. This 32-slot margin is a project safeguard. If data generation fails, the CLI never runs. Network delays can still occur after signing.

The initial recommendation was to keep the deployed program and ABI unchanged. [Result verification](../program/betanet/integration.mjs) now reads the generic `-4` result and the application code separately for direct C reverts. No live negative tests ran and no new transaction was submitted during this investigation. Never reuse the old hex payload.

```bash
node --test program/betanet/*.test.mjs
```

Ten offline tests and four local C adapter tests passed. The `-33` example in the trace parser test is synthetic. The live historical checks and fresh proof generation passed. At the time of this investigation, neither an authenticated trace nor a new Initialize result was available.
