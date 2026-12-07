import type { Subscription } from './types'

export function monthlyEquivalentPaise(sub: Subscription): number {
  const { unit, every } = sub.cycle
  switch (unit) {
    case 'week':
      return (sub.costPaise * 52) / 12 / every
    case 'month':
      return sub.costPaise / every
    case 'year':
      return sub.costPaise / 12 / every
  }
}

export function monthlyTotalPaise(subs: Subscription[]): number {
  return subs
    .filter((s) => s.status === 'active')
    .reduce((sum, s) => sum + monthlyEquivalentPaise(s), 0)
}

export function yearlyTotalPaise(subs: Subscription[]): number {
  return monthlyTotalPaise(subs) * 12
}
