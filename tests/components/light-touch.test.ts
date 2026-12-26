import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCollapsible } from '../../src/components/collapsible-button'
import { enableLightTouch } from '../../src/components/collapsible-button/light-touch'
import { WAIT } from '../wait'

let controller: AbortController
let root: HTMLElement
let row: HTMLAnchorElement

function pointer(
  target: Element,
  type: string,
  init: PointerEventInit = {},
): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, ...init }),
  )
}

const variable = (name: string) => row.style.getPropertyValue(name)

beforeEach(() => {
  controller = new AbortController()
  root = document.createElement('div')
  row = document.createElement('a')
  row.classList.add('ytr-endpoint')
  const text = document.createElement('p')
  text.classList.add('ytr-endpoint__text')
  row.appendChild(text)
  root.appendChild(row)
  document.body.appendChild(root)
  enableLightTouch(root, controller.signal)
})

afterEach(() => controller.abort())

describe('enableLightTouch', () => {
  it('adds one decorative layer with a hover light and a ripple to the hovered row', () => {
    pointer(row.querySelector('p')!, 'pointerover')
    pointer(row, 'pointerover')

    const layers = row.querySelectorAll('.ytr-light')
    expect(layers).toHaveLength(1)
    expect(layers[0]!.getAttribute('aria-hidden')).toBe('true')
    expect(layers[0]!.querySelector('.ytr-light__hover')).not.toBeNull()
    expect(
      layers[0]!.querySelector('.ytr-light__ripple > .ytr-light__ripple-core'),
    ).not.toBeNull()
  })

  it('publishes the pointer position and clears it when the pointer leaves the row', async () => {
    pointer(row, 'pointermove', { clientX: 12, clientY: 7 })

    await vi.waitFor(() => {
      expect(variable('--ytr-light-x')).toBe('12px')
      expect(variable('--ytr-light-y')).toBe('7px')
    }, WAIT)

    pointer(row, 'pointerout', { relatedTarget: document.body })

    expect(variable('--ytr-light-x')).toBe('')
    expect(variable('--ytr-light-y')).toBe('')
  })

  it('keeps the position while the pointer moves between the row children', async () => {
    pointer(row, 'pointermove', { clientX: 5, clientY: 5 })
    await vi.waitFor(() => expect(variable('--ytr-light-x')).toBe('5px'), WAIT)

    pointer(row.querySelector('p')!, 'pointerout', { relatedTarget: row })

    expect(variable('--ytr-light-x')).toBe('5px')
  })

  it('starts the ripple at the press and releases it with the pointer', () => {
    pointer(row, 'pointerdown', { button: 0, clientX: 30, clientY: 9 })

    expect(variable('--ytr-ripple-x')).toBe('30px')
    expect(variable('--ytr-ripple-y')).toBe('9px')
    expect(row.classList).toContain('ytr-endpoint--touching')

    pointer(window as unknown as Element, 'pointerup')

    expect(row.classList).not.toContain('ytr-endpoint--touching')
  })

  it('ignores presses that are not the main button', () => {
    pointer(row, 'pointerdown', { button: 2 })

    expect(row.classList).not.toContain('ytr-endpoint--touching')
    expect(variable('--ytr-ripple-x')).toBe('')
  })

  it('removes its layers and variables and stops listening on abort', async () => {
    pointer(row, 'pointerover')
    pointer(row, 'pointerdown', { button: 0, clientX: 3, clientY: 3 })
    pointer(row, 'pointermove', { clientX: 4, clientY: 4 })
    await vi.waitFor(() => expect(variable('--ytr-light-x')).toBe('4px'), WAIT)

    controller.abort()

    expect(row.querySelector('.ytr-light')).toBeNull()
    expect(variable('--ytr-light-x')).toBe('')
    expect(variable('--ytr-ripple-x')).toBe('')
    expect(row.classList).not.toContain('ytr-endpoint--touching')

    pointer(row, 'pointerover')
    pointer(row, 'pointermove', { clientX: 9, clientY: 9 })
    pointer(row, 'pointerdown', { button: 0 })
    expect(row.querySelector('.ytr-light')).toBeNull()
    expect(variable('--ytr-light-x')).toBe('')
    expect(row.classList).not.toContain('ytr-endpoint--touching')
  })
})

describe('native collapsible', () => {
  it('lights the header link and the child rows, and stops with its signal', () => {
    const header = document.createElement('a')
    header.href = '/feed/channels'
    header.classList.add('ytr-endpoint')
    const child = document.createElement('a')
    child.classList.add('ytr-endpoint')
    const content = document.createElement('div')
    content.appendChild(child)
    const wrapper = createCollapsible(header, content, {
      variant: 'native',
      signal: controller.signal,
    })
    document.body.appendChild(wrapper)

    pointer(header, 'pointerover')
    pointer(child, 'pointerover')
    expect(header.querySelector('.ytr-light')).not.toBeNull()
    expect(child.querySelector('.ytr-light')).not.toBeNull()

    controller.abort()
    expect(wrapper.querySelector('.ytr-light')).toBeNull()
  })
})
