# Thru Trace · Ubuntu development handoff

This document records an earlier development environment. Run commands from the repository root unless otherwise specified. For current setup instructions, see the [README](../README.md).

## Phase 2C · 23 December 2026 UTC

[Betanet preparation](betanet-deployment.md) was complete. Running `node program/betanet/deploy.mjs` from the project root checks the deployment and previews the command. At this stage, the network addresses were still unreserved and the program had yet to be deployed.

## Phase 2B · 23 December 2026 UTC

The [runtime validation and deployment plan](runtime-validation.md) describes the findings at this stage. The `c.beqz` instruction reproduced the GNU SIM failure. Four offline adapter tests passed. Testing on ThruVM required an accessible development network and a deployed program. No deployment took place during this phase.

## Phase 2A · 23 December 2026 UTC

- `src/trace/` provides read-only access to real Betanet data. `/lab` opens the earlier 3D simulation.
- The [C engine and direct-call adapter](state-engine.md) were linked using the official Thru 0.5.7 C SDK, picolibc and RISC-V GCC 15.2.0. [Setup and archive verification](development-environment.md) used the project-local `.qa/ubuntu/` directory.
- The output file `program/build/thruvm/bin/thru_trace_c.bin` was 5,384 bytes with SHA-256 digest `723b9159f3a5a9c0a07bce4674adaf1d1a5bfba6f5fca06383a737f809886cf1`. Two builds in separate output directories using the same source and tools produced identical bytes.
- **ThruVM execution remained unverified.** All tests below ran offline. No wallets were created, private keys read, transactions signed or broadcast, programs deployed or funds spent.

## Test results

| Check | Ubuntu result |
| --- | --- |
| npm and web app | `npm ci` completed, 8/8 tests passed and the TypeScript and Vite build succeeded. Vite still warned that the inspector chunk exceeded 500 kB. |
| Native C17 | 142/142 checks passed with GCC. |
| ABI | 3/3 tests passed. Thru CLI `0.5.7+e06bf265` analyzed nine types. The engine state, account and event occupied 25, 58 and 37 bytes respectively. |
| WASM | The standalone module passed 220/220 calls against the BigInt model. |
| WASI | The same 142 C checks passed. Node.js flagged WASI as experimental. |
| RISC-V C tests | GNU SIM 17.1 stopped at startup on an unsupported instruction at `0x10fa4`. The same test ELF passed 142/142 checks under QEMU 8.2.2. Only the engine and protocol ran. |
| Thru program | ELF64, little-endian, RISC-V, `_start=0x3000000`, `start=0x3000060`. No unresolved symbols. Checks covered the header, the final eight bytes and an exact match with the binary extracted from the ELF. |
| ThruVM | Both `unit-test` and `run-unit-test` returned `Nothing to be done` for the project and SDK. Zero VM tests ran. |

## Reproducing the checks in the original environment

Start a new Bash session in the repository root. The original environment already has the dependencies. For a clean npm installation, run `npm ci` after loading the environment.

```bash
# Run from the repository root
source .qa/ubuntu/env.sh
npm test
npm run build
cd program
make -f host.mk test abi wasm wasi
make -f adapter.mk adapter
HOME="$PWD/../.qa/ubuntu/cli-home" thru --quiet abi analyze --files trace.abi.yaml
make -f GNUmakefile
make -f GNUmakefile check-binary
make -f GNUmakefile unit-test
make -f GNUmakefile run-unit-test
```

For an additional RV64 engine test, run these commands in `program/`. These checks cover the engine only and skip the program adapter and on-chain system calls.

```bash
"$RISCV_TOOLCHAIN_ROOT/bin/riscv64-unknown-elf-gcc" -std=c17 -Wall -Wextra \
  -Wpedantic -Wconversion -Werror -O2 -Itrace -specs=sim.specs \
  tests/test_engine.c trace/engine.c trace/protocol.c -o build/test-engine-rv.elf
qemu-riscv64 build/test-engine-rv.elf
```

## Scope of validation

The [VM overview](https://thru.org/docs/spec/vm/overview/) specifies a four-byte trailer. Both the [detailed format specification](https://thru.org/docs/spec/vm/executable-format/) and the [0.5.7 linker script](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/config/link.ld) specify eight zero bytes. The [static check](../program/tests/check-binary.mjs) follows those two sources.

The CLI, SDK and toolchain reviewed here provided no local ThruVM runner with the transaction and account context this program needs. Replay in the [debugging guide](https://thru.org/docs/program-development/debugging/) requires an existing transaction. The next integration step was to test account creation proofs, authorization and ownership checks, event bytes and rollback on failure in a suitable VM environment. Multicall and deployment were outside this phase’s scope.
