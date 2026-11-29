import { q, type QueryOptions, type SelectorKey } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'

const HOOKS = {
  searchRow: 'data-ytr-header-search-row',
  searchInputBox: 'data-ytr-header-search-input-box',
  searchButton: 'data-ytr-header-search-button',
  searchInnerIcon: 'data-ytr-header-search-inner-icon',
  searchSuggestions: 'data-ytr-header-search-suggestions',
  create: 'data-ytr-header-create',
  createLabel: 'data-ytr-header-create-label',
} as const

const PROBE: QueryOptions = { silent: true }

interface Part {
  slot: SelectorKey
  sync(session: Session): boolean
}

interface Session {
  masthead: Element
  signal: AbortSignal
  mountSignal: AbortSignal
  anchors: Set<Element>
  partsWithoutSlot: Set<Part>
  keepInSync: MutationObserver
  dispose(): void
}

let current: Session | null = null

function mark(element: Element | null, hook: string): void {
  if (element && !element.hasAttribute(hook)) element.setAttribute(hook, '')
}

function removeHooks(masthead: Element): void {
  Object.values(HOOKS).forEach((hook) => {
    masthead
      .querySelectorAll(`[${hook}]`)
      .forEach((element) => element.removeAttribute(hook))
  })
}

function watch(
  session: Session,
  anchor: Element,
  options: MutationObserverInit = { childList: true },
): void {
  if (session.anchors.has(anchor)) return
  session.anchors.add(anchor)
  session.keepInSync.observe(anchor, options)
}

function syncSearch(session: Session): boolean {
  const searchbox = q('header.searchbox', session.masthead, PROBE)
  if (!searchbox) return false
  watch(session, searchbox)

  const find = (key: SelectorKey, options?: QueryOptions) =>
    q(key, session.masthead, options)
  const row = find('header.searchInputContainer')
  const inputBox = find('header.searchInputBox')
  const form = find('header.searchForm')
  const button = find('header.searchButton')
  if (!row || !inputBox || !form || !button) return false

  mark(row, HOOKS.searchRow)
  mark(inputBox, HOOKS.searchInputBox)
  mark(button, HOOKS.searchButton)
  mark(find('header.searchInnerIcon', PROBE), HOOKS.searchInnerIcon)
  mark(find('header.searchSuggestions', PROBE), HOOKS.searchSuggestions)
  watch(session, form)
  return true
}

function syncEndButtons(session: Session): boolean {
  const endButtons = q('header.endButtons', session.masthead, PROBE)
  if (!endButtons) return false
  // Polymer stamps a button's content after the renderer is already in place.
  watch(session, endButtons, { childList: true, subtree: true })

  const create = q('header.createButton', session.masthead, PROBE)
  const label = create && q('header.createButtonLabel', create, PROBE)
  if (label) {
    mark(create, HOOKS.create)
    mark(label, HOOKS.createLabel)
  }
  return true
}

const PARTS: readonly Part[] = [
  { slot: 'header.center', sync: syncSearch },
  { slot: 'header.end', sync: syncEndButtons },
]

function waitUntilReady(session: Session, slot: Element, part: Part): void {
  if (part.sync(session)) return
  const waiting = new MutationObserver(() => {
    if (part.sync(session)) waiting.disconnect()
  })
  waiting.observe(slot, { childList: true, subtree: true })
  session.signal.addEventListener('abort', () => waiting.disconnect())
}

function attachParts(session: Session): void {
  session.partsWithoutSlot.forEach((part) => {
    const slot = q(part.slot, session.masthead, PROBE)
    if (!slot) return
    session.partsWithoutSlot.delete(part)
    session.anchors.add(slot)
    waitUntilReady(session, slot, part)
  })
}

function createSession(masthead: Element, mountSignal: AbortSignal): Session {
  const controller = new AbortController()
  const { signal } = controller
  const session: Session = {
    masthead,
    signal,
    mountSignal,
    anchors: new Set(),
    partsWithoutSlot: new Set(PARTS),
    keepInSync: new MutationObserver(() =>
      PARTS.forEach((part) => part.sync(session)),
    ),
    dispose: () => controller.abort(),
  }

  mountSignal.addEventListener('abort', session.dispose, { signal })
  signal.addEventListener('abort', () => {
    session.keepInSync.disconnect()
    removeHooks(masthead)
    if (current === session) current = null
  })

  return session
}

function isStillMounted(
  session: Session,
  masthead: Element,
  mountSignal: AbortSignal,
): boolean {
  return (
    session.masthead === masthead &&
    session.mountSignal === mountSignal &&
    [...session.anchors].every((anchor) => anchor.isConnected)
  )
}

function mountHeader({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const masthead = q('header.masthead', document, PROBE)
  if (!masthead) return false
  if (!current || !isStillMounted(current, masthead, signal)) {
    current?.dispose()
    current = createSession(masthead, signal)
  }
  attachParts(current)
  return true
}

export default defineFeature({
  name: 'header',
  routes: 'all',
  mount: mountHeader,
})
