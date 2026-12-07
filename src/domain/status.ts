import type { ISODate, StatusEvent, Subscription, SubscriptionDraft } from './types'

export class StatusTransitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StatusTransitionError'
  }
}

function cleanCategory(category: string | undefined): string | undefined {
  const trimmed = category?.trim()
  return trimmed ? trimmed : undefined
}

function withoutCategory(sub: Subscription): Omit<Subscription, 'category'> {
  const rest = { ...sub }
  delete rest.category
  return rest
}

export function createSubscription(draft: SubscriptionDraft, id: string): Subscription {
  const category = cleanCategory(draft.category)
  return {
    id,
    name: draft.name,
    costPaise: draft.costPaise,
    cycle: { ...draft.cycle },
    ...(category !== undefined ? { category } : {}),
    startDate: draft.startDate,
    periodStart: draft.startDate,
    status: 'active',
    history: [{ type: 'started', date: draft.startDate }],
  }
}

export function canPause(sub: Subscription, today: ISODate): boolean {
  return sub.status === 'active' && sub.periodStart <= today
}

export function pauseSubscription(sub: Subscription, today: ISODate): Subscription {
  if (sub.status !== 'active') {
    throw new StatusTransitionError(`Cannot pause a ${sub.status} subscription`)
  }
  if (!canPause(sub, today)) {
    throw new StatusTransitionError('Cannot pause a subscription that has not started yet')
  }
  return {
    ...sub,
    status: 'paused',
    history: [...sub.history, { type: 'paused', date: today }],
  }
}

export function resumeSubscription(sub: Subscription, today: ISODate): Subscription {
  if (sub.status !== 'paused') {
    throw new StatusTransitionError(`Cannot resume a ${sub.status} subscription`)
  }
  return {
    ...sub,
    status: 'active',
    periodStart: today,
    history: [...sub.history, { type: 'resumed', date: today }],
  }
}

export function cancelSubscription(sub: Subscription, today: ISODate): Subscription {
  if (sub.status === 'cancelled') {
    throw new StatusTransitionError('Subscription is already cancelled')
  }
  return {
    ...sub,
    status: 'cancelled',
    history: [...sub.history, { type: 'cancelled', date: today }],
  }
}

export function firstStatusStop(sub: Subscription): StatusEvent | undefined {
  return sub.history.find((e) => e.type === 'paused' || e.type === 'cancelled')
}

export function editSubscription(sub: Subscription, draft: SubscriptionDraft): Subscription {
  if (sub.status === 'cancelled') {
    throw new StatusTransitionError('A cancelled subscription cannot be edited')
  }
  const firstStop = firstStatusStop(sub)
  if (firstStop && draft.startDate > firstStop.date) {
    throw new StatusTransitionError(
      `Start date can't be after it was ${firstStop.type} on ${firstStop.date}`,
    )
  }
  const neverResumed = !sub.history.some((e) => e.type === 'resumed')
  const category = cleanCategory(draft.category)
  return {
    ...withoutCategory(sub),
    name: draft.name,
    costPaise: draft.costPaise,
    cycle: { ...draft.cycle },
    ...(category !== undefined ? { category } : {}),
    startDate: draft.startDate,
    periodStart: neverResumed ? draft.startDate : sub.periodStart,
    history: sub.history.map((e, i) =>
      i === 0 && e.type === 'started' ? { ...e, date: draft.startDate } : e,
    ),
  }
}

export function lastStatusChange(sub: Subscription): ISODate {
  return sub.history[sub.history.length - 1].date
}
