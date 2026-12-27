#include "engine.h"
#include "bytes.h"

static uint32_t validate(const trace_state *s) {
    if (s->version == 0 && !s->value && !s->initial && !s->count)
        return TRACE_OK; /* The only canonical empty state. */
    if (s->version != TRACE_VERSION || (!s->count && s->value != s->initial))
        return TRACE_INVALID_STATE;
    return TRACE_OK;
}

uint32_t trace_apply(trace_state *s, uint8_t op, uint64_t n) {
    if (!s) return TRACE_INVALID_ARGUMENT;
    if (op < TRACE_INITIALIZE || op > TRACE_RESET) return TRACE_INVALID_OP;
    if (validate(s) != TRACE_OK) return TRACE_INVALID_STATE;
    if (op == TRACE_INITIALIZE) {
        if (s->version) return TRACE_ALREADY_INITIALIZED;
        s->version = TRACE_VERSION;
        s->initial = n;
        s->value = n;
        s->count = 0;
        return TRACE_OK;
    }
    if (!s->version) return TRACE_UNINITIALIZED;
    if (op == TRACE_RESET && n != 0) return TRACE_INVALID_ARGUMENT;
    if (s->count == UINT64_MAX) return TRACE_COUNTER_EXHAUSTED;

    uint64_t next;
    switch (op) {
    case TRACE_ADD:
        if (n > UINT64_MAX - s->value) return TRACE_OVERFLOW;
        next = s->value + n;
        break;
    case TRACE_SUBTRACT:
        if (n > s->value) return TRACE_UNDERFLOW;
        next = s->value - n;
        break;
    case TRACE_MULTIPLY:
        if (n && s->value > UINT64_MAX / n) return TRACE_OVERFLOW;
        next = s->value * n;
        break;
    case TRACE_RESET:
        next = s->initial;
        break;
    default:
        return TRACE_INVALID_OP;
    }
    /* No state writes until every check has passed. */
    s->value = next;
    ++s->count;
    return TRACE_OK;
}

uint32_t trace_encode(uint8_t *out, size_t len, const trace_state *s) {
    if (!out || !s) return TRACE_INVALID_ARGUMENT;
    if (len != TRACE_STATE_SIZE) return TRACE_INVALID_LENGTH;
    if (validate(s) != TRACE_OK) return TRACE_INVALID_STATE;
    out[0] = s->version;
    trace_write_le(out + 1, 8, s->initial);
    trace_write_le(out + 9, 8, s->value);
    trace_write_le(out + 17, 8, s->count);
    return TRACE_OK;
}

uint32_t trace_decode(trace_state *out, const uint8_t *bytes, size_t len) {
    if (!out || !bytes) return TRACE_INVALID_ARGUMENT;
    if (len != TRACE_STATE_SIZE) return TRACE_INVALID_LENGTH;
    const trace_state next = {
        bytes[0], trace_read_le(bytes + 1, 8),
        trace_read_le(bytes + 9, 8), trace_read_le(bytes + 17, 8)
    };
    if (validate(&next) != TRACE_OK) return TRACE_INVALID_STATE;
    *out = next;
    return TRACE_OK;
}

uint32_t trace_step(uint8_t *bytes, size_t len, uint32_t op, uint64_t n) {
    trace_state state;
    uint32_t err = trace_decode(&state, bytes, len);
    if (err) return err;
    if (op > UINT8_MAX) return TRACE_INVALID_OP;
    err = trace_apply(&state, (uint8_t)op, n);
    if (err) return err;
    return trace_encode(bytes, len, &state);
}
