import { type HookAttribute, removeHooks, setHook } from '../../utils/hooks'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const SINGLE_SECTION_HOOKS = {
  sidebar: 'data-ytr-single-section-sidebar',
  entry: 'data-ytr-single-section-entry',
  entryLink: 'data-ytr-single-section-entry-link',
  entryContent: 'data-ytr-single-section-entry-content',
  entryIcon: 'data-ytr-single-section-entry-icon',
  entryLabel: 'data-ytr-single-section-entry-label',
  entryDecoration: 'data-ytr-single-section-entry-decoration',
  itemsWrapper: 'data-ytr-native-collapsible-wrapper',
  toggleIcon: 'data-ytr-native-collapsible-toggle-icon',
  collapsible: 'data-ytr-native-collapsible',
  header: 'data-ytr-native-collapsible-header',
  headerEntry: 'data-ytr-native-collapsible-entry',
  toggle: 'data-ytr-native-collapsible-toggle',
  items: 'data-ytr-native-collapsible-items',
  expander: 'data-ytr-native-collapsible-expander',
} as const satisfies Record<string, HookAttribute>

const RAIL_MINI_GUIDE_HOOKS = {
  guide: 'data-ytr-rail-mini-guide',
  entry: 'data-ytr-rail-mini-entry',
  entryLink: 'data-ytr-rail-mini-entry-link',
  entryDecoration: 'data-ytr-rail-mini-entry-decoration',
} as const satisfies Record<string, HookAttribute>

function hookWithin(
  root: Element,
  key: SelectorKey,
  hook: HookAttribute,
): void {
  qAll(key, root, PROBE).forEach((element) => setHook(element, hook))
}

function hookEntry(entry: Element): void {
  setHook(entry, SINGLE_SECTION_HOOKS.entry)
  setHook(q('aside.entryLink', entry, PROBE), SINGLE_SECTION_HOOKS.entryLink)
  setHook(q('aside.entryContent', entry, PROBE), SINGLE_SECTION_HOOKS.entryContent)
  hookWithin(entry, 'aside.entryIcon', SINGLE_SECTION_HOOKS.entryIcon)
  hookWithin(entry, 'aside.entryAvatar', SINGLE_SECTION_HOOKS.entryIcon)
  hookWithin(entry, 'aside.entryLabel', SINGLE_SECTION_HOOKS.entryLabel)
  hookWithin(entry, 'aside.entryLayers', SINGLE_SECTION_HOOKS.entryDecoration)
  hookWithin(entry, 'aside.entryRim', SINGLE_SECTION_HOOKS.entryDecoration)
}

function resolveCollapsible(collapsible: Element) {
  const header = q('aside.collapsibleHeader', collapsible, PROBE)
  const headerEntry = q('aside.collapsibleHeaderEntry', collapsible, PROBE)
  const toggle = q('aside.collapsibleToggle', collapsible, PROBE)
  const items = q('aside.collapsibleItems', collapsible, PROBE)
  if (!header || !headerEntry || !toggle || !items) return null
  if (toggle.hasAttribute('hidden')) return null
  return { header, headerEntry, toggle, items }
}

function clearCollapsible(collapsible: Element): void {
  removeHooks(collapsible, SINGLE_SECTION_HOOKS)
  collapsible.removeAttribute(SINGLE_SECTION_HOOKS.collapsible)
}

export function hookSingleSectionSidebar(container: Element): void {
  setHook(container, SINGLE_SECTION_HOOKS.sidebar)

  const leftNative = new Set<Element>()
  qAll('aside.collapsibleSection', container, PROBE).forEach((collapsible) => {
    const parts = resolveCollapsible(collapsible)
    if (!parts) {
      clearCollapsible(collapsible)
      qAll('aside.entry', collapsible, PROBE).forEach((entry) =>
        leftNative.add(entry),
      )
      return
    }

    setHook(collapsible, SINGLE_SECTION_HOOKS.collapsible)
    setHook(parts.header, SINGLE_SECTION_HOOKS.header)
    setHook(parts.headerEntry, SINGLE_SECTION_HOOKS.headerEntry)
    setHook(parts.toggle, SINGLE_SECTION_HOOKS.toggle)
    setHook(parts.items, SINGLE_SECTION_HOOKS.items)
    hookWithin(collapsible, 'aside.collapsibleItemsWrapper', SINGLE_SECTION_HOOKS.itemsWrapper)
    hookWithin(collapsible, 'aside.collapsibleToggleIcon', SINGLE_SECTION_HOOKS.toggleIcon)
    hookWithin(parts.items, 'aside.collapsibleEntry', SINGLE_SECTION_HOOKS.expander)
  })

  qAll('aside.entry', container, PROBE)
    .filter((entry) => !leftNative.has(entry))
    .forEach(hookEntry)
}

export function unhookSingleSectionSidebar(container: Element): void {
  removeHooks(container, SINGLE_SECTION_HOOKS)
  container.removeAttribute(SINGLE_SECTION_HOOKS.sidebar)
}

export function hookRailMiniGuide(miniGuide: Element): void {
  setHook(miniGuide, RAIL_MINI_GUIDE_HOOKS.guide)
  qAll('aside.miniGuideEntry', miniGuide, PROBE).forEach((entry) => {
    setHook(entry, RAIL_MINI_GUIDE_HOOKS.entry)
    setHook(
      q('aside.miniGuideEntryLink', entry, PROBE),
      RAIL_MINI_GUIDE_HOOKS.entryLink,
    )
    hookWithin(
      entry,
      'aside.miniGuideEntryFeedback',
      RAIL_MINI_GUIDE_HOOKS.entryDecoration,
    )
    hookWithin(
      entry,
      'aside.miniGuideEntryRim',
      RAIL_MINI_GUIDE_HOOKS.entryDecoration,
    )
  })
}

export function unhookRailMiniGuide(miniGuide: Element): void {
  removeHooks(miniGuide, RAIL_MINI_GUIDE_HOOKS)
  miniGuide.removeAttribute(RAIL_MINI_GUIDE_HOOKS.guide)
}
