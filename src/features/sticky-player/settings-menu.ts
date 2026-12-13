import { icons } from '../../utils/assets'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const STICKY_ROW = 'data-ytr-auto-sticky'
const MORE_ROW = 'data-ytr-settings-more'
const BACK_ROW = 'data-ytr-settings-back'
const DIVIDER = 'data-ytr-settings-divider'
const LIST = 'data-ytr-settings-list'
const GROUP = 'data-ytr-settings-group'
const VIEW = 'data-ytr-settings-view'
const ICON = 'data-ytr-settings-icon'
const ICON_URL = '--ytr-settings-icon'
const CHEVRON_URL = '--ytr-settings-chevron'
const STICKY_LABEL = 'Sticky on scroll'
const ACTIVATION_KEYS = ['Enter', ' ']
const RECOGNISED_MAIN_ITEMS = 2
const FIRST_UNRANKED = 20

type View = 'main' | 'more'

interface NativeItem {
  key: SelectorKey
  view: View
  order: number
  icon: () => string
}

const NATIVE_ITEMS: readonly NativeItem[] = [
  {
    key: 'player.settingsSleepTimerItem',
    view: 'main',
    order: 2,
    icon: icons.settingsSleepTimer,
  },
  {
    key: 'player.settingsSubtitlesItem',
    view: 'main',
    order: 3,
    icon: icons.settingsSubtitles,
  },
  {
    key: 'player.settingsSpeedItem',
    view: 'main',
    order: 4,
    icon: icons.settingsSpeed,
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

export interface SettingsMenu {
  show(checked: boolean): void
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

function createRow(
  hook: string,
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
  const sticky = createRow(
    STICKY_ROW,
    'menuitemcheckbox',
    STICKY_LABEL,
    icons.settingsSticky,
    12,
    createDiv('ytp-menuitem-toggle-checkbox'),
  )
  const more = createRow(
    MORE_ROW,
    'menuitem',
    'More options',
    icons.settingsMore,
    0,
  )
  more.setAttribute('aria-haspopup', 'true')
  more.append(createDiv('ytp-menuitem-content'))
  const back = createRow(BACK_ROW, 'menuitem', 'Back', icons.settingsBack, 0)
  const divider = createDiv('ytr-settings-divider')
  divider.setAttribute(DIVIDER, '')
  divider.setAttribute('role', 'separator')
  divider.style.order = '1'
  return { sticky, more, back, divider }
}

function findRows(list: Element): HTMLElement[] {
  return qAll<HTMLElement>('player.settingsMenuItem', list, PROBE)
}

function findNativeRows(list: Element): HTMLElement[] {
  const ours = [STICKY_ROW, MORE_ROW, BACK_ROW]
  return findRows(list).filter(
    (row) => !ours.some((hook) => row.hasAttribute(hook)),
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
      row.removeAttribute('hidden')
      const iconCell = row.querySelector<HTMLElement>(`[${ICON}]`)
      iconCell?.removeAttribute(ICON)
      iconCell?.removeAttribute('style')
    })
}

export function mountSettingsMenu(
  moviePlayer: Element,
  toggle: () => void,
  signal: AbortSignal,
): SettingsMenu {
  const rows = createRows()
  let view: View = 'main'
  let menu: HTMLElement | null = null
  let list: Element | null = null
  let opener: HTMLElement | null = null

  function applyView(): void {
    if (!menu || !list?.hasAttribute(LIST)) return
    menu.setAttribute(VIEW, view)
    setRowHidden(rows.more, view !== 'main')
    setRowHidden(rows.back, view !== 'more')
    setRowHidden(rows.sticky, view !== 'more')
    findNativeRows(list).forEach((row) =>
      setRowHidden(row, row.getAttribute(GROUP) !== view),
    )
  }

  function append(container: Element, ...nodes: Element[]): void {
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
    setRowHidden(rows.sticky, false)
    append(container, rows.sticky)
  }

  function organise(container: Element): void {
    const known = new Map(
      NATIVE_ITEMS.flatMap((item) => {
        const row = q<HTMLElement>(item.key, container, PROBE)
        return row ? [[row, item] as const] : []
      }),
    )
    const recognised = [...known.values()].filter(
      (item) => item.view === 'main',
    )
    if (recognised.length < RECOGNISED_MAIN_ITEMS) return degrade(container)

    findNativeRows(container).forEach((row, index) => {
      const item = known.get(row)
      row.setAttribute(GROUP, item?.view ?? 'more')
      row.style.order = String(item?.order ?? FIRST_UNRANKED + index)
      const iconCell = row.querySelector<HTMLElement>('.ytp-menuitem-icon')
      if (item && iconCell) setIcon(iconCell, item.icon)
    })
    container.setAttribute(LIST, '')
    append(container, rows.more, rows.back, rows.divider, rows.sticky)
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
    if (row === rows.sticky && activates) return toggle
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
    const { key, repeat, type, target } = event as KeyboardEvent
    if (!(target instanceof HTMLElement) || !list?.contains(target)) return
    const action = findAction(target, key)
    const ownKeyUp =
      type === 'keyup' &&
      ACTIVATION_KEYS.includes(key) &&
      target === rows.sticky
    if (!action && !ownKeyUp) return

    event.preventDefault()
    event.stopPropagation()
    if (type === 'keydown' && !(repeat && ACTIVATION_KEYS.includes(key)))
      action?.()
  }

  rows.sticky.addEventListener('click', toggle, { signal })
  rows.more.addEventListener('click', () => setView('more'), { signal })
  rows.back.addEventListener('click', () => setView('main'), { signal })

  function rememberOpener(event: Event): void {
    const row = (event.target as Element).closest<HTMLElement>(
      '[aria-haspopup="true"]',
    )
    if (row && row !== rows.more && list?.contains(row)) opener = row
  }

  // Back from a submenu, YouTube focuses a row that may be hidden, and focus is lost.
  function restoreFocus(): void {
    if (!opener || document.activeElement !== document.body) return
    if (q('player.settingsSubmenuHeader', menu!, PROBE)) return
    if (opener.isConnected && !opener.hidden) opener.focus()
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

  function watchMenu(next: HTMLElement): void {
    menu = next
    menu.style.setProperty(CHEVRON_URL, `url("${icons.settingsChevron()}")`)
    contents.disconnect()
    visibility.disconnect()
    contents.observe(menu, { childList: true, subtree: true })
    visibility.observe(menu, { attributeFilter: ['style'] })
    menu.addEventListener('keydown', onKey, { capture: true, signal })
    menu.addEventListener('keyup', onKey, { capture: true, signal })
    menu.addEventListener('click', rememberOpener, { capture: true, signal })
    menu.addEventListener(
      'focusin',
      (event) => redirectHiddenFocus(event.target),
      { signal },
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
  signal.addEventListener(
    'abort',
    () => {
      player.disconnect()
      contents.disconnect()
      visibility.disconnect()
      if (list) restoreNativeRows(list)
      Object.values(rows).forEach((row) => row.remove())
      menu?.removeAttribute(VIEW)
      menu?.style.removeProperty(CHEVRON_URL)
      if (menu?.getAttribute('style') === '') menu.removeAttribute('style')
    },
    { once: true },
  )
  sync()

  return {
    show: (checked) =>
      rows.sticky.setAttribute('aria-checked', String(checked)),
  }
}
