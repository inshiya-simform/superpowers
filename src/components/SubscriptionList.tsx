import { canPause, lastStatusChange } from '../domain/status'
import { nextRenewal } from '../domain/renewal'
import type { ISODate, Status, Subscription } from '../domain/types'
import { formatCycle, formatDate, formatINR } from '../format'

export interface RowActions {
  onEdit(sub: Subscription): void
  onPause(sub: Subscription): void
  onResume(sub: Subscription): void
  onCancel(sub: Subscription): void
  onDelete(sub: Subscription): void
}

interface Props extends RowActions {
  title: string
  status: Status
  subscriptions: Subscription[]
  today: ISODate
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function sortSubs(status: Status, subs: Subscription[], today: ISODate): Subscription[] {
  if (status === 'active') {
    const key = (s: Subscription) => nextRenewal(s, today) ?? '9999-12-31'
    return [...subs].sort((a, b) => {
      const ka = key(a)
      const kb = key(b)
      return ka < kb ? -1 : ka > kb ? 1 : a.name.localeCompare(b.name)
    })
  }
  return [...subs].sort((a, b) => lastStatusChange(b).localeCompare(lastStatusChange(a)))
}

function Row({ sub, today, ...actions }: { sub: Subscription; today: ISODate } & RowActions) {
  const renewal = nextRenewal(sub, today)
  const when =
    sub.status === 'active'
      ? renewal && formatDate(renewal)
      : `${sub.status} ${formatDate(lastStatusChange(sub))}`
  return (
    <tr>
      <td>
        {sub.name}
        <details>
          <summary>History</summary>
          <ul>
            {sub.history.map((e, i) => (
              <li key={i}>
                {capitalise(e.type)} {formatDate(e.date)}
              </li>
            ))}
          </ul>
        </details>
      </td>
      <td>{sub.category}</td>
      <td>
        {formatINR(sub.costPaise)} / {formatCycle(sub.cycle)}
      </td>
      <td>{when}</td>
      <td className="actions">
        {sub.status === 'paused' && (
          <button type="button" aria-label={`Resume ${sub.name}`} onClick={() => actions.onResume(sub)}>
            Resume
          </button>
        )}
        {sub.status !== 'cancelled' && (
          <button type="button" aria-label={`Edit ${sub.name}`} onClick={() => actions.onEdit(sub)}>
            Edit
          </button>
        )}
        {canPause(sub, today) && (
          <button type="button" aria-label={`Pause ${sub.name}`} onClick={() => actions.onPause(sub)}>
            Pause
          </button>
        )}
        {sub.status !== 'cancelled' && (
          <button type="button" aria-label={`Cancel ${sub.name}`} onClick={() => actions.onCancel(sub)}>
            Cancel
          </button>
        )}
        <button type="button" aria-label={`Delete ${sub.name}`} onClick={() => actions.onDelete(sub)}>
          Delete
        </button>
      </td>
    </tr>
  )
}

export function SubscriptionList({ title, status, subscriptions, today, ...actions }: Props) {
  const subs = sortSubs(status, subscriptions, today)
  return (
    <section>
      <h2>
        {title} ({subs.length})
      </h2>
      {subs.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Category</th>
              <th>Cost</th>
              <th>{status === 'active' ? 'Next renewal' : 'Status'}</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <Row key={s.id} sub={s} today={today} {...actions} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
