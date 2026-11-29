import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import watchMenu from '../../src/features/watch-menu'

function metadataOf(name: string): string {
  const page = readFileSync(`tests/fixtures/watch/${name}.html`, 'utf8')
  const end = '</ytd-watch-metadata>'
  return page.slice(
    page.indexOf('<ytd-watch-metadata'),
    page.indexOf(end) + end.length,
  )
}

const fixtures = {
  public: metadataOf('2026-11-28'),
  signedIn: metadataOf('2026-11-29-logged-in'),
}

const $ = (selector: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(selector)!
const $$ = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))

const blocks = () => $$('.ytr-watch-menu-data')
const shownStats = () =>
  $$('.ytr-watch-menu-data__stat span').map((span) => span.textContent)
const infoText = () => $('ytd-watch-metadata #ytd-watch-info-text')
const nativeLineIsHidable = () =>
  infoText().hasAttribute('data-ytr-watch-info-text')
const hookedElements = () =>
  $$('*').filter((element) =>
    element.getAttributeNames().some((name) => name.startsWith('data-ytr-')),
  )
const collapsedButtons = () =>
  $$('[data-ytr-watch-icon-button]').map((button) =>
    button.getAttribute('aria-label'),
  )
const likeDislikeButtons = () =>
  $$('ytd-watch-metadata segmented-like-dislike-button-view-model button')

let controller: AbortController

const mount = (signal = controller.signal) =>
  watchMenu.mount({ signal, route: 'watch' })

function setTooltip(text: string): void {
  $('#tooltip', infoText()).textContent = text
}

function setVisibleLine(...segments: string[]): void {
  $('#tooltip', infoText())?.closest('tp-yt-paper-tooltip')?.remove()
  $('#info', infoText()).replaceChildren(
    ...segments.map((segment) => {
      const span = document.createElement('span')
      span.textContent = segment
      return span
    }),
  )
}

async function afterEarlierObserversRan(change: () => void) {
  const target = $('ytd-watch-metadata')
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  change()
  await vi.waitFor(() => expect(notified).toBe(true))
  sentinel.disconnect()
}

function createLabelledButton(label: string): HTMLElement {
  const template = document.createElement('template')
  template.innerHTML = `
    <yt-button-view-model><button aria-label="${label}">
      <div class="ytSpecButtonShapeNextIcon"></div>
      <div class="ytSpecButtonShapeNextButtonTextContent">${label}</div>
    </button></yt-button-view-model>`
  return template.content.firstElementChild as HTMLElement
}

beforeEach(() => {
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
})

describe.each([
  {
    name: 'public',
    html: fixtures.public,
    stats: ['449.7M', 'Apr 23, 2005'],
    buttons: ['Share', null, 'Save to playlist', 'More actions'],
  },
  {
    name: 'signed-in',
    html: fixtures.signedIn,
    stats: ['7K', '6d ago'],
    buttons: ['Share', 'Save to playlist', 'More actions'],
  },
])('watch-menu on the $name fixture', ({ html, stats, buttons }) => {
  beforeEach(() => {
    document.body.innerHTML = html
  })

  it('shows views and date right before the action buttons', () => {
    expect(mount()).toBe(true)

    expect(blocks()).toHaveLength(1)
    expect(blocks()[0]!.nextElementSibling).toBe($('#top-row > #actions'))
    expect(shownStats()).toEqual(stats)
    expect(nativeLineIsHidable()).toBe(true)
  })

  it('collapses Share, every flexible button and More to icons', () => {
    mount()

    expect(collapsedButtons()).toEqual(buttons)
    $$('[data-ytr-watch-icon-button]').forEach((button) => {
      expect($('[data-ytr-watch-button-icon]', button)).not.toBeNull()
    })
  })

  it('leaves the like and dislike buttons untouched', () => {
    mount()

    expect(likeDislikeButtons()).toHaveLength(2)
    likeDislikeButtons().forEach((button) => {
      const touched = [button, ...button.querySelectorAll('*')].filter(
        (element) => hookedElements().includes(element as HTMLElement),
      )
      expect(touched).toEqual([])
    })
  })

  it('does not collapse the Subscribe, bell or Join buttons', () => {
    mount()

    expect($$('#owner [data-ytr-watch-icon-button]')).toEqual([])
    expect($$('#subscribe-button [data-ytr-watch-icon-button]')).toEqual([])
  })

  it('is idempotent across repeated mounts', () => {
    mount()
    const hooked = hookedElements()
    mount()
    mount()

    expect(blocks()).toHaveLength(1)
    expect(hookedElements()).toEqual(hooked)
  })

  it('removes its block and hooks on abort and stops observing', async () => {
    const hookedBefore = hookedElements()
    mount()

    controller.abort()
    await afterEarlierObserversRan(() => {
      $('#info', infoText()).append(document.createElement('span'))
      $('#flexible-item-buttons').append(createLabelledButton('Clip'))
    })

    expect(blocks()).toEqual([])
    expect(hookedElements()).toEqual(hookedBefore)
  })
})

describe('watch-menu while YouTube updates the page', () => {
  beforeEach(() => {
    document.body.innerHTML = fixtures.public
  })

  it('keeps updating without throwing once the tooltip is removed', async () => {
    mount()

    setVisibleLine('12K views', '2d ago')

    await vi.waitFor(() => expect(shownStats()).toEqual(['12K', '2d ago']))
  })

  it('prefers the exact count once YouTube stamps the tooltip', async () => {
    document.body.innerHTML = fixtures.signedIn
    mount()

    const tooltip = document.createElement('tp-yt-paper-tooltip')
    tooltip.innerHTML = '<div id="tooltip">7,345 views • Nov 23, 2026</div>'
    infoText().append(tooltip)

    await vi.waitFor(() =>
      expect(shownStats()).toEqual(['7.3K', 'Nov 23, 2026']),
    )
  })

  it('follows text changes inside the existing nodes', async () => {
    mount()

    $('#tooltip', infoText()).firstChild!.textContent =
      '1,200 views • May 1, 2026'

    await vi.waitFor(() =>
      expect(shownStats()).toEqual(['1.2K', 'May 1, 2026']),
    )
  })

  it('hands the line back to YouTube when the next video cannot be read', async () => {
    mount()

    setVisibleLine('Premieres in 3 hours')

    await vi.waitFor(() => expect(blocks()).toEqual([]))
    expect(nativeLineIsHidable()).toBe(false)
  })

  it('collapses buttons stamped after the mount, with their labels', async () => {
    mount()

    $('#flexible-item-buttons').append(createLabelledButton('Clip'))
    $('#top-level-buttons-computed').append(createLabelledButton('Thanks'))

    await vi.waitFor(() =>
      expect(collapsedButtons()).toEqual(
        expect.arrayContaining(['Clip', 'Thanks']),
      ),
    )
    expect(
      $$('[data-ytr-watch-button-label]').map((label) => label.textContent),
    ).toEqual(['Thanks', 'Clip'])
  })

  it('leaves a button without an icon as YouTube drew it', () => {
    const textOnly = createLabelledButton('Ask')
    $('.ytSpecButtonShapeNextIcon', textOnly).remove()
    $('#flexible-item-buttons').append(textOnly)

    mount()

    expect(collapsedButtons()).not.toContain('Ask')
    expect(textOnly.querySelector('[data-ytr-watch-button-label]')).toBeNull()
  })

  it('moves to the new elements when YouTube recreates the metadata', () => {
    mount()
    const detached = $('ytd-watch-metadata')

    document.body.innerHTML = fixtures.signedIn
    mount()

    expect(blocks()).toHaveLength(1)
    expect(detached.querySelector('.ytr-watch-menu-data')).toBeNull()
    expect(
      detached.querySelector('[data-ytr-watch-icon-button]'),
    ).toBeNull()
  })

  it('replaces the earlier mount when called with a new signal', () => {
    mount()
    const nextNavigation = new AbortController()

    mount(nextNavigation.signal)
    controller.abort()

    expect(blocks()).toHaveLength(1)
    nextNavigation.abort()
    expect(blocks()).toEqual([])
  })
})

describe('watch-menu views and date', () => {
  beforeEach(() => {
    document.body.innerHTML = fixtures.public
  })

  it('writes page text as text, never as markup', () => {
    const markup = '<img src="x" onerror="alert(1)">'
    setTooltip(`1,000 views • ${markup}`)

    mount()

    expect(shownStats()).toEqual(['1K', markup])
    expect(blocks()[0]!.querySelectorAll('img')).toHaveLength(2)
  })

  it.each([
    ['German', '449.684.641 Aufrufe • 23.04.2005', ['449.7M', '23.04.2005']],
    ['French', '1\u202f234\u00a0567 vues • 23 avr. 2005', ['1.2M', '23 avr. 2005']],
    ['Indian grouping', '12,34,567 views • 1 May 2026', ['1.2M', '1 May 2026']],
    ['Chinese', '7000次观看 • 2026年5月1日', ['7K', '2026年5月1日']],
    [
      'live',
      '1,234 watching now • Started streaming 2 hours ago',
      ['1.2K', 'Started streaming 2 hours ago'],
    ],
  ])('reads a %s tooltip', (_, tooltip, expected) => {
    setTooltip(tooltip)

    mount()

    expect(shownStats()).toEqual(expected)
  })

  it.each([
    ['an abbreviated count', ['1.2M views', '2d ago'], ['1.2M', '2d ago']],
    [
      'a magnitude written as a word, kept whole',
      ['7 mil visualizações', 'há 6 dias'],
      ['7 mil visualizações', 'há 6 dias'],
    ],
    [
      'a small count, kept whole',
      ['12 views', '1h ago'],
      ['12 views', '1h ago'],
    ],
  ])('shows %s from the visible line', (_, segments, expected) => {
    setVisibleLine(...segments)

    mount()

    expect(shownStats()).toEqual(expected)
  })

  it('does not read an abbreviated tooltip count as an exact one', () => {
    setTooltip('1.2M views • May 1, 2026')
    $('#info', infoText()).replaceChildren()

    mount()

    expect(blocks()).toEqual([])
  })

  it.each([
    ['a premiere without views', ['Premiered Nov 21, 2026']],
    ['an upcoming premiere', ['Premieres Nov 30, 2026', 'Notify me']],
    ['a video without views', ['No views', '1h ago']],
    ['an empty line', []],
  ])('keeps YouTube’s line for %s', (_, segments) => {
    setVisibleLine(...segments)

    expect(mount()).toBe(true)

    expect(blocks()).toEqual([])
    expect(nativeLineIsHidable()).toBe(false)
  })
})

describe('watch-menu without its anchors', () => {
  beforeEach(() => {
    document.body.innerHTML = fixtures.public
  })

  it.each([
    'ytd-watch-metadata #top-row',
    'ytd-watch-metadata #actions',
    'ytd-watch-metadata #ytd-watch-info-text',
  ])('changes nothing when %s is missing', (anchor) => {
    $(anchor).remove()
    const untouched = document.body.innerHTML

    expect(mount()).toBe(false)

    expect(document.body.innerHTML).toBe(untouched)
  })

  it('changes nothing for an already aborted signal', () => {
    controller.abort()
    const untouched = document.body.innerHTML

    expect(mount()).toBe(false)

    expect(document.body.innerHTML).toBe(untouched)
  })
})
