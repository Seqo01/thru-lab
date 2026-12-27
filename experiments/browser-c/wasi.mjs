// Minimal WASI Preview 1 host for the pinned compiler only.
// Temporary files, sources and diagnostics exist only in this worker.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const NOENT = 44,
  BADF = 8
const Exit = Symbol('exit')
export function compile(module, sources) {
  const argv = [
    'wcc',
    '-nostdlib',
    '-I.',
    '--entry-point=trace_step',
    '-o',
    'result.wasm',
    'engine.c',
  ].map((a) => encoder.encode(a + '\0'))
  const argvSize = argv.reduce((n, a) => n + a.length, 0)
  let memory,
    exit = 0,
    diagnosticSize = 0,
    next = 5,
    created = 0
  const files = new Map()
  const descriptors = new Map()
  const diagnostics = new Uint8Array(4096)
  for (const [name, data] of Object.entries(sources)) {
    const bytes = encoder.encode(data)
    files.set(name, { bytes, size: bytes.length, readonly: true })
  }
  const view = () => new DataView(memory.buffer)
  const bytes = (p, n) => new Uint8Array(memory.buffer, p, n)
  const put = (p, val) => view().setUint32(p, val, true)
  const path = (fd, p, n) => {
    if ((fd !== 3 && fd !== 4) || n > 256) throw Error('Invalid virtual path.')
    return decoder.decode(bytes(p, n)).replace(/^(?:\.\/|\/)+/, '')
  }
  function stat(file, out) {
    if (!file) return NOENT
    bytes(out, 64).fill(0)
    bytes(out + 16, 1)[0] = 4
    view().setBigUint64(out + 32, BigInt(file.size), true)
    return 0
  }
  function io(write, fd, ptr, count, out) {
    if (count > 64 || count < 0) throw Error('I/O vector limit.')
    let total = 0
    const handle = descriptors.get(fd)
    for (let i = 0; i < count; i++) {
      const data = bytes(view().getUint32(ptr, true), view().getUint32(ptr + 4, true))
      ptr += 8
      if (write && (fd === 1 || fd === 2)) {
        if (diagnosticSize + data.length > diagnostics.length)
          throw Error('Diagnostic output limit reached.')
        diagnostics.set(data, diagnosticSize)
        diagnosticSize += data.length
        total += data.length
        continue
      }
      if (!handle) return BADF
      const { file, pos } = handle
      if (write) {
        if (file.readonly || pos + data.length > file.bytes.length)
          throw Error('Compiler file limit reached.')
        file.bytes.set(data, pos)
        handle.pos += data.length
        file.size = Math.max(file.size, handle.pos)
      } else {
        const src = file.bytes.subarray(pos, Math.min(file.size, pos + data.length))
        data.set(src)
        handle.pos += src.length
      }
      total += handle.pos - pos
    }
    put(out, total)
    return 0
  }
  const wasi = {
    args_sizes_get(n, s) {
      put(n, argv.length)
      put(s, argvSize)
      return 0
    },
    args_get(p, b) {
      for (const arg of argv) {
        put(p, b)
        bytes(b, arg.length).set(arg)
        p += 4
        b += arg.length
      }
      return 0
    },
    proc_exit(code) {
      exit = code
      throw Exit
    },
    random_get(p, n) {
      crypto.getRandomValues(bytes(p, n))
      return 0
    },
    fd_prestat_get(fd, out) {
      if (fd !== 3 && fd !== 4) return BADF
      put(out, 0)
      put(out + 4, 1)
      return 0
    },
    fd_prestat_dir_name(fd, p) {
      bytes(p, 1)[0] = fd === 3 ? 46 : 47
      return 0
    },
    path_filestat_get(fd, flags, p, n, out) {
      return stat(files.get(path(fd, p, n)), out)
    },
    fd_filestat_get(fd, out) {
      return stat(descriptors.get(fd)?.file, out)
    },
    path_open(fd, flags, p, n, oflags, rights, inherited, fdflags, out) {
      const name = path(fd, p, n)
      let file = files.get(name)
      if (!file && oflags & 1) {
        if (++created > 6 || !(name === 'result.wasm' || /^tmp\/[\w.-]+$/.test(name))) return NOENT
        file = { bytes: new Uint8Array(128 * 1024), size: 0 }
        files.set(name, file)
      }
      if (!file) return NOENT
      if (next > 64) throw Error('Compiler descriptor limit reached.')
      descriptors.set(next, { file, pos: 0 })
      put(out, next++)
      return 0
    },
    path_unlink_file(fd, p, n) {
      const name = path(fd, p, n)
      return name.startsWith('tmp/') && files.delete(name) ? 0 : NOENT
    },
    fd_close(fd) {
      return descriptors.delete(fd) ? 0 : BADF
    },
    fd_read(...args) {
      return io(false, ...args)
    },
    fd_write(...args) {
      return io(true, ...args)
    },
    fd_seek(fd, offset, whence, out) {
      const h = descriptors.get(fd)
      if (!h) return BADF
      const pos = [0, h.pos, h.file.size][whence] + Number(offset)
      if (!Number.isSafeInteger(pos) || pos < 0 || pos > h.file.bytes.length) return 28
      h.pos = pos
      // The xcc wrapper takes size_t* (32-bit), not a WASI u64 pointer.
      put(out, pos)
      return 0
    },
  }
  const instance = new WebAssembly.Instance(module, { wasi_snapshot_preview1: wasi })
  memory = instance.exports.memory
  try {
    instance.exports._start()
  } catch (e) {
    if (e !== Exit) throw e
  }
  const diagnostic = decoder
    .decode(diagnostics.subarray(0, diagnosticSize))
    .replace(/\x1b\[[0-9;]*m/g, '')
  const file = files.get('result.wasm')
  if (exit !== 0 || !file) throw Error(diagnostic || 'WCC exited with status ' + exit)
  return { bytes: file.bytes.slice(0, file.size), diagnostic, memory: memory.buffer.byteLength }
}
