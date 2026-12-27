import { advanced, type Task, type Tour } from './advanced.ts'
import { read, save } from './storage.ts'
export { save } from './storage.ts'
import rows from '../replay/records.json' with { type: 'json' }
import { course, isCorrect, type Example } from './course.ts'

export type RecordRow = (typeof rows)[number]
const [add, reset] = course.examples
const multiply = rows[2]
const update = rows[7]

type Option = { label: string; feedback: string; correct?: boolean }
export type Choice = {
  id: string
  title: string
  prompt: string
  hint: string
  options: Option[]
  record: RecordRow
  view: 'prediction' | 'history' | 'instruction' | 'event' | 'accounts' | 'scenario'
  example?: Example
}
const prediction = (id: string, example: Example, explanations: string[]): Choice => ({
  id,
  view: 'prediction',
  example,
  record: example.record,
  title: example.question,
  prompt: example.prompt,
  hint: example.hint,
  options: example.answers.map(([value, count], i) => ({
    label: 'Value ' + value + ' · Counter ' + count,
    correct: isCorrect(example, i),
    feedback: explanations[i] || example.result,
  })),
})
export const practice = prediction('add', add, [
  'You added 3 to both fields. Only the value uses the input. One successful update advances the counter from 4 to 5.',
  '',
  'You counted the update, but kept the old value. Add(3) changes 9 to 12 before saving the account.',
])
const counter: Choice = {
  id: 'count-updates',
  title: 'Count the updates',
  record: rows[3],
  view: 'history',
  prompt: 'Read the first four Replay steps. What counter is stored just after Subtract(29)?',
  hint: 'Initialize sets the counter to zero. Count the successful operations after that.',
  options: [
    {
      label: '4 · One for each transaction',
      feedback: 'Initialize sets up the account at zero. Only the next three calls count as updates.',
    },
    {
      label: '3 · One for each update',
      correct: true,
      feedback:
        'Add, Multiply and Subtract each count once. The size of the change has no effect on the counter.',
    },
    {
      label: '2 · Only increases count',
      feedback:
        'Subtract reduces the value, but it still updates the account. It advances the counter too.',
    },
  ],
}
const resetQuestion = prediction('reset', reset, [
  'Reset uses the stored initial value, which can be nonzero. It also counts as an update.',
  'You restored the value correctly. The account keeps its update history, so its counter does not restart.',
  '',
])
const input: Choice = {
  id: 'decode-input',
  title: 'Read an instruction',
  view: 'instruction',
  record: multiply,
  prompt:
    'This message contains an operation, an account index and a number. Which field tells it what to multiply by?',
  hint: 'Select a byte group to see how Trace reads it. The last group stores a number with the lowest byte first.',
  options: [
    {
      label: '04 · Operation',
      feedback: '04 selects Multiply in Trace. It does not say how much to multiply by.',
    },
    {
      label: '02 00 · Account index',
      feedback: 'This points to account 2, where the result belongs. The amount comes next.',
    },
    {
      label: '14 00 … 00 · Operand',
      correct: true,
      feedback:
        'The final eight bytes encode 20. Hexadecimal 14 means 1 × 16 + 4. Trace multiplies the stored value by 20.',
    },
  ],
}
const event: Choice = {
  id: 'read-event',
  title: 'Find the saved value',
  view: 'event',
  record: multiply,
  prompt:
    'An app saw a Multiply event. Where should Trace read the current value when the next transaction runs?',
  hint: 'One record describes what happened at a particular slot. One account carries the state forward.',
  options: [
    {
      label: 'The event payload',
      feedback:
        'The event records this particular update. Other transactions may have changed the account since then.',
    },
    {
      label: 'The state account',
      correct: true,
      feedback:
        'The account holds the latest saved state. A client can use the event to follow the change from 10 to 200.',
    },
    {
      label: 'The instruction bytes',
      feedback:
        'The instruction carries the operation, destination and input. It does not store the resulting value.',
    },
  ],
}
const target: Choice = {
  id: 'write-target',
  title: 'Choose the write target',
  view: 'accounts',
  record: update,
  prompt:
    'The payer signed Add(17). Which account can Trace update with the new value in this transaction?',
  hint: 'Look for the writable data account owned by Trace. The payer and program have separate roles.',
  options: [
    {
      label: '0 · Fee payer',
      feedback:
        'The payer signs and covers fees. Even though index 0 counts as writable in the SDK, Trace rejects state indices below 2.',
    },
    {
      label: '1 · Program',
      feedback: 'Index 1 identifies the code to run. Trace stores this user’s data separately.',
    },
    {
      label: '2 · State account',
      correct: true,
      feedback:
        'The instruction points to index 2. It is writable, owned by Trace and bound to this payer. The value changes from 60 to 77.',
    },
  ],
}
const repair: Choice = {
  id: 'repair-access',
  title: 'Fix a blocked update',
  view: 'scenario',
  record: update,
  prompt:
    'In this simulated call, the state account is read-only and the wrong payer signed. Assume the owner and all other requirements are valid. Which fix passes both checks?',
  hint: 'The transaction must allow writes and the payer must match the authority for this account.',
  options: [
    {
      label: 'Only make the account writable',
      feedback:
        'A writable flag does not change who can use this account. Trace still checks the payer against the derived address and stored authority.',
    },
    {
      label: 'Use the matching payer and allow writes',
      correct: true,
      feedback:
        'Both checks now pass in this model. The matching payer authorizes this account and the writable list allows the program to request a write.',
    },
    {
      label: 'Only switch to the matching payer',
      feedback:
        'The right payer cannot override read-only access. The state account also needs to be in the writable list.',
    },
  ],
}

export type Question = Choice | Task
export type Step = { id: string; title: string; minutes: number } & (
  | { kind: 'intro' | 'execute' | 'permissions' }
  | { kind: 'explore'; tour: Tour }
  | { kind: 'quiz'; question: Question }
)
export type Lesson = {
  id: string
  title: string
  description: string
  record: RecordRow
  docs: string
  steps: Step[]
  challenges: Question[]
}
export const lessons: Lesson[] = [
  {
    id: 'first-transaction',
    title: course.title,
    description:
      'Predict an update, run the C logic locally and compare it with a verified Betanet transaction.',
    record: add.record,
    docs: 'https://thru.org/docs/core-concepts/accounts/',
    steps: course.parts.map((part, i) => ({
      ...part,
      id: ['account', 'run', 'reset'][i],
      ...(i === 0
        ? { kind: 'intro' as const }
        : { kind: 'quiz' as const, question: i === 1 ? practice : resetQuestion }),
    })),
    challenges: [counter, resetQuestion],
  },
  {
    id: 'inside-thruvm',
    title: 'Inside ThruVM',
    description:
      'Decode a Multiply instruction and follow the result from the program to the account and its event.',
    record: multiply,
    docs: 'https://thru.org/docs/spec/vm/overview/',
    steps: [
      { id: 'instruction', title: 'Instruction', kind: 'quiz', question: input, minutes: 2 },
      { id: 'execution', title: 'Execution', kind: 'execute', minutes: 2 },
      { id: 'event', title: 'State & event', kind: 'quiz', question: event, minutes: 2 },
    ],
    challenges: [input, event],
  },
  {
    id: 'accounts-permissions',
    title: 'Accounts & Permissions',
    description: 'Identify who signed, which program owns the data and what can block a write.',
    record: update,
    docs: 'https://thru.org/docs/spec/accounts/account-model/',
    steps: [
      { id: 'roles', title: 'Account roles', kind: 'quiz', question: target, minutes: 2 },
      { id: 'permissions', title: 'Write checks', kind: 'permissions', minutes: 2 },
      { id: 'authorization', title: 'Authorization', kind: 'quiz', question: repair, minutes: 2 },
    ],
    challenges: [target, repair],
  },
  ...advanced,
]
export const challenges = lessons.flatMap((l) => l.challenges)
export const lessonUrl = (l: Lesson, i = 0) => '/learn/' + l.id + (i ? '?part=' + l.steps[i].id : '')
export const challengeUrl = (q: Question) => '/challenges/' + q.id
export const minutes = (lesson: Lesson) => lesson.steps.reduce((n, s) => n + s.minutes, 0)
export const ordinal = (i: number) => String(i + 1).padStart(2, '0')
export const stepKey = (lesson: Lesson, i: number) =>
  lesson.id === 'first-transaction'
    ? course.id + '.' + i
    : 'lab.lesson.' + lesson.id + '.' + lesson.steps[i].id
const solvedKey = (q: Question) => 'lab.correct.' + q.id
export const solved = (question: Question) => read(solvedKey(question))
export const markCorrect = (question: Question) => save(solvedKey(question))
export const stepsDone = (l: Lesson) => l.steps.map((_, i) => read(stepKey(l, i)))
export function resume(l: Lesson) {
  return lessonUrl(l, Math.max(0, stepsDone(l).indexOf(false)))
}

export type Gates = { writable: boolean; owner: boolean; authority: boolean }
export function checkAccess(g: Gates) {
  return g.writable && g.owner && g.authority
}
