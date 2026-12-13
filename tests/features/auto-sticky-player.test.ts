import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import stickyPlayer, {
  exitStickyPlayer,
  isStickyPlayerOn,
} from '../../src/features/sticky-player'
import { readFixture } from '../page'
import { WAIT } from '../wait'

const FIXTURE = readFixture('watch/2026-12-13-player.html')
const PLAYER_HEIGHT = 560
const PINNED_HEIGHT = 262

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E & HTMLElement>(selector)!
const row = () => $('[data-ytr-auto-sticky]')
const rows = () => document.querySelectorAll('[data-ytr-auto-sticky]')
const slot = () => $('[data-ytr-sticky-slot]')
const button = () => $('[data-ytr-sticky-player]')
const variant = () =>
  $('[data-ytr-sticky="theater-wrapper"]')
    ? 'theater'
    : $('[data-ytr-sticky="player"]')
      ? 'normal'
      : null

let observers: FakeIntersectionObserver[] = []
let controller: AbortController

class FakeIntersectionObserver {
  targets: Element[] = []
  constructor(
    private callback: (entries: { intersectionRatio: number }[]) => void,
    readonly options: IntersectionObserverInit,
  ) {
    observers.push(this)
  }
  observe(target: Element) {
    this.targets.push(target)
  }
  disconnect() {
    this.targets = []
  }
  emit(intersectionRatio: number) {
    this.callback([{ intersectionRatio }])
  }
}

const watching = () => observers.filter((observer) => observer.targets.length)
const scrollTo = (ratio: number) => watching().at(-1)!.emit(ratio)

const mount = () =>
  stickyPlayer.mount({ signal: controller.signal, route: 'watch' })

async function mountWithAuto() {
  await fakeBrowser.storage.local.set({ autoStickyPlayer: true })
  mount()
  await vi.waitFor(() => expect(watching()).toHaveLength(1), WAIT)
}

function navigate(path: string) {
  history.pushState({}, '', path)
  document.dispatchEvent(new Event('yt-navigate-finish'))
}

function enterTheater() {
  $('ytd-watch-flexy').setAttribute('theater', '')
  $('#player-full-bleed-container').append($('#player-container'))
}

const press = (key: string, type = 'keydown') => {
  const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true })
  row().dispatchEvent(event)
  return event
}

beforeEach(() => {
  observers = []
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
    PLAYER_HEIGHT,
  )
  history.replaceState({}, '', '/watch?v=jNQXAC9IVRw')
  document.body.innerHTML = FIXTURE
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
  exitStickyPlayer()
  vi.unstubAllGlobals()
})

describe('auto sticky scrolling', () => {
  it('pins below 0.1, holds in between and releases from 0.9', async () => {
    await mountWithAuto()
    expect(watching()[0]!.options.threshold).toEqual([0.1, 0.9])
    expect(watching()[0]!.targets).toEqual([slot()])
    expect(slot().nextElementSibling).toBe($('ytd-watch-flexy #player'))

    scrollTo(0.5)
    expect(variant()).toBeNull()
    scrollTo(0.05)
    expect(variant()).toBe('normal')
    scrollTo(0.5)
    expect(variant()).toBe('normal')
    scrollTo(0.95)
    expect(variant()).toBeNull()
  })

  it('lowers the release point when the player cannot be 90% visible', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
      window.innerHeight * 2,
    )

    await mountWithAuto()

    expect(watching()[0]!.options.threshold).toEqual([0.1, 0.45])
  })

  const mockPinnedHeight = () =>
    vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.closest('[data-ytr-sticky]') ? PINNED_HEIGHT : PLAYER_HEIGHT
      })

  it('keeps the flow height only for an automatic pin', async () => {
    mockPinnedHeight()
    await mountWithAuto()

    scrollTo(0)
    expect($('#player').style.getPropertyValue('--ytr-sticky-gap')).toBe(
      `${PLAYER_HEIGHT - PINNED_HEIGHT}px`,
    )
    scrollTo(1)
    button().click()

    expect($('#player').style.getPropertyValue('--ytr-sticky-gap')).toBe('')
  })

  it('does not observe while the preference is off', () => {
    mount()

    expect(watching()).toEqual([])
    expect(slot()).toBeNull()
  })

  it('does nothing when the player slot is missing', async () => {
    await fakeBrowser.storage.local.set({ autoStickyPlayer: true })
    $('ytd-watch-flexy #player').removeAttribute('id')
    mount()
    await vi.waitFor(
      () => expect(row().getAttribute('aria-checked')).toBe('true'),
      WAIT,
    )

    expect(watching()).toEqual([])
  })

  it('keeps a manual pin when the player comes back into view', async () => {
    await mountWithAuto()

    button().click()
    scrollTo(0)
    scrollTo(1)

    expect(variant()).toBe('normal')
  })

  it('stays off after a manual exit until the player has returned', async () => {
    await mountWithAuto()

    scrollTo(0)
    button().click()
    scrollTo(0.05)
    expect(variant()).toBeNull()
    scrollTo(1)
    scrollTo(0)

    expect(variant()).toBe('normal')
  })

  it('accepts a manual pin while out of view and keeps it on return', async () => {
    await mountWithAuto()
    scrollTo(0)
    button().click()

    button().click()
    scrollTo(1)

    expect(variant()).toBe('normal')
  })

  it('pins in Theater from the Theater box and follows layout changes', async () => {
    await mountWithAuto()
    scrollTo(0)

    enterTheater()
    await vi.waitFor(
      () =>
        expect(slot().nextElementSibling).toBe($('#full-bleed-container')),
      WAIT,
    )
    expect(variant()).toBeNull()
    expect(watching()).toHaveLength(1)
    scrollTo(0)
    expect(variant()).toBe('theater')
    expect($('ytd-watch-flexy').hasAttribute('theater')).toBe(true)

    $('ytd-watch-flexy').removeAttribute('theater')
    $('#player-container-inner').append($('#player-container'))
    await vi.waitFor(
      () => expect(slot().nextElementSibling).toBe($('#player')),
      WAIT,
    )
    expect(variant()).toBeNull()
    scrollTo(0)
    expect(variant()).toBe('normal')
  })

  it('gives the Theater player the height of the Normal column', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    Object.defineProperties($('video'), {
      videoWidth: { value: 1600 },
      videoHeight: { value: 900 },
    })
    enterTheater()
    await mountWithAuto()

    scrollTo(0)

    expect(
      $('#full-bleed-container').style.getPropertyValue(
        '--ytr-sticky-box-height',
      ),
    ).toBe('450px')
  })

  it('uses the full-width box of a narrow layout at its natural height', async () => {
    $('ytd-watch-flexy').setAttribute('full-bleed-player', '')
    $('#player-full-bleed-container').append($('#player-container'))
    await mountWithAuto()

    scrollTo(0)

    expect(variant()).toBe('theater')
    expect(
      $('#full-bleed-container').style.getPropertyValue(
        '--ytr-sticky-box-height',
      ),
    ).toBe(`${PLAYER_HEIGHT}px`)
  })

  it('asks YouTube to resize the video again only after a resize while pinned', async () => {
    await mountWithAuto()
    const resized = vi.fn()
    window.addEventListener('resize', resized, { signal: controller.signal })
    scrollTo(0)
    scrollTo(1)
    expect(resized).not.toHaveBeenCalled()

    scrollTo(0)
    window.dispatchEvent(new Event('resize'))
    scrollTo(1)

    expect(resized).toHaveBeenCalledTimes(2)
  })

  it('does not shrink on resize while the video has no dimensions', async () => {
    mockPinnedHeight()
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000)
    Object.defineProperties($('video'), {
      videoWidth: { value: 0 },
      videoHeight: { value: 0 },
    })
    enterTheater()
    await mountWithAuto()
    const height = () =>
      $('#full-bleed-container').style.getPropertyValue(
        '--ytr-sticky-box-height',
      )

    scrollTo(0)
    expect(height()).toBe('448px')
    window.dispatchEvent(new Event('resize'))

    expect(height()).toBe('448px')
  })

  it.each([
    ['fullscreen', 'ytd-watch-flexy', 'fullscreen'],
    ['the miniplayer', 'ytd-app', 'miniplayer-is-active'],
  ])('suspends in %s and reevaluates afterwards', async (_name, target, attribute) => {
    await mountWithAuto()
    scrollTo(0)

    $(target).setAttribute(attribute, '')
    await vi.waitFor(() => expect(watching()).toEqual([]), WAIT)
    expect(variant()).toBeNull()

    $(target).removeAttribute(attribute)
    await vi.waitFor(() => expect(watching()).toHaveLength(1), WAIT)
    scrollTo(0)
    expect(variant()).toBe('normal')
  })

  it('forgets the manual exit on the next video', async () => {
    await mountWithAuto()
    scrollTo(0)
    button().click()

    navigate('/watch?v=second')
    scrollTo(0)

    expect(variant()).toBe('normal')
  })

  it('observes the new player after YouTube replaces it', async () => {
    await mountWithAuto()
    const template = document.createElement('template')
    template.innerHTML = FIXTURE

    $('ytd-watch-flexy').replaceWith(
      template.content.querySelector('ytd-watch-flexy')!,
    )
    mount()

    expect(watching()).toHaveLength(1)
    expect(watching()[0]!.targets[0]!.isConnected).toBe(true)
  })

  it('unpins, stops observing and removes the row outside the watch page', async () => {
    await mountWithAuto()
    scrollTo(0)

    navigate('/')

    expect(isStickyPlayerOn()).toBe(false)
    expect(watching()).toEqual([])
    expect(slot()).toBeNull()
    expect(rows()).toHaveLength(0)
  })

  it('restores the page on abort', async () => {
    const before = document.body.innerHTML
    await mountWithAuto()
    scrollTo(0)

    controller.abort()

    expect(watching()).toEqual([])
    expect(document.body.innerHTML).toBe(before)
  })
})

describe('auto sticky settings row', () => {
  const checked = () => row().getAttribute('aria-checked')
  const stored = async () =>
    (await fakeBrowser.storage.local.get('autoStickyPlayer'))['autoStickyPlayer']

  it('is a single unchecked menu row in the main panel', () => {
    mount()
    mount()

    expect(rows()).toHaveLength(1)
    expect(row().parentElement!.getAttribute('role')).toBe('menu')
    expect(row().getAttribute('role')).toBe('menuitemcheckbox')
    expect(row().getAttribute('aria-label')).toBe('Auto sticky player')
    expect(row().tabIndex).toBe(0)
    expect(checked()).toBe('false')
  })

  it.each([
    ['a click', () => row().click()],
    ['Enter', () => void press('Enter')],
    ['Space', () => void (press(' '), press(' ', 'keyup'))],
  ])('toggles once and stores the choice on %s', async (_name, activate) => {
    mount()

    activate()

    expect(checked()).toBe('true')
    await vi.waitFor(async () => expect(await stored()).toBe(true), WAIT)
    expect(watching()).toHaveLength(1)
  })

  it('keeps activation keys away from the player', () => {
    mount()
    const reachedPlayer: string[] = []
    $('#movie_player').addEventListener('keydown', (event) =>
      reachedPlayer.push((event as KeyboardEvent).key),
    )

    expect(press(' ').defaultPrevented).toBe(true)
    expect(press('ArrowDown').defaultPrevented).toBe(false)
    expect(reachedPlayer).toEqual(['ArrowDown'])
  })

  it('releases an automatic pin when switched off', async () => {
    await mountWithAuto()
    scrollTo(0)

    row().click()

    expect(variant()).toBeNull()
    expect(watching()).toEqual([])
  })

  it('follows a change made in another tab', async () => {
    mount()

    await fakeBrowser.storage.local.set({ autoStickyPlayer: true })

    await vi.waitFor(() => expect(checked()).toBe('true'), WAIT)
  })

  it('returns after YouTube rebuilds the menu panel', async () => {
    mount()
    const list = row().parentElement!

    list.replaceWith(list.cloneNode(false))

    await vi.waitFor(() => expect(rows()).toHaveLength(1), WAIT)
  })

  it('stays out of a submenu panel', async () => {
    mount()
    const panel = row().closest('.ytp-panel')!
    const submenu = panel.cloneNode(false) as HTMLElement
    submenu.innerHTML =
      '<div class="ytp-panel-header"></div><div class="ytp-panel-menu" role="menu"></div>'

    panel.replaceWith(submenu)
    await new Promise<void>((resolve) => queueMicrotask(resolve))

    expect(rows()).toHaveLength(0)
  })
})
