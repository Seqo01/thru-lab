// Read-only loopback server. No upload route, build step or user input processing.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { brotliCompressSync } from 'node:zlib'
const read = (path) => readFileSync(new URL(path, import.meta.url))
const assets = new Map()
function add(path, content, type) {
  const bytes = Buffer.from(content)
  assets.set('/' + path, { bytes, compressed: brotliCompressSync(bytes), type })
}
const types = {
  mjs: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  wasm: 'application/wasm',
  json: 'application/json',
}
for (const path of [
  'index.html',
  'style.css',
  'main.mjs',
  'client.mjs',
  'worker-job.mjs',
  'compiler.mjs',
  'wasi.mjs',
  'limits.mjs',
  'run.mjs',
  'vendor/cc.wasm',
  'vendor/LICENSE',
]) {
  add(path, read(path), types[path.split('.').pop()] || 'text/plain')
}
const sources = {}
for (const name of ['engine.c', 'bytes.h', 'engine.h'])
  sources[name] = read('../../program/trace/' + name).toString()
for (const name of ['stddef.h', 'stdint.h']) sources[name] = read('vendor/' + name).toString()
add('sources.json', JSON.stringify(sources), types.json)
add('engine.mjs', stripTypeScriptTypes(read('../../src/replay/engine.ts').toString()), types.mjs)
for (const name of ['trace.wasm', 'records.json'])
  add(name, read('../../src/replay/' + name), types[name.split('.').pop()])
const port = Number(process.env.PORT || 4194)
createServer((req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url
  const asset = assets.get(path)
  if (req.headers.host !== '127.0.0.1:' + port || req.method !== 'GET' || !asset) {
    res.writeHead(404)
    res.end()
    return
  }
  const br = /\bbr\b/.test(req.headers['accept-encoding'] || '')
  const body = br ? asset.compressed : asset.bytes
  res.writeHead(200, {
    'Content-Type': asset.type,
    'Content-Length': body.length,
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'none'; img-src data:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src " +
      (path.endsWith('.mjs') ? "'none'" : "'self'"),
    'Cache-Control': path === '/vendor/cc.wasm' ? 'private, max-age=3600' : 'no-store',
    Vary: 'Accept-Encoding',
    ...(br ? { 'Content-Encoding': 'br' } : {}),
  })
  res.end(body)
}).listen(port, '127.0.0.1', () => console.log('Prototype at http://127.0.0.1:' + port))
