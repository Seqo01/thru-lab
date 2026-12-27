export function workerJob(
  worker: Worker,
  stage: 'compiler',
  data: unknown,
  signal: AbortSignal,
): Promise<{ bytes: Uint8Array; diagnostic: string; ms: number }>
export function workerJob(
  worker: Worker,
  stage: 'run',
  data: unknown,
  signal: AbortSignal,
): Promise<{
  code: number
  value: string
  count: string
  state: string
  checks: null | { calls: number; matches: unknown[] }
}>
