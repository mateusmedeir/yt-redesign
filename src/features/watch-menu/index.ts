import { icons } from '../../utils/assets'
import { q, qAll, type QueryOptions } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { createStatsReader, type Stats } from './stats'

const HOOKS = {
  infoText: 'data-ytr-watch-info-text',
  iconButton: 'data-ytr-watch-icon-button',
  buttonIcon: 'data-ytr-watch-button-icon',
  buttonLabel: 'data-ytr-watch-button-label',
} as const

const PROBE: QueryOptions = { silent: true }

interface Anchors {
  topRow: Element
  actions: Element
  infoText: Element
}

interface Session {
  anchors: Anchors
  mountSignal: AbortSignal
  sync(): void
  dispose(): void
}

interface StatsBlock {
  root: HTMLElement
  views: HTMLElement
  date: HTMLElement
}

let current: Session | null = null

function findAnchors(): Anchors | null {
  const topRow = q('watch.topRow', document, PROBE)
  const actions = q('watch.actions', document, PROBE)
  const infoText = q('watch.infoText', document, PROBE)
  return topRow && actions && infoText ? { topRow, actions, infoText } : null
}

function createStat(icon: string): { root: HTMLElement; text: HTMLElement } {
  const root = document.createElement('div')
  root.className = 'ytr-watch-menu-data__stat'

  const image = document.createElement('img')
  image.src = icon
  image.alt = ''

  const text = document.createElement('span')
  root.append(image, text)
  return { root, text }
}

function createStatsBlock(): StatsBlock {
  const views = createStat(icons.views())
  const date = createStat(icons.calendar())
  const root = document.createElement('div')
  root.className = 'ytr-watch-menu-data'
  root.append(views.root, date.root)
  return { root, views: views.text, date: date.text }
}

function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text
}

function syncStats(
  { actions, infoText }: Anchors,
  block: StatsBlock,
  stats: Stats | null,
): void {
  if (!stats) {
    block.root.remove()
    infoText.removeAttribute(HOOKS.infoText)
    return
  }

  setText(block.views, stats.views)
  setText(block.date, stats.date)
  if (!block.root.isConnected) actions.before(block.root)
  infoText.setAttribute(HOOKS.infoText, '')
}

function collapseToIcon(button: Element): void {
  const icon = q('watch.buttonIcon', button, PROBE)
  if (!icon) return

  button.setAttribute(HOOKS.iconButton, '')
  icon.setAttribute(HOOKS.buttonIcon, '')
  q('watch.buttonLabel', button, PROBE)?.setAttribute(HOOKS.buttonLabel, '')
}

function syncButtons(): void {
  const likeDislike = q('watch.likeDislike', document, PROBE)
  const buttons = [
    ...qAll('watch.topLevelButton', document, PROBE),
    ...qAll('watch.flexibleButton', document, PROBE),
    ...qAll('watch.moreButton', document, PROBE),
  ]
  buttons
    .filter((button) => !likeDislike?.contains(button))
    .forEach(collapseToIcon)
}

function removeHooks({ actions, infoText }: Anchors): void {
  infoText.removeAttribute(HOOKS.infoText)
  Object.values(HOOKS).forEach((hook) => {
    actions
      .querySelectorAll(`[${hook}]`)
      .forEach((element) => element.removeAttribute(hook))
  })
}

function createSession(anchors: Anchors, mountSignal: AbortSignal): Session {
  const controller = new AbortController()
  const { signal } = controller
  const block = createStatsBlock()
  const readStats = createStatsReader()
  const refreshStats = () =>
    syncStats(anchors, block, readStats(anchors.infoText))

  const statsObserver = new MutationObserver(refreshStats)
  statsObserver.observe(anchors.infoText, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  // YouTube stamps the action buttons, and their content, after the row.
  const buttonsObserver = new MutationObserver(syncButtons)
  buttonsObserver.observe(anchors.actions, { childList: true, subtree: true })

  const session: Session = {
    anchors,
    mountSignal,
    sync: () => {
      refreshStats()
      syncButtons()
    },
    dispose: () => controller.abort(),
  }

  mountSignal.addEventListener('abort', session.dispose, { signal })
  signal.addEventListener('abort', () => {
    statsObserver.disconnect()
    buttonsObserver.disconnect()
    block.root.remove()
    removeHooks(anchors)
    if (current === session) current = null
  })

  return session
}

function isStillMounted(
  session: Session,
  anchors: Anchors,
  mountSignal: AbortSignal,
): boolean {
  return (
    session.mountSignal === mountSignal &&
    session.anchors.topRow === anchors.topRow &&
    session.anchors.actions === anchors.actions &&
    session.anchors.infoText === anchors.infoText
  )
}

function mountWatchMenu({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const anchors = findAnchors()
  if (!anchors) return false

  if (!current || !isStillMounted(current, anchors, signal)) {
    current?.dispose()
    current = createSession(anchors, signal)
  }
  current.sync()
  return true
}

export default defineFeature({
  name: 'watch-menu',
  routes: ['watch'],
  mount: mountWatchMenu,
})
