// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import background from '../../src/entrypoints/background'
import { WAIT } from '../wait'

const VERSION = '0.6.0'
const CHANGELOG_URL = 'https://youtuberedesign.com/changelogs'
const SENTINEL_URL = 'about:sentinel'

describe('background', () => {
  beforeEach(() => {
    // fakeBrowser does not implement getManifest.
    vi.spyOn(fakeBrowser.runtime, 'getManifest').mockReturnValue({
      manifest_version: 3,
      name: 'Youtube Redesign',
      version: VERSION,
    })
    background.main()
  })

  const tabUrls = async () =>
    (await fakeBrowser.tabs.query({})).map((tab) => tab.url)

  /** URLs of the tabs opened since `before`. */
  async function openedSince(before: unknown[]) {
    // A tab shows up a few ticks after `create` is called. Tabs are added in
    // call order, so once this later one is there, any earlier one is too.
    await fakeBrowser.tabs.create({ url: SENTINEL_URL })

    return (await tabUrls()).slice(before.length)
  }

  // `browser_update` is Firefox's name for Chrome's `chrome_update`; the
  // typings only list Chrome's.
  const installed = (reason: string, previousVersion = '0.5.4') =>
    fakeBrowser.runtime.onInstalled.trigger({
      reason: reason as 'update',
      previousVersion,
    })

  it('opens the changelog when the extension is updated', async () => {
    const before = await tabUrls()

    await installed('update')

    expect(await openedSince(before)).toEqual([CHANGELOG_URL, SENTINEL_URL])
  })

  it('opens nothing on a reload that keeps the version', async () => {
    const before = await tabUrls()

    await installed('update', VERSION)

    expect(await openedSince(before)).toEqual([SENTINEL_URL])
  })

  it.each(['install', 'chrome_update', 'browser_update'])(
    'opens nothing on %s',
    async (reason) => {
      const before = await tabUrls()

      await installed(reason)

      expect(await openedSince(before)).toEqual([SENTINEL_URL])
    },
  )

  // In every build, production included.
  it('warns when the changelog tab cannot be opened', async () => {
    const error = new Error('No current window')
    // fakeBrowser's tabs cannot be made to fail.
    vi.spyOn(fakeBrowser.tabs, 'create').mockRejectedValue(error)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await installed('update')

    await vi.waitFor(
      () =>
        expect(warn).toHaveBeenCalledWith(
          '[YTR]',
          'background: could not open the changelog',
          error,
        ),
      WAIT,
    )
  })
})
