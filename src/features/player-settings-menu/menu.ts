import { icons } from '../../utils/assets'
import { removeStyleProperty } from '../../utils/dom'
import { removeHook, setHook } from '../../utils/hooks'
import { observeMutations } from '../../utils/observe'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import {
  CHEVRON_URL,
  FIRST_UNRANKED,
  GROUP,
  LIST,
  NATIVE_ITEMS,
  PROVING_ITEMS_NEEDED,
  VIEW,
  type View,
} from './catalog'
import {
  createMenuKeyHandler,
  findVisibleRows,
  redirectHiddenFocus,
} from './keyboard'
import {
  appendMissing,
  createMenuRows,
  findNativeRows,
  findRows,
  getSwitchRows,
  restoreNativeRows,
  setIcon,
  setRowHidden,
  subscribeToSwitches,
} from './rows'

export function mountSettingsMenu(
  moviePlayer: Element,
  signal: AbortSignal,
): void {
  const rows = createMenuRows()
  let view: View = 'main'
  let menu: HTMLElement | null = null
  let list: Element | null = null
  let opener: HTMLElement | null = null
  let submenuShown = false
  let menuScope: Scope | null = null

  function applyView(): void {
    if (!menu || !list?.hasAttribute(LIST)) return
    setHook(menu, VIEW, view)
    setRowHidden(rows.more, view !== 'main')
    setRowHidden(rows.back, view !== 'more')
    getSwitchRows().forEach((row) => setRowHidden(row, view !== 'more'))
    findNativeRows(list).forEach((row) =>
      setRowHidden(row, row.getAttribute(GROUP) !== view),
    )
  }

  function degrade(container: Element): void {
    restoreNativeRows(container)
    removeHook(menu, VIEW)
    rows.more.remove()
    rows.back.remove()
    rows.divider.remove()
    getSwitchRows().forEach((row) => setRowHidden(row, false))
    appendMissing(container, ...getSwitchRows())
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
      setHook(row, GROUP, item?.view ?? 'more')
      row.style.order = String(item?.order ?? FIRST_UNRANKED + index)
      const iconCell = q<HTMLElement>('player.settingsMenuIcon', row, PROBE)
      if (item?.icon && iconCell) setIcon(iconCell, item.icon)
    })
    setHook(container, LIST)
    appendMissing(
      container,
      rows.more,
      rows.back,
      rows.divider,
      ...getSwitchRows(),
    )
    applyView()
    redirectHiddenFocus(list, document.activeElement)
  }

  function setView(next: View): void {
    view = next
    applyView()
    const target = next === 'more' ? rows.back : rows.more
    target.focus()
  }

  const onKey = createMenuKeyHandler({
    rows,
    getList: () => list,
    getView: () => view,
    setView,
  })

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

  function onContentsChange(): void {
    sync()
    restoreFocus()
  }

  function onVisibilityChange(): void {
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
      findVisibleRows(list)[0]?.focus()
    }
  }

  function releaseMenu(): void {
    menuScope?.dispose()
    menuScope = null
    removeHook(menu, VIEW)
    if (menu) removeStyleProperty(menu, CHEVRON_URL)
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
    observeMutations(
      menu,
      { childList: true, subtree: true },
      onContentsChange,
      menuScope.signal,
    )
    observeMutations(
      menu,
      { attributeFilter: ['style'] },
      onVisibilityChange,
      menuScope.signal,
    )
    menu.addEventListener('keydown', onKey, listening)
    menu.addEventListener('keyup', onKey, listening)
    menu.addEventListener('click', rememberOpener, listening)
    menu.addEventListener(
      'focusin',
      (event) => redirectHiddenFocus(list, event.target),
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

  observeMutations(moviePlayer, { childList: true }, sync, signal)
  const unsubscribeFromSwitches = subscribeToSwitches(sync)
  signal.addEventListener(
    'abort',
    () => {
      unsubscribeFromSwitches()
      if (list) restoreNativeRows(list)
      Object.values(rows).forEach((row) => row.remove())
      getSwitchRows().forEach((row) => row.remove())
      releaseMenu()
    },
    { once: true },
  )
  sync()
}
