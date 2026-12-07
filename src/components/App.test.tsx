import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { LocalStorageRepository } from '../storage/LocalStorageRepository'
import { MemoryStorage } from '../storage/MemoryStorage'

function setup(storage = new MemoryStorage()) {
  let n = 0
  const user = userEvent.setup()
  const utils = render(
    <App
      repository={new LocalStorageRepository(storage)}
      today="2026-12-07"
      newId={() => `id-${++n}`}
    />,
  )
  return { user, storage, ...utils }
}

async function addSub(
  user: ReturnType<typeof userEvent.setup>,
  name = 'Netflix',
  cost = '649',
  start = '2026-11-10',
) {
  await user.click(await screen.findByRole('button', { name: 'Add subscription' }))
  await user.type(screen.getByLabelText('Name'), name)
  await user.type(screen.getByLabelText('Cost (₹)'), cost)
  await user.type(screen.getByLabelText('Start date'), start)
  await user.click(screen.getByRole('button', { name: 'Save' }))
}

const heading = (name: string) => screen.findByRole('heading', { name })

afterEach(() => vi.restoreAllMocks())

describe('App', () => {
  it('shows the empty state', async () => {
    setup()
    expect(await heading('Subscription Tracker')).toBeInTheDocument()
    expect(await heading('Active (0)')).toBeInTheDocument()
    expect(screen.getByText(/Monthly ₹0/)).toBeInTheDocument()
    expect(screen.getByText('Nothing renews in the next 7 days')).toBeInTheDocument()
  })

  it('shows no controls while loading', async () => {
    setup()
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add subscription' })).toBeNull()
    await heading('Active (0)')
  })

  it('adds a subscription', async () => {
    const { user } = setup()
    await addSub(user)
    expect(await heading('Active (1)')).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Netflix/ })
    expect(within(row).getByText('10 Dec 2026')).toBeInTheDocument()
    const upcoming = screen.getByRole('region', { name: 'Upcoming (next 7 days)' })
    expect(within(upcoming).getByText(/Netflix/)).toBeInTheDocument()
    expect(screen.getByText(/Monthly ₹649/)).toBeInTheDocument()
    expect(screen.getByText(/Yearly ₹7,788/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Name')).toBeNull()
  })

  it('pauses and resumes with history', async () => {
    const { user } = setup()
    await addSub(user)
    await user.click(await screen.findByRole('button', { name: 'Pause Netflix' }))
    expect(await heading('Paused (1)')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Active (0)' })).toBeInTheDocument()
    expect(screen.getByText(/Monthly ₹0/)).toBeInTheDocument()
    expect(screen.getByText(/paused 7 Dec 2026/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Resume Netflix' }))
    expect(await heading('Active (1)')).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Netflix/ })
    expect(within(row).getByText('7 Jan 2027')).toBeInTheDocument()
    expect(within(row).getByText('Started 10 Nov 2026')).toBeInTheDocument()
    expect(within(row).getByText('Paused 7 Dec 2026')).toBeInTheDocument()
    expect(within(row).getByText('Resumed 7 Dec 2026')).toBeInTheDocument()
  })

  it('cancels, leaving only Delete', async () => {
    const { user } = setup()
    await addSub(user)
    await user.click(await screen.findByRole('button', { name: 'Cancel Netflix' }))
    expect(await heading('Cancelled (1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Netflix' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Netflix' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Pause Netflix' })).toBeNull()
  })

  it('edits the cost', async () => {
    const { user } = setup()
    await addSub(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Netflix' }))
    const cost = screen.getByLabelText('Cost (₹)')
    await user.clear(cost)
    await user.type(cost, '799')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/Monthly ₹799/)).toBeInTheDocument()
  })

  it('deletes only when confirmed', async () => {
    const { user } = setup()
    await addSub(user)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(await screen.findByRole('button', { name: 'Delete Netflix' }))
    expect(confirm).toHaveBeenCalledWith('Delete Netflix? This cannot be undone.')
    expect(screen.getByRole('button', { name: 'Delete Netflix' })).toBeInTheDocument()
    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Delete Netflix' }))
    expect(await heading('Active (0)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete Netflix' })).toBeNull()
  })

  it('persists across renders', async () => {
    const first = setup()
    await addSub(first.user)
    expect(await heading('Active (1)')).toBeInTheDocument()
    first.unmount()
    setup(first.storage)
    expect(await heading('Active (1)')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Netflix/ })).toBeInTheDocument()
  })

  it('closes the edit form when its subscription is deleted', async () => {
    const { user } = setup()
    await addSub(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Netflix' }))
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Delete Netflix' }))
    expect(await heading('Active (0)')).toBeInTheDocument()
    expect(screen.queryByLabelText('Name')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('closes the edit form when its subscription is cancelled', async () => {
    const { user } = setup()
    await addSub(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Netflix' }))
    await user.click(screen.getByRole('button', { name: 'Cancel Netflix' }))
    expect(await heading('Cancelled (1)')).toBeInTheDocument()
    expect(screen.queryByLabelText('Name')).toBeNull()
  })

  it('hides Pause for a subscription starting in the future', async () => {
    const { user } = setup()
    await addSub(user, 'Future', '100', '2026-12-20')
    expect(await heading('Active (1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Future' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pause Future' })).toBeNull()
  })

  it('shows a rejected action in an alert and keeps the form open', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    vi.spyOn(repo, 'save').mockRejectedValue(new Error('Disk full'))
    const user = userEvent.setup()
    render(<App repository={repo} today="2026-12-07" newId={() => 'id-1'} />)
    await addSub(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Disk full')
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
  })
})
