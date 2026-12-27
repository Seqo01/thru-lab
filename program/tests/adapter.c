/* Host-only test double for program.c. No ledger, signature, proof verification
   or rollback. Each process exposes the actual buffer at return/revert. */
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <thru-sdk/c/tn_sdk.h>
#include <thru-sdk/c/tn_sdk_syscall.h>
#include "protocol.h"

#ifdef NDEBUG
#error The adapter test requires assertions
#endif

void start(void);
static tsdk_txn_t *txn;
static tsdk_account_meta_t meta;
static tn_pubkey_t expected;
static uchar data[TRACE_ACCOUNT_SIZE], event[TRACE_EVENT_SIZE];
static int created, writable, resized, emitted;
static const char *mode;

static int is(const char *name) { return strcmp(mode, name) == 0; }

const tsdk_txn_t *tsdk_get_txn(void) { return txn; }
ushort tsdk_get_caller_program_acc_idx(void) { return is("nested") ? 1 : TSDK_CALLER_PROGRAM_NONE; }
const tn_pubkey_t *tsdk_get_current_program_acc_addr(void) { return &txn->hdr.v1.program_pubkey; }
int tsdk_is_account_idx_valid(ushort i) { return i < tsdk_txn_account_cnt(txn); }
int tsdk_is_account_authorized_by_idx(ushort i) { return i == 0; }
int tsdk_account_exists(ushort i) { assert(i == 2); return meta.version != 0; }
int tsdk_is_account_owned_by_current_program(ushort i) { assert(i == 2); return !is("owner"); }
const tsdk_account_meta_t *tsdk_get_account_meta(ushort i) { assert(i == 2); return &meta; }
void *tsdk_get_account_data_ptr(ushort i) { assert(i == 2); return data; }

tn_pubkey_t *tsdk_create_program_defined_account_address(
    const tn_pubkey_t *owner, uchar ephemeral, const uchar seed[TN_SEED_SIZE], tn_pubkey_t *out) {
    assert(owner == &txn->hdr.v1.program_pubkey && ephemeral == 0);
    assert(!memcmp(seed, txn->hdr.v1.fee_payer_pubkey.key, TN_SEED_SIZE));
    *out = expected; /* supplied by the official JS SDK */
    return out;
}

ulong tsys_account_create(ulong i, const uchar seed[TN_SEED_SIZE], const void *proof, ulong size) {
    assert(i == 2 && !meta.version && !created && !writable);
    assert(!memcmp(seed, txn->hdr.v1.fee_payer_pubkey.key, TN_SEED_SIZE));
    assert(proof == tsdk_txn_get_instr_data(txn) + 15 && size + 15 == txn->hdr.v1.instr_data_sz);
    if (is("create")) return 1;
    created = 1;
    return 0;
}

ulong tsys_set_account_data_writable(ulong i) {
    assert(i == 2 && (created || meta.version) && !writable);
    if (is("write")) return 1;
    writable = 1;
    return 0;
}

ulong tsys_account_resize(ulong i, ulong size) {
    assert(i == 2 && created && writable && !resized && size == sizeof data);
    if (is("resize")) return 1;
    resized = 1;
    return 0;
}

ulong tsys_emit_event(const void *bytes, ulong size) {
    assert(writable && created == resized && !emitted && size == sizeof event);
    assert(!memcmp((const uchar *)bytes + 12, data + TRACE_STATE_OFFSET, TRACE_STATE_SIZE));
    if (is("event")) return 1;
    memcpy(event, bytes, size);
    emitted = 1;
    return 0;
}

static _Noreturn void finish(ulong code) {
    assert(code <= TRACE_ACCOUNT_UNAVAILABLE);
    putchar((int)code);
    putchar(created);
    putchar(writable);
    putchar(resized);
    putchar(emitted);
    fwrite(data, 1, sizeof data, stdout);
    fwrite(event, 1, sizeof event, stdout);
    free(txn);
    exit(0);
}

void tsdk_return(ulong code) { assert(!code && emitted); finish(code); }
void tsdk_revert(ulong code) { assert(code && !emitted); finish(code); }

int main(int argc, char **argv) {
    assert(argc == 2);
    mode = argv[1];
    /* stdin: expected address, existence byte, prior data, instruction */
    if (fread(&expected, 1, sizeof expected, stdin) != sizeof expected) return 1;
    int exists = getchar();
    assert(exists == 0 || exists == 1);
    meta.version = (uchar)exists;
    meta.data_sz = exists ? sizeof data : 0;
    if (is("compressed")) meta.flags = TSDK_ACCOUNT_FLAG_COMPRESSED;
    if (fread(data, 1, sizeof data, stdin) != sizeof data) return 1;
    txn = calloc(1, sizeof *txn + sizeof(tn_pubkey_t) + 256);
    assert(txn);
    tsdk_txn_hdr_v1_t *h = &txn->hdr.v1;
    h->transaction_version = 1;
    h->readonly_accounts_cnt = is("readonly") ? 1 : 0;
    h->readwrite_accounts_cnt = h->readonly_accounts_cnt ? 0 : 1;
    memset(h->fee_payer_pubkey.key, 0x11, TN_SEED_SIZE);
    memset(h->program_pubkey.key, 0x22, TN_SEED_SIZE);
    txn->input_pubkeys[0] = expected;
    if (is("address")) txn->input_pubkeys[0].key[0] ^= 1;
    h->instr_data_sz = (ushort)fread(txn->input_pubkeys + 1, 1, 256, stdin);
    assert(feof(stdin) && !ferror(stdin));
    start();
}
