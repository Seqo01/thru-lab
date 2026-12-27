/* Direct, fee-payer-authorized Thru entry point. No host logic lives here. */
#include <thru-sdk/c/tn_sdk.h>
#include <thru-sdk/c/tn_sdk_syscall.h>
#include "protocol.h"

_Static_assert(TN_SEED_SIZE == TRACE_AUTH_SIZE, "seed width");
_Static_assert(sizeof(tn_pubkey_t) == TRACE_AUTH_SIZE, "address width");

static void require_ok(uint32_t err) {
    if (err) tsdk_revert(err);
}

static void check_proof(const trace_instruction *ins) {
    tsdk_state_proof_hdr_t header;
    if (ins->proof_size < sizeof header) tsdk_revert(TRACE_INVALID_PROOF);
    memcpy(&header, ins->proof, sizeof header);
    /* Creation = 2 in the Thru state-proof format. The VM verifies contents. */
    if (tsdk_state_proof_header_type(&header) != 2UL ||
        tsdk_state_proof_footprint_from_header(&header) != ins->proof_size)
        tsdk_revert(TRACE_INVALID_PROOF);
}

TSDK_ENTRYPOINT_FN void start(void) {
    if (tsdk_get_caller_program_acc_idx() != TSDK_CALLER_PROGRAM_NONE)
        tsdk_revert(TRACE_UNSUPPORTED_CALL);

    const tsdk_txn_t *txn = tsdk_get_txn();
    trace_instruction ins;
    require_ok(trace_parse(&ins, tsdk_txn_get_instr_data(txn), tsdk_txn_get_instr_data_sz(txn)));
    const ushort idx = ins.index;
    if (idx < 2U || !tsdk_is_account_idx_valid(idx)) tsdk_revert(TRACE_INVALID_INDEX);
    if (!tsdk_txn_is_account_idx_writable(txn, idx)) tsdk_revert(TRACE_NOT_WRITABLE);

    const tn_pubkey_t *addresses = tsdk_txn_get_acct_addrs(txn);
    const uchar *payer = addresses[0].key;
    if (!tsdk_is_account_authorized_by_idx(0U)) tsdk_revert(TRACE_UNAUTHORIZED);
    tn_pubkey_t expected;
    tsdk_create_program_defined_account_address(tsdk_get_current_program_acc_addr(), 0U,
                                                payer, &expected);
    if (memcmp(expected.key, addresses[idx].key, sizeof expected) != 0)
        tsdk_revert(TRACE_UNAUTHORIZED);

    trace_state state = {0};
    const int creating = ins.op == TRACE_INITIALIZE;
    if (creating) {
        if (tsdk_account_exists(idx)) tsdk_revert(TRACE_ALREADY_INITIALIZED);
        check_proof(&ins);
    } else {
        if (!tsdk_account_exists(idx)) tsdk_revert(TRACE_UNINITIALIZED);
        if (!tsdk_is_account_owned_by_current_program(idx)) tsdk_revert(TRACE_WRONG_OWNER);
        const tsdk_account_meta_t *meta = tsdk_get_account_meta(idx);
        if (meta->flags & (TSDK_ACCOUNT_FLAG_PROGRAM | TSDK_ACCOUNT_FLAG_EPHEMERAL |
                           TSDK_ACCOUNT_FLAG_DELETED | TSDK_ACCOUNT_FLAG_COMPRESSED))
            tsdk_revert(TRACE_ACCOUNT_UNAVAILABLE);
        if (meta->data_sz != TRACE_ACCOUNT_SIZE) tsdk_revert(TRACE_INVALID_LENGTH);
        require_ok(trace_load(&state, tsdk_get_account_data_ptr(idx), meta->data_sz, payer));
    }

    /* Finish the transition and prepare both byte strings before requesting a write. */
    require_ok(trace_apply(&state, ins.op, ins.operand));
    uint8_t account[TRACE_ACCOUNT_SIZE], event[TRACE_EVENT_SIZE];
    require_ok(trace_store(account, payer, &state));
    require_ok(trace_event(event, &ins, &state));

    if (creating && tsys_account_create(idx, payer, ins.proof, ins.proof_size) != TSDK_SUCCESS)
        tsdk_revert(TRACE_CREATE_FAILED);
    if (tsys_set_account_data_writable(idx) != TSDK_SUCCESS)
        tsdk_revert(TRACE_WRITE_FAILED);
    if (creating && tsys_account_resize(idx, sizeof account) != TSDK_SUCCESS)
        tsdk_revert(TRACE_RESIZE_FAILED);

    void *dest = tsdk_get_account_data_ptr(idx);
    if (!dest) tsdk_revert(TRACE_ACCOUNT_UNAVAILABLE);
    memcpy(dest, account, sizeof account);
    if (tsys_emit_event(event, sizeof event) != TSDK_SUCCESS) tsdk_revert(TRACE_EVENT_FAILED);
    tsdk_return(TSDK_SUCCESS);
}
