import { rows } from '../replay/data'

const params = new URLSearchParams(location.search)
const signature = params.get('signature')?.trim()
const path = location.pathname.replace(/\/$/, '')
const [, section, slug] = path.split('/')
export const topic =
  slug || (section === 'learn' && params.get('part') === 'run' ? 'first-transaction' : '')
export const part = params.get('part')
export const found = rows.findIndex((r) => r.signature === signature)
export const initial = found >= 0 ? found : rows.findIndex((r) => r.id === params.get('step'))
export const route =
  path === '/live' || (signature && found < 0)
    ? 'live'
    : found >= 0
      ? 'replay'
      : path === '/playground'
        ? 'playground'
        : section === 'challenges'
          ? 'challenges'
          : section === 'learn'
            ? 'learn'
            : path === '/replay' || initial >= 0
              ? 'replay'
              : 'home'
