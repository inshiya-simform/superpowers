import { describe, expect, it } from 'vitest'
import { makeSub } from './testing/fixtures'
import { upcoming } from './upcoming'

const today = '2026-12-07'

describe('upcoming', () => {
  it('upcoming boundaries', () => {
    const subs = [
      makeSub({ id: 'a', name: 'Zee', periodStart: '2026-11-14' }), // 14 Dec = today+7, in
      makeSub({ id: 'b', name: 'Apple', periodStart: '2026-11-14' }), // same day, sorted by name
      makeSub({ id: 'c', name: 'Today', periodStart: '2026-11-07' }), // today, in, first
      makeSub({ id: 'd', name: 'Late', periodStart: '2026-11-15' }), // 15 Dec, out
      makeSub({ id: 'e', name: 'Paused', periodStart: '2026-11-08', status: 'paused' }),
    ]
    expect(upcoming(subs, today).map((u) => [u.subscription.name, u.date])).toEqual([
      ['Today', '2026-12-07'],
      ['Apple', '2026-12-14'],
      ['Zee', '2026-12-14'],
    ])
  })

  it('one entry per weekly subscription', () =>
    expect(
      upcoming([makeSub({ periodStart: '2026-11-30', cycle: { unit: 'week', every: 1 } })], today),
    ).toHaveLength(1))
})
