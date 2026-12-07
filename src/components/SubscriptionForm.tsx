import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { validateForm } from '../domain/validation'
import type { FormErrors, SubscriptionFormValues } from '../domain/validation'
import type { CycleUnit, Subscription, SubscriptionDraft } from '../domain/types'
import { formatDate } from '../format'

interface Props {
  initial?: Subscription
  categories: string[]
  onSubmit(draft: SubscriptionDraft): void
  onClose(): void
}

function paiseToRupees(paise: number): string {
  return String(paise / 100)
}

function initialValues(initial?: Subscription): SubscriptionFormValues {
  return {
    name: initial?.name ?? '',
    cost: initial ? paiseToRupees(initial.costPaise) : '',
    every: initial ? String(initial.cycle.every) : '1',
    unit: initial?.cycle.unit ?? 'month',
    startDate: initial?.startDate ?? '',
    category: initial?.category ?? '',
  }
}

function displayError(message: string): string {
  return message.replace(/\d{4}-\d{2}-\d{2}$/, (iso) => formatDate(iso))
}

export function SubscriptionForm({ initial, categories, onSubmit, onClose }: Props) {
  const uid = useId()
  const [values, setValues] = useState(() => initialValues(initial))
  const [errors, setErrors] = useState<FormErrors>({})

  function set<K extends keyof SubscriptionFormValues>(key: K, value: SubscriptionFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = validateForm(values, initial)
    if (result.ok) {
      setErrors({})
      onSubmit(result.draft)
    } else {
      setErrors(result.errors)
    }
  }

  function field(key: keyof SubscriptionFormValues) {
    const id = `${uid}-${key}`
    const error = errors[key]
    return {
      id,
      errorId: `${id}-error`,
      error,
      aria: error
        ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` }
        : {},
    }
  }

  function renderError(f: ReturnType<typeof field>) {
    return f.error ? (
      <p id={f.errorId} className="field-error">
        {displayError(f.error)}
      </p>
    ) : null
  }

  const name = field('name')
  const cost = field('cost')
  const every = field('every')
  const unit = field('unit')
  const startDate = field('startDate')
  const category = field('category')
  const listId = `${uid}-categories`

  return (
    <form className="subscription-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor={name.id}>Name</label>
        <input
          id={name.id}
          value={values.name}
          onChange={(e) => set('name', e.target.value)}
          {...name.aria}
        />
        {renderError(name)}
      </div>
      <div className="field">
        <label htmlFor={cost.id}>Cost (₹)</label>
        <input
          id={cost.id}
          inputMode="decimal"
          value={values.cost}
          onChange={(e) => set('cost', e.target.value)}
          {...cost.aria}
        />
        {renderError(cost)}
      </div>
      <div className="field">
        <label htmlFor={every.id}>Every</label>
        <input
          id={every.id}
          inputMode="numeric"
          value={values.every}
          onChange={(e) => set('every', e.target.value)}
          {...every.aria}
        />
        {renderError(every)}
      </div>
      <div className="field">
        <label htmlFor={unit.id}>Unit</label>
        <select
          id={unit.id}
          value={values.unit}
          onChange={(e) => set('unit', e.target.value as CycleUnit)}
          {...unit.aria}
        >
          <option value="week">week</option>
          <option value="month">month</option>
          <option value="year">year</option>
        </select>
        {renderError(unit)}
      </div>
      <div className="field">
        <label htmlFor={startDate.id}>Start date</label>
        <input
          id={startDate.id}
          type="date"
          value={values.startDate}
          onChange={(e) => set('startDate', e.target.value)}
          {...startDate.aria}
        />
        {renderError(startDate)}
      </div>
      <div className="field">
        <label htmlFor={category.id}>Category</label>
        <input
          id={category.id}
          list={listId}
          value={values.category}
          onChange={(e) => set('category', e.target.value)}
          {...category.aria}
        />
        <datalist id={listId}>
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {renderError(category)}
      </div>
      <div className="form-actions">
        <button type="submit">Save</button>
        <button type="button" onClick={onClose}>
          Close form
        </button>
      </div>
    </form>
  )
}
