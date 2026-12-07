import { addCycles } from './dates'
import type { BillingCycle, ISODate, Subscription } from './types'

const MS_PER_DAY = 86_400_000

function dayNumber(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY)
}

function approxCycleDays(cycle: BillingCycle): number {
  const perUnit = { week: 7, month: 30.4375, year: 365.25 }[cycle.unit]
  return perUnit * cycle.every
}

export function nextRenewal(sub: Subscription, today: ISODate): ISODate | null {
  if (sub.status !== 'active') return null
  if (sub.periodStart > today) return sub.periodStart

  const gapDays = dayNumber(today) - dayNumber(sub.periodStart)
  // Jump near the answer, then correct: the result is the smallest k >= 1
  // with periodStart + k cycles >= today.
  let k = Math.max(1, Math.floor(gapDays / approxCycleDays(sub.cycle)) - 1)
  while (k > 1 && addCycles(sub.periodStart, sub.cycle, k - 1) >= today) k--
  while (addCycles(sub.periodStart, sub.cycle, k) < today) k++
  return addCycles(sub.periodStart, sub.cycle, k)
}
