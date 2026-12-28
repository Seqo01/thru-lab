import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import '@fontsource-variable/inter/index.css'
import Footer from './ui/Footer'

const lab = location.pathname.replace(/\/$/, '') === '/lab'
const Page = lab
  ? lazy(async () => {
      document.title = 'Token Transfer · Thru Lab'
      await import('./styles.css')
      return import('./App')
    })
  : lazy(() => import('./lab/Lab'))

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={null}>
    <Page />
    <Footer />
  </Suspense>,
)
