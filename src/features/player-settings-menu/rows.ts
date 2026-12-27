import { translate, type MessageKey } from '../../i18n'
import { icons } from '../../utils/assets'
import { createHtmlElement, removeStyleProperty } from '../../utils/dom'
import { type HookAttribute, setHook } from '../../utils/hooks'
import { PROBE, q, qAll } from '../../youtube/selectors'
import {
  BACK_ROW,
  DIVIDER,
  GROUP,
  ICON,
  ICON_URL,
  LIST,
  MORE_ROW,
} from './catalog'

export interface SettingsSwitchOptions {
  hook: HookAttribute
  label: MessageKey
  icon: () => string
  order: number
  onToggle(): void
}

export interface MenuRows {
  more: HTMLDivElement
  back: HTMLDivElement
  divider: HTMLDivElement
}

const switchRows = new Set<HTMLElement>()
const switchListeners = new Set<() => void>()

function notifySwitchListeners(): void {
  switchListeners.forEach((listener) => listener())
}

export function subscribeToSwitches(listener: () => void): () => void {
  switchListeners.add(listener)
  return () => switchListeners.delete(listener)
}

export function getSwitchRows(): ReadonlySet<HTMLElement> {
  return switchRows
}

export function isSwitchRow(row: HTMLElement): boolean {
  return switchRows.has(row)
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
    createHtmlElement('div', 'ytp-menuitem-toggle-checkbox'),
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

export function setIcon(element: HTMLElement, icon: () => string): void {
  setHook(element, ICON)
  element.style.setProperty(ICON_URL, `url("${icon()}")`)
}

function removeIcon(element: HTMLElement): void {
  element.removeAttribute(ICON)
  removeStyleProperty(element, ICON_URL)
}

function createRow(
  hook: HookAttribute,
  role: string,
  label: string,
  icon: () => string,
  order: number,
  ...content: Node[]
): HTMLDivElement {
  const iconCell = createHtmlElement('div', 'ytp-menuitem-icon')
  iconCell.setAttribute('aria-hidden', 'true')
  setIcon(iconCell, icon)

  const row = createHtmlElement(
    'div',
    'ytp-menuitem',
    iconCell,
    createHtmlElement('div', 'ytp-menuitem-label', label),
  )
  if (content.length)
    row.append(createHtmlElement('div', 'ytp-menuitem-content', ...content))
  setHook(row, hook)
  row.setAttribute('role', role)
  row.setAttribute('aria-label', label)
  row.tabIndex = 0
  row.style.order = String(order)
  return row
}

export function createMenuRows(): MenuRows {
  const more = createRow(
    MORE_ROW,
    'menuitem',
    translate('moreOptions'),
    icons.settingsMore,
    0,
  )
  more.setAttribute('aria-haspopup', 'true')
  more.append(createHtmlElement('div', 'ytp-menuitem-content'))
  const back = createRow(
    BACK_ROW,
    'menuitem',
    translate('back'),
    icons.settingsBack,
    0,
  )
  const divider = document.createElement('div')
  setHook(divider, DIVIDER)
  divider.setAttribute('role', 'separator')
  divider.style.order = '1'
  return { more, back, divider }
}

export function findRows(list: Element): HTMLElement[] {
  return qAll<HTMLElement>('player.settingsMenuItem', list, PROBE)
}

export function findNativeRows(list: Element): HTMLElement[] {
  return findRows(list).filter(
    (row) =>
      !row.hasAttribute(MORE_ROW) &&
      !row.hasAttribute(BACK_ROW) &&
      !switchRows.has(row),
  )
}

export function setRowHidden(row: HTMLElement, hidden: boolean): void {
  row.hidden = hidden
  row.tabIndex = hidden ? -1 : 0
}

export function restoreNativeRows(list: Element): void {
  list.removeAttribute(LIST)
  findNativeRows(list)
    .filter((row) => row.hasAttribute(GROUP))
    .forEach((row) => {
      row.removeAttribute(GROUP)
      removeStyleProperty(row, 'order')
      setRowHidden(row, false)
      const iconCell = q<HTMLElement>('player.settingsMenuIcon', row, PROBE)
      if (iconCell?.hasAttribute(ICON)) removeIcon(iconCell)
    })
}

export function appendMissing(container: Element, ...nodes: Element[]): void {
  nodes
    .filter((node) => node.parentElement !== container)
    .forEach((node) => container.append(node))
}
