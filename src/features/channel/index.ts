import { removeHooks } from '../../utils/hooks'
import { hasAddedNodes, observeUntil } from '../../utils/observe'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'

const HOOKS = {
  avatar: 'data-ytr-channel-avatar',
  headlineInfo: 'data-ytr-channel-headline-info',
  title: 'data-ytr-channel-title',
  description: 'data-ytr-channel-description',
  attribution: 'data-ytr-channel-attribution',
  actions: 'data-ytr-channel-actions',
  tabGroup: 'data-ytr-channel-tab-group',
  tabSlider: 'data-ytr-channel-tab-slider',
  tabBar: 'data-ytr-channel-tab-bar',
  searchTab: 'data-ytr-channel-search-tab',
} as const

interface Session {
  browse: Element
  mountSignal: AbortSignal
  scope: Scope
  sync(): void
}

let current: Session | null = null

function mark(element: Element | null, hook: string): void {
  if (element && !element.hasAttribute(hook)) element.setAttribute(hook, '')
}

function markWithin(
  root: Element,
  key: SelectorKey,
  hook: string,
): Element | null {
  const element = q(key, root, PROBE)
  mark(element, hook)
  return element
}

function syncHeadline(pageHeader: Element): void {
  markWithin(pageHeader, 'channel.avatar', HOOKS.avatar)
  const info = markWithin(pageHeader, 'channel.headlineInfo', HOOKS.headlineInfo)
  if (!info) return

  markWithin(info, 'channel.title', HOOKS.title)
  markWithin(info, 'channel.description', HOOKS.description)
  markWithin(info, 'channel.attribution', HOOKS.attribution)
  markWithin(info, 'channel.actions', HOOKS.actions)
}

function syncTabs(browse: Element): void {
  const group = markWithin(browse, 'channel.tabGroup', HOOKS.tabGroup)
  if (!group) return

  markWithin(group, 'channel.tabSlider', HOOKS.tabSlider)
  qAll('channel.tabBar', group, PROBE).forEach((bar) =>
    mark(bar, HOOKS.tabBar),
  )
  markWithin(group, 'channel.searchTab', HOOKS.searchTab)
}

function createSession(
  browse: Element,
  header: Element,
  mountSignal: AbortSignal,
): Session {
  const scope = createScope(mountSignal)
  const session: Session = {
    browse,
    mountSignal,
    scope,
    sync: () => {
      const pageHeader = q('channel.pageHeader', header, PROBE)
      if (pageHeader) syncHeadline(pageHeader)
      syncTabs(browse)
    },
  }

  // YouTube stamps the header and the tabs after the page element exists, and
  // stamps them again when moving to another channel.
  observeUntil(
    (observer) =>
      observer.observe(header, { childList: true, subtree: true }),
    (records) => {
      if (hasAddedNodes(records)) session.sync()
      return false
    },
    scope.signal,
  )
  scope.cleanups.push(() => {
    removeHooks(browse, HOOKS)
    if (current === session) current = null
  })
  return session
}

function mountChannel({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const browse = q('channel.browse', document, PROBE)
  const header = browse && q('channel.header', browse, PROBE)
  if (!browse || !header || !q('channel.pageHeader', header, PROBE)) {
    return false
  }

  if (!current || current.browse !== browse || current.mountSignal !== signal) {
    current?.scope.dispose()
    current = createSession(browse, header, signal)
  }
  current.sync()
  return true
}

export default defineFeature({
  name: 'channel',
  routes: ['channel'],
  mount: mountChannel,
})
