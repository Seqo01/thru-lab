import { lazy, Suspense } from 'react'
import Header from '../replay/Header'
import { route } from './routes'
import '../replay/workbench.css'
import '../trace/trace.css'
import '../replay/inspection.css'
import '../replay/responsive.css'
import './lab.css'

const Home = lazy(() => import('./Home'))
const Lesson = lazy(() => import('./Lesson'))
const Workbench = lazy(() => import('../replay/Workbench'))

export default function Lab() {
  const title = {
    learn: 'Learn',
    challenges: 'Challenges',
    live: 'Live activity',
    playground: 'C playground',
    replay: 'Transaction replay',
    home: '',
  }[route]
  document.title = title ? title + ' · Thru Lab' : 'Thru Lab — Learn. Experiment. Build.'
  return (
    <>
      <Header />
      <Suspense
        fallback={
          <p className="page" role="status">
            Loading…
          </p>
        }
      >
        {route === 'home' ? (
          <Home />
        ) : route === 'learn' || route === 'challenges' ? (
          <Lesson />
        ) : (
          <Workbench />
        )}
      </Suspense>
      <footer className="lab-footer wrap">
        <span>
          Thru Lab <i /> Independent community project
        </span>
        <a href="/replay">Transaction replay</a>
        <a href="/THIRD_PARTY_NOTICES.txt">Notices</a>
        <a href="https://thru.org/docs/" target="_blank" rel="noreferrer">
          Thru Docs ↗
        </a>
      </footer>
    </>
  )
}
