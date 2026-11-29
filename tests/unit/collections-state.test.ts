import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  collectionsState,
  findSubscribedChannelElement,
  readStoredCollections,
} from '../../src/features/collections/state'

beforeEach(() => {
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
})

describe('collections state', () => {
  it('returns null and warns when stored collections JSON is corrupt', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem('yt-collections', '{not valid json')

    expect(readStoredCollections()).toBeNull()
    expect(warnSpy).toHaveBeenCalled()
  })

  it.each(['[]', '"text"', '42', 'true'])(
    'returns null and warns when stored collections JSON is non-object (%s)',
    (raw) => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      localStorage.setItem('yt-collections', raw)

      expect(readStoredCollections()).toBeNull()
      expect(warnSpy).toHaveBeenCalled()
    },
  )

  it.each(['{"Tech":null}', '{"Tech":"text"}', '{"Tech":[]}'])(
    'returns null when a stored collection is not an object (%s)',
    (raw) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      localStorage.setItem('yt-collections', raw)

      expect(readStoredCollections()).toBeNull()
    },
  )

  it('backs up unreadable collections once and warns once across repeated reads', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem('yt-collections', '{not valid json')

    readStoredCollections()
    readStoredCollections()

    expect(localStorage.getItem('yt-collections-corrupt')).toBe('{not valid json')
    expect(warnSpy.mock.calls).toHaveLength(1)
  })

  it('returns null without warning when storage is empty or literal null', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(readStoredCollections()).toBeNull()
    localStorage.setItem('yt-collections', 'null')
    expect(readStoredCollections()).toBeNull()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('returns parsed collections when valid JSON object is stored', () => {
    const stored = {
      Tech: {
        'Channel A': {
          subscribers: '100K',
          img: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
          url: 'https://www.youtube.com/@channel-a',
        },
      },
    }
    localStorage.setItem('yt-collections', JSON.stringify(stored))

    expect(readStoredCollections()).toEqual(stored)
  })

  it('skips channel cards missing their name element in findSubscribedChannelElement', () => {
    const incompleteCard = document.createElement('ytd-channel-renderer')
    const validCard = document.createElement('ytd-channel-renderer')
    const info = document.createElement('div')
    info.id = 'info'
    const textContainer = document.createElement('div')
    textContainer.id = 'text-container'
    const text = document.createElement('span')
    text.id = 'text'
    text.textContent = '  Channel A  '
    textContainer.appendChild(text)
    info.appendChild(textContainer)
    validCard.appendChild(info)

    collectionsState.subscribedChannelsElements = [incompleteCard, validCard]

    expect(findSubscribedChannelElement('Channel A')).toBe(validCard)
    expect(findSubscribedChannelElement('Missing')).toBeUndefined()
  })
})
