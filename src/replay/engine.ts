// Packed trace_state from program/trace/engine.c. Keep all u64s out of Number.
export const max = (1n << 64n) - 1n
export const ops = ['', 'Initialize', 'Add', 'Subtract', 'Multiply', 'Reset']
export const errors = [
  '',
  'Unknown operation',
  'Initialize the account first',
  'Overflow · exceeds u64',
  'Underflow · result below zero',
  'Account already initialized',
  'Invalid state',
  'Invalid operand',
  'Invalid state length',
  'Counter exhausted',
]
type Exports = {
  memory: WebAssembly.Memory
  trace_step: (ptr: number, size: number, tag: number, n: bigint) => number
  __heap_base: WebAssembly.Global
}
export function fromHex(s: string) {
  if (!/^(?:[a-f0-9]{2})+$/i.test(s)) throw new Error('Invalid bytes')
  return Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16))
}
export const hex = (a: Uint8Array) => Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('')
export function decode(s: Uint8Array) {
  const view = new DataView(s.buffer, s.byteOffset, s.byteLength)
  return {
    initial: String(view.getBigUint64(1, true)),
    value: String(view.getBigUint64(9, true)),
    count: String(view.getBigUint64(17, true)),
  }
}
export function engine(module: WebAssembly.Module) {
  const { memory, trace_step, __heap_base } = new WebAssembly.Instance(module)
    .exports as unknown as Exports
  const ptr = Number(__heap_base.value)
  if (memory.buffer.byteLength < ptr + 25) memory.grow(1)
  return (previous: Uint8Array, op: number, operand: bigint) => {
    if (previous.length !== 25 || operand < 0n || operand > max) throw new Error('Invalid engine input')
    const buffer = new Uint8Array(memory.buffer, ptr, 25)
    buffer.set(previous)
    const code = trace_step(ptr, 25, op, operand)
    const state = buffer.slice()
    return { state, code, ...decode(state) }
  }
}
export type Engine = ReturnType<typeof engine>
type Values = ReturnType<typeof decode>
type RecordInput = {
  tag: number
  operand: string
  beforeHex: string | null
  afterHex: string
  after: Values
  instructionHex: string
  event: Values & { hex: string; index: number; operation: string; operand: string }
  vmError: number
  userErrorCode: string
  executionResult: string
  eventsCount: number
}
export function compare(row: RecordInput, run: Engine, previous: string | null) {
  const input = row.beforeHex ? fromHex(row.beforeHex).slice(33) : new Uint8Array(25)
  const result = run(input, row.tag, BigInt(row.operand))
  const out = hex(result.state)
  const event = new Uint8Array(37)
  event.set([1, 2, 0, row.tag])
  new DataView(event.buffer).setBigUint64(4, BigInt(row.operand), true)
  event.set(result.state, 12)
  const encoded = hex(event)
  const match = (v: Values) =>
    v.initial === result.initial && v.value === result.value && v.count === result.count
  const account =
    result.code === 0 &&
    previous === row.beforeHex &&
    row.afterHex.length === 116 &&
    row.afterHex.slice(66) === out &&
    match(row.after) &&
    row.afterHex.startsWith('01') &&
    (!row.beforeHex || row.beforeHex.slice(0, 66) === row.afterHex.slice(0, 66))
  const sameEvent =
    row.eventsCount === 1 &&
    row.event.hex === encoded &&
    row.event.index === 2 &&
    row.event.operation === ops[row.tag] &&
    row.event.operand === row.operand &&
    match(row.event)
  const instruction = fromHex(row.instructionHex)
  const args = new DataView(instruction.buffer)
  const ok =
    account &&
    sameEvent &&
    row.vmError === 0 &&
    row.userErrorCode === '0' &&
    row.executionResult === '0' &&
    args.getUint8(0) === row.tag &&
    args.getUint16(1, true) === 2 &&
    (row.tag === 5 ? instruction.length === 3 : args.getBigUint64(3, true) === BigInt(row.operand))
  return { ...result, ok, out, encoded, account, sameEvent }
}
