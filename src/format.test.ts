import { describe, expect, it } from 'vitest'
import { formatCycle, formatDate, formatINR } from './format'

describe('formatINR', () => {
  it.each([
    [64900, '₹649'],
    [12345600, '₹1,23,456'],
    [64950, '₹649.50'],
    [43333.33, '₹433.33'],
    [0, '₹0'],
  ])('formats %s paise as %s', (paise, expected) => {
    expect(formatINR(paise)).toBe(expected)
  })
})

describe('formatDate', () => {
  it('formats an ISO date', () => {
    expect(formatDate('2026-12-09')).toBe('9 Dec 2026')
  })
})

describe('formatCycle', () => {
  it.each([
    [{ unit: 'month', every: 1 }, 'month'],
    [{ unit: 'month', every: 3 }, '3 months'],
    [{ unit: 'week', every: 1 }, 'week'],
    [{ unit: 'week', every: 2 }, '2 weeks'],
    [{ unit: 'year', every: 1 }, 'year'],
    [{ unit: 'year', every: 2 }, '2 years'],
  ] as const)('formats %j as %s', (cycle, expected) => {
    expect(formatCycle(cycle)).toBe(expected)
  })
})
