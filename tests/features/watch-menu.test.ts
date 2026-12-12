import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WAIT } from '../wait'
import {
  $,
  $$,
  afterEarlierObserversRan,
  blocks,
  collapsedButtons,
  compact,
  controller,
  createLabelledButton,
  fixtures,
  hookedElements,
  infoText,
  likeDislikeButtons,
  loadFixture,
  metadata,
  mount,
  nativeLineIsHidable,
  setVisibleLine,
  shownStats,
  showOnlyTooltip,
  startWatchPage,
  stopWatchPage,
} from './watch-menu-page'

beforeEach(startWatchPage)

afterEach(stopWatchPage)

describe.each([
  {
    name: 'public',
    fixture: fixtures.public,
    stats: ['449M', 'Apr 23, 2005'],
    buttons: ['Share', null, 'Save to playlist', 'More actions'],
  },
  {
    name: 'signed-in',
    fixture: fixtures.signedIn,
    stats: ['7K', '6d ago'],
    buttons: ['Share', 'Save to playlist', 'More actions'],
  },
])('watch-menu on the $name fixture', ({ fixture, stats, buttons }) => {
  beforeEach(() => {
    loadFixture(fixture)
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
    const hooked = hookedElements()
    likeDislikeButtons().forEach((button) => {
      const touched = [button, ...button.querySelectorAll('*')].filter(
        (element) => hooked.includes(element as HTMLElement),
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
    loadFixture(fixtures.public)
  })

  it('keeps updating without throwing once the tooltip is removed', async () => {
    mount()

    setVisibleLine('12K views', '2d ago')

    await vi.waitFor(
      () => expect(shownStats()).toEqual(['12K', '2d ago']),
      WAIT,
    )
  })

  it('takes the date from the tooltip once YouTube stamps it', async () => {
    loadFixture(fixtures.signedIn)
    mount()

    const tooltip = document.createElement('tp-yt-paper-tooltip')
    tooltip.innerHTML = '<div id="tooltip">7,345 views • Nov 23, 2026</div>'
    infoText().append(tooltip)

    await vi.waitFor(
      () =>
        expect(shownStats()).toEqual(['7K', 'Nov 23, 2026']),
      WAIT,
    )
  })

  it('follows text changes inside the existing nodes', async () => {
    mount()

    $('#tooltip', infoText()).firstChild!.textContent =
      '1,200 views • May 1, 2026'

    await vi.waitFor(
      () =>
        expect(shownStats()).toEqual(['449M', 'May 1, 2026']),
      WAIT,
    )
  })

  it('hands the line back to YouTube when the next video cannot be read', async () => {
    mount()

    setVisibleLine('Premieres in 3 hours')

    await vi.waitFor(() => expect(blocks()).toEqual([]), WAIT)
    expect(nativeLineIsHidable()).toBe(false)
  })

  it('collapses buttons stamped after the mount, with their labels', async () => {
    mount()

    $('#flexible-item-buttons').append(createLabelledButton('Clip'))
    $('#top-level-buttons-computed').append(createLabelledButton('Thanks'))

    await vi.waitFor(
      () =>
        expect(collapsedButtons()).toEqual(
          expect.arrayContaining(['Clip', 'Thanks']),
        ),
      WAIT,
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

    loadFixture(fixtures.signedIn)
    mount()

    expect(blocks()).toHaveLength(1)
    expect(detached.querySelector('.ytr-watch-menu-data')).toBeNull()
    expect(
      detached.querySelector('[data-ytr-watch-icon-button]'),
    ).toBeNull()
  })

  it.each(['#ytd-watch-info-text', '#actions', '#bottom-row'])(
    'follows the new nodes when YouTube replaces %s without navigating',
    async (replaced) => {
      mount()
      const old = $(`ytd-watch-metadata ${replaced}`)
      const clone = old.cloneNode(true) as HTMLElement
      for (const element of [clone, ...clone.querySelectorAll('*')]) {
        element
          .getAttributeNames()
          .filter((name) => name.startsWith('data-ytr-'))
          .forEach((name) => element.removeAttribute(name))
      }

      await afterEarlierObserversRan(() => old.replaceWith(clone))
      showOnlyTooltip('1,000 views • May 1, 2026')

      await vi.waitFor(
        () =>
          expect(shownStats()).toEqual([compact(1000), 'May 1, 2026']),
        WAIT,
      )
      expect(blocks()).toHaveLength(1)
      expect(blocks()[0]!.nextElementSibling).toBe($('#top-row > #actions'))
      expect(nativeLineIsHidable()).toBe(true)
      expect(collapsedButtons()).toHaveLength(4)
      expect(old.querySelector('[data-ytr-watch-icon-button]')).toBeNull()

      controller.abort()
      expect(blocks()).toEqual([])
      expect(hookedElements()).toEqual([])
    },
  )

  it('never mixes the elements of two watch metadata roots', () => {
    const complete = metadata()
    const incomplete = complete.cloneNode(true) as HTMLElement
    $('#ytd-watch-info-text', incomplete).remove()
    complete.before(incomplete)

    mount()

    expect(blocks()).toHaveLength(1)
    expect(complete.contains(blocks()[0]!)).toBe(true)
    expect(hookedElements().filter((el) => incomplete.contains(el))).toEqual([])
  })

  it('hides a label stamped into an already collapsed button', async () => {
    mount()
    const share = $('[data-ytr-watch-icon-button][aria-label="Share"]')
    const label = $('div', createLabelledButton('Share')).parentElement!
      .lastElementChild!

    share.append(label)

    await vi.waitFor(
      () =>
        expect(label.hasAttribute('data-ytr-watch-button-label')).toBe(true),
      WAIT,
    )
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

describe('watch-menu when YouTube re-creates the metadata in two steps', () => {
  beforeEach(() => {
    loadFixture(fixtures.public)
  })

  async function removeInfoLine(): Promise<() => void> {
    const wrapper = $('#bottom-row')
    const content = Array.from(wrapper.children)
    const restamped = content.map((child) => child.cloneNode(true) as Element)
    restamped.forEach((child) => {
      for (const element of [child, ...child.querySelectorAll('*')]) {
        element.removeAttribute('data-ytr-watch-info-text')
      }
    })
    const emptyWrapper = wrapper.cloneNode(false) as Element
    await afterEarlierObserversRan(() => wrapper.replaceWith(emptyWrapper))
    return () => emptyWrapper.append(...restamped)
  }

  it('removes the stale block at once and recovers when the nodes arrive', async () => {
    mount()
    const stale = infoText()

    const fillWrapper = await removeInfoLine()

    expect(blocks()).toEqual([])
    expect(stale.hasAttribute('data-ytr-watch-info-text')).toBe(false)
    expect(collapsedButtons()).toEqual([])

    await afterEarlierObserversRan(fillWrapper)

    expect(blocks()).toHaveLength(1)
    expect(nativeLineIsHidable()).toBe(true)
    expect(collapsedButtons()).toHaveLength(4)
  })

  it('stops waiting for the nodes on abort', async () => {
    mount()
    const fillWrapper = await removeInfoLine()

    controller.abort()
    await afterEarlierObserversRan(fillWrapper)

    expect(blocks()).toEqual([])
    expect(hookedElements()).toEqual([])
  })

  it('stops waiting once a mount finds the nodes first', async () => {
    mount()
    const fillWrapper = await removeInfoLine()
    const nextNavigation = new AbortController()

    fillWrapper()
    mount(nextNavigation.signal)
    await afterEarlierObserversRan(() =>
      metadata().append(document.createElement('div')),
    )
    nextNavigation.abort()

    expect(blocks()).toEqual([])
    expect(hookedElements()).toEqual([])
  })
})

describe('watch-menu without its anchors', () => {
  beforeEach(() => {
    loadFixture(fixtures.public)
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
