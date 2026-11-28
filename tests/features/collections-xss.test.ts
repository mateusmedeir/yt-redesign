import { beforeEach, describe, expect, it } from 'vitest'

import collectionsFeature from '../../src/features/collections'
import { collectionsPageHeader } from '../../src/features/collections/header'
import { collectionsPageList } from '../../src/features/collections/list'
import {
  collectionsState,
  findSubscribedChannelElement,
  readStoredCollections,
} from '../../src/features/collections/state'
import {
  collectionsOfChannel,
  loadChannelToCollectionsMap,
} from '../../src/features/subscriptions/channel-map'
import { subscriptionsPageHeader } from '../../src/features/subscriptions/header'

function mountChannelsPageDom(channels: Array<{ name: string; subscribers: string; url: string; img: string }>) {
  const browse = document.createElement('ytd-browse')
  browse.setAttribute('page-subtype', 'subscriptions-channels')

  const pageManager = document.createElement('div')
  pageManager.className = 'ytd-page-manager'
  const header = document.createElement('div')
  header.id = 'header'
  const headerContainer = document.createElement('div')
  headerContainer.id = 'page-header-container'
  header.appendChild(headerContainer)
  pageManager.appendChild(header)
  browse.appendChild(pageManager)

  const primary = document.createElement('div')
  primary.id = 'primary'
  const primaryInner = document.createElement('div')
  primary.appendChild(primaryInner)

  const grid = document.createElement('div')
  grid.id = 'grid-container'
  grid.className = 'ytd-expanded-shelf-contents-renderer'

  for (const ch of channels) {
    const renderer = document.createElement('ytd-channel-renderer')

    const link = document.createElement('a')
    link.id = 'main-link'
    link.href = ch.url
    renderer.appendChild(link)

    const avatar = document.createElement('div')
    avatar.id = 'avatar'
    const img = document.createElement('img')
    img.src = ch.img
    avatar.appendChild(img)
    renderer.appendChild(avatar)

    const info = document.createElement('div')
    info.id = 'info'
    const textContainer = document.createElement('div')
    textContainer.id = 'text-container'
    const text = document.createElement('yt-formatted-string')
    text.id = 'text'
    text.textContent = ch.name
    textContainer.appendChild(text)
    info.appendChild(textContainer)

    const badge = document.createElement('ytd-badge-supported-renderer')
    badge.className = 'ytd-channel-name'
    badge.hidden = true
    info.appendChild(badge)

    const metadata = document.createElement('div')
    metadata.id = 'metadata'
    const videoCount = document.createElement('span')
    videoCount.id = 'video-count'
    videoCount.textContent = ch.subscribers
    metadata.appendChild(videoCount)
    info.appendChild(metadata)

    renderer.appendChild(info)
    grid.appendChild(renderer)
  }

  primaryInner.appendChild(grid)
  browse.appendChild(primary)
  document.body.appendChild(browse)
  return browse
}

function finishInnerHtmlNameMigrationOnEmptyStorage() {
  expect(readStoredCollections()).toBeNull()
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

describe('collections and subscriptions XSS safety, &amp; matching, and CSS.escape', () => {
  it('renders malicious collection and channel names as literal text without injecting markup', () => {
    const xssCollection = '<img src="x" onerror="window.__xss=1">Coll'
    const xssChannel = '<img src="x" onerror="window.__xss=2">Chan & Co'
    const xssSubs = '<img src="x" onerror="window.__xss=3">10K'
    finishInnerHtmlNameMigrationOnEmptyStorage()

    const browse = mountChannelsPageDom([
      {
        name: xssChannel,
        subscribers: xssSubs,
        url: 'https://www.youtube.com/@chan',
        img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      },
    ])

    localStorage.setItem(
      'yt-collections',
      JSON.stringify({
        [xssCollection]: {
          [xssChannel]: {
            subscribers: xssSubs,
            img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
            url: 'https://www.youtube.com/@chan',
          },
        },
      }),
    )

    expect(collectionsFeature.mount(mountContext())).toBe(true)

    expect(browse.querySelector('.yt-collection__title')?.textContent).toBe(xssCollection)
    expect(browse.querySelector('.yt-collection__channel-name')?.textContent).toBe(xssChannel)
    expect(browse.querySelector('.yt-collection__channel-subscribers')?.textContent).toBe(xssSubs)
    expect(browse.querySelector('img[onerror]')).toBeNull()
  })

  it('renders malicious selected collection name safely in subscriptions header', () => {
    const xssCollection = '<img src="x" onerror="window.__xss=1">My Feed'
    localStorage.setItem('yt-collection-selected', xssCollection)

    const browse = document.createElement('ytd-browse')
    browse.setAttribute('page-subtype', 'subscriptions')
    const contents = document.createElement('div')
    contents.id = 'contents'
    contents.className = 'ytd-rich-grid-renderer'
    browse.appendChild(contents)
    document.body.appendChild(browse)

    expect(subscriptionsPageHeader()).toBe(true)
    expect(browse.querySelector('.ytr-subscriptions__title-text')?.textContent).toBe(
      xssCollection,
    )
    expect(browse.querySelector('img[onerror]')).toBeNull()
  })

  it('matches channels containing & across collections and legacy &amp; stored keys', () => {
    const browse = mountChannelsPageDom([
      {
        name: '  Tom & Jerry  ',
        subscribers: '1M subscribers',
        url: 'https://www.youtube.com/@tom-jerry',
        img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      },
    ])

    localStorage.setItem(
      'yt-collections',
      JSON.stringify({
        Cartoons: {
          '  Tom &amp; Jerry  ': {
            subscribers: '1M subscribers',
            img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
            url: 'https://www.youtube.com/@tom-jerry',
          },
          'Literal &amp;lt;tag&amp;gt;': {
            subscribers: '10',
            img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
            url: 'https://www.youtube.com/@lit',
          },
        },
      }),
    )

    const stored = readStoredCollections()
    expect(stored?.Cartoons).toHaveProperty('Tom & Jerry')
    expect(stored?.Cartoons).toHaveProperty('Literal &lt;tag&gt;')

    expect(collectionsFeature.mount(mountContext())).toBe(true)

    expect(collectionsState.subscribedChannels).toHaveProperty('Tom & Jerry')
    expect(findSubscribedChannelElement('Tom & Jerry')).toBeDefined()
    expect(browse.querySelector('.yt-collection__channel-name')?.textContent).toBe('Tom & Jerry')

    loadChannelToCollectionsMap()
    expect(collectionsOfChannel('Tom & Jerry')).toEqual(['Cartoons'])
  })

  it('keeps a channel name whose text contains "&amp;" after the one-time migration', () => {
    finishInnerHtmlNameMigrationOnEmptyStorage()

    const data = { subscribers: '1K', img: '', url: 'https://www.youtube.com/@lit' }
    localStorage.setItem('yt-collections', JSON.stringify({ Mixed: { 'Rock &amp; Roll': data } }))

    expect(readStoredCollections()?.Mixed).toHaveProperty('Rock &amp; Roll')
  })

  it('escapes CSS-special characters in collection-to-edit and selected-collections-tab', () => {
    const collectionNeedingCssEscape = 'Rock\\Roll [1]'
    const browse = mountChannelsPageDom([
      {
        name: 'Band',
        subscribers: '5K',
        url: 'https://www.youtube.com/@band',
        img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      },
    ])

    localStorage.setItem(
      'yt-collections',
      JSON.stringify({
        [collectionNeedingCssEscape]: {
          Band: {
            subscribers: '5K',
            img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
            url: 'https://www.youtube.com/@band',
          },
        },
      }),
    )

    expect(collectionsFeature.mount(mountContext())).toBe(true)

    localStorage.setItem('ytr-collection-to-edit', collectionNeedingCssEscape)
    expect(document.querySelector('dialog[open]')).toBeNull()

    expect(collectionsPageList(browse)).toBe(true)
    expect(document.querySelector('dialog[open]')).not.toBeNull()

    const tabNeedingCssEscape = 'tab\\with[brackets]'
    const tabsList = browse.querySelector('.ytr-channel-collections__header .ytr-tabs')!
    const tabInput = document.createElement('input')
    tabInput.type = 'radio'
    tabInput.value = tabNeedingCssEscape
    tabsList.appendChild(tabInput)

    localStorage.setItem('ytr-selected-collections-tab', tabNeedingCssEscape)
    expect(collectionsPageHeader(browse)).toBe(true)
    expect(tabInput.checked).toBe(true)
  })
})
