import { browser, defineBackground } from '#imports'

const CHANGELOG_URL = 'https://youtuberedesign.com/changelogs'

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason !== 'update') return
    // A reload (e.g. a WXT dev rebuild) also reports `update`.
    if (details.previousVersion === browser.runtime.getManifest().version) return

    browser.tabs.create({ url: CHANGELOG_URL }).catch((error: unknown) => {
      // Not through the logger, which is silent in production.
      console.warn('[YTR] background: could not open the changelog', error)
    })
  })
})
