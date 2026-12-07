import type { BillingCycle, ISODate } from './domain/types'

const wholeInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const fullInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
})

export function formatINR(paise: number): string {
  const rounded = Math.round(paise)
  return rounded % 100 === 0 ? wholeInr.format(rounded / 100) : fullInr.format(rounded / 100)
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(date: ISODate): string {
  const [y, m, d] = date.split('-').map(Number)
  return dateFormat.format(new Date(Date.UTC(y, m - 1, d)))
}

export function formatCycle(cycle: BillingCycle): string {
  return cycle.every === 1 ? cycle.unit : `${cycle.every} ${cycle.unit}s`
}
