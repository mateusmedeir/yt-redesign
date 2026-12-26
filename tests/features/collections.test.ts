import { beforeEach, describe, expect, it } from 'vitest'

import collectionsFeature from '../../src/features/collections'
import { buildCollectionChannels } from '../../src/features/collections/channels'
import {
  collectionsPageList,
  upsertCollectionCallback,
} from '../../src/features/collections/list'
import { collectionsState } from '../../src/features/collections/state'
import { loadFourChannelsPage, loadFullChannelsPage } from '../channels-page'
import { PLACEHOLDER_AVATAR } from '../page'

function mountChannelsFixture(load = loadFourChannelsPage): Element {
  load()
  document
    .querySelectorAll<HTMLImageElement>('ytd-channel-renderer #avatar img')
    .forEach((img) => {
      img.src = PLACEHOLDER_AVATAR
    })
  return document.querySelector(
    "ytd-browse[page-subtype='subscriptions-channels']",
  )!
}

function unwrapElement(element: Element | null): void {
  if (!element || !element.parentNode) return
  while (element.firstChild) {
    element.parentNode.insertBefore(element.firstChild, element)
  }
  element.remove()
}

const mountContext = () => ({
  route: 'collections' as const,
  signal: new AbortController().signal,
})

beforeEach(() => {
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
})

describe('collections feature null safety and state hygiene', () => {
  it('mounts on the channels fixture and resets stale unsubscribed channels on remount', () => {
    const browse = mountChannelsFixture(loadFullChannelsPage)
    collectionsState.subscribedChannels = {
      'Unsubscribed Channel': {
        subscribers: '10K',
        img: PLACEHOLDER_AVATAR,
        url: 'https://www.youtube.com/@unsubscribed',
      },
    }
    localStorage.setItem(
      'yt-collections',
      JSON.stringify({
        Favorites: {
          'Channel A': {
            subscribers: '469K subscribers',
            img: PLACEHOLDER_AVATAR,
            url: 'https://www.youtube.com/@channel-a',
          },
        },
      }),
    )

    expect(collectionsFeature.mount(mountContext())).toBe(true)
    expect(collectionsState.subscribedChannels).toHaveProperty('Channel A')
    expect(collectionsState.subscribedChannels).not.toHaveProperty(
      'Unsubscribed Channel',
    )
    expect(browse.querySelector('.yt-collections__collections')).not.toBeNull()
  })

  it.each([
    '#info #text-container #text',
    '#metadata #video-count',
    'a#main-link',
  ])(
    'returns false without throwing or mutating state when a channel card is missing %s',
    (selectorToRemove) => {
      mountChannelsFixture()
      const secondCard = document.querySelectorAll('ytd-channel-renderer')[1]!
      const target = secondCard.querySelector(selectorToRemove)
      if (selectorToRemove === 'a#main-link') unwrapElement(target)
      else target?.remove()

      expect(collectionsFeature.mount(mountContext())).toBe(false)
      expect(collectionsState.subscribedChannels).toEqual({})
    },
  )

  it('guards a missing avatar image in buildCollectionChannels without clobbering existing img', () => {
    mountChannelsFixture()
    expect(collectionsFeature.mount(mountContext())).toBe(true)

    const firstCard = document.querySelector('ytd-channel-renderer')!
    firstCard.querySelector('#avatar img')?.remove()

    const built = buildCollectionChannels([{ value: 'Channel A' }])
    expect(built['Channel A']?.img).toBe(PLACEHOLDER_AVATAR)
  })

  it('does not throw in upsertCollectionCallback when the channels page is absent', () => {
    expect(() => upsertCollectionCallback()).not.toThrow()
  })

  it('renders collection items safely when link or badge are missing and the subscriber count is empty', () => {
    const browse = mountChannelsFixture()
    expect(collectionsFeature.mount(mountContext())).toBe(true)

    const firstCard = document.querySelector('ytd-channel-renderer')!
    unwrapElement(firstCard.querySelector('a#main-link'))
    firstCard
      .querySelector('ytd-badge-supported-renderer.ytd-channel-name')
      ?.remove()
    firstCard.querySelector('#metadata #video-count')!.textContent = ''

    collectionsState.collections = {
      Favorites: {
        'Channel A': {
          subscribers: 'stored count',
          img: PLACEHOLDER_AVATAR,
          url: 'https://www.youtube.com/@channel-a',
        },
      },
    }

    expect(collectionsPageList(browse, true)).toBe(true)
    const channelButton = browse.querySelector<HTMLButtonElement>(
      '.yt-collection__channel',
    )!
    expect(() => channelButton.click()).not.toThrow()
    expect(
      browse.querySelector('.yt-collection__channel-verified'),
    ).toBeNull()
    expect(
      browse.querySelector('.yt-collection__channel-subscribers')?.textContent,
    ).toBe('stored count')
  })

  it('marks the collapse and verified icons of a collection as decorative', () => {
    const browse = mountChannelsFixture()
    expect(collectionsFeature.mount(mountContext())).toBe(true)
    document
      .querySelector<HTMLElement>(
        'ytd-channel-renderer ytd-badge-supported-renderer.ytd-channel-name',
      )!
      .removeAttribute('hidden')
    collectionsState.collections = {
      Favorites: {
        'Channel A': {
          subscribers: 'stored count',
          img: PLACEHOLDER_AVATAR,
          url: 'https://www.youtube.com/@channel-a',
        },
      },
    }

    expect(collectionsPageList(browse, true)).toBe(true)

    ;['.yt-collection__header-collapse', '.yt-collection__channel-verified'].forEach(
      (selector) =>
        expect(browse.querySelector(selector)?.getAttribute('alt')).toBe(''),
    )
  })

  it('returns false without throwing when #primary is missing or empty', () => {
    const browse = mountChannelsFixture()
    collectionsState.collections = { Favorites: {} }

    const primary = browse.querySelector('#primary')!
    primary.replaceChildren()
    expect(collectionsPageList(browse, true)).toBe(false)

    primary.remove()
    expect(collectionsPageList(browse, true)).toBe(false)
  })

  it('inserts the collections list into the first element of #primary when a comment node comes first', () => {
    const browse = mountChannelsFixture()
    collectionsState.collections = { Favorites: {} }
    const primary = browse.querySelector('#primary')!
    primary.prepend(document.createComment('css-build:shady'))

    expect(collectionsPageList(browse, true)).toBe(true)
    expect(
      primary.firstElementChild?.querySelector('.yt-collections__collections'),
    ).not.toBeNull()
  })
})
