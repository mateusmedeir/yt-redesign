import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import channel from '../../src/features/channel'
import { loadPage, parseFixture } from '../page'
import { WAIT } from '../wait'

const PAGE = parseFixture('channel/2026-12-13.html')

const HOOKS = {
  avatar: 'yt-decorated-avatar-view-model',
  'headline-info': 'div:has(> yt-dynamic-text-view-model)',
  title: 'yt-dynamic-text-view-model',
  description: 'yt-description-preview-view-model',
  attribution: 'yt-attribution-view-model',
  actions: 'yt-flexible-actions-view-model',
  'tab-group': 'yt-tab-group-shape',
  'tab-slider': '.tabGroupShapeSlider',
  'search-tab': 'yt-tab-shape:has(ytd-expandable-tab-renderer)',
} as const

const hooked = (hook: string) =>
  Array.from(document.querySelectorAll(`[data-ytr-channel-${hook}]`))

const allHooks = () =>
  Array.from(document.querySelectorAll('*')).flatMap((element) =>
    element
      .getAttributeNames()
      .filter((name) => name.startsWith('data-ytr-channel-')),
  )

let controller: AbortController

const mount = (route: 'channel' | 'other' = 'channel') =>
  channel.mount({ signal: controller.signal, route })

describe('channel hooks', () => {
  beforeEach(() => {
    controller = new AbortController()
    loadPage(PAGE)
  })

  afterEach(() => controller.abort())

  it('declares only the channel route', () => {
    expect(channel.routes).toEqual(['channel'])
  })

  it.each(Object.entries(HOOKS))('marks the %s', (hook, selector) => {
    expect(mount()).toBe(true)

    const marked = hooked(hook)
    expect(marked).toHaveLength(1)
    expect(marked[0]!.matches(selector)).toBe(true)
  })

  it('marks every tab bar of the tab group', () => {
    mount()

    const bars = hooked('tab-bar')
    const group = hooked('tab-group')[0]!
    expect(bars.length).toBeGreaterThan(1)
    bars.forEach((bar) => expect(group.contains(bar)).toBe(true))
  })

  it('marks the actions as the child of the headline info', () => {
    mount()

    expect(hooked('actions')[0]!.parentElement).toBe(hooked('headline-info')[0])
  })

  it('is idempotent', () => {
    mount()
    const html = document.body.innerHTML
    const hooks = allHooks()

    expect(mount()).toBe(true)
    expect(document.body.innerHTML).toBe(html)
    expect(allHooks()).toEqual(hooks)
  })

  it('removes every hook when the signal aborts', () => {
    mount()
    expect(allHooks().length).toBeGreaterThan(0)

    controller.abort()

    expect(allHooks()).toEqual([])
  })

  it('does nothing once aborted', () => {
    controller.abort()

    expect(mount()).toBe(false)
    expect(allHooks()).toEqual([])
  })

  it('does nothing when the page element is missing', () => {
    document.body.innerHTML = ''

    expect(mount()).toBe(false)
    expect(allHooks()).toEqual([])
  })

  it('does nothing when the page header is missing', () => {
    document.querySelector('#page-header')!.remove()

    expect(mount()).toBe(false)
    expect(allHooks()).toEqual([])
  })

  function afterEarlierObserversRan(change: () => void): Promise<void> {
    return new Promise((resolve) => {
      const sentinel = new MutationObserver(() => {
        sentinel.disconnect()
        resolve()
      })
      sentinel.observe(document.body, { childList: true, subtree: true })
      change()
    })
  }

  function detach(selector: string): () => void {
    const node = document.querySelector(selector)!
    const parent = node.parentElement!
    const next = node.nextSibling
    node.remove()
    return () => parent.insertBefore(node, next)
  }

  it('marks the actions and the tabs once YouTube has stamped them', async () => {
    const restoreActions = detach('yt-flexible-actions-view-model')
    const restoreTabs = detach('yt-tab-group-shape')

    expect(mount()).toBe(true)
    expect(hooked('title')).toHaveLength(1)
    expect(hooked('actions')).toEqual([])
    expect(hooked('tab-group')).toEqual([])

    restoreActions()
    restoreTabs()

    await vi.waitFor(() => expect(hooked('actions')).toHaveLength(1), WAIT)
    expect(hooked('tab-group')).toHaveLength(1)
    expect(hooked('tab-bar').length).toBeGreaterThan(1)
  })

  it('stops following the header after the abort', async () => {
    const restoreActions = detach('yt-flexible-actions-view-model')
    mount()
    controller.abort()

    await afterEarlierObserversRan(restoreActions)

    expect(allHooks()).toEqual([])
  })

  it('hooks the page again after the signal changes', () => {
    mount()
    const next = new AbortController()

    expect(channel.mount({ signal: next.signal, route: 'channel' })).toBe(true)
    expect(hooked('title')).toHaveLength(1)

    next.abort()
    expect(allHooks()).toEqual([])
  })
})
