// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { icons } from '../../src/utils/assets'

const ICONS_DIR = 'src/assets/icons'
const SVG_DATA_PREFIX = 'data:image/svg+xml,'

const ICON_FILES: Record<keyof typeof icons, string> = {
  arrowDown: 'arrow-down-icon.svg',
  calendar: 'calendar-icon.svg',
  check: 'check-icon.svg',
  chevronUp: 'chevron-up-icon.svg',
  collections: 'collections-icon.svg',
  collectionsActive: 'collections-a-icon.svg',
  comments: 'comments-icon.svg',
  delete: 'delete-icon.svg',
  explore: 'explore-icon.svg',
  exploreActive: 'explore-a-icon.svg',
  settingsAmbient: 'options-ambient-mode.svg',
  settingsAnnotations: 'options-annotations.svg',
  settingsAudioTrack: 'options-audio-channel.svg',
  settingsBack: 'options-back.svg',
  settingsChevron: 'options-chevron-right.svg',
  settingsMore: 'options-more.svg',
  settingsSpeed: 'options-playback-speed.svg',
  settingsSleepTimer: 'options-sleep-timer.svg',
  settingsStableVolume: 'options-stable-volume.svg',
  settingsSticky: 'options-sticky-on-scroll.svg',
  settingsSubtitles: 'options-subtitles.svg',
  subscriptions: 'subscriptions-icon.svg',
  subscriptionsActive: 'subscriptions-a-icon.svg',
  verified: 'verified-icon.svg',
  views: 'views-icon.svg',
  x: 'x-icon.svg',
}

const iconNames = Object.keys(ICON_FILES) as (keyof typeof icons)[]

describe('icons', () => {
  it.each(iconNames)('%s is its SVG file inlined as a data URL', (name) => {
    const url = icons[name]()

    expect(url.startsWith(SVG_DATA_PREFIX), url).toBe(true)
    expect(decodeURIComponent(url.slice(SVG_DATA_PREFIX.length))).toBe(
      readFileSync(join(ICONS_DIR, ICON_FILES[name]), 'utf8'),
    )
  })

  it('has an icon for every file of src/assets/icons', () => {
    expect(Object.values(ICON_FILES).sort()).toEqual(
      readdirSync(ICONS_DIR).sort(),
    )
  })
})
