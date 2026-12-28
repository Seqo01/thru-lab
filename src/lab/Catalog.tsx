import { useEffect, useReducer } from 'react'
import { ArrowRight, Check, ChevronRight, Clock3, RotateCcw } from 'lucide-react'
import {
  challenges,
  challengeUrl,
  lessons,
  minutes,
  ordinal,
  resume,
  solved,
  stepsDone,
} from './curriculum'
import { caseKey, caseSlug } from './advanced'
import { read } from './storage'
import { Sketch } from './Sketch'

export default function Catalog({ practice }: { practice: boolean }) {
  const [, refresh] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    const sync = () => refresh()
    window.addEventListener('pageshow', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const solvedCount = challenges.filter(solved).length
  const allSolved = practice && solvedCount === challenges.length
  const finished = lessons.filter((l) => stepsDone(l).every(Boolean)).length
  const overall = practice ? solvedCount : finished
  const total = practice ? challenges.length : lessons.length
  return (
    <main className="wrap lesson catalog">
      <div className="trail">
        <a href="/">Thru Lab</a>
        <span>/</span>
        {practice ? 'Practice' : 'Learn'}
      </div>
      <div className="bar">
        <h1>{practice ? 'Challenges' : 'Learning path'}</h1>
        <span className="completion">
          <span className="ticks">
            {Array.from({ length: total }, (_, i) => (
              <i key={i} className={i < overall ? 'done' : ''} />
            ))}
          </span>
          {allSolved ? `${overall}/${total}` : `${overall} of ${total}`}{' '}
          {practice ? 'solved' : 'lessons complete'}
        </span>
      </div>
      {allSolved ? (
        <section className="practice-complete" aria-labelledby="practice-title">
          <h2 id="practice-title">
            <Check className="good" /> All challenges completed
          </h2>
          <p>
            You traced state changes, checked account permissions and proof freshness, compared resource
            use, and read transaction results and events.
          </p>
          <div className="actions">
            <a className="action primary" href="/playground">
              Continue to Playground <ArrowRight />
            </a>
            <a className="action" href="/live">
              Explore Live Betanet
            </a>
            <a className="review-link" href="/learn">
              Review lessons
            </a>
          </div>
        </section>
      ) : (
        <p>
          {practice
            ? 'Test your understanding. Each challenge counts once when you answer correctly.'
            : 'Follow one C program across real Betanet transactions. Learn at your own pace.'}
        </p>
      )}
      {lessons.map((l, i) => {
        const done = stepsDone(l)
        const complete = done.every(Boolean)
        const label = 'Lesson ' + ordinal(i)
        return practice ? (
          <section className="group" key={l.id}>
            <h2>
              <span className="micro">{label}</span>
              {l.title}
            </h2>
            {l.challenges.map((q) => (
              <a key={q.id} href={challengeUrl(q)} className="q-link">
                {solved(q) ? <Check className="good" /> : <span className="empty-circle" />}
                {q.title}
                <small>
                  {solved(q)
                    ? 'Solved'
                    : ['scenario', 'freshness', 'budget'].includes(q.view)
                      ? 'Simulation'
                      : 'Betanet record'}
                </small>
                <ChevronRight />
              </a>
            ))}
          </section>
        ) : (
          <a key={l.id} className="course-link" href={resume(l)}>
            <Sketch part={i % 3} />
            <div>
              <span className="micro">
                {label}
                <i />
                <Clock3 />
                {minutes(l)} min
              </span>
              <h2>{l.title}</h2>
              <p>{l.description}</p>
              <div className="trail">
                {complete ? (
                  <>
                    <Check className="good" /> Completed
                  </>
                ) : (
                  done.filter(Boolean).length + ' of ' + done.length + ' steps'
                )}
              </div>
            </div>
            <span className="course-action">
              {complete ? (
                <>
                  <RotateCcw /> Review
                </>
              ) : (
                <>
                  {done.some(Boolean) ? 'Continue' : 'Start'} <ArrowRight />
                </>
              )}
            </span>
          </a>
        )
      })}
      {!practice && (
        <a className="course-link" href={'/learn/' + caseSlug}>
          <Sketch part={2} />
          <div>
            <span className="micro">
              Bonus case study <i />
              <Clock3 /> 5 min
            </span>
            <h2>When Transactions Fail</h2>
            <p>Investigate a real Initialize failure and compare the evidence with a successful call.</p>
            <div className="trail">
              {read(caseKey) ? (
                <>
                  <Check className="good" /> Completed
                </>
              ) : (
                'Optional'
              )}
            </div>
          </div>
          <span className="course-action">
            {read(caseKey) ? 'Review' : 'Investigate'} <ArrowRight />
          </span>
        </a>
      )}
      <div className="catalog-foot">
        <small>Progress is saved in this browser.</small>
        <a href={practice ? '/learn' : '/challenges'}>
          {practice ? 'Back to lessons' : solvedCount + ' of ' + challenges.length + ' challenges solved'}{' '}
          <ArrowRight />
        </a>
      </div>
    </main>
  )
}
