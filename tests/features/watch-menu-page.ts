import watchMenu from '../../src/features/watch-menu'
import { $, $$, loadPage, parseFixtureSection, parseHtml } from '../page'
import { afterMutations } from '../wait'

export { $, $$ }

const FIXTURES = {
  public: parseFixtureSection('watch/2026-11-28.html', 'ytd-watch-metadata'),
  signedIn: parseFixtureSection(
    'watch/2026-11-29-logged-in.html',
    'ytd-watch-metadata',
  ),
}

export type FixtureName = keyof typeof FIXTURES

export function loadFixture(name: FixtureName): void {
  loadPage(FIXTURES[name])
}

export function blocks() {
  return $$('.ytr-watch-menu-data')
}

export function shownStats() {
  return $$('.ytr-watch-menu-data__stat span').map((span) => span.textContent)
}

export function infoText() {
  return $('ytd-watch-metadata #ytd-watch-info-text')
}

export function nativeLineIsHidable() {
  return infoText().hasAttribute('data-ytr-watch-info-text')
}

export function hookedElements() {
  return $$('*').filter((element) =>
    element.getAttributeNames().some((name) => name.startsWith('data-ytr-')),
  )
}

export function collapsedButtons() {
  return $$('[data-ytr-watch-icon-button]').map((button) =>
    button.getAttribute('aria-label'),
  )
}

export function likeDislikeButtons() {
  return $$(
    'ytd-watch-metadata segmented-like-dislike-button-view-model button',
  )
}

export function compact(count: number) {
  return new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(count)
}

let controller: AbortController

export function startWatchPage(): void {
  controller = new AbortController()
}

export function stopWatchPage() {
  controller.abort()
}

export function mount(signal = controller.signal) {
  return watchMenu.mount({ signal, route: 'watch' })
}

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

export function afterEarlierObserversRan(change: () => void) {
  return afterMutations($('ytd-watch-metadata'), change)
}

export function metadata() {
  return $('ytd-watch-metadata')
}

export async function expandDescription(...fullLine: string[]) {
  await afterEarlierObserversRan(() => {
    metadata().removeAttribute('description-collapsed')
    setVisibleLine(...fullLine)
  })
}

export function createLabelledButton(label: string): HTMLElement {
  return parseHtml(`
    <yt-button-view-model><button aria-label="${label}">
      <div class="ytSpecButtonShapeNextIcon"></div>
      <div class="ytSpecButtonShapeNextButtonTextContent">${label}</div>
    </button></yt-button-view-model>`).firstElementChild as HTMLElement
}
