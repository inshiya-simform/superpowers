import type { BillingCycle, ISODate } from './types'

const MS_PER_DAY = 86_400_000

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0')
}

function format(y: number, m: number, d: number): ISODate {
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`
}

function parse(date: ISODate): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number)
  return [y, m, d]
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = parse(s)
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}

export function addDays(date: ISODate, n: number): ISODate {
  const [y, m, d] = parse(date)
  const t = new Date(Date.UTC(y, m - 1, d) + n * MS_PER_DAY)
  return format(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

function addMonths(date: ISODate, months: number): ISODate {
  const [y, m, d] = parse(date)
  const index = y * 12 + (m - 1) + months
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return format(year, month, Math.min(d, daysInMonth(year, month)))
}

export function addCycles(anchor: ISODate, cycle: BillingCycle, k: number): ISODate {
  const steps = cycle.every * k
  switch (cycle.unit) {
    case 'week':
      return addDays(anchor, 7 * steps)
    case 'month':
      return addMonths(anchor, steps)
    case 'year':
      return addMonths(anchor, 12 * steps)
  }
}

export function todayISO(now: Date = new Date()): ISODate {
  return format(now.getFullYear(), now.getMonth() + 1, now.getDate())
}
