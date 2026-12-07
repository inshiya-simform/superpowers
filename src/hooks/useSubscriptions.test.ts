import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeSub } from '../domain/testing/fixtures'
import type { SubscriptionDraft } from '../domain/types'
import { LocalStorageRepository } from '../storage/LocalStorageRepository'
import { MemoryStorage } from '../storage/MemoryStorage'
import { useSubscriptions } from './useSubscriptions'

const TODAY = '2026-12-07'
const draft: SubscriptionDraft = {
  name: 'Netflix',
  costPaise: 64900,
  cycle: { unit: 'month', every: 1 },
  startDate: '2026-11-01',
}

async function setup(seed = false) {
  const repo = new LocalStorageRepository(new MemoryStorage())
  if (seed) await repo.save(makeSub({ id: 'seed', name: 'Seed' }))
  const hook = renderHook(() => useSubscriptions(repo, TODAY, () => 'id-1'))
  await waitFor(() => expect(hook.result.current.loading).toBe(false))
  return { repo, hook }
}

describe('useSubscriptions', () => {
  it('starts loading, then lists what the repo holds', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    await repo.save(makeSub({ id: 'seed' }))
    const { result } = renderHook(() => useSubscriptions(repo, TODAY, () => 'id-1'))
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.subscriptions.map((s) => s.id)).toEqual(['seed'])
  })

  it('add puts the subscription in state and repo', async () => {
    const { repo, hook } = await setup()
    await act(() => hook.result.current.add(draft))
    expect(hook.result.current.subscriptions.map((s) => s.id)).toEqual(['id-1'])
    expect((await repo.list()).map((s) => s.id)).toEqual(['id-1'])
  })

  it('pause then resume restarts the period today', async () => {
    const { repo, hook } = await setup()
    await act(() => hook.result.current.add(draft))
    await act(() => hook.result.current.pause('id-1'))
    expect(hook.result.current.subscriptions[0].status).toBe('paused')
    await act(() => hook.result.current.resume('id-1'))
    const sub = hook.result.current.subscriptions[0]
    expect(sub.status).toBe('active')
    expect(sub.periodStart).toBe(TODAY)
    expect((await repo.list())[0]).toEqual(sub)
  })

  it('cancel is reflected in state and repo', async () => {
    const { repo, hook } = await setup()
    await act(() => hook.result.current.add(draft))
    await act(() => hook.result.current.cancel('id-1'))
    expect(hook.result.current.subscriptions[0].status).toBe('cancelled')
    expect((await repo.list())[0].status).toBe('cancelled')
  })

  it('edit is reflected in state and repo', async () => {
    const { repo, hook } = await setup()
    await act(() => hook.result.current.add(draft))
    await act(() => hook.result.current.edit('id-1', { ...draft, name: 'Hotstar' }))
    expect(hook.result.current.subscriptions[0].name).toBe('Hotstar')
    expect((await repo.list())[0].name).toBe('Hotstar')
  })

  it('remove is reflected in state and repo', async () => {
    const { repo, hook } = await setup(true)
    await act(() => hook.result.current.remove('seed'))
    expect(hook.result.current.subscriptions).toEqual([])
    expect(await repo.list()).toEqual([])
  })

  it('propagates domain errors', async () => {
    const { hook } = await setup()
    await act(() => hook.result.current.add(draft))
    await act(() => hook.result.current.cancel('id-1'))
    await expect(act(() => hook.result.current.pause('id-1'))).rejects.toThrow()
  })

  it('applies actions fired without awaiting in between', async () => {
    const { repo, hook } = await setup()
    await act(async () => {
      const { add, pause, cancel } = hook.result.current
      await Promise.all([add(draft), pause('id-1'), cancel('id-1')])
    })
    expect(hook.result.current.subscriptions).toHaveLength(1)
    expect(hook.result.current.subscriptions[0].status).toBe('cancelled')
    const stored = await repo.list()
    expect(stored[0].status).toBe('cancelled')
    expect(stored[0].history.map((e) => e.type)).toEqual(['started', 'paused', 'cancelled'])
  })

  it('a failing queued action rejects without blocking later ones', async () => {
    const { repo, hook } = await setup()
    await act(() => hook.result.current.add(draft))
    await act(async () => {
      const { cancel, pause, remove } = hook.result.current
      const first = cancel('id-1')
      const failing = pause('id-1')
      const later = remove('id-1')
      await expect(failing).rejects.toThrow()
      await Promise.all([first, later])
    })
    expect(hook.result.current.subscriptions).toEqual([])
    expect(await repo.list()).toEqual([])
  })
})
