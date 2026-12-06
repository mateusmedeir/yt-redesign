import { readFileSync } from 'node:fs'
import { expect, vi } from 'vitest'

import watchMenu from '../../src/features/watch-menu'
import { WAIT } from '../wait'

function metadataOf(name: string): string {
  const page = readFileSync(`tests/fixtures/watch/${name}.html`, 'utf8')
  const end = '</ytd-watch-metadata>'
  return page.slice(
    page.indexOf('<ytd-watch-metadata'),
    page.indexOf(end) + end.length,
  )
}

function parseMetadata(name: string): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = metadataOf(name)
  return template.content
}

export const fixtures = {
  public: parseMetadata('2026-11-28'),
  signedIn: parseMetadata('2026-11-29-logged-in'),
}

export const loadFixture = (fixture: DocumentFragment) =>
  document.body.replaceChildren(document.importNode(fixture, true))

export const $ = (selector: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(selector)!
export const $$ = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))

export const blocks = () => $$('.ytr-watch-menu-data')
export const shownStats = () =>
  $$('.ytr-watch-menu-data__stat span').map((span) => span.textContent)
export const infoText = () => $('ytd-watch-metadata #ytd-watch-info-text')
export const nativeLineIsHidable = () =>
  infoText().hasAttribute('data-ytr-watch-info-text')
export const hookedElements = () =>
  $$('*').filter((element) =>
    element.getAttributeNames().some((name) => name.startsWith('data-ytr-')),
  )
export const collapsedButtons = () =>
  $$('[data-ytr-watch-icon-button]').map((button) =>
    button.getAttribute('aria-label'),
  )
export const likeDislikeButtons = () =>
  $$('ytd-watch-metadata segmented-like-dislike-button-view-model button')

export const compact = (count: number) =>
  new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(count)

export let controller: AbortController

export function startWatchPage(): void {
  controller = new AbortController()
}

export const stopWatchPage = () => controller.abort()

export const mount = (signal = controller.signal) =>
  watchMenu.mount({ signal, route: 'watch' })

export function setTooltip(text: string): void {
  $('#tooltip', infoText()).textContent = text
}

export function showOnlyTooltip(text: string): void {
  setTooltip(text)
  $('#info', infoText()).replaceChildren()
}

export function setVisibleLine(...segments: string[]): void {
  $('#tooltip', infoText())?.closest('tp-yt-paper-tooltip')?.remove()
  $('#info', infoText()).replaceChildren(
    ...segments.map((segment) => {
      const span = document.createElement('span')
      span.textContent = segment
      return span
    }),
  )
}

export async function afterEarlierObserversRan(change: () => void) {
  const target = $('ytd-watch-metadata')
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  change()
  await vi.waitFor(() => expect(notified).toBe(true), WAIT)
  sentinel.disconnect()
}

export const metadata = () => $('ytd-watch-metadata')

export async function expandDescription(...fullLine: string[]) {
  await afterEarlierObserversRan(() => {
    metadata().removeAttribute('description-collapsed')
    setVisibleLine(...fullLine)
  })
}

export function createLabelledButton(label: string): HTMLElement {
  const template = document.createElement('template')
  template.innerHTML = `
    <yt-button-view-model><button aria-label="${label}">
      <div class="ytSpecButtonShapeNextIcon"></div>
      <div class="ytSpecButtonShapeNextButtonTextContent">${label}</div>
    </button></yt-button-view-model>`
  return template.content.firstElementChild as HTMLElement
}
