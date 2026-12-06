import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  collectionsState,
  findSubscribedChannelElement,
  isNameTaken,
  readStoredCollections,
} from '../../src/features/collections/state'

beforeEach(() => {
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
})

afterEach(() => {
  vi.unstubAllGlobals()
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

  it.each(['null', '"text"', '[]'])(
    'drops only the invalid entries and backs up the original when a collection or channel is %s',
    (invalidValue) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const channel = { subscribers: '1K', img: '', url: '/@channel-a' }
      const raw = `{"Broken":${invalidValue},"Music":{"Channel A":${JSON.stringify(channel)},"Channel B":${invalidValue}}}`
      localStorage.setItem('yt-collections', raw)

      expect(readStoredCollections()).toEqual({
        Music: { 'Channel A': channel },
      })
      expect(localStorage.getItem('yt-collections-corrupt')).toBe(raw)
    },
  )

  it('still reads the collections and warns once when the backup cannot be written', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const storage = localStorage
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === 'yt-collections-corrupt') {
          throw new DOMException('quota', 'QuotaExceededError')
        }
        storage.setItem(key, value)
      },
    })
    storage.setItem('yt-collections', '{"Broken":null,"Music":{}}')

    expect(readStoredCollections()).toEqual({ Music: {} })
    expect(readStoredCollections()).toEqual({ Music: {} })
    expect(storage.getItem('yt-collections-corrupt')).toBeNull()
    expect(warnSpy.mock.calls).toHaveLength(1)
  })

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

describe('collection name comparison', () => {
  it('uses a fixed locale, so Turkish rules never split Gaming and GAMING', () => {
    const localeCompare = String.prototype.localeCompare
    vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (
      this: string,
      that,
      locales,
      options,
    ) {
      return localeCompare.call(this, that, locales === 'en' ? 'en' : 'tr-TR', options)
    })
    collectionsState.collections = { Gaming: {} }

    expect(isNameTaken('GAMING')).toBe(true)
    expect(isNameTaken('Gamíng')).toBe(false)
  })
})
