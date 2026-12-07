import type { Subscription } from '../types'

export function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 's1',
    name: 'Netflix',
    costPaise: 64900,
    cycle: { unit: 'month', every: 1 },
    startDate: '2026-01-15',
    periodStart: '2026-01-15',
    status: 'active',
    history: [{ type: 'started', date: '2026-01-15' }],
    ...overrides,
  }
}
