import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import stickyPlayer, {
  enterStickyPlayer,
  exitStickyPlayer,
  isStickyPlayerOn,
} from '../../src/features/sticky-player'
import { icons } from '../../src/utils/assets'

const FIXTURE = readFileSync(
  'tests/fixtures/watch/2026-11-29-player.html',
  'utf8',
)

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
    new KeyboardEvent('keydown', { key: 's', bubbles: true, ...init }),
  )
}

/** Theater moves the player out of #player; YouTube answers a click later. */
function fakeTheaterMode() {
  const watchPage = $('ytd-watch-flexy')
  const container = $('#player-container')
  const home = $('#player-container-inner')
  const fullBleed = document.createElement('div')
  fullBleed.id = 'full-bleed-container'
  watchPage.prepend(fullBleed)

  const turnOn = () => {
    watchPage.setAttribute('theater', '')
    fullBleed.append(container)
  }
  const turnOff = () => {
    watchPage.removeAttribute('theater')
    queueMicrotask(() => home.append(container))
  }
  $('.ytp-size-button').addEventListener('click', () => {
    queueMicrotask(() =>
      watchPage.hasAttribute('theater') ? turnOff() : turnOn(),
    )
  })
  return { turnOn }
}

async function observersToRun() {
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(document.body, { attributes: true })
  document.body.toggleAttribute('data-sentinel')
  await vi.waitFor(() => expect(notified).toBe(true))
  sentinel.disconnect()
  document.body.removeAttribute('data-sentinel')
}

beforeEach(() => {
  history.replaceState({}, '', '/watch?v=jNQXAC9IVRw')
  document.body.innerHTML = FIXTURE
  controller = new AbortController()
})

afterEach(() => {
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

    await vi.waitFor(() => expect(buttons()).toHaveLength(1))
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

  it('leaves Theater mode before turning on', async () => {
    fakeTheaterMode().turnOn()
    mount()

    button().click()

    await vi.waitFor(() => expect(marks()).toEqual(STICKY_MARKS))
    expect($('ytd-watch-flexy').hasAttribute('theater')).toBe(false)
    expect(button().getAttribute('aria-pressed')).toBe('true')
  })

  it('can be cancelled while Theater mode is still closing', async () => {
    fakeTheaterMode().turnOn()
    mount()

    press()
    press()
    await vi.waitFor(() =>
      expect($('#player').contains($('#player-container'))).toBe(true),
    )
    await observersToRun()

    expect(marks()).toEqual([])
  })

  it.each(['theater', 'fullscreen'])(
    'turns off when YouTube switches to %s, even for moved elements',
    async (layout) => {
      mount()
      button().click()
      const container = $('#player-container')

      document.body.append(container)
      $('ytd-watch-flexy').setAttribute(layout, '')

      await vi.waitFor(() => expect(marks()).toEqual([]))
      expect(button().getAttribute('aria-pressed')).toBe('false')
    },
  )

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

describe('sticky player shortcut', () => {
  it('toggles on the watch page', () => {
    mount()

    press()
    expect(marks()).toEqual(STICKY_MARKS)
    press()
    expect(marks()).toEqual([])
  })

  it.each(['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'repeat'])(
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
