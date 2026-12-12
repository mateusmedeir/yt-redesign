import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import watchTabsFeature from '../../src/features/watch-tabs'

const WATCH_SECONDARY = parseSecondary()

function parseSecondary(): Element {
  const template = document.createElement('template')
  template.innerHTML = readFileSync(
    resolve(__dirname, '../fixtures/watch/2026-11-28.html'),
    'utf8',
  )
  return template.content.querySelector('#secondary')!
}

const loadWatchPage = () =>
  document.body.replaceChildren(document.importNode(WATCH_SECONDARY, true))

const mountContext = () => ({
  route: 'watch' as const,
  signal: new AbortController().signal,
})

describe('watch-tabs feature null safety and idempotency', () => {
  it('mounts on the watch fixture and updates active tab on remount without duplicating', () => {
    loadWatchPage()

    expect(watchTabsFeature.mount(mountContext())).toBe(true)
    expect(document.querySelectorAll('.secondary__tabs')).toHaveLength(1)
    expect(
      document.querySelector<HTMLInputElement>(
        '.secondary__tabs input[value="suggestions"]',
      )?.checked,
    ).toBe(true)

    const liveBadge = document.createElement('span')
    liveBadge.className = 'ytp-live'
    document.body.appendChild(liveBadge)

    expect(watchTabsFeature.mount(mountContext())).toBe(true)
    expect(document.querySelectorAll('.secondary__tabs')).toHaveLength(1)
    expect(
      document.querySelector<HTMLInputElement>(
        '.secondary__tabs input[value="live-chat"]',
      )?.checked,
    ).toBe(true)
  })

  it('rebuilds an incomplete .secondary__tabs once instead of retrying or duplicating it', () => {
    loadWatchPage()
    expect(watchTabsFeature.mount(mountContext())).toBe(true)

    const options = document.querySelectorAll('.yt-watch-tabs__option')
    options[2]?.remove()
    options[0]?.querySelector('input')?.remove()

    expect(watchTabsFeature.mount(mountContext())).toBe(true)
    expect(document.querySelectorAll('.secondary__tabs')).toHaveLength(1)
    expect(
      document.querySelectorAll('.secondary__tabs .yt-watch-tabs__option input'),
    ).toHaveLength(options.length)
  })

  it('returns false without throwing when #secondary-inner is absent', () => {
    expect(watchTabsFeature.mount(mountContext())).toBe(false)
    expect(document.querySelector('.secondary__tabs')).toBeNull()
  })
})
