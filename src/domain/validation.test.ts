import { describe, it, expect } from 'vitest'
import { parseCostToPaise, validateForm } from './validation'
import type { SubscriptionFormValues } from './validation'
import { pauseSubscription } from './status'
import { makeSub } from './testing/fixtures'

const good: SubscriptionFormValues = {
  name: ' Netflix ',
  cost: '649',
  every: '1',
  unit: 'month',
  startDate: '2026-01-15',
  category: '',
}

function pausedSub() {
  return pauseSubscription(
    makeSub({ startDate: '2026-01-01', periodStart: '2026-01-01' }),
    '2026-03-01',
  )
}

describe('parseCostToPaise', () => {
  it.each([
    ['649', 64900],
    [' 649 ', 64900],
    ['1,500', 150000],
    ['649.5', 64950],
    ['649.99', 64999],
  ])('parses %j', (input, expected) => {
    expect(parseCostToPaise(input)).toBe(expected)
  })

  it.each(['649.999', 'abc', '0', '-5', ''])('rejects %j', (input) => {
    expect(parseCostToPaise(input)).toBeNull()
  })
})

describe('validateForm', () => {
  it('returns a trimmed draft without category when blank', () => {
    const result = validateForm(good)
    expect(result).toEqual({
      ok: true,
      draft: {
        name: 'Netflix',
        costPaise: 64900,
        cycle: { unit: 'month', every: 1 },
        startDate: '2026-01-15',
      },
    })
    if (result.ok) expect('category' in result.draft).toBe(false)
  })

  it('trims and keeps a category', () => {
    const result = validateForm({ ...good, category: ' Video ' })
    expect(result.ok && result.draft.category).toBe('Video')
  })

  it('reports all field errors', () => {
    expect(
      validateForm({ ...good, name: '  ', cost: '0', every: '1.5', startDate: '2026-02-30' }),
    ).toEqual({
      ok: false,
      errors: {
        name: 'Name is required',
        cost: 'Enter a cost greater than 0, up to 2 decimals',
        every: 'Enter a whole number from 1 to 1000',
        startDate: 'Enter a valid start date',
      },
    })
  })

  it.each(['0', '', '1001', '300000'])('rejects every %j', (every) => {
    const result = validateForm({ ...good, every })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.every).toBe('Enter a whole number from 1 to 1000')
  })

  it('accepts every 1000', () => {
    expect(validateForm({ ...good, every: '1000' }).ok).toBe(true)
  })

  it('rejects a start date after the first pause of existing', () => {
    expect(validateForm({ ...good, startDate: '2026-04-01' }, pausedSub())).toEqual({
      ok: false,
      errors: { startDate: "Start date can't be after it was paused on 2026-03-01" },
    })
  })

  it('accepts a start date on the first pause date', () => {
    expect(validateForm({ ...good, startDate: '2026-03-01' }, pausedSub()).ok).toBe(true)
  })
})
