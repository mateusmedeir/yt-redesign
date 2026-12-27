import { createFlyout } from '../../components/flyout'
import { translate } from '../../i18n'
import { icons } from '../../utils/assets'
import { createHtmlElement } from '../../utils/dom'
import { setHook } from '../../utils/hooks'
import { notifyRouteRefresh } from '../../utils/page-state'
import { createScope, type Scope } from '../../utils/scope'
import { type Placement, placeElement } from '../../youtube/placement'
import { matches, PROBE, q } from '../../youtube/selectors'
import { insertAsideCollectionsContent } from './collections-list'
import { createEndpoint, isPlainLeftClick, updateEndpointsState } from './endpoint'
import { openCollectionsTab } from './handoff'
import { hookRailMiniGuide, unhookRailMiniGuide } from './native-hooks'
import { watchRailPopups } from './native-popup'

const MASTHEAD_GAP_PX = 8

export const MINI_COLLECTIONS_PLACEMENT: Placement = {
  find: 'aside.miniGuideSubscriptionsLink',
  climbTo: 'aside.miniGuideItem',
  position: 'before',
}

interface Entry {
  scope: Scope
  element: HTMLElement
}

interface MiniSession extends Scope {
  miniGuide: Element
  mountSignal: AbortSignal
  entry: Entry | null
  hooks: Scope | null
  popups: Scope | null
}

let current: MiniSession | null = null

function isSignedInRail(miniGuide: Element): boolean {
  return (
    matches('aside.miniGuideRail', miniGuide) &&
    !!q('aside.miniGuideYouLink', miniGuide, PROBE) &&
    !!q('aside.miniGuideSubscriptionsLink', miniGuide, PROBE)
  )
}

function isBeforeSubscriptions(element: Element): boolean {
  const next = element.nextElementSibling
  return (
    !!next &&
    matches('aside.miniGuideItem', next) &&
    !!q('aside.miniGuideSubscriptionsLink', next, PROBE)
  )
}

function isMiniGuideShown(miniGuide: Element): boolean {
  return (
    matches('aside.miniGuideShown', miniGuide) &&
    !q('aside.miniGuideDrawerOpened', document, PROBE)
  )
}

function mastheadBottom(): number {
  const masthead = q('header.masthead', document, PROBE)
  return masthead
    ? masthead.getBoundingClientRect().bottom + MASTHEAD_GAP_PX
    : 0
}

function dismissNativePopup(): void {
  q('aside.miniGuideOpenPopup', document, PROBE)?.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  )
}

function createNotice(): HTMLParagraphElement {
  const notice = createHtmlElement('p', 'ytr-flyout__empty')
  notice.textContent = translate('noCollectionsYet')
  notice.hidden = true
  return notice
}

function renderManageAction(content: HTMLElement, signal: AbortSignal): void {
  const manage = createEndpoint(
    '/feed/channels',
    translate('manageCollections'),
    null,
    null,
    openCollectionsTab,
    false,
    signal,
  )
  manage.setAttribute('role', 'menuitem')
  content.appendChild(manage)
}

function createRailEntry(
  signal: AbortSignal,
): { element: HTMLElement; anchor: HTMLAnchorElement; trigger: HTMLButtonElement } {
  const title = translate('collections')
  const element = createHtmlElement('div', 'ytr-mini-guide-entry')
  setHook(element, 'data-ytr-mini-collections')

  const anchor = createEndpoint(
    '/feed/channels',
    title,
    icons.collections(),
    icons.collectionsActive(),
    openCollectionsTab,
    false,
    signal,
  )
  anchor.setAttribute('aria-label', title)

  const trigger = createHtmlElement('button', 'ytr-mini-guide-entry__trigger')
  trigger.type = 'button'
  trigger.setAttribute('aria-label', translate('showCollections'))

  element.append(anchor, trigger)
  return { element, anchor, trigger }
}

function buildEntry(session: MiniSession): Entry | null {
  const { miniGuide } = session
  const scope = createScope(session.signal)
  const { signal } = scope
  const { element, anchor, trigger } = createRailEntry(signal)
  if (!placeElement(element, MINI_COLLECTIONS_PLACEMENT, miniGuide)) {
    scope.dispose()
    return null
  }
  scope.cleanups.push(() => element.remove())

  const content = document.createElement('div')
  content.setAttribute('role', 'presentation')
  const notice = createNotice()
  let openScope: Scope | null = null

  const flyout = createFlyout({
    anchor: element,
    trigger,
    title: translate('collections'),
    notice,
    content,
    signal,
    topBound: mastheadBottom,
    onBeforeOpen: () => {
      dismissNativePopup()
      openScope?.dispose()
      openScope = createScope(signal)
      content.replaceChildren()
      const count = insertAsideCollectionsContent(content, openScope.signal, {
        role: 'menuitem',
        onSelect: () => flyout.close(),
      })
      notice.hidden = count > 0
      if (count === 0) renderManageAction(content, openScope.signal)
      updateEndpointsState()
    },
    onClose: () => openScope?.dispose(),
  })

  anchor.addEventListener('click', () => flyout.close(), { signal })
  const closeOnOtherItem = (event: Event) => {
    if (event.target instanceof Node && !element.contains(event.target))
      flyout.close()
  }
  miniGuide.addEventListener('pointerover', closeOnOtherItem, { signal })
  miniGuide.addEventListener('focusin', closeOnOtherItem, { signal })

  q('aside.miniGuideSubscriptionsLink', miniGuide, PROBE)?.addEventListener(
    'click',
    (event) => {
      if (!isPlainLeftClick(event)) return
      notifyRouteRefresh()
    },
    { signal },
  )

  const closeWhenReplacedByDrawer = new MutationObserver(() => {
    if (!isMiniGuideShown(miniGuide)) flyout.close()
  })
  closeWhenReplacedByDrawer.observe(miniGuide, { attributes: true })
  const drawer = q('aside.drawer', document, PROBE)
  if (drawer) closeWhenReplacedByDrawer.observe(drawer, { attributes: true })
  scope.cleanups.push(() => closeWhenReplacedByDrawer.disconnect())

  return { scope, element }
}

function syncRailHooks(session: MiniSession): void {
  const { miniGuide } = session
  if (!matches('aside.miniGuideRail', miniGuide)) {
    session.hooks?.dispose()
    session.hooks = null
    session.popups?.dispose()
    session.popups = null
    return
  }
  session.popups ??= watchRailPopups(miniGuide, session.signal)
  if (!session.hooks) {
    session.hooks = createScope(session.signal)
    session.hooks.cleanups.push(() => unhookRailMiniGuide(miniGuide))
  }
  hookRailMiniGuide(miniGuide)
}

function reconcile(session: MiniSession): void {
  const { miniGuide } = session
  syncRailHooks(session)
  if (!isSignedInRail(miniGuide)) {
    session.entry?.scope.dispose()
    session.entry = null
    return
  }

  const placed = session.entry
  if (
    placed &&
    miniGuide.contains(placed.element) &&
    isBeforeSubscriptions(placed.element)
  )
    return

  placed?.scope.dispose()
  session.entry = buildEntry(session)
  if (session.entry) updateEndpointsState()
}

function createSession(miniGuide: Element, mountSignal: AbortSignal): MiniSession {
  return {
    ...createScope(mountSignal),
    miniGuide,
    mountSignal,
    entry: null,
    hooks: null,
    popups: null,
  }
}

export function mountMiniGuide(signal: AbortSignal): void {
  if (signal.aborted) return

  const miniGuide = q('aside.miniGuide', document, PROBE)
  if (!miniGuide) return
  if (current?.miniGuide === miniGuide && current.mountSignal === signal) return

  current?.dispose()
  const session = createSession(miniGuide, signal)
  current = session
  reconcile(session)

  const observer = new MutationObserver(() => reconcile(session))
  observer.observe(miniGuide, { childList: true, subtree: true })
  session.cleanups.push(() => observer.disconnect())
}
