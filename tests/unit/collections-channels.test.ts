import { beforeEach, describe, expect, it } from 'vitest'

import { buildCollectionChannels } from '../../src/features/collections/channels'
import { collectionsState } from '../../src/features/collections/state'

function channelElement(name: string, avatar: string): Element {
  const element = document.createElement('div')
  element.innerHTML = `<div id="avatar"><img src="${avatar}"></div><div id="info"><div id="text-container"><span id="text">${name}</span></div></div>`
  return element
}

beforeEach(() => {
  collectionsState.subscribedChannels = {
    'Channel A': { subscribers: '1K', img: 'https://yt.test/old.jpg', url: '/@a' },
  }
  collectionsState.subscribedChannelsElements = [
    channelElement('Channel A', 'https://yt.test/new.jpg'),
  ]
})

describe('buildCollectionChannels', () => {
  it('returns the avatar currently on the page', () => {
    expect(buildCollectionChannels([{ value: 'Channel A' }])).toEqual({
      'Channel A': {
        subscribers: '1K',
        img: 'https://yt.test/new.jpg',
        url: '/@a',
      },
    })
  })

  it('leaves the subscribed channels it reads from untouched', () => {
    buildCollectionChannels([{ value: 'Channel A' }])

    expect(collectionsState.subscribedChannels['Channel A']!.img).toBe(
      'https://yt.test/old.jpg',
    )
  })
})
