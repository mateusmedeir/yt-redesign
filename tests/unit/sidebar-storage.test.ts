// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

const CLOSED = { explore: false, collections: false, subscriptions: false }
const OPEN_EXPLORE = { ...CLOSED, explore: true }

/** A fresh module: what it does with storage on first use is under test. */
async function load() {
  vi.resetModules()
  return import('../../src/storage/sidebar')
}

describe('sidebar storage', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    fakeBrowser.reset()
    vi.restoreAllMocks()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('defaults to everything closed', async () => {
    const { readSidebarCollapsibles } = await load()

    expect(await readSidebarCollapsibles()).toEqual(CLOSED)
  })

  it('round-trips through storage.local only', async () => {
    const { readSidebarCollapsibles, writeSidebarCollapsibles } = await load()

    await writeSidebarCollapsibles(OPEN_EXPLORE)

    expect(await readSidebarCollapsibles()).toEqual(OPEN_EXPLORE)
    expect(await fakeBrowser.storage.local.get('sidebarCollapsibles')).toEqual({
      sidebarCollapsibles: OPEN_EXPLORE,
    })
    expect(await fakeBrowser.storage.sync.get(null)).toEqual({})
  })

  // Vitest also fails the run on any unhandled rejection raised here.
  it('catches and logs a failing read, from the first use on', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(
      new Error('no storage'),
    )
    const { readSidebarCollapsibles } = await load()

    expect(await readSidebarCollapsibles()).toEqual(CLOSED)
    expect(warn).toHaveBeenCalledWith(
      '[YTR]',
      'sidebar: stored state is unreadable',
      expect.any(Error),
    )
  })

  it('catches and logs a failing write', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'set').mockRejectedValue(
      new Error('quota'),
    )
    const { writeSidebarCollapsibles } = await load()

    await expect(writeSidebarCollapsibles(OPEN_EXPLORE)).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith(
      '[YTR]',
      'sidebar: state not saved',
      expect.any(Error),
    )
  })
})
