// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

const CLOSED = { explore: false, collections: false, subscriptions: false }
const OPEN_EXPLORE = { ...CLOSED, explore: true }

async function loadFreshModule() {
  vi.resetModules()
  return import('../../src/storage/sidebar')
}

describe('sidebar storage', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('defaults to everything closed', async () => {
    const { readSidebarCollapsibles } = await loadFreshModule()

    expect(await readSidebarCollapsibles()).toEqual(CLOSED)
  })

  it('round-trips through storage.local only', async () => {
    const { readSidebarCollapsibles, writeSidebarCollapsible } =
      await loadFreshModule()

    await writeSidebarCollapsible('explore', true)

    expect(await readSidebarCollapsibles()).toEqual(OPEN_EXPLORE)
    expect(await fakeBrowser.storage.local.get('sidebarCollapsibles')).toEqual({
      sidebarCollapsibles: OPEN_EXPLORE,
    })
    expect(await fakeBrowser.storage.sync.get(null)).toEqual({})
  })

  it('keeps what another tab stored when saving one collapsible', async () => {
    const { readSidebarCollapsibles, writeSidebarCollapsible } =
      await loadFreshModule()
    await readSidebarCollapsibles()
    await fakeBrowser.storage.local.set({
      sidebarCollapsibles: { ...CLOSED, collections: true },
    })

    await writeSidebarCollapsible('explore', true)

    expect(await readSidebarCollapsibles()).toEqual({
      ...OPEN_EXPLORE,
      collections: true,
    })
  })

  it('loses no write when two collapsibles are saved back to back', async () => {
    const { readSidebarCollapsibles, writeSidebarCollapsible } =
      await loadFreshModule()

    await Promise.all([
      writeSidebarCollapsible('explore', true),
      writeSidebarCollapsible('subscriptions', true),
    ])

    expect(await readSidebarCollapsibles()).toEqual({
      ...OPEN_EXPLORE,
      subscriptions: true,
    })
  })

  // Vitest also fails the run on any unhandled rejection raised here.
  it('catches and logs a failing read, from the first use on', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(
      new Error('no storage'),
    )
    const { readSidebarCollapsibles } = await loadFreshModule()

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
    const { writeSidebarCollapsible } = await loadFreshModule()

    await expect(
      writeSidebarCollapsible('explore', true),
    ).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith(
      '[YTR]',
      'sidebar: state not saved',
      expect.any(Error),
    )
  })
})
