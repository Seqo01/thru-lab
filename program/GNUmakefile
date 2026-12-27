THRU_C_SDK_DIR ?= $(HOME)/.thru/sdk/c/thru-sdk
RISCV_TOOLCHAIN_ROOT ?= $(HOME)/.thru/sdk/toolchain
RISCV_SYSROOT ?= $(RISCV_TOOLCHAIN_ROOT)/picolibc/thruvm
include $(THRU_C_SDK_DIR)/thru_c_program.mk

.PHONY: check-binary
check-binary: bin
	node tests/check-binary.mjs "$(OBJDIR)/bin/thru_trace_c" "$(OBJCOPY)" "$(OBJDUMP)"
