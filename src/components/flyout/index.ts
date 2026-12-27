import { isShortcutIgnored } from '../../utils/dom'
import { uniqueDomId } from '../../utils/dom-id'

const CLOSE_DELAY_MS = 250
const OFFSET_PX = 8
const DEFAULT_TOP_BOUND_PX = 56
const VIEWPORT_MARGIN_PX = 8
const BOTTOM_MARGIN_PX = 12
const MENU_ITEM = '[role="menuitem"]'
const FOCUSABLE = 'a[href], button'

export interface FlyoutOptions {
  anchor: HTMLElement
  trigger?: HTMLButtonElement
  title: string
  notice?: HTMLElement
  content: HTMLElement
  signal: AbortSignal
  topBound?: () => number
  onBeforeOpen?: () => void
  onClose?: () => void
}

interface FlyoutController {
  close(): void
}

function isRtl(): boolean {
  return getComputedStyle(document.documentElement).direction === 'rtl'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function isPlainTab(event: KeyboardEvent): boolean {
  return (
    event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey
  )
}

function createPanel(options: FlyoutOptions): {
  panel: HTMLDivElement
  menu: HTMLDivElement
} {
  const panel = document.createElement('div')
  panel.id = uniqueDomId('flyout')
  panel.classList.add('ytr-flyout')
  panel.dataset.ytrFlyout = ''
  panel.hidden = true

  const header = document.createElement('div')
  header.classList.add('ytr-flyout__header')
  const heading = document.createElement('h2')
  heading.id = uniqueDomId('flyout-title')
  heading.classList.add('ytr-flyout__title')
  heading.textContent = options.title
  header.appendChild(heading)

  const menu = document.createElement('div')
  menu.id = uniqueDomId('flyout-menu')
  menu.classList.add('ytr-flyout__body')
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-labelledby', heading.id)
  menu.appendChild(options.content)

  panel.append(header)
  if (options.notice) panel.append(options.notice)
  panel.append(menu)
  return { panel, menu }
}

export function createFlyout(options: FlyoutOptions): FlyoutController {
  const {
    anchor,
    trigger,
    signal,
    topBound = () => DEFAULT_TOP_BOUND_PX,
  } = options
  const { panel, menu } = createPanel(options)
  document.body.appendChild(panel)

  let opened = false
  let opener: HTMLElement | null = null
  let closeTimer: ReturnType<typeof setTimeout> | undefined

  const items = () =>
    Array.from(panel.querySelectorAll<HTMLElement>(MENU_ITEM))
  const firstFocusable = () =>
    anchor.querySelector<HTMLElement>(FOCUSABLE) ?? anchor

  const cancelClose = () => {
    clearTimeout(closeTimer)
    closeTimer = undefined
  }

  const reposition = () => {
    if (!opened) return
    const top = topBound()
    panel.style.setProperty(
      '--ytr-flyout-max-height',
      `${window.innerHeight - top - BOTTOM_MARGIN_PX}px`,
    )
    const anchorRect = anchor.getBoundingClientRect()
    const { width, height } = panel.getBoundingClientRect()
    const wantedLeft = isRtl()
      ? anchorRect.left - OFFSET_PX - width
      : anchorRect.right + OFFSET_PX
    panel.style.left = `${clamp(
      wantedLeft,
      VIEWPORT_MARGIN_PX,
      window.innerWidth - width - VIEWPORT_MARGIN_PX,
    )}px`
    panel.style.top = `${clamp(
      anchorRect.top,
      top,
      window.innerHeight - height - BOTTOM_MARGIN_PX,
    )}px`
  }

  const close = () => {
    cancelClose()
    if (!opened) return
    opened = false
    panel.hidden = true
    trigger?.setAttribute('aria-expanded', 'false')
    anchor.classList.remove('ytr-flyout-anchor--open')
    options.onClose?.()
  }

  const closeAndReturnFocus = () => {
    close()
    const target = opener?.isConnected ? opener : firstFocusable()
    target.focus()
  }

  const open = (focusFirst = false) => {
    cancelClose()
    const focused = document.activeElement
    if (focused instanceof HTMLElement && anchor.contains(focused))
      opener = focused
    if (!opened) {
      options.onBeforeOpen?.()
      opened = true
      panel.hidden = false
      trigger?.setAttribute('aria-expanded', 'true')
      anchor.classList.add('ytr-flyout-anchor--open')
    }
    reposition()
    if (focusFirst) items()[0]?.focus()
  }

  const scheduleClose = () => {
    cancelClose()
    closeTimer = setTimeout(close, CLOSE_DELAY_MS)
  }

  if (trigger) {
    trigger.setAttribute('aria-haspopup', 'menu')
    trigger.setAttribute('aria-expanded', 'false')
    trigger.setAttribute('aria-controls', menu.id)
    trigger.addEventListener('click', () => open(true), { signal })
  }

  anchor.addEventListener('pointerenter', () => open(), { signal })
  anchor.addEventListener('pointerleave', scheduleClose, { signal })
  panel.addEventListener('pointerenter', cancelClose, { signal })
  panel.addEventListener('pointerleave', scheduleClose, { signal })

  anchor.addEventListener(
    'keydown',
    (event) => {
      if (isShortcutIgnored(event)) return
      const openKey = isRtl() ? 'ArrowLeft' : 'ArrowRight'
      if (event.key === openKey) {
        event.preventDefault()
        open(true)
      } else if (event.key === 'Escape' && opened) {
        event.preventDefault()
        closeAndReturnFocus()
      }
    },
    { signal },
  )

  panel.addEventListener(
    'keydown',
    (event) => {
      if (isPlainTab(event)) {
        close()
        if (trigger) {
          trigger.focus()
        } else if (event.shiftKey) {
          event.preventDefault()
          firstFocusable().focus()
        } else {
          firstFocusable().focus()
        }
        return
      }
      if (isShortcutIgnored(event)) return
      const entries = items()
      const index = entries.indexOf(document.activeElement as HTMLElement)
      const focusAt = (next: number) => {
        event.preventDefault()
        entries[(next + entries.length) % entries.length]?.focus()
      }
      const backKey = isRtl() ? 'ArrowRight' : 'ArrowLeft'
      if (event.key === 'ArrowDown') focusAt(index + 1)
      else if (event.key === 'ArrowUp') focusAt(index < 0 ? -1 : index - 1)
      else if (event.key === 'Home') focusAt(0)
      else if (event.key === 'End') focusAt(-1)
      else if (event.key === 'Escape' || event.key === backKey) {
        event.preventDefault()
        closeAndReturnFocus()
      }
    },
    { signal },
  )

  panel.addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && event.target.closest(MENU_ITEM))
        close()
    },
    { signal },
  )

  const closeWhenOutside = (event: Event) => {
    const target = event.target
    if (!(target instanceof Node)) return
    if (!anchor.contains(target) && !panel.contains(target)) close()
  }
  document.addEventListener('pointerdown', closeWhenOutside, {
    signal,
    capture: true,
  })
  document.addEventListener('focusin', closeWhenOutside, { signal })
  window.addEventListener('resize', reposition, { signal })
  window.addEventListener('yt-navigate-start', close, { signal })
  window.addEventListener('yt-navigate-finish', close, { signal })

  signal.addEventListener(
    'abort',
    () => {
      cancelClose()
      opened = false
      trigger?.setAttribute('aria-expanded', 'false')
      anchor.classList.remove('ytr-flyout-anchor--open')
      panel.remove()
    },
    { once: true },
  )

  return { close }
}
