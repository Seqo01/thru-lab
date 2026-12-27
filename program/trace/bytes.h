#ifndef TRACE_BYTES_H
#define TRACE_BYTES_H

#include <stdint.h>

/* The callers establish the readable/writable span. No aligned loads. */
static inline uint64_t trace_read_le(const uint8_t *src, unsigned width) {
    uint64_t value = 0;
    for (unsigned i = 0; i < width; ++i)
        value |= (uint64_t)src[i] << (8u * i);
    return value;
}

static inline void trace_write_le(uint8_t *dst, unsigned width, uint64_t value) {
    for (unsigned i = 0; i < width; ++i)
        dst[i] = (uint8_t)(value >> (8u * i));
}

#endif
