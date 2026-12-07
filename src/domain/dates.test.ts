import { describe, it, expect } from 'vitest'
import { addCycles, addDays, isValidISODate, todayISO } from './dates'

describe('isValidISODate', () => {
  it.each(['2026-12-07', '2028-02-29'])('accepts %s', (s) => expect(isValidISODate(s)).toBe(true))
  it.each(['2026-02-29', '2026-13-01', '2026-1-5', '', '07-12-2026'])('rejects %s', (s) =>
    expect(isValidISODate(s)).toBe(false))
})
it('addDays crosses month and year', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
})
describe('addCycles', () => {
  const m = { unit: 'month', every: 1 } as const
  it('keeps month-end day when the month has it', () => {
    expect(addCycles('2026-01-31', m, 1)).toBe('2026-02-28')
    expect(addCycles('2026-01-31', m, 2)).toBe('2026-03-31')
    expect(addCycles('2026-01-31', m, 3)).toBe('2026-04-30')
    expect(addCycles('2028-01-31', m, 1)).toBe('2028-02-29')
  })
  it('handles every-N months and weeks', () => {
    expect(addCycles('2026-01-15', { unit: 'month', every: 3 }, 2)).toBe('2026-07-15')
    expect(addCycles('2026-12-01', { unit: 'week', every: 2 }, 1)).toBe('2026-12-15')
  })
  it('clamps 29 Feb for yearly', () => {
    expect(addCycles('2028-02-29', { unit: 'year', every: 1 }, 1)).toBe('2029-02-28')
    expect(addCycles('2028-02-29', { unit: 'year', every: 1 }, 4)).toBe('2032-02-29')
  })
})
it('todayISO uses local date', () => {
  expect(todayISO(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07')
  expect(todayISO(new Date(2026, 11, 8, 0, 10))).toBe('2026-12-08')
})
