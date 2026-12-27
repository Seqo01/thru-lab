export function workerJob(worker, stage, data, signal) {
  return new Promise((resolve, reject) => {
    const started = performance.now()
    const budget = stage === 'compiler' ? 5000 : 1500
    const abort = () => finish({ error: 'Cancelled' })
    const timeout = setTimeout(() => finish({ error: stage + ' timeout · worker stopped' }), budget)
    function finish(result) {
      signal?.removeEventListener('abort', abort)
      clearTimeout(timeout)
      worker.terminate()
      if (result.error) reject(Error(result.error))
      else resolve({ ...result, wall: performance.now() - started })
    }
    if (signal?.aborted) return abort()
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (e) => finish(e.data)
    worker.onerror = (e) => finish({ error: e.message || 'Worker blocked' })
    worker.onmessageerror = () => finish({ error: 'Invalid response' })
    try {
      worker.postMessage(data)
    } catch (e) {
      finish({ error: e.message })
    }
  })
}
