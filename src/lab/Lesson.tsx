import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  Play,
  RotateCcw,
} from 'lucide-react'
import { ready, rows, type Match } from '../replay/data'
import { compare } from '../replay/engine'
import Catalog from './Catalog'
import { part, route, topic } from './routes'
import {
  lessons,
  lessonUrl,
  challengeUrl,
  challenges,
  ordinal,
  stepsDone,
  stepKey,
  save,
  markCorrect,
  solved,
  practice,
  resume,
  type Question,
  type Choice,
  type Lesson as Module,
  type RecordRow,
} from './curriculum'
import { Snapshot, Comparison, Receipt, Code, Evidence, Simulator } from './Examples'
import { caseSlug } from './advanced'
import { Explore } from './Explore'
import { TaskQuiz } from './Tasks'
import { CaseStudy } from './CaseStudy'
import './lesson.css'
import './advanced.css'

function Concepts({ items }: { items: string[][] }) {
  const [focus, set] = useState(0)
  return (
    <div className="concepts">
      {items.map(([name, body], i) => (
        <div key={name}>
          <button aria-expanded={focus === i} onClick={() => set(focus === i ? -1 : i)}>
            <span>{ordinal(i)}</span>
            {name}
            <ChevronRight />
          </button>
          {focus === i && <p>{body}</p>}
        </div>
      ))}
    </div>
  )
}
const intro = [
  [
    'Account',
    'An account is a place on Thru where a program can store data. Its address tells us which account to read.',
  ],
  [
    'State',
    'The value, counter and initial number make up the state here. The next call reads what the last call saved.',
  ],
  [
    'Program',
    'A program defines the rules. For Add, Trace adds the input n to s->value and counts the update.',
  ],
]
const rights = [
  [
    'Writable or read-only?',
    'Read-only accounts can supply data, but their data cannot change in this transaction. A writable listing allows a write request. The program must still own the data.',
  ],
  [
    'Who owns the data?',
    'The account’s owner is a program. Only that program can change the account data. An authorized user can ask the owner program to do so.',
  ],
  [
    'Who may request a change?',
    'For direct updates, Trace checks the payer’s authorization, derives the expected state address from the payer and program, and checks the authority saved inside the account. Other programs can use different rules.',
  ],
]
function useRun() {
  const [match, set] = useState<Match>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  async function run(r: RecordRow) {
    wait(true)
    try {
      const runtime = await ready
      const check = compare(
        r,
        runtime.run,
        rows[rows.findIndex((row) => row.signature === r.signature) - 1]?.afterHex ?? null,
      )
      if (!check.ok) {
        fail('The local output differs from the recorded transaction. Progress paused.')
        return false
      }
      set(check)
      return true
    } catch {
      fail('WASM could not run. Reload the page to try again.')
      return false
    } finally {
      wait(false)
    }
  }
  return { run, match, error, busy, reset: () => set(undefined) }
}
type Flow = { lesson: Module; index: number; finish: () => void; next: ReactNode }
function Walkthrough({ lesson, index, finish, next }: Flow) {
  const [changed, set] = useState(false)
  const { run, match, error, busy } = useRun()
  const r = lesson.record
  const kind = lesson.steps[index].kind
  if (kind === 'intro')
    return (
      <>
        <div className="intro-lesson">
          <h2>Meet the account</h2>
          <p>
            Thru is a blockchain. A transaction asks it to run a program. Here a C program called Trace
            adds 3 to a number stored in an account.
          </p>
          <Concepts items={intro} />
          <h3>Why is the counter already 4?</h3>
          <p>
            Initialize set the counter to 0. Add, Multiply, Subtract and Reset each counted once. Reset
            brought the value back to 9 and advanced the counter to 4.
          </p>
          <a className="inline-link" href="/replay?step=5">
            See Reset in Replay <ArrowRight />
          </a>
          {next}
        </div>
        <aside>
          <Snapshot r={r} />
          <Receipt r={r} />
          <Code r={r} branch="TRACE_ADD" />
        </aside>
      </>
    )
  if (kind === 'permissions')
    return (
      <>
        <div>
          <h2>Test the write checks</h2>
          <p>
            Try changing one condition at a time. These three checks model an update to an existing Trace
            account.
          </p>
          <Concepts items={rights} />
          <p className="note">
            The real Add(17) record has one writable state account and no extra read-only accounts. The
            switches change a teaching example only.
          </p>
          {changed ? (
            next
          ) : (
            <small className="saved">Change the switches until all three checks pass.</small>
          )}
        </div>
        <aside>
          <Simulator
            onPass={() => {
              if (!changed) finish()
              set(true)
            }}
          />
          <Receipt r={r} />
        </aside>
      </>
    )
  return (
    <>
      <div>
        <h2>Follow the program</h2>
        <p>
          The transaction carries a request. ThruVM runs the program’s RISC-V machine code, compiled here
          from C. Trace reads the instruction, checks the account and payer, then calls its calculation
          code.
        </p>
        {match ? (
          <div className="outcome" role="region" aria-label="Local execution result">
            <p>
              Trace multiplied {r.before?.value} by {r.operand}. One operation advanced the counter from{' '}
              {r.before?.count} to {match.count}.
            </p>
            <Comparison r={r} match={match} />
            <p className="note">
              On Betanet, Trace requested write access before saving the account. The recorded compute
              units (CU) measure work done on the network.
            </p>
            {next}
          </div>
        ) : (
          <>
            <p>
              The code checks that the result fits in a 64-bit number before it multiplies. Predict the
              result, then run just that state logic locally.
            </p>
            <button
              className="action primary launch"
              disabled={busy || !!error}
              onClick={async () => {
                if (await run(r)) finish()
              }}
            >
              <Play /> Run WASM
            </button>
            <small className="saved">Local WASM · No ThruVM emulation or network write.</small>
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </div>
      <aside>
        <Snapshot r={r} />
        {match && <Receipt r={r} />}
        <Code r={r} branch="TRACE_MULTIPLY" />
      </aside>
    </>
  )
}
type QuizProps = { question: Question; finish: () => void; next: ReactNode; standalone: boolean }
function Quiz(props: QuizProps) {
  const q = props.question
  return 'options' in q ? <ChoiceQuiz {...props} question={q} /> : <TaskQuiz {...props} question={q} />
}
function ChoiceQuiz({
  question: q,
  finish,
  next,
  standalone,
}: {
  question: Choice
  finish: () => void
  next: ReactNode
  standalone: boolean
}) {
  const [choice, pick] = useState(-1)
  const [answer, submit] = useState(-1)
  const [hint, show] = useState(false)
  const [saved, mark] = useState(true)
  const feedback = useRef<HTMLDivElement>(null)
  const { match, run, busy, error, reset } = useRun()
  const option = q.options[answer]
  const correct = !!option?.correct
  const reveal = correct || q === practice
  useEffect(() => {
    if (option || error) feedback.current?.focus()
  }, [option, error])
  async function check() {
    if (q.example && !(await run(q.record))) return
    if (q.options[choice].correct) {
      mark(markCorrect(q))
      finish()
    } else if (q === practice) finish()
    submit(choice)
  }
  function retry() {
    pick(-1)
    submit(-1)
    reset()
    show(false)
  }
  return (
    <>
      <div className="prediction">
        {(!option || !reveal) && (
          <>
            <h2>{standalone ? 'Choose your answer' : q.title}</h2>
            {q.view === 'instruction' && (
              <p>
                An instruction is a message to the program. Select the byte groups to see how Trace reads
                this one.
              </p>
            )}
            {q.view === 'accounts' && (
              <p>
                Select an account to see its role. Thru lists the fee payer first, the program second,
                then writable accounts followed by read-only accounts.
              </p>
            )}
            <p>{q.prompt}</p>
            <div className="options" role="group" aria-label="Choose your answer">
              {q.options.map((o, i) => (
                <button
                  key={i}
                  disabled={busy}
                  aria-pressed={choice === i}
                  onClick={() => {
                    pick(i)
                    submit(-1)
                    reset()
                  }}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  {o.label}
                  {choice === i && <Check />}
                </button>
              ))}
            </div>
          </>
        )}
        <div ref={feedback} tabIndex={-1} className="prediction" aria-live="polite">
          {option && (
            <div className="outcome">
              <div className="micro">
                {correct ? (
                  <>
                    <CheckCircle2 /> {q.example ? 'Correct prediction' : 'Correct answer'}
                  </>
                ) : (
                  <span className="review">
                    {reveal ? 'Check your prediction' : 'Try another answer'}
                  </span>
                )}
              </div>
              {reveal && (
                <h2>{q === practice ? 'See what changed' : correct ? 'Challenge complete' : q.title}</h2>
              )}
              <p>{option.feedback}</p>
              {match && reveal && <Comparison r={q.record} match={match} />}
              {reveal && (
                <div className="actions">
                  {next}
                  <button className="action" onClick={retry}>
                    <RotateCcw /> Try again
                  </button>
                </div>
              )}
              {correct && !saved && (
                <small className="saved">Storage unavailable. Your answer could not be saved.</small>
              )}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        {(!option || !reveal) && (
          <>
            {hint && <p className="hint-text">{q.hint}</p>}
            <div className="actions">
              <button
                className="action primary"
                onClick={option ? retry : check}
                disabled={choice < 0 || busy || !!error}
              >
                {option ? (
                  <>
                    <RotateCcw /> Try again
                  </>
                ) : q.example ? (
                  <>
                    <Play /> Run WASM
                  </>
                ) : (
                  <>
                    Check answer <ArrowRight />
                  </>
                )}
              </button>
              <button className="tip" aria-expanded={hint} onClick={() => show(!hint)}>
                <Lightbulb />
                {hint ? 'Hide hint' : 'Get a hint'}
              </button>
            </div>
            {q.example && (
              <small className="saved">Runs locally in your browser. No transaction is sent.</small>
            )}
          </>
        )}
      </div>
      <aside>
        <Evidence question={q} checked={!!option && reveal} />
      </aside>
    </>
  )
}

function Challenge({ question: q }: { question: Question }) {
  const lesson = lessons.find((l) => l.challenges.includes(q))!
  const [done, set] = useState(() => solved(q))
  const next = challenges.find((other) => other !== q && !solved(other))
  return (
    <main className="wrap lesson">
      <div className="trail">
        <a href="/challenges">
          <ArrowLeft /> Challenges
        </a>
        <span>/</span>
        {lesson.title}
        {done && <Check className="good" />}
      </div>
      <h1>{q.title}</h1>
      <div className="desk standalone">
        <Quiz
          question={q}
          standalone
          finish={() => set(true)}
          next={
            <a className="action primary" href={next ? challengeUrl(next) : '/challenges'}>
              {next ? 'Next challenge' : 'All challenges'}
              <ArrowRight />
            </a>
          }
        />
      </div>
      <a className="inline-link" href={lessonUrl(lesson)}>
        Review lesson · {lesson.title} <ArrowRight />
      </a>
    </main>
  )
}

function Guided({ lesson: l }: { lesson: Module }) {
  const index = Math.max(
    0,
    l.steps.findIndex((s) => s.id === part),
  )
  const step = l.steps[index]
  const [done, set] = useState(() => stepsDone(l))
  useEffect(() => {
    const sync = () => set(stepsDone(l))
    window.addEventListener('pageshow', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('storage', sync)
    }
  }, [l])
  const [stored, update] = useState(true)
  function finish() {
    update(save(stepKey(l, index)))
    set((prev) => prev.map((v, i) => v || i === index))
  }
  const missing = stored ? done.findIndex((v, i) => !v && i !== index) : -1
  const advance = index < l.steps.length - 1
  const following = lessons[lessons.indexOf(l) + 1]
  const destination = advance
    ? lessonUrl(l, index + 1)
    : missing >= 0
      ? lessonUrl(l, missing)
      : following
        ? resume(following)
        : '/learn/' + caseSlug
  const label = advance
    ? step.kind === 'intro'
      ? 'Make a prediction'
      : l.steps[index + 1].id === 'reset'
        ? 'Try the challenge'
        : 'Continue'
    : missing >= 0
      ? 'Continue learning'
      : following
        ? 'Next lesson'
        : 'Bonus case study'
  const next = (
    <a
      className="action primary"
      href={destination}
      onClick={() => {
        if (!done[index]) finish()
      }}
    >
      {label}
      <ArrowRight />
    </a>
  )
  return (
    <main className="wrap lesson">
      <div className="trail">
        <a href="/learn">
          <ArrowLeft /> Learning path
        </a>
        <span>/</span> Lesson {ordinal(lessons.indexOf(l))}
      </div>
      <h1>{l.title}</h1>
      <div className="part-list">
        {l.steps.map((s, i) => (
          <a
            key={s.id}
            href={lessonUrl(l, i)}
            onClick={() => {
              if (step.kind === 'intro' && i === index + 1) finish()
            }}
            aria-current={i === index ? 'step' : undefined}
          >
            <span>{done[i] ? <Check /> : i + 1}</span>
            {s.title}
          </a>
        ))}
      </div>
      <div className="desk">
        {step.kind === 'explore' ? (
          <Explore complete={done[index]} tour={step.tour} r={l.record} finish={finish} next={next} />
        ) : step.kind === 'quiz' ? (
          <Quiz question={step.question} standalone={false} finish={finish} next={next} />
        ) : (
          <Walkthrough lesson={l} index={index} finish={finish} next={next} />
        )}
      </div>
      <div className="catalog-foot">
        <small>
          {!stored
            ? 'Local storage unavailable. Progress will not persist.'
            : done.every(Boolean)
              ? 'Lesson complete · Saved on this device'
              : done.filter(Boolean).length + ' of ' + done.length + ' steps complete'}
        </small>
        <a href={l.docs} target="_blank" rel="noreferrer">
          Thru Docs <ArrowUpRight />
        </a>
      </div>
    </main>
  )
}
export default function Lesson() {
  const practiceMode = route === 'challenges'
  const isCase = !practiceMode && topic === caseSlug
  const question = practiceMode ? challenges.find((q) => q.id === topic) : undefined
  const lesson = !practiceMode ? lessons.find((l) => l.id === topic) : undefined
  useEffect(() => {
    document.title =
      (question?.title ??
        lesson?.title ??
        (isCase ? 'When Transactions Fail' : practiceMode ? 'Challenges' : 'Learning path')) +
      ' · Thru Lab'
  }, [question, lesson, practiceMode, isCase])
  if (isCase) return <CaseStudy />
  return question ? (
    <Challenge question={question} />
  ) : lesson ? (
    <Guided lesson={lesson} />
  ) : (
    <Catalog practice={practiceMode} />
  )
}
