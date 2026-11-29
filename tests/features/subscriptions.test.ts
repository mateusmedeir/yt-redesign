import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { collectionsState } from '../../src/features/collections/state'
import subscriptionsFeature from '../../src/features/subscriptions'
import { loadChannelToCollectionsMap } from '../../src/features/subscriptions/channel-map'
import { subscriptionsPageHeader } from '../../src/features/subscriptions/header'
import { subscriptionsVideos } from '../../src/features/subscriptions/videos'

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

function createCollaborationCard(
  mainChannel: string,
  collaboratorText: string,
): HTMLElement {
  const item = document.createElement('ytd-rich-item-renderer')
  const host = document.createElement('div')
  host.className = 'ytLockupViewModelHost'
  const row = document.createElement('div')
  row.className = 'ytContentMetadataViewModelMetadataRow'
  for (const text of [mainChannel, collaboratorText]) {
    const name = document.createElement('span')
    name.setAttribute('role', 'text')
    name.textContent = text
    row.appendChild(name)
  }
  const views = document.createElement('span')
  views.setAttribute('role', 'text')
  views.setAttribute('aria-label', '1 thousand views')
  views.textContent = '1K'
  row.appendChild(views)
  host.appendChild(row)
  item.appendChild(host)
  return item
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
    localStorage.setItem('yt-collection-selected', 'Focus')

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

    localStorage.setItem('yt-collection-selected', 'Tech')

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
    new MutationObserver(() => {
      sentinelSawAppend = true
    }).observe(grid, { childList: true, subtree: true })
    const cardAfterAbort = createLockupCard('Channel A')
    grid.appendChild(cardAfterAbort)
    await vi.waitFor(() => expect(sentinelSawAppend).toBe(true), WAIT)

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

  it('matches a collaborator whatever word the locale puts before its name', () => {
    document.body.innerHTML = SUBSCRIPTIONS_FIXTURE
    collectionsState.collections = {
      Foco: {
        'Curso em Vídeo': { subscribers: '1M', img: '', url: '/@cursoemvideo' },
      },
    }
    const grid = document.querySelector(
      'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
    )!
    const card = createCollaborationCard('Codecon', 'e Curso em Vídeo')
    grid.appendChild(card)

    expect(subscriptionsVideos('Foco', new AbortController().signal)).toBe(true)
    expect(card.getAttribute('is-collection-selected')).toBe('true')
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
