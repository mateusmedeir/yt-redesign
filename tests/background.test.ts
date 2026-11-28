import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import background from '../src/entrypoints/background'

describe('background', () => {
  const create = vi.fn()

  beforeEach(() => {
    fakeBrowser.reset()
    create.mockReset()
    vi.spyOn(fakeBrowser.tabs, 'create').mockImplementation(create)
    background.main()
  })

  // `browser_update` is Firefox's name for Chrome's `chrome_update`; the
  // typings only list Chrome's.
  const install = (reason: string) =>
    fakeBrowser.runtime.onInstalled.trigger({
      reason: reason as 'update',
      previousVersion: '0.5.4',
    })

  it('opens the changelog when the extension is updated', async () => {
    await install('update')

    expect(create).toHaveBeenCalledExactlyOnceWith({
      url: 'https://youtuberedesign.com/changelogs',
    })
  })

  it.each(['install', 'chrome_update', 'browser_update'])(
    'opens nothing on %s',
    async (reason) => {
      await install(reason)

      expect(create).not.toHaveBeenCalled()
    },
  )
})
