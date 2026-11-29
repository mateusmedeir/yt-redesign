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
  metadata: Element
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
let recovery: AbortController | null = null

function anchorsIn(metadata: Element): Anchors | null {
  const topRow = q('watch.topRow', metadata, PROBE)
  const actions = q('watch.actions', metadata, PROBE)
  const infoText = q('watch.infoText', metadata, PROBE)
  return topRow && actions && infoText
    ? { metadata, topRow, actions, infoText }
    : null
}

function findAnchors(): Anchors | null {
  for (const metadata of qAll('watch.metadata', document, PROBE)) {
    const anchors = anchorsIn(metadata)
    if (anchors) return anchors
  }
  return null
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

function isCollapsed(button: Element): boolean {
  return (
    button.hasAttribute(HOOKS.iconButton) &&
    !!button.querySelector(`[${HOOKS.buttonIcon}]`) &&
    !!button.querySelector(`[${HOOKS.buttonLabel}]`)
  )
}

function syncButtons({ actions }: Anchors): void {
  const likeDislike = q('watch.likeDislike', actions, PROBE)
  const buttons = [
    ...qAll('watch.topLevelButton', actions, PROBE),
    ...qAll('watch.flexibleButton', actions, PROBE),
    ...qAll('watch.moreButton', actions, PROBE),
  ]
  buttons
    .filter((button) => !isCollapsed(button) && !likeDislike?.contains(button))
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

function observeReplacements(
  observer: MutationObserver,
  { metadata, actions, infoText }: Anchors,
): void {
  for (const anchor of [actions, infoText]) {
    let ancestor = anchor.parentElement
    while (ancestor) {
      observer.observe(ancestor, { childList: true })
      ancestor = ancestor === metadata ? null : ancestor.parentElement
    }
  }
}

function startSession(anchors: Anchors, mountSignal: AbortSignal): void {
  recovery?.abort()
  current?.dispose()
  current = createSession(anchors, mountSignal)
  current.sync()
}

function recoverWhenStamped(
  metadata: Element,
  mountSignal: AbortSignal,
): void {
  const controller = new AbortController()
  const { signal } = controller
  recovery = controller
  const observer = new MutationObserver((records) => {
    if (records.every((record) => record.addedNodes.length === 0)) return
    const anchors = anchorsIn(metadata)
    if (anchors) startSession(anchors, mountSignal)
  })
  observer.observe(metadata, { childList: true, subtree: true })
  signal.addEventListener('abort', () => observer.disconnect())
  mountSignal.addEventListener('abort', () => controller.abort(), { signal })
}

function createSession(anchors: Anchors, mountSignal: AbortSignal): Session {
  const controller = new AbortController()
  const { signal } = controller
  const block = createStatsBlock()
  const readStats = createStatsReader(anchors.metadata)
  const countLabelObserver = new MutationObserver(() => refreshStats())
  let observedCount: Element | null = null
  const followCountLabel = () => {
    const viewCount = q('watch.viewCount', anchors.infoText, PROBE)
    if (viewCount === observedCount) return

    countLabelObserver.disconnect()
    observedCount = viewCount
    if (viewCount) {
      countLabelObserver.observe(viewCount, {
        attributes: true,
        attributeFilter: ['aria-label'],
      })
    }
  }
  const refreshStats = () => {
    followCountLabel()
    syncStats(anchors, block, readStats(anchors.infoText))
  }

  const statsObserver = new MutationObserver(refreshStats)
  statsObserver.observe(anchors.infoText, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  // YouTube stamps the action buttons, and their content, after the row.
  const buttonsObserver = new MutationObserver(() => syncButtons(anchors))
  buttonsObserver.observe(anchors.actions, { childList: true, subtree: true })
  // YouTube may re-create the anchors without a navigation, so without a mount.
  const replacementObserver = new MutationObserver(() => {
    if (anchors.actions.isConnected && anchors.infoText.isConnected) return
    session.dispose()
    const replacements = findAnchors()
    if (replacements) startSession(replacements, mountSignal)
    else recoverWhenStamped(anchors.metadata, mountSignal)
  })
  observeReplacements(replacementObserver, anchors)

  const session: Session = {
    anchors,
    mountSignal,
    sync: () => {
      refreshStats()
      syncButtons(anchors)
    },
    dispose: () => controller.abort(),
  }

  mountSignal.addEventListener('abort', session.dispose, { signal })
  signal.addEventListener('abort', () => {
    statsObserver.disconnect()
    buttonsObserver.disconnect()
    replacementObserver.disconnect()
    countLabelObserver.disconnect()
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
    session.anchors.metadata === anchors.metadata &&
    session.anchors.topRow === anchors.topRow &&
    session.anchors.actions === anchors.actions &&
    session.anchors.infoText === anchors.infoText
  )
}

function mountWatchMenu({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const anchors = findAnchors()
  if (!anchors) return false

  if (current && isStillMounted(current, anchors, signal)) current.sync()
  else startSession(anchors, signal)
  return true
}

export default defineFeature({
  name: 'watch-menu',
  routes: ['watch'],
  mount: mountWatchMenu,
})
