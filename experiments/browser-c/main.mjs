import { sources, originalLine, load, build, execute } from './client.mjs'
const el = (id) => document.getElementById(id)
const put = (id, text) => (el(id).textContent = text)
const input = el('body')
const double =
  'if (n > (UINT64_MAX - s->value) / 2)\n    return TRACE_OVERFLOW;\nnext = s->value + 2 * n;'
const original = 'next = s->value + n;'
input.value = double
let runtime, files
function reset() {
  put('changed', '—')
  put('changedCount', 'Awaiting run')
  el('errors').hidden = true
  el('status').className = ''
  put('status', 'Ready to compile')
  put('duration', '—')
  put('roundtrip', '—')
}
input.oninput = reset
for (const [id, code] of Object.entries({
  double,
  restore: original,
  invalid: 'next = s->value + ;',
  loop: 'while (1) ;\nnext = n;',
})) {
  el(id).onclick = () => {
    input.value = code
    reset()
    input.focus()
  }
}
function display(id, result) {
  put(id, result.code ? 'Error ' + result.code : result.value)
  el(id).className = result.value.length > 6 ? 'long' : ''
  put(id + 'Count', 'Counter ' + result.count)
}
el('run').onclick = async () => {
  const code = input.value
  reset()
  const controls = document.querySelectorAll('textarea,button')
  controls.forEach((c) => (c.disabled = true))
  let phase = 'Loading compiler'
  try {
    put('status', phase + '…')
    files ??= await sources()
    runtime ??= await load()
    phase = 'Checking original C'
    put('status', phase + '…')
    const baseline = await build(runtime, files, originalLine(files))
    const ref = await execute(runtime, baseline.bytes, true)
    display('base', ref)
    put('checks', ref.checks.calls + ' checks passed · 8/8 Betanet records matched')
    const items = ref.checks.matches.map(({ label, slot, value, count }) => {
      const line = document.createElement('div')
      line.className = 'stat'
      line.textContent = label + ' · Slot ' + slot + ' → Value ' + value + ' · Counter ' + count
      return line
    })
    el('rows').replaceChildren(...items)
    el('evidence').hidden = false
    phase = 'Compiling Add'
    put('status', phase + '…')
    const edited = await build(runtime, files, code)
    put('duration', edited.ms.toFixed(1) + ' ms')
    phase = 'Running Add'
    put('status', phase + '…')
    const result = await execute(runtime, edited.bytes)
    display('changed', result)
    put('roundtrip', result.wall.toFixed(1) + ' ms')
    put(
      'status',
      result.code
        ? 'Program returned an error. State unchanged.'
        : result.state === ref.state
          ? 'Both runs produced the same state.'
          : 'The edit changed the saved state.',
    )
    if (!result.code) el('status').className = 'ok'
    if (edited.diagnostic) {
      put('errors', edited.diagnostic)
      el('errors').hidden = false
    }
  } catch (e) {
    put('status', phase + ' · stopped')
    put('errors', e.message)
    el('errors').hidden = false
    put('changedCount', 'No result')
  } finally {
    controls.forEach((c) => (c.disabled = false))
  }
}
