// Print a single reviewed CLI command only after a fresh anonymous preflight.
// No signer, submission API, shell evaluation or automatic retry.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { MANAGER_PROGRAM_ADDRESS } from '@thru/sdk'
import { program, rpc, seed } from './network.mjs'

assert.equal(process.argv.length, 2)
const cwd = fileURLToPath(new URL('../../', import.meta.url))
execFileSync(process.execPath, ['program/betanet/preflight.mjs'], { cwd, stdio: 'inherit' })
console.log('Preview only. Obtain separate approval before running this command manually from the project root.')
console.log('Expected program', program)
console.log([
  'thru', '--url', rpc, '--json', 'program', 'create', seed,
  'program/build/thruvm/bin/thru_trace_c.bin', '--abi', 'program/trace.abi.yaml',
  '--manager', MANAGER_PROGRAM_ADDRESS, '--chunk-size', '30720', '--fee-payer', 'trace-deploy',
].join(' '))
