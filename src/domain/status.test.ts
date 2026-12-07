import { describe, it, expect } from 'vitest'
import {
  StatusTransitionError,
  createSubscription,
  pauseSubscription,
  resumeSubscription,
  cancelSubscription,
  editSubscription,
  lastStatusChange,
  canPause,
} from './status'
import { makeSub } from './testing/fixtures'
import type { SubscriptionDraft } from './types'

const today = '2026-12-07'
const active = makeSub()
const draft = (o: Partial<SubscriptionDraft> = {}): SubscriptionDraft => ({
  name: 'Netflix',
  costPaise: 64900,
  cycle: { unit: 'month', every: 1 },
  startDate: '2026-01-15',
  ...o,
})

describe('createSubscription', () => {
  it('builds an active subscription and omits blank category', () => {
    const s = createSubscription(draft({ category: '  ', startDate: '2026-02-03' }), 'x1')
    expect('category' in s).toBe(false)
    expect(s.id).toBe('x1')
    expect(s.status).toBe('active')
    expect(s.periodStart).toBe('2026-02-03')
    expect(s.history).toEqual([{ type: 'started', date: '2026-02-03' }])
  })
})

describe('pause', () => {
  it('pauses an active subscription without mutating it', () => {
    const p = pauseSubscription(active, today)
    expect(p.status).toBe('paused')
    expect(p.history.at(-1)).toEqual({ type: 'paused', date: today })
    expect(active.status).toBe('active')
    expect(active.history).toHaveLength(1)
  })
  it('throws for paused, cancelled and not-yet-started', () => {
    expect(() => pauseSubscription(pauseSubscription(active, today), today)).toThrow(StatusTransitionError)
    expect(() => pauseSubscription(makeSub({ status: 'cancelled' }), today)).toThrow(StatusTransitionError)
    expect(() => pauseSubscription(makeSub({ periodStart: '2027-01-01' }), today)).toThrow(StatusTransitionError)
  })
})

describe('resume', () => {
  it('resumes a paused subscription from today', () => {
    const r = resumeSubscription(pauseSubscription(active, '2026-03-01'), today)
    expect(r.status).toBe('active')
    expect(r.periodStart).toBe(today)
    expect(r.startDate).toBe('2026-01-15')
  })
  it('throws for active and cancelled', () => {
    expect(() => resumeSubscription(active, today)).toThrow(StatusTransitionError)
    expect(() => resumeSubscription(makeSub({ status: 'cancelled' }), today)).toThrow(StatusTransitionError)
  })
})

describe('cancel', () => {
  it('cancels from active and from paused', () => {
    expect(cancelSubscription(active, today).status).toBe('cancelled')
    const c = cancelSubscription(pauseSubscription(active, '2026-03-01'), today)
    expect(c.status).toBe('cancelled')
    expect(c.history.at(-1)).toEqual({ type: 'cancelled', date: today })
  })
  it('throws when already cancelled', () => {
    expect(() => cancelSubscription(cancelSubscription(active, today), today)).toThrow(StatusTransitionError)
  })
})

describe('repeated pause and resume', () => {
  it('keeps history in order and periodStart at the last resume', () => {
    let s = pauseSubscription(active, '2026-03-01')
    s = resumeSubscription(s, '2026-05-01')
    s = pauseSubscription(s, '2026-08-01')
    s = resumeSubscription(s, '2026-10-01')
    expect(s.history.map((h) => h.type)).toEqual(['started', 'paused', 'resumed', 'paused', 'resumed'])
    expect(s.history.map((h) => h.date)).toEqual(['2026-01-15', '2026-03-01', '2026-05-01', '2026-08-01', '2026-10-01'])
    expect(s.periodStart).toBe('2026-10-01')
  })
})

describe('editSubscription', () => {
  it('moves startDate, periodStart and started entry when never resumed', () => {
    const e = editSubscription(active, draft({ startDate: '2026-02-01', name: 'Hulu' }))
    expect(e.name).toBe('Hulu')
    expect(e.startDate).toBe('2026-02-01')
    expect(e.periodStart).toBe('2026-02-01')
    expect(e.history[0].date).toBe('2026-02-01')
    expect(active.startDate).toBe('2026-01-15')
  })
  it('keeps periodStart after a resume', () => {
    const resumed = resumeSubscription(pauseSubscription(active, '2026-03-01'), '2026-05-01')
    const e = editSubscription(resumed, draft({ startDate: '2026-02-01' }))
    expect(e.startDate).toBe('2026-02-01')
    expect(e.periodStart).toBe('2026-05-01')
    expect(e.history[0].date).toBe('2026-02-01')
  })
  it('rejects a start date after the first pause, allows earlier, keeps status', () => {
    const paused = pauseSubscription(active, '2026-03-01')
    expect(() => editSubscription(paused, draft({ startDate: '2026-04-01' }))).toThrow(StatusTransitionError)
    const e = editSubscription(paused, draft({ startDate: '2026-02-20' }))
    expect(e.status).toBe('paused')
    expect(e.periodStart).toBe('2026-02-20')
  })
  it('throws for a cancelled subscription', () => {
    expect(() => editSubscription(cancelSubscription(active, today), draft())).toThrow(StatusTransitionError)
  })
  it('omits blank category', () => {
    const e = editSubscription(makeSub({ category: 'Video' }), draft({ category: ' ' }))
    expect('category' in e).toBe(false)
  })
})

describe('lastStatusChange', () => {
  it('returns the latest history date', () => {
    expect(lastStatusChange(pauseSubscription(active, '2026-03-01'))).toBe('2026-03-01')
    expect(lastStatusChange(active)).toBe('2026-01-15')
  })
})

describe('canPause', () => {
  it('is true for an active subscription whose period started before today', () => {
    expect(canPause(makeSub({ periodStart: '2026-11-01' }), today)).toBe(true)
  })
  it('is true on the boundary periodStart === today', () => {
    expect(canPause(makeSub({ periodStart: today }), today)).toBe(true)
  })
  it('is false when periodStart is in the future', () => {
    expect(canPause(makeSub({ periodStart: '2026-12-08' }), today)).toBe(false)
  })
  it('is false when not active', () => {
    expect(canPause(makeSub({ status: 'paused' }), today)).toBe(false)
    expect(canPause(makeSub({ status: 'cancelled' }), today)).toBe(false)
  })
})
