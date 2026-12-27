import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import playerSettingsMenu from '../../src/features/player-settings-menu'
import stickyPlayer from '../../src/features/sticky-player'
import { $, readFixture } from '../page'
import { flushMutations, WAIT } from '../wait'

const fixture = (locale: string) =>
  readFixture(`watch/2026-12-13-settings-menu-${locale}.html`)

const menu = () => $('.ytp-settings-menu')
const list = () => $('.ytp-panel-menu')
const more = () => $('[data-ytr-settings-more]')
const back = () => $('[data-ytr-settings-back]')
const sticky = () => $('[data-ytr-auto-sticky]')

const iconPrefix = (row: Element) =>
  row.querySelector('path')?.getAttribute('d')?.slice(0, 8)

const visibleRows = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.ytp-menuitem'))
    .filter((row) => !row.hidden)
    .sort((a, b) => Number(a.style.order) - Number(b.style.order))
const visibleNames = () =>
  visibleRows().map((row) => iconPrefix(row) ?? row.getAttribute('aria-label')!)

const MAIN_VIEW = [
  'More options',
  'M12.33 1',
  'M21.20 3',
  'M12 1c1.',
  'M9 3C8.1',
]
const MORE_VIEW = [
  'Back',
  'M19.4 .2',
  'M9.65 6.',
  'Sticky on scroll',
  'M12 .99C',
  'M12 .5C1',
  'M11.48 2',
]

let controller: AbortController

const context = () => ({
  signal: controller.signal,
  route: 'watch' as const,
})
const mount = () => {
  stickyPlayer.mount(context())
  playerSettingsMenu.mount(context())
}

function press(target: Element, key: string, type = 'keydown') {
  const event = new KeyboardEvent(type, {
    key,
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(event)
  return event
}

const stored = async () =>
  (await fakeBrowser.storage.local.get('autoStickyPlayer'))['autoStickyPlayer']

beforeEach(() => {
  history.replaceState({}, '', '/watch?v=0e3GPea1Tyg')
  document.body.innerHTML = fixture('en')
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
  document.documentElement.removeAttribute('lang')
})

describe('player settings menu', () => {
  it.each(['en', 'pt'])(
    'shows the four main items under More options in %s',
    (locale) => {
      document.body.innerHTML = fixture(locale)

      mount()

      expect(visibleNames()).toEqual(MAIN_VIEW)
      expect(sticky().hidden).toBe(true)
      expect(sticky().tabIndex).toBe(-1)
    },
  )

  it.each([
    ['pt-BR', ['Mais opções', 'Voltar', 'Fixar ao rolar']],
    ['de-DE', ['Weitere Optionen', 'Zurück', 'Beim Scrollen anheften']],
    ['ja-JP', ['More options', 'Back', 'Sticky on scroll']],
  ])('labels its rows for a %s page', (language, labels) => {
    document.documentElement.lang = language

    mount()

    expect(
      [more(), back(), sticky()].map((row) => row.textContent),
    ).toEqual(labels)
    expect(
      [more(), back(), sticky()].map((row) => row.getAttribute('aria-label')),
    ).toEqual(labels)
  })

  it.each([
    ['Alt', 'altKey'],
    ['Control', 'ctrlKey'],
    ['Meta', 'metaKey'],
    ['Shift', 'shiftKey'],
    ['an IME composition', 'isComposing'],
  ])('leaves keys pressed with %s to the browser', (_name, flag) => {
    mount()
    more().click()

    const events = ['ArrowLeft', 'Enter'].map((key) => {
      const event = new KeyboardEvent('keydown', {
        key,
        [flag]: true,
        bubbles: true,
        cancelable: true,
      })
      sticky().dispatchEvent(event)
      return event
    })

    expect(events.map((event) => event.defaultPrevented)).toEqual([
      false,
      false,
    ])
    expect(visibleNames()).toEqual(MORE_VIEW)
    expect(sticky().getAttribute('aria-checked')).toBe('false')
  })

  it('works without the sticky feature and takes its row when it mounts later', () => {
    playerSettingsMenu.mount(context())

    expect(visibleNames()).toEqual(MAIN_VIEW)
    expect(sticky()).toBeNull()

    stickyPlayer.mount(context())

    expect(visibleNames()).toEqual(MAIN_VIEW)
    expect(sticky().hidden).toBe(true)
  })

  it('lists the other items and Sticky on scroll under More options', () => {
    mount()

    more().click()

    expect(visibleNames()).toEqual(MORE_VIEW)
    expect(document.activeElement).toBe(back())
    back().click()
    expect(visibleNames()).toEqual(MAIN_VIEW)
    expect(document.activeElement).toBe(more())
  })

  it('keeps one of each row when mounted again and when YouTube adds an item', async () => {
    mount()
    mount()
    const added = list()
      .querySelector('[aria-haspopup="true"]:not([data-ytr-settings-more])')!
      .cloneNode(true) as HTMLElement
    added.querySelector('path')!.setAttribute('d', 'M0 0h1')
    added.removeAttribute('data-ytr-settings-group')

    list().append(added)

    await vi.waitFor(
      () => expect(added.getAttribute('data-ytr-settings-group')).toBe('more'),
      WAIT,
    )
    expect(added.hidden).toBe(true)
    for (const hook of ['more', 'back', 'divider']) {
      expect(
        document.querySelectorAll(`[data-ytr-settings-${hook}]`),
      ).toHaveLength(1)
    }
    expect(document.querySelectorAll('[data-ytr-auto-sticky]')).toHaveLength(1)
  })

  it.each(['Enter', ' ', 'ArrowRight'])(
    'opens More options with %j without reaching the player',
    (key) => {
      mount()
      const reachedPlayer = vi.fn()
      $('#movie_player').addEventListener('keydown', reachedPlayer)

      const event = press(more(), key)

      expect(visibleNames()).toEqual(MORE_VIEW)
      expect(event.defaultPrevented).toBe(true)
      expect(reachedPlayer).not.toHaveBeenCalled()
    },
  )

  it.each(['ArrowLeft', 'Backspace'])(
    'goes back from any row with %j',
    (key) => {
      mount()
      more().click()

      press(sticky(), key)

      expect(visibleNames()).toEqual(MAIN_VIEW)
    },
  )

  it('moves the focus through the visible rows in the order on screen', () => {
    mount()
    more().focus()
    const focused: string[] = []

    for (let step = 0; step < 5; step += 1) {
      press(document.activeElement!, 'ArrowDown')
      focused.push(
        iconPrefix(document.activeElement!) ??
          document.activeElement!.getAttribute('aria-label')!,
      )
    }

    expect(focused).toEqual([
      'M12.33 1',
      'M21.20 3',
      'M12 1c1.',
      'M9 3C8.1',
      'More options',
    ])
    press(document.activeElement!, 'ArrowUp')
    expect(iconPrefix(document.activeElement!)).toBe('M9 3C8.1')
  })

  it('leaves Escape and Enter on a native item to YouTube', () => {
    mount()
    const speed = visibleRows().at(-1)!

    expect(press(speed, 'Enter').defaultPrevented).toBe(false)
    expect(press(more(), 'Escape').defaultPrevented).toBe(false)
  })

  it('stays on More options after a native submenu and resets when the menu closes', async () => {
    mount()
    more().click()
    const panel = $('.ytp-panel')
    const submenu = panel.cloneNode(false) as HTMLElement
    submenu.innerHTML =
      '<div class="ytp-panel-header"></div><div class="ytp-panel-menu" role="menu"><div class="ytp-menuitem" tabindex="0"></div></div>'

    panel.replaceWith(submenu)
    await Promise.resolve()
    expect(
      submenu.querySelectorAll(
        '[data-ytr-settings-group], [data-ytr-auto-sticky]',
      ),
    ).toHaveLength(0)
    submenu.replaceWith(panel)
    await Promise.resolve()
    expect(visibleNames()).toEqual(MORE_VIEW)

    menu().style.display = 'none'
    await vi.waitFor(() => expect(visibleNames()).toEqual(MAIN_VIEW), WAIT)
  })

  it('gives the focus back to the row that opened a native submenu', async () => {
    mount()
    const speed = visibleRows().at(-1)!
    speed.focus()
    speed.click()
    const panel = $('.ytp-panel')
    const submenu = panel.cloneNode(false) as HTMLElement
    submenu.innerHTML =
      '<div class="ytp-panel-header"><button></button></div><div class="ytp-panel-menu" role="menu"></div>'
    panel.replaceWith(submenu)
    submenu.querySelector('button')!.focus()
    await Promise.resolve()

    submenu.replaceWith(panel)

    await vi.waitFor(() => expect(document.activeElement).toBe(speed), WAIT)
  })

  it('returns to the row that opened a submenu when YouTube focuses another', async () => {
    mount()
    more().click()
    const audioTrack = visibleRows()[1]!
    audioTrack.click()
    const panel = $('.ytp-panel')
    const submenu = panel.cloneNode(false) as HTMLElement
    submenu.innerHTML =
      '<div class="ytp-panel-header"></div><div class="ytp-panel-menu" role="menu"></div>'
    panel.replaceWith(submenu)
    await Promise.resolve()

    submenu.replaceWith(panel)
    visibleRows()[2]!.focus()

    await vi.waitFor(() => expect(document.activeElement).toBe(audioTrack), WAIT)
  })

  it.each([
    ['a click', () => sticky().click()],
    ['Enter', () => void press(sticky(), 'Enter')],
    ['Space', () => void press(sticky(), ' ')],
  ])(
    'toggles Sticky on scroll once with %s and saves it',
    async (_name, act) => {
      mount()
      more().click()
      expect(sticky().getAttribute('aria-checked')).toBe('false')

      act()

      expect(sticky().getAttribute('aria-checked')).toBe('true')
      await vi.waitFor(async () => expect(await stored()).toBe(true), WAIT)
    },
  )

  it('follows the preference changed in another tab', async () => {
    mount()

    await fakeBrowser.storage.local.set({ autoStickyPlayer: true })

    await vi.waitFor(
      () => expect(sticky().getAttribute('aria-checked')).toBe('true'),
      WAIT,
    )
  })

  it('keeps the native menu and only adds its row when the main items are unknown', () => {
    list()
      .querySelectorAll('path[d^="M12.33"], path[d^="M21.20"]')
      .forEach((path) => path.setAttribute('d', 'M0 0h1'))
    const native = list().innerHTML

    mount()

    expect(sticky().hidden).toBe(false)
    expect(more()).toBeNull()
    sticky().remove()
    expect(list().innerHTML).toBe(native)
  })

  it('returns to the native menu while an ad hides the main items', async () => {
    mount()

    list()
      .querySelectorAll('path[d^="M12.33"], path[d^="M21.20"]')
      .forEach((path) => path.closest('.ytp-menuitem')!.remove())

    await vi.waitFor(() => expect(more()).toBeNull(), WAIT)
    expect(
      list().querySelectorAll('[hidden], [data-ytr-settings-group]'),
    ).toHaveLength(0)
  })

  it('focuses More options when the gear opens the menu', async () => {
    mount()
    menu().style.display = 'none'
    $('.ytp-settings-button').focus()

    menu().style.display = ''

    await vi.waitFor(() => expect(document.activeElement).toBe(more()), WAIT)
  })

  it('takes the focus off a row that YouTube focused and More options hides', async () => {
    mount()
    const hiddenRow = list().querySelector<HTMLElement>('.ytp-drc-menu-item')!
    hiddenRow.hidden = false
    hiddenRow.focus()

    list().append(document.createElement('div'))

    await vi.waitFor(() => expect(document.activeElement).toBe(more()), WAIT)
  })

  it('moves focus on when YouTube focuses a hidden row later', () => {
    mount()

    list().querySelector<HTMLElement>('.ytp-drc-menu-item')!.focus()

    expect(document.activeElement).toBe(more())
  })

  it('does not throw on a click while the main list is not found', () => {
    list().removeAttribute('role')
    const errors: unknown[] = []
    const record = (event: Event) => errors.push(event)
    window.addEventListener('error', record)
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

    mount()
    list().querySelector<HTMLElement>('.ytp-menuitem')!.click()

    window.removeEventListener('error', record)
    expect(errors).toEqual([])
    expect(logged).not.toHaveBeenCalled()
  })

  it('leaves the menu on navigation away from watch and rebuilds it once on return', () => {
    const native = list().innerHTML
    mount()

    history.pushState({}, '', '/')
    document.dispatchEvent(new Event('yt-navigate-finish'))

    expect(list().innerHTML).toBe(native)

    history.pushState({}, '', '/watch?v=jNQXAC9IVRw')
    document.dispatchEvent(new Event('yt-navigate-finish'))

    expect(visibleNames()).toEqual(MAIN_VIEW)
    expect(
      document.querySelectorAll('[data-ytr-settings-more]'),
    ).toHaveLength(1)
    expect(document.querySelectorAll('[data-ytr-auto-sticky]')).toHaveLength(1)
  })

  it('restores the native menu on abort', () => {
    const before = document.body.innerHTML
    mount()
    more().click()

    controller.abort()

    expect(document.body.innerHTML).toBe(before)
  })

  it('stops reacting to the released menu after abort', async () => {
    mount()
    controller.abort()

    list().append(document.createElement('div'))
    await flushMutations()

    expect(document.querySelector('[data-ytr-settings-more]')).toBeNull()
  })
})
