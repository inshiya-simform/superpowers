import { describe, expect, it } from 'vitest'
import { makeSub } from './testing/fixtures'
import { monthlyEquivalentPaise, monthlyTotalPaise, yearlyTotalPaise } from './totals'

describe('totals', () => {
  it('normalises each unit to monthly', () => {
    expect(monthlyEquivalentPaise(makeSub({ costPaise: 120000, cycle: { unit: 'week', every: 1 } }))).toBeCloseTo(520000)
    expect(monthlyEquivalentPaise(makeSub({ costPaise: 450000, cycle: { unit: 'month', every: 3 } }))).toBe(150000)
    expect(monthlyEquivalentPaise(makeSub({ costPaise: 120000, cycle: { unit: 'year', every: 1 } }))).toBe(10000)
    expect(monthlyEquivalentPaise(makeSub({ costPaise: 240000, cycle: { unit: 'year', every: 2 } }))).toBe(10000)
  })

  it('totals count active subscriptions only', () => {
    const subs = [
      makeSub({ costPaise: 64900 }),
      makeSub({ id: 's2', costPaise: 150000, status: 'paused' }),
      makeSub({ id: 's3', costPaise: 29900, status: 'cancelled' }),
      makeSub({ id: 's4', costPaise: 120000, cycle: { unit: 'year', every: 1 } }),
    ]
    expect(monthlyTotalPaise(subs)).toBe(74900)
    expect(yearlyTotalPaise(subs)).toBe(898800)
  })

  it('includes active future-dated subscriptions', () =>
    expect(monthlyTotalPaise([makeSub({ periodStart: '2027-03-01' })])).toBe(64900))

  it('empty list totals zero', () => expect(monthlyTotalPaise([])).toBe(0))
})
