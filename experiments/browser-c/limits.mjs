// Narrow policy for the pinned WCC output. Reject features we don't need.
export const SOURCE_LIMIT = 1024
export const OUTPUT_LIMIT = 32 * 1024
export const COMPILER_HASH = '006957a772cb5ee8ab663ffa6927c98f0d5ea22c4ac462c63e58008664a2cbf3'
export function validateBody(body) {
  if (typeof body !== 'string' || !body.trim() || body.length > SOURCE_LIMIT)
    throw Error('Enter 1–1024 ASCII characters.')
  // No preprocessor, quotes, brace escapes or comment escapes. WCC handles syntax.
  if (/[^a-zA-Z0-9_ \t\r\n()=+\-*/%<>!&|^~?:;]/.test(body) || /\/[*\/]/.test(body))
    throw Error('Use plain C statements without headers, comments or braces.')
}

// WCC emits one non-shared, unbounded wasm32 memory with a one-page minimum.
// Set the maximum before final compilation and instantiation, including for WCC itself.
export function boundedModule(bytes, compiler = false) {
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.length > (compiler ? 400000 : OUTPUT_LIMIT) ||
    !WebAssembly.validate(bytes)
  )
    throw Error('Invalid or oversized WebAssembly.')
  let i = 8,
    start = -1,
    end
  function uint() {
    let value = 0
    for (let j = 0; j < 5; j++) {
      const b = bytes[i++]
      value += (b & 127) * 2 ** (7 * j)
      if (!(b & 128)) return value
    }
    throw Error('Bad section size.')
  }
  while (i < bytes.length) {
    const section = i,
      id = bytes[i++],
      length = uint()
    if (!compiler && ![0, 1, 3, 5, 6, 7, 10, 11].includes(id))
      throw Error('Forbidden module section ' + id)
    if (id === 5) {
      if (length !== 3 || bytes[i] !== 1 || bytes[i + 1] !== 0 || bytes[i + 2] !== 1)
        throw Error('Unexpected memory layout.')
      start = section
      end = i + length
    }
    if (!compiler && id === 11 && (length !== 1 || bytes[i] !== 0))
      throw Error('Static data is disabled.')
    i += length
  }
  if (start < 0) throw Error('Missing memory.')
  const memory = compiler ? [5, 5, 1, 1, 1, 128, 2] : [5, 4, 1, 1, 1, 1] // 256 pages / 1 page
  const limited = new Uint8Array(start + memory.length + bytes.length - end)
  limited.set(bytes.subarray(0, start))
  limited.set(memory, start)
  limited.set(bytes.subarray(end), start + memory.length)
  const mod = new WebAssembly.Module(limited)
  if (!compiler) {
    const exports = WebAssembly.Module.exports(mod)
    if (
      WebAssembly.Module.imports(mod).length ||
      exports.length !== 2 ||
      !exports.some((e) => e.kind === 'function' && e.name === 'trace_step') ||
      !exports.some((e) => e.kind === 'memory' && e.name === 'memory')
    )
      throw Error('Only trace_step and memory may be exported.')
  }
  return mod
}
