// Static checks for the Thru C SDK output. No VM or network is involved.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [base, objcopy, objdump] = process.argv.slice(2)
const elf = readFileSync(base + '.elf')
const image = readFileSync(base + '.bin')

// ELF64 little-endian, EM_RISCV and the entry address from config/link.ld.
assert.equal(elf.subarray(0, 6).toString('hex'), '7f454c460201')
assert.equal(elf.readUInt16LE(18), 243)
assert.equal(elf.readBigUInt64LE(24), 0x3000000n)
const entry = execFileSync(objdump, ['-d', '--disassemble=_start', base + '.elf'], { encoding: 'utf8' })
assert.match(entry, /^0*3000000 <_start>:/m)
assert.match(entry, /\bjal\s+(?:ra,)?[0-9a-f]+ <start>/)

// https://thru.org/docs/spec/vm/executable-format/
// v0.5.7 CLI requires at least four bytes of text between the two fields.
assert.ok(image.length >= 20, 'Thru Trace must contain bytecode')
assert.equal(image.readBigUInt64LE(0), 1n, 'invalid header')
assert.equal(image.readBigUInt64LE(image.length - 8), 0n, 'invalid trailer')

const dir = mkdtempSync(join(tmpdir(), 'thru-trace-'))
try {
  const copy = join(dir, 'from-elf.bin')
  execFileSync(objcopy, ['-O', 'binary', base + '.elf', copy])
  assert.ok(image.equals(readFileSync(copy)), 'binary does not match linked ELF')
} finally {
  rmSync(dir, { recursive: true })
}

console.log(`Thru Trace: ${image.length} bytes, SHA-256 ${createHash('sha256').update(image).digest('hex')}`)
