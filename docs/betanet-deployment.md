# Thru Trace · Phase 2C · Betanet deployment preparation

> **Historical record.** Deployment was completed later. Do not repeat the creation or deployment steps on this page. See the [Phase 2D test guide](live-integration.md) and [latest results](betanet-results.md).

**23 December 2026 UTC · Ubuntu 24.04.5 · No deployment during this phase.** Only public network data was read. Queries ran with an empty HOME and no credentials. No wallets, keys, sessions, signatures, faucet requests or transaction submissions were involved. The targets below were unreserved and required another check before deployment.

## Live preflight

| Check | Observation |
| --- | --- |
| Network | [Official Betanet RPC](https://thru.org/docs/api-ref/thru-mcp/overview/) `https://rpc.betanet.thru.org`. TLS verification enabled. `GetChainInfo.chainId = 2`. |
| Slot progression | In the check that began at 17:59:40 UTC, the CLI and SDK reported finalized slots 12,464,716 and 12,464,723 respectively. |
| Versions | CLI `0.5.7+e06bf265`, `@thru/sdk` and `@thru/programs` 0.5.7. Both clients reported the same node version. RPC `sha-7da6812`, node `0.0.0-local+7da6812f.dirty`, source revision `7da6812f569e5db554008bd8c2c7171c5cb0dfd2`. |
| Chain ID | Some responses showed 0 in the decoded `header.chainId` field. Bytes 44–45 of the transaction body and the SDK’s `Transaction.fromProto` result both yielded 2. The script compares both with `GetChainInfo`. |
| On-chain programs | Public Manager 7,544 bytes, ABI Manager 12,928 bytes, Uploader 5,640 bytes and Multicall 702 bytes. All four had the program flag set. None appeared deleted, temporary or compressed. |
| Deployment targets | The official `inspectProgramDeployment` function returned `missing` for both the program and ABI. Both metadata accounts and all four temporary upload accounts were absent. The program address creation proof query returned 104 bytes at slot 12,464,776. The type and length matched. Do not save or reuse this proof. |
| Fees | Of 32 successful transactions in slots 12,464,761–12,464,790, 29 paid 0 raw units and 3 paid 1. An earlier sample also included a fee of 2. Checks compared the transaction header fee with the raw bytes. Deployment acceptance and balance sufficiency remained unverified. |
| Faucet | An anonymous GET request to the [Thru Developers Faucet](https://dev.thru.org/faucet) returned an HTTP 307 redirect to sign-in. Payout capacity, user quotas and transfers were not tested. |

These results confirmed compatibility for reads, address derivation, the ABI and the binary format. Acceptance of transactions signed with the installed version, live execution and account-specific permissions were still untested. The [anonymous RPC limit](https://thru.org/docs/api-ref/rate-limits/) was 10 weight units per second per IP. One list call used all 10 units. One preview hit this limit. Only fee sampling allows a single retry after the server’s requested delay.

## Single program seed

The [network configuration](../program/betanet/network.mjs) uses **`trace-phase2c-betanet-v1`** as a public program identifier. It has no connection to a wallet recovery phrase. The CLI and SDK derived the same permanent program address. The [CLI 0.5.7 combined installation flow](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program_abi.rs) derives the program from a single seed. The [official ABI addresses](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/abi-manager/derivation.ts) depend on the program address. This flow requires neither a second ABI seed nor a separate `abi account create` command.

| Target | Address |
| --- | --- |
| Program | `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` |
| Program meta | `taut-VdOdo0h0Hl0ziJUsA0iEVYb7Zj7WnigcJ5I8U7RAl` |
| ABI | `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5` |
| ABI meta | `tagT1ElQ4zPJlkqJfswKvju8w6uNqLMPsXbBM_S-NtSiJv` |

Because the targets are public, someone else could create them first. Stop on any collision. Never upgrade automatically, delete accounts or clear another user’s buffer. If you choose a new seed, update the addresses, pinned test expectations and plan together.

## Permissions and costs

- [Public Manager](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/manager/selection.ts) handles ordinary user programs. The Core manager requires separate governance. The reviewed Public path showed no prerequisite validator role or deployment allowlist. RPC read access alone does not establish write permission.
- [The fee payer that creates the program becomes its authority](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program.rs). The program must be permanent because a temporary program cannot create a permanent Trace account. Keep the program and ABI mutable. The management transaction uses Multicall. The eight application tests call the program directly.
- The [fee model](https://thru.org/docs/core-concepts/programs/) allows a zero bid. CLI 0.5.7 bids 0 for [uploads](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/uploader.rs) and combined management steps. The test preview also uses `--fee 0`. Under these conditions, the total bid for 17 steps is **0 raw THRU units**. The review established no fixed network-wide minimum, mandatory positive balance or guaranteed inclusion time. If fee policy changes, stop and reassess the budget.
- The management transaction requests 500,000,000 compute units, 10,000 memory units and, for these files, 6 state units. The initial test budget was 1,000,000 compute units, 64 memory units and 1 state unit. These request limits are separate from measured consumption and monetary cost. They follow the [Phase 2B estimates](runtime-validation.md) and [resource definitions](https://thru.org/docs/spec/runtime/resources/).

## Preflight checks

Run from the repository root on Ubuntu with the local tools and locked development dependencies installed. See the [environment setup](development-environment.md) and [build instructions](ubuntu-handoff.md) from earlier phases.

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PWD/.qa/ubuntu/bin:$PATH"
node --test program/betanet/offline.test.mjs
node program/betanet/preflight.mjs offline
node program/betanet/deploy.mjs
```

The [deployment script](../program/betanet/deploy.mjs) runs the live [preflight](../program/betanet/preflight.mjs) and prints **one command** for manual review. Never pipe the output into a shell. The script neither signs nor submits transactions. Preflight starts the CLI with an empty temporary home directory. The [Phase 2B record](runtime-validation.md) and script pin the expected binary and original YAML digests. Review any file changes first.

## Manual steps in the original plan

**These steps were outside the read-only review.** They required separate authorization. Never put private keys, recovery phrases or API keys in chat or project files.

1. Follow the [official DevKit](https://thru.org/docs/program-development/setting-up-thru-devkit/) and [key management](https://thru.org/docs/cli-reference/keys-commands/) guides in a secure Ubuntu user environment dedicated to testing. Manually run `thru keys generate trace-deploy --store file` for the deployment authority and `thru keys generate trace-a --store file` for the test payer. Never overwrite existing aliases. Use `thru keys list` to match the public addresses. Store the deployment authority backup securely.
2. A clean CLI installation had no `--network betanet` profile. The scripts use the verified URL directly. For [account creation](https://thru.org/docs/cli-reference/account-commands/), run `thru --url https://rpc.betanet.thru.org account create trace-deploy` and then repeat the command for `trace-a`. Each creates a signed on-chain transaction. The CLI’s self-funded creation flow uses a proof and a zero fee. If it fails, check separately for a missing account, fee issues and proof errors. Sponsored `create-eoa` also requires an existing payer and two authorizations.
3. Confirm that the accounts exist. The [faucet](https://thru.org/docs/cli-reference/faucet-commands/) cannot create accounts. If needed, sign in to the [Developers Faucet](https://dev.thru.org/faucet) in a browser with GitHub or X. Select Betanet and **THRU**. Review the public EOA address and amount. [THRUSD cannot pay transaction fees](https://thru.org/docs/wallet/deposits-and-funding/). The limits were 1–10,000 raw units per request and 5 accepted attempts per Developers account in a rolling 60-second window. The 10,000-unit cap establishes no minimum funding requirement. Check the balance with `thru --url https://rpc.betanet.thru.org getbalance trace-deploy` and repeat for `trace-a`.
4. Refresh the deployment preview. Compare the targets, fee bid, file digests and public address for `trace-deploy`. After separate deployment approval, run only the verified command manually from the project root. The CLI handles upload and installation. Never repeat the command blindly after a timeout.
5. Once deployment finalizes, use `node program/betanet/preflight.mjs installed` to verify ownership, address binding, program and ABI bytes and temporary accounts. Manually confirm that `authorityAddress` belongs to the deployment payer. If upload cleanup fails, first inspect the installation signature and both buffer pairs.

## Transaction sequence

The sequence assumes a clean upload with the default 30,720-byte chunks. The 17 steps exclude EOA creation, faucet requests, negative scenarios and retries. Two new EOAs bring the total to at least 19 on-chain transactions.

| No. | Transaction | Expected result |
| ---: | --- | --- |
| 1 | Create program upload accounts | Program buffer and metadata account open |
| 2 | Write program chunk | 5,384 bytes |
| 3 | Finalize program upload | Buffer digest matches the binary |
| 4 | Create ABI upload accounts | Separate buffer and metadata account open |
| 5 | Write original ABI chunk | 7,219 bytes |
| 6 | Finalize ABI upload | Buffer digest matches the YAML |
| 7 | Invoke Public Manager and ABI Manager together | Permanent program and linked official ABI in one transaction |
| 8 | Close program upload accounts | First buffer pair removed |
| 9 | Close ABI upload accounts | Second buffer pair removed |
| 10 | Test 1 · Initialize(9) | Value 9, counter 0 |
| 11 | Test 2 · Add(1) | Value 10, counter 1 |
| 12 | Test 3 · Multiply(20) | Value 200, counter 2 |
| 13 | Test 4 · Subtract(29) | Value 171, counter 3 |
| 14 | Test 5 · Reset | Value 9, counter 4 |
| 15 | Test 6 · Add(3) | Value 12, counter 5 |
| 16 | Test 7 · Multiply(5) | Value 60, counter 6 |
| 17 | Test 8 · Add(17) | Value 77, counter 7 |

### Integration checks

Use the [integration script](../program/betanet/integration.mjs) only after an approved deployment. Set `A` to the public address of `trace-a` in `ta…` format, `N` to the test number (1–8) and `SIG` to the public `ts…` transaction signature for that step.

```bash
node program/betanet/integration.mjs prepare "$N" "$A"
# After approval, run the displayed command manually and wait for finalization.
node program/betanet/integration.mjs verify "$N" "$A" "$SIG"
```

Before each step, the previous account and WASM state must agree. Initialize requires a fresh proof. Before signing, verify that the displayed `trace-a` address matches `A`. For each successful call, check that exactly one event was emitted and verify the program, account order, transaction bytes, 58-byte account, 37-byte event and 25-byte WASM state. The historical account version’s slot and block offset must match the transaction. If historical data lags, repeat verification only. If a later write in the same slot obscures the earlier version, obtain an execution trace. Stop if verification fails.

The [Phase 2B acceptance criteria](runtime-validation.md) cover additional authorization, arithmetic boundary and rollback tests separately. The CLI may re-sign automatically after a stale nonce error. For previous failures, inspect nonce changes and actual transaction results. Redeployment, upgrades and cleanup after a failure require separate approval.
