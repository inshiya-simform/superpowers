import { useCallback, useEffect, useState } from 'react'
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
        setSubscriptions(list)
        setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [repo])

  const upsert = useCallback(
    async (next: Subscription) => {
      await repo.save(next)
      setSubscriptions((prev) =>
        prev.some((s) => s.id === next.id)
          ? prev.map((s) => (s.id === next.id ? next : s))
          : [...prev, next],
      )
    },
    [repo],
  )

  const transform = useCallback(
    async (id: string, fn: (sub: Subscription) => Subscription) => {
      const sub = subscriptions.find((s) => s.id === id)
      if (!sub) throw new Error(`Subscription not found: ${id}`)
      await upsert(fn(sub))
    },
    [subscriptions, upsert],
  )

  const add = (draft: SubscriptionDraft) => upsert(createSubscription(draft, newId()))
  const edit = (id: string, draft: SubscriptionDraft) =>
    transform(id, (s) => editSubscription(s, draft))
  const pause = (id: string) => transform(id, (s) => pauseSubscription(s, today))
  const resume = (id: string) => transform(id, (s) => resumeSubscription(s, today))
  const cancel = (id: string) => transform(id, (s) => cancelSubscription(s, today))
  const remove = async (id: string) => {
    await repo.delete(id)
    setSubscriptions((prev) => prev.filter((s) => s.id !== id))
  }

  return { subscriptions, loading, add, edit, pause, resume, cancel, remove }
}
