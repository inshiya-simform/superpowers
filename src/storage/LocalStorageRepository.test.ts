import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSub } from '../domain/testing/fixtures'
import { LocalStorageRepository, STORAGE_KEY } from './LocalStorageRepository'
import { MemoryStorage } from './MemoryStorage'

const CORRUPT_KEY = 'subscription-tracker:v1:corrupt'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('LocalStorageRepository', () => {
  it('lists [] for empty storage', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    expect(await repo.list()).toEqual([])
  })

  it('round-trips a subscription through a new repository', async () => {
    const storage = new MemoryStorage()
    const sub = makeSub({
      category: 'Streaming',
      status: 'paused',
      history: [
        { type: 'started', date: '2026-01-15' },
        { type: 'paused', date: '2026-02-01' },
      ],
    })
    await new LocalStorageRepository(storage).save(sub)
    expect(await new LocalStorageRepository(storage).list()).toEqual([sub])
  })

  it('replaces an existing id on save', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    await repo.save(makeSub())
    await repo.save(makeSub({ name: 'Netflix Premium' }))
    const list = await repo.list()
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Netflix Premium')
  })

  it('deletes only the given id; unknown id is a no-op', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    await repo.save(makeSub({ id: 'a' }))
    await repo.save(makeSub({ id: 'b' }))
    await repo.delete('a')
    expect((await repo.list()).map((s) => s.id)).toEqual(['b'])
    await repo.delete('nope')
    expect((await repo.list()).map((s) => s.id)).toEqual(['b'])
  })

  it('stores { version: 1, subscriptions } under STORAGE_KEY', async () => {
    const storage = new MemoryStorage()
    const sub = makeSub()
    await new LocalStorageRepository(storage).save(sub)
    expect(STORAGE_KEY).toBe('subscription-tracker:v1')
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toEqual({
      version: 1,
      subscriptions: [sub],
    })
  })

  it('returns copies that cannot mutate stored state', async () => {
    const repo = new LocalStorageRepository(new MemoryStorage())
    await repo.save(makeSub())
    const first = await repo.list()
    first[0].name = 'changed'
    expect((await repo.list())[0].name).toBe('Netflix')
  })

  describe('corrupt data', () => {
    it.each([
      ['unparseable JSON', '{not json'],
      ['wrong version', '{"version":2,"subscriptions":[]}'],
      ['bad item shape', '{"version":1,"subscriptions":[{"id":1}]}'],
      ['every out of range', JSON.stringify({ version: 1, subscriptions: [makeSub({ cycle: { unit: 'year', every: 300000 } })] })],
      ['empty history', JSON.stringify({ version: 1, subscriptions: [makeSub({ history: [] })] })],
      ['malformed history entry', JSON.stringify({ version: 1, subscriptions: [makeSub({ history: [{ type: 'bogus', date: '2026-01-01' }] as never })] })],
    ])('backs up and starts empty for %s', async (_label, raw) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, raw)
      const repo = new LocalStorageRepository(storage)
      expect(await repo.list()).toEqual([])
      expect(storage.getItem(CORRUPT_KEY)).toBe(raw)
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('backs up a repeated read of the same corrupt value once, warning once', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, '{not json')
      const repo = new LocalStorageRepository(storage)
      await repo.list()
      await repo.list()
      expect(storage.getItem(CORRUPT_KEY)).toBe('{not json')
      expect(storage.getItem(`${CORRUPT_KEY}:2`)).toBeNull()
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('keeps the original backup when a later, different corruption occurs', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, '{first')
      const repo = new LocalStorageRepository(storage)
      await repo.save(makeSub())
      storage.setItem(STORAGE_KEY, '{second')
      expect(await repo.list()).toEqual([])
      storage.setItem(STORAGE_KEY, '{third')
      expect(await repo.list()).toEqual([])
      expect(storage.getItem(CORRUPT_KEY)).toBe('{first')
      expect(storage.getItem(`${CORRUPT_KEY}:2`)).toBe('{second')
      expect(storage.getItem(`${CORRUPT_KEY}:3`)).toBe('{third')
      expect(warn).toHaveBeenCalledTimes(3)
    })

    it('writes a valid store on save after recovery', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, '{not json')
      const repo = new LocalStorageRepository(storage)
      await repo.save(makeSub())
      expect(await new LocalStorageRepository(storage).list()).toEqual([makeSub()])
    })
  })
})
