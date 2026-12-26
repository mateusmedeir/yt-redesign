import { isShortcutIgnored } from '../../utils/dom'
import { LIST, type View } from './catalog'
import { findRows, isSwitchRow, type MenuRows } from './rows'

const ACTIVATION_KEYS = ['Enter', ' ']

interface MenuKeyOptions {
  rows: MenuRows
  getList(): Element | null
  getView(): View
  setView(view: View): void
}

export function findVisibleRows(list: Element): HTMLElement[] {
  return findRows(list)
    .filter((row) => !row.hidden)
    .sort((a, b) => Number(a.style.order) - Number(b.style.order))
}

// YouTube focuses the first row of the panel, which may be a hidden one.
export function redirectHiddenFocus(
  list: Element | null,
  focused: EventTarget | null,
): void {
  if (!(focused instanceof HTMLElement) || !focused.hidden) return
  if (list?.contains(focused)) findVisibleRows(list)[0]?.focus()
}

export function createMenuKeyHandler({
  rows,
  getList,
  getView,
  setView,
}: MenuKeyOptions): (event: Event) => void {
  function moveFocus(list: Element, row: HTMLElement, step: number): void {
    const visible = findVisibleRows(list)
    const next = (visible.indexOf(row) + step + visible.length) % visible.length
    visible[next]?.focus()
  }

  function findAction(
    list: Element | null,
    row: HTMLElement,
    key: string,
  ): (() => void) | null {
    const activates = ACTIVATION_KEYS.includes(key)
    if (isSwitchRow(row) && activates) return () => row.click()
    if (!list?.hasAttribute(LIST)) return null

    if (row === rows.more && (activates || key === 'ArrowRight'))
      return () => setView('more')
    if (row === rows.back && activates) return () => setView('main')
    if (getView() === 'more' && (key === 'ArrowLeft' || key === 'Backspace'))
      return () => setView('main')
    if (key === 'ArrowDown') return () => moveFocus(list, row, 1)
    if (key === 'ArrowUp') return () => moveFocus(list, row, -1)
    return null
  }

  // Capture phase: the player reads these keys as its own shortcuts.
  return (event) => {
    const keyboard = event as KeyboardEvent
    const list = getList()
    if (isShortcutIgnored(keyboard)) return
    const { key, repeat, type, target } = keyboard
    if (!(target instanceof HTMLElement) || !list?.contains(target)) return
    const action = findAction(list, target, key)
    const ownKeyUp =
      type === 'keyup' && ACTIVATION_KEYS.includes(key) && isSwitchRow(target)
    if (!action && !ownKeyUp) return

    event.preventDefault()
    event.stopPropagation()
    if (type === 'keydown' && !(repeat && ACTIVATION_KEYS.includes(key)))
      action?.()
  }
}
