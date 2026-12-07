import { isValidISODate } from './dates'
import { firstStatusStop } from './status'
import type { CycleUnit, Subscription, SubscriptionDraft } from './types'

export interface SubscriptionFormValues {
  name: string
  cost: string
  every: string
  unit: CycleUnit
  startDate: string
  category: string
}

export const MAX_EVERY = 1000

export type FormErrors = Partial<Record<keyof SubscriptionFormValues, string>>

export type ValidationResult =
  | { ok: true; draft: SubscriptionDraft }
  | { ok: false; errors: FormErrors }

export function parseCostToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const paise = Math.round(Number(cleaned) * 100)
  return paise > 0 ? paise : null
}

export function validateForm(
  values: SubscriptionFormValues,
  existing?: Subscription,
): ValidationResult {
  const errors: FormErrors = {}

  const name = values.name.trim()
  if (!name) errors.name = 'Name is required'

  const costPaise = parseCostToPaise(values.cost)
  if (costPaise === null) errors.cost = 'Enter a cost greater than 0, up to 2 decimals'

  const everyText = values.every.trim()
  const every = /^\d+$/.test(everyText) ? Number(everyText) : 0
  if (every < 1 || every > MAX_EVERY) errors.every = 'Enter a whole number from 1 to 1000'

  if (!isValidISODate(values.startDate)) {
    errors.startDate = 'Enter a valid start date'
  } else {
    const stop = existing ? firstStatusStop(existing) : undefined
    if (stop && values.startDate > stop.date) {
      errors.startDate = `Start date can't be after it was ${stop.type} on ${stop.date}`
    }
  }

  if (Object.keys(errors).length > 0 || costPaise === null) return { ok: false, errors }

  const category = values.category.trim()
  return {
    ok: true,
    draft: {
      name,
      costPaise,
      cycle: { unit: values.unit, every },
      ...(category ? { category } : {}),
      startDate: values.startDate,
    },
  }
}
