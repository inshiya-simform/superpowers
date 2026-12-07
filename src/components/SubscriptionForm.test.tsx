import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeSub } from '../domain/testing/fixtures'
import { SubscriptionForm } from './SubscriptionForm'

function setup(props: Partial<Parameters<typeof SubscriptionForm>[0]> = {}) {
  const onSubmit = vi.fn()
  const onClose = vi.fn()
  render(<SubscriptionForm categories={[]} onSubmit={onSubmit} onClose={onClose} {...props} />)
  return { onSubmit, onClose, user: userEvent.setup() }
}

describe('SubscriptionForm', () => {
  it('submits a valid new subscription', async () => {
    const { onSubmit, user } = setup()
    await user.type(screen.getByLabelText('Name'), 'Netflix')
    await user.type(screen.getByLabelText('Cost (₹)'), '649')
    await user.type(screen.getByLabelText('Start date'), '2026-01-15')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Netflix',
      costPaise: 64900,
      cycle: { unit: 'month', every: 1 },
      startDate: '2026-01-15',
    })
  })

  it('shows linked errors and does not submit when empty', async () => {
    const { onSubmit, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Name is required')).toBeVisible()
    expect(screen.getByText('Enter a valid start date')).toBeVisible()
    const name = screen.getByLabelText('Name')
    expect(name).toBeInvalid()
    expect(name).toHaveAccessibleDescription('Name is required')
  })

  it('prefills from initial and submits edited values', async () => {
    const { onSubmit, user } = setup({ initial: makeSub({ category: 'Streaming' }) })
    expect(screen.getByLabelText('Cost (₹)')).toHaveValue('649')
    expect(screen.getByLabelText('Category')).toHaveValue('Streaming')
    expect(screen.getByLabelText('Every')).toHaveValue('1')
    const name = screen.getByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Netflix 4K')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Netflix 4K',
      costPaise: 64900,
      cycle: { unit: 'month', every: 1 },
      category: 'Streaming',
      startDate: '2026-01-15',
    })
  })

  it('prefills fractional costs without trailing zeros', () => {
    setup({ initial: makeSub({ costPaise: 64950 }) })
    expect(screen.getByLabelText('Cost (₹)')).toHaveValue('649.5')
  })

  it('renders a datalist of categories', () => {
    setup({ categories: ['Streaming', 'Fitness'] })
    const list = screen.getByLabelText('Category').getAttribute('list')
    const datalist = document.getElementById(list!)
    expect(datalist?.tagName).toBe('DATALIST')
    expect([...datalist!.querySelectorAll('option')].map((o) => o.value)).toEqual([
      'Streaming',
      'Fitness',
    ])
  })

  it('calls onClose without submitting', async () => {
    const { onSubmit, onClose, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Close form' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('formats the paused date in the start-date error', async () => {
    const paused = makeSub({
      status: 'paused',
      history: [
        { type: 'started', date: '2026-01-15' },
        { type: 'paused', date: '2026-03-01' },
      ],
    })
    const { user } = setup({ initial: paused })
    const date = screen.getByLabelText('Start date')
    await user.clear(date)
    await user.type(date, '2026-04-01')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText("Start date can't be after it was paused on 1 Mar 2026")).toBeVisible()
  })
})
