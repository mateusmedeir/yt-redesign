import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cloneWithoutHooks } from '../hooks'
import { afterMutations, WAIT } from '../wait'
import {
  $,
  $$,
  getStatsBlocks,
  getCollapsedButtonLabels,
  formatCompact,
  createLabelledButton,
  getHookedElements,
  getInfoText,
  getLikeDislikeButtons,
  loadFixture,
  getMetadata,
  mountWatchMenu,
  isNativeLineHidable,
  setVisibleLine,
  getShownStats,
  showOnlyTooltip,
  startWatchPage,
  stopWatchPage,
} from './watch-menu-page'

beforeEach(startWatchPage)

afterEach(stopWatchPage)

describe.each([
  {
    name: 'public',
    fixture: 'public' as const,
    stats: ['449M', 'Apr 23, 2005'],
    buttons: ['Share', null, 'Save to playlist', 'More actions'],
  },
  {
    name: 'signed-in',
    fixture: 'signedIn' as const,
    stats: ['7K', '6d ago'],
    buttons: ['Share', 'Save to playlist', 'More actions'],
  },
])('watch-menu on the $name fixture', ({ fixture, stats, buttons }) => {
  beforeEach(() => {
    loadFixture(fixture)
  })

  it('shows views and date right before the action buttons', () => {
    expect(mountWatchMenu()).toBe(true)

    expect(getStatsBlocks()).toHaveLength(1)
    expect(getStatsBlocks()[0]!.nextElementSibling).toBe($('#top-row > #actions'))
    expect(getShownStats()).toEqual(stats)
    expect(isNativeLineHidable()).toBe(true)
  })

  it('collapses Share, every flexible button and More to icons', () => {
    mountWatchMenu()

    expect(getCollapsedButtonLabels()).toEqual(buttons)
    $$('[data-ytr-watch-icon-button]').forEach((button) => {
      expect($('[data-ytr-watch-button-icon]', button)).not.toBeNull()
    })
  })

  it('leaves the like and dislike buttons untouched', () => {
    mountWatchMenu()

    expect(getLikeDislikeButtons()).toHaveLength(2)
    const hooked = getHookedElements()
    getLikeDislikeButtons().forEach((button) => {
      const touched = [button, ...button.querySelectorAll('*')].filter(
        (element) => hooked.includes(element as HTMLElement),
      )
      expect(touched).toEqual([])
    })
  })

  it('does not collapse the Subscribe, bell or Join buttons', () => {
    mountWatchMenu()

    expect($$('#owner [data-ytr-watch-icon-button]')).toEqual([])
    expect($$('#subscribe-button [data-ytr-watch-icon-button]')).toEqual([])
  })

  it('is idempotent across repeated mounts', () => {
    mountWatchMenu()
    const hooked = getHookedElements()
    mountWatchMenu()
    mountWatchMenu()

    expect(getStatsBlocks()).toHaveLength(1)
    expect(getHookedElements()).toEqual(hooked)
  })

  it('removes its block and hooks on abort and stops observing', async () => {
    const hookedBefore = getHookedElements()
    mountWatchMenu()

    stopWatchPage()
    await afterMutations(getMetadata(), () => {
      $('#info', getInfoText()).append(document.createElement('span'))
      $('#flexible-item-buttons').append(createLabelledButton('Clip'))
    })

    expect(getStatsBlocks()).toEqual([])
    expect(getHookedElements()).toEqual(hookedBefore)
  })
})

describe('watch-menu while YouTube updates the page', () => {
  beforeEach(() => {
    loadFixture('public')
  })

  it('keeps updating without throwing once the tooltip is removed', async () => {
    mountWatchMenu()

    setVisibleLine('12K views', '2d ago')

    await vi.waitFor(
      () => expect(getShownStats()).toEqual(['12K', '2d ago']),
      WAIT,
    )
  })

  it('takes the date from the tooltip once YouTube stamps it', async () => {
    loadFixture('signedIn')
    mountWatchMenu()

    const tooltip = document.createElement('tp-yt-paper-tooltip')
    tooltip.innerHTML = '<div id="tooltip">7,345 views • Nov 23, 2026</div>'
    getInfoText().append(tooltip)

    await vi.waitFor(
      () =>
        expect(getShownStats()).toEqual(['7K', 'Nov 23, 2026']),
      WAIT,
    )
  })

  it('follows text changes inside the existing nodes', async () => {
    mountWatchMenu()

    $('#tooltip', getInfoText()).firstChild!.textContent =
      '1,200 views • May 1, 2026'

    await vi.waitFor(
      () =>
        expect(getShownStats()).toEqual(['449M', 'May 1, 2026']),
      WAIT,
    )
  })

  it('hands the line back to YouTube when the next video cannot be read', async () => {
    mountWatchMenu()

    setVisibleLine('Premieres in 3 hours')

    await vi.waitFor(() => expect(getStatsBlocks()).toEqual([]), WAIT)
    expect(isNativeLineHidable()).toBe(false)
  })

  it('collapses buttons stamped after the mount, with their labels', async () => {
    mountWatchMenu()

    $('#flexible-item-buttons').append(createLabelledButton('Clip'))
    $('#top-level-buttons-computed').append(createLabelledButton('Thanks'))

    await vi.waitFor(
      () =>
        expect(getCollapsedButtonLabels()).toEqual(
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

    mountWatchMenu()

    expect(getCollapsedButtonLabels()).not.toContain('Ask')
    expect(textOnly.querySelector('[data-ytr-watch-button-label]')).toBeNull()
  })

  it('moves to the new elements when YouTube recreates the metadata', () => {
    mountWatchMenu()
    const detached = $('ytd-watch-metadata')

    loadFixture('signedIn')
    mountWatchMenu()

    expect(getStatsBlocks()).toHaveLength(1)
    expect(detached.querySelector('.ytr-watch-menu-data')).toBeNull()
    expect(
      detached.querySelector('[data-ytr-watch-icon-button]'),
    ).toBeNull()
  })

  it.each(['#ytd-watch-info-text', '#actions', '#bottom-row'])(
    'follows the new nodes when YouTube replaces %s without navigating',
    async (replaced) => {
      mountWatchMenu()
      const old = $(`ytd-watch-metadata ${replaced}`)
      const clone = cloneWithoutHooks(old)

      await afterMutations(getMetadata(), () => old.replaceWith(clone))
      showOnlyTooltip('1,000 views • May 1, 2026')

      await vi.waitFor(
        () =>
          expect(getShownStats()).toEqual([formatCompact(1000), 'May 1, 2026']),
        WAIT,
      )
      expect(getStatsBlocks()).toHaveLength(1)
      expect(getStatsBlocks()[0]!.nextElementSibling).toBe($('#top-row > #actions'))
      expect(isNativeLineHidable()).toBe(true)
      expect(getCollapsedButtonLabels()).toHaveLength(4)
      expect(old.querySelector('[data-ytr-watch-icon-button]')).toBeNull()

      stopWatchPage()
      expect(getStatsBlocks()).toEqual([])
      expect(getHookedElements()).toEqual([])
    },
  )

  it('never mixes the elements of two watch metadata roots', () => {
    const complete = getMetadata()
    const incomplete = complete.cloneNode(true) as HTMLElement
    $('#ytd-watch-info-text', incomplete).remove()
    complete.before(incomplete)

    mountWatchMenu()

    expect(getStatsBlocks()).toHaveLength(1)
    expect(complete.contains(getStatsBlocks()[0]!)).toBe(true)
    expect(getHookedElements().filter((el) => incomplete.contains(el))).toEqual([])
  })

  it('hides a label stamped into an already collapsed button', async () => {
    mountWatchMenu()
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
    mountWatchMenu()
    const nextNavigation = new AbortController()

    mountWatchMenu(nextNavigation.signal)
    stopWatchPage()

    expect(getStatsBlocks()).toHaveLength(1)
    nextNavigation.abort()
    expect(getStatsBlocks()).toEqual([])
  })
})

describe('watch-menu when YouTube re-creates the metadata in two steps', () => {
  beforeEach(() => {
    loadFixture('public')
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
    await afterMutations(getMetadata(), () => wrapper.replaceWith(emptyWrapper))
    return () => emptyWrapper.append(...restamped)
  }

  it('removes the stale block at once and recovers when the nodes arrive', async () => {
    mountWatchMenu()
    const stale = getInfoText()

    const fillWrapper = await removeInfoLine()

    expect(getStatsBlocks()).toEqual([])
    expect(stale.hasAttribute('data-ytr-watch-info-text')).toBe(false)
    expect(getCollapsedButtonLabels()).toEqual([])

    await afterMutations(getMetadata(), fillWrapper)

    expect(getStatsBlocks()).toHaveLength(1)
    expect(isNativeLineHidable()).toBe(true)
    expect(getCollapsedButtonLabels()).toHaveLength(4)
  })

  it('stops waiting for the nodes on abort', async () => {
    mountWatchMenu()
    const fillWrapper = await removeInfoLine()

    stopWatchPage()
    await afterMutations(getMetadata(), fillWrapper)

    expect(getStatsBlocks()).toEqual([])
    expect(getHookedElements()).toEqual([])
  })

  it('stops waiting once a mount finds the nodes first', async () => {
    mountWatchMenu()
    const fillWrapper = await removeInfoLine()
    const nextNavigation = new AbortController()

    fillWrapper()
    mountWatchMenu(nextNavigation.signal)
    await afterMutations(getMetadata(), () =>
      getMetadata().append(document.createElement('div')),
    )
    nextNavigation.abort()

    expect(getStatsBlocks()).toEqual([])
    expect(getHookedElements()).toEqual([])
  })
})

describe('watch-menu without its anchors', () => {
  beforeEach(() => {
    loadFixture('public')
  })

  it.each([
    'ytd-watch-metadata #top-row',
    'ytd-watch-metadata #actions',
    'ytd-watch-metadata #ytd-watch-info-text',
  ])('changes nothing when %s is missing', (anchor) => {
    $(anchor).remove()
    const untouched = document.body.innerHTML

    expect(mountWatchMenu()).toBe(false)

    expect(document.body.innerHTML).toBe(untouched)
  })

  it('changes nothing for an already aborted signal', () => {
    stopWatchPage()
    const untouched = document.body.innerHTML

    expect(mountWatchMenu()).toBe(false)

    expect(document.body.innerHTML).toBe(untouched)
  })
})
