import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createFlyout, type FlyoutOptions } from '../../src/components/flyout'

const CLOSE_DELAY_MS = 250

let controller: AbortController
let anchor: HTMLElement
let railLink: HTMLAnchorElement
let outside: HTMLButtonElement

function rect(init: Partial<DOMRect>): DOMRect {
  return {
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
    ...init,
  }
}

function build(overrides: Partial<FlyoutOptions> = {}) {
  const content = document.createElement('div')
  ;['One', 'Two', 'Three'].forEach((name) => {
    const item = document.createElement('a')
    item.href = `/${name}`
    item.setAttribute('role', 'menuitem')
    item.tabIndex = 0
    item.textContent = name
    content.appendChild(item)
  })
  return createFlyout({
    anchor,
    title: 'Collections',
    content,
    signal: controller.signal,
    ...overrides,
  })
}

const panel = () => document.querySelector<HTMLElement>('.ytr-flyout')!
const isOpen = () => !panel().hidden
const items = () =>
  Array.from(panel().querySelectorAll<HTMLElement>('[role="menuitem"]'))
const hoverAnchor = () => anchor.dispatchEvent(new PointerEvent('pointerenter'))
const leaveAnchor = () => anchor.dispatchEvent(new PointerEvent('pointerleave'))

const press = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

beforeEach(() => {
  vi.useFakeTimers()
  controller = new AbortController()
  anchor = document.createElement('div')
  railLink = document.createElement('a')
  railLink.href = '/feed/channels'
  anchor.appendChild(railLink)
  outside = document.createElement('button')
  document.body.append(anchor, outside)
})

afterEach(() => {
  controller.abort()
  vi.useRealTimers()
})

describe('flyout hover', () => {
  it('opens on pointerenter, survives the move into the panel and closes after the delay', () => {
    build()

    hoverAnchor()
    expect(isOpen()).toBe(true)

    leaveAnchor()
    vi.advanceTimersByTime(CLOSE_DELAY_MS - 1)
    panel().dispatchEvent(new PointerEvent('pointerenter'))
    vi.advanceTimersByTime(CLOSE_DELAY_MS * 2)
    expect(isOpen()).toBe(true)

    panel().dispatchEvent(new PointerEvent('pointerleave'))
    vi.advanceTimersByTime(CLOSE_DELAY_MS)
    expect(isOpen()).toBe(false)
  })

  it('cancels a pending close when the pointer comes back to the anchor', () => {
    build()

    hoverAnchor()
    leaveAnchor()
    vi.advanceTimersByTime(CLOSE_DELAY_MS - 1)
    hoverAnchor()
    vi.advanceTimersByTime(CLOSE_DELAY_MS * 2)

    expect(isOpen()).toBe(true)
  })
})

describe('flyout position', () => {
  beforeEach(() => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(600)
  })

  const place = (anchorRect: Partial<DOMRect>, panelRect: Partial<DOMRect>) => {
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect(anchorRect))
    build({ topBound: () => 56 })
    vi.spyOn(panel(), 'getBoundingClientRect').mockReturnValue(rect(panelRect))
    hoverAnchor()
    return panel().style
  }

  it('sits one offset to the right of the anchor, level with it', () => {
    const style = place({ left: 12, right: 60, top: 200 }, { width: 250, height: 300 })

    expect(style.left).toBe('68px')
    expect(style.top).toBe('200px')
  })

  it('stays below the top bound', () => {
    expect(
      place({ left: 12, right: 60, top: 10 }, { width: 250, height: 300 }).top,
    ).toBe('56px')
  })

  it('moves up when it would overflow the bottom of the viewport', () => {
    expect(
      place({ left: 12, right: 60, top: 500 }, { width: 250, height: 300 }).top,
    ).toBe('288px')
  })

  it('caps a tall panel between the top bound and the bottom margin', () => {
    const style = place({ left: 12, right: 60, top: 300 }, { width: 250, height: 900 })

    expect(style.top).toBe('56px')
    expect(style.getPropertyValue('--ytr-flyout-max-height')).toBe('532px')
  })

  it('opens to the left of the anchor in right-to-left pages', () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      direction: 'rtl',
    } as CSSStyleDeclaration)

    const style = place({ left: 940, right: 988, top: 200 }, { width: 250, height: 300 })

    expect(style.left).toBe('682px')
  })
})

describe('flyout keyboard', () => {
  it('opens on ArrowRight and focuses the first item', () => {
    build()

    press(anchor, 'ArrowRight')

    expect(isOpen()).toBe(true)
    expect(document.activeElement).toBe(items()[0])
  })

  it('opens from the trigger and keeps its aria state in step', () => {
    const trigger = document.createElement('button')
    anchor.appendChild(trigger)
    build({ trigger })
    const menu = panel().querySelector('[role="menu"]')!

    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    trigger.click()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(items()[0])

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('moves between items with the arrows, wrapping, and Home and End', () => {
    build()
    press(anchor, 'ArrowRight')
    const [one, two, three] = items()

    press(one!, 'ArrowDown')
    expect(document.activeElement).toBe(two)
    press(two!, 'End')
    expect(document.activeElement).toBe(three)
    press(three!, 'ArrowDown')
    expect(document.activeElement).toBe(one)
    press(one!, 'ArrowUp')
    expect(document.activeElement).toBe(three)
    press(three!, 'Home')
    expect(document.activeElement).toBe(one)
  })

  it.each(['Escape', 'ArrowLeft'])(
    'closes on %s and returns the focus to the link it was opened from',
    (key) => {
      const trigger = document.createElement('button')
      anchor.appendChild(trigger)
      build({ trigger })
      railLink.focus()
      press(railLink, 'ArrowRight')

      press(items()[0]!, key)

      expect(isOpen()).toBe(false)
      expect(document.activeElement).toBe(railLink)
    },
  )

  it('closes on ArrowRight instead of ArrowLeft in right-to-left pages', () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      direction: 'rtl',
    } as CSSStyleDeclaration)
    build()
    railLink.focus()
    press(railLink, 'ArrowLeft')
    expect(isOpen()).toBe(true)

    press(items()[0]!, 'ArrowLeft')
    expect(isOpen()).toBe(true)
    press(items()[0]!, 'ArrowRight')

    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(railLink)
  })

  it('returns the focus to the trigger when it was the opener', () => {
    const trigger = document.createElement('button')
    anchor.appendChild(trigger)
    build({ trigger })
    trigger.focus()
    trigger.click()

    press(items()[0]!, 'Escape')

    expect(document.activeElement).toBe(trigger)
  })

  it('moves on from the end of the rail entry when Tab closes it, without trapping', () => {
    const trigger = document.createElement('button')
    anchor.appendChild(trigger)
    build({ trigger })
    railLink.focus()
    press(railLink, 'ArrowRight')

    const event = press(items()[0]!, 'Tab')

    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(trigger)
    expect(event.defaultPrevented).toBe(false)
  })

  it('focuses the trigger when Shift+Tab closes it, so the default step reaches the link', () => {
    const trigger = document.createElement('button')
    anchor.appendChild(trigger)
    build({ trigger })
    press(anchor, 'ArrowRight')

    const event = press(items()[0]!, 'Tab', { shiftKey: true })

    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(trigger)
    expect(event.defaultPrevented).toBe(false)
  })

  it('focuses the link itself when Shift+Tab closes a flyout without a trigger', () => {
    build()
    press(anchor, 'ArrowRight')

    const event = press(items()[0]!, 'Tab', { shiftKey: true })

    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(railLink)
    expect(event.defaultPrevented).toBe(true)
  })

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['alt', { altKey: true }],
    ['composition', { isComposing: true }],
  ])('ignores ArrowRight with %s', (_, init) => {
    build()

    press(anchor, 'ArrowRight', init)

    expect(isOpen()).toBe(false)
  })

  it('ignores ArrowRight typed into an editable field inside the anchor', () => {
    const input = document.createElement('input')
    anchor.appendChild(input)
    build()

    press(input, 'ArrowRight')

    expect(isOpen()).toBe(false)
  })
})

describe('flyout structure', () => {
  it('keeps the notice outside the menu so the menu holds only items', () => {
    const notice = document.createElement('p')
    notice.textContent = 'Nothing here'
    build({ notice })

    const menu = panel().querySelector('[role="menu"]')!
    expect(panel().contains(notice)).toBe(true)
    expect(menu.contains(notice)).toBe(false)
  })
})

describe('flyout dismissal', () => {
  it('closes on a pointerdown outside, not on one inside the panel', () => {
    build()
    hoverAnchor()

    items()[0]!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(isOpen()).toBe(true)

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(isOpen()).toBe(false)
  })

  it('closes when the focus moves outside', () => {
    build()
    hoverAnchor()

    outside.focus()

    expect(isOpen()).toBe(false)
  })

  it('closes when an item is chosen', () => {
    build()
    hoverAnchor()
    const [first] = items()
    first!.addEventListener('click', (event) => event.preventDefault())

    first!.click()

    expect(isOpen()).toBe(false)
  })

  it.each(['yt-navigate-start', 'yt-navigate-finish'])('closes on %s', (name) => {
    build()
    hoverAnchor()

    window.dispatchEvent(new Event(name))

    expect(isOpen()).toBe(false)
  })

  it('closes from the controller', () => {
    const flyout = build()
    hoverAnchor()

    flyout.close()

    expect(isOpen()).toBe(false)
  })

  it('refreshes the content before each open and reports each close', () => {
    const content: string[] = []
    const onBeforeOpen = () => content.push(`rows: ${items().length}`)
    const onClose = () => content.push('closed')
    build({ onBeforeOpen, onClose })

    hoverAnchor()
    window.dispatchEvent(new Event('yt-navigate-start'))
    hoverAnchor()

    expect(content).toEqual(['rows: 3', 'closed', 'rows: 3'])
  })

  it('removes the panel and drops the pending close on abort', () => {
    build()
    hoverAnchor()
    leaveAnchor()
    const panelAtAbort = panel()

    controller.abort()
    vi.advanceTimersByTime(CLOSE_DELAY_MS * 2)

    expect(document.body.contains(panelAtAbort)).toBe(false)
  })
})
