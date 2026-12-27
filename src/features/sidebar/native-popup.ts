import { type HookAttribute, removeHooks, setHook } from '../../utils/hooks'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const POPUP_HOOKS = {
  popup: 'data-ytr-rail-popup',
  sheet: 'data-ytr-rail-popup-sheet',
  layout: 'data-ytr-rail-popup-layout',
  layoutPart: 'data-ytr-rail-popup-layout-part',
  header: 'data-ytr-rail-popup-header',
  title: 'data-ytr-rail-popup-title',
  list: 'data-ytr-rail-popup-list',
  row: 'data-ytr-rail-popup-row',
  rowLayout: 'data-ytr-rail-popup-row-layout',
  rowMain: 'data-ytr-rail-popup-row-main',
  rowLeading: 'data-ytr-rail-popup-row-leading',
  rowTrailing: 'data-ytr-rail-popup-row-trailing',
  rowLink: 'data-ytr-rail-popup-row-link',
  rowText: 'data-ytr-rail-popup-row-text',
} as const satisfies Record<string, HookAttribute>

const PARTS: readonly (readonly [SelectorKey, HookAttribute])[] = [
  ['aside.miniGuidePopupSheet', POPUP_HOOKS.sheet],
  ['aside.miniGuidePopupLayout', POPUP_HOOKS.layout],
  ['aside.miniGuidePopupLayoutPart', POPUP_HOOKS.layoutPart],
  ['aside.miniGuidePopupHeader', POPUP_HOOKS.header],
  ['aside.miniGuidePopupTitle', POPUP_HOOKS.title],
  ['aside.miniGuidePopupList', POPUP_HOOKS.list],
  ['aside.miniGuidePopupRow', POPUP_HOOKS.row],
  ['aside.miniGuidePopupRowLayout', POPUP_HOOKS.rowLayout],
  ['aside.miniGuidePopupRowMain', POPUP_HOOKS.rowMain],
  ['aside.miniGuidePopupRowLeading', POPUP_HOOKS.rowLeading],
  ['aside.miniGuidePopupRowTrailing', POPUP_HOOKS.rowTrailing],
  ['aside.miniGuidePopupRowLink', POPUP_HOOKS.rowLink],
  ['aside.miniGuidePopupRowText', POPUP_HOOKS.rowText],
]

function railLabels(miniGuide: Element): Set<string> {
  const labels = qAll('aside.miniGuideEntryMenuButton', miniGuide, PROBE)
    .map((button) => button.getAttribute('aria-label')?.trim() ?? '')
    .filter(Boolean)
  return new Set(labels)
}

function hasRailTitle(popup: Element, miniGuide: Element): boolean {
  const title = q('aside.miniGuidePopupTitle', popup, PROBE)?.textContent?.trim()
  return Boolean(title) && railLabels(miniGuide).has(title!)
}

function touchesRail(popup: Element, miniGuide: Element): boolean {
  const rail = miniGuide.getBoundingClientRect()
  if (rail.width === 0) return false
  const popupRect = popup.getBoundingClientRect()
  return getComputedStyle(miniGuide).direction === 'rtl'
    ? popupRect.right >= rail.left
    : popupRect.left <= rail.right
}

function isFullyHidden(popup: Element): boolean {
  const style = getComputedStyle(popup)
  return style.display === 'none' || style.visibility === 'hidden'
}

function hookPopup(popup: Element): void {
  setHook(popup, POPUP_HOOKS.popup)
  PARTS.forEach(([key, hook]) =>
    qAll(key, popup, PROBE).forEach((element) => setHook(element, hook)),
  )
}

function unhookPopup(popup: Element): void {
  removeHooks(popup, POPUP_HOOKS)
  popup.removeAttribute(POPUP_HOOKS.popup)
}

export function watchRailPopups(
  miniGuide: Element,
  parent: AbortSignal,
): Scope | null {
  const container = q('aside.miniGuidePopupContainer', document, PROBE)
  if (!container) return null

  const scope = createScope(parent)
  let hooked: Element | null = null
  const dropdownObservers = new Map<Element, MutationObserver[]>()

  const sync = () => {
    const opened = qAll('aside.miniGuideOpenPopup', container, PROBE)
    const stillOpen = hooked && opened.includes(hooked) ? hooked : null
    const target =
      (stillOpen && hasRailTitle(stillOpen, miniGuide) ? stillOpen : null) ??
      opened.find(
        (popup) =>
          popup !== stillOpen &&
          hasRailTitle(popup, miniGuide) &&
          touchesRail(popup, miniGuide),
      ) ??
      null
    const closing =
      !target && hooked && !stillOpen && hooked.isConnected && !isFullyHidden(hooked)
    if (closing) return
    if (hooked && hooked !== target) unhookPopup(hooked)
    hooked = target
    if (target) hookPopup(target)
  }

  const observeDropdown = (dropdown: Element): MutationObserver[] => {
    const attributes = new MutationObserver(sync)
    attributes.observe(dropdown, {
      attributes: true,
      attributeFilter: ['aria-hidden', 'style'],
    })
    const contentRoot =
      qAll('aside.miniGuidePopupContent', container, PROBE).find(
        (content) => content.parentElement === dropdown,
      ) ?? dropdown
    const content = new MutationObserver(sync)
    content.observe(contentRoot, { childList: true, subtree: true })
    return [attributes, content]
  }

  const disconnectAll = (observers: MutationObserver[]) =>
    observers.forEach((observer) => observer.disconnect())

  const watchDropdowns = () => {
    const dropdowns = new Set(qAll('aside.miniGuidePopupDropdown', container, PROBE))
    dropdownObservers.forEach((observers, dropdown) => {
      if (dropdowns.has(dropdown)) return
      disconnectAll(observers)
      dropdownObservers.delete(dropdown)
    })
    dropdowns.forEach((dropdown) => {
      if (dropdownObservers.has(dropdown)) return
      dropdownObservers.set(dropdown, observeDropdown(dropdown))
    })
    sync()
  }

  const containerObserver = new MutationObserver(watchDropdowns)
  containerObserver.observe(container, { childList: true })
  container.addEventListener('transitionend', sync, { signal: scope.signal })
  container.addEventListener('animationend', sync, { signal: scope.signal })
  scope.cleanups.push(() => {
    containerObserver.disconnect()
    dropdownObservers.forEach(disconnectAll)
    dropdownObservers.clear()
    if (hooked) unhookPopup(hooked)
  })
  watchDropdowns()
  return scope
}
