import { browser, defineBackground } from '#imports'

import { logger } from '../utils/logger'

const CHANGELOG_URL = 'https://youtuberedesign.com/changelogs'

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason !== 'update') return
    // A reload (e.g. a WXT dev rebuild) also reports `update`.
    if (details.previousVersion === browser.runtime.getManifest().version) return

    browser.tabs.create({ url: CHANGELOG_URL }).catch((error: unknown) => {
      logger.debug('background: could not open the changelog', error)
    })
  })
})
