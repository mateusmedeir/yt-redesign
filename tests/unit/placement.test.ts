import { describe, expect, it } from 'vitest'

import { type Placement, placeElement } from '../../src/youtube/placement'

const GUIDE = `
  <ytd-guide-section-renderer>
    <div id="items">
      <ytd-guide-entry-renderer id="home"><a id="endpoint" href="/">Home</a></ytd-guide-entry-renderer>
      <ytd-guide-collapsible-section-entry-renderer id="subscriptions">
        <div id="header"><ytd-guide-entry-renderer><a id="endpoint" href="/feed/subscriptions">Subscriptions</a></ytd-guide-entry-renderer></div>
        <div id="section-items"><ytd-guide-entry-renderer id="channel"></ytd-guide-entry-renderer></div>
      </ytd-guide-collapsible-section-entry-renderer>
    </div>
  </ytd-guide-section-renderer>`

const subscriptionsItem = () => document.querySelector('#subscriptions')!
const topLevelIds = () =>
  Array.from(document.querySelector('#items')!.children, (child) =>
    child.id || child.tagName.toLowerCase(),
  )

const placement = (position: Placement['position']): Placement => ({
  find: 'aside.subscriptionsLink',
  climbTo: 'aside.guideItem',
  position,
})

describe('placeElement', () => {
  it.each([
    ['before', ['home', 'ours', 'subscriptions']],
    ['after', ['home', 'subscriptions', 'ours']],
  ] as const)(
    'puts the element %s the top-level item that holds the found link',
    (position, expected) => {
      document.body.innerHTML = GUIDE
      const element = document.createElement('div')
      element.id = 'ours'

      expect(placeElement(element, placement(position))).toBe(true)

      expect(topLevelIds()).toEqual(expected)
    },
  )

  it('appends the element inside the top-level item that holds the found link', () => {
    document.body.innerHTML = GUIDE
    const element = document.createElement('div')

    expect(placeElement(element, placement('append'))).toBe(true)

    expect(element.parentElement).toBe(subscriptionsItem())
    expect(subscriptionsItem().lastElementChild).toBe(element)
  })

  it('places relative to the found element itself without climbTo', () => {
    document.body.innerHTML = GUIDE
    const element = document.createElement('div')

    placeElement(element, { find: 'aside.subscriptionsLink', position: 'after' })

    expect(element.previousElementSibling?.getAttribute('href')).toBe(
      '/feed/subscriptions',
    )
  })

  it('searches only under the given root', () => {
    document.body.innerHTML = `<div id="other">${GUIDE}</div><div id="empty"></div>`
    const element = document.createElement('div')

    expect(
      placeElement(element, placement('before'), document.querySelector('#empty')!),
    ).toBe(false)
    expect(element.isConnected).toBe(false)
  })

  it('returns false and changes nothing when the anchor is missing', () => {
    document.body.innerHTML = '<ytd-guide-section-renderer><div id="items"></div></ytd-guide-section-renderer>'
    const before = document.body.innerHTML
    const element = document.createElement('div')

    expect(placeElement(element, placement('before'))).toBe(false)

    expect(document.body.innerHTML).toBe(before)
    expect(element.isConnected).toBe(false)
  })

  it('returns false when no ancestor of the found link matches climbTo', () => {
    document.body.innerHTML = '<ytd-guide-entry-renderer><a id="endpoint" href="/feed/subscriptions"></a></ytd-guide-entry-renderer>'
    const element = document.createElement('div')

    expect(placeElement(element, placement('before'))).toBe(false)
    expect(element.isConnected).toBe(false)
  })
})
