import { monthlyTotalPaise, yearlyTotalPaise } from '../domain/totals'
import type { Subscription } from '../domain/types'
import { formatINR } from '../format'

export function Totals({ subscriptions }: { subscriptions: Subscription[] }) {
  return (
    <p className="totals">
      <span>Monthly {formatINR(monthlyTotalPaise(subscriptions))}</span>
      {' · '}
      <span>Yearly {formatINR(yearlyTotalPaise(subscriptions))}</span>
    </p>
  )
}
