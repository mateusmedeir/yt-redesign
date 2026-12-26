import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import channel from '../../src/features/channel'
import { loadPage, parseFixture } from '../page'
import { afterMutations, WAIT } from '../wait'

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

const $ = (selector: string) => document.querySelector(selector)!

const hooked = (hook: string) =>
  Array.from(document.querySelectorAll(`[data-ytr-channel-${hook}]`))

const allHooks = () =>
  Array.from(document.querySelectorAll('*')).flatMap((element) =>
    element
      .getAttributeNames()
      .filter((name) => name.startsWith('data-ytr-channel-')),
  )

let controller: AbortController

const mount = () =>
  channel.mount({ signal: controller.signal, route: 'channel' })

describe('channel hooks without a page', () => {
  beforeEach(() => {
    controller = new AbortController()
  })

  afterEach(() => controller.abort())

  it('declares only the channel route', () => {
    expect(channel.routes).toEqual(['channel'])
  })

  it('does nothing once aborted', () => {
    expect(
      channel.mount({ signal: AbortSignal.abort(), route: 'channel' }),
    ).toBe(false)
  })

  it('is handled without a redesign when the page is not a channel', () => {
    document.body.innerHTML =
      '<ytd-browse page-subtype="music"><div id="header"></div></ytd-browse>'

    expect(mount()).toBe(true)
    expect(allHooks()).toEqual([])
  })
})

describe('channel hooks', () => {
  beforeEach(() => {
    controller = new AbortController()
    loadPage(PAGE)
  })

  afterEach(() => controller.abort())

  it('marks each header and tab element, and every tab bar, once', () => {
    expect(mount()).toBe(true)

    const unmatched = Object.entries(HOOKS).filter(([hook, selector]) => {
      const marked = hooked(hook)
      return marked.length !== 1 || !marked[0]!.matches(selector)
    })
    expect(unmatched).toEqual([])

    const group = hooked('tab-group')[0]!
    const bars = hooked('tab-bar')
    expect(bars.length).toBeGreaterThan(1)
    bars.forEach((bar) => expect(group.contains(bar)).toBe(true))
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

  it('marks the tabs and leaves the headline alone without a page header', () => {
    $('#page-header').remove()

    expect(mount()).toBe(true)
    expect(hooked('tab-group')).toHaveLength(1)
    expect(hooked('title')).toEqual([])
  })

  it('does nothing when the page element is missing', () => {
    document.body.innerHTML = ''

    expect(mount()).toBe(true)
    expect(allHooks()).toEqual([])
  })

  it('marks the actions and the tabs once YouTube has stamped them', async () => {
    const actions = $('yt-flexible-actions-view-model')
    const actionsParent = actions.parentElement!
    const group = $('yt-tab-group-shape')
    const groupParent = group.parentElement!
    actions.remove()
    group.remove()

    expect(mount()).toBe(true)
    expect(hooked('title')).toHaveLength(1)
    expect(hooked('actions')).toEqual([])
    expect(hooked('tab-group')).toEqual([])

    actionsParent.append(actions)
    groupParent.append(group)

    await vi.waitFor(() => expect(hooked('actions')).toHaveLength(1), WAIT)
    expect(hooked('tab-group')).toHaveLength(1)
    expect(hooked('tab-bar').length).toBeGreaterThan(1)
  })

  it('stops following the header after the abort', async () => {
    const actions = $('yt-flexible-actions-view-model')
    const parent = actions.parentElement!
    actions.remove()
    mount()
    controller.abort()

    await afterMutations($('ytd-browse'), () => parent.append(actions))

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

  it('hooks a header YouTube replaced, on the next mount', () => {
    mount()
    const header = $('ytd-tabbed-page-header')
    const replacement = header.cloneNode(true) as Element
    replacement
      .querySelectorAll('*')
      .forEach((element) =>
        element
          .getAttributeNames()
          .filter((name) => name.startsWith('data-ytr-'))
          .forEach((name) => element.removeAttribute(name)),
      )
    header.replaceWith(replacement)

    expect(mount()).toBe(true)
    expect(hooked('title')).toEqual([replacement.querySelector('yt-dynamic-text-view-model')])
    expect(replacement.querySelector('[data-ytr-channel-actions]')).not.toBeNull()
  })

  it('hooks a header YouTube replaced without another mount', async () => {
    mount()
    const header = $('ytd-tabbed-page-header')
    const replacement = header.cloneNode(true) as Element
    replacement
      .querySelectorAll('[data-ytr-channel-title], [data-ytr-channel-actions]')
      .forEach((element) =>
        element
          .getAttributeNames()
          .filter((name) => name.startsWith('data-ytr-'))
          .forEach((name) => element.removeAttribute(name)),
      )

    await afterMutations($('ytd-browse'), () => header.replaceWith(replacement))

    await vi.waitFor(
      () =>
        expect(replacement.querySelector('[data-ytr-channel-title]')).not.toBeNull(),
      WAIT,
    )
  })

  it('hooks the headline once the header appears in a bare page', async () => {
    const browse = $('ytd-browse')
    const header = $('ytd-tabbed-page-header')
    const parent = header.parentElement!
    header.remove()

    expect(mount()).toBe(true)
    expect(allHooks()).toEqual([])

    parent.append(header)

    await vi.waitFor(() => expect(hooked('title')).toHaveLength(1), WAIT)
    expect(browse.contains(hooked('title')[0]!)).toBe(true)
  })
})
