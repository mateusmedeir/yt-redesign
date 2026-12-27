import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setDebug } from '../../src/utils/logger'
import {
  resolveRoots,
  SELECTOR_META,
  type SelectorMeta,
  type SelectorRoute,
} from '../../src/youtube/selector-meta'
import {
  matches,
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

const MINI_GUIDE_AREA = 'aside.miniGuide'

const unresolved = (area: string) =>
  (Object.keys(SELECTORS) as SelectorKey[])
    .filter((key) => key.startsWith(area))
    .filter((key) => area === MINI_GUIDE_AREA || !key.startsWith(MINI_GUIDE_AREA))
    .filter((key) => !q(key, document, PROBE))

const playerMenuOnly: SelectorKey[] = [
  'player.settingsSubmenuHeader',
  'player.settingsSleepTimerItem',
  'player.settingsSubtitlesItem',
  'player.settingsSpeedItem',
  'player.settingsQualityItem',
  'player.settingsAudioTrackItem',
  'player.settingsAnnotationsItem',
  'player.settingsAmbientItem',
]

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

  const singleSectionOnly: SelectorKey[] = ['aside.singleSections']
  const singleSectionLayers: SelectorKey[] = ['aside.entryLayers']
  const transientOnly: SelectorKey[] = ['aside.drawerCollapsing']
  const signedInOnly: SelectorKey[] = [
    'aside.collapsibleSection',
    'aside.collapsibleHeader',
    'aside.collapsibleHeaderEntry',
    'aside.collapsibleToggle',
    'aside.collapsibleItems',
    'aside.collapsibleItemsWrapper',
    'aside.collapsibleToggleIcon',
  ]

  it.each([
    ['logged-in', [...singleSectionOnly, ...singleSectionLayers, 'aside.entryRim']],
    ['logged-out', [...singleSectionOnly, ...signedInOnly, ...singleSectionLayers]],
  ])(
    'every aside.* key resolves on the %s fixture, except the expected',
    (name, absent) => {
      load(`2026-11-28-${name}`)

      expect(unresolved('aside.').sort()).toEqual(
        [...absent, ...transientOnly].sort(),
      )
    },
  )

  it.each([
    [
      '2026-12-26-logged-in',
      ['aside.sectionTitle', 'aside.reportHistoryLink'] as SelectorKey[],
    ],
    [
      '2026-12-26-logged-out',
      [
        'aside.sectionTitle',
        'aside.youLink',
        'aside.reportHistoryLink',
        'aside.collapsibleEntry',
      ] as SelectorKey[],
    ],
  ])(
    'every aside.* key resolves on the single-section layout %s fixture, except the expected',
    (name, absent) => {
      load(name)

      expect(unresolved('aside.').sort()).toEqual(
        [...absent, ...transientOnly].sort(),
      )
    },
  )

  it.each(['2026-12-26-logged-in', '2026-12-26-logged-out'])(
    'aside.shortsLink matches only Shorts on the %s fixture, not the More header',
    (name) => {
      load(name)

      expect(
        qAll('aside.shortsLink').map((link) => link.getAttribute('title')),
      ).toEqual(['Shorts'])
    },
  )

  it('every aside.miniGuide* key resolves on the mini guide fixtures, except the expected', () => {
    const popupKeys = (Object.keys(SELECTORS) as SelectorKey[]).filter((key) =>
      key.startsWith('aside.miniGuidePopup'),
    )
    load('2026-12-26-mini-guide-logged-in')
    expect(unresolved(MINI_GUIDE_AREA)).toEqual([
      'aside.miniGuideDrawerOpened',
      'aside.miniGuideOpenPopup',
      ...popupKeys,
    ])

    load('2026-12-26-mini-guide-flyout-logged-in')
    expect(q('aside.miniGuideOpenPopup', document, PROBE)).not.toBeNull()
    expect(unresolved('aside.miniGuidePopup')).toEqual([])
  })

  it.each([
    ['2026-12-26-mini-guide-logged-in', true],
    ['2026-12-26-logged-out', true],
    ['2026-11-28-logged-in', false],
    ['2026-11-28-logged-out', false],
  ])('tells the rail from the classic mini guide on the %s fixture', (name, rail) => {
    load(name)

    expect(!!q('aside.miniGuideRail', document, PROBE)).toBe(rail)
  })

  it('finds the You link only in the signed-in mini guide', () => {
    load('2026-12-26-mini-guide-logged-in')
    expect(q('aside.miniGuideYouLink', document, PROBE)).not.toBeNull()

    load('2026-12-26-logged-out')
    expect(q('aside.miniGuideYouLink', document, PROBE)).toBeNull()
  })

  it.each([
    ['2026-11-28-logged-in', false],
    ['2026-11-28-logged-out', false],
    ['2026-12-26-logged-in', true],
    ['2026-12-26-logged-out', true],
  ])('tells the single-section layout from the legacy one on the %s fixture', (name, singleSection) => {
    load(name)

    expect(matches('aside.singleSections', q('aside.sectionsContainer')!)).toBe(singleSection)
  })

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

  it.each([
    ['2026-12-13-player', playerMenuOnly],
    ['2026-12-13-theater', playerMenuOnly],
  ])(
    'every player.* key resolves on the %s fixture, except the menu rows it does not open',
    (name, absent) => {
      document.body.innerHTML = readFixture(`watch/${name}.html`)

      expect(unresolved('player.')).toEqual(absent)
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

const ALL_KEYS = Object.keys(SELECTORS) as SelectorKey[]

const metaOf = (key: SelectorKey): SelectorMeta => SELECTOR_META[key]

const sharesRoute = (child: SelectorMeta, parent: SelectorMeta) =>
  parent.routes.includes('all') ||
  child.routes.includes('all') ||
  child.routes.some((route) => parent.routes.includes(route))

const resolves = (key: SelectorKey) =>
  resolveRoots(key).some((scope) => q(key, scope, PROBE) !== null)

const requiredMisses = (route: SelectorRoute, areas: string[]) =>
  ALL_KEYS.filter(
    (key) =>
      areas.some((area) => key.startsWith(`${area}.`)) &&
      metaOf(key).required &&
      metaOf(key).routes.includes(route) &&
      !resolves(key),
  )

describe('selector metadata', () => {
  it('describes exactly the keys of the selector map', () => {
    expect(Object.keys(SELECTOR_META).sort()).toEqual([...ALL_KEYS].sort())
  })

  it('has parent chains without cycles that share a route with the child', () => {
    const broken = ALL_KEYS.filter((key) => {
      const seen = new Set<SelectorKey>([key])
      let child = metaOf(key)
      while (child.parent) {
        const parent = metaOf(child.parent)
        if (seen.has(child.parent) || !sharesRoute(child, parent)) return true
        seen.add(child.parent)
        child = parent
      }
      return false
    })

    expect(broken).toEqual([])
  })

  it('resolveRoots() returns the given root for a key without parent', () => {
    expect(resolveRoots('comments.section')).toEqual([document])
  })

  it('resolveRoots() walks the parent chain down to every closest parent', () => {
    document.body.innerHTML = readFixture('watch/2026-11-28.html')

    const toolbars = resolveRoots('comments.likeButton') as Element[]

    expect(toolbars.length).toBeGreaterThan(1)
    toolbars.forEach((toolbar) => {
      expect(toolbar.id).toBe('toolbar')
      expect(
        matches('comments.thread', toolbar.closest('#comment-container')!.parentElement!),
      ).toBe(true)
    })
  })

  it('resolveRoots() is empty when a parent is missing', () => {
    expect(resolveRoots('comments.likeButton')).toEqual([])
  })

  it('resolves a key under any of several parents, not only the first', () => {
    document.body.innerHTML = `
      <ytd-comments id="comments">
        <ytd-comment-thread-renderer id="empty"></ytd-comment-thread-renderer>
        <ytd-comment-thread-renderer id="full"><div id="comment-container"><div id="toolbar"></div></div></ytd-comment-thread-renderer>
      </ytd-comments>`

    expect(resolveRoots('comments.threadToolbar')).toHaveLength(2)
    expect(resolves('comments.threadToolbar')).toBe(true)
  })

  it.each([
    ['home/2026-11-28-logged-in.html', 'all' as const, ['aside', 'router']],
    ['home/2026-11-29-masthead-logged-in.html', 'all' as const, ['header']],
    ['watch/2026-11-28.html', 'watch' as const, ['comments', 'watchTabs']],
    ['watch/2026-11-29-logged-in.html', 'watch' as const, ['watch']],
    ['watch/2026-11-29-player.html', 'watch' as const, ['player']],
    [
      'subscriptions/2026-11-28.html',
      'subscriptions' as const,
      ['subscriptions', 'router'],
    ],
    [
      'channels/2026-11-28.html',
      'collections' as const,
      ['collections', 'router'],
    ],
    ['channel/2026-12-26.html', 'channel' as const, ['channel']],
    [
      'results/2026-12-26.html',
      'results' as const,
      ['searchFilters', 'router'],
    ],
  ])('resolves every required key of %s through its parents', (name, route, areas) => {
    document.body.innerHTML = readFixture(name)

    expect(requiredMisses(route, areas)).toEqual([])
  })

  it.each([
    [
      'watch/2026-11-29-player.html',
      [
        'player.app',
        'player.theaterFullBleed',
        'player.cinematics',
        'player.settingsSubmenuHeader',
        'player.settingsAudioTrackItem',
        'player.settingsAmbientItem',
      ],
    ],
    ['watch/2026-12-13-player.html', playerMenuOnly],
    ['watch/2026-12-13-theater.html', ['player.container', ...playerMenuOnly]],
    [
      'watch/2026-12-13-settings-menu-en.html',
      [
        'player.app',
        'player.watchPage',
        'player.primaryInner',
        'player.host',
        'player.theaterFullBleed',
        'player.container',
        'player.containerInner',
        'player.video',
        'player.cinematics',
        'player.settingsSubmenuHeader',
      ],
    ],
    [
      'watch/2026-12-13-settings-menu-pt.html',
      [
        'player.app',
        'player.watchPage',
        'player.primaryInner',
        'player.host',
        'player.theaterFullBleed',
        'player.container',
        'player.containerInner',
        'player.video',
        'player.cinematics',
        'player.settingsSubmenuHeader',
        'player.settingsAnnotationsItem',
      ],
    ],
  ] as [string, SelectorKey[]][])(
    'resolves every player.* key of %s through its parents, except the expected',
    (name, absent) => {
      document.body.innerHTML = readFixture(name)

      expect(
        ALL_KEYS.filter((key) => key.startsWith('player.') && !resolves(key)),
      ).toEqual(absent)
    },
  )
})

describe('channel selectors', () => {
  it('select exactly one headline info node on the fixture, whichever entry matches', () => {
    document.body.innerHTML = readFixture('channel/2026-12-26.html')

    const counts = SELECTORS['channel.headlineInfo'].map(
      (selector) => document.querySelectorAll(selector).length,
    )

    expect(counts.slice(0, 2)).toEqual([1, 1])
  })
})

describe('matches()', () => {
  it('is true only for an element one of the entries selects', () => {
    document.body.innerHTML =
      '<ytd-comment-thread-renderer></ytd-comment-thread-renderer><div></div>'
    const [thread, other] = Array.from(document.body.children)

    expect(matches('comments.thread', thread!)).toBe(true)
    expect(matches('comments.thread', other!)).toBe(false)
  })

  it('accepts an element only a later entry selects', () => {
    const video = document.createElement('video')

    expect(matches('player.video', video)).toBe(true)
  })
})
