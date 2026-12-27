import sources from 'virtual:trace-sources'
import compilerUrl from '../../experiments/browser-c/vendor/cc.wasm?url'
import Compiler from '../../experiments/browser-c/compiler.mjs?worker'
import Runner from '../../experiments/browser-c/run.mjs?worker'
import { workerJob } from '../../experiments/browser-c/worker-job.mjs'
import originalWasm from '../replay/trace.wasm?url'
import { rows } from '../replay/data'

export const original = 'next = s->value + n;'
async function binary(url: string, max: number, signal: AbortSignal) {
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal })
  if (!response.ok || !response.body)
    throw Error('Could not load the WASM asset. Please reload and try again.')
  const reader = response.body.getReader()
  const bytes = new Uint8Array(max)
  let used = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (used + value.length > max) {
      await reader.cancel()
      throw Error('WASM asset exceeds its size limit.')
    }
    bytes.set(value, used)
    used += value.length
  }
  return bytes.slice(0, used)
}
export async function compareEdit(body: string, signal: AbortSignal, progress: (status: string) => void) {
  if (!sources['engine.c'].includes(original)) throw Error('The Add calculation could not be located.')
  const [compiler, reference] = await Promise.all([
    binary(compilerUrl, 400000, signal),
    binary(originalWasm, 32768, signal),
  ])
  const run = async (text: string, verify: boolean) => {
    signal.throwIfAborted()
    const compiled = await workerJob(
      new Compiler(),
      'compiler',
      { compiler, sources, body: text, original },
      signal,
    )
    signal.throwIfAborted()
    const result = await workerJob(
      new Runner(),
      'run',
      { bytes: compiled.bytes, verify, reference: reference.buffer, records: rows },
      signal,
    )
    return { ...result, diagnostic: compiled.diagnostic }
  }
  progress('Checking the original against eight records…')
  const baseline = await run(original, true)
  if (baseline.checks?.matches.length !== 8) throw Error('Original engine verification failed.')
  progress('Compiling and running your edit…')
  const edited = await run(body, false)
  return { baseline, edited }
}
