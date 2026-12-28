# Phase 2D · Live ThruVM integration tests

## The remaining seven steps

[Initialize(9)](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet) finalized at slot 12,478,415. The account and event matched the WASM output, with value 9 and counter 0. The [earlier failed attempt](initialize-failure.md) is recorded separately. Do not repeat Initialize or the deployment command.

Running the following command manually starts the [script](../program/betanet/run-remaining.mjs) that signs and submits Betanet steps 2–8 using `trace-a`. Never run two copies at once.

```bash
.qa/ubuntu/node-v24.24.0-linux-x64/bin/node program/betanet/run-remaining.mjs --send-2-to-8
```

- At startup, the script verifies the saved Initialize signature via RPC. Before each new step it checks the program, ABI, authority, fee payer and current account data. The fee bid is 0 raw units.
- The CLI only signs. The script checks the signed bytes and saves the public signature to disk before submitting. It makes exactly one SendTransaction call per new transaction. It never re-signs or resubmits automatically.
- At each step, the script polls for finalization and historical account data for up to about 120 seconds using read-only requests. It stops before signing the next step if the signature is incorrect, submission fails, the VM returns an error or the event or state differs from the expected result.
- Within `program/build/betanet/`, each step has a `.signature` file, finalized transaction metrics in `.metrics.json` and a verified result in `N.json`. Keep these files. If you manually restart the command after an interruption, the script only verifies existing signatures. If all pass, it continues with the next unsent step. A failed or ambiguous record stops the run.
- After confirming the target value of 77 and counter of 7, the script regenerates the [results report](betanet-results.md) and browser comparison. The report gives separate totals for all eight successful steps and the final seven. It skips the additional negative scenarios.

Each run rebuilds the [results report](betanet-results.md) from verified signatures. [Phase 2C](betanet-deployment.md) records the earlier preparation. Deployment is complete. Do not upload the program or ABI again.

## Initial conditions

On 23 December 2026 UTC, checks on Betanet chain 2 confirmed the program and ABI bytes, version 0, revision 0 and the authority of `trace-deploy`. The test account `trace-a` was an active EOA with 10,000 raw units. The derived permanent state account was still absent. The first preview fetched a fresh creation proof. No transaction was signed or submitted at this stage. A deployment receipt alone cannot establish that a Trace call executed.

- RPC `https://rpc.betanet.thru.org`
- Program `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V`
- Official ABI `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5`
- Sole test fee payer `trace-a` → `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud`
- Permanent state account → `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7`

The installed tools were Node 24.24.0, Thru CLI 0.5.7+e06bf265, SDK and programs 0.5.7. The tests require the locked project dependencies and [Ubuntu build outputs](ubuntu-handoff.md). For the official RPC only, the [network module](../program/betanet/network.mjs) passes the `THRU_API_KEY` environment variable to the SDK when available. It was unset during this session. Keep the key out of console output, command arguments, the browser and files. See [Thru API access and rate limits](https://thru.org/docs/api-ref/rate-limits/).

## Offline tests and read-only checks

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PWD/.qa/ubuntu/bin:$PATH"
node --test program/betanet/*.test.mjs
node program/betanet/preflight.mjs installed
```

The table shows the planned values. See the [RPC report](betanet-results.md) for actual results.

| N | Instruction | Expected value/counter | Instruction bytes in hex |
|---|---|---|---|
| 1 | Initialize(9) | 9/0 | `0102000900000000000000` + u32 LE length + fresh proof |
| 2 | Add(1) | 10/1 | `0202000100000000000000` |
| 3 | Multiply(20) | 200/2 | `0402001400000000000000` |
| 4 | Subtract(29) | 171/3 | `0302001d00000000000000` |
| 5 | Reset | 9/4 | `050200` |
| 6 | Add(3) | 12/5 | `0202000300000000000000` |
| 7 | Multiply(5) | 60/6 | `0402000500000000000000` |
| 8 | Add(17) | 77/7 | `0202001100000000000000` |

Do not resubmit after a timeout, rate limit or delay in finalization or account history. If you know the signature, rerun only `node program/betanet/integration.mjs verify "$N" "$SIG"`. Otherwise, check the fee payer’s history and the state account on [Thru Scan](https://scan.thru.org/?network=betanet) first. Stop on any unexpected result. Run the success sequence only once. You can repeat verification later using the signatures.

## Evidence and browser comparison

```bash
node program/betanet/report.mjs
firefox "$PWD/program/build/betanet/browser.html"
```

- The [verifier](../program/betanet/integration.mjs) saves accepted public records in `program/build/betanet/STEP.json`. It refuses to overwrite an existing step with a different record. Git ignores the build directory. Save the public signatures before cleaning it. To reconstruct the records, run `verify` for each step with its signature.
- The [report script](../program/betanet/report.mjs) reads only the signatures from the JSON files. It fetches each raw transaction, result and historical account again via RPC. It checks the program, fee payer, chain, account order, instruction, limits, fee and finalized height. It verifies that the account was initially absent and that each write occurred at the corresponding slot and block offset. It checks continuity across states and slots. Other writes in the same slot or missing historical data make the result inconclusive.
- Success requires zero values for the VM error, execution result and user error. Checks cover the program’s 58-byte account, owner, version, authority address and 25-byte state. The verifier compares the single event’s emitter, call index 0, program index 1 and all 37 payload bytes. It decodes the operation, operand, initial value, current value and counter. The fee from the transaction body is recorded separately from actual CU/MU/SU usage.
- The [WASM model](../program/betanet/plan.mjs) uses the previous 25 state bytes from the chain, starting with zeroes for the first transaction. The local HTML page runs the same WASM file offline in the browser. **On-chain** rows compare the output with the resulting account and event. **Offline** rows check the plan. The Firefox result is not written to Markdown automatically. Reopen the page after generating each report.

## Optional negative tests

All eight main calls should succeed. Each test below requires its own transaction and approval. Only after verifying step 8 at state 77/7, follow the same preview, manual execution and `verify` process for one test at a time. The CLI may report an error. Use the actual transaction signature from the error output. An attempt that never reached the chain provides no valid evidence.

```bash
N=auth && node program/betanet/integration.mjs prepare "$N"
N=readonly && node program/betanet/integration.mjs prepare "$N"
N=add-max && node program/betanet/integration.mjs prepare "$N"
N=mul-max && node program/betanet/integration.mjs prepare "$N"
N=sub-zero && node program/betanet/integration.mjs prepare "$N"
```

- For `auth`, `trace-a` requests Add(1) at the **unused** Trace address derived from the deployment authority’s public address. The payer stays the same. Expect code 13 from the PDA authorization check. Verify that the target is absent both before and after the call. The test avoids attempts to modify another user’s existing account.
- For `readonly`, expect code 11 on a read-only state account. Both authorization checks run in the C adapter, outside the WASM arithmetic model.
- At value 77, `add-max` and `mul-max` use the smallest operands that cause overflow. Expect code 3. The `sub-zero` test subtracts 78 and expects code 4. This preserves the final state of the main sequence without another successful write. Offline tests cover the exact lower bound of 0, the u64 maximum and counter exhaustion.
- For a direct C call, expect VM error `-765`, error program index 1, signed execution result `-4` and the expected program error as the user code. Any other error fails the test. Account data, balance and counter must remain unchanged, with no persistent events. Assess the payer’s nonce and fee separately. See [Thru transaction execution rules](https://thru.org/docs/spec/runtime/transaction-execution/).
- These failures occur before a write. Verifying rollback after a write requires a trace showing that the [C entry point](../program/trace/program.c) wrote the data before a later failure, such as an event emission error. The [Phase 2B criteria](runtime-validation.md) apply. The local adapter requesting code 18 on event failure does not establish VM rollback.

## Validation during this phase

On Ubuntu, 7 offline Betanet tests, 8 application tests, 142 native C checks, 3 ABI tests, 4 adapter tests and 220 WASM/BigInt calls passed. All 8 offline rows matched in Firefox. The script blocked preparation of step 2 before state account creation. See the latest report for live integration results.

```bash
npm test
node --test program/betanet/offline.test.mjs
export THRU_C_SDK_DIR="$PWD/.qa/ubuntu/sdk/c/thru-sdk"
export PATH="$PWD/.qa/ubuntu/host/usr/bin:$PATH"
export LD_LIBRARY_PATH="$PWD/.qa/ubuntu/host/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
make -C program -f host.mk test abi wasm
make -C program -f adapter.mk adapter
```
