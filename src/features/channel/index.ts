import { removeHooksWithin, setHook, type HookAttribute } from '../../utils/hooks'
import {
  hasAddedNodes,
  observeAncestors,
  observeUntil,
} from '../../utils/observe'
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
  header: Element | null
  mountSignal: AbortSignal
  scope: Scope
  sync(): void
}

let current: Session | null = null

function markWithin(
  root: Element,
  key: SelectorKey,
  hook: HookAttribute,
): Element | null {
  const element = q(key, root, PROBE)
  setHook(element, hook)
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
    setHook(bar, HOOKS.tabBar),
  )
  markWithin(group, 'channel.searchTab', HOOKS.searchTab)
}

function startSession(
  browse: Element,
  header: Element | null,
  mountSignal: AbortSignal,
): Session {
  current?.scope.dispose()
  const scope = createScope(mountSignal)
  const session: Session = {
    browse,
    header,
    mountSignal,
    scope,
    sync: () => {
      const pageHeader = header && q('channel.pageHeader', header, PROBE)
      if (pageHeader) syncHeadline(pageHeader)
      syncTabs(browse)
    },
  }
  current = session

  if (header) {
    observeUntil(
      (observer) =>
        observer.observe(header, { childList: true, subtree: true }),
      (records) => {
        if (hasAddedNodes(records)) session.sync()
        return false
      },
      scope.signal,
    )
  }
  observeUntil(
    (observer) => {
      if (header) observeAncestors(observer, header, browse)
      else observer.observe(browse, { childList: true })
    },
    (records) => {
      if (!browse.isConnected) {
        scope.dispose()
        return true
      }
      if (!hasAddedNodes(records)) return false
      const next = q('channel.header', browse, PROBE)
      if (next === header && header?.isConnected !== false) return false
      startSession(browse, next, mountSignal).sync()
      return true
    },
    scope.signal,
  )
  scope.cleanups.push(() => {
    removeHooksWithin(browse, HOOKS)
    if (current === session) current = null
  })
  return session
}

function isStillMounted(
  session: Session,
  browse: Element,
  header: Element | null,
  mountSignal: AbortSignal,
): boolean {
  return (
    session.browse === browse &&
    session.header === header &&
    session.mountSignal === mountSignal
  )
}

function mountChannel({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const browse = q('channel.browse', document, PROBE)
  if (!browse) {
    current?.scope.dispose()
    return true
  }

  const header = q('channel.header', browse, PROBE)
  if (!current || !isStillMounted(current, browse, header, signal)) {
    startSession(browse, header, signal)
  }
  current?.sync()
  return true
}

export default defineFeature({
  name: 'channel',
  routes: ['channel'],
  mount: mountChannel,
})
