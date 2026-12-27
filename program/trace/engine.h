#ifndef TRACE_ENGINE_H
#define TRACE_ENGINE_H

#include <stddef.h>
#include <stdint.h>

enum { TRACE_VERSION = 1, TRACE_STATE_SIZE = 25 };

enum trace_op {
    TRACE_INITIALIZE = 1, TRACE_ADD, TRACE_SUBTRACT, TRACE_MULTIPLY, TRACE_RESET
};

enum trace_error {
    TRACE_OK = 0,
    TRACE_INVALID_OP = 1,
    TRACE_UNINITIALIZED = 2,
    TRACE_OVERFLOW = 3,
    TRACE_UNDERFLOW = 4,
    TRACE_ALREADY_INITIALIZED = 5,
    TRACE_INVALID_STATE = 6,
    TRACE_INVALID_ARGUMENT = 7,
    TRACE_INVALID_LENGTH = 8,
    TRACE_COUNTER_EXHAUSTED = 9
};

/* In-memory only. Never persist or compare struct padding. */
typedef struct {
    uint8_t version;
    uint64_t initial;
    uint64_t value;
    uint64_t count;
} trace_state;

uint32_t trace_apply(trace_state *state, uint8_t op, uint64_t operand);
uint32_t trace_encode(uint8_t *out, size_t len, const trace_state *state);
uint32_t trace_decode(trace_state *out, const uint8_t *bytes, size_t len);

/* In-place serialized transition for native and WASM hosts. */
uint32_t trace_step(uint8_t *bytes, size_t len, uint32_t op, uint64_t operand);

#endif
