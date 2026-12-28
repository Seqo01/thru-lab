#!/usr/bin/env node
// Manual Betanet run. Only the seven fixed positive steps may enter the signer.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { client } from './network.mjs'
import { expected, scenario } from './plan.mjs'
import { directory, explorer, installed, json, saveVerified, verify } from './integration.mjs'
import { confirm, signStep, submitOnce } from './initialize-once.mjs'
import { generateReport } from './report.mjs'

const text = url => readFileSync(url, 'utf8').trim()
const record = (path, metrics) => {
  if (existsSync(path)) assert.equal(text(path), json(metrics), 'The finalized receipt changed')
  else writeFileSync(path, json(metrics) + '\n', { flag: 'wx', flush: true })
}

function checkTransition(id, row, previous) {
  const plan = expected(id)
  assert.equal(row.id, id)
  assert.equal(row.beforeHex, previous?.afterHex ?? null, 'Previous account data does not match')
  assert.equal(row.beforeSlot, previous?.slot ?? null, 'Unexpected intervening write')
  assert.ok(row.slot > (previous?.slot ?? 0n))
  assert.equal(row.afterSlot, row.slot)
  assert.equal(row.afterHex, plan.after.toString('hex'), 'Account data does not match the WASM output')
  assert.equal(row.event?.hex, plan.event.toString('hex'), 'Event data does not match the WASM output')
  assert.equal(row.wasmCode, 0)
}

// No retry around signing, submission, or the sequence. Only wait for a
// receipt to finalize and for the historical account cursor to catch up.
export async function runSequence({ root, check, sign, send, read, save, report, pause = delay }) {
  const entry = id => new URL(id + '.json', root)
  const stamp = id => new URL(id === '1' ? 'initialize-once.signature' : id + '.signature', root)
  assert.ok(existsSync(entry('1')), 'A verified Initialize record is required')
  let gap = false
  for (let n = 1; n <= 8; n++) {
    const id = String(n)
    if (existsSync(entry(id)) || existsSync(stamp(id))) {
      assert.ok(!gap, 'A step is missing from the transaction records')
      if (existsSync(entry(id)) && existsSync(stamp(id))) {
        assert.equal(JSON.parse(text(entry(id))).signature, text(stamp(id)), 'Conflicting signature records')
      }
    } else {
      assert.ok(!existsSync(new URL(id + '.metrics.json', root)), 'Missing signature record')
      gap = true
    }
  }

  let previous
  for (let n = 1; n <= 8; n++) {
    const id = String(n)
    console.log('Step', id, scenario(id).label)
    const saved = existsSync(entry(id))
    if (!saved && !existsSync(stamp(id))) {
      assert.ok(n >= 2)
      await check()
    }
    const signature = saved ? JSON.parse(text(entry(id))).signature :
      await submitOnce(stamp(id), () => sign(id), send, { stopOnSendError: true })
    console.log(explorer(signature))
    const row = await confirm(signature, (step, sig) =>
      read(step, sig, metrics => record(new URL(step + '.metrics.json', root), metrics)), pause, id)
    assert.equal(row.signature, signature)
    checkTransition(id, row, previous)
    save(row)
    previous = row
  }
  assert.equal(previous.after.value, 77n)
  assert.equal(previous.after.count, 7n)
  console.log('All eight steps verified. Generating the report.')
  const rows = await report()
  assert.equal(rows[7]?.signature, previous.signature, 'The final transaction is missing from the report')
  console.log('Integration complete. Value 77, counter 7.')
}

if (import.meta.main) {
  assert.ok(process.argv.length === 3 && process.argv[2] === '--send-2-to-8', 'An explicit submission flag is required')
  try {
    await installed()
    await runSequence({
      root: directory, check: installed, sign: signStep, read: verify, save: saveVerified,
      send: (request, options) => client.ctx.command.sendTransaction(request, options),
      report: generateReport,
    })
  } catch (error) {
    console.error('Stopped. No automatic resubmission. Keep the records in program/build/betanet/.')
    if (error.code === 'ERR_ASSERTION') console.error(error.generatedMessage ? 'Verification mismatch' : error.message)
    else if (Number.isInteger(error.code)) console.error('RPC code', error.code)
    else if (error.code === 'EEXIST') console.error('Another process is running or the record already exists')
    else console.error('CLI, file or connection error')
    process.exitCode = 1
  }
}
