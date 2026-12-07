export type ISODate = string // 'YYYY-MM-DD', a calendar date, no time/zone
export type CycleUnit = 'week' | 'month' | 'year'
export interface BillingCycle {
  unit: CycleUnit
  every: number // integer >= 1
}

export type Status = 'active' | 'paused' | 'cancelled'
export type StatusEventType = 'started' | 'paused' | 'resumed' | 'cancelled'
export interface StatusEvent {
  type: StatusEventType
  date: ISODate
}

export interface Subscription {
  id: string // crypto.randomUUID()
  name: string
  costPaise: number // integer paise; ₹649.00 -> 64900
  cycle: BillingCycle
  category?: string
  startDate: ISODate // original start, as entered
  periodStart: ISODate // anchor for renewal maths; = startDate until a resume
  status: Status
  history: StatusEvent[] // chronological; first entry is { 'started', startDate }
}

export interface SubscriptionDraft {
  name: string
  costPaise: number
  cycle: BillingCycle
  category?: string
  startDate: ISODate
}
