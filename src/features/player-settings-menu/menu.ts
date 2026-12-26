import { translate, type MessageKey } from '../../i18n'
import { icons } from '../../utils/assets'
import type { HookAttribute } from '../../utils/hooks'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const MORE_ROW = 'data-ytr-settings-more'
const BACK_ROW = 'data-ytr-settings-back'
const DIVIDER = 'data-ytr-settings-divider'
const LIST = 'data-ytr-settings-list'
const GROUP = 'data-ytr-settings-group'
const VIEW = 'data-ytr-settings-view'
const ICON = 'data-ytr-settings-icon'
const ICON_URL = '--ytr-settings-icon'
const CHEVRON_URL = '--ytr-settings-chevron'
const ACTIVATION_KEYS = ['Enter', ' ']
const PROVING_ITEMS_NEEDED = 2
const FIRST_UNRANKED = 20

type View = 'main' | 'more'

interface NativeItem {
  key: SelectorKey
  view: View
  order: number
  icon?: () => string
  provesLayout?: true
}

const NATIVE_ITEMS: readonly NativeItem[] = [
  {
    key: 'player.settingsSleepTimerItem',
    view: 'main',
    order: 2,
    provesLayout: true,
    icon: icons.settingsSleepTimer,
  },
  {
    key: 'player.settingsSubtitlesItem',
    view: 'main',
    order: 3,
    provesLayout: true,
    icon: icons.settingsSubtitles,
  },
  {
    key: 'player.settingsSpeedItem',
    view: 'main',
    order: 4,
    provesLayout: true,
    icon: icons.settingsSpeed,
  },
  {
    key: 'player.settingsQualityItem',
    view: 'main',
    order: 5,
  },
  {
    key: 'player.settingsAudioTrackItem',
    view: 'more',
    order: 10,
    icon: icons.settingsAudioTrack,
  },
  {
    key: 'player.settingsAnnotationsItem',
    view: 'more',
    order: 11,
    icon: icons.settingsAnnotations,
  },
  {
    key: 'player.settingsStableVolumeItem',
    view: 'more',
    order: 13,
    icon: icons.settingsStableVolume,
  },
  {
    key: 'player.settingsAmbientItem',
    view: 'more',
    order: 14,
    icon: icons.settingsAmbient,
  },
]

export interface SettingsSwitchOptions {
  hook: HookAttribute
  label: MessageKey
  icon: () => string
  order: number
  onToggle(): void
}

const switchRows = new Set<HTMLElement>()
const switchListeners = new Set<() => void>()

function notifySwitchListeners(): void {
  switchListeners.forEach((listener) => listener())
}

export function addSettingsSwitch(
  { hook, label, icon, order, onToggle }: SettingsSwitchOptions,
  signal: AbortSignal,
): { show(checked: boolean): void } {
  const row = createRow(
    hook,
    'menuitemcheckbox',
    translate(label),
    icon,
    order,
    createDiv('ytp-menuitem-toggle-checkbox'),
  )
  row.addEventListener('click', onToggle, { signal })
  if (!signal.aborted) {
    switchRows.add(row)
    signal.addEventListener(
      'abort',
      () => {
        switchRows.delete(row)
        row.remove()
        notifySwitchListeners()
      },
      { once: true },
    )
    notifySwitchListeners()
  }
  return {
    show: (checked) => row.setAttribute('aria-checked', String(checked)),
  }
}

function createDiv(
  className: string,
  ...children: (Node | string)[]
): HTMLDivElement {
  const element = document.createElement('div')
  element.className = className
  element.append(...children)
  return element
}

function setIcon(element: HTMLElement, icon: () => string): void {
  element.setAttribute(ICON, '')
  element.style.setProperty(ICON_URL, `url("${icon()}")`)
}

function removeIcon(element: HTMLElement): void {
  element.removeAttribute(ICON)
  element.style.removeProperty(ICON_URL)
  if (element.getAttribute('style') === '') element.removeAttribute('style')
}

function createRow(
  hook: HookAttribute,
  role: string,
  label: string,
  icon: () => string,
  order: number,
  ...content: Node[]
): HTMLDivElement {
  const iconCell = createDiv('ytp-menuitem-icon')
  iconCell.setAttribute('aria-hidden', 'true')
  setIcon(iconCell, icon)

  const row = createDiv(
    'ytp-menuitem',
    iconCell,
    createDiv('ytp-menuitem-label', label),
  )
  if (content.length) row.append(createDiv('ytp-menuitem-content', ...content))
  row.setAttribute(hook, '')
  row.setAttribute('role', role)
  row.setAttribute('aria-label', label)
  row.tabIndex = 0
  row.style.order = String(order)
  return row
}

function createRows() {
  const more = createRow(
    MORE_ROW,
    'menuitem',
    translate('moreOptions'),
    icons.settingsMore,
    0,
  )
  more.setAttribute('aria-haspopup', 'true')
  more.append(createDiv('ytp-menuitem-content'))
  const back = createRow(
    BACK_ROW,
    'menuitem',
    translate('back'),
    icons.settingsBack,
    0,
  )
  const divider = document.createElement('div')
  divider.setAttribute(DIVIDER, '')
  divider.setAttribute('role', 'separator')
  divider.style.order = '1'
  return { more, back, divider }
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
}

function findRows(list: Element): HTMLElement[] {
  return qAll<HTMLElement>('player.settingsMenuItem', list, PROBE)
}

function findNativeRows(list: Element): HTMLElement[] {
  return findRows(list).filter(
    (row) =>
      !row.hasAttribute(MORE_ROW) &&
      !row.hasAttribute(BACK_ROW) &&
      !switchRows.has(row),
  )
}

function setRowHidden(row: HTMLElement, hidden: boolean): void {
  row.hidden = hidden
  row.tabIndex = hidden ? -1 : 0
}

function restoreNativeRows(list: Element): void {
  list.removeAttribute(LIST)
  findNativeRows(list)
    .filter((row) => row.hasAttribute(GROUP))
    .forEach((row) => {
      row.removeAttribute(GROUP)
      row.style.removeProperty('order')
      if (row.getAttribute('style') === '') row.removeAttribute('style')
      setRowHidden(row, false)
      const iconCell = q<HTMLElement>('player.settingsMenuIcon', row, PROBE)
      if (iconCell?.hasAttribute(ICON)) removeIcon(iconCell)
    })
}

export function mountSettingsMenu(
  moviePlayer: Element,
  signal: AbortSignal,
): void {
  const rows = createRows()
  let view: View = 'main'
  let menu: HTMLElement | null = null
  let list: Element | null = null
  let opener: HTMLElement | null = null
  let submenuShown = false
  let menuScope: Scope | null = null

  function applyView(): void {
    if (!menu || !list?.hasAttribute(LIST)) return
    menu.setAttribute(VIEW, view)
    setRowHidden(rows.more, view !== 'main')
    setRowHidden(rows.back, view !== 'more')
    switchRows.forEach((row) => setRowHidden(row, view !== 'more'))
    findNativeRows(list).forEach((row) =>
      setRowHidden(row, row.getAttribute(GROUP) !== view),
    )
  }

  function appendMissing(container: Element, ...nodes: Element[]): void {
    nodes
      .filter((node) => node.parentElement !== container)
      .forEach((node) => container.append(node))
  }

  function degrade(container: Element): void {
    restoreNativeRows(container)
    menu?.removeAttribute(VIEW)
    rows.more.remove()
    rows.back.remove()
    rows.divider.remove()
    switchRows.forEach((row) => setRowHidden(row, false))
    appendMissing(container, ...switchRows)
  }

  function organise(container: Element): void {
    const known = new Map(
      NATIVE_ITEMS.flatMap((item) => {
        const row = q<HTMLElement>(item.key, container, PROBE)
        return row ? [[row, item] as const] : []
      }),
    )
    const proving = [...known.values()].filter((item) => item.provesLayout)
    if (proving.length < PROVING_ITEMS_NEEDED) return degrade(container)

    findNativeRows(container).forEach((row, index) => {
      const item = known.get(row)
      row.setAttribute(GROUP, item?.view ?? 'more')
      row.style.order = String(item?.order ?? FIRST_UNRANKED + index)
      const iconCell = q<HTMLElement>('player.settingsMenuIcon', row, PROBE)
      if (item?.icon && iconCell) setIcon(iconCell, item.icon)
    })
    container.setAttribute(LIST, '')
    appendMissing(container, rows.more, rows.back, rows.divider, ...switchRows)
    applyView()
    redirectHiddenFocus(document.activeElement)
  }

  // YouTube focuses the first row of the panel, which may be a hidden one.
  function redirectHiddenFocus(focused: EventTarget | null): void {
    if (!(focused instanceof HTMLElement) || !focused.hidden) return
    if (list?.contains(focused)) visibleRows()[0]?.focus()
  }

  function setView(next: View): void {
    view = next
    applyView()
    const target = next === 'more' ? rows.back : rows.more
    target.focus()
  }

  function visibleRows(): HTMLElement[] {
    return findRows(list!)
      .filter((row) => !row.hidden)
      .sort((a, b) => Number(a.style.order) - Number(b.style.order))
  }

  function moveFocus(row: HTMLElement, step: number): void {
    const visible = visibleRows()
    const next = (visible.indexOf(row) + step + visible.length) % visible.length
    visible[next]?.focus()
  }

  function findAction(row: HTMLElement, key: string): (() => void) | null {
    const activates = ACTIVATION_KEYS.includes(key)
    if (switchRows.has(row) && activates) return () => row.click()
    if (!list?.hasAttribute(LIST)) return null

    if (row === rows.more && (activates || key === 'ArrowRight'))
      return () => setView('more')
    if (row === rows.back && activates) return () => setView('main')
    if (view === 'more' && (key === 'ArrowLeft' || key === 'Backspace'))
      return () => setView('main')
    if (key === 'ArrowDown') return () => moveFocus(row, 1)
    if (key === 'ArrowUp') return () => moveFocus(row, -1)
    return null
  }

  // Capture phase: the player reads these keys as its own shortcuts.
  function onKey(event: Event): void {
    const keyboard = event as KeyboardEvent
    if (hasModifier(keyboard) || keyboard.isComposing) return
    const { key, repeat, type, target } = keyboard
    if (!(target instanceof HTMLElement) || !list?.contains(target)) return
    const action = findAction(target, key)
    const ownKeyUp =
      type === 'keyup' &&
      ACTIVATION_KEYS.includes(key) &&
      switchRows.has(target)
    if (!action && !ownKeyUp) return

    event.preventDefault()
    event.stopPropagation()
    if (type === 'keydown' && !(repeat && ACTIVATION_KEYS.includes(key)))
      action?.()
  }

  rows.more.addEventListener('click', () => setView('more'), { signal })
  rows.back.addEventListener('click', () => setView('main'), { signal })

  function rememberOpener(event: Event): void {
    if (!list) return
    const row = findRows(list).find((item) =>
      item.contains(event.target as Node),
    )
    if (!row || row === rows.more) return
    if (row.getAttribute('aria-haspopup') !== 'true') return
    opener = row
    submenuShown = false
  }

  function restoreFocus(): void {
    if (!opener) return
    if (q('player.settingsSubmenuHeader', menu!, PROBE)) {
      submenuShown = true
      return
    }
    if (!submenuShown) return
    const focused = document.activeElement
    const focusStayed = focused === document.body || menu!.contains(focused)
    if (focusStayed && opener.isConnected && !opener.hidden) opener.focus()
    opener = null
  }

  const contents = new MutationObserver(() => {
    sync()
    restoreFocus()
  })
  const visibility = new MutationObserver(() => {
    if (menu?.style.display === 'none') {
      opener = null
      if (view === 'main') return
      view = 'main'
      applyView()
      return
    }
    // Opened from the gear: YouTube could not focus its own first row.
    const button = q('player.settingsButton', moviePlayer, PROBE)
    if (
      button &&
      document.activeElement === button &&
      list?.hasAttribute(LIST)
    ) {
      visibleRows()[0]?.focus()
    }
  })
  const player = new MutationObserver(sync)

  function releaseMenu(): void {
    menuScope?.dispose()
    menuScope = null
    contents.disconnect()
    visibility.disconnect()
    menu?.removeAttribute(VIEW)
    menu?.style.removeProperty(CHEVRON_URL)
    if (menu?.getAttribute('style') === '') menu.removeAttribute('style')
    list = null
    opener = null
    submenuShown = false
  }

  function watchMenu(next: HTMLElement): void {
    releaseMenu()
    menu = next
    menuScope = createScope(signal)
    const listening = { capture: true, signal: menuScope.signal }
    menu.style.setProperty(CHEVRON_URL, `url("${icons.settingsChevron()}")`)
    contents.observe(menu, { childList: true, subtree: true })
    visibility.observe(menu, { attributeFilter: ['style'] })
    menu.addEventListener('keydown', onKey, listening)
    menu.addEventListener('keyup', onKey, listening)
    menu.addEventListener('click', rememberOpener, listening)
    menu.addEventListener(
      'focusin',
      (event) => redirectHiddenFocus(event.target),
      { signal: menuScope.signal },
    )
  }

  function sync(): void {
    const found = q<HTMLElement>('player.settingsMenu', moviePlayer, PROBE)
    if (!found) return
    if (found !== menu) watchMenu(found)
    const current = q('player.settingsMenuList', moviePlayer, PROBE)
    if (!current) return
    list = current
    organise(current)
  }

  player.observe(moviePlayer, { childList: true })
  switchListeners.add(sync)
  signal.addEventListener(
    'abort',
    () => {
      switchListeners.delete(sync)
      player.disconnect()
      if (list) restoreNativeRows(list)
      Object.values(rows).forEach((row) => row.remove())
      switchRows.forEach((row) => row.remove())
      releaseMenu()
    },
    { once: true },
  )
  sync()
}
