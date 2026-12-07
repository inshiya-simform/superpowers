import { addDays } from './dates'
import { nextRenewal } from './renewal'
import type { ISODate, Subscription } from './types'

export interface UpcomingItem {
  subscription: Subscription
  date: ISODate
}

export function upcoming(subs: Subscription[], today: ISODate, days = 7): UpcomingItem[] {
  const end = addDays(today, days)
  const items: UpcomingItem[] = []
  for (const subscription of subs) {
    const date = nextRenewal(subscription, today)
    if (date !== null && date >= today && date <= end) items.push({ subscription, date })
  }
  return items.sort(
    (a, b) => a.date.localeCompare(b.date) || a.subscription.name.localeCompare(b.subscription.name),
  )
}
