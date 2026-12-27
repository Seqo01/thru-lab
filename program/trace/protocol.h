#ifndef TRACE_PROTOCOL_H
#define TRACE_PROTOCOL_H

#include "engine.h"

enum {
    TRACE_ACCOUNT_V1 = 1, TRACE_EVENT_V1 = 1, TRACE_AUTH_SIZE = 32,
    TRACE_STATE_OFFSET = 1 + TRACE_AUTH_SIZE,
    TRACE_ACCOUNT_SIZE = TRACE_STATE_OFFSET + TRACE_STATE_SIZE,
    TRACE_EVENT_SIZE = 12 + TRACE_STATE_SIZE
};

enum trace_runtime_error {
    TRACE_INVALID_INDEX = 10, TRACE_NOT_WRITABLE, TRACE_WRONG_OWNER,
    TRACE_UNAUTHORIZED, TRACE_INVALID_PROOF, TRACE_CREATE_FAILED,
    TRACE_WRITE_FAILED, TRACE_RESIZE_FAILED, TRACE_EVENT_FAILED,
    TRACE_UNSUPPORTED_CALL, TRACE_ACCOUNT_UNAVAILABLE
};

typedef struct {
    uint8_t op;
    uint16_t index;
    uint64_t operand;
    const uint8_t *proof;
    uint32_t proof_size;
} trace_instruction;

uint32_t trace_parse(trace_instruction *out, const uint8_t *data, size_t len);
uint32_t trace_load(trace_state *out, const uint8_t *data, size_t len,
                    const uint8_t authority[TRACE_AUTH_SIZE]);
uint32_t trace_store(uint8_t data[TRACE_ACCOUNT_SIZE], const uint8_t authority[TRACE_AUTH_SIZE],
                     const trace_state *state);
uint32_t trace_event(uint8_t data[TRACE_EVENT_SIZE], const trace_instruction *ins,
                     const trace_state *state);

#endif
