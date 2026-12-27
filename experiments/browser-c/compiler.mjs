import { compile } from './wasi.mjs'
import { boundedModule, COMPILER_HASH, validateBody } from './limits.mjs'
onmessage = async ({ data: { compiler, sources, body, original } }) => {
  try {
    validateBody(body)
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', compiler)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
    if (hash !== COMPILER_HASH) throw Error('Compiler integrity check failed.')
    const t = performance.now()
    const module = boundedModule(compiler, true)
    const source = sources['engine.c']
    if (!source.includes(original)) throw Error('Add source not found.')
    sources['engine.c'] = source.replace(original, () => body)
    const result = compile(module, sources)
    boundedModule(result.bytes)
    postMessage({ ...result, ms: performance.now() - t }, [result.bytes.buffer])
  } catch (e) {
    postMessage({ error: String(e.message || e).slice(0, 4096) })
  }
}
