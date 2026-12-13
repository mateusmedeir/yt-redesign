import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setDebug } from '../../src/utils/logger'
import {
  PROBE,
  q,
  qAll,
  SELECTORS,
  type SelectorKey,
} from '../../src/youtube/selectors'
import { readFixture } from '../page'

const load = (name: string) => {
  document.body.innerHTML = readFixture(`home/${name}.html`)
}

const unresolved = (area: string) =>
  (Object.keys(SELECTORS) as SelectorKey[])
    .filter((key) => key.startsWith(area))
    .filter((key) => !q(key, document, PROBE))

describe('selector map', () => {
  let warn: ReturnType<typeof vi.spyOn>
  let debug: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    setDebug(true)
  })

  afterEach(() => {
    setDebug(import.meta.env.DEV)
  })

  const bothDrawers = `
    <div id="content" class="ytd-app"><tp-yt-app-drawer data-n="old"></tp-yt-app-drawer></div>
    <tp-yt-app-drawer id="guide" data-n="new"></tp-yt-app-drawer>`

  it('q() returns the match of the first entry, not the first in the document', () => {
    document.body.innerHTML = bothDrawers
    expect(q('aside.drawer')!.getAttribute('data-n')).toBe('new')
  })

  it('q() and qAll() fall back to a later entry without logging', () => {
    document.body.innerHTML =
      '<div id="content" class="ytd-app"><tp-yt-app-drawer></tp-yt-app-drawer></div>'

    expect(q('aside.drawer')).not.toBeNull()
    expect(qAll('aside.drawer')).toHaveLength(1)
    expect(debug).not.toHaveBeenCalled()
  })

  it('qAll() returns only the matches of the first entry that has any', () => {
    document.body.innerHTML = bothDrawers
    expect(qAll('aside.drawer').map((el) => el.getAttribute('data-n'))).toEqual(
      ['new'],
    )
  })

  it('logs "[YTR] selector-miss <key>" at debug level on a miss', () => {
    expect(q('aside.drawer')).toBeNull()
    expect(qAll('aside.section')).toEqual([])

    expect(warn).not.toHaveBeenCalled()
    expect(debug.mock.calls).toEqual([
      ['[YTR]', 'selector-miss', 'aside.drawer'],
      ['[YTR]', 'selector-miss', 'aside.section'],
    ])
  })

  it('logs nothing on a miss probed with PROBE', () => {
    expect(q('aside.drawer', document, PROBE)).toBeNull()
    expect(qAll('aside.section', document, PROBE)).toEqual([])
    expect(debug).not.toHaveBeenCalled()
  })

  it('writes nothing on a miss when debug is off (production)', () => {
    setDebug(false)
    expect(q('aside.drawer')).toBeNull()
    expect(debug).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  it('does not match guide links outside a guide entry', () => {
    document.body.innerHTML =
      '<a id="endpoint" class="yt-simple-endpoint" href="/">logo</a><div id="items"></div>'
    const keys: SelectorKey[] = [
      'aside.homeLink',
      'aside.entryLink',
      'aside.entryTitle',
      'aside.sectionItems',
    ]

    expect(keys.filter((key) => q(key, document, PROBE))).toEqual([])
  })

  const signedInOnly: SelectorKey[] = ['aside.collapsibleSection']

  it.each([
    ['logged-in', [] as SelectorKey[]],
    ['logged-out', signedInOnly],
  ])(
    'every aside.* key resolves on the %s fixture, except the expected',
    (name, absent) => {
      load(`2026-11-28-${name}`)

      expect(unresolved('aside.')).toEqual(absent)
    },
  )

  const insertedOnFocus: SelectorKey = 'header.searchInnerIcon'

  it.each([
    [
      '2026-11-28-logged-out',
      [insertedOnFocus, 'header.createButton'] as SelectorKey[],
    ],
    ['2026-11-29-masthead-logged-in', [] as SelectorKey[]],
  ])(
    'every header.* key resolves on the %s fixture, except the expected',
    (name, absent) => {
      load(name)

      expect(unresolved('header.')).toEqual(absent)
    },
  )

  it.each([
    ['2026-11-28', ['watch.sponsorButton'] as SelectorKey[]],
    ['2026-11-29-logged-in', ['watch.infoTooltip'] as SelectorKey[]],
  ])(
    'every watch.* key resolves on the %s watch fixture, except the expected',
    (name, absent) => {
      document.body.innerHTML = readFixture(`watch/${name}.html`)

      expect(unresolved('watch.')).toEqual(absent)
    },
  )

  it.each(['2026-12-13-player', '2026-12-13-theater'])(
    'every player.* key resolves on the %s fixture',
    (name) => {
      document.body.innerHTML = readFixture(`watch/${name}.html`)

      const menuOnly = unresolved('player.settings').filter((key) =>
        /(Item|SubmenuHeader)$/.test(key),
      )

      expect(unresolved('player.')).toEqual(menuOnly)
    },
  )

  it.each([
    ['en', ['player.settingsSubmenuHeader'] as SelectorKey[]],
    [
      'pt',
      [
        'player.settingsSubmenuHeader',
        'player.settingsAnnotationsItem',
      ] as SelectorKey[],
    ],
  ])(
    'every player.settings* key resolves on the %s settings menu fixture, except the expected',
    (locale, absent) => {
      document.body.innerHTML = readFixture(
        `watch/2026-12-13-settings-menu-${locale}.html`,
      )

      expect(unresolved('player.settings')).toEqual(absent)
    },
  )
})
