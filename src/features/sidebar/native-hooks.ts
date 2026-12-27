import { type HookAttribute, removeHooks, setHook } from '../../utils/hooks'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const FOX_HOOKS = {
  sidebar: 'data-ytr-fox-sidebar',
  entry: 'data-ytr-fox-entry',
  entryLink: 'data-ytr-fox-entry-link',
  entryContent: 'data-ytr-fox-entry-content',
  entryIcon: 'data-ytr-fox-entry-icon',
  entryLabel: 'data-ytr-fox-entry-label',
  entryDecoration: 'data-ytr-fox-entry-decoration',
  itemsWrapper: 'data-ytr-native-collapsible-wrapper',
  toggleIcon: 'data-ytr-native-collapsible-toggle-icon',
  collapsible: 'data-ytr-native-collapsible',
  header: 'data-ytr-native-collapsible-header',
  headerEntry: 'data-ytr-native-collapsible-entry',
  toggle: 'data-ytr-native-collapsible-toggle',
  items: 'data-ytr-native-collapsible-items',
  expander: 'data-ytr-native-collapsible-expander',
} as const satisfies Record<string, HookAttribute>

const FOX_MINI_GUIDE_HOOKS = {
  guide: 'data-ytr-fox-mini-guide',
  entry: 'data-ytr-fox-mini-entry',
  entryLink: 'data-ytr-fox-mini-entry-link',
  entryDecoration: 'data-ytr-fox-mini-entry-decoration',
} as const satisfies Record<string, HookAttribute>

function hookWithin(
  root: Element,
  key: SelectorKey,
  hook: HookAttribute,
): void {
  qAll(key, root, PROBE).forEach((element) => setHook(element, hook))
}

function hookEntry(entry: Element): void {
  setHook(entry, FOX_HOOKS.entry)
  setHook(q('aside.entryLink', entry, PROBE), FOX_HOOKS.entryLink)
  setHook(q('aside.entryContent', entry, PROBE), FOX_HOOKS.entryContent)
  hookWithin(entry, 'aside.entryIcon', FOX_HOOKS.entryIcon)
  hookWithin(entry, 'aside.entryAvatar', FOX_HOOKS.entryIcon)
  hookWithin(entry, 'aside.entryLabel', FOX_HOOKS.entryLabel)
  hookWithin(entry, 'aside.entryLayers', FOX_HOOKS.entryDecoration)
  hookWithin(entry, 'aside.entryRim', FOX_HOOKS.entryDecoration)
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
  removeHooks(collapsible, FOX_HOOKS)
  collapsible.removeAttribute(FOX_HOOKS.collapsible)
}

export function hookFoxSidebar(container: Element): void {
  setHook(container, FOX_HOOKS.sidebar)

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

    setHook(collapsible, FOX_HOOKS.collapsible)
    setHook(parts.header, FOX_HOOKS.header)
    setHook(parts.headerEntry, FOX_HOOKS.headerEntry)
    setHook(parts.toggle, FOX_HOOKS.toggle)
    setHook(parts.items, FOX_HOOKS.items)
    hookWithin(collapsible, 'aside.collapsibleItemsWrapper', FOX_HOOKS.itemsWrapper)
    hookWithin(collapsible, 'aside.collapsibleToggleIcon', FOX_HOOKS.toggleIcon)
    hookWithin(parts.items, 'aside.collapsibleEntry', FOX_HOOKS.expander)
  })

  qAll('aside.entry', container, PROBE)
    .filter((entry) => !leftNative.has(entry))
    .forEach(hookEntry)
}

export function unhookFoxSidebar(container: Element): void {
  removeHooks(container, FOX_HOOKS)
  container.removeAttribute(FOX_HOOKS.sidebar)
}

export function hookFoxMiniGuide(miniGuide: Element): void {
  setHook(miniGuide, FOX_MINI_GUIDE_HOOKS.guide)
  qAll('aside.miniGuideEntry', miniGuide, PROBE).forEach((entry) => {
    setHook(entry, FOX_MINI_GUIDE_HOOKS.entry)
    setHook(
      q('aside.miniGuideEntryLink', entry, PROBE),
      FOX_MINI_GUIDE_HOOKS.entryLink,
    )
    hookWithin(
      entry,
      'aside.miniGuideEntryFeedback',
      FOX_MINI_GUIDE_HOOKS.entryDecoration,
    )
    hookWithin(
      entry,
      'aside.miniGuideEntryRim',
      FOX_MINI_GUIDE_HOOKS.entryDecoration,
    )
  })
}

export function unhookFoxMiniGuide(miniGuide: Element): void {
  removeHooks(miniGuide, FOX_MINI_GUIDE_HOOKS)
  miniGuide.removeAttribute(FOX_MINI_GUIDE_HOOKS.guide)
}
