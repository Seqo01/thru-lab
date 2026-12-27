#include "protocol.h"
#include "bytes.h"

uint32_t trace_parse(trace_instruction *out, const uint8_t *data, size_t len) {
    if (!out || !data) return TRACE_INVALID_ARGUMENT;
    if (len < 3) return TRACE_INVALID_LENGTH;
    trace_instruction ins = {data[0], (uint16_t)trace_read_le(data + 1, 2), 0, NULL, 0};
    switch (ins.op) {
    case TRACE_INITIALIZE:
        if (len < 15) return TRACE_INVALID_LENGTH;
        ins.proof_size = (uint32_t)trace_read_le(data + 11, 4);
        if (ins.proof_size != len - 15) return TRACE_INVALID_LENGTH;
        if (!ins.proof_size) return TRACE_INVALID_PROOF;
        ins.proof = data + 15;
        ins.operand = trace_read_le(data + 3, 8);
        break;
    case TRACE_ADD:
    case TRACE_SUBTRACT:
    case TRACE_MULTIPLY:
        if (len != 11) return TRACE_INVALID_LENGTH;
        ins.operand = trace_read_le(data + 3, 8);
        break;
    case TRACE_RESET:
        if (len != 3) return TRACE_INVALID_LENGTH;
        break;
    default:
        return TRACE_INVALID_OP;
    }
    *out = ins;
    return TRACE_OK;
}

uint32_t trace_load(trace_state *out, const uint8_t *data, size_t len,
                    const uint8_t authority[TRACE_AUTH_SIZE]) {
    if (!out || !data || !authority) return TRACE_INVALID_ARGUMENT;
    if (len != TRACE_ACCOUNT_SIZE) return TRACE_INVALID_LENGTH;
    if (data[0] != TRACE_ACCOUNT_V1 || data[TRACE_STATE_OFFSET] != TRACE_VERSION)
        return TRACE_INVALID_STATE;
    for (unsigned i = 0; i < TRACE_AUTH_SIZE; ++i)
        if (data[1 + i] != authority[i]) return TRACE_UNAUTHORIZED;
    return trace_decode(out, data + TRACE_STATE_OFFSET, TRACE_STATE_SIZE);
}

uint32_t trace_store(uint8_t data[TRACE_ACCOUNT_SIZE], const uint8_t authority[TRACE_AUTH_SIZE],
                     const trace_state *state) {
    if (!data || !state || !authority) return TRACE_INVALID_ARGUMENT;
    if (!state->version) return TRACE_UNINITIALIZED;
    uint32_t err = trace_encode(data + TRACE_STATE_OFFSET, TRACE_STATE_SIZE, state);
    if (err) return err;
    data[0] = TRACE_ACCOUNT_V1;
    for (unsigned i = 0; i < TRACE_AUTH_SIZE; ++i) data[1 + i] = authority[i];
    return TRACE_OK;
}

uint32_t trace_event(uint8_t data[TRACE_EVENT_SIZE], const trace_instruction *ins,
                     const trace_state *state) {
    if (!data || !ins || !state) return TRACE_INVALID_ARGUMENT;
    if (!state->version) return TRACE_UNINITIALIZED;
    uint32_t err = trace_encode(data + 12, TRACE_STATE_SIZE, state);
    if (err) return err;
    data[0] = TRACE_EVENT_V1;
    trace_write_le(data + 1, 2, ins->index);
    data[3] = ins->op;
    trace_write_le(data + 4, 8, ins->operand);
    return TRACE_OK;
}
