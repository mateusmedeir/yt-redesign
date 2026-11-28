// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import background from '../../src/entrypoints/background'

const VERSION = '0.6.0'

describe('background', () => {
  const create = vi.fn()

  beforeEach(() => {
    create.mockReset().mockResolvedValue({})
    vi.spyOn(fakeBrowser.tabs, 'create').mockImplementation(create)
    // fakeBrowser does not implement getManifest.
    vi.spyOn(fakeBrowser.runtime, 'getManifest').mockReturnValue({
      manifest_version: 3,
      name: 'Youtube Redesign',
      version: VERSION,
    })
    background.main()
  })

  // `browser_update` is Firefox's name for Chrome's `chrome_update`; the
  // typings only list Chrome's.
  const installed = (reason: string, previousVersion = '0.5.4') =>
    fakeBrowser.runtime.onInstalled.trigger({
      reason: reason as 'update',
      previousVersion,
    })

  it('opens the changelog when the extension is updated', async () => {
    await installed('update')

    expect(create).toHaveBeenCalledExactlyOnceWith({
      url: 'https://youtuberedesign.com/changelogs',
    })
  })

  it('opens nothing on a reload that keeps the version', async () => {
    await installed('update', VERSION)

    expect(create).not.toHaveBeenCalled()
  })

  it.each(['install', 'chrome_update', 'browser_update'])(
    'opens nothing on %s',
    async (reason) => {
      await installed(reason)

      expect(create).not.toHaveBeenCalled()
    },
  )

  it('handles a changelog tab that cannot be opened', async () => {
    const error = new Error('No current window')
    create.mockRejectedValue(error)
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})

    await installed('update')

    await vi.waitFor(() =>
      expect(debug).toHaveBeenCalledWith(
        '[YTR]',
        'background: could not open the changelog',
        error,
      ),
    )
  })
})
