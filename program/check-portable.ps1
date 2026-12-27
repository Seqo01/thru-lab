# Run with Zig 0.14.1 and a v0.5.7 SDK source release. Does not install tools.
param(
    [Parameter(Mandatory=$true)][string] $ZigPath,
    [Parameter(Mandatory=$true)][string] $SdkSourceRoot
)
$ErrorActionPreference = 'Stop'
$compiler = (Resolve-Path -LiteralPath $ZigPath).Path
$sdk = (Resolve-Path -LiteralPath $SdkSourceRoot).Path
if (!(Test-Path -LiteralPath (Join-Path $sdk 'thru-sdk/c/tn_sdk.h'))) {
    throw 'SdkSourceRoot must contain thru-sdk/c/tn_sdk.h'
}
$flags = @('-std=c17','-Wall','-Wextra','-Wpedantic','-Wconversion','-Werror','-O2')

function Invoke-TraceCompile {
    & $compiler cc @flags @args
    if ($LASTEXITCODE -ne 0) { throw "Compilation failed for $args" }
}

Push-Location -LiteralPath $PSScriptRoot
try {
    New-Item -ItemType Directory -Path build -Force | Out-Null
    Invoke-TraceCompile -target wasm32-freestanding -ffreestanding -nostdlib `
        '-Wl,--no-entry' '-Wl,--export=trace_step' '-Wl,--export=__heap_base' '-Wl,--export-memory' `
        trace/engine.c -o build/trace.wasm
    Invoke-TraceCompile -target wasm32-wasi -Itrace tests/test_engine.c trace/engine.c trace/protocol.c `
        -o build/test_engine.wasm

    # Compile only. Zig supplies headers for LP64. This does not link a Thru VM binary.
    foreach ($source in @('engine','protocol','program')) {
        Invoke-TraceCompile -target riscv64-linux-musl '-mcpu=generic_rv64+m+c+zba+zbb+zbc+zbs+zknh' `
            -mabi=lp64 -DTHRU_VM=1 -ffreestanding -fno-stack-protector -isystem $sdk `
            -c "trace/$source.c" -o "build/$source.rv64.o"
    }
    node tests/wasi.mjs
    if ($LASTEXITCODE -ne 0) { throw 'C tests failed on WASI' }
    node tests/wasm.mjs
    if ($LASTEXITCODE -ne 0) { throw 'WASM check failed' }
    node --test tests/abi.test.mjs
    if ($LASTEXITCODE -ne 0) { throw 'ABI check failed' }
} finally {
    Pop-Location
}
