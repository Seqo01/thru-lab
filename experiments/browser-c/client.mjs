import { workerJob } from './worker-job.mjs'
import { validateBody, OUTPUT_LIMIT } from './limits.mjs'
async function asset(name) {
  const response = await fetch(name, { credentials: 'omit', redirect: 'error' })
  if (!response.ok) throw Error('Asset unavailable · ' + name)
  return response
}
export const sources = async () => (await asset('sources.json')).json()
export function originalLine(files) {
  const line = files['engine.c'].match(/case TRACE_ADD:[^]*?\n\s*(next = [^;]+;)/)?.[1]
  if (!line || line !== 'next = s->value + n;') throw Error('Unexpected Trace source.')
  return line
}
export async function load() {
  const t = performance.now()
  const [compiler, reference, records] = await Promise.all([
    asset('vendor/cc.wasm').then((r) => r.arrayBuffer()),
    asset('trace.wasm').then((r) => r.arrayBuffer()),
    asset('records.json').then((r) => r.json()),
  ])
  const entry = performance
    .getEntriesByType('resource')
    .filter((e) => e.name.endsWith('/vendor/cc.wasm'))
    .at(-1)
  return {
    compiler: new Uint8Array(compiler),
    reference,
    records,
    loadMs: performance.now() - t,
    asset: entry && {
      encoded: entry.encodedBodySize,
      raw: entry.decodedBodySize,
      transfer: entry.transferSize,
      duration: entry.duration,
    },
  }
}
function job(stage, data) {
  return workerJob(new Worker('./' + stage + '.mjs', { type: 'module' }), stage, data)
}
export function build(runtime, files, body) {
  validateBody(body)
  return job('compiler', {
    compiler: runtime.compiler,
    sources: files,
    body,
    original: originalLine(files),
  })
}
export function execute(runtime, bytes, verify = false, benchmark = false) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > OUTPUT_LIMIT)
    throw Error('Invalid module size.')
  return job('run', { bytes, reference: runtime.reference, records: runtime.records, verify, benchmark })
}
