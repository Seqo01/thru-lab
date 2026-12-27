import rows from '../replay/records.json' with { type: 'json' }
import { fromHex } from '../replay/engine.ts'
import type { Lesson, RecordRow } from './curriculum.ts'

export const [init, , multiply, subtract] = rows
// Trace Initialize ABI: tag, state index, u64 operand, u32 proof length, proof.
export function creationSlot(instruction: string) {
  const bytes = fromHex(instruction)
  const data = new DataView(bytes.buffer)
  if (bytes.length < 23 || bytes[0] !== 1 || data.getUint32(11, true) !== bytes.length - 15)
    throw Error('Expected Trace Initialize with proof')
  const header = data.getBigUint64(15, true)
  if (header >> 62n !== 2n) throw Error('Expected creation proof')
  return header & ((1n << 62n) - 1n)
}
export const proofSlot = creationSlot(init.instructionHex)
export const successAge = BigInt(init.slot) - proofSlot

// Historical diagnostic evidence from docs/initialize-failure.md. Keep separate from Replay.
export const failure = {
  signature: 'tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C',
  proof: 12474670,
  start: 12475131,
  slot: 12475134,
  expiry: 100,
  firstRoot: 12474878,
  vm: -765,
  code: 15,
  result: -4,
  cu: 36468,
  mu: 1,
  su: 0,
  fee: 0,
  events: 0,
}
export const caseSlug = 'when-transactions-fail'
export const caseKey = 'lab.case.' + caseSlug

// Client-side preflight in program/betanet/network.mjs. The delay is a teaching parameter.
export const guard = 32
export const delay = 8
export const maxAge = 64
const reserve = { CU: 500, MU: 1, SU: 0 }
export const fitsGuard = (age: number) => Number.isInteger(age) && age >= 0 && age <= guard

// Parsed request header assertions in program/betanet/integration.mjs verify().
export const resources = [
  {
    unit: 'CU',
    name: 'Compute Units',
    requested: 1000000,
    field: 'consumedComputeUnits',
    description:
      'CU measure computational work. Running instructions and calling runtime services both cost compute.',
  },
  {
    unit: 'MU',
    name: 'Memory Units',
    requested: 64,
    field: 'consumedMemoryUnits',
    description:
      'MU measure peak working memory in 4 KiB pages. This memory is temporary. All eight runs used three units.',
  },
  {
    unit: 'SU',
    name: 'State Units',
    requested: 1,
    field: 'consumedStateUnits',
    description:
      'SU account for persistent state allocation. Creating the account used one unit. Updating the same bytes changed the stored value with zero additional SU.',
  },
] as const

export type Task = {
  id: string
  title: string
  view: 'freshness' | 'age' | 'compare' | 'budget' | 'map' | 'decode'
  prompt: string
  hint: string
  record: RecordRow
}
const freshness: Task = {
  id: 'proof-window',
  title: 'Allow for a delay',
  view: 'freshness',
  record: init,
  prompt:
    'Eight more slots will pass before the final client check. Set the oldest proof you can start with and still pass that check.',
  hint: 'Subtract the delay from the client limit. An age of 32 slots still passes.',
}
const age: Task = {
  id: 'proof-age',
  title: 'Date the creation proof',
  view: 'age',
  record: init,
  prompt:
    'Read both slots from the successful Initialize record. How old was its creation proof at execution?',
  hint: 'Subtract the slot inside the proof from the execution slot. Count the gaps between slots.',
}
const compare: Task = {
  id: 'compare-compute',
  title: 'Find the compute spread',
  view: 'compare',
  record: init,
  prompt:
    'Select the two transactions with the largest difference in consumed CU. Select a row again to remove it.',
  hint: 'Find the highest and lowest readings. Even operations with the same fee can do different amounts of work.',
}
const budget: Task = {
  id: 'resource-budget',
  title: 'Fit a resource budget',
  view: 'budget',
  record: multiply,
  prompt:
    'Start from the recorded Multiply usage. Set limits with exactly 500 spare CU, one spare MU and no spare SU. These margins are for practice only.',
  hint: 'Add the spare units to the Used column. Multiply updated an existing account, so enter zero SU.',
}
const map: Task = {
  id: 'map-accounts',
  title: 'Trace the account roles',
  view: 'map',
  record: subtract,
  prompt:
    'Match the signer and the destination for the updated value to their account indices. Inspect the addresses and instruction to check your choices.',
  hint: 'The payer signs. Read the second byte group as a little-endian index to find the destination.',
}
const decode: Task = {
  id: 'read-receipt',
  title: 'Reconstruct the update',
  view: 'decode',
  record: subtract,
  prompt:
    'Inspect the instruction and event. Recover the input amount, the saved value and the new counter. Check your result against the account.',
  hint: 'The instruction supplies the operand. Trace subtracts it from 200 and counts one more update after counter 2.',
}
export type Tour = 'proof' | 'resources' | 'transaction'
function moduleSteps(tour: Tour, titles: string[], first: Task, last: Task): Lesson['steps'] {
  return [
    { id: 'explore', kind: 'explore', tour, title: titles[0], minutes: 3 },
    { id: first.id, kind: 'quiz', question: first, title: titles[1], minutes: 2 },
    { id: last.id, kind: 'quiz', question: last, title: titles[2], minutes: 2 },
  ]
}
export const advanced: Lesson[] = [
  {
    id: 'state-proofs',
    title: 'Understanding State Proofs',
    record: init,
    description: 'Read a creation proof, move the slot clock and check how old a proof can get.',
    docs: 'https://thru.org/docs/spec/accounts/account-compression/',
    steps: moduleSteps('proof', ['Proof', 'Delay', 'Age'], freshness, age),
    challenges: [freshness, age],
  },
  {
    id: 'compute-resources',
    title: 'Compute & Resources',
    record: init,
    description: 'Compare requested limits, measured usage and fees across eight Betanet transactions.',
    docs: 'https://thru.org/docs/spec/runtime/resources/',
    steps: moduleSteps('resources', ['Units', 'Compare', 'Budget'], compare, budget),
    challenges: [compare, budget],
  },
  {
    id: 'transaction-anatomy',
    title: 'Anatomy of a Transaction',
    record: subtract,
    description: 'Follow a signed Subtract request through execution to the event and saved account.',
    docs: 'https://thru.org/docs/spec/core/transactions/',
    steps: moduleSteps('transaction', ['Inspect', 'Roles', 'Result'], map, decode),
    challenges: [map, decode],
  },
]
export function evaluate(q: Task, values: string[]) {
  const r = q.record
  const cu = rows.map((row) => row.consumedComputeUnits)
  switch (q.view) {
    case 'freshness': {
      const final = Number(values[0]) + delay
      if (!fitsGuard(final)) return 'The proof would be too old at the check. Reduce its starting age.'
      if (final < guard) return 'That would pass, but there is still room. Move closer to the limit.'
      return null
    }
    case 'age':
      return values[0] === String(successAge)
        ? null
        : 'Use the execution slot as the end of the interval. Count the slots between the two readings.'
    case 'compare': {
      const selected = rows
        .filter((row) => values.includes(row.id))
        .map((row) => row.consumedComputeUnits)
      return values.length === 2 &&
        selected.includes(Math.min(...cu)) &&
        selected.includes(Math.max(...cu))
        ? null
        : 'Compare both extremes. Look for a lower reading or a higher one.'
    }
    case 'budget': {
      for (const [i, { unit, field }] of resources.entries()) {
        const spare = Number(values[i]) - r[field]
        if (spare < 0) return unit + ' would run short. Raise that ceiling.'
        if (spare !== reserve[unit])
          return 'Leave exactly ' + reserve[unit] + ' spare ' + unit + ' above the recorded usage.'
      }
      return null
    }
    case 'map':
      if (values[0] !== '0') return 'Look at the fee payer. This account signed the transaction.'
      return values[1] === String(r.event.index)
        ? null
        : 'The program runs the code. Trace saves the result in the writable state account.'
    case 'decode':
      if (values[0] !== r.operand) return 'Read the operand in the last eight bytes of the instruction.'
      if (values[1] !== r.after.value)
        return 'Subtract the input from the previous value. The event reports the result.'
      return values[2] === r.after.count
        ? null
        : 'The counter advances once per successful update, regardless of the amount.'
  }
}
