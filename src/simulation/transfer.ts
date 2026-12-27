export const duration = 8000
export const stages = [
  { name: 'Prepare', start: 0 },
  { name: 'Authorize', start: 0.2 },
  { name: 'Transfer', start: 0.4 },
  { name: 'Complete', start: 0.88 },
] as const

export type Account = 'Alice' | 'Bob'
export const other = (name: Account): Account => (name === 'Alice' ? 'Bob' : 'Alice')
type Balances = Record<Account, number>
export type State = {
  balances: Balances
  sender: Account
  amount: string
  time: number
  speed: number
  playing: boolean
  status: 'draft' | 'preview' | 'settled'
}
export const initial: State = {
  balances: { Alice: 125000, Bob: 50000 },
  sender: 'Alice',
  amount: '100',
  time: 0,
  speed: 1,
  playing: false,
  status: 'draft',
}

// Fixed precision for the educational token. All ledger values are integer hundredths.
export function parseAmount(input: string) {
  if (!/^\d+(\.\d{0,2})?$/.test(input)) return 0
  const [whole, fraction = ''] = input.split('.')
  const units = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(units) ? units : 0
}
const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const format = (units: number) => formatter.format(units / 100)
export function validate(state: State) {
  const units = parseAmount(state.amount)
  if (!units) return 'Enter a positive amount with up to 2 decimals.'
  if (units > state.balances[state.sender]) return 'Insufficient balance.'
}

type Action =
  | { type: 'edit'; amount: string }
  | { type: 'swap' }
  | { type: 'run' | 'toggle' | 'replay' }
  | { type: 'seek' | 'tick' | 'speed'; value: number }

// Seeking creates a preview. Only a playing preview can settle, and replay
// preserves the settled flag until an explicit new run or form edit.
export function reducer(state: State, action: Action): State {
  const fresh = { ...state, status: 'draft' as const, time: 0, playing: false }
  switch (action.type) {
    case 'edit':
      return { ...fresh, amount: action.amount }
    case 'swap':
      return { ...fresh, sender: other(state.sender) }
    case 'speed':
      return { ...state, speed: action.value }
    case 'run':
      if (state.playing || validate(state)) return state
      return { ...fresh, status: 'preview', playing: true }
    case 'toggle':
    case 'replay':
      if (state.status !== 'settled' && validate(state)) return state
      return {
        ...state,
        status: state.status === 'draft' ? 'preview' : state.status,
        playing: action.type === 'replay' || !state.playing,
        time: action.type === 'replay' || state.time === duration ? 0 : state.time,
      }
    case 'seek':
      if (state.status !== 'settled' && validate(state)) return state
      return {
        ...state,
        status: state.status === 'draft' ? 'preview' : state.status,
        playing: false,
        time: Math.min(duration, Math.max(0, action.value)),
      }
    case 'tick': {
      if (!state.playing) return state
      const time = Math.min(duration, state.time + action.value * state.speed)
      if (time < duration) return { ...state, time }
      const end = { ...state, time, playing: false }
      if (state.status !== 'preview' || validate(state)) return end
      const { balances, sender } = state
      const recipient = other(sender)
      const units = parseAmount(state.amount)
      return {
        ...end,
        status: 'settled',
        balances: {
          ...balances,
          [sender]: balances[sender] - units,
          [recipient]: balances[recipient] + units,
        },
      }
    }
  }
}

export function describeFrame(state: State) {
  const progress = state.time / duration
  const t = Math.min(1, Math.max(0, (progress - stages[2].start) / (stages[3].start - stages[2].start)))
  // In the idle composition the cube sits between two rings.
  const travel = state.status === 'draft' ? 0.596 : t * t * (3 - 2 * t)
  return {
    progress,
    travel,
    position: state.sender === 'Alice' ? travel : 1 - travel,
    stage: stages.reduce(
      (current, item) => (progress >= item.start ? item : current),
      stages[0] as (typeof stages)[number],
    ),
    idle: state.status === 'draft',
  }
}
