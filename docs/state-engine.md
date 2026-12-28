# Thru Trace state engine

The [Phase 2B validation report](runtime-validation.md) covers offline tests of the direct-call adapter against the SDK headers and identifies ThruVM behavior that remained unverified. The test doubles do not implement rollback.

Phase 2A provides an offline deterministic calculation and a direct-call C adapter for Thru. No program address, network account, transaction or benchmark exists for this implementation. The Phase 1 inspector and original simulation do not depend on this code.

## Source map

| Source | Responsibility |
| --- | --- |
| [engine.h](../program/trace/engine.h) and [engine.c](../program/trace/engine.c) | Pure value transitions, state validation, state codec and in-place byte API |
| [bytes.h](../program/trace/bytes.h) | Explicit little-endian byte operations |
| [protocol.h](../program/trace/protocol.h) and [protocol.c](../program/trace/protocol.c) | Instruction framing, authority comparison, account and event records |
| [program.c](../program/trace/program.c) | Thru VM entry point, runtime checks and syscalls |
| [trace.abi.yaml](../program/trace.abi.yaml) | Instruction, account, event and revert-code roots |
| [Development environment](development-environment.md) | Reproducible commands and target-specific evidence |

The core uses C17 fixed-width integers. There is no dynamic allocation, floating point, clock, entropy, global mutable state or dependence on Thru headers. The adapter and the WASM module both use the same `trace_apply` implementation. The in-memory struct may contain padding. Only the explicit codecs define external bytes.

## Transition rules

A new local engine starts as 25 zero bytes. Version zero is accepted only when all other fields are zero. The first successful Initialize sets version 1. An initialized state with a zero counter must have equal initial and current values. All numeric values and the counter are unsigned 64-bit integers in the range 0 through 18,446,744,073,709,551,615.

| Tag | Operation | Result | Counter |
| --- | --- | --- | --- |
| 1 | Initialize(n) | Set initial and current to n, once only | 0 |
| 2 | Add(n) | Reject n greater than MAX − current, otherwise add | +1 |
| 3 | Subtract(n) | Reject n greater than current, otherwise subtract | +1 |
| 4 | Multiply(n) | For nonzero n reject current greater than MAX / n, otherwise multiply | +1 |
| 5 | Reset | Restore the original value, retaining the original authority | +1 |

Reset has no wire operand. The pure API takes zero for Reset. Successful no-ops count, including adding zero and resetting an unchanged value. After the counter reaches MAX, every further valid mutation fails. Arithmetic checks precede the actual operation. The pure API and byte API leave state unchanged on failure. These are application choices, independent of Thru transaction nonces.

A deterministic example begins with Initialize(9), then Add(1), Multiply(20), Subtract(29), Reset, Add(3), Multiply(5) and Add(17). The result is initial 9, current 77, count 7.

## Binary formats

All offsets are zero-based bytes. All integers use little-endian encoding. No structure casts, native-endian persistence or implicit padding are permitted in these formats.

### Engine state · 25 bytes

| Offset | Type | Field |
| ---: | --- | --- |
| 0 | u8 | Schema version |
| 1 | u64 | Initial value |
| 9 | u64 | Current value |
| 17 | u64 | Successful mutations since initialization |

`trace_step(pointer, length, op, operand)` validates the state, applies one operation and serializes only on success. Length must equal 25. The freestanding WASM export takes three i32 arguments and one i64 and returns an i32 status. Hosts must pass an in-bounds writable buffer and a range-checked unsigned BigInt operand. The WASM boundary treats i64 as a bit pattern. [The smoke test](../program/tests/wasm.mjs) uses exported linear memory at `__heap_base` in this allocator-free module.

### Instructions

The common prefix is operation u8 at 0 and transaction account index u16 at 1. The index is the final transaction index, not the offset within a writable subgroup.

| Operation | Additional fields | Total bytes |
| --- | --- | ---: |
| Initialize | Initial u64 at 3, proof size u32 at 11, creation proof bytes at 15 | 15 + proof size |
| Add, Subtract, Multiply | Operand u64 at 3 | 11 |
| Reset | None | 3 |

Truncated, overlong and unknown instructions fail. The parser checks framing. The adapter checks the packed proof header, creation type 2 and exact SDK-computed footprint. Only the VM can validate the proof against ledger state. Test sentinel bytes exercise framing and ABI reflection only. See [state proofs](https://thru.org/docs/sdks/c-reference/state-proofs/) and the [SDK header](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/c/tn_sdk_txn.h).

### Persistent account · 58 bytes

Byte 0 is the account layout discriminator 1, bytes 1–32 are the authority public address and bytes 33–57 hold the engine state. The stored state must be initialized. The account discriminator selects a fixed layout independently of the engine schema. Allocate a new discriminator for a changed layout. [Thru account conventions](https://thru.org/docs/abi/authoring-guide/)

### State-change event · 37 bytes

| Offset | Type | Field |
| ---: | --- | --- |
| 0 | u8 | Event type 1 |
| 1 | u16 | State account index |
| 3 | u8 | Operation |
| 4 | u64 | Operand, including the initial value on creation or zero on Reset |
| 12 | 25 bytes | Serialized post-state |

Each successful operation requests one event. The event describes the state computed by the program. It does not assert finality.

## Runtime checks

1. `TSDK_ENTRYPOINT_FN void start(void)` accepts only a top-level call. It reads the transaction instruction with the SDK. Nested calls revert before decoding. No passkey forwarding, relayer or multicall authorization has been implemented.
2. Account 0 is the fee payer, account 1 the direct entry program. Require a valid, additional writable index, effective payer authorization and the expected program-defined address. The seed is the payer's 32 public address bytes. The SDK derives the permanent address using the current program, ephemeral flag zero and that seed. This deliberately permits one state account per payer per program. A sponsored payer would become the authority.
3. Initialize requires an absent account and a creation proof. Existing operations require a live account owned by the executing program, an allowed flag set, exact size, recognized discriminator and schema, and a stored authority equal to the payer. Program, ephemeral, deleted and compressed accounts are rejected.
4. Compute the next state and prepare both byte strings locally. On creation request `tsys_account_create`. Request write access, resize only on creation, reacquire the data pointer, write the bytes and request `tsys_emit_event`. Errors call `tsdk_revert`. Success calls `tsdk_return(TSDK_SUCCESS)`.
5. Rollback after a VM-side failure, especially event failure after writing, still needs a VM integration test. The local unchanged-state checks do not demonstrate on-chain rollback.

References include the [C quickstart](https://thru.org/docs/program-development/building-a-c-program/), [account context](https://thru.org/docs/sdks/c-reference/accounts-and-transaction-context/), [syscalls](https://thru.org/docs/sdks/c-reference/syscalls/) and [v0.5.7 C SDK](https://github.com/Unto-Labs/thru/tree/v0.5.7/sdks/c). The ABI follows the [explorer metadata guide](https://thru.org/docs/abi/explorer-compatibility/). The v0.5.7 [error reflector](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/abi/abi_reflect/src/program_error.rs) requires an integer code plus a keyed enum in a struct. The guide's standalone error enum failed SDK parsing, so the tested ABI uses the versioned reflector's layout.

## Error codes

0 means success. A runtime rejection may occur before a program error can be returned.

| Code | ABI name | Code | ABI name |
| ---: | --- | ---: | --- |
| 1 | `invalid_operation` | 11 | `not_writable` |
| 2 | `uninitialized` | 12 | `wrong_owner` |
| 3 | `overflow` | 13 | `unauthorized` |
| 4 | `underflow` | 14 | `invalid_proof` |
| 5 | `already_initialized` | 15 | `create_failed` |
| 6 | `invalid_state` | 16 | `write_failed` |
| 7 | `invalid_argument` | 17 | `resize_failed` |
| 8 | `invalid_length` | 18 | `event_failed` |
| 9 | `counter_exhausted` | 19 | `unsupported_call` |
| 10 | `invalid_index` | 20 | `account_unavailable` |

## Before any deployment

[Ubuntu validation](ubuntu-handoff.md) covered the official SDK build, CLI ABI analysis and the entry point of the linked ELF. At that stage, ThruVM tests were still pending for account creation proofs, unauthorized calls, incorrect ownership, malformed proofs, incorrect account ordering, resource exhaustion and rollback. Decoding actual account and event bytes with the ABI was also pending.

A later, separately authorized deployment would require a program seed, funded payer, deployment credentials and a fresh proof for each new state account. No values or costs are assumed. Before multicall experiments, design an explicit CPI authorization policy and decode the callee's instruction buffer. Do not simply remove the top-level guard.
