import { describe, expect, it } from 'vitest'
import { nextRenewal } from './renewal'
import { makeSub } from './testing/fixtures'

const today = '2026-12-07'

describe('nextRenewal', () => {
  it('next monthly renewal on or after today', () =>
    expect(nextRenewal(makeSub(), today)).toBe('2026-12-15'))
  it('renewal falling today is today', () =>
    expect(nextRenewal(makeSub({ periodStart: '2026-11-07' }), today)).toBe('2026-12-07'))
  it('started today renews one cycle later', () =>
    expect(nextRenewal(makeSub({ periodStart: today }), today)).toBe('2027-01-07'))
  it('future start returns the start date', () =>
    expect(nextRenewal(makeSub({ periodStart: '2027-02-01' }), today)).toBe('2027-02-01'))
  it('uses periodStart, not startDate, after a resume', () =>
    expect(
      nextRenewal(makeSub({ startDate: '2026-01-01', periodStart: '2026-06-02' }), today),
    ).toBe('2027-01-02'))
  it('every 3 months', () =>
    expect(
      nextRenewal(
        makeSub({ periodStart: '2026-01-01', cycle: { unit: 'month', every: 3 } }),
        today,
      ),
    ).toBe('2027-01-01'))
  it.each(['paused', 'cancelled'] as const)('%s has no renewal', (status) =>
    expect(nextRenewal(makeSub({ status }), today)).toBeNull())
  it('far-past weekly start', () =>
    expect(
      nextRenewal(
        makeSub({ periodStart: '2015-01-04', cycle: { unit: 'week', every: 1 } }),
        today,
      ),
    ).toBe('2026-12-13'))
  it('keeps month-end anchor across a far-past start', () =>
    expect(nextRenewal(makeSub({ periodStart: '2000-01-31' }), '2026-02-20')).toBe('2026-02-28'))
})
