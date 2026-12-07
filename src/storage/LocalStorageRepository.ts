import { MAX_EVERY } from '../domain/validation'
import type { Subscription } from '../domain/types'
import type { SubscriptionRepository } from './SubscriptionRepository'

export const STORAGE_KEY = 'subscription-tracker:v1'
const CORRUPT_KEY = `${STORAGE_KEY}:corrupt`

const UNITS = ['week', 'month', 'year']
const STATUSES = ['active', 'paused', 'cancelled']
const EVENT_TYPES = ['started', 'paused', 'resumed', 'cancelled']

function isStatusEvent(v: unknown): boolean {
  return (
    isRecord(v) &&
    typeof v.type === 'string' &&
    EVENT_TYPES.includes(v.type) &&
    typeof v.date === 'string'
  )
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

function isSubscription(v: unknown): v is Subscription {
  if (!isRecord(v)) return false
  const cycle = v.cycle
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.startDate === 'string' &&
    typeof v.periodStart === 'string' &&
    typeof v.costPaise === 'number' &&
    isRecord(cycle) &&
    typeof cycle.unit === 'string' &&
    UNITS.includes(cycle.unit) &&
    Number.isInteger(cycle.every) &&
    (cycle.every as number) >= 1 &&
    (cycle.every as number) <= MAX_EVERY &&
    typeof v.status === 'string' &&
    STATUSES.includes(v.status) &&
    Array.isArray(v.history) &&
    v.history.length > 0 &&
    v.history.every(isStatusEvent)
  )
}

export class LocalStorageRepository implements SubscriptionRepository {
  private storage: Storage

  constructor(storage: Storage) {
    this.storage = storage
  }

  async list(): Promise<Subscription[]> {
    return this.read()
  }

  async save(sub: Subscription): Promise<void> {
    const subs = this.read()
    const i = subs.findIndex((s) => s.id === sub.id)
    if (i >= 0) subs[i] = sub
    else subs.push(sub)
    this.write(subs)
  }

  async delete(id: string): Promise<void> {
    this.write(this.read().filter((s) => s.id !== id))
  }

  private read(): Subscription[] {
    const raw = this.storage.getItem(STORAGE_KEY)
    if (raw === null) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      if (
        isRecord(parsed) &&
        parsed.version === 1 &&
        Array.isArray(parsed.subscriptions) &&
        parsed.subscriptions.every(isSubscription)
      ) {
        return parsed.subscriptions
      }
    } catch {
      // fall through to corrupt handling
    }
    this.backUp(raw)
    return []
  }

  // Never overwrites an existing backup: a distinct corrupt value goes to the
  // next free numbered key, and a value already backed up is not re-warned.
  private backUp(raw: string): void {
    let key = CORRUPT_KEY
    for (let n = 2; ; n++) {
      const existing = this.storage.getItem(key)
      if (existing === raw) return
      if (existing === null) break
      key = `${CORRUPT_KEY}:${n}`
    }
    this.storage.setItem(key, raw)
    console.warn(`Stored subscriptions were unreadable; backed up to "${key}" and starting empty.`)
  }

  private write(subs: Subscription[]): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, subscriptions: subs }))
  }
}
