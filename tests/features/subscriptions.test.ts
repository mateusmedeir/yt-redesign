import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { collectionsState } from '../../src/features/collections/state'
import subscriptionsFeature from '../../src/features/subscriptions'
import { loadChannelToCollectionsMap } from '../../src/features/subscriptions/channel-map'
import { mountSubscriptionsHeader } from '../../src/features/subscriptions/header'
import { mountSubscriptionsVideos } from '../../src/features/subscriptions/videos'
import { pageState } from '../../src/utils/page-state'
import { loadPage, parseFixture, readSource } from '../page'
import { afterMutations, WAIT } from '../wait'

const SUBSCRIPTIONS_PAGE = parseFixture('subscriptions/2026-11-28.html')
const FIXTURES = {
  'subscriptions/2026-11-28.html': SUBSCRIPTIONS_PAGE,
  'subscriptions/2026-12-26.html': parseFixture('subscriptions/2026-12-26.html'),
  'channel/2026-12-26.html': parseFixture('channel/2026-12-26.html'),
  'home/2026-12-26-logged-out.html': parseFixture('home/2026-12-26-logged-out.html'),
}

const cached = (name: keyof typeof FIXTURES) => FIXTURES[name]

function loadFixture(): void {
  loadPage(SUBSCRIPTIONS_PAGE)
}

function createLockupCard(channelName: string): HTMLElement {
  const item = document.createElement('ytd-rich-item-renderer')
  const host = document.createElement('div')
  host.className = 'ytLockupViewModelHost'
  const row = document.createElement('div')
  row.className = 'ytContentMetadataViewModelMetadataRow'
  const link = document.createElement('a')
  link.className = 'ytAttributedStringLink'
  link.textContent = channelName
  row.appendChild(link)
  host.appendChild(row)
  item.appendChild(host)
  return item
}

function createLockupWithBylineRow(bylineTexts: string[]): {
  item: HTMLElement
  lockup: HTMLElement
  row: HTMLElement
} {
  const item = document.createElement('ytd-rich-item-renderer')
  const lockup = document.createElement('div')
  lockup.className = 'ytLockupViewModelHost'
  const metadata = document.createElement('yt-content-metadata-view-model')
  const row = document.createElement('div')
  row.className = 'ytContentMetadataViewModelMetadataRow'
  row.setAttribute('role', 'group')
  for (const text of bylineTexts) {
    const name = document.createElement('span')
    name.setAttribute('role', 'text')
    name.textContent = text
    row.appendChild(name)
  }
  metadata.appendChild(row)
  lockup.appendChild(metadata)
  item.appendChild(lockup)
  return { item, lockup, row }
}

function createCollaborationCard(
  bylineTexts: string[],
  channelCount = bylineTexts.length,
): HTMLElement {
  const { item, lockup, row } = createLockupWithBylineRow(bylineTexts)
  const avatarStack = document.createElement('yt-avatar-stack-view-model')
  for (let index = 0; index < channelCount; index++) {
    avatarStack.appendChild(document.createElement('avatar-view-model'))
  }
  lockup.prepend(avatarStack)
  const views = document.createElement('span')
  views.setAttribute('role', 'text')
  views.setAttribute('aria-label', '1 thousand views')
  views.textContent = '1K'
  row.appendChild(views)
  return item
}

function selectionOfCard(
  card: HTMLElement,
  collection: string,
  channelNames: string[],
): string | null {
  loadFixture()
  collectionsState.collections = {
    [collection]: Object.fromEntries(
      channelNames.map((name) => [name, { subscribers: '1K', img: '', url: '' }]),
    ),
  }
  subscriptionsGrid().appendChild(card)
  mountSubscriptionsVideos(collection, new AbortController().signal)
  return card.getAttribute('is-collection-selected')
}

function subscriptionsGrid(): Element {
  return document.querySelector(
    'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
  )!
}

function collaborationCardOfFixture(): Element {
  return document
    .querySelector('yt-avatar-stack-view-model')!
    .closest('ytd-rich-item-renderer')!
}

const mountContext = () => ({
  route: 'subscriptions' as const,
  signal: new AbortController().signal,
})

beforeEach(() => {
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
  loadChannelToCollectionsMap()
})

describe('subscriptions feature null safety and resilient observers', () => {
  it('mounts on the subscriptions fixture and marks videos matching the selected collection', () => {
    loadFixture()
    localStorage.setItem(
      'yt-collections',
      JSON.stringify({
        Focus: {
          'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
        },
      }),
    )
    pageState.selectedCollection = 'Focus'

    expect(subscriptionsFeature.mount(mountContext())).toBe(true)

    const items = Array.from(
      document.querySelectorAll('ytd-rich-item-renderer'),
    )
    const selectedItems = items.filter(
      (item) => item.getAttribute('is-collection-selected') === 'true',
    )
    const unselectedItems = items.filter(
      (item) => item.getAttribute('is-collection-selected') === 'false',
    )

    expect(selectedItems.length).toBeGreaterThan(0)
    expect(unselectedItems.length).toBeGreaterThan(0)
    expect(
      document.querySelector('.ytr-subscriptions__title-text')?.textContent,
    ).toBe('Focus')
  })

  it('rebuilds an incomplete existing subscriptions header without throwing', () => {
    loadFixture()
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    const brokenHeader = document.createElement('div')
    brokenHeader.className = 'ytr-subscriptions__header'
    grid.parentElement!.insertBefore(brokenHeader, grid)

    pageState.selectedCollection = 'Tech'

    expect(mountSubscriptionsHeader()).toBe(true)
    expect(
      document.querySelectorAll('.ytr-subscriptions__header'),
    ).toHaveLength(1)
    expect(
      document.querySelector('.ytr-subscriptions__title-text')?.textContent,
    ).toBe('Tech')
    expect(
      document.querySelector('.ytr-subscriptions__manage-collection'),
    ).not.toBeNull()
  })

  it('keeps observing after mounting with no collections so later collections mark new videos', async () => {
    loadFixture()
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!

    expect(mountSubscriptionsVideos('Late', new AbortController().signal)).toBe(true)

    grid.appendChild(createLockupCard('Channel A'))
    await Promise.resolve()

    collectionsState.collections = {
      Late: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadChannelToCollectionsMap()

    const appendedCard = createLockupCard('Channel A')
    grid.appendChild(appendedCard)

    await vi.waitFor(
      () => {
        expect(appendedCard.getAttribute('collections')).toBe('Late')
        expect(appendedCard.getAttribute('is-collection-selected')).toBe('true')
      },
      WAIT,
    )
  })

  it('marks only the appended cards and leaves the marked ones alone', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadFixture()
    const grid = subscriptionsGrid()
    const markedCard = createLockupCard('Channel A')
    grid.appendChild(markedCard)
    mountSubscriptionsVideos('Focus', new AbortController().signal)
    markedCard.setAttribute('collections', 'stale')

    const batch = document.createElement('div')
    const batchCards = [createLockupCard('Channel A'), createLockupCard('Channel A')]
    batch.append(...batchCards)
    grid.appendChild(batch)

    await vi.waitFor(
      () =>
        expect(batchCards.map((card) => card.getAttribute('collections'))).toEqual(
          ['Focus', 'Focus'],
        ),
      WAIT,
    )
    expect(markedCard.getAttribute('collections')).toBe('stale')
  })

  it('re-marks a marked card whose channel changes in place and leaves other marked cards alone', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
      Other: {
        'Channel B': { subscribers: '100K', img: '', url: '/@channel-b' },
      },
    }
    loadFixture()
    const recycledCard = createLockupCard('Channel A')
    const untouchedCard = createLockupCard('Channel A')
    subscriptionsGrid().append(recycledCard, untouchedCard)
    mountSubscriptionsVideos('Focus', new AbortController().signal)
    untouchedCard.setAttribute('collections', 'stale')
    expect(recycledCard.getAttribute('is-collection-selected')).toBe('true')

    recycledCard.querySelector('a')!.textContent = 'Channel B'

    await vi.waitFor(() => {
      expect(recycledCard.getAttribute('collections')).toBe('Other')
      expect(recycledCard.getAttribute('is-collection-selected')).toBe('false')
    }, WAIT)
    expect(untouchedCard.getAttribute('collections')).toBe('stale')
  })

  it('marks a card whose channel link is rendered after the card was inserted', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadFixture()
    mountSubscriptionsVideos('Focus', new AbortController().signal)
    const hydratedCard = createLockupCard('Channel A')
    const hydratedContent = hydratedCard.firstElementChild!
    hydratedContent.remove()
    subscriptionsGrid().appendChild(hydratedCard)
    await Promise.resolve()
    expect(hydratedCard.hasAttribute('collections')).toBe(false)

    hydratedCard.appendChild(hydratedContent)

    await vi.waitFor(
      () => expect(hydratedCard.getAttribute('collections')).toBe('Focus'),
      WAIT,
    )
  })

  it('matches a channel name wrapped in Arabic letter marks', () => {
    loadFixture()
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    collectionsState.collections = {
      Late: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadChannelToCollectionsMap()
    const card = createLockupCard('\u061cChannel A\u061c')
    grid.appendChild(card)

    mountSubscriptionsVideos('Late', new AbortController().signal)

    expect(card.getAttribute('collections')).toBe('Late')
  })

  it('stops marking new videos after the mount signal aborts', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadFixture()
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    const controller = new AbortController()
    expect(mountSubscriptionsVideos('Focus', controller.signal)).toBe(true)

    const cardBeforeAbort = createLockupCard('Channel A')
    grid.appendChild(cardBeforeAbort)
    await vi.waitFor(
      () => expect(cardBeforeAbort.getAttribute('collections')).toBe('Focus'),
      WAIT,
    )

    controller.abort()
    const cardAfterAbort = createLockupCard('Channel A')
    await afterMutations(grid, () => grid.appendChild(cardAfterAbort))

    expect(cardAfterAbort.hasAttribute('collections')).toBe(false)
  })

  it('selects a collaboration video when only the collaborating channel is in the collection', () => {
    loadFixture()
    collectionsState.collections = {
      Focus: {
        'Channel B': { subscribers: '100K', img: '', url: '/@channel-b' },
      },
    }

    expect(mountSubscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
    expect(
      collaborationCardOfFixture().getAttribute('is-collection-selected'),
    ).toBe('true')
  })

  it('hides a collaboration video when none of its channels is in the collection', () => {
    loadFixture()
    collectionsState.collections = {
      Focus: {
        'Channel Z': { subscribers: '100K', img: '', url: '/@channel-z' },
      },
    }

    expect(mountSubscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
    expect(
      collaborationCardOfFixture().getAttribute('is-collection-selected'),
    ).toBe('false')
  })

  it.each([
    ['e Curso em Vídeo'],
    ['and\u00a0Curso em Vídeo'],
    ['and \u2068Curso em Vídeo\u2069'],
    ['とCurso em Vídeo'],
  ])(
    'matches the collaborator in "%s" whatever the locale conjunction, spacing or bidi marks',
    (collaboratorText) => {
      const card = createCollaborationCard(['Codecon', collaboratorText])
      expect(selectionOfCard(card, 'Foco', ['Curso em Vídeo'])).toBe('true')
    },
  )

  it.each([['CodeTV'], ['とCodeTV']])(
    'does not match a saved channel that ends a word inside the collaborator "%s"',
    (collaboratorText) => {
      const card = createCollaborationCard(['Codecon', collaboratorText])
      expect(selectionOfCard(card, 'Foco', ['TV'])).toBe('false')
    },
  )

  it('matches a collaborator written without any conjunction', () => {
    const card = createCollaborationCard(['Codecon', 'Curso em Vídeo'])
    expect(selectionOfCard(card, 'Foco', ['Curso em Vídeo'])).toBe('true')
  })

  it('matches saved names with irregular spaces and a main channel wrapped in bidi isolates', () => {
    const collaborationCard = createCollaborationCard(['Codecon', 'and Foo Bar'])
    expect(selectionOfCard(collaborationCard, 'Foco', ['Foo\u00a0Bar'])).toBe(
      'true',
    )

    const isolatedMainChannel = createCollaborationCard([
      '\u2068Curso em Vídeo\u2069',
      'and Codecon',
    ])
    expect(
      selectionOfCard(isolatedMainChannel, 'Foco', ['Curso em Vídeo']),
    ).toBe('true')
  })

  it('reads collaborators only from the first byline row', () => {
    const card = createCollaborationCard(['Codecon', 'e Curso em Vídeo'])
    const secondRow = document.createElement('div')
    secondRow.setAttribute('role', 'group')
    const unrelatedText = document.createElement('span')
    unrelatedText.setAttribute('role', 'text')
    unrelatedText.textContent = 'Vídeo'
    secondRow.appendChild(unrelatedText)
    card.querySelector('yt-content-metadata-view-model')!.appendChild(secondRow)

    expect(selectionOfCard(card, 'Foco', ['Vídeo'])).toBe('false')
  })

  it('does not match a saved channel whose name is only the last word of a collaborator', () => {
    const card = createCollaborationCard(['Codecon', 'e Curso em Vídeo'])
    expect(selectionOfCard(card, 'Foco', ['Vídeo'])).toBe('false')
  })

  it('does not match a one-letter channel against the fixture collaboration byline', () => {
    loadFixture()
    collectionsState.collections = {
      Focus: { B: { subscribers: '1K', img: '', url: '/@b' } },
    }

    mountSubscriptionsVideos('Focus', new AbortController().signal)
    expect(
      collaborationCardOfFixture().getAttribute('is-collection-selected'),
    ).toBe('false')
  })

  it('leaves a collaboration with channels hidden behind "and N more" visible when nothing matched', () => {
    const card = createCollaborationCard(['Codecon', 'and 2 more'], 3)
    expect(selectionOfCard(card, 'Foco', ['Other channel'])).toBeNull()
  })

  it('leaves a card without a channel link or avatar stack unmarked', () => {
    const { item: card } = createLockupWithBylineRow(['Members only'])

    expect(selectionOfCard(card, 'Foco', ['Curso em Vídeo'])).toBeNull()
  })

  it('observes the same grid again when it is mounted with a new signal after an abort', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadFixture()
    const firstMount = new AbortController()
    mountSubscriptionsVideos('Focus', firstMount.signal)
    firstMount.abort()

    expect(mountSubscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
    const cardAfterRemount = createLockupCard('Channel A')
    subscriptionsGrid().appendChild(cardAfterRemount)

    await vi.waitFor(
      () => expect(cardAfterRemount.getAttribute('collections')).toBe('Focus'),
      WAIT,
    )
  })

  it('does not start observing when the signal is already aborted', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    loadFixture()
    const aborted = new AbortController()
    aborted.abort()
    mountSubscriptionsVideos('Focus', aborted.signal)

    const card = createLockupCard('Channel A')
    await afterMutations(subscriptionsGrid(), () =>
      subscriptionsGrid().appendChild(card),
    )

    expect(card.hasAttribute('collections')).toBe(false)
  })

  it('observes a recreated subscriptions grid after SPA replacement', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel B': { subscribers: '200K', img: '', url: '/@channel-b' },
      },
    }

    loadFixture()
    expect(mountSubscriptionsVideos('Focus', new AbortController().signal)).toBe(true)

    loadFixture()
    const recreatedGrid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    expect(mountSubscriptionsVideos('Focus', new AbortController().signal)).toBe(true)

    const newCard = createLockupCard('Channel B')
    recreatedGrid.appendChild(newCard)

    await vi.waitFor(
      () => {
        expect(newCard.getAttribute('collections')).toBe('Focus')
        expect(newCard.getAttribute('is-collection-selected')).toBe('true')
      },
      WAIT,
    )
  })
})

describe('subscriptions feature on the 2026-12-26 logged-in markup', () => {
  const card = (channel: string) =>
    Array.from(document.querySelectorAll('ytd-rich-item-renderer')).filter(
      (item) =>
        item.querySelector(`a[href="/@${channel}"]`) !== null,
    )

  it('marks the cards of the channels in the collection, read from the byline link', () => {
    loadPage(cached('subscriptions/2026-12-26.html'))
    collectionsState.collections = {
      Focus: {
        'Channel B': { subscribers: '100K', img: '', url: '/@channel-b' },
      },
    }

    expect(
      mountSubscriptionsVideos('Focus', new AbortController().signal),
    ).toBe(true)

    const selected = card('channel-b')
    expect(selected.length).toBeGreaterThan(0)
    selected.forEach((item) =>
      expect(item.getAttribute('is-collection-selected')).toBe('true'),
    )
    const others = [...card('channel-a'), ...card('channel-c'), ...card('channel-d')]
    expect(others.length).toBeGreaterThan(0)
    others.forEach((item) =>
      expect(item.getAttribute('is-collection-selected')).toBe('false'),
    )
  })
})

describe('subscriptions grid styles', () => {
  const FEEDS = [
    ['the 2026-11-28 markup', 'subscriptions/2026-11-28.html'],
    ['the 2026-12-26 markup', 'channel/2026-12-26.html'],
    ['the 2026-12-26 logged-in subscriptions markup', 'subscriptions/2026-12-26.html'],
  ] as const
  let stylesheet: HTMLStyleElement

  beforeEach(() => {
    stylesheet = document.createElement('style')
    stylesheet.textContent = readSource('features/subscriptions/style.css')
    document.head.appendChild(stylesheet)
  })

  afterEach(() => {
    stylesheet.remove()
  })

  const display = (element: Element) => getComputedStyle(element).display
  const marginLeft = (element: Element) => getComputedStyle(element).marginLeft

  it.each(FEEDS)('removes the card margins on %s', (_name, fixture) => {
    loadPage(cached(fixture))
    const cards = Array.from(document.querySelectorAll('ytd-rich-item-renderer'))

    expect(cards.length).toBeGreaterThan(0)
    expect(cards.map(marginLeft)).toEqual(cards.map(() => '0px'))
  })

  it.each(FEEDS)('makes the cards fill their grid cell on %s', (_name, fixture) => {
    loadPage(cached(fixture))
    const cards = Array.from(document.querySelectorAll('ytd-rich-item-renderer'))

    expect(cards.map((item) => getComputedStyle(item).width)).toEqual(
      cards.map(() => '100%'),
    )
  })

  it.each(FEEDS)('hides unselected cards on %s', (_name, fixture) => {
    loadPage(cached(fixture))
    const card = document.querySelector('ytd-rich-item-renderer')!

    expect(display(card)).not.toBe('none')
    card.setAttribute('is-collection-selected', 'false')
    expect(display(card)).toBe('none')
  })

  it('leaves cards inside shelves alone', () => {
    document.body.innerHTML =
      '<ytd-rich-shelf-renderer><div id="contents" class="ytd-rich-shelf-renderer"><ytd-rich-item-renderer style="margin-left: 8px"></ytd-rich-item-renderer></div></ytd-rich-shelf-renderer>'

    expect(marginLeft(document.querySelector('ytd-rich-item-renderer')!)).toBe(
      '8px',
    )
  })

  it.each([
    'subscriptions/2026-11-28.html',
    'subscriptions/2026-12-26.html',
  ] as const)('hides the first section on the subscriptions feed %s', (fixture) => {
    loadPage(cached(fixture))
    const section = document.querySelector(
      '#contents.ytd-rich-grid-renderer > ytd-rich-section-renderer',
    )!

    expect(display(section)).toBe('none')
  })

  it('keeps the first section visible on the home page', () => {
    loadPage(cached('home/2026-12-26-logged-out.html'))
    const section = document.querySelector('ytd-rich-section-renderer')!

    expect(display(section)).not.toBe('none')
  })

  it('keeps the first section visible on a channel page', () => {
    loadPage(cached('channel/2026-12-26.html'))
    const grid = document.querySelector('#contents.ytd-rich-grid-renderer')!
    const section = document.createElement('ytd-rich-section-renderer')
    grid.prepend(section)

    expect(display(section)).not.toBe('none')
  })
})
