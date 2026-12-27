import { read, save } from './storage.ts'
import rows from '../replay/records.json' with { type: 'json' }

export const course = {
  id: 'first-transaction-v1',
  title: 'Your first transaction',
  parts: [
    { title: 'Meet the account', url: '/learn/first-transaction', kind: 'Concept', minutes: 1 },
    {
      title: 'Run the program',
      url: '/learn/first-transaction?part=run',
      kind: 'Experiment',
      minutes: 3,
    },
    {
      title: 'Predict the state',
      url: '/learn/first-transaction?part=reset',
      kind: 'Challenge',
      minutes: 1,
    },
  ],
  examples: [
    {
      record: rows[5],
      branch: 'TRACE_ADD',
      answers: [
        ['12', '7'],
        ['12', '5'],
        ['9', '5'],
      ],
      prompt: 'Start with the recorded account. Predict the value and counter after adding 3.',
      question: 'What will Add(3) save?',
      hint: 'Add the operand to the value. The counter tracks updates, regardless of the amount.',
      result: 'The program added 3 to 9. It processed one update, so the counter went up by just 1.',
    },
    {
      record: rows[4],
      branch: 'TRACE_RESET',
      answers: [
        ['0', '0'],
        ['9', '0'],
        ['9', '4'],
      ],
      prompt:
        'Revisit the previous transaction. The value is 171 after three updates. Reset restores the initial value. What happens to the counter?',
      question: 'What does Reset remember?',
      hint: 'Reset restores the initial value. Check what happens to the counter after the switch.',
      result:
        'Reset restored the initial value of 9. The reset itself was the fourth update, so the counter advanced to 4.',
    },
  ],
}
export type Example = (typeof course.examples)[number]
export function isCorrect(example: Example, index: number) {
  const pair = example.answers[index]
  return pair?.[0] === example.record.after.value && pair?.[1] === example.record.after.count
}
export function progress() {
  return course.parts.map((_, i) => read(course.id + '.' + i))
}
export function complete(index: number) {
  return save(course.id + '.' + index)
}
