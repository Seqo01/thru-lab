# Offline host tests only. Requires v0.5.7 CLI, C SDK headers and npm ci.
include host.mk
THRU_C_SDK_DIR ?= $(HOME)/.thru/sdk/c/thru-sdk
.PHONY: adapter
adapter: build/trace.wasm
	mkdir -p build/cli-home build/abi-js
	HOME="$(CURDIR)/build/cli-home" thru --quiet abi codegen -f trace.abi.yaml -l typescript -o build/abi-ts
	../node_modules/.bin/tsc --target es2022 --module commonjs --skipLibCheck --outDir build/abi-js build/abi-ts/trace/program/engine/types.ts
	printf '%s\n' '{"type":"commonjs"}' > build/abi-js/package.json
	$(HOST_CC) $(WARN) -O2 -Itrace -isystem "$(THRU_C_SDK_DIR)/include" tests/adapter.c trace/program.c trace/engine.c trace/protocol.c -o build/adapter
	node --test tests/adapter.test.mjs
