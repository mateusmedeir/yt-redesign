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
import { logger } from '../../utils/logger'
import { q, qAll, type QueryOptions } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { insertAsideCollectionsContent } from './collections-list'
import { createEndpoint, updateEndpointsState } from './endpoint'
import { openCollectionsTab } from './handoff'

type SectionName =
  | 'primary'
  | 'subscriptions'
  | 'you'
  | 'explore'
  | 'more'
  | 'report'

const PROBE: QueryOptions = { silent: true }

interface Scope {
  signal: AbortSignal
  undo: (() => void)[]
  dispose(): void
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

function createScope(parent: AbortSignal): Scope {
  const controller = new AbortController()
  const { signal } = controller
  const undo: Scope['undo'] = []
  parent.addEventListener('abort', () => controller.abort(), { signal })
  signal.addEventListener(
    'abort',
    () => undo.splice(0).reverse().forEach((revert) => revert()),
    { once: true },
  )
  return { signal, undo, dispose: () => controller.abort() }
}

function setAttribute(
  scope: Scope,
  element: Element,
  name: string,
  value = '',
): void {
  element.setAttribute(name, value)
  scope.undo.push(() => element.removeAttribute(name))
}

function adopt(scope: Scope, node: Element): DocumentFragment {
  const parent = node.parentNode!
  const next = node.nextSibling
  scope.undo.push(() => {
    parent.insertBefore(node, next?.parentNode === parent ? next : null)
  })
  const fragment = document.createDocumentFragment()
  fragment.appendChild(node)
  return fragment
}

function insert(
  session: Session,
  scope: Scope,
  name: SidebarCollapsibleName,
  header: HTMLElement,
  content: Node,
  parent: Element,
  before: ChildNode | null = null,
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
  parent.insertBefore(collapsible, before)
  scope.undo.push(() => collapsible.remove())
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
  setAttribute(scope, section, 'data-ytr-hidden')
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
  setAttribute(scope, explore.section, 'data-ytr-section', 'explore')
  const collapsible = insert(
    session,
    scope,
    'explore',
    createCollapsibleToggle({ title: explore.title, icon: icons.explore() }),
    adopt(scope, explore.items),
    primary.exploreAfter.parentElement!,
    primary.exploreAfter.nextSibling,
  )
  hiddenAtOnce.mustStayInGuide.push(collapsible)
  hiddenAtOnce.built = true
}

function hideSubscriptionsHeader(scope: Scope, items: Element): void {
  qAll('aside.collapsibleSection', items, PROBE)
    .filter((header) => !header.hasAttribute('data-ytr-hidden'))
    .forEach((header) => setAttribute(scope, header, 'data-ytr-hidden'))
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
  const collectionsContent = document.createElement('div')
  collectionsContent.classList.add('yt-collections__content')
  insertAsideCollectionsContent(collectionsContent, signal)

  setAttribute(scope, section, 'data-ytr-section', 'subscriptions')
  const collections = insert(
    session,
    scope,
    'collections',
    createEndpoint(
      '/feed/channels',
      'Collections',
      icons.collections(),
      icons.collectionsActive(),
      openCollectionsTab,
      false,
      signal,
    ),
    collectionsContent,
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
    adopt(scope, items),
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
      setAttribute(session, section, 'data-ytr-section', name)
    })
}

function reconcile(session: Session, container: Element) {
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

  setAttribute(session, container, 'data-ytr-sidebar')
  session.container = container
  reconcile(session, container)
  keepInSync(session, container)
  updateEndpointsState()
  return true
}

async function start(session: Session): Promise<void> {
  const stored = readSidebarCollapsibles()
  const waiting = new MutationObserver(() => {
    if (build(session, PROBE)) waiting.disconnect()
  })
  waiting.observe(session.drawer, { childList: true, subtree: true })
  session.signal.addEventListener('abort', () => waiting.disconnect(), {
    once: true,
  })
  build(session, PROBE)

  session.open = await stored
  if (session.signal.aborted) return
  if (build(session, {})) waiting.disconnect()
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
  }
}

function mountSidebar({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const drawer = q('aside.drawer', document, PROBE)
  if (!drawer) return false

  if (current?.drawer === drawer && current.mountSignal === signal) {
    if (!current.container) return false
    if (drawer.contains(current.container)) return true
  }

  current?.dispose()
  current = createSession(drawer, signal)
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
