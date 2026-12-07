import { useEffect, useRef, useState } from 'react'
import {
  cancelSubscription,
  createSubscription,
  editSubscription,
  pauseSubscription,
  resumeSubscription,
} from '../domain/status'
import type { ISODate, Subscription, SubscriptionDraft } from '../domain/types'
import type { SubscriptionRepository } from '../storage/SubscriptionRepository'

export function useSubscriptions(
  repo: SubscriptionRepository,
  today: ISODate,
  newId: () => string = () => crypto.randomUUID(),
) {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    repo.list().then((list) => {
      if (active) {
        latest.current = list
        setSubscriptions(list)
        setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [repo])

  // Actions run one at a time against the latest list, so quick succession
  // (or an action started while a previous save is pending) never sees stale data.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const latest = useRef<Subscription[]>([])

  const publish = (next: Subscription[]) => {
    // eslint-disable-next-line react-hooks/immutability -- only called from async actions, never during render
    latest.current = next
    setSubscriptions(next)
  }

  const enqueue = (action: () => Promise<void>): Promise<void> => {
    const run = queue.current.then(action)
    queue.current = run.catch(() => undefined)
    return run
  }

  const upsert = async (next: Subscription) => {
    await repo.save(next)
    const list = latest.current
    publish(
      list.some((s) => s.id === next.id)
        ? list.map((s) => (s.id === next.id ? next : s))
        : [...list, next],
    )
  }

  const transform = (id: string, fn: (sub: Subscription) => Subscription) =>
    enqueue(async () => {
      const sub = latest.current.find((s) => s.id === id)
      if (!sub) throw new Error(`Subscription not found: ${id}`)
      await upsert(fn(sub))
    })

  const add = (draft: SubscriptionDraft) =>
    enqueue(() => upsert(createSubscription(draft, newId())))
  const edit = (id: string, draft: SubscriptionDraft) =>
    transform(id, (s) => editSubscription(s, draft))
  const pause = (id: string) => transform(id, (s) => pauseSubscription(s, today))
  const resume = (id: string) => transform(id, (s) => resumeSubscription(s, today))
  const cancel = (id: string) => transform(id, (s) => cancelSubscription(s, today))
  const remove = (id: string) =>
    enqueue(async () => {
      await repo.delete(id)
      publish(latest.current.filter((s) => s.id !== id))
    })

  return { subscriptions, loading, add, edit, pause, resume, cancel, remove }
}
