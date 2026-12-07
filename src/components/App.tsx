import { useState } from 'react'
import { useSubscriptions } from '../hooks/useSubscriptions'
import type { ISODate, Subscription, SubscriptionDraft } from '../domain/types'
import type { SubscriptionRepository } from '../storage/SubscriptionRepository'
import { SubscriptionForm } from './SubscriptionForm'
import { SubscriptionList } from './SubscriptionList'
import { Totals } from './Totals'
import { UpcomingList } from './UpcomingList'

interface Props {
  repository: SubscriptionRepository
  today: ISODate
  newId?: () => string
}

// `null` = closed, `'new'` = adding, otherwise the id of the subscription being edited.
type FormState = null | { id: string } | 'new'

export function App({ repository, today, newId }: Props) {
  const { subscriptions, loading, add, edit, pause, resume, cancel, remove } = useSubscriptions(
    repository,
    today,
    newId,
  )
  const [form, setForm] = useState<FormState>(null)
  const [error, setError] = useState<string | null>(null)

  const found = form !== null && form !== 'new' ? subscriptions.find((s) => s.id === form.id) : undefined
  const editing = found && found.status !== 'cancelled' ? found : undefined
  // The edited subscription may disappear or be cancelled while the form is open: then close it.
  const formOpen = form === 'new' || editing !== undefined
  const categories = [
    ...new Set(subscriptions.map((s) => s.category).filter((c): c is string => !!c)),
  ]

  async function run(action: () => Promise<void>) {
    try {
      await action()
      setError(null)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    }
  }

  async function submit(draft: SubscriptionDraft) {
    const ok = await run(() => (editing ? edit(editing.id, draft) : add(draft)))
    if (ok) setForm(null)
  }

  function close() {
    setError(null)
    setForm(null)
  }

  const actions = {
    onEdit: (s: Subscription) => {
      setError(null)
      setForm({ id: s.id })
    },
    onPause: (s: Subscription) => void run(() => pause(s.id)),
    onResume: (s: Subscription) => void run(() => resume(s.id)),
    onCancel: (s: Subscription) => void run(() => cancel(s.id)),
    onDelete: (s: Subscription) => {
      if (window.confirm(`Delete ${s.name}? This cannot be undone.`)) void run(() => remove(s.id))
    },
  }

  const byStatus = (status: Subscription['status']) =>
    subscriptions.filter((s) => s.status === status)

  return (
    <main>
      <h1>Subscription Tracker</h1>
      {loading ? (
        <p>Loading…</p>
      ) : (
        <>
          <Totals subscriptions={subscriptions} />
          <UpcomingList subscriptions={subscriptions} today={today} />
          {!formOpen && (
            <button
              type="button"
              onClick={() => {
                setError(null)
                setForm('new')
              }}
            >
              Add subscription
            </button>
          )}
          {formOpen && (
            <SubscriptionForm
              key={editing?.id ?? 'new'}
              initial={editing}
              categories={categories}
              onSubmit={submit}
              onClose={close}
            />
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <SubscriptionList
            title="Active"
            status="active"
            subscriptions={byStatus('active')}
            today={today}
            {...actions}
          />
          <SubscriptionList
            title="Paused"
            status="paused"
            subscriptions={byStatus('paused')}
            today={today}
            {...actions}
          />
          <SubscriptionList
            title="Cancelled"
            status="cancelled"
            subscriptions={byStatus('cancelled')}
            today={today}
            {...actions}
          />
        </>
      )}
    </main>
  )
}
