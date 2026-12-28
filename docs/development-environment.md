# C development environment

## Ubuntu 24.04 · Phase 2A · 23 December 2026

See the [Ubuntu results and reproduction steps](ubuntu-handoff.md) for this checkout. The 22 December entry below covers the previous Windows environment.

### Ubuntu setup

The build environment ran Ubuntu 24.04.5 LTS on x86-64 with glibc 2.39 and ext4. The [Thru DevKit](https://thru.org/docs/program-development/setting-up-thru-devkit/) requires x86-64 and glibc 2.38 or later for the Linux C toolchain. GMP, MPFR, MPC and zlib were already installed. The project uses Node.js 24 or later.

Because `sudo` required a password on this machine, the setup used APT to download packages from the Ubuntu archive and `dpkg-deb -x` to extract them into `.qa/ubuntu/host` within the project. System packages and shell profiles remained unchanged. The build used GNU Make 4.3, GCC 13.3.0, Git 2.43.0, Clang and LLD 18.1.3. The local GCC installation also included the `cpp-13-x86-64-linux-gnu` package’s `cc1` executable.

The Linux x64 archive for [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) matched its published SHA-256 digest. npm 11.21.3 used the project lockfile. The CLI and SDK versions matched the project’s `@thru/sdk` version 0.5.7. The table lists the SHA-256 digests used to verify the [Thru v0.5.7 release archives](https://api.github.com/repos/Unto-Labs/thru/releases/tags/v0.5.7).

| Archive | SHA-256 |
| --- | --- |
| `thru-cli-Linux-x86_64-v0.5.7.tar.gz` | `7912038896c5d40710ffbbeebe01032c09a15fe9419d2dd760c95ff762b63b3a` |
| `thru-program-sdk-c-v0.5.7.tar.gz` | `8f1da0ac3298bd7f838586576f7ea1670c0d48e68f52f30d004a9c45b45d05c3` |
| `thru-toolchain-Linux-x86_64-v0.5.7.tar.gz` | `7470160d3714dce1e0e7836d02aabaab24666845b8eb2400d4a0455d5595833a` |

Extract the CLI into `.qa/ubuntu/bin`. Strip the top-level directory from each of the SDK and toolchain archives and extract them into `.qa/ubuntu/sdk/c` and `.qa/ubuntu/sdk/toolchain` respectively. Run the local equivalent of the [CLI’s SDK build](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/dev/sdk.rs) from the repository root.

```bash
source .qa/ubuntu/env.sh
make -C .qa/ubuntu/sdk/c BASEDIR="$PWD/.qa/ubuntu/sdk/c/" BUILDDIR=thru-sdk all lib include
```

Git ignores `.qa/`. To reproduce the local `env.sh` settings, run these commands from the repository root.

```bash
root="$PWD/.qa/ubuntu"
export PATH="$root/node-v24.24.0-linux-x64/bin:$root/host/usr/bin:$root/bin:$PATH"
export LD_LIBRARY_PATH="$root/host/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export THRU_C_SDK_DIR="$root/sdk/c/thru-sdk"
export RISCV_TOOLCHAIN_ROOT="$root/sdk/toolchain"
export RISCV_SYSROOT="$RISCV_TOOLCHAIN_ROOT/picolibc/thruvm"
export WASI_FLAGS="--sysroot=$root/host/usr"
```

Ubuntu Clang 18 emits a call to `__multi3` for checked 64-bit multiplication. [host.mk](../program/host.mk) links only the required compiler routines into the standalone WASM target. The Ubuntu `libclang-rt-18-dev-wasm32` package places the archive in the WASI directory. The test verifies that the standalone module imports no functions. The separate `wasi` target builds the C tests with `wasi-libc` and runs them using Node’s experimental WASI support.

## Previous development environment

**Phase 2A · 22 December 2026** · Windows x64, OS build 26300. [State engine and ABI](state-engine.md)

## What ran here

| Component | Evidence and status |
| --- | --- |
| Host | AMD Ryzen 7 9700X. Windows reports firmware virtualization enabled, a hypervisor present and the CIM SLAT field false. The field alone does not establish whether WSL2 will start. |
| WSL | `wsl.exe` exists. Both `wsl --status` and `wsl -l -v` reported WSL is not installed. No distribution or Windows feature was installed. |
| Visual Studio | Build Tools 2022, developer prompt 17.14.47, x64 MSVC tools 14.44.35207. Discovered via vswhere. Native C17 compilation and linking succeeded with /W4 /WX. Windows Device Guard blocked the resulting test_engine.exe. No native test pass is claimed. |
| Thru CLI | No global installation found. npm installed `thru@0.5.7` and `thru-win32-x64@0.5.7` under `.qa/phase2`. Windows Application Control blocked the executable, including --version. CLI ABI analysis remains pending. |
| C SDK | Official v0.5.7 ZIP verified against the release SHA-256 and extracted under `.qa/phase2/sdk`. The headers were used successfully. This source release is separate from a complete CLI-installed build environment. |
| GNU Make and official RISC-V tools | No make, cross-GCC or Thru sysroot found on PATH or under the default SDK location. No Docker or Podman command detected. The official release has Linux x86-64 and macOS arm64 toolchain archives. No Windows toolchain archive was listed. |
| Portable Clang | Verified project-local Zig 0.14.1, Clang 19.1.7 with wasm32 and riscv64 targets. No machine PATH changes. |
| RV64 | Successfully compiled engine.c, protocol.c and program.c to separate little-endian ELF64 RISC-V objects with the official SDK headers. This used Zig's riscv64-linux-musl header environment, LP64, freestanding compilation and RV64IMC plus Zba/Zbb/Zbc/Zbs/Zknh. No official picolibc link, Thru .bin or VM execution. |
| WASM | Built import-free trace.wasm and exercised 220 calls against a BigInt model. Compiled the C test suite separately for WASI. All 142 checks passed on Node 26.13.0. Node reports its WASI API as experimental. |
| ABI | Three offline tests passed with the existing `@thru/sdk/abi` 0.5.7 reflector, covering five instruction variants, account/event layouts and all 20 errors. This does not exercise the Thru runtime. |
| Web regression | All eight existing tests, TypeScript and Vite production build passed. The existing large inspector chunk warning remains. No frontend code changed. |

No wallet, authentication, credentials, transaction submission or program deployment was involved. The local tools are ignored by Git. Build artifacts live in `program/build/`.

## Repeat the portable checks

Use Node 24+ for the existing project and run `npm ci` at the project root on a fresh checkout. The SDK reflector is already a dependency. Run the following in PowerShell from the repository root with the verified local tools.

```powershell
.\program\check-portable.ps1 -ZigPath .qa/phase2/zig-x86_64-windows-0.14.1/zig.exe -SdkSourceRoot .qa/phase2/sdk/thru-program-sdk-c-v0.5.7
node --test program/tests/abi.test.mjs
npm test
npm run build
```

The script compiles both WASM targets and the three RV64 objects, then runs the WASI suite, standalone WASM checks and ABI tests. The separate ABI command is useful without a compiler. The script does not install tools. For another machine, extract these archives into a local tools directory and pass their actual paths. Verify digests with `Get-FileHash -Algorithm SHA256` against the publishers' release metadata.

| Download | SHA-256 of tested archive |
| --- | --- |
| [Thru SDK 0.5.7 ZIP](https://github.com/Unto-Labs/thru/releases/download/v0.5.7/thru-program-sdk-c-v0.5.7.zip) | `1f586a8c76c85603b14bb9b6ac1cb0d4e885c7e9ebcbc331d7abc06edf7d2588` |
| [Zig 0.14.1 Windows x64](https://ziglang.org/download/0.14.1/zig-x86_64-windows-0.14.1.zip) | `554f5378228923ffd558eac35e21af020c73789d87afeabf4bfd16f2e6feed2c` |

Sources are the [Thru release](https://github.com/Unto-Labs/thru/releases/tag/v0.5.7) and [Zig download index](https://ziglang.org/download/index.json).

### Native Windows build

Use an x64 Native Tools Command Prompt for VS 2022. These commands are for Command Prompt, starting at the project root.

```bat
cd program
if not exist build mkdir build
cl /nologo /std:c17 /W4 /WX /O2 /Itrace /Fobuild\ /Fe:build\test_engine.exe trace\engine.c trace\protocol.c tests\test_engine.c
build\test_engine.exe
```

The last line requires a host policy that permits the executable. If the device is managed, request approval from the administrator or use an approved Linux development environment. Leave application control enabled. The WASI test result is recorded separately.

## Complete the official Thru build environment

### Choose a host

The simplest documented Linux target is an x86-64 Ubuntu 24.04 machine or VM with glibc 2.38 or newer, internet access, curl and sudo. A Linux ARM CLI package alone does not provide the x86-64 C toolchain. The release also provides a Darwin arm64 toolchain. WSL2 with an x86-64 Ubuntu 24.04 distribution is a candidate on this PC. It has not been verified here.

### Windows steps requiring an administrator

WSL2 requires virtualization, SLAT and Virtual Machine Platform. The simplified install requires Windows 10 version 2004 build 19041 or newer, or Windows 11. Save work before restarting. If using an existing Linux host, skip these Windows steps.

1. Open PowerShell as Administrator. Check the online distribution names, then install Ubuntu 24.04 using the exact listed name.

   ```powershell
   wsl --list --online
   wsl --install -d Ubuntu-24.04
   ```

2. Restart Windows when prompted. Launch Ubuntu and finish the distribution's local user setup. Check the WSL version in PowerShell.

   ```powershell
   wsl --status
   wsl --list --verbose
   ```

3. If the distribution shows version 1, run `wsl --set-version Ubuntu-24.04 2` using the installed name, then verify again. If installation is denied or virtualization prerequisites fail, consult the administrator or use the Linux VM option. No security policy change is required by this project.

See [Microsoft installation](https://learn.microsoft.com/en-us/windows/wsl/install), [manual feature requirements](https://learn.microsoft.com/en-us/windows/wsl/install-manual) and [troubleshooting](https://learn.microsoft.com/en-us/windows/wsl/troubleshooting).

### Linux prerequisites and CLI

Run inside the chosen Linux environment. Use a native Linux Node and npm installation. The npm CLI package requires Node 18+, while this project's tests use Node 24+. The compiler needs GMP, MPFR, MPC and zlib. GNU Make, Bash and standard Unix build utilities are used by the SDK. No particular minimum Make version was established. Clang plus matching LLD provides the optional freestanding WASM build.

```bash
uname -m
getconf GNU_LIBC_VERSION
sudo apt update
sudo apt install -y build-essential make bash curl ca-certificates git libgmp10 libmpfr6 libmpc3 zlib1g clang lld wasi-libc libclang-rt-18-dev-wasm32
node --version
npm --version
make --version
clang --print-targets | grep wasm32
wasm-ld --version
npm install -g thru@0.5.7
thru --version
thru dev toolchain install
thru dev sdk install c
```

Use a user-writable npm prefix. Check the installed DevKit release before relying on its ABI. No CLI login or account setup is part of this build. The prebuilt CLI avoids needing Rust and Buf. The official C toolchain contains the RISC-V compiler and binutils, with a Thru picolibc sysroot. [DevKit guide](https://thru.org/docs/program-development/setting-up-thru-devkit/) · [SDK build hook](https://thru.org/docs/sdks/c-reference/build-integration/) · [Compiler configuration](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/config/machine/thruvm.mk)

### Linux verification and build

This example uses the [standard DevKit installation](https://thru.org/docs/sdks/c-reference/build-integration/). For a project-local setup, follow the [Ubuntu handoff guide](ubuntu-handoff.md).

```bash
export THRU_C_SDK_DIR="$HOME/.thru/sdk/c/thru-sdk"
export RISCV_TOOLCHAIN_ROOT="$HOME/.thru/sdk/toolchain"
export RISCV_SYSROOT="$RISCV_TOOLCHAIN_ROOT/picolibc/thruvm"
test -f "$THRU_C_SDK_DIR/thru_c_program.mk"
test -d "$RISCV_SYSROOT/include"
"$RISCV_TOOLCHAIN_ROOT/bin/riscv64-unknown-elf-gcc" --version || "$RISCV_TOOLCHAIN_ROOT/bin/riscv64-none-elf-gcc" --version
cd program
make -f host.mk test
make -f host.mk abi
make -f host.mk wasm
make -f host.mk wasi
thru abi analyze --files trace.abi.yaml
make -f GNUmakefile
make -f GNUmakefile check-binary
```

The host targets are deliberately separate from the SDK's GNUmakefile. Native tests require only a hosted C17 compiler and GNU Make. The standalone WASM build uses Clang with wasm32 code generation, no libc, no entry point, exported memory and [wasm-ld](https://lld.llvm.org/WebAssembly.html). The separate hosted C tests on WASI require a WASI libc such as the one supplied by Zig. The official program build uses the SDK entry assembly, linker script and tn_sdk library through [Local.mk](../program/trace/Local.mk).

The remaining deployment prerequisites and security checks are in the [state engine guide](state-engine.md#before-any-deployment). Stop at local compilation for Phase 2A.
