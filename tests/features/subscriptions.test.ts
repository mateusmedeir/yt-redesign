import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { collectionsState } from '../../src/features/collections/state'
import subscriptionsFeature from '../../src/features/subscriptions'
import { loadChannelToCollectionsMap } from '../../src/features/subscriptions/channel-map'
import { subscriptionsPageHeader } from '../../src/features/subscriptions/header'
import { subscriptionsVideos } from '../../src/features/subscriptions/videos'
import { pageState } from '../../src/utils/page-state'

const SUBSCRIPTIONS_FIXTURE = readFileSync(
  resolve(__dirname, '../fixtures/subscriptions/2026-11-28.html'),
  'utf8',
)
const WAIT = { interval: 5 }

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
  document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
  collectionsState.collections = {
    [collection]: Object.fromEntries(
      channelNames.map((name) => [name, { subscribers: '1K', img: '', url: '' }]),
    ),
  }
  subscriptionsGrid().appendChild(card)
  subscriptionsVideos(collection, new AbortController().signal)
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    const brokenHeader = document.createElement('div')
    brokenHeader.className = 'ytr-subscriptions__header'
    grid.parentElement!.insertBefore(brokenHeader, grid)

    pageState.selectedCollection = 'Tech'

    expect(subscriptionsPageHeader()).toBe(true)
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!

    expect(subscriptionsVideos('Late', new AbortController().signal)).toBe(true)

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

  it('stops marking new videos after the mount signal aborts', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel A': { subscribers: '100K', img: '', url: '/@channel-a' },
      },
    }
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    const controller = new AbortController()
    expect(subscriptionsVideos('Focus', controller.signal)).toBe(true)

    const cardBeforeAbort = createLockupCard('Channel A')
    grid.appendChild(cardBeforeAbort)
    await vi.waitFor(
      () => expect(cardBeforeAbort.getAttribute('collections')).toBe('Focus'),
      WAIT,
    )

    controller.abort()
    let sentinelSawAppend = false
    const sentinel = new MutationObserver(() => {
      sentinelSawAppend = true
    })
    sentinel.observe(grid, { childList: true, subtree: true })
    const cardAfterAbort = createLockupCard('Channel A')
    grid.appendChild(cardAfterAbort)
    await vi.waitFor(() => expect(sentinelSawAppend).toBe(true), WAIT)
    sentinel.disconnect()

    expect(cardAfterAbort.hasAttribute('collections')).toBe(false)
  })

  it('selects a collaboration video when only the collaborating channel is in the collection', () => {
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    collectionsState.collections = {
      Focus: {
        'Channel B': { subscribers: '100K', img: '', url: '/@channel-b' },
      },
    }

    expect(subscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
    expect(
      collaborationCardOfFixture().getAttribute('is-collection-selected'),
    ).toBe('true')
  })

  it('hides a collaboration video when none of its channels is in the collection', () => {
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    collectionsState.collections = {
      Focus: {
        'Channel Z': { subscribers: '100K', img: '', url: '/@channel-z' },
      },
    }

    expect(subscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    collectionsState.collections = {
      Focus: { B: { subscribers: '1K', img: '', url: '/@b' } },
    }

    subscriptionsVideos('Focus', new AbortController().signal)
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const firstMount = new AbortController()
    subscriptionsVideos('Focus', firstMount.signal)
    firstMount.abort()

    expect(subscriptionsVideos('Focus', new AbortController().signal)).toBe(true)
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
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const aborted = new AbortController()
    aborted.abort()
    subscriptionsVideos('Focus', aborted.signal)

    let sentinelSawAppend = false
    const sentinel = new MutationObserver(() => {
      sentinelSawAppend = true
    })
    sentinel.observe(subscriptionsGrid(), { childList: true, subtree: true })
    const card = createLockupCard('Channel A')
    subscriptionsGrid().appendChild(card)
    await vi.waitFor(() => expect(sentinelSawAppend).toBe(true), WAIT)
    sentinel.disconnect()

    expect(card.hasAttribute('collections')).toBe(false)
  })

  it('observes a recreated subscriptions grid after SPA replacement', async () => {
    collectionsState.collections = {
      Focus: {
        'Channel B': { subscribers: '200K', img: '', url: '/@channel-b' },
      },
    }

    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    expect(subscriptionsVideos('Focus', new AbortController().signal)).toBe(true)

    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    const recreatedGrid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    expect(subscriptionsVideos('Focus', new AbortController().signal)).toBe(true)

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
