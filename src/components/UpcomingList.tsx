import { upcoming } from '../domain/upcoming'
import type { ISODate, Subscription } from '../domain/types'
import { formatDate, formatINR } from '../format'

interface Props {
  subscriptions: Subscription[]
  today: ISODate
}

export function UpcomingList({ subscriptions, today }: Props) {
  const items = upcoming(subscriptions, today)
  return (
    <section aria-labelledby="upcoming-heading">
      <h2 id="upcoming-heading">Upcoming (next 7 days)</h2>
      {items.length === 0 ? (
        <p>Nothing renews in the next 7 days</p>
      ) : (
        <ul>
          {items.map(({ subscription, date }) => (
            <li key={subscription.id}>
              {subscription.name} · {formatDate(date)} · {formatINR(subscription.costPaise)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
