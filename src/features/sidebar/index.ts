import {
  createCollapsible,
  createCollapsibleButton,
  createCollapsibleToggle,
} from '../../components/collapsible-button'
import {
  readSidebarCollapsibles,
  type SidebarCollapsibleName,
  type SidebarCollapsibles,
  writeSidebarCollapsible,
} from '../../storage/sidebar'
import { icons } from '../../utils/assets'
import { createHtmlElement } from '../../utils/dom'
import { logger } from '../../utils/logger'
import { notifyRouteRefresh } from '../../utils/page-state'
import { observeUntil } from '../../utils/observe'
import {
  createScope,
  detachScoped,
  type Scope,
  setScopedAttribute,
} from '../../utils/scope'
import { type Placement, placeElement } from '../../youtube/placement'
import {
  matches,
  PROBE,
  q,
  qAll,
  type QueryOptions,
} from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { insertAsideCollectionsContent } from './collections-list'
import {
  createEndpoint,
  isPlainLeftClick,
  updateEndpointsState,
} from './endpoint'
import { openCollectionsTab } from './handoff'
import { watchGuideCollapse } from './guide-state'
import { hookSingleSectionSidebar, unhookSingleSectionSidebar } from './native-hooks'
import { mountMiniGuide } from './mini-guide'

type SectionName =
  | 'primary'
  | 'subscriptions'
  | 'you'
  | 'explore'
  | 'more'
  | 'report'

export const COLLECTIONS_PLACEMENT: Placement = {
  find: 'aside.subscriptionsLink',
  climbTo: 'aside.guideItem',
  position: 'before',
}

interface Part {
  scope: Scope
  mustStayInGuide: Element[]
  built: boolean
}

interface Session extends Scope {
  drawer: Element
  mountSignal: AbortSignal
  open: SidebarCollapsibles | null
  container: Element | null
  explore: Part | null
  subscriptions: (Part & { items: Element }) | null
  collections: (Part & { collapsible: HTMLElement }) | null
  layoutMark: Scope | null
  singleSectionHooks: Scope | null
}

let current: Session | null = null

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

function buildCollapsible(
  session: Session,
  scope: Scope,
  name: SidebarCollapsibleName,
  header: HTMLAnchorElement | HTMLButtonElement,
  content: Node,
): HTMLElement {
  const collapsible = createCollapsible(header, content, {
    open: session.open![name],
    signal: scope.signal,
    onToggle: (open) => {
      session.open = { ...session.open!, [name]: open }
      void writeSidebarCollapsible(name, open)
    },
  })
  collapsible.dataset.ytrCollapsible = name
  scope.cleanups.push(() => collapsible.remove())
  return collapsible
}

function insert(
  session: Session,
  scope: Scope,
  name: SidebarCollapsibleName,
  header: HTMLAnchorElement | HTMLButtonElement,
  content: Node,
  parent: Element,
  before: ChildNode | null = null,
): HTMLElement {
  const collapsible = buildCollapsible(session, scope, name, header, content)
  parent.insertBefore(collapsible, before)
  return collapsible
}

function keepIfIntact<P extends Part>(
  part: P | null,
  container: Element,
): P | null {
  if (!part) return null
  if (part.mustStayInGuide.every((node) => container.contains(node)))
    return part
  part.scope.dispose()
  return null
}

function findPrimary(sections: Element[], options: QueryOptions) {
  const section = sections.find((item) => classify(item) === 'primary')
  if (!section) return null

  const items = q('aside.sectionItems', section, options)
  if (!items) return null

  const entries = qAll('aside.entry', items, options)
  const homeLink = q('aside.homeLink', items, options)
  const homeEntry = entries.find((entry) => entry.contains(homeLink))
  if (!homeEntry) return null

  const shortsLink = q('aside.shortsLink', items, PROBE)
  const shortsEntry = entries.find((entry) => entry.contains(shortsLink))
  return { exploreAfter: shortsEntry ?? homeEntry }
}

function findExplore(sections: Element[]) {
  const section = sections.find((item) => classify(item) === 'explore')
  if (!section) return null

  const items = q('aside.sectionItems', section, PROBE)
  const title = sectionTitle(section)
  return items && title ? { section, items, title } : null
}

function hideNativeSection(session: Session, section: Element): Part {
  const scope = createScope(session.signal)
  setScopedAttribute(scope, section, 'data-ytr-hidden')
  return { scope, mustStayInGuide: [section], built: false }
}

function syncExplore(
  session: Session,
  container: Element,
  sections: Element[],
): void {
  session.explore = keepIfIntact(session.explore, container)
  if (session.explore?.built) return
  session.explore?.scope.dispose()
  session.explore = null

  const primary = findPrimary(sections, PROBE)
  const explore = primary && findExplore(sections)
  if (!primary || !explore) return

  const hiddenAtOnce = hideNativeSection(session, explore.section)
  session.explore = hiddenAtOnce
  const stateIsStillBeingRead = !session.open
  if (stateIsStillBeingRead) return

  const { scope } = hiddenAtOnce
  setScopedAttribute(scope, explore.section, 'data-ytr-section', 'explore')
  const collapsible = insert(
    session,
    scope,
    'explore',
    createCollapsibleToggle({ title: explore.title, icon: icons.explore() }),
    detachScoped(scope, explore.items),
    primary.exploreAfter.parentElement!,
    primary.exploreAfter.nextSibling,
  )
  hiddenAtOnce.mustStayInGuide.push(collapsible)
  hiddenAtOnce.built = true
}

function hideSubscriptionsHeader(scope: Scope, items: Element): void {
  qAll('aside.collapsibleSection', items, PROBE)
    .filter((header) => !header.hasAttribute('data-ytr-hidden'))
    .forEach((header) => setScopedAttribute(scope, header, 'data-ytr-hidden'))
}

function createCollectionsHeader(signal: AbortSignal): HTMLAnchorElement {
  return createEndpoint(
    '/feed/channels',
    'Collections',
    icons.collections(),
    icons.collectionsActive(),
    openCollectionsTab,
    false,
    signal,
  )
}

function createCollectionsContent(signal: AbortSignal): HTMLElement {
  const content = createHtmlElement('div', 'yt-collections__content')
  insertAsideCollectionsContent(content, signal)
  return content
}

function buildSubscriptions(
  session: Session,
  section: Element,
): Session['subscriptions'] {
  const items = q('aside.sectionItems', section, PROBE)
  const header = items && q('aside.collapsibleSection', items, PROBE)
  const link = header && q('aside.subscriptionsLink', header, PROBE)
  if (!items || !link) return null

  const title =
    q('aside.entryTitle', header, PROBE)?.textContent?.trim() ||
    'Subscriptions'

  const scope = createScope(session.signal)
  const { signal } = scope
  setScopedAttribute(scope, section, 'data-ytr-section', 'subscriptions')
  const collections = insert(
    session,
    scope,
    'collections',
    createCollectionsHeader(signal),
    createCollectionsContent(signal),
    section,
  )

  // Hidden, not removed: our Subscriptions header clicks its native link.
  hideSubscriptionsHeader(scope, items)
  const subscriptions = insert(
    session,
    scope,
    'subscriptions',
    createCollapsibleButton({
      title,
      endpoint: '/feed/subscriptions',
      icon: icons.subscriptions(),
      iconActive: icons.subscriptionsActive(),
      signal,
    }),
    detachScoped(scope, items),
    section,
  )

  return {
    scope,
    mustStayInGuide: [section, collections, subscriptions, items],
    built: true,
    items,
  }
}

function syncSubscriptions(
  session: Session,
  container: Element,
  sections: Element[],
): { addedEndpoints: boolean } {
  session.subscriptions = keepIfIntact(session.subscriptions, container)
  if (session.subscriptions) {
    const { scope, items } = session.subscriptions
    hideSubscriptionsHeader(scope, items)
    return { addedEndpoints: false }
  }

  const section = sections.find((item) => classify(item) === 'subscriptions')
  session.subscriptions = section ? buildSubscriptions(session, section) : null
  return { addedEndpoints: !!session.subscriptions }
}

function markSections(session: Session, sections: Element[]): void {
  sections
    .filter((section) => !section.hasAttribute('data-ytr-section'))
    .forEach((section) => {
      const name = classify(section)
      if (!name || name === 'explore' || name === 'subscriptions') return
      setScopedAttribute(session, section, 'data-ytr-section', name)
    })
}

function isSingleSectionGuide(container: Element): boolean {
  return matches('aside.singleSections', container)
}

function isBeforeSubscriptions(collapsible: Element): boolean {
  const next = collapsible.nextElementSibling
  return (
    !!next &&
    matches('aside.guideItem', next) &&
    !!q('aside.subscriptionsLink', next, PROBE)
  )
}

function buildSingleSectionCollections(
  session: Session,
  container: Element,
): Session['collections'] {
  const subscriptionsLink = q('aside.subscriptionsLink', container, PROBE)
  if (!subscriptionsLink || !q('aside.youLink', container, PROBE)) return null

  const scope = createScope(session.signal)
  const collapsible = buildCollapsible(
    session,
    scope,
    'collections',
    createCollectionsHeader(scope.signal),
    createCollectionsContent(scope.signal),
  )
  if (!placeElement(collapsible, COLLECTIONS_PLACEMENT, container)) {
    scope.dispose()
    return null
  }
  subscriptionsLink.addEventListener(
    'click',
    (event) => {
      if (!isPlainLeftClick(event)) return
      notifyRouteRefresh()
    },
    { signal: scope.signal },
  )
  return {
    scope,
    mustStayInGuide: [collapsible, subscriptionsLink],
    built: true,
    collapsible,
  }
}

function syncSingleSectionCollections(
  session: Session,
  container: Element,
): { addedEndpoints: boolean } {
  session.collections = keepIfIntact(session.collections, container)
  if (session.collections && !isBeforeSubscriptions(session.collections.collapsible)) {
    session.collections.scope.dispose()
    session.collections = null
  }
  if (session.collections) return { addedEndpoints: false }

  session.collections = buildSingleSectionCollections(session, container)
  return { addedEndpoints: !!session.collections }
}

function syncLayoutMark(
  session: Session,
  container: Element,
  singleSection: boolean,
): void {
  if (singleSection) {
    session.layoutMark?.dispose()
    session.layoutMark = null
  } else if (!session.layoutMark) {
    session.layoutMark = createScope(session.signal)
    setScopedAttribute(session.layoutMark, container, 'data-ytr-sidebar')
  }
}

function syncSingleSectionHooks(
  session: Session,
  container: Element,
  singleSection: boolean,
): void {
  if (!singleSection) {
    session.singleSectionHooks?.dispose()
    session.singleSectionHooks = null
    return
  }
  if (!session.singleSectionHooks) {
    session.singleSectionHooks = createScope(session.signal)
    session.singleSectionHooks.cleanups.push(() => unhookSingleSectionSidebar(container))
  }
  hookSingleSectionSidebar(container)
}

function dropParts(...parts: (Part | null)[]): void {
  parts.forEach((part) => part?.scope.dispose())
}

function reconcile(session: Session, container: Element) {
  const singleSection = isSingleSectionGuide(container)
  syncLayoutMark(session, container, singleSection)
  syncSingleSectionHooks(session, container, singleSection)

  if (singleSection) {
    dropParts(session.explore, session.subscriptions)
    session.explore = null
    session.subscriptions = null
    return syncSingleSectionCollections(session, container)
  }

  dropParts(session.collections)
  session.collections = null
  const sections = qAll('aside.section', container, PROBE)
  syncExplore(session, container, sections)
  markSections(session, sections)
  return syncSubscriptions(session, container, sections)
}

function keepInSync(session: Session, container: Element): void {
  const observer = new MutationObserver(() => {
    if (reconcile(session, container).addedEndpoints) updateEndpointsState()
  })
  observer.observe(container, { childList: true, subtree: true })
  session.signal.addEventListener('abort', () => observer.disconnect(), {
    once: true,
  })
}

function build(session: Session, options: QueryOptions): boolean {
  const container = q('aside.sectionsContainer', session.drawer, options)
  if (!container) return false

  const sections = qAll('aside.section', container, options)
  if (!findPrimary(sections, options)) return false

  if (!session.open) {
    syncExplore(session, container, sections)
    return false
  }

  session.container = container
  reconcile(session, container)
  keepInSync(session, container)
  updateEndpointsState()
  return true
}

async function start(session: Session): Promise<void> {
  const stored = readSidebarCollapsibles()
  const stopWaiting = observeUntil(
    (observer) =>
      observer.observe(session.drawer, { childList: true, subtree: true }),
    () => build(session, PROBE),
    session.signal,
  )
  build(session, PROBE)

  session.open = await stored
  if (session.signal.aborted) return
  if (build(session, {})) stopWaiting()
}

function createSession(drawer: Element, mountSignal: AbortSignal): Session {
  return {
    ...createScope(mountSignal),
    drawer,
    mountSignal,
    open: null,
    container: null,
    explore: null,
    subscriptions: null,
    collections: null,
    layoutMark: null,
    singleSectionHooks: null,
  }
}

function mountSidebar({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  mountMiniGuide(signal)

  const drawer = q('aside.drawer', document, PROBE)
  if (!drawer) return false

  if (current?.drawer === drawer && current.mountSignal === signal) {
    if (!current.container) return false
    if (drawer.contains(current.container)) return true
  }

  current?.dispose()
  current = createSession(drawer, signal)
  watchGuideCollapse(drawer, current.signal)
  start(current).catch((error: unknown) => {
    logger.warn('sidebar: not mounted', error)
  })
  return false
}

export default defineFeature({
  name: 'sidebar',
  routes: 'all',
  mount: mountSidebar,
})
