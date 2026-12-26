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

const MASTHEAD = 56
const SLOT_TOP = 80
const COMPACT_AT = SLOT_TOP - MASTHEAD + PLAYER_HEIGHT - 262

let controller: AbortController
let scrollY = 0
let frames: FrameRequestCallback[] = []

function nextFrame() {
  frames.splice(0).forEach((frame) => frame(0))
}

function scrollTo(y: number) {
  scrollY = y
  window.dispatchEvent(new Event('scroll'))
  nextFrame()
}

const scrollDown = () => scrollTo(COMPACT_AT + 100)
const scrollToTop = () => scrollTo(0)

const box = (element: HTMLElement) => ({
  height: element.style.getPropertyValue('--ytr-sticky-box-height'),
  gap: (element.nextElementSibling as HTMLElement).style.height,
})

const mount = () =>
  stickyPlayer.mount({ signal: controller.signal, route: 'watch' })

async function mountEnabled() {
  await fakeBrowser.storage.local.set({ autoStickyPlayer: true })
  mount()
  await vi.waitFor(() => expect(slot()).not.toBeNull(), WAIT)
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
  scrollY = 0
  frames = []
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => void frames.splice(0))
  const rect = HTMLElement.prototype.getBoundingClientRect
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      return this.hasAttribute('data-ytr-sticky-slot')
        ? ({ top: SLOT_TOP - scrollY } as DOMRect)
        : rect.call(this)
    },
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
  vi.unstubAllGlobals()
})

describe('sticky on scroll', () => {
  it('leaves the player alone while the preference is off', () => {
    mount()
    window.dispatchEvent(new Event('scroll'))

    expect(frames).toEqual([])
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

  it('asks YouTube to resize the video again when it resized the video while pinned', async () => {
    await mountEnabled()
    enterTheater()
    await vi.waitFor(
      () => expect(slot().nextElementSibling).toBe($('#full-bleed-container')),
      WAIT,
    )
    $('video').style.cssText = 'width: 1300px; height: 731px;'
    const resized = vi.fn()
    window.addEventListener('resize', resized, { signal: controller.signal })
    scrollDown()
    $('video').style.cssText = 'width: 466px; height: 262px;'
    scrollToTop()

    expect(resized).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['smaller than the player in both dimensions', 466, 262, 1],
    ['filling the player width', 1440, 600, 0],
    ['filling the player height', 411, 731, 0],
  ])(
    'with a video %s, unpinning asks for the expected resizes',
    async (_name, width, height, calls) => {
      await mountEnabled()
      enterTheater()
      await vi.waitFor(
        () =>
          expect(slot().nextElementSibling).toBe($('#full-bleed-container')),
        WAIT,
      )
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
        1440,
      )
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
        731,
      )
      $('video').style.cssText = `width: ${width}px; height: ${height}px;`
      const resized = vi.fn()
      window.addEventListener('resize', resized, { signal: controller.signal })
      scrollDown()
      scrollToTop()

      expect(resized).toHaveBeenCalledTimes(calls)
    },
  )

  it.each([
    [0, null],
    [24, null],
    [25, { height: '559px', gap: '1px' }],
    [124, { height: '460px', gap: '100px' }],
    [COMPACT_AT, { height: '262px', gap: '298px' }],
    [2000, { height: '262px', gap: '298px' }],
  ])('at scroll position %i sizes the player to %j', async (y, expected) => {
    await mountEnabled()

    scrollTo(y)

    expect(marks()).toEqual(expected ? NORMAL_MARKS : [])
    if (expected) expect(box($('#player'))).toEqual(expected)
  })

  it('reserves the lost height without touching the margin of the player', async () => {
    await mountEnabled()

    scrollTo(124)

    const spacer = $('#player').nextElementSibling!
    expect(spacer.hasAttribute('data-ytr-sticky-spacer')).toBe(true)
    expect($('#player').style.marginBottom).toBe('')
  })

  it('grows with the scroll on the way up and releases at the top', async () => {
    await mountEnabled()
    const before = $('ytd-watch-flexy').innerHTML
    scrollDown()

    scrollTo(124)
    expect(box($('#player'))).toEqual({ height: '460px', gap: '100px' })

    scrollToTop()
    expect(marks()).toEqual([])
    expect($('ytd-watch-flexy').innerHTML).toBe(before)
  })

  it('pins at once on a page that is already scrolled', async () => {
    scrollY = 124

    await mountEnabled()

    expect(box($('#player'))).toEqual({ height: '460px', gap: '100px' })
  })

  it('measures under the masthead', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(64)
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<ytd-masthead id="masthead"></ytd-masthead>',
    )
    await mountEnabled()

    scrollTo(SLOT_TOP - 64)
    expect(marks()).toEqual([])
    scrollTo(SLOT_TOP - 63)
    expect(marks()).toEqual(NORMAL_MARKS)
  })

  it('updates once per frame however many scroll events arrive', async () => {
    await mountEnabled()

    scrollY = 124
    window.dispatchEvent(new Event('scroll'))
    scrollY = 224
    window.dispatchEvent(new Event('scroll'))

    expect(frames).toHaveLength(1)
    nextFrame()
    expect(box($('#player')).height).toBe('360px')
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

  it.each([
    [124, { height: '460px', gap: '100px' }],
    [2000, { height: '262px', gap: '298px' }],
  ])(
    'at scroll position %i sizes the Theater player like the Normal one',
    async (y, expected) => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1332)
      enterTheater()
      await mountEnabled()

      scrollTo(y)

      expect(marks()).toEqual(THEATER_MARKS)
      expect(box($('#full-bleed-container'))).toEqual(expected)
    },
  )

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
      await vi.waitFor(() => expect(slot()).toBeNull(), WAIT)
      expect(marks()).toEqual([])

      $(target).removeAttribute(attribute)
      await vi.waitFor(() => expect(slot()).not.toBeNull(), WAIT)
      scrollDown()
      expect(marks()).toEqual(NORMAL_MARKS)
    },
  )

  it('starts over on the next video', async () => {
    await mountEnabled()
    scrollDown()
    scrollY = 0

    navigate('/watch?v=second')

    expect(marks()).toEqual([])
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

  it('releases the player and stops observing outside the watch page', async () => {
    await mountEnabled()
    scrollDown()

    navigate('/')

    expect(marks()).toEqual([])
    expect(slot()).toBeNull()
  })

  it('is mounted once and restores the page on abort', async () => {
    const before = document.body.innerHTML
    await mountEnabled()
    mount()
    scrollDown()
    expect(document.querySelectorAll('[data-ytr-sticky-slot]')).toHaveLength(1)

    controller.abort()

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
