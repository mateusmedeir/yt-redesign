import {
  createCollapsible,
  createCollapsibleButton,
  createCollapsibleToggle,
} from '../../components/collapsible-button'
import {
  readSidebarCollapsibles,
  type SidebarCollapsibleName,
  type SidebarCollapsibles,
  writeSidebarCollapsibles,
} from '../../storage/sidebar'
import { icons } from '../../utils/assets'
import { logger } from '../../utils/logger'
import { q, qAll, type QueryOptions } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { insertAsideCollectionsContent } from './collections-list'
import { updateEndpointsState } from './endpoint'
import { writeHandoff } from './handoff'

type SectionName =
  | 'primary'
  | 'subscriptions'
  | 'you'
  | 'explore'
  | 'more'
  | 'report'

const PROBE: QueryOptions = { silent: true }

interface Session {
  /** The signal of the mount that created it. */
  mountSignal: AbortSignal
  /** Aborted with the mount, or earlier when a new session replaces this one. */
  controller: AbortController
  /** `controller.signal`: everything the session creates is bound to it. */
  signal: AbortSignal
  /** Reading the stored state, or waiting for YouTube to render the guide. */
  pending: boolean
  /** `null` until the stored state has been read. */
  open: SidebarCollapsibles | null
  /** Reverts, in reverse order, what was done to YouTube's elements. */
  undo: (() => void)[]
}

// Keyed by element, so a drawer YouTube recreates starts over.
const sessions = new WeakMap<Element, Session>()

function classify(section: Element): SectionName | null {
  const has = (key: Parameters<typeof q>[0]) => !!q(key, section, PROBE)

  if (has('aside.homeLink')) return 'primary'
  if (has('aside.collapsibleSection')) {
    if (has('aside.subscriptionsLink')) return 'subscriptions'
    if (has('aside.youLink')) return 'you'
  }
  if (sectionTitle(section)) {
    if (has('aside.exploreAnchor')) return 'explore'
    if (has('aside.moreFromYouTubeAnchor')) return 'more'
    if (has('aside.collapsibleEntry')) return 'explore'
  }
  if (has('aside.reportHistoryLink')) return 'report'
  return null
}

function sectionTitle(section: Element): string {
  return q('aside.sectionTitle', section, PROBE)?.textContent?.trim() ?? ''
}

function setAttribute(
  session: Session,
  element: Element,
  name: string,
  value = '',
): void {
  element.setAttribute(name, value)
  session.undo.push(() => element.removeAttribute(name))
}

/** Moves a YouTube node into one of ours, and back on abort. */
function adopt(session: Session, node: Element): DocumentFragment {
  const parent = node.parentNode!
  const next = node.nextSibling
  session.undo.push(() => {
    parent.insertBefore(node, next?.parentNode === parent ? next : null)
  })
  const fragment = document.createDocumentFragment()
  fragment.appendChild(node)
  return fragment
}

function insert(
  session: Session,
  name: SidebarCollapsibleName,
  header: HTMLElement,
  content: Node,
  parent: Element,
  before: ChildNode | null = null,
): void {
  const collapsible = createCollapsible(header, content, {
    open: session.open![name],
    signal: session.signal,
    onToggle: (open) => {
      session.open = { ...session.open!, [name]: open }
      void writeSidebarCollapsibles(session.open)
    },
  })
  collapsible.dataset.ytrCollapsible = name
  parent.insertBefore(collapsible, before)
  // Runs before the adopted content is moved back (reverse order).
  session.undo.push(() => collapsible.remove())
}

function hideSubscriptionsHeader(session: Session, items: Element): void {
  qAll('aside.collapsibleSection', items, PROBE)
    .filter((header) => !header.hasAttribute('data-ytr-hidden'))
    .forEach((header) => setAttribute(session, header, 'data-ytr-hidden'))
}

/** Collections and Subscriptions. Both exist only when signed in. */
function buildSubscriptions(session: Session, section: Element): boolean {
  const items = q('aside.sectionItems', section, PROBE)
  const header = items && q('aside.collapsibleSection', items, PROBE)
  const link = header && q('aside.subscriptionsLink', header, PROBE)
  if (!items || !link) return false

  const title =
    q('aside.entryTitle', header, PROBE)?.textContent?.trim() ||
    'Subscriptions'

  const { signal } = session
  const collectionsContent = document.createElement('div')
  collectionsContent.classList.add('yt-collections__content')
  insertAsideCollectionsContent(collectionsContent, signal)

  insert(
    session,
    'collections',
    createCollapsibleButton({
      title: 'Collections',
      endpoint: '/feed/channels',
      icon: icons.collections(),
      iconActive: icons.collectionsActive(),
      onClick: () =>
        writeHandoff('ytr-selected-collections-tab', 'collections'),
      signal,
    }),
    collectionsContent,
    section,
  )

  // The hidden native link stays in the DOM: our header clicks it.
  hideSubscriptionsHeader(session, items)
  insert(
    session,
    'subscriptions',
    createCollapsibleButton({
      title,
      endpoint: '/feed/subscriptions',
      icon: icons.subscriptions(),
      iconActive: icons.subscriptionsActive(),
      signal,
    }),
    adopt(session, items),
    section,
  )

  // YouTube re-renders the list in place, with a new, visible header.
  const observer = new MutationObserver(() =>
    hideSubscriptionsHeader(session, items),
  )
  observer.observe(items, { childList: true })
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })

  return true
}

/** Marks the sections not handled yet; YouTube may render some of them late. */
function syncSections(session: Session, container: Element): void {
  qAll('aside.section', container, PROBE)
    .filter((section) => !section.hasAttribute('data-ytr-section'))
    .forEach((section) => {
      const name = classify(section)
      if (!name) return
      if (name === 'subscriptions' && !buildSubscriptions(session, section))
        return
      setAttribute(session, section, 'data-ytr-section', name)
    })
}

/** Returns `false`, having changed nothing, while an anchor is missing. */
function refactorSections(
  session: Session,
  drawer: Element,
  options: QueryOptions,
): boolean {
  const container = q('aside.sectionsContainer', drawer, options)
  if (!container) return false
  if (container.hasAttribute('data-ytr-sidebar')) return true

  const sections = qAll('aside.section', container, options)
  const primary = sections.find((section) => classify(section) === 'primary')
  const explore = sections.find((section) => classify(section) === 'explore')
  if (!primary || !explore) return false

  const primaryItems = q('aside.sectionItems', primary, options)
  const entries = primaryItems
    ? qAll('aside.entry', primaryItems, options)
    : []
  const homeLink = primaryItems && q('aside.homeLink', primaryItems, options)
  const homeEntry = entries.find((entry) => entry.contains(homeLink))
  const exploreItems = q('aside.sectionItems', explore, options)
  const exploreTitle = sectionTitle(explore)
  if (!primaryItems || !homeEntry || !exploreItems || !exploreTitle)
    return false

  // Shorts is the entry after Home whose link has no address.
  const next = entries[entries.indexOf(homeEntry) + 1]
  const nextLink = next && q('aside.entryLink', next, PROBE)
  const isShorts = !!nextLink && !nextLink.hasAttribute('href')
  const anchor = isShorts ? next : homeEntry

  setAttribute(session, container, 'data-ytr-sidebar')
  setAttribute(session, explore, 'data-ytr-hidden')
  setAttribute(session, explore, 'data-ytr-section', 'explore')
  insert(
    session,
    'explore',
    createCollapsibleToggle({ title: exploreTitle, icon: icons.explore() }),
    adopt(session, exploreItems),
    anchor.parentElement!,
    anchor.nextSibling,
  )
  syncSections(session, container)

  return true
}

async function start(session: Session, drawer: Element): Promise<void> {
  // Read first, so the collapsibles are born in their stored state.
  session.open = await readSidebarCollapsibles()
  const { signal } = session
  if (signal.aborted) return

  const finish = () => {
    session.pending = false
    updateEndpointsState()
  }
  // Only the first attempt reports misses, not one per mutation.
  if (refactorSections(session, drawer, {})) return finish()

  const observer = new MutationObserver(() => {
    if (!refactorSections(session, drawer, PROBE)) return
    observer.disconnect()
    finish()
  })
  observer.observe(drawer, { childList: true, subtree: true })
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })
}

/** Tears down the drawer's previous session before creating the new one. */
function createSession(drawer: Element, mountSignal: AbortSignal): Session {
  sessions.get(drawer)?.controller.abort()

  const controller = new AbortController()
  const { signal } = controller
  const session: Session = {
    mountSignal,
    controller,
    signal,
    pending: true,
    open: null,
    undo: [],
  }
  sessions.set(drawer, session)
  // Detached from the mount signal as soon as the session is aborted.
  mountSignal.addEventListener('abort', () => controller.abort(), { signal })
  // Registered first, so it runs before the observers disconnect.
  signal.addEventListener(
    'abort',
    () => {
      session.undo.reverse().forEach((undo) => undo())
      session.undo = []
      if (sessions.get(drawer) === session) sessions.delete(drawer)
    },
    { once: true },
  )
  return session
}

/** The router calls this on every mutation: keep the repeated path cheap. */
function mountSidebar({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const drawer = q('aside.drawer', document, PROBE)
  if (!drawer) return false

  const session = sessions.get(drawer)
  const container = q('aside.sectionsContainer', drawer, PROBE)

  if (container?.hasAttribute('data-ytr-sidebar')) {
    if (session && !session.pending) syncSections(session, container)
    updateEndpointsState()
    return true
  }

  // First mount of this drawer, or YouTube rebuilt the guide inside it.
  if (!session || session.mountSignal !== signal || !session.pending) {
    start(createSession(drawer, signal), drawer).catch((error: unknown) => {
      logger.warn('sidebar: not mounted', error)
    })
  }
  return false
}

export default defineFeature({
  name: 'sidebar',
  routes: 'all',
  mount: mountSidebar,
})
