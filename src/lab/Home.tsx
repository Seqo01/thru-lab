import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock3,
  BookOpen,
  CodeXml,
  Activity,
  Puzzle,
  Terminal,
  ChartNoAxesCombined,
  ArrowLeftRight,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import Stack from './Stack'
import { course, progress } from './course'

import { Sketch } from './Sketch'
export default function Home() {
  const [done, set] = useState(progress)
  useEffect(() => {
    const sync = () => set(progress())
    window.addEventListener('pageshow', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const count = done.filter(Boolean).length
  const next = course.parts[done.indexOf(false)]
  return (
    <main className="wrap home">
      <section className="hero">
        <div className="promise">
          <h1>
            Learn<span>.</span>
            <br />
            Experiment<span>.</span>
            <br />
            Build<span>.</span>
          </h1>
          <p>
            Understand your first Thru transaction in five minutes.
            <br />
            No wallet. No setup.
          </p>
          <div className="actions">
            <a href={next?.url ?? '/learn'} className="action primary">
              {!count ? 'Start learning' : next ? 'Continue learning' : 'All lessons'} <ArrowRight />
            </a>
            <a className="action" href="/playground">
              <Terminal /> Try playground
            </a>
          </div>
        </div>
        <Stack />
      </section>
      <div className="feature-links" role="navigation" aria-label="Explore Thru Lab">
        <a href="/learn">
          <BookOpen /> 6 Interactive Lessons
        </a>
        <a href="/challenges">
          <Puzzle /> 12 Challenges
        </a>
        <a href="/playground?mode=edit">
          <CodeXml /> Browser C Compiler
        </a>
        <a href="/live">
          <Activity /> Live Betanet
        </a>
      </div>
      <section className="pathway" id="learning-path">
        <div className="bar">
          <h2>
            <a href={course.parts[0].url}>
              Introductory lesson <ChevronRight />
            </a>
          </h2>
          <span className="completion" title="Introductory lesson progress on this device">
            <span className="ticks">
              {done.map((v, i) => (
                <i key={i} className={v ? 'done' : ''} />
              ))}
            </span>
            {count} of {done.length} steps
          </span>
        </div>
        <div className="steps">
          {course.parts.map((p, i) => (
            <a key={p.url} className="step" href={p.url}>
              <span className="micro">
                {done[i] ? <Check /> : '0' + (i + 1)} <i /> {done[i] ? 'Completed' : p.kind}
              </span>
              <h3>{p.title}</h3>
              <span className="time">
                <Clock3 />
                {p.minutes} min <ArrowRight />
              </span>
              <Sketch part={i} />
            </a>
          ))}
        </div>
      </section>
      <section className="experiments">
        <div className="bar">
          <h2>Explore experiments</h2>
          <a href="/playground">
            Playground <ArrowUpRight />
          </a>
        </div>
        <a href="/replay">
          <ChartNoAxesCombined />
          <span>
            Transaction replay<small>Follow one account through eight transactions.</small>
          </span>
          <em>Verified Betanet</em>
          <ChevronRight />
        </a>
        <a href="/playground?step=6">
          <Terminal />
          <span>
            Change the inputs<small>Try adding a different number to the lesson account.</small>
          </span>
          <em>Local WASM</em>
          <ChevronRight />
        </a>
        <a href="/lab">
          <ArrowLeftRight />
          <span>
            Token transfer<small>Move simulated tokens between two accounts.</small>
          </span>
          <em>Local simulation</em>
          <ChevronRight />
        </a>
      </section>
    </main>
  )
}
