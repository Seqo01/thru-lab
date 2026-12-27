# Run from program/. No Thru installation needed for these targets.
HOST_CC ?= cc
WASM_CC ?= clang
# Clang can lower checked 64-bit multiplication to __multi3. Ubuntu ships
# the freestanding wasm32 compiler builtins in the WASI resource directory.
WASM_BUILTINS ?= $(wildcard $(shell $(WASM_CC) --target=wasm32-wasi -print-libgcc-file-name))
WASI_FLAGS ?=
WARN := -std=c17 -Wall -Wextra -Wpedantic -Wconversion -Werror
HEADERS := trace/engine.h trace/bytes.h trace/protocol.h
.PHONY: test wasm wasi abi

test: build/test-engine
	./build/test-engine

build/test-engine: tests/test_engine.c trace/engine.c trace/protocol.c $(HEADERS)
	mkdir -p build
	$(HOST_CC) $(WARN) -O2 -Itrace tests/test_engine.c trace/engine.c trace/protocol.c -o $@

abi:
	node --test tests/abi.test.mjs

wasm: build/trace.wasm
	node tests/wasm.mjs

build/trace.wasm: trace/engine.c trace/engine.h trace/bytes.h host.mk
	mkdir -p build
	$(WASM_CC) $(WARN) --target=wasm32 -O2 -ffreestanding -nostdlib -Wl,--no-entry -Wl,--export=trace_step -Wl,--export=__heap_base -Wl,--export-memory trace/engine.c $(WASM_BUILTINS) -o $@

wasi: build/test_engine.wasm
	node tests/wasi.mjs

build/test_engine.wasm: tests/test_engine.c trace/engine.c trace/protocol.c $(HEADERS) host.mk
	mkdir -p build
	$(WASM_CC) $(WARN) --target=wasm32-wasi $(WASI_FLAGS) -O2 -Itrace tests/test_engine.c trace/engine.c trace/protocol.c -o $@
