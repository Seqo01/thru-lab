import { ReadQueue, CoolingDown, retryAfter } from './readQueue'
import { Code, ConnectError, createClient } from '@connectrpc/connect'
import { createGrpcWebTransport } from '@connectrpc/connect-web'
import {
  type Transaction,
  type ListTransactionsResponse,
  type Block,
  QueryService,
  BlockView,
  TransactionView,
} from '@thru/sdk/proto'
import { blockTime, normalize, signatureBytes, summarize } from './normalize'

const rpc = createClient(
  QueryService,
  createGrpcWebTransport({ baseUrl: 'https://rpc.betanet.thru.org' }),
)
const options = (signal: AbortSignal) => ({ timeoutMs: 14000, signal })

const reads = new ReadQueue((error) => {
  if (!(error instanceof ConnectError)) return
  if (
    [Code.ResourceExhausted, Code.Unavailable, Code.DeadlineExceeded].includes(error.code) ||
    /429|rate limit/i.test(error.message)
  )
    return retryAfter(error.metadata.get('retry-after'), Date.now())
})
export const cooldown = () => reads.cooldown

export async function recent(signal: AbortSignal) {
  const { page, at } = await reads.read<{ page: ListTransactionsResponse; at: number }>(
    'recent',
    12000,
    signal,
    async (active) => ({
      page: await rpc.listTransactions({ page: { pageSize: 8, orderBy: 'slot desc' } }, options(active)),
      at: Date.now(),
    }),
  )
  return { at, rows: page.transactions.filter((tx) => tx.signature?.value.length).map(summarize) }
}
export async function lookup(signature: string, signal: AbortSignal) {
  const value = signatureBytes(signature)
  const raw = await reads.read<Transaction>('tx:' + signature, 60000, signal, (active) =>
    rpc.getTransaction({ signature: { value }, view: TransactionView.FULL }, options(active)),
  )
  const detail = normalize(raw)
  if (detail.signature !== signature.trim()) throw new Error('The RPC returned a different signature.')
  return { raw, detail }
}
export async function timestamp(slot: bigint, signal: AbortSignal) {
  const raw = await reads.read<Block>('block:' + slot, 300000, signal, (active) =>
    rpc.getBlock(
      { selector: { case: 'slot', value: slot }, view: BlockView.HEADER_ONLY },
      options(active),
    ),
  )
  return { raw, time: blockTime(raw.header?.blockTime) }
}
export function message(error: unknown) {
  if (error instanceof CoolingDown) return 'Betanet requests are paused. Please wait before refreshing.'
  if (error instanceof ConnectError) {
    if (error.code === Code.ResourceExhausted || /429|rate limit/i.test(error.message))
      return 'Betanet is limiting public requests. Please wait a moment.'
    if (error.code === Code.NotFound) return 'No matching record was found on Betanet.'
    if (error.code === Code.DeadlineExceeded) return 'Betanet took too long to respond.'
  }
  if (error instanceof Error && error.message.startsWith('Enter a complete Thru')) return error.message
  return 'Could not read Betanet. Check your connection and try again.'
}
