import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { youtubeLocalStorageKeysBesidesCollectionsData } from './youtube-local-storage'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import { refreshCollections } from '../../src/features/collections/list'
import sidebar from '../../src/features/sidebar'
import { updateEndpointsState } from '../../src/features/sidebar/endpoint'
import {
  readSidebarCollapsibles,
  writeSidebarCollapsible,
} from '../../src/storage/sidebar'
import type { Feature } from '../../src/features/types'
import { pageState } from '../../src/utils/page-state'
import { cloneWithoutHooks, collectHookNames } from '../hooks'
import {
  countRouteRefreshes,
  flushRouteRefreshes,
  visitPage,
} from '../navigation'
import { $, $$, loadPage, parseFixture, readSource } from '../page'
import { afterMutations, WAIT } from '../wait'

const START_CONFIRMATION_MS = 500

type Auth = 'logged-in' | 'logged-out'

const FIXTURES: Record<Auth, DocumentFragment> = {
  'logged-in': parseFixture('home/2026-11-28-logged-in.html'),
  'logged-out': parseFixture('home/2026-11-28-logged-out.html'),
}

function loadFixture(auth: Auth): void {
  loadPage(FIXTURES[auth])
}

const container = () => $('#sections')
const COLLAPSIBLE_TITLES = {
  explore: 'Explore',
  collections: 'Collections',
  subscriptions: 'Subscriptions',
}
const collapsibles = () => $$('.ytr-collapsible')
const collapsibleName = (element: Element) =>
  Object.entries(COLLAPSIBLE_TITLES).find(
    ([, title]) =>
      element.querySelector('.ytr-endpoint')?.textContent === title,
  )?.[0]
const collapsiblesNamed = (name: string) =>
  collapsibles().filter((element) => collapsibleName(element) === name)
const collapsible = (name: string) => {
  const [found] = collapsiblesNamed(name)
  if (!found) throw new Error(`No ${name} collapsible`)
  return found
}
const isHookedNative = (native: Element) =>
  native.querySelector('[data-ytr-native-collapsible-header]') !== null
const natives = () =>
  $$('ytd-guide-collapsible-section-entry-renderer').filter(isHookedNative)
const chevron = (name: string) =>
  collapsible(name).querySelector<HTMLButtonElement>(
    '.ytr-collapsible__toggle',
  )!
const headerOf = (name: string) =>
  collapsible(name).querySelector<HTMLElement>('.ytr-endpoint')!
const isOpen = (name: string) =>
  collapsible(name).classList.contains('ytr-collapsible--open')
const link = (href: string) => $(`ytd-guide-entry-renderer a[href="${href}"]`)
const section = (name: string) => $(`[data-ytr-section="${name}"]`)
const sectionNames = () =>
  $$('[data-ytr-section]').map((el) => el.dataset.ytrSection)
const hidden = (element: Element) => !!element.closest('[data-ytr-hidden]')

let controller: AbortController

const mount = () =>
  sidebar.mount({ signal: controller.signal, route: 'other' })

async function mounted() {
  mount()
  await vi.waitFor(() => expect(mount()).toBe(true), WAIT)
}

const untilEarlierStorageReadsResolve = () => readSidebarCollapsibles()

function storeCollections() {
  localStorage.setItem('yt-collections', JSON.stringify({ Gaming: {} }))
}

const explorePosition = () => {
  const primary = section('primary').querySelector('#items')!
  return Array.from(primary.children).map(
    (child) =>
      (child.classList.contains('ytr-collapsible')
        ? collapsibleName(child)
        : undefined) ?? child.querySelector('a')!.title,
  )
}

const nativeSection = (index: number) =>
  $$('ytd-guide-section-renderer')[index]!

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  pageState.selectedCollection = null
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
  vi.useRealTimers()
})

describe('sidebar, signed in', () => {
  beforeEach(() => {
    loadFixture('logged-in')
  })

  it('builds Explore after Shorts, then Collections and Subscriptions', async () => {
    await mounted()

    expect(explorePosition()).toEqual(['Home', 'Shorts', 'explore'])
    expect(
      Array.from(
        section('subscriptions').querySelectorAll<HTMLElement>(
          '.ytr-collapsible',
        ),
      ).map(collapsibleName),
    ).toEqual(['collections', 'subscriptions'])
    expect(headerOf('explore').textContent).toBe('Explore')
    expect(headerOf('subscriptions').textContent).toBe('Subscriptions')
    expect(collapsible('explore').querySelector('a[title="Music"]')).not.toBeNull()
    expect(
      collapsible('subscriptions').querySelector('a[title="Channel G"]'),
    ).not.toBeNull()
  })

  it('hides the native Explore section and Subscriptions header without removing them', async () => {
    const header = $('ytd-guide-collapsible-section-entry-renderer')
    await mounted()

    expect(section('explore').hasAttribute('data-ytr-hidden')).toBe(true)
    expect(header.isConnected).toBe(true)
    expect(header.hasAttribute('data-ytr-hidden')).toBe(true)
    expect(header.querySelector('a[href="/feed/subscriptions"]')).not.toBeNull()
  })

  it('keeps the native Show more and Show less, unclicked and visible', async () => {
    const clicks = vi.fn()
    $$('ytd-guide-collapsible-entry-renderer a').forEach((a) =>
      a.addEventListener('click', clicks),
    )
    await mounted()

    expect(clicks).not.toHaveBeenCalled()
    $$('ytd-guide-collapsible-entry-renderer a').forEach((a) =>
      expect(hidden(a)).toBe(false),
    )
  })

  it('marks the sections in their order and leaves them where they were', async () => {
    const before = $$('ytd-guide-section-renderer')
    await mounted()

    expect($$('ytd-guide-section-renderer')).toEqual(before)
    expect(sectionNames()).toEqual([
      'primary',
      'subscriptions',
      'you',
      'explore',
      'more',
      'report',
    ])
    ;['you', 'more', 'report'].forEach((name) =>
      expect(hidden(section(name))).toBe(false),
    )
  })

  it('shows You, More from YouTube and Report history under our stylesheets', async () => {
    const style = document.createElement('style')
    style.textContent = ['global.css', 'features/sidebar/style.css']
      .map(readSource)
      .join('\n')
    document.head.appendChild(style)
    await mounted()

    const displays = ['you', 'more', 'report'].map(
      (name) => getComputedStyle(section(name)).display,
    )
    const explore = getComputedStyle(section('explore')).display
    style.remove()

    expect(displays).not.toContain('none')
    expect(explore).toBe('none')
  })

  it('orders the sections primary < subscriptions < you < more < report in CSS', () => {
    const css = readSource('features/sidebar/style.css')
    const style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
    container().setAttribute('data-ytr-sidebar', '')
    const order = ['primary', 'subscriptions', 'you', 'more', 'report'].map(
      (name, index) => {
        const element = container().children[index]!
        element.setAttribute('data-ytr-section', name)
        return Number(getComputedStyle(element).order)
      },
    )
    style.remove()

    expect(order).toEqual([1, 2, 3, 4, 5])
  })

  it('makes Explore a button that toggles from the label and the chevron', async () => {
    await mounted()
    const label = headerOf('explore')
    const url = location.href

    expect(label.tagName).toBe('BUTTON')
    expect(label.getAttribute('type')).toBe('button')
    expect(label.hasAttribute('href')).toBe(false)
    expect(chevron('explore').getAttribute('type')).toBe('button')

    for (const [toggle, open] of [
      [label, true],
      [label, false],
      [chevron('explore'), true],
      [chevron('explore'), false],
    ] as const) {
      toggle.click()
      expect(isOpen('explore')).toBe(open)
      expect(label.getAttribute('aria-expanded')).toBe(String(open))
      expect(chevron('explore').getAttribute('aria-expanded')).toBe(String(open))
    }
    expect(location.href).toBe(url)
  })

  it('toggles Collections and Subscriptions from the chevron only', async () => {
    storeCollections()
    await mounted()

    for (const name of ['collections', 'subscriptions']) {
      expect(chevron(name).getAttribute('aria-expanded')).toBe('false')
      chevron(name).click()
      expect(isOpen(name)).toBe(true)
      expect(chevron(name).getAttribute('aria-expanded')).toBe('true')
      chevron(name).click()
      expect(isOpen(name)).toBe(false)
    }
  })

  it('redirects the Subscriptions header through the hidden native link', async () => {
    await mounted()
    const clicked = vi.fn((event: Event) => event.preventDefault())
    link('/feed/subscriptions').addEventListener('click', clicked)

    headerOf('subscriptions').click()

    expect(clicked).toHaveBeenCalledOnce()
    expect(isOpen('subscriptions')).toBe(false)
  })

  it('keeps a clicked collection in memory for the Subscriptions page', async () => {
    storeCollections()
    await mounted()
    const clicked = vi.fn((event: Event) => event.preventDefault())
    link('/feed/subscriptions').addEventListener('click', clicked)
    const refreshes = countRouteRefreshes()

    collapsible('collections')
      .querySelector<HTMLElement>('a[collection="Gaming"]')!
      .click()

    expect(pageState.selectedCollection).toBe('Gaming')
    await flushRouteRefreshes()
    expect(refreshes()).toBeGreaterThan(0)
    expect(clicked).toHaveBeenCalledOnce()
    expect(youtubeLocalStorageKeysBesidesCollectionsData()).toEqual([])
  })

  it('saves the Collections tab request before the full page load', async () => {
    await mounted()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const refreshes = countRouteRefreshes()
    let storedAtNavigation: Promise<Record<string, unknown>> | undefined
    const assign = vi
      .spyOn(window.location, 'href', 'set')
      .mockImplementation(() => {
        storedAtNavigation = fakeBrowser.storage.local.get(null)
      })

    headerOf('collections').click()
    expect(assign).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(START_CONFIRMATION_MS)
    await vi.waitFor(
      () => expect(assign).toHaveBeenCalledWith('/feed/channels'),
      WAIT,
    )

    expect(await storedAtNavigation).toHaveProperty('collectionsPageHandoff')
    expect(refreshes()).toBe(0)
    expect(youtubeLocalStorageKeysBesidesCollectionsData()).toEqual([])
  })

  it('saves the Collections tab request and routes again on SPA navigation', async () => {
    await mounted()
    const native = link('/feed/subscriptions').cloneNode(true) as HTMLElement
    native.setAttribute('href', '/feed/channels')
    link('/feed/subscriptions').after(native)
    const clicked = vi.fn((event: Event) => event.preventDefault())
    native.addEventListener('click', clicked)
    const refreshes = countRouteRefreshes()

    headerOf('collections').click()
    await vi.waitFor(() => expect(clicked).toHaveBeenCalledOnce(), WAIT)

    await flushRouteRefreshes()
    expect(refreshes()).toBe(1)
    expect(await fakeBrowser.storage.local.get(null)).toHaveProperty(
      'collectionsPageHandoff',
    )
  })

  it('lets the collections feature refresh the sidebar list', async () => {
    await mounted()
    storeCollections()
    document.body.insertAdjacentHTML(
      'beforeend',
      '<ytd-browse page-subtype="subscriptions-channels"><div id="primary"><div></div></div></ytd-browse>',
    )

    refreshCollections()
    const list = $('.ytr-collapsible__content .yt-collections__content')

    expect(list.closest('.ytr-collapsible')).toBe(
      collapsible('collections'),
    )
    expect(list.querySelector('a[collection="Gaming"]')).not.toBeNull()
  })

  const activeLabels = () =>
    $$('a.ytr-endpoint--active').map((el) => el.textContent)

  it('marks the header active despite query strings and a trailing slash', async () => {
    await mounted()

    visitPage('/feed/subscriptions/?flow=2')
    updateEndpointsState()
    expect(activeLabels()).toEqual(['Subscriptions'])

    visitPage('/feed/channels?x=1')
    updateEndpointsState()
    expect(activeLabels()).toEqual(['Collections'])
  })

  it('marks the selected collection instead of Subscriptions', async () => {
    storeCollections()
    await mounted()

    visitPage('/feed/subscriptions')
    pageState.lastSelectedCollection = 'Gaming'
    updateEndpointsState()

    expect(activeLabels()).toEqual(['Gaming'])
  })

  it('tells playlists apart by their list parameter only', () => {
    document.body.innerHTML = `
      <a class="ytr-endpoint" href="/playlist?list=WL">Watch later</a>
      <a class="ytr-endpoint" href="/playlist?list=LL">Liked videos</a>`

    visitPage('/playlist?list=LL&si=abc')
    updateEndpointsState()

    expect(activeLabels()).toEqual(['Liked videos'])
  })

  it('leaves the toggle buttons that share the endpoint class alone', async () => {
    await mounted()
    const toggle = document.createElement('button')
    toggle.classList.add('ytr-endpoint')
    document.body.append(toggle)

    visitPage('/undefined')
    updateEndpointsState()

    expect(toggle.classList.contains('ytr-endpoint--active')).toBe(false)
  })

  it('clears every active endpoint that no longer matches the URL', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a class="ytr-endpoint ytr-endpoint--active" href="/null">null</a>',
    )
    await mounted()
    updateEndpointsState()

    expect(activeLabels()).toEqual([])
  })

  it('is idempotent: same DOM and a single click listener', async () => {
    await mounted()
    const html = document.body.innerHTML

    mount()
    mount()
    await untilEarlierStorageReadsResolve()

    expect(document.body.innerHTML).toBe(html)
    chevron('subscriptions').click()
    expect(isOpen('subscriptions')).toBe(true)
  })

  it('builds once when mounted again before the stored state is read', async () => {
    mount()
    mount()
    await mounted()

    expect(collapsibles()).toHaveLength(3)
    chevron('explore').click()
    expect(isOpen('explore')).toBe(true)
  })

  it('restores the page on abort and mounts again afterwards', async () => {
    const original = document.body.innerHTML
    await mounted()
    const oldChevron = chevron('explore')

    controller.abort()

    expect(document.body.innerHTML).toBe(original)
    oldChevron.click()
    expect(oldChevron.getAttribute('aria-expanded')).toBe('false')

    controller = new AbortController()
    await mounted()
    expect(collapsibles()).toHaveLength(3)
  })

  it('does nothing when aborted before the stored state is read', async () => {
    const original = document.body.innerHTML
    mount()
    controller.abort()
    await untilEarlierStorageReadsResolve()

    expect(document.body.innerHTML).toBe(original)
  })

  it('hides the native Explore section before the stored state is read', async () => {
    const explore = nativeSection(3)

    mount()

    expect(explore.hasAttribute('data-ytr-hidden')).toBe(true)
    expect(collapsibles()).toHaveLength(0)
    await mounted()
    expect(explore.hasAttribute('data-ytr-hidden')).toBe(true)
  })

  it('hides an Explore section rendered while the stored state is being read', async () => {
    const markup = container().innerHTML
    container().innerHTML = ''
    mount()

    await afterMutations(container(), () => {
      container().innerHTML = markup
    })

    expect(nativeSection(3).hasAttribute('data-ytr-hidden')).toBe(true)
  })

  it('does no work on later mounts', async () => {
    await mounted()
    headerOf('subscriptions').classList.add('ytr-endpoint--active')
    const queries = [
      vi.spyOn(container(), 'querySelector'),
      vi.spyOn(container(), 'querySelectorAll'),
      vi.spyOn(document, 'querySelectorAll'),
    ]

    expect(mount()).toBe(true)

    queries.forEach((query) => expect(query).not.toHaveBeenCalled())
    expect(
      headerOf('subscriptions').classList.contains('ytr-endpoint--active'),
    ).toBe(true)
  })

  it.each([
    ['Explore', 3],
    ['primary', 0],
    ['Subscriptions', 1],
  ])(
    'rebuilds without duplicates when YouTube replaces the %s section',
    async (_, index) => {
      const original = document.body.innerHTML
      const fresh = nativeSection(index).cloneNode(true) as Element
      await mounted()

      await afterMutations(container(), () =>
        nativeSection(index).replaceWith(fresh),
      )

      expect(
        collapsibles()
          .map(collapsibleName)
          .sort(),
      ).toEqual(['collections', 'explore', 'subscriptions'])
      expect(explorePosition()).toEqual(['Home', 'Shorts', 'explore'])
      expect(collapsible('explore').querySelector('a[title="Music"]')).not.toBeNull()
      expect(
        collapsible('subscriptions').querySelector('a[title="Channel G"]'),
      ).not.toBeNull()
      expect(section('explore').hasAttribute('data-ytr-hidden')).toBe(true)
      expect($$('ytd-guide-section-renderer')).toHaveLength(6)

      controller.abort()
      expect(document.body.innerHTML).toBe(original)
    },
  )

  it('puts Explore back when YouTube re-renders the primary entries', async () => {
    await mounted()
    const items = section('primary').querySelector('#items')!
    const entries = Array.from(
      items.querySelectorAll(':scope > ytd-guide-entry-renderer'),
    )

    await afterMutations(container(), () => items.replaceChildren(...entries))

    expect(explorePosition()).toEqual(['Home', 'Shorts', 'explore'])
    expect(collapsible('explore').querySelector('a[title="Music"]')).not.toBeNull()
  })

  it('finds Shorts by its link without an address, wherever it sits', async () => {
    const extra = link('/feed/subscriptions').closest(
      'ytd-guide-entry-renderer',
    )!
    const clone = extra.cloneNode(true) as Element
    clone.querySelector('a')!.title = 'Extra'
    link('/').closest('ytd-guide-entry-renderer')!.after(clone)

    await mounted()

    expect(explorePosition()).toEqual(['Home', 'Extra', 'Shorts', 'explore'])
  })

  it('puts Explore after Home when Shorts is absent', async () => {
    $('a#endpoint[title="Shorts"]').closest('ytd-guide-entry-renderer')!.remove()

    await mounted()

    expect(explorePosition()).toEqual(['Home', 'explore'])
  })

  it.each([
    ['the Explore section', () => nativeSection(3).remove()],
    [
      'the Explore title',
      () => $('h3:not([hidden])').setAttribute('hidden', ''),
    ],
  ])('still builds Collections and Subscriptions without %s', async (_, breakIt) => {
    breakIt()

    await mounted()

    expect(collapsibles().map(collapsibleName))
      .toEqual(['collections', 'subscriptions'])
    $$('ytd-guide-section-renderer').forEach((el) =>
      expect(el.hasAttribute('data-ytr-hidden')).toBe(false),
    )
  })

  it('builds Explore when YouTube renders its section late', async () => {
    const late = nativeSection(3)
    const next = late.nextSibling
    late.remove()
    await mounted()

    await afterMutations(container(), () =>
      container().insertBefore(late, next),
    )

    expect(explorePosition()).toEqual(['Home', 'Shorts', 'explore'])
    expect(late.hasAttribute('data-ytr-hidden')).toBe(true)
  })

  it('tears the old session down when YouTube replaces the drawer', async () => {
    const original = $('tp-yt-app-drawer')
    const markup = original.outerHTML
    await mounted()
    const oldMarkup = () => original.outerHTML

    $('tp-yt-app-drawer').outerHTML = markup
    await mounted()

    expect(oldMarkup()).toBe(markup)
    expect(collapsibles()).toHaveLength(3)
  })

  it('keeps showing re-rendered channels and keeps the new native header hidden', async () => {
    await mounted()
    const items = collapsible('subscriptions').querySelector('#items')!

    const channel = items.querySelector(
      ':scope > ytd-guide-entry-renderer',
    )!.cloneNode(true) as Element
    channel.querySelector('a')!.title = 'Channel New'
    items.appendChild(channel)
    expect(collapsible('subscriptions').contains(channel)).toBe(true)

    const fresh = Array.from(items.children).map((child) => {
      const copy = child.cloneNode(true) as Element
      copy.removeAttribute('data-ytr-hidden')
      return copy
    })
    items.replaceChildren(...fresh)

    await vi.waitFor(
      () =>
        expect(
          items
            .querySelector('ytd-guide-collapsible-section-entry-renderer')!
            .hasAttribute('data-ytr-hidden'),
        ).toBe(true),
      WAIT,
    )
    mount()
    expect(collapsibles()).toHaveLength(3)
    expect(
      collapsible('subscriptions').querySelector('a[title="Channel New"]'),
    ).not.toBeNull()
  })

  it('builds Subscriptions when YouTube renders its section late', async () => {
    const late = nativeSection(1)
    const next = late.nextSibling
    late.remove()
    await mounted()
    expect(collapsibles()).toHaveLength(1)

    await afterMutations(container(), () =>
      container().insertBefore(late, next),
    )

    expect(collapsibles()).toHaveLength(3)
  })

  it('rebuilds when YouTube replaces the guide inside the drawer', async () => {
    const renderer = $('ytd-guide-renderer')
    const markup = renderer.outerHTML
    await mounted()

    $('ytd-guide-renderer').outerHTML = markup
    await mounted()

    expect(collapsibles()).toHaveLength(3)
  })

  it('keeps one live session across two rebuilds, and abort cleans everything', async () => {
    const original = document.body.innerHTML
    const markup = $('ytd-guide-renderer').outerHTML
    const subscriptionsItems = () =>
      collapsible('subscriptions').querySelector('#items')!
    const restamp = (items: Element) => {
      const header = items
        .querySelector('ytd-guide-collapsible-section-entry-renderer')!
        .cloneNode(true) as Element
      header.removeAttribute('data-ytr-hidden')
      items.appendChild(header)
      return header
    }

    await mounted()
    const detached: { guide: Element; items: Element }[] = []
    for (let rebuild = 0; rebuild < 2; rebuild++) {
      const guide = $('ytd-guide-renderer')
      detached.push({ guide, items: subscriptionsItems() })
      guide.outerHTML = markup
      await mounted()
    }

    const stale = detached.map(({ items }) => restamp(items))
    const live = restamp(subscriptionsItems())
    await vi.waitFor(
      () => expect(live.hasAttribute('data-ytr-hidden')).toBe(true),
      WAIT,
    )
    expect(
      stale.map((header) => header.hasAttribute('data-ytr-hidden')),
    ).toEqual([false, false])
    detached.forEach(({ guide }) => {
      expect(guide.querySelector('.ytr-collapsible')).toBeNull()
      expect(guide.querySelector('[data-ytr-section]')).toBeNull()
    })

    const liveItems = subscriptionsItems()
    live.remove()
    controller.abort()

    expect(document.body.innerHTML).toBe(original)
    let afterAbort!: Element
    await afterMutations(liveItems, () => {
      afterAbort = restamp(liveItems)
    })
    expect(afterAbort.hasAttribute('data-ytr-hidden')).toBe(false)
  })

  it('waits for a guide that is not rendered yet, then stops observing', async () => {
    const sections = container()
    const markup = sections.innerHTML
    sections.innerHTML = ''
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    mount()
    await untilEarlierStorageReadsResolve()
    expect(disconnect).not.toHaveBeenCalled()

    sections.innerHTML = markup
    await vi.waitFor(
      () => expect(collapsibles()).toHaveLength(3),
      WAIT,
    )
    expect(disconnect).toHaveBeenCalled()
  })

  it('disconnects the waiting observer on abort', async () => {
    const sections = container()
    const markup = sections.innerHTML
    sections.innerHTML = ''
    mount()
    await untilEarlierStorageReadsResolve()

    controller.abort()
    await afterMutations(sections, () => {
      sections.innerHTML = markup
    })

    expect(collapsibles()).toHaveLength(0)
    expect(container().hasAttribute('data-ytr-sidebar')).toBe(false)
  })
})

describe('sidebar, stored state', () => {
  beforeEach(() => {
    loadFixture('logged-in')
  })

  it('starts everything closed when nothing is stored', async () => {
    await mounted()

    expect(['explore', 'collections', 'subscriptions'].filter(isOpen)).toEqual([])
  })

  it('renders each collapsible in its stored state', async () => {
    await writeSidebarCollapsible('explore', true)
    await writeSidebarCollapsible('subscriptions', true)
    await mounted()

    expect(['explore', 'collections', 'subscriptions'].filter(isOpen)).toEqual([
      'explore',
      'subscriptions',
    ])
    expect(headerOf('explore').getAttribute('aria-expanded')).toBe('true')
  })

  it('saves every toggle in local storage only', async () => {
    await mounted()

    chevron('collections').click()
    headerOf('explore').click()

    await vi.waitFor(
      async () =>
        expect(
          await fakeBrowser.storage.local.get('sidebarCollapsibles'),
        ).toEqual({
          sidebarCollapsibles: {
            explore: true,
            collections: true,
            subscriptions: false,
          },
        }),
      WAIT,
    )
    expect(youtubeLocalStorageKeysBesidesCollectionsData()).toEqual([])
  })

  it('does not overwrite what another tab saved after this one mounted', async () => {
    await mounted()
    await fakeBrowser.storage.local.set({
      sidebarCollapsibles: {
        explore: false,
        collections: true,
        subscriptions: false,
      },
    })

    headerOf('explore').click()

    await vi.waitFor(
      async () =>
        expect(await readSidebarCollapsibles()).toEqual({
          explore: true,
          collections: true,
          subscriptions: false,
        }),
      WAIT,
    )
  })

  it('keeps a toggled state when a replaced section is rebuilt', async () => {
    await mounted()
    chevron('explore').click()

    await afterMutations(container(), () =>
      nativeSection(0).replaceWith(nativeSection(0).cloneNode(true)),
    )

    expect(isOpen('explore')).toBe(true)
  })

  it('mounts closed when the stored state cannot be read', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(new Error('x'))
    await mounted()

    expect(isOpen('explore')).toBe(false)
  })
})

describe('sidebar, signed out', () => {
  beforeEach(() => {
    loadFixture('logged-out')
  })

  it('builds only Explore after Shorts and keeps the native entries visible', async () => {
    await mounted()

    expect(collapsibles()).toEqual([collapsible('explore')])
    expect(
      collapsible('explore').previousElementSibling!.querySelector('a')!.title,
    ).toBe('Shorts')
    const nativeLinks = [
      '/feed/subscriptions',
      '/feed/you',
      '/feed/history',
      '/reporthistory',
      '/premium',
    ]
    nativeLinks.forEach((href) => expect(hidden(link(href))).toBe(false))
    expect(hidden($('ytd-guide-signin-promo-renderer'))).toBe(false)
    expect(sectionNames()).toEqual(['primary', 'explore', 'more', 'report'])
  })
})

describe('sidebar, degraded', () => {
  beforeEach(() => {
    loadFixture('logged-in')
  })

  it.each([
    ['#sections', () => container().removeAttribute('id')],
    ['the primary section', () => link('/').removeAttribute('href')],
  ])('changes nothing and does not throw without %s', async (_, breakIt) => {
    breakIt()
    const html = document.body.innerHTML

    expect(mount()).toBe(false)
    await untilEarlierStorageReadsResolve()

    expect(mount()).toBe(false)
    expect(document.body.innerHTML).toBe(html)
  })

  it('does nothing without a drawer', () => {
    document.body.innerHTML = ''

    expect(mount()).toBe(false)
  })

  it('mounts despite malformed stored collections', async () => {
    localStorage.setItem('yt-collections', '{not json')
    await mounted()

    expect(collapsible('collections')).not.toBeNull()
    expect($$('a[collection]')).toHaveLength(0)
  })
})

describe('sidebar, single-section layout', () => {
  const guideItems = () =>
    Array.from(
      $('#sections #items').children,
      (child) =>
        (child.classList.contains('ytr-collapsible')
          ? collapsibleName(child)
          : undefined) ?? child.querySelector('a')!.title,
    )
  const subscriptionsItem = () =>
    link('/feed/subscriptions').closest('#items > *')!

  const SINGLE_SECTION_FIXTURES: Record<Auth, DocumentFragment> = {
    'logged-in': parseFixture('home/2026-12-26-logged-in.html'),
    'logged-out': parseFixture('home/2026-12-26-logged-out.html'),
  }

  function loadSingleSection(auth: Auth): void {
    loadPage(SINGLE_SECTION_FIXTURES[auth])
  }

  describe('signed in', () => {
    beforeEach(() => {
      loadSingleSection('logged-in')
    })

    it('inserts Collections before Subscriptions and keeps the order YouTube ships', async () => {
      await mounted()

      expect(guideItems()).toEqual([
        'Home',
        'Shorts',
        'You',
        'collections',
        'Subscriptions',
        'More',
      ])
      expect(headerOf('collections').textContent).toBe('Collections')
      expect(collapsible('collections').nextElementSibling).toBe(
        subscriptionsItem(),
      )
    })

    it('leaves the native sections visible and unmarked, channels included', async () => {
      await mounted()

      $$('#sections #items > :not(.ytr-collapsible)').forEach((item) => {
        expect(hidden(item)).toBe(false)
        expect(item.hasAttribute('data-ytr-section')).toBe(false)
      })
      expect(container().hasAttribute('data-ytr-sidebar')).toBe(false)
      expect($$('[data-ytr-hidden]')).toHaveLength(0)
      expect($$('a[href^="/@channel-"]')).toHaveLength(7)
      expect(collapsibles()).toEqual([collapsible('collections')])
    })

    it('anchors on the link, whatever element holds it', async () => {
      const plain = document.createElement('ytd-guide-entry-renderer')
      const subscriptionsLink = link('/feed/subscriptions')
      subscriptionsItem().replaceWith(plain)
      plain.append(subscriptionsLink)

      await mounted()

      expect(collapsible('collections').nextElementSibling).toBe(plain)
    })

    it('builds the extension Collections row: link title, divider, chevron button', async () => {
      await mounted()
      const row = headerOf('collections')
      const wrapper = collapsible('collections')
      const trigger = wrapper.querySelector<HTMLButtonElement>(
        '.ytr-collapsible__toggle',
      )!

      expect(row.parentElement?.className).toBe('ytr-collapsible__title')
      expect(wrapper.querySelector('.ytr-collapsible__divider')).not.toBeNull()
      expect(row.tagName).toBe('A')
      expect(row.getAttribute('href')).toBe('/feed/channels')
      expect(row.hasAttribute('aria-expanded')).toBe(false)
      expect(trigger.getAttribute('type')).toBe('button')
      expect(trigger.getAttribute('aria-label')).toBe('Collections')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      trigger.click()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      trigger.click()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('does not toggle Collections when its link is clicked', async () => {
      await mounted()
      vi.spyOn(window.location, 'href', 'set').mockImplementation(() => {})

      headerOf('collections').click()

      expect(isOpen('collections')).toBe(false)
    })

    it('toggles Collections from the chevron and stores its state', async () => {
      await mounted()

      collapsible('collections')
        .querySelector<HTMLButtonElement>('.ytr-collapsible__toggle')!
        .click()

      expect(isOpen('collections')).toBe(true)
      await vi.waitFor(
        async () =>
          expect((await readSidebarCollapsibles()).collections).toBe(true),
        WAIT,
      )
    })

    it('is idempotent: same DOM, one Collections', async () => {
      await mounted()
      const html = document.body.innerHTML

      mount()
      mount()
      await untilEarlierStorageReadsResolve()

      expect(document.body.innerHTML).toBe(html)
      expect(collapsiblesNamed('collections')).toHaveLength(1)
    })

    it('builds Collections again when YouTube drops it from the guide', async () => {
      await mounted()
      const dropped = collapsible('collections')

      await afterMutations(container(), () => dropped.remove())

      await vi.waitFor(
        () => expect(collapsiblesNamed('collections')).toHaveLength(1),
        WAIT,
      )
      expect(collapsible('collections')).not.toBe(dropped)
      expect(collapsible('collections').nextElementSibling).toBe(
        subscriptionsItem(),
      )
    })

    it('builds Collections again when YouTube moves Subscriptions away from it', async () => {
      await mounted()
      const stale = collapsible('collections')

      await afterMutations(container(), () =>
        subscriptionsItem().after(stale),
      )

      await vi.waitFor(
        () => expect(collapsible('collections')).not.toBe(stale),
        WAIT,
      )
      expect(collapsiblesNamed('collections')).toHaveLength(1)
      expect(collapsible('collections').nextElementSibling).toBe(
        subscriptionsItem(),
      )
    })

    it('resets the collection filter when the native Subscriptions link is clicked', async () => {
      await mounted()
      const refreshes = countRouteRefreshes()
      link('/feed/subscriptions').addEventListener('click', (event) =>
        event.preventDefault(),
      )

      link('/feed/subscriptions').click()

      await flushRouteRefreshes()
      expect(refreshes()).toBe(1)
    })

    it.each([
      ['ctrl', { ctrlKey: true }],
      ['meta', { metaKey: true }],
      ['shift', { shiftKey: true }],
      ['middle', { button: 1 }],
    ])('keeps the collection filter on a %s click of the native Subscriptions link', async (_, init) => {
      await mounted()
      const refreshes = countRouteRefreshes()
      link('/feed/subscriptions').addEventListener('click', (event) =>
        event.preventDefault(),
      )

      link('/feed/subscriptions').dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, ...init }),
      )

      expect(refreshes()).toBe(0)
    })

    it('stops listening to the native Subscriptions link on abort', async () => {
      await mounted()
      controller.abort()
      const refreshes = countRouteRefreshes()
      link('/feed/subscriptions').addEventListener('click', (event) =>
        event.preventDefault(),
      )

      link('/feed/subscriptions').click()

      expect(refreshes()).toBe(0)
    })

    it('restores the page on abort and mounts again afterwards', async () => {
      const original = document.body.innerHTML
      await mounted()

      controller.abort()

      expect(document.body.innerHTML).toBe(original)
      controller = new AbortController()
      await mounted()
      expect(guideItems()).toContain('collections')
    })

    it('adds nothing without the Subscriptions link', async () => {
      link('/feed/subscriptions').removeAttribute('href')
      const html = document.body.innerHTML

      mount()
      await untilEarlierStorageReadsResolve()

      expect(mount()).toBe(true)
      expect(cloneWithoutHooks(document.body).innerHTML).toBe(html)
    })

    describe('native collapsibles', () => {
      const PART_HOOKS = [
        'data-ytr-native-collapsible-header',
        'data-ytr-native-collapsible-entry',
        'data-ytr-native-collapsible-toggle',
        'data-ytr-native-collapsible-items',
      ]
      const hookedParts = (native: Element) =>
        PART_HOOKS.filter((hook) => native.querySelector(`[${hook}]`))

      it('hooks every part of You, Subscriptions and More, and Show more', async () => {
        await mounted()

        expect(natives()).toHaveLength(3)
        natives().forEach((native) =>
          expect(hookedParts(native)).toEqual(PART_HOOKS),
        )
        expect($$('[data-ytr-native-collapsible-expander]')).toHaveLength(1)
        expect($$('[data-ytr-native-collapsible-wrapper]')).toHaveLength(3)
        expect($$('[data-ytr-native-collapsible-toggle-icon]')).toHaveLength(3)
        expect(
          $$('ytd-guide-entry-renderer [data-ytr-single-section-entry-icon]').length,
        ).toBeGreaterThan(0)
        expect($$('ytd-guide-entry-renderer[data-ytr-single-section-entry]').length).toBe(
          $$('ytd-guide-entry-renderer').length,
        )
      })

      it('hooks the entry labels and follows the drawer collapse state', async () => {
        const drawer = $('tp-yt-app-drawer')
        drawer.setAttribute('persistent', '')
        drawer.setAttribute('opened', '')
        await mounted()

        expect($$('[data-ytr-single-section-entry-label]').length).toBeGreaterThan(0)
        expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(false)

        drawer.removeAttribute('opened')
        await vi.waitFor(
          () =>
            expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(true),
          WAIT,
        )

        drawer.setAttribute('opened', '')
        await vi.waitFor(
          () =>
            expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(false),
          WAIT,
        )

        drawer.removeAttribute('opened')
        await vi.waitFor(
          () =>
            expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(true),
          WAIT,
        )
        controller.abort()
        expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(false)
      })

      it('marks the drawer collapsed as soon as YouTube starts collapsing it', async () => {
        const drawer = $('tp-yt-app-drawer')
        drawer.setAttribute('persistent', '')
        drawer.setAttribute('opened', '')
        await mounted()

        drawer.setAttribute('mini-guide-transition', 'collapse')
        await vi.waitFor(
          () =>
            expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(true),
          WAIT,
        )
        expect(drawer.hasAttribute('opened')).toBe(true)

        drawer.setAttribute('mini-guide-transition', 'expand')
        await vi.waitFor(
          () =>
            expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(false),
          WAIT,
        )
      })

      it('does not mark an overlay drawer as collapsed when it is closed', async () => {
        const drawer = $('tp-yt-app-drawer')
        drawer.removeAttribute('persistent')
        drawer.removeAttribute('opened')
        await mounted()

        expect(drawer.hasAttribute('data-ytr-guide-collapsed')).toBe(false)
      })

      it('leaves the native toggle and link to YouTube', async () => {
        await mounted()
        const toggle = $('[data-ytr-native-collapsible-toggle]')
        const nativeHandler = vi.fn()
        toggle.addEventListener('click', nativeHandler)

        toggle.click()

        expect(nativeHandler).toHaveBeenCalledTimes(1)
        expect(toggle.getAttribute('aria-expanded')).toBe('false')

        const youLink = link('/feed/you')
        const linkHandler = vi.fn((event: Event) => event.preventDefault())
        youLink.addEventListener('click', linkHandler)
        youLink.click()
        expect(linkHandler).toHaveBeenCalledTimes(1)
      })

      it('hooks nothing on a collapsible that is missing a part, while its siblings stay hooked', async () => {
        $('#expander-collapser-button').remove()

        await mounted()

        expect(natives()).toHaveLength(2)
        const broken = $$('ytd-guide-collapsible-section-entry-renderer').find(
          (native) => !isHookedNative(native),
        )!
        expect(collectHookNames('data-ytr-', broken)).toEqual([])
      })

      it('hooks nothing on a collapsible whose toggle is hidden', async () => {
        $('#expander-collapser-button').setAttribute('hidden', '')

        await mounted()

        expect(natives()).toHaveLength(2)
        const hiddenToggle = $('#expander-collapser-button')
        expect(
          collectHookNames('data-ytr-', hiddenToggle.parentElement!),
        ).toEqual([])
      })

      it('drops the hooks of a collapsible that breaks after being hooked, keeping its siblings', async () => {
        await mounted()
        expect(natives()).toHaveLength(3)
        const toggle = natives()[0]!.querySelector('[data-ytr-native-collapsible-toggle]')!
        const broken = natives()[0]!

        await afterMutations(container(), () => {
          toggle.setAttribute('hidden', '')
          document.body.append(document.createElement('div'))
          broken.append(document.createElement('div'))
        })

        await vi.waitFor(() => expect(natives()).toHaveLength(2), WAIT)
        expect(collectHookNames('data-ytr-native', broken)).toEqual([])
        expect(isHookedNative(broken)).toBe(false)
      })

      it('hooks a collapsible YouTube renders later', async () => {
        await mounted()
        const more = natives()[2]!
        const late = cloneWithoutHooks(more)

        await afterMutations(container(), () => more.after(late))

        await vi.waitFor(() => expect(natives()).toHaveLength(4), WAIT)
      })
    })
  })

  describe('a classic guide still rendering', () => {
    it.each<Auth>(['logged-out', 'logged-in'])(
      'builds no Collections while only the first section is there, and marks the sections once the rest arrives (%s)',
      async (auth) => {
        loadFixture(auth)
        const rest = $$('#sections > ytd-guide-section-renderer').slice(1)
        rest.forEach((item) => item.remove())

        await mounted()
        await vi.waitFor(
          () =>
            expect(container().hasAttribute('data-ytr-sidebar')).toBe(true),
          WAIT,
        )
        expect(collapsiblesNamed('collections')).toHaveLength(0)
        await afterMutations(container(), () =>
          container().append(...rest),
        )

        await vi.waitFor(
          () =>
            expect($$('[data-ytr-section]').length).toBeGreaterThan(1),
          WAIT,
        )
        expect(collapsiblesNamed('collections')).toHaveLength(
          auth === 'logged-in' ? 1 : 0,
        )
        expect(container().hasAttribute('data-ytr-sidebar')).toBe(true)
      },
    )
  })

  describe('signed out', () => {
    it('hooks More and drops every hook on abort', async () => {
      loadSingleSection('logged-out')
      const html = document.body.innerHTML
      mount()
      await untilEarlierStorageReadsResolve()
      mount()

      expect(natives()).toHaveLength(1)

      controller.abort()

      expect(document.body.innerHTML).toBe(html)
    })

    it('adds nothing and leaves YouTube untouched', async () => {
      loadSingleSection('logged-out')
      const html = document.body.innerHTML

      mount()
      await untilEarlierStorageReadsResolve()

      expect(mount()).toBe(true)
      expect(cloneWithoutHooks(document.body).innerHTML).toBe(html)
    })
  })
})

describe('sidebar clicks with the router running', () => {
  const PAGES =
    '<ytd-browse page-subtype="subscriptions"></ytd-browse><ytd-browse page-subtype="subscriptions-channels"></ytd-browse>'
  let subscriptionsSeen: (string | null)[]
  let collectionsMounts: number

  const subscriptions: Feature = {
    name: 'subscriptions',
    routes: ['subscriptions'],
    mount: () => {
      subscriptionsSeen.push(pageState.selectedCollection)
      pageState.lastSelectedCollection = pageState.selectedCollection
      return true
    },
  }
  const collections: Feature = {
    name: 'collections',
    routes: ['collections'],
    mount: () => {
      collectionsMounts++
      return true
    },
  }

  async function mountedWithRouter(path: string) {
    loadFixture('logged-in')
    $('#page-manager').insertAdjacentHTML('beforeend', PAGES)
    storeCollections()
    visitPage(path)
    startRouter([sidebar, subscriptions, collections], controller.signal)
    await vi.waitFor(
      () => expect(collapsible('collections')).not.toBeNull(),
      WAIT,
    )
    await flushRouteRefreshes()
    subscriptionsSeen = []
    collectionsMounts = 0
  }

  const preventNativeNavigation = (href: string) =>
    link(href).addEventListener('click', (event) => event.preventDefault())

  const clickGaming = () =>
    collapsible('collections')
      .querySelector<HTMLElement>('a[collection="Gaming"]')!
      .click()

  it('mounts Subscriptions once with the clicked collection when already on it', async () => {
    await mountedWithRouter('/feed/subscriptions')
    preventNativeNavigation('/feed/subscriptions')

    clickGaming()
    await flushRouteRefreshes()

    expect(subscriptionsSeen).toEqual(['Gaming'])
    expect(pageState.lastSelectedCollection).toBe('Gaming')
    expect(pageState.selectedCollection).toBeNull()
  })

  it('mounts Subscriptions once with the clicked collection when YouTube navigates without a native link', async () => {
    await mountedWithRouter('/feed/subscriptions')
    link('/feed/subscriptions').removeAttribute('href')
    let started = 0
    $('ytd-app').addEventListener('yt-navigate', () => {
      started++
      window.dispatchEvent(new Event('yt-navigate-start'))
    })

    clickGaming()
    await vi.waitFor(() => expect(started).toBe(1), WAIT)
    for (let turn = 0; turn < 3; turn++) await flushRouteRefreshes()

    expect(subscriptionsSeen).toEqual(['Gaming'])
    expect(pageState.lastSelectedCollection).toBe('Gaming')
  })

  it('keeps the clicked collection for Subscriptions while leaving another page', async () => {
    await mountedWithRouter('/')
    preventNativeNavigation('/feed/subscriptions')

    clickGaming()
    await flushRouteRefreshes()
    expect(pageState.selectedCollection).toBe('Gaming')

    visitPage('/feed/subscriptions')
    window.dispatchEvent(new Event('yt-navigate-finish'))

    expect(subscriptionsSeen).toEqual(['Gaming'])
    expect(pageState.lastSelectedCollection).toBe('Gaming')
  })

  it('routes the Collections page once and keeps the handoff when opening the Collections tab from it', async () => {
    await mountedWithRouter('/feed/channels')
    const native = link('/feed/subscriptions').cloneNode(true) as HTMLElement
    native.setAttribute('href', '/feed/channels')
    link('/feed/subscriptions').after(native)
    native.addEventListener('click', (event) => event.preventDefault())

    headerOf('collections').click()
    await vi.waitFor(() => expect(collectionsMounts).toBe(1), WAIT)
    await flushRouteRefreshes()

    expect(collectionsMounts).toBe(1)
    expect(await fakeBrowser.storage.local.get(null)).toHaveProperty(
      'collectionsPageHandoff',
    )
  })
})
