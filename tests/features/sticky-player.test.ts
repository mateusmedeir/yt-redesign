import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import stickyPlayer from '../../src/features/sticky-player'
import { readFixture } from '../page'
import { WAIT } from '../wait'

const FIXTURE = readFixture('watch/2026-12-13-player.html')
const STYLES = readFileSync('src/features/sticky-player/style.css', 'utf8')
const PLAYER_HEIGHT = 560

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E & HTMLElement>(selector)!
const marks = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-ytr-sticky]')).map(
    (element) =>
      `${element.dataset.ytrSticky}:${element.id || element.tagName}`,
  )
const slot = () => $('[data-ytr-sticky-slot]')

const NORMAL_MARKS = [
  'wrapper:primary-inner',
  'player:player',
  'container-inner:player-container-inner',
  'container:player-container',
  'video:VIDEO',
]
const THEATER_MARKS = [
  'theater-wrapper:full-bleed-container',
  'theater-player:movie_player',
  'theater-video:VIDEO',
]

let observers: FakeIntersectionObserver[] = []
let controller: AbortController
let reducedMotion = false

interface FakeEntry {
  isIntersecting: boolean
  boundingClientRect: { top: number }
}

class FakeIntersectionObserver {
  targets: Element[] = []
  constructor(
    private callback: (entries: FakeEntry[]) => void,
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
  emit(entry: FakeEntry) {
    this.callback([entry])
  }
}

const watching = () => observers.filter((observer) => observer.targets.length)
const scrollDown = () =>
  watching()
    .at(-1)!
    .emit({ isIntersecting: false, boundingClientRect: { top: 0 } })
const scrollToTop = () =>
  watching()
    .at(-1)!
    .emit({ isIntersecting: true, boundingClientRect: { top: 80 } })

const box = (element: HTMLElement) => ({
  height: element.style.getPropertyValue('--ytr-sticky-box-height'),
  gap: element.style.getPropertyValue('--ytr-sticky-gap'),
})

const mount = () =>
  stickyPlayer.mount({ signal: controller.signal, route: 'watch' })

async function mountEnabled() {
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

function leaveTheater() {
  $('ytd-watch-flexy').removeAttribute('theater')
  $('#player-container-inner').append($('#player-container'))
}

function freshWatchPage() {
  const template = document.createElement('template')
  template.innerHTML = FIXTURE
  return template.content.querySelector('ytd-watch-flexy')!
}

beforeEach(() => {
  observers = []
  reducedMotion = false
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () => ({ matches: reducedMotion }) as MediaQueryList,
  )
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
    PLAYER_HEIGHT,
  )
  history.replaceState({}, '', '/watch?v=jNQXAC9IVRw')
  document.body.innerHTML = FIXTURE
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const fakeTimeouts = () =>
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

describe('sticky on scroll', () => {
  it('leaves the player alone while the preference is off', () => {
    mount()

    expect(watching()).toEqual([])
    expect(slot()).toBeNull()
  })

  it('adds no button to the player controls and ignores the s key', async () => {
    const controls = $('.ytp-right-controls').innerHTML
    await mountEnabled()

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true }),
    )

    expect($('.ytp-right-controls').innerHTML).toBe(controls)
    expect(marks()).toEqual([])
  })

  it('reports not ready without a player', () => {
    $('#movie_player').remove()

    expect(mount()).toBe(false)
  })

  it('watches the original top of the player under the masthead', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(64)
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<ytd-masthead id="masthead"></ytd-masthead>',
    )

    await mountEnabled()

    expect(watching()[0]!.options.rootMargin).toBe('-64px 0px 0px 0px')
    expect(slot().nextElementSibling).toBe($('ytd-watch-flexy #player'))
  })

  it('shrinks to the compact height as the top scrolls away, keeping the flow height', async () => {
    await mountEnabled()

    scrollDown()

    expect(marks()).toEqual(NORMAL_MARKS)
    expect(box($('#player'))).toEqual({ height: '262px', gap: '298px' })
  })

  it('ignores a slot that is below the viewport', async () => {
    await mountEnabled()

    watching()[0]!.emit({
      isIntersecting: false,
      boundingClientRect: { top: 900 },
    })

    expect(marks()).toEqual([])
  })

  it('grows back before releasing the player at the top', async () => {
    await mountEnabled()
    const before = $('ytd-watch-flexy').innerHTML
    scrollDown()
    fakeTimeouts()

    scrollToTop()
    expect(marks()).toEqual(NORMAL_MARKS)
    expect(box($('#player'))).toEqual({ height: '560px', gap: '0px' })

    vi.advanceTimersByTime(300)
    expect(marks()).toEqual([])
    expect($('ytd-watch-flexy').innerHTML).toBe(before)
  })

  it('shrinks again when the page scrolls down during the grow', async () => {
    await mountEnabled()
    scrollDown()
    fakeTimeouts()

    scrollToTop()
    scrollDown()
    vi.advanceTimersByTime(300)

    expect(marks()).toEqual(NORMAL_MARKS)
    expect(box($('#player')).height).toBe('262px')
  })

  it('releases at once with reduced motion', async () => {
    reducedMotion = true
    await mountEnabled()
    scrollDown()

    scrollToTop()

    expect(marks()).toEqual([])
  })

  it('changes nothing when a part of the player is missing, and pins once it arrives', async () => {
    await mountEnabled()
    const video = $('video')
    const parent = video.parentElement!
    video.remove()

    scrollDown()
    expect(marks()).toEqual([])

    parent.append(video)
    await vi.waitFor(() => expect(marks()).toEqual(NORMAL_MARKS), WAIT)
  })

  it('gives the Theater player the height of the Normal column', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    Object.defineProperties($('video'), {
      videoWidth: { value: 1600 },
      videoHeight: { value: 900 },
    })
    enterTheater()
    await mountEnabled()

    scrollDown()

    expect(marks()).toEqual(THEATER_MARKS)
    expect(box($('#full-bleed-container'))).toEqual({
      height: '450px',
      gap: '110px',
    })
  })

  it('keeps the natural height in a narrow layout without Theater', async () => {
    $('ytd-watch-flexy').setAttribute('full-bleed-player', '')
    $('#player-full-bleed-container').append($('#player-container'))
    await mountEnabled()

    scrollDown()

    expect(marks()).toEqual(THEATER_MARKS)
    expect(box($('#full-bleed-container'))).toEqual({
      height: `${PLAYER_HEIGHT}px`,
      gap: '0px',
    })
  })

  it('moves between the Normal and Theater boxes while pinned', async () => {
    await mountEnabled()
    scrollDown()

    enterTheater()
    await vi.waitFor(
      () => expect(slot().nextElementSibling).toBe($('#full-bleed-container')),
      WAIT,
    )
    scrollDown()
    expect(marks()).toEqual(THEATER_MARKS)

    leaveTheater()
    await vi.waitFor(
      () => expect(slot().nextElementSibling).toBe($('#player')),
      WAIT,
    )
    scrollDown()
    expect(marks()).toEqual(NORMAL_MARKS)
  })

  it('asks YouTube to resize the video again only after a resize while pinned', async () => {
    reducedMotion = true
    await mountEnabled()
    const resized = vi.fn()
    window.addEventListener('resize', resized, { signal: controller.signal })
    scrollDown()
    scrollToTop()
    expect(resized).not.toHaveBeenCalled()

    scrollDown()
    window.dispatchEvent(new Event('resize'))
    scrollToTop()

    expect(resized).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['fullscreen', 'ytd-watch-flexy', 'fullscreen'],
    ['the miniplayer', 'ytd-app', 'miniplayer-is-active'],
  ])(
    'suspends in %s and reevaluates afterwards',
    async (_name, target, attribute) => {
      await mountEnabled()
      scrollDown()

      $(target).setAttribute(attribute, '')
      await vi.waitFor(() => expect(watching()).toEqual([]), WAIT)
      expect(marks()).toEqual([])

      $(target).removeAttribute(attribute)
      await vi.waitFor(() => expect(watching()).toHaveLength(1), WAIT)
      scrollDown()
      expect(marks()).toEqual(NORMAL_MARKS)
    },
  )

  it('releases and observes afresh on the next video', async () => {
    await mountEnabled()
    scrollDown()

    navigate('/watch?v=second')

    expect(marks()).toEqual([])
    expect(watching()).toHaveLength(1)
    expect(document.querySelectorAll('[data-ytr-sticky-slot]')).toHaveLength(1)
  })

  it('moves to the new player after YouTube replaces the page', async () => {
    await mountEnabled()
    scrollDown()
    const stale = $('ytd-watch-flexy')

    stale.replaceWith(freshWatchPage())
    mount()
    scrollDown()

    expect(stale.querySelectorAll('[data-ytr-sticky]')).toHaveLength(0)
    expect(marks()).toEqual(NORMAL_MARKS)
  })

  it('follows a replaced video element', async () => {
    await mountEnabled()
    scrollDown()
    const stale = $('video')
    stale.replaceWith(stale.cloneNode())
    $('video').removeAttribute('data-ytr-sticky')

    mount()

    expect(stale.hasAttribute('data-ytr-sticky')).toBe(false)
    expect(marks()).toEqual(NORMAL_MARKS)
  })

  it('releases, stops observing and removes its rows outside the watch page', async () => {
    await mountEnabled()
    scrollDown()

    navigate('/')

    expect(marks()).toEqual([])
    expect(watching()).toEqual([])
    expect(slot()).toBeNull()
  })

  it('is mounted once and restores the page on abort', async () => {
    const before = document.body.innerHTML
    await mountEnabled()
    mount()
    scrollDown()
    expect(watching()).toHaveLength(1)

    controller.abort()

    expect(watching()).toEqual([])
    expect(document.body.innerHTML).toBe(before)
  })

  it.each([
    ['Normal', () => {}, '#cinematics'],
    ['Theater', enterTheater, '#full-bleed-container #cinematics'],
  ])(
    'hides the ambient glow while pinned in %s',
    async (_name, prepare, glow) => {
      const style = document.createElement('style')
      style.textContent = STYLES
      document.head.append(style)
      prepare()
      if (!document.querySelector(glow)) {
        $('#cinematics-full-bleed-container').append($('#cinematics'))
      }
      await mountEnabled()

      scrollDown()
      expect(getComputedStyle($(glow)).visibility).toBe('hidden')
      style.remove()
    },
  )
})
