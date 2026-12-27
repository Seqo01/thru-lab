#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "protocol.h"

static unsigned checks;

#define CHECK(expr) do { \
    ++checks; \
    if (!(expr)) { \
        fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #expr); \
        exit(EXIT_FAILURE); \
    } \
} while (0)

static int equal(const trace_state *a, const trace_state *b) {
    return a->version == b->version && a->initial == b->initial &&
           a->value == b->value && a->count == b->count;
}

static void unchanged(trace_state state, uint8_t op, uint64_t n, uint32_t expected) {
    const trace_state before = state;
    uint8_t wire[TRACE_STATE_SIZE], snapshot[TRACE_STATE_SIZE];
    CHECK(trace_encode(wire, sizeof wire, &state) == TRACE_OK);
    memcpy(snapshot, wire, sizeof wire);
    CHECK(trace_apply(&state, op, n) == expected);
    CHECK(equal(&before, &state));
    CHECK(trace_step(wire, sizeof wire, op, n) == expected);
    CHECK(memcmp(snapshot, wire, sizeof wire) == 0);
}

static void arithmetic(void) {
    trace_state s = {0};
    unchanged(s, TRACE_ADD, 1, TRACE_UNINITIALIZED);
    unchanged(s, TRACE_RESET, 0, TRACE_UNINITIALIZED);
    unchanged(s, 0, 1, TRACE_INVALID_OP);
    CHECK(trace_apply(&s, TRACE_INITIALIZE, 7) == TRACE_OK);
    CHECK(s.initial == 7 && s.value == 7 && s.version == 1 && s.count == 0);
    unchanged(s, TRACE_INITIALIZE, 99, TRACE_ALREADY_INITIALIZED);
    unchanged(s, 255, 1, TRACE_INVALID_OP);
    CHECK(trace_apply(&s, TRACE_ADD, 5) == TRACE_OK && s.value == 12);
    CHECK(trace_apply(&s, TRACE_SUBTRACT, 3) == TRACE_OK && s.value == 9);
    CHECK(trace_apply(&s, TRACE_MULTIPLY, 11) == TRACE_OK && s.value == 99);
    CHECK(trace_apply(&s, TRACE_RESET, 0) == TRACE_OK);
    CHECK(s.count == 4 && s.initial == 7 && s.value == 7);
    unchanged(s, TRACE_RESET, 1, TRACE_INVALID_ARGUMENT);
    unchanged(s, TRACE_SUBTRACT, 8, TRACE_UNDERFLOW);
    CHECK(trace_apply(&s, TRACE_SUBTRACT, 7) == TRACE_OK && s.value == 0);
    CHECK(trace_apply(&s, TRACE_ADD, UINT64_MAX) == TRACE_OK && s.value == UINT64_MAX);
    unchanged(s, TRACE_ADD, 1, TRACE_OVERFLOW);
    unchanged(s, TRACE_MULTIPLY, 2, TRACE_OVERFLOW);
    CHECK(trace_apply(&s, TRACE_MULTIPLY, 1) == TRACE_OK && s.value == UINT64_MAX);
    CHECK(trace_apply(&s, TRACE_MULTIPLY, 0) == TRACE_OK && s.value == 0);
    CHECK(trace_apply(&s, TRACE_MULTIPLY, UINT64_MAX) == TRACE_OK && s.value == 0);
    s.count = UINT64_MAX - 1;
    CHECK(trace_apply(&s, TRACE_ADD, 0) == TRACE_OK && s.count == UINT64_MAX);
    unchanged(s, TRACE_RESET, 0, TRACE_COUNTER_EXHAUSTED);
}

static void serialization(void) {
    const uint8_t expected[] = {1, 8,7,6,5,4,3,2,1, 255,255,255,255,255,255,255,255,
                                0,0,0,0,0,0,0,128};
    trace_state s = {1, UINT64_C(0x0102030405060708), UINT64_MAX, UINT64_C(1) << 63};
    uint8_t bytes[TRACE_STATE_SIZE + 2] = {0};
    trace_state decoded = {0};
    CHECK(trace_encode(bytes + 1, TRACE_STATE_SIZE, &s) == TRACE_OK);
    CHECK(!memcmp(expected, bytes + 1, sizeof expected));
    CHECK(bytes[0] == 0 && bytes[sizeof bytes - 1] == 0);
    CHECK(trace_decode(&decoded, bytes + 1, TRACE_STATE_SIZE) == TRACE_OK && equal(&s, &decoded));
    CHECK(trace_decode(&decoded, bytes, 24) == TRACE_INVALID_LENGTH);
    CHECK(trace_decode(&decoded, bytes, 26) == TRACE_INVALID_LENGTH);
    bytes[1] = 2;
    CHECK(trace_decode(&decoded, bytes + 1, TRACE_STATE_SIZE) == TRACE_INVALID_STATE);
    CHECK(trace_decode(&decoded, bytes, TRACE_STATE_SIZE) == TRACE_INVALID_STATE);
    CHECK(equal(&decoded, &s));
    CHECK(trace_step(NULL, 25, 1, 0) == TRACE_INVALID_ARGUMENT);
    s.count = 0;
    CHECK(trace_encode(bytes, 25, &s) == TRACE_INVALID_STATE && bytes[1] == 2);
}

static void deterministic_sequence(void) {
    trace_state s = {0};
    uint8_t raw[TRACE_STATE_SIZE] = {0}, encoded[TRACE_STATE_SIZE];
    const uint8_t ops[] = {1, 2, 4, 3, 5, 2, 4, 2};
    const uint64_t args[] = {9, 1, 20, 29, 0, 3, 5, 17};
    for (size_t i = 0; i < sizeof ops; ++i) {
        CHECK(trace_apply(&s, ops[i], args[i]) == TRACE_OK);
        CHECK(trace_step(raw, sizeof raw, ops[i], args[i]) == TRACE_OK);
        CHECK(trace_encode(encoded, sizeof encoded, &s) == TRACE_OK);
        CHECK(!memcmp(encoded, raw, sizeof raw));
    }
    CHECK(s.value == 77 && s.initial == 9 && s.count == 7);
}

static void protocol(void) {
    trace_instruction ins;
    /* Parser tests framing only. These two sentinel bytes are not a VM proof. */
    uint8_t frame[17] = {1, 3, 1, 42,0,0,0,0,0,0,0, 2,0,0,0, 65,66};
    for (size_t len = 0; len < sizeof frame; ++len)
        CHECK(trace_parse(&ins, frame, len) == TRACE_INVALID_LENGTH);
    CHECK(trace_parse(&ins, frame, sizeof frame) == TRACE_OK);
    CHECK(ins.index == 259 && ins.operand == 42 && ins.proof_size == 2 && ins.proof[1] == 66);
    frame[11] = 0;
    CHECK(trace_parse(&ins, frame, 15) == TRACE_INVALID_PROOF);
    frame[14] = 255;
    CHECK(trace_parse(&ins, frame, sizeof frame) == TRACE_INVALID_LENGTH);
    frame[0] = 255;
    CHECK(trace_parse(&ins, frame, 11) == TRACE_INVALID_OP);
    frame[0] = TRACE_RESET;
    CHECK(trace_parse(&ins, frame, 3) == TRACE_OK && !ins.operand);
    CHECK(trace_parse(&ins, frame, 11) == TRACE_INVALID_LENGTH);
    frame[0] = TRACE_ADD;
    CHECK(trace_parse(&ins, frame, 12) == TRACE_INVALID_LENGTH);
    CHECK(trace_parse(&ins, frame, 11) == TRACE_OK);
    trace_state s = {1, 7, 7, 0}, out = {0};
    uint8_t key[32] = {42}, data[TRACE_ACCOUNT_SIZE], event[TRACE_EVENT_SIZE];
    CHECK(trace_apply(&s, ins.op, ins.operand) == TRACE_OK);
    CHECK(trace_store(data, key, &s) == TRACE_OK);
    CHECK(trace_load(&out, data, sizeof data, key) == TRACE_OK && equal(&s, &out));
    CHECK(trace_load(&out, data, sizeof data - 1, key) == TRACE_INVALID_LENGTH);
    key[31] = 1;
    CHECK(trace_load(&out, data, sizeof data, key) == TRACE_UNAUTHORIZED);
    data[0] = 0;
    CHECK(trace_load(&out, data, sizeof data, key) == TRACE_INVALID_STATE);
    CHECK(trace_event(event, &ins, &s) == TRACE_OK);
    CHECK(event[0] == 1 && event[1] == 3 && event[2] == 1 && event[3] == 2 && event[4] == 42);
    CHECK(!memcmp(event + 12, data + TRACE_STATE_OFFSET, TRACE_STATE_SIZE));
}

int main(void) {
    arithmetic();
    serialization();
    deterministic_sequence();
    protocol();
    printf("Trace engine and protocol: %u checks passed\n", checks);
    return 0;
}
