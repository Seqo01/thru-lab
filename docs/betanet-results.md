# Thru Trace · Phase 2D Betanet integration results

**8/8 transactions finalized.** Final value **77**, counter **7**. The eight transactions consumed **301,154 CU** and cost **0 raw THRU** in total. All eight account states and eight events matched the WASM output byte for byte in both Node.js and Firefox.

26 December 2026, 16:37:45 UTC · Thru Betanet · Chain 2 · `https://rpc.betanet.thru.org`

The last write to the account occurred at slot `13859516`. The account at finalized slot `13860827` matched the latest RPC read. The initial value remained 9.

## Finalized transactions

The transition and event columns show value/counter pairs. CU, MU and SU measure compute, memory and state units consumed. Fees are in raw units. The VM error, execution result and user error code were all zero for every transaction.

| Step | Call | Observed transition | Slot/offset | CU | MU | SU | Fee | Decoded event | Thru Scan |
|---:|---|---|---|---:|---:|---:|---:|---|---|
| 1 | Initialize(9) | absent → 9/0 | 12478415/168 | 38517 | 3 | 1 | 0 | Initialize · 9/0 | [Transaction 1](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet) |
| 2 | Add(1) | 9/0 → 10/1 | 13859129/168 | 37559 | 3 | 0 | 0 | Add · 10/1 | [Transaction 2](https://scan.thru.org/tx/ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u?network=betanet) |
| 3 | Multiply(20) | 10/1 → 200/2 | 13859222/168 | 37525 | 3 | 0 | 0 | Multiply · 200/2 | [Transaction 3](https://scan.thru.org/tx/ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q?network=betanet) |
| 4 | Subtract(29) | 200/2 → 171/3 | 13859269/168 | 37527 | 3 | 0 | 0 | Subtract · 171/3 | [Transaction 4](https://scan.thru.org/tx/tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH?network=betanet) |
| 5 | Reset | 171/3 → 9/4 | 13859314/414 | 37443 | 3 | 0 | 0 | Reset · 9/4 | [Transaction 5](https://scan.thru.org/tx/tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T?network=betanet) |
| 6 | Add(3) | 9/4 → 12/5 | 13859363/168 | 37529 | 3 | 0 | 0 | Add · 12/5 | [Transaction 6](https://scan.thru.org/tx/ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5?network=betanet) |
| 7 | Multiply(5) | 12/5 → 60/6 | 13859435/168 | 37525 | 3 | 0 | 0 | Multiply · 60/6 | [Transaction 7](https://scan.thru.org/tx/tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x?network=betanet) |
| 8 | Add(17) | 60/6 → 77/7 | 13859516/168 | 37529 | 3 | 0 | 0 | Add · 77/7 | [Transaction 8](https://scan.thru.org/tx/tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J?network=betanet) |

The seven transactions after Initialize consumed 262,637 CU. Integration totals exclude deployment and the first failed Initialize attempt.

## Signatures and Thru Scan links

1. Initialize(9) · [tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet)
2. Add(1) · [ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u](https://scan.thru.org/tx/ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u?network=betanet)
3. Multiply(20) · [ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q](https://scan.thru.org/tx/ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q?network=betanet)
4. Subtract(29) · [tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH](https://scan.thru.org/tx/tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH?network=betanet)
5. Reset · [tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T](https://scan.thru.org/tx/tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T?network=betanet)
6. Add(3) · [ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5](https://scan.thru.org/tx/ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5?network=betanet)
7. Multiply(5) · [tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x](https://scan.thru.org/tx/tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x?network=betanet)
8. Add(17) · [tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J](https://scan.thru.org/tx/tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J?network=betanet)

## Verification method

- The SDK verified each signature against the raw transaction body and the public key of `trace-a`. All eight finalized RPC receipts were checked against the local signature and measurement records.
- For each transaction, the verifier read the account at the preceding slot and the execution slot. It checked the owner, authority, instruction bytes, account order, slot and block offset. Each subsequent step started from the previous transaction’s output.
- WASM received 25 zero bytes for the first step and the previous on-chain state for each subsequent step. Checks covered the 58-byte account and the single 37-byte event, including the operation, operand, initial value, current value and counter. Firefox also replayed all eight on-chain records.
- The five additional negative scenarios were not run. These eight successful transactions do not test rollback after a write.

## Deployment details and reproduction

- Program identifier `trace-phase2c-betanet-v1`.
- Program `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` and ABI `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5` matched the local bytes.
- Deployment authority `tavklVuz3qvUGTvrd6M5b4tQByUcYxkztloIaGk2IfKfX_`.
- Test fee payer `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud` and state account `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7`.
- WASM SHA-256 `1e2cb629e619eeaa0b5b8fc1d1a9a427f6880bad9f8f7f86d1b664487364488c`.

From the Ubuntu project root, run `node program/betanet/report.mjs` to fetch the transactions and account history again via RPC using the saved signatures. The command regenerates the measurements table and `program/build/betanet/browser.html`. Open that file in Firefox for the browser comparison. See the [test guide](live-integration.md).

## Deployment evidence

Multicall [tsmz1vX7amJwEniRZvQLiBPRejVk9iw1YGR2eiwFfcyjiiXuy7GVufaIb5H0E2-MF9D9Sv7ktF3qBf2okTvzzKDh3d](https://scan.thru.org/tx/tsmz1vX7amJwEniRZvQLiBPRejVk9iw1YGR2eiwFfcyjiiXuy7GVufaIb5H0E2-MF9D9Sv7ktF3qBf2okTvzzKDh3d?network=betanet) created the program and ABI. Slot 12471977, block offset 168, usage 2654937 CU, fee 0 raw units, VM error/result/user error 0/0/0. This transaction is excluded from the eight tests.

## First Initialize(9) attempt · failed

[tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C](https://scan.thru.org/tx/tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C?network=betanet) · slot/offset 12475134/168 · VM error/result (i64)/user error -765/-4/15 · CU/MU/SU 36468/1/0 · fee 0 · events 0.

Account absent → absent. Fee payer nonce 1 → 2. Proof slot 12474670, age at execution 464 slots. [Failure analysis and read-only trace command](initialize-failure.md).
