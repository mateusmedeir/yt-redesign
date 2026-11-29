// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

async function loadFreshModule() {
  vi.resetModules()
  return import('../../src/storage/handoff')
}

describe('Collections page handoff storage', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('has nothing to take by default', async () => {
    const { takeCollectionsPageHandoff } = await loadFreshModule()

    expect(await takeCollectionsPageHandoff()).toBeNull()
  })

  it.each([null, 'Gaming'])(
    'survives a reload and is taken only once, in storage.local (editing %s)',
    async (collectionToEdit) => {
      const before = await loadFreshModule()
      await before.writeCollectionsPageHandoff(collectionToEdit)
      expect(await fakeBrowser.storage.local.get(null)).toHaveProperty(
        'collectionsPageHandoff',
      )
      expect(await fakeBrowser.storage.sync.get(null)).toEqual({})

      const after = await loadFreshModule()

      expect(await after.takeCollectionsPageHandoff()).toEqual({
        collectionToEdit,
      })
      expect(await after.takeCollectionsPageHandoff()).toBeNull()
      expect(await fakeBrowser.storage.local.get(null)).not.toHaveProperty(
        'collectionsPageHandoff',
      )
    },
  )

  it('discards a request left over from a navigation that never arrived', async () => {
    const { writeCollectionsPageHandoff, takeCollectionsPageHandoff } =
      await loadFreshModule()
    const now = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    await writeCollectionsPageHandoff('Gaming')

    clock.mockReturnValue(now + 30_000)

    expect(await takeCollectionsPageHandoff()).toBeNull()
    expect(await fakeBrowser.storage.local.get(null)).not.toHaveProperty(
      'collectionsPageHandoff',
    )
  })

  it('catches and logs failing storage', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(
      new Error('no storage'),
    )
    const { writeCollectionsPageHandoff, takeCollectionsPageHandoff } =
      await loadFreshModule()

    await expect(writeCollectionsPageHandoff()).resolves.toBeUndefined()
    expect(await takeCollectionsPageHandoff()).toBeNull()
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
