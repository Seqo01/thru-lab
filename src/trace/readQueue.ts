// Per-tab public reads only. The largest anonymous methods use a full second's quota.
export const pollMs = 30000
export const backoff = (n: number) => Math.min(240000, 15000 * 2 ** Math.min(4, Math.max(n - 1, 0)))
export function retryAfter(value: string | null, now: number) {
  if (!value) return 0
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now
  return Number.isFinite(ms) ? Math.max(0, ms) : 0
}
export class CoolingDown extends Error {}
type Entry = { promise: Promise<unknown>; controller: AbortController; users: number }
type Cache = { value: unknown; expires: number }
export class ReadQueue {
  private pending = new Map<string, Entry>()
  private cache = new Map<string, Cache>()
  private tail = Promise.resolve()
  private next = 0
  private retry = 0
  private failures = 0
  private readonly policy: (error: unknown) => number | undefined
  private readonly clock: () => number
  private readonly sleep: (ms: number) => Promise<void>
  constructor(
    policy: (error: unknown) => number | undefined,
    clock = () => Date.now(),
    sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms)),
  ) {
    this.policy = policy
    this.clock = clock
    this.sleep = sleep
  }
  get cooldown() {
    return Math.max(0, this.retry - this.clock())
  }
  read<T>(
    key: string,
    ttl: number,
    signal: AbortSignal,
    request: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    if (signal.aborted) return Promise.reject(signal.reason)
    const item = this.cache.get(key)
    if (item && item.expires > this.clock()) return Promise.resolve(item.value as T)
    this.cache.delete(key)
    let entry = this.pending.get(key)
    if (!entry || entry.controller.signal.aborted) {
      const controller = new AbortController()
      const promise = this.tail.then(async () => {
        controller.signal.throwIfAborted()
        if (this.cooldown) throw new CoolingDown()
        const delay = this.next - this.clock()
        if (delay > 0) await this.sleep(delay)
        controller.signal.throwIfAborted()
        try {
          const value = await request(controller.signal)
          controller.signal.throwIfAborted()
          this.failures = 0
          if (this.cache.size >= 40) this.cache.delete(this.cache.keys().next().value!)
          this.cache.set(key, { value, expires: this.clock() + ttl })
          return value
        } catch (err) {
          if (!controller.signal.aborted) {
            const wait = this.policy(err)
            if (wait !== undefined) this.retry = this.clock() + Math.max(wait, backoff(++this.failures))
          }
          throw err
        } finally {
          this.next = this.clock() + 1550
        }
      })
      entry = { promise, controller, users: 0 }
      this.pending.set(key, entry)
      const clean = () => {
        if (this.pending.get(key)?.controller === controller) this.pending.delete(key)
      }
      this.tail = promise.then(clean, clean)
    }
    const shared = entry
    shared.users++
    return new Promise<T>((resolve, reject) => {
      const abort = () => {
        reject(signal.reason)
        if (--shared.users === 0)
          queueMicrotask(() => {
            if (!shared.users) shared.controller.abort()
          })
      }
      signal.addEventListener('abort', abort, { once: true })
      shared.promise
        .then((value) => resolve(value as T), reject)
        .finally(() => signal.removeEventListener('abort', abort))
    })
  }
}
