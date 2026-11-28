import { browser, defineBackground } from '#imports'

const CHANGELOG_URL = 'https://youtuberedesign.com/changelogs'

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason !== 'update') return

    browser.tabs.create({ url: CHANGELOG_URL })
  })
})
