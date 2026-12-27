import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import sidebar from '../../src/features/sidebar'
import { updateEndpointsState } from '../../src/features/sidebar/endpoint'
import { takeCollectionsPageHandoff } from '../../src/storage/handoff'
import { pageState } from '../../src/utils/page-state'
import { cloneWithoutHooks, collectHookNames } from '../hooks'
import {
  countRouteRefreshes,
  flushRouteRefreshes,
  visitPage,
} from '../navigation'
import { $, loadPage, parseFixture } from '../page'
import { WAIT } from '../wait'

const MINI_GUIDE = parseFixture('home/2026-12-26-mini-guide-logged-in.html')
const NATIVE_POPUP = parseFixture(
  'home/2026-12-26-mini-guide-flyout-logged-in.html',
)
const SIGNED_OUT = parseFixture('home/2026-12-26-logged-out.html')
const CLASSIC = parseFixture('home/2026-11-28-logged-in.html')

const hasPopupHooks = (popup: Element) =>
  collectHookNames('data-ytr-rail-popup-sheet', popup).length > 0
const entries = () => Array.from(document.querySelectorAll('#items > *'))
const ours = () => document.querySelectorAll('.ytr-mini-guide-entry')
const railLink = () => $<HTMLAnchorElement>('.ytr-mini-guide-entry a')
const panel = () => $('.ytr-flyout')
const rows = () =>
  Array.from(panel().querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'))
const labels = () =>
  entries().map((entry) =>
    entry.classList.contains('ytr-mini-guide-entry')
      ? 'Collections'
      : entry.querySelector('a')!.getAttribute('aria-label'),
  )
const hover = (target: Element) =>
  target.dispatchEvent(new PointerEvent('pointerenter'))

let controller: AbortController
let received: CustomEvent[]

const mount = () =>
  sidebar.mount({ signal: controller.signal, route: 'other' })

async function mounted() {
  mount()
  await vi.waitFor(() => expect(ours()).toHaveLength(1), WAIT)
}

function mountApp(): void {
  const app = document.createElement('ytd-app')
  document.body.appendChild(app)
  received = []
  app.addEventListener('yt-navigate', (event) => {
    received.push(event as CustomEvent)
    window.dispatchEvent(new Event('yt-navigate-start'))
  })
}

function storeCollections(names: string[]) {
  localStorage.setItem(
    'yt-collections',
    JSON.stringify(Object.fromEntries(names.map((name) => [name, {}]))),
  )
}

beforeEach(() => {
  controller = new AbortController()
  loadPage(MINI_GUIDE)
})

afterEach(() => {
  controller.abort()
  document.documentElement.lang = ''
})

describe('mini guide Collections entry', () => {
  it('sits between You and Subscriptions without a hydrated drawer', async () => {
    await mounted()

    expect(labels()).toEqual([
      'Home',
      'Shorts',
      'You',
      'Collections',
      'Subscriptions',
      'More',
    ])
  })

  it('does not duplicate when mounted again and when the rail is rebuilt', async () => {
    await mounted()
    mount()
    expect(ours()).toHaveLength(1)

    $('.ytr-mini-guide-entry').remove()

    await vi.waitFor(() => expect(ours()).toHaveLength(1), WAIT)
    expect(labels().indexOf('Collections')).toBe(3)
  })

  it('mounts when YouTube fills the rail after the first mount', async () => {
    const items = $('#items')
    const entriesOfRail = Array.from(items.children)
    items.replaceChildren()
    mount()
    expect(ours()).toHaveLength(0)

    items.append(...entriesOfRail)

    await vi.waitFor(() => expect(ours()).toHaveLength(1), WAIT)
  })

  it('removes the entry and the panel when the scope aborts', async () => {
    await mounted()
    const before = labels().filter((label) => label !== 'Collections')

    controller.abort()

    expect(ours()).toHaveLength(0)
    expect(document.querySelector('.ytr-flyout')).toBeNull()
    expect(labels()).toEqual(before)
  })

  it.each([
    ['signed-out rail', SIGNED_OUT],
    ['classic mini guide', CLASSIC],
  ])('adds nothing to the %s', async (_, page) => {
    loadPage(page)
    const rail = $('ytd-mini-guide-renderer')
    const markup = rail.outerHTML

    mount()
    await Promise.resolve()

    expect(ours()).toHaveLength(0)
    expect(cloneWithoutHooks(rail).outerHTML).toBe(markup)
  })

  it('hooks the native rail entries and drops every hook on abort', async () => {
    loadPage(MINI_GUIDE)
    const rail = $('ytd-mini-guide-renderer')
    const markup = rail.outerHTML
    mount()
    await Promise.resolve()

    expect(document.querySelector('.ytr-light')).toBeNull()
    expect(collectHookNames('data-ytr-rail-mini-entry', rail)).not.toHaveLength(0)

    controller.abort()

    expect(collectHookNames('data-ytr-rail', rail)).toEqual([])
    expect(rail.outerHTML).toBe(markup)
  })

  it('leaves the classic mini guide without hooks', async () => {
    loadPage(CLASSIC)
    mount()
    await Promise.resolve()

    expect(collectHookNames('data-ytr-rail')).toEqual([])
  })
})

describe('native popups opened from the rail', () => {
  const RAIL = { left: 0, right: 72, width: 72 }
  const popupHooks = () => collectHookNames('data-ytr-rail-popup')
  const leadingSlots = () =>
    Array.from(document.querySelectorAll('[data-ytr-rail-popup-row-leading]'))

  function placePopup(
    popup: HTMLElement,
    box: { left: number; right?: number },
  ): void {
    vi.spyOn(popup, 'getBoundingClientRect').mockReturnValue({
      left: box.left,
      right: box.right ?? box.left + 315,
    } as DOMRect)
  }

  function openNativePopup(
    options: { title?: string; left?: number; right?: number } = {},
  ): HTMLElement {
    const popup = document
      .importNode(NATIVE_POPUP, true)
      .querySelector<HTMLElement>('tp-yt-iron-dropdown')!
    if (options.title) {
      popup.querySelector('h2 span')!.textContent = options.title
    }
    placePopup(popup, { left: options.left ?? 68, right: options.right })
    $('ytd-popup-container').appendChild(popup)
    return popup
  }

  function swapAvatarsForIcons(popup: HTMLElement): void {
    popup.querySelectorAll('avatar-view-model').forEach((avatar) => {
      const icon = document.createElement('yt-icon-shape')
      icon.appendChild(document.createElement('div'))
      avatar.replaceWith(icon)
    })
    popup
      .querySelectorAll('.ytListItemViewModelTrailing')
      .forEach((trailing) => trailing.remove())
  }

  async function mountedWithPopupContainer(rail: Partial<DOMRect> = RAIL) {
    document.body.appendChild(document.createElement('ytd-popup-container'))
    vi.spyOn($('ytd-mini-guide-renderer'), 'getBoundingClientRect').mockReturnValue(
      rail as DOMRect,
    )
    await mounted()
  }

  it('hooks the popup of a rail entry, drops the hooks when it closes and when aborted', async () => {
    await mountedWithPopupContainer()
    const popup = openNativePopup()

    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)
    expect(hasPopupHooks(popup)).toBe(true)
    expect(popup.querySelectorAll('[data-ytr-rail-popup-row]')).toHaveLength(8)

    popup.setAttribute('aria-hidden', 'true')
    popup.style.display = 'none'
    await vi.waitFor(() => expect(popupHooks()).toEqual([]), WAIT)

    popup.removeAttribute('aria-hidden')
    popup.style.display = ''
    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)
    controller.abort()

    expect(popupHooks()).toEqual([])
  })

  it('keeps the hooks through the close animation until the popup is hidden', async () => {
    await mountedWithPopupContainer()
    const popup = openNativePopup()
    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)

    popup.setAttribute('aria-hidden', 'true')
    await Promise.resolve()
    expect(hasPopupHooks(popup)).toBe(true)

    popup.style.display = 'none'
    await vi.waitFor(() => expect(popupHooks()).toEqual([]), WAIT)
  })

  it('moves the hooks to the next popup while the previous one is still closing', async () => {
    await mountedWithPopupContainer()
    const first = openNativePopup()
    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)

    first.setAttribute('aria-hidden', 'true')
    const second = openNativePopup()

    await vi.waitFor(
      () => expect(hasPopupHooks(second)).toBe(true),
      WAIT,
    )
    expect(hasPopupHooks(first)).toBe(false)
  })

  it('never watches dropdown attributes together with a subtree', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    await mountedWithPopupContainer()
    openNativePopup()
    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)

    const options = observe.mock.calls.map(([, init]) => init ?? {})
    expect(options.length).toBeGreaterThan(0)
    options.forEach((init) =>
      expect(Boolean(init.attributes && init.subtree)).toBe(false),
    )
  })

  it('leaves a popup alone when its title is not a rail entry label', async () => {
    await mountedWithPopupContainer()
    openNativePopup({ title: 'Save to playlist' })
    await Promise.resolve()

    expect(popupHooks()).toEqual([])
  })

  it('leaves a popup alone when it is not anchored on the rail', async () => {
    await mountedWithPopupContainer()
    openNativePopup({ left: 560 })
    await Promise.resolve()

    expect(popupHooks()).toEqual([])
  })

  it('leaves a popup alone while the rail is not shown', async () => {
    await mountedWithPopupContainer({ left: 0, right: 0, width: 0 })
    openNativePopup({ left: 0 })
    await Promise.resolve()

    expect(popupHooks()).toEqual([])
  })

  it('anchors on the rail left edge when the rail sits on the right', async () => {
    const rightRail = { left: 1208, right: 1280, width: 72 }
    await mountedWithPopupContainer(rightRail)
    $('ytd-mini-guide-renderer').style.direction = 'rtl'

    openNativePopup({ left: 560, right: 700 })
    await Promise.resolve()
    expect(popupHooks()).toEqual([])

    const anchored = openNativePopup({ left: 880, right: 1200 })
    placePopup(anchored, { left: 880, right: 1210 })
    anchored.setAttribute('style', 'left: 880px')

    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)
    expect(hasPopupHooks(anchored)).toBe(true)

    placePopup(anchored, { left: 880, right: 1100 })
    anchored.setAttribute('style', 'left: 880px; top: 10px')
    await Promise.resolve()
    await Promise.resolve()
    expect(hasPopupHooks(anchored)).toBe(true)
  })

  it('marks only the leading slot of each row, never the trailing new-content slot', async () => {
    await mountedWithPopupContainer()
    const popup = openNativePopup()

    await vi.waitFor(() => expect(leadingSlots()).toHaveLength(8), WAIT)
    const trailing = Array.from(
      popup.querySelectorAll('.ytListItemViewModelTrailing'),
    )
    expect(trailing.length).toBeGreaterThan(0)
    trailing.forEach((slot) =>
      expect(slot.hasAttribute('data-ytr-rail-popup-row-leading')).toBe(false),
    )
    leadingSlots().forEach((slot) =>
      expect(slot.nextElementSibling?.getAttribute('role')).toBe('menuitem'),
    )
    trailing.forEach((slot) =>
      expect(slot.hasAttribute('data-ytr-rail-popup-row-trailing')).toBe(true),
    )
  })

  it('marks the icon of every row in a popup of icon rows', async () => {
    await mountedWithPopupContainer()
    const popup = openNativePopup({ title: 'You' })
    swapAvatarsForIcons(popup)

    await vi.waitFor(() => expect(leadingSlots()).toHaveLength(8), WAIT)
    leadingSlots().forEach((slot) =>
      expect(slot.childElementCount).toBe(1),
    )
  })

  it('resets the hooks when the dropdown is reused for another popup', async () => {
    await mountedWithPopupContainer()
    const popup = openNativePopup()
    await vi.waitFor(() => expect(popupHooks()).not.toHaveLength(0), WAIT)

    popup.querySelector('h2 span')!.textContent = 'Save to playlist'
    await vi.waitFor(() => expect(popupHooks()).toEqual([]), WAIT)

    popup.querySelector('h2 span')!.textContent = 'You'
    swapAvatarsForIcons(popup)
    await vi.waitFor(() => expect(leadingSlots()).toHaveLength(8), WAIT)
    expect(popup.querySelectorAll('.ytListItemViewModelTrailing')).toHaveLength(0)
  })
})

describe('mini guide Collections navigation', () => {
  beforeEach(mountApp)

  it('opens the Collections tab without reloading when the icon is clicked', async () => {
    await mounted()

    railLink().click()

    await vi.waitFor(
      () =>
        expect(received[0]?.detail.endpoint.browseEndpoint.browseId).toBe(
          'FEchannels',
        ),
      WAIT,
    )
    expect(await takeCollectionsPageHandoff()).toEqual({ collectionToEdit: null })
  })

  it('selects a collection, closes the popup and navigates to Subscriptions through the native link', async () => {
    storeCollections(['Music', 'Gaming'])
    await mounted()
    const nativeLink = $<HTMLAnchorElement>('a[href="/feed/subscriptions"]')
    nativeLink.addEventListener('click', (event) => event.preventDefault())
    const refreshes = countRouteRefreshes()

    hover($('.ytr-mini-guide-entry'))
    expect(rows().map((row) => row.textContent)).toEqual(['Music', 'Gaming'])
    rows()[1]!.click()

    await vi.waitFor(() => expect(refreshes()).toBeGreaterThan(0), WAIT)
    expect(pageState.selectedCollection).toBe('Gaming')
    expect(panel().hidden).toBe(true)
  })

  it('mounts Subscriptions once with the collection picked in the popup when already on it', async () => {
    storeCollections(['Music', 'Gaming'])
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="page-manager"><ytd-browse page-subtype="subscriptions"></ytd-browse></div>',
    )
    visitPage('/feed/subscriptions')
    const seen: (string | null)[] = []
    startRouter(
      [
        sidebar,
        {
          name: 'subscriptions',
          routes: ['subscriptions'],
          mount: () => {
            seen.push(pageState.selectedCollection)
            return true
          },
        },
      ],
      controller.signal,
    )
    await vi.waitFor(() => expect(ours()).toHaveLength(1), WAIT)
    await flushRouteRefreshes()
    seen.length = 0
    $<HTMLAnchorElement>('a[href="/feed/subscriptions"]').addEventListener(
      'click',
      (event) => event.preventDefault(),
    )

    hover($('.ytr-mini-guide-entry'))
    rows()[1]!.click()
    await flushRouteRefreshes()

    expect(seen).toEqual(['Gaming'])
  })

  it('marks the icon active on the Collections page and the open collection in the popup', async () => {
    storeCollections(['Music', 'Gaming'])
    await mounted()

    visitPage('/feed/channels')
    updateEndpointsState()
    expect(railLink().classList).toContain('ytr-endpoint--active')

    visitPage('/feed/subscriptions')
    pageState.lastSelectedCollection = 'Gaming'
    hover($('.ytr-mini-guide-entry'))
    updateEndpointsState()
    expect(
      rows().map((row) => row.classList.contains('ytr-endpoint--active')),
    ).toEqual([false, true])
  })

  it.each([
    ['a plain click', {}, 1],
    ['a ctrl-click', { ctrlKey: true }, 0],
  ])('resets the collection filter on %s of native Subscriptions', async (_, init, expected) => {
    await mounted()
    const nativeLink = $<HTMLAnchorElement>('a[href="/feed/subscriptions"]')
    nativeLink.addEventListener('click', (event) => event.preventDefault())
    const refreshes = countRouteRefreshes()

    nativeLink.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, ...init }),
    )

    await flushRouteRefreshes()
    expect(refreshes()).toBe(expected)
  })
})

describe('mini guide Collections popup', () => {
  it('shows the empty state with a way to manage collections', async () => {
    mountApp()
    await mounted()

    hover($('.ytr-mini-guide-entry'))

    expect(panel().hidden).toBe(false)
    expect(panel().querySelector('h2')!.textContent).toBe('Collections')
    const notice = panel().querySelector<HTMLElement>('.ytr-flyout__empty')!
    expect(notice.hidden).toBe(false)
    expect(notice.textContent).toBe('No collections yet')
    expect(panel().querySelector('[role="menu"]')!.contains(notice)).toBe(false)
    expect(rows().map((row) => row.textContent)).toEqual(['Manage collections'])

    rows()[0]!.click()
    await vi.waitFor(() => expect(received).toHaveLength(1), WAIT)
    expect(panel().hidden).toBe(true)
  })

  it('translates the labels to the page language', async () => {
    document.documentElement.lang = 'pt-BR'
    await mounted()

    hover($('.ytr-mini-guide-entry'))

    expect(panel().querySelector('h2')!.textContent).toBe('Coleções')
    expect(panel().textContent).toContain('Nenhuma coleção ainda')
    expect(
      $('.ytr-mini-guide-entry__trigger').getAttribute('aria-label'),
    ).toBe('Mostrar coleções')
  })

  it('gives the link and the popup trigger different accessible names', async () => {
    await mounted()

    expect(railLink().getAttribute('aria-label')).toBe('Collections')
    expect(
      $('.ytr-mini-guide-entry__trigger').getAttribute('aria-label'),
    ).toBe('Show collections')
  })

  it('hides the empty notice once there are collections', async () => {
    storeCollections(['Music'])
    await mounted()

    hover($('.ytr-mini-guide-entry'))

    expect(panel().querySelector<HTMLElement>('.ytr-flyout__empty')!.hidden).toBe(
      true,
    )
  })

  it('rebuilds the list from storage on every open', async () => {
    storeCollections(['Music'])
    await mounted()
    const entry = $('.ytr-mini-guide-entry')
    hover(entry)
    expect(rows()).toHaveLength(1)
    panelClose()

    storeCollections(['Music', 'Gaming'])
    hover(entry)

    expect(rows().map((row) => row.textContent)).toEqual(['Music', 'Gaming'])
  })

  it('asks a native popup that is still open to close before showing ours', async () => {
    await mounted()
    document.body.appendChild(document.importNode(NATIVE_POPUP, true))
    const nativePopup = $('tp-yt-iron-dropdown')
    nativePopup.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape')
        nativePopup.setAttribute('aria-hidden', 'true')
    })

    hover($('.ytr-mini-guide-entry'))

    expect(nativePopup.getAttribute('aria-hidden')).toBe('true')
  })

  it('closes when the pointer or the focus reaches another rail item', async () => {
    await mounted()
    const entry = $('.ytr-mini-guide-entry')
    const subscriptions = $('a[href="/feed/subscriptions"]')

    hover(entry)
    subscriptions.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    expect(panel().hidden).toBe(true)

    hover(entry)
    $('a[href="/feed/you"]').focus()
    expect(panel().hidden).toBe(true)
  })

  it.each([
    ['the rail is hidden', () => $('ytd-mini-guide-renderer').setAttribute('hidden', '')],
    [
      'the rail stops being visible',
      () => $('ytd-mini-guide-renderer').removeAttribute('mini-guide-visible'),
    ],
  ])('closes at once when %s', async (_, change) => {
    await mounted()
    hover($('.ytr-mini-guide-entry'))

    change()

    await vi.waitFor(() => expect(panel().hidden).toBe(true), WAIT)
  })

  it('closes at once when the drawer opens over the rail', async () => {
    const drawer = document.createElement('tp-yt-app-drawer')
    drawer.id = 'guide'
    document.body.appendChild(drawer)
    await mounted()
    hover($('.ytr-mini-guide-entry'))

    drawer.setAttribute('opened', '')

    await vi.waitFor(() => expect(panel().hidden).toBe(true), WAIT)
  })
})

function panelClose() {
  window.dispatchEvent(new Event('yt-navigate-start'))
}
