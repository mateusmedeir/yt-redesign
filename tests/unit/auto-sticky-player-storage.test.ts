// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import {
  readAutoStickyPlayer,
  watchAutoStickyPlayer,
  writeAutoStickyPlayer,
} from '../../src/storage/auto-sticky-player'
import { WAIT } from '../wait'

describe('auto sticky preference', () => {
  it('is off until written, then round-trips', async () => {
    expect(await readAutoStickyPlayer()).toBe(false)

    await writeAutoStickyPlayer(true)

    expect(await readAutoStickyPlayer()).toBe(true)
  })

  it('reads as off and warns when storage fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(new Error('no'))

    expect(await readAutoStickyPlayer()).toBe(false)
    expect(warn).toHaveBeenCalled()
  })

  it('reports changes made elsewhere until aborted', async () => {
    const controller = new AbortController()
    const seen: boolean[] = []
    watchAutoStickyPlayer((enabled) => seen.push(enabled), controller.signal)

    await fakeBrowser.storage.local.set({ autoStickyPlayer: true })
    await vi.waitFor(() => expect(seen).toEqual([true]), WAIT)
    controller.abort()
    await fakeBrowser.storage.local.set({ autoStickyPlayer: false })

    expect(seen).toEqual([true])
  })
})
