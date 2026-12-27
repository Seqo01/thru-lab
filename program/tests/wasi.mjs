import { readFileSync } from 'node:fs'
import { WASI } from 'node:wasi'

const wasi = new WASI({ version: 'preview1', returnOnExit: true })
const binary = readFileSync(new URL('../build/test_engine.wasm', import.meta.url))
const { instance } = await WebAssembly.instantiate(binary, wasi.getImportObject())
process.exitCode = wasi.start(instance)
