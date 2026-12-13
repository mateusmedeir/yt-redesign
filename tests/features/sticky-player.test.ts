import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import stickyPlayer, {
  enterStickyPlayer,
  exitStickyPlayer,
  isStickyPlayerOn,
} from '../../src/features/sticky-player'
import { icons } from '../../src/utils/assets'
import { readFixture } from '../page'
import { WAIT } from '../wait'

const FIXTURE = readFixture('watch/2026-12-13-player.html')

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E & HTMLElement>(selector)!
const $$ = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))

const button = () => $<HTMLButtonElement>('[data-ytr-sticky-player]')
const buttons = () => $$('[data-ytr-sticky-player]')
const marks = () =>
  $$('[data-ytr-sticky]').map(
    (element) => `${element.dataset.ytrSticky}:${element.id || element.tagName}`,
  )

const THEATER_MARKS = [
  'theater-wrapper:full-bleed-container',
  'theater-player:movie_player',
  'theater-video:VIDEO',
]

const STICKY_MARKS = [
  'wrapper:primary-inner',
  'player:player',
  'container-inner:player-container-inner',
  'container:player-container',
  'video:VIDEO',
]

let controller: AbortController

const mount = () =>
  stickyPlayer.mount({ signal: controller.signal, route: 'watch' })

function press(
  init: KeyboardEventInit = {},
  target: EventTarget = document.body,
) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 's',
      code: 'KeyS',
      bubbles: true,
      ...init,
    }),
  )
}

function fakeTheaterMode() {
  const watchPage = $('ytd-watch-flexy')
  const container = $('#player-container')
  const home = $('#player-container-inner')
  const fullBleed = $('#player-full-bleed-container')

  const turnOn = () => {
    watchPage.setAttribute('theater', '')
    fullBleed.append(container)
  }
  const turnOff = () => {
    watchPage.removeAttribute('theater')
    home.append(container)
  }
  return { turnOn, turnOff }
}

async function observersToRun() {
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(document.body, { attributes: true })
  document.body.toggleAttribute('data-sentinel')
  await vi.waitFor(() => expect(notified).toBe(true), WAIT)
  sentinel.disconnect()
  document.body.removeAttribute('data-sentinel')
}

beforeEach(() => {
  history.replaceState({}, '', '/watch?v=jNQXAC9IVRw')
  document.body.innerHTML = FIXTURE
  controller = new AbortController()
})

afterEach(() => {
  vi.useRealTimers()
  controller.abort()
  exitStickyPlayer()
})

describe('sticky player button', () => {
  it('sits immediately before the Theater button, not at the end of the controls', () => {
    expect(mount()).toBe(true)

    expect(button().parentElement).toBe($('.ytp-right-controls-right'))
    expect(button().nextElementSibling).toBe($('.ytp-size-button'))
    expect(button().type).toBe('button')
    expect(button().getAttribute('aria-pressed')).toBe('false')
    expect(button().querySelector('img')!.src).toBe(icons.stickyPlayer())
  })

  it('falls back to before the Fullscreen button without a Theater button', () => {
    $('.ytp-size-button').remove()
    mount()

    expect(button().nextElementSibling).toBe($('.ytp-fullscreen-button'))
  })

  it('inserts nothing without the right controls', () => {
    $('.ytp-right-controls').remove()

    expect(mount()).toBe(true)
    expect(buttons()).toEqual([])
  })

  it('reports not ready without a player', () => {
    $('#movie_player').remove()

    expect(mount()).toBe(false)
    expect(buttons()).toEqual([])
  })

  it('inserts the button once the controls are rendered', async () => {
    const controls = $('.ytp-right-controls')
    const chrome = controls.parentElement!
    controls.remove()
    mount()

    chrome.append(controls)

    await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
  })

  it('stops waiting for the controls after an abort', async () => {
    const controls = $('.ytp-right-controls')
    const chrome = controls.parentElement!
    controls.remove()
    mount()

    controller.abort()
    chrome.append(controls)
    await observersToRun()

    expect(buttons()).toEqual([])
  })

  it('stays single and toggles once per action when mounted twice', () => {
    mount()
    mount()

    expect(buttons()).toHaveLength(1)
    button().click()
    expect(isStickyPlayerOn()).toBe(true)
    press()
    expect(isStickyPlayerOn()).toBe(false)
  })
})

describe('sticky player state', () => {
  it('marks the player elements on click and reverts them on the next one', () => {
    mount()
    const before = document.body.innerHTML

    button().click()
    expect(marks()).toEqual(STICKY_MARKS)
    expect(button().getAttribute('aria-pressed')).toBe('true')

    button().click()
    expect(document.body.innerHTML).toBe(before)
  })

  it('changes nothing when a part of the player is missing', () => {
    $('video').remove()
    mount()
    const before = document.body.innerHTML

    button().click()

    expect(document.body.innerHTML).toBe(before)
    expect(isStickyPlayerOn()).toBe(false)
  })

  it('pins the Theater player without leaving Theater', () => {
    fakeTheaterMode().turnOn()
    const theaterClicks = vi.fn()
    $('.ytp-size-button').addEventListener('click', theaterClicks)
    mount()
    const before = document.body.innerHTML

    button().click()

    expect(marks()).toEqual(THEATER_MARKS)
    expect($('ytd-watch-flexy').hasAttribute('theater')).toBe(true)
    expect(theaterClicks).not.toHaveBeenCalled()
    expect(button().getAttribute('aria-pressed')).toBe('true')

    button().click()
    expect(document.body.innerHTML).toBe(before)
  })

  it('pins once YouTube has moved the player into the Theater box', async () => {
    const theater = fakeTheaterMode()
    $('ytd-watch-flexy').setAttribute('theater', '')
    mount()

    press()
    expect(marks()).toEqual([])
    theater.turnOn()

    await vi.waitFor(() => expect(marks()).toEqual(THEATER_MARKS), WAIT)
  })

  it('gives up when the Theater player never arrives', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    $('ytd-watch-flexy').setAttribute('theater', '')
    mount()

    press()
    expect(isStickyPlayerOn()).toBe(true)
    vi.advanceTimersByTime(2000)

    expect(isStickyPlayerOn()).toBe(false)
    expect(marks()).toEqual([])
  })

  it('does not turn on later when fullscreen interrupts the wait for Theater', async () => {
    const theater = fakeTheaterMode()
    $('ytd-watch-flexy').setAttribute('theater', '')
    mount()

    press()
    $('ytd-watch-flexy').setAttribute('fullscreen', '')
    await vi.waitFor(() => expect(isStickyPlayerOn()).toBe(false), WAIT)
    $('ytd-watch-flexy').removeAttribute('fullscreen')
    theater.turnOn()
    await observersToRun()

    expect(marks()).toEqual([])
  })

  it('swaps the variant when Theater is switched on and off while sticky', async () => {
    const theater = fakeTheaterMode()
    mount()
    button().click()
    const resized = vi.fn()
    window.addEventListener('resize', resized, { signal: controller.signal })

    theater.turnOn()
    await vi.waitFor(() => expect(marks()).toEqual(THEATER_MARKS), WAIT)
    theater.turnOff()
    await vi.waitFor(() => expect(marks()).toEqual(STICKY_MARKS), WAIT)
    expect(button().getAttribute('aria-pressed')).toBe('true')
    expect(resized).toHaveBeenCalledTimes(2)
  })

  it('turns off when YouTube switches to fullscreen, even for moved elements', async () => {
    mount()
    button().click()
    const container = $('#player-container')

    document.body.append(container)
    $('ytd-watch-flexy').setAttribute('fullscreen', '')

    await vi.waitFor(() => expect(marks()).toEqual([]), WAIT)
    expect(button().getAttribute('aria-pressed')).toBe('false')
  })

  it('does not turn on in fullscreen', () => {
    $('ytd-watch-flexy').setAttribute('fullscreen', '')
    mount()

    enterStickyPlayer()

    expect(marks()).toEqual([])
  })

  it.each([
    ['/', []],
    ['/watch?v=second', STICKY_MARKS],
  ])('after navigating to %s leaves the marks %j', (path, expected) => {
    mount()
    button().click()

    history.pushState({}, '', path)
    document.dispatchEvent(new Event('yt-navigate-finish'))

    expect(marks()).toEqual(expected)
  })
})

function navigate(path: string) {
  history.pushState({}, '', path)
  document.dispatchEvent(new Event('yt-navigate-finish'))
}

function restampPlayer(prepare: (fresh: Element) => void = () => {}) {
  const template = document.createElement('template')
  template.innerHTML = FIXTURE
  const fresh = template.content.querySelector('ytd-watch-flexy')!
  prepare(fresh)
  const stale = $('ytd-watch-flexy')
  stale.replaceWith(fresh)
  return { stale, fresh }
}

const markedIn = (root: Element) =>
  root.querySelectorAll('[data-ytr-sticky]').length

const pressedStates = () =>
  buttons().map((element) => element.getAttribute('aria-pressed'))

describe('sticky player on a restamped watch page', () => {
  it.each([
    ['the router mounts again', () => void mount()],
    [
      'the navigation finishes after the mount',
      () => void document.dispatchEvent(new Event('yt-navigate-finish')),
    ],
  ])('moves to the new player when %s', async (_title, revalidate) => {
    mount()
    button().click()
    history.pushState({}, '', '/watch?v=second')

    const { stale, fresh } = restampPlayer()
    revalidate()

    expect(markedIn(stale)).toBe(0)
    expect(marks()).toEqual(STICKY_MARKS)
    expect(isStickyPlayerOn()).toBe(true)

    fresh.setAttribute('fullscreen', '')
    await vi.waitFor(() => expect(marks()).toEqual([]), WAIT)
  })

  it('shows one pressed button on the new player, which turns it off in one click', () => {
    mount()
    button().click()
    history.pushState({}, '', '/watch?v=second')
    restampPlayer()

    mount()

    expect(pressedStates()).toEqual(['true'])
    button().click()
    expect(marks()).toEqual([])
    expect(pressedStates()).toEqual(['false'])
  })

  it('moves to the Theater variant when the new player is in Theater', () => {
    mount()
    button().click()
    history.pushState({}, '', '/watch?v=second')

    const { stale } = restampPlayer((fresh) => {
      fresh.setAttribute('theater', '')
      fresh
        .querySelector('#player-full-bleed-container')!
        .append(fresh.querySelector('#player-container')!)
    })
    mount()

    expect(markedIn(stale)).toBe(0)
    expect(marks()).toEqual(THEATER_MARKS)
    expect(pressedStates()).toEqual(['true'])
  })

  it('waits for the video of the new player instead of dropping sticky', async () => {
    mount()
    button().click()
    history.pushState({}, '', '/watch?v=second')
    let video: Element
    let videoParent: Element

    const { stale } = restampPlayer((fresh) => {
      video = fresh.querySelector('video')!
      videoParent = video.parentElement!
      video.remove()
    })
    mount()

    expect(markedIn(stale)).toBe(0)
    expect(marks()).toEqual([])
    expect(pressedStates()).toEqual(['false'])

    videoParent!.append(video!)
    await vi.waitFor(() => expect(marks()).toEqual(STICKY_MARKS), WAIT)
    expect(pressedStates()).toEqual(['true'])
  })

  it('keeps sticky wanted while a part of the same player is briefly missing', async () => {
    mount()
    button().click()
    const video = $('video')
    const videoParent = video.parentElement!

    video.remove()
    navigate('/watch?v=second')
    expect(marks()).toEqual([])
    expect(isStickyPlayerOn()).toBe(true)

    videoParent.append(video)
    await vi.waitFor(() => expect(marks()).toEqual(STICKY_MARKS), WAIT)
    expect(pressedStates()).toEqual(['true'])
  })

  it('follows a replaced video element', () => {
    mount()
    button().click()
    const stale = $('video')

    stale.replaceWith(stale.cloneNode())
    $('video').removeAttribute('data-ytr-sticky')
    mount()

    expect(stale.hasAttribute('data-ytr-sticky')).toBe(false)
    expect(marks()).toEqual(STICKY_MARKS)
  })

  it('drops a pending Theater pin that belongs to the old player', async () => {
    $('ytd-watch-flexy').setAttribute('theater', '')
    mount()
    press()

    restampPlayer()
    mount()
    await observersToRun()

    expect(isStickyPlayerOn()).toBe(false)
    expect(marks()).toEqual([])
  })
})

describe('sticky player when only the controls are replaced', () => {
  const controlsGroup = () => $('.ytp-right-controls')

  function freshControls() {
    const fresh = controlsGroup().cloneNode(true) as HTMLElement
    fresh.querySelector('[data-ytr-sticky-player]')?.remove()
    return fresh
  }

  function expectOnePressedButtonAndCurrentMarks() {
    expect(pressedStates()).toEqual(['true'])
    expect(button().nextElementSibling).toBe($('.ytp-size-button'))
    expect(marks()).toEqual(STICKY_MARKS)
    button().click()
    expect(marks()).toEqual([])
  }

  it('keeps one pressed button when they are swapped after the mount and the navigation then finishes', () => {
    mount()
    history.pushState({}, '', '/watch?v=second')
    mount()
    button().click()

    controlsGroup().replaceWith(freshControls())
    document.dispatchEvent(new Event('yt-navigate-finish'))

    expectOnePressedButtonAndCurrentMarks()
  })

  it('places the button when the new controls arrive after the navigation finished', async () => {
    mount()
    button().click()
    const fresh = freshControls()
    const chrome = controlsGroup().parentElement!
    controlsGroup().remove()
    document.dispatchEvent(new Event('yt-navigate-finish'))

    chrome.append(fresh)

    await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
    expectOnePressedButtonAndCurrentMarks()
  })

  it.each([
    ['the controls group', '.ytp-right-controls'],
    ['a parent of the controls', '.ytp-chrome-bottom'],
  ])(
    'restores the button when %s is replaced while waiting for Theater',
    async (_title, selector) => {
      const theater = $('.ytp-size-button')
      theater.remove()
      mount()
      button().click()
      const stale = $(selector)
      const fresh = stale.cloneNode(true) as HTMLElement
      fresh.querySelector('[data-ytr-sticky-player]')!.remove()

      stale.replaceWith(fresh)

      await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
      $('.ytp-fullscreen-button').before(theater)
      await vi.waitFor(() =>
        expect(button().nextElementSibling).toBe(theater),
      WAIT,
    )
      expectOnePressedButtonAndCurrentMarks()
    },
  )

  it('catches a Theater button added after an empty controls group replaced another', async () => {
    const theater = $('.ytp-size-button')
    const empty = controlsGroup().cloneNode(false) as HTMLElement
    controlsGroup().replaceWith(empty)
    mount()
    const replacement = empty.cloneNode(false) as HTMLElement

    empty.replaceWith(replacement)
    await observersToRun()
    replacement.append(theater)

    await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
    expect(button().nextElementSibling).toBe(theater)
  })

  it('still promotes the button after controls that were rendered late', async () => {
    const controls = controlsGroup()
    const chrome = controls.parentElement!
    const theater = $('.ytp-size-button')
    theater.remove()
    controls.remove()
    mount()

    chrome.append(controls)
    await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
    $('.ytp-fullscreen-button').before(theater)

    await vi.waitFor(
      () => expect(button().nextElementSibling).toBe(theater),
      WAIT,
    )
  })
})

describe('sticky player button placement', () => {
  function removeTheaterButton() {
    const theater = $('.ytp-size-button')
    theater.remove()
    return theater
  }

  it('moves before Theater when Theater is rendered after the fallback', async () => {
    const theater = removeTheaterButton()
    mount()
    const placed = button()

    placed.before(theater)

    await vi.waitFor(
      () => expect(placed.nextElementSibling).toBe(theater),
      WAIT,
    )
    expect(buttons()).toEqual([placed])
  })

  it('moves the same button to the Theater group instead of adding one', () => {
    const theater = removeTheaterButton()
    mount()
    const placed = button()
    const otherGroup = document.createElement('div')
    $('.ytp-right-controls').append(otherGroup)
    otherGroup.append(theater)

    mount()

    expect(buttons()).toEqual([placed])
    expect(placed.nextElementSibling).toBe(theater)
    placed.click()
    expect(marks()).toEqual(STICKY_MARKS)
  })

  it('ignores the controls of another player', async () => {
    const controls = $('.ytp-right-controls')
    const chrome = controls.parentElement!
    controls.remove()
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div class="html5-video-player"><button class="ytp-size-button"></button></div>',
    )

    mount()
    expect(buttons()).toEqual([])

    chrome.append(controls)
    await vi.waitFor(() => expect(buttons()).toHaveLength(1), WAIT)
    expect($('#movie_player').contains(button())).toBe(true)
  })

  it('stops waiting for the controls after leaving the watch page', async () => {
    const controls = $('.ytp-right-controls')
    const chrome = controls.parentElement!
    controls.remove()
    mount()

    navigate('/')
    chrome.append(controls)
    await observersToRun()

    expect(buttons()).toEqual([])
  })
})

describe('sticky player shortcut', () => {
  it('toggles on the watch page', () => {
    mount()

    press()
    expect(marks()).toEqual(STICKY_MARKS)
    press()
    expect(marks()).toEqual([])
  })

  it.each([
    ['Caps Lock', { key: 'S' }],
    ['a Cyrillic layout', { key: 'ы' }],
  ])('toggles with %s, since it matches the physical key', (_title, init) => {
    mount()

    press(init)

    expect(marks()).toEqual(STICKY_MARKS)
  })

  it('ignores another physical key that types an s', () => {
    mount()

    press({ key: 's', code: 'Semicolon' })

    expect(marks()).toEqual([])
  })

  it.each(['ctrlKey', 'metaKey', 'altKey', 'shiftKey', 'isComposing', 'repeat'])(
    'is ignored with %s',
    (flag) => {
      mount()

      press({ [flag]: true })

      expect(marks()).toEqual([])
    },
  )

  it.each([
    '<input>',
    '<textarea></textarea>',
    '<select></select>',
    '<div contenteditable="true"></div>',
  ])('is ignored when typed in %s', (html) => {
    mount()
    document.body.insertAdjacentHTML('beforeend', html)

    press({}, document.body.lastElementChild!)

    expect(marks()).toEqual([])
  })

  it('is ignored outside the watch page', () => {
    mount()
    history.pushState({}, '', '/results?search_query=a')

    press()

    expect(marks()).toEqual([])
  })

  it('does not throw without #player', () => {
    mount()
    $('#player').remove()

    expect(() => press()).not.toThrow()
    expect(isStickyPlayerOn()).toBe(false)
  })

  it('is not registered before the feature mounts', () => {
    press()

    expect(marks()).toEqual([])
  })
})

describe('sticky player abort', () => {
  it('removes the button, reverts the player and unbinds the shortcut', () => {
    const before = document.body.innerHTML
    mount()
    button().click()

    controller.abort()
    press()

    expect(document.body.innerHTML).toBe(before)
    expect(isStickyPlayerOn()).toBe(false)
  })

  it('does not mount with an aborted signal', () => {
    controller.abort()

    expect(mount()).toBe(false)
    expect(buttons()).toEqual([])
  })
})
