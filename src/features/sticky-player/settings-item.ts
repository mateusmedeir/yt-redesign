import { icons } from '../../utils/assets'
import { hasAddedNodes } from '../../utils/observe'
import { PROBE, q } from '../../youtube/selectors'

const ITEM = 'data-ytr-auto-sticky'
const LABEL = 'Auto sticky player'
const ACTIVATION_KEYS = ['Enter', ' ']

export interface SettingsItem {
  show(checked: boolean): void
}

function createDiv(className: string, ...children: (Node | string)[]): HTMLDivElement {
  const element = document.createElement('div')
  element.className = className
  element.append(...children)
  return element
}

function createRow(toggle: () => void, signal: AbortSignal): HTMLDivElement {
  const icon = document.createElement('span')
  icon.className = 'ytr-auto-sticky__icon'
  icon.setAttribute('aria-hidden', 'true')
  icon.style.setProperty(
    '--ytr-sticky-player-icon',
    `url("${icons.stickyPlayer()}")`,
  )

  const row = createDiv(
    'ytp-menuitem',
    createDiv('ytp-menuitem-icon', icon),
    createDiv('ytp-menuitem-label', LABEL),
    createDiv('ytp-menuitem-content', createDiv('ytp-menuitem-toggle-checkbox')),
  )
  row.setAttribute(ITEM, '')
  row.setAttribute('role', 'menuitemcheckbox')
  row.setAttribute('aria-label', LABEL)
  row.tabIndex = 0

  row.addEventListener('click', toggle, { signal })
  // The player would also read Enter and Space as its own shortcuts.
  const onKey = (event: KeyboardEvent) => {
    if (!ACTIVATION_KEYS.includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.type === 'keydown' && !event.repeat) toggle()
  }
  row.addEventListener('keydown', onKey, { signal })
  row.addEventListener('keyup', onKey, { signal })
  return row
}

export function mountSettingsItem(
  moviePlayer: Element,
  toggle: () => void,
  signal: AbortSignal,
): SettingsItem {
  const row = createRow(toggle, signal)
  let watchedMenu: Element | null = null
  const menuObserver = new MutationObserver(insert)
  const playerObserver = new MutationObserver((records) => {
    if (hasAddedNodes(records)) insert()
  })

  function insert(): void {
    const menu = q('player.settingsMenu', moviePlayer, PROBE)
    if (!menu) return
    if (menu !== watchedMenu) {
      watchedMenu = menu
      menuObserver.disconnect()
      menuObserver.observe(menu, { childList: true, subtree: true })
    }
    const list = q('player.settingsMenuList', moviePlayer, PROBE)
    if (list && row.parentElement !== list) list.append(row)
  }

  playerObserver.observe(moviePlayer, { childList: true })
  signal.addEventListener(
    'abort',
    () => {
      playerObserver.disconnect()
      menuObserver.disconnect()
      row.remove()
    },
    { once: true },
  )
  insert()

  return {
    show: (checked) => row.setAttribute('aria-checked', String(checked)),
  }
}
