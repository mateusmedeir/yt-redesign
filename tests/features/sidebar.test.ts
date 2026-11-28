import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { upsertCollectionCallback } from '../../src/features/collections/list'
import sidebar from '../../src/features/sidebar'
import { updateEndpointsState } from '../../src/features/sidebar/endpoint'
import { writeSidebarCollapsibles } from '../../src/storage/sidebar'
import { pageState } from '../../src/utils/page-state'

type Auth = 'logged-in' | 'logged-out'

const fixture = (auth: Auth) =>
  readFileSync(`tests/fixtures/home/2026-11-28-${auth}.html`, 'utf8')

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E & HTMLElement>(selector)!
const $$ = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))

const container = () => $('#sections')
const collapsible = (name: string) => $(`[data-ytr-collapsible="${name}"]`)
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

/** Mounts and waits until the stored state is read and the guide rebuilt. */
async function mounted() {
  mount()
  await vi.waitFor(() => expect(mount()).toBe(true))
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function storeCollections() {
  localStorage.setItem('yt-collections', JSON.stringify({ Gaming: {} }))
}

beforeEach(() => {
  fakeBrowser.reset()
  vi.restoreAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  localStorage.clear()
  pageState.url = null
  pageState.lastSelectedCollection = null
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
  document.body.innerHTML = ''
})

describe('sidebar, signed in', () => {
  beforeEach(() => {
    document.body.innerHTML = fixture('logged-in')
  })

  it('builds Explore after Shorts, then Collections and Subscriptions', async () => {
    await mounted()

    const primary = section('primary').querySelector('#items')!
    expect(
      Array.from(primary.children).map(
        (child) =>
          (child as HTMLElement).dataset.ytrCollapsible ??
          child.querySelector('a')!.title,
      ),
    ).toEqual(['Home', 'Shorts', 'explore'])
    expect(
      Array.from(
        section('subscriptions').querySelectorAll<HTMLElement>(
          '[data-ytr-collapsible]',
        ),
      ).map((el) => el.dataset.ytrCollapsible),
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
    style.textContent = ['src/global.css', 'src/features/sidebar/style.css']
      .map((file) => readFileSync(file, 'utf8'))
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
    const css = readFileSync('src/features/sidebar/style.css', 'utf8')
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

  it('hands the Collections tab and a clicked collection over to their pages', async () => {
    storeCollections()
    await mounted()
    link('/feed/subscriptions').addEventListener('click', (e) =>
      e.preventDefault(),
    )

    collapsible('collections')
      .querySelector<HTMLElement>('a[collection="Gaming"]')!
      .click()
    expect(localStorage.getItem('yt-collection-selected')).toBe('Gaming')

    // No native link to /feed/channels: the page itself navigates.
    const assign = vi
      .spyOn(window.location, 'href', 'set')
      .mockImplementation(() => {})
    headerOf('collections').click()
    expect(localStorage.getItem('ytr-selected-collections-tab')).toBe(
      'collections',
    )
    expect(assign).toHaveBeenCalledWith('/feed/channels')
  })

  it('lets the collections feature refresh the sidebar list', async () => {
    await mounted()
    storeCollections()
    document.body.insertAdjacentHTML(
      'beforeend',
      '<ytd-browse page-subtype="subscriptions-channels"><div id="primary"><div></div></div></ytd-browse>',
    )

    upsertCollectionCallback()
    const list = $('.collapsible-content .yt-collections__content')

    expect(list.closest('[data-ytr-collapsible]')).toBe(
      collapsible('collections'),
    )
    expect(list.querySelector('a[collection="Gaming"]')).not.toBeNull()
  })

  const activeLabels = () =>
    $$('a.ytr-endpoint--active').map((el) => el.textContent)

  it('marks the header active despite query strings and a trailing slash', async () => {
    await mounted()

    pageState.url = 'https://www.youtube.com/feed/subscriptions/?flow=2'
    updateEndpointsState()
    expect(activeLabels()).toEqual(['Subscriptions'])

    pageState.url = 'https://www.youtube.com/feed/channels?x=1'
    updateEndpointsState()
    expect(activeLabels()).toEqual(['Collections'])
  })

  it('marks the selected collection instead of Subscriptions', async () => {
    storeCollections()
    await mounted()

    pageState.url = 'https://www.youtube.com/feed/subscriptions'
    pageState.lastSelectedCollection = 'Gaming'
    updateEndpointsState()

    expect(activeLabels()).toEqual(['Gaming'])
  })

  it('tells playlists apart by their list parameter only', () => {
    document.body.innerHTML = `
      <a class="ytr-endpoint" href="/playlist?list=WL">Watch later</a>
      <a class="ytr-endpoint" href="/playlist?list=LL">Liked videos</a>`

    pageState.url = 'https://www.youtube.com/playlist?list=LL&si=abc'
    updateEndpointsState()

    expect(activeLabels()).toEqual(['Liked videos'])
  })

  it('clears every active endpoint when the URL is null', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a class="ytr-endpoint ytr-endpoint--active" href="/null">null</a>',
    )
    await mounted()
    pageState.url = null
    updateEndpointsState()

    expect(activeLabels()).toEqual([])
  })

  it('is idempotent: same DOM and a single click listener', async () => {
    await mounted()
    const html = document.body.innerHTML

    mount()
    mount()
    await settle()

    expect(document.body.innerHTML).toBe(html)
    chevron('subscriptions').click()
    expect(isOpen('subscriptions')).toBe(true)
  })

  it('builds once when mounted again before the stored state is read', async () => {
    mount()
    mount()
    await mounted()

    expect($$('[data-ytr-collapsible]')).toHaveLength(3)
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
    expect($$('[data-ytr-collapsible]')).toHaveLength(3)
  })

  it('does nothing when aborted before the stored state is read', async () => {
    const original = document.body.innerHTML
    mount()
    controller.abort()
    await settle()

    expect(document.body.innerHTML).toBe(original)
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

    await vi.waitFor(() =>
      expect(
        items
          .querySelector('ytd-guide-collapsible-section-entry-renderer')!
          .hasAttribute('data-ytr-hidden'),
      ).toBe(true),
    )
    mount()
    expect($$('[data-ytr-collapsible]')).toHaveLength(3)
    expect(
      collapsible('subscriptions').querySelector('a[title="Channel New"]'),
    ).not.toBeNull()
  })

  it('builds Subscriptions when YouTube renders its section late', async () => {
    const late = $$('ytd-guide-section-renderer')[1]!
    const next = late.nextSibling
    late.remove()
    await mounted()
    expect($$('[data-ytr-collapsible]')).toHaveLength(1)

    container().insertBefore(late, next)
    mount()

    expect($$('[data-ytr-collapsible]')).toHaveLength(3)
  })

  it('rebuilds when YouTube replaces the guide inside the drawer', async () => {
    const renderer = $('ytd-guide-renderer')
    const markup = renderer.outerHTML
    await mounted()

    $('ytd-guide-renderer').outerHTML = markup
    await mounted()

    expect($$('[data-ytr-collapsible]')).toHaveLength(3)
  })

  it('keeps one live session across two rebuilds, and abort cleans everything', async () => {
    const original = document.body.innerHTML
    const markup = $('ytd-guide-renderer').outerHTML
    const subscriptionsItems = () =>
      collapsible('subscriptions').querySelector('#items')!
    /** What a YouTube re-render does: a new header, not hidden yet. */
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

    // The replaced sessions are torn down: nothing of ours left, no observer.
    const stale = detached.map(({ items }) => restamp(items))
    const live = restamp(subscriptionsItems())
    await vi.waitFor(() =>
      expect(live.hasAttribute('data-ytr-hidden')).toBe(true),
    )
    expect(
      stale.map((header) => header.hasAttribute('data-ytr-hidden')),
    ).toEqual([false, false])
    detached.forEach(({ guide }) => {
      expect(guide.querySelector('[data-ytr-collapsible]')).toBeNull()
      expect(guide.querySelector('[data-ytr-section]')).toBeNull()
    })

    const liveItems = subscriptionsItems()
    live.remove()
    controller.abort()

    expect(document.body.innerHTML).toBe(original)
    const afterAbort = restamp(liveItems)
    await settle()
    expect(afterAbort.hasAttribute('data-ytr-hidden')).toBe(false)
  })

  it('waits for a guide that is not rendered yet, then stops observing', async () => {
    const sections = container()
    const markup = sections.innerHTML
    sections.innerHTML = ''
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    mount()
    await settle()
    expect(disconnect).not.toHaveBeenCalled()

    sections.innerHTML = markup
    await vi.waitFor(() => expect($$('[data-ytr-collapsible]')).toHaveLength(3))
    expect(disconnect).toHaveBeenCalled()
  })

  it('disconnects the waiting observer on abort', async () => {
    const sections = container()
    const markup = sections.innerHTML
    sections.innerHTML = ''
    mount()
    await settle()

    controller.abort()
    sections.innerHTML = markup
    await settle()

    expect($$('[data-ytr-collapsible]')).toHaveLength(0)
    expect(container().hasAttribute('data-ytr-sidebar')).toBe(false)
  })
})

describe('sidebar, stored state', () => {
  beforeEach(() => {
    document.body.innerHTML = fixture('logged-in')
  })

  it('starts everything closed when nothing is stored', async () => {
    await mounted()

    expect(['explore', 'collections', 'subscriptions'].filter(isOpen)).toEqual([])
  })

  it('renders each collapsible in its stored state', async () => {
    await writeSidebarCollapsibles({
      explore: true,
      collections: false,
      subscriptions: true,
    })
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

    await vi.waitFor(async () =>
      expect(await fakeBrowser.storage.local.get('sidebarCollapsibles')).toEqual(
        {
          sidebarCollapsibles: {
            explore: true,
            collections: true,
            subscriptions: false,
          },
        },
      ),
    )
    expect(localStorage.length).toBe(0)
  })

  it('mounts closed when the stored state cannot be read', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'get').mockRejectedValue(new Error('x'))
    await mounted()

    expect(isOpen('explore')).toBe(false)
  })
})

describe('sidebar, signed out', () => {
  beforeEach(() => {
    document.body.innerHTML = fixture('logged-out')
  })

  it('builds only Explore after Shorts and keeps the native entries visible', async () => {
    await mounted()

    expect($$('[data-ytr-collapsible]')).toEqual([collapsible('explore')])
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
    document.body.innerHTML = fixture('logged-in')
  })

  it.each([
    ['#sections', () => container().removeAttribute('id')],
    ['the primary section', () => link('/').removeAttribute('href')],
    [
      'the Explore section',
      () => $$('ytd-guide-section-renderer')[3]!.remove(),
    ],
    [
      'the Explore title',
      () => $('h3:not([hidden])').setAttribute('hidden', ''),
    ],
  ])('changes nothing and does not throw without %s', async (_, breakIt) => {
    breakIt()
    const html = document.body.innerHTML

    expect(mount()).toBe(false)
    await settle()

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
