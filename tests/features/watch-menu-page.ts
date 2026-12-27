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

export function getStatsBlocks() {
  return $$('.ytr-watch-menu-data')
}

export function getShownStats() {
  return $$('.ytr-watch-menu-data__stat span').map((span) => span.textContent)
}

export function getInfoText() {
  return $('ytd-watch-metadata #ytd-watch-info-text')
}

export function isNativeLineHidable() {
  return getInfoText().hasAttribute('data-ytr-watch-info-text')
}

export function getHookedElements() {
  return $$('*').filter((element) =>
    element.getAttributeNames().some((name) => name.startsWith('data-ytr-')),
  )
}

export function getCollapsedButtonLabels() {
  return $$('[data-ytr-watch-icon-button]').map((button) =>
    button.getAttribute('aria-label'),
  )
}

export function getLikeDislikeButtons() {
  return $$(
    'ytd-watch-metadata segmented-like-dislike-button-view-model button',
  )
}

export function formatCompact(count: number) {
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

export function mountWatchMenu(signal = controller.signal) {
  return watchMenu.mount({ signal, route: 'watch' })
}

export function setTooltip(text: string): void {
  $('#tooltip', getInfoText()).textContent = text
}

export function showOnlyTooltip(text: string): void {
  setTooltip(text)
  $('#info', getInfoText()).replaceChildren()
}

export function setVisibleLine(...segments: string[]): void {
  $('#tooltip', getInfoText())?.closest('tp-yt-paper-tooltip')?.remove()
  $('#info', getInfoText()).replaceChildren(
    ...segments.map((segment) => {
      const span = document.createElement('span')
      span.textContent = segment
      return span
    }),
  )
}

export function getMetadata() {
  return $('ytd-watch-metadata')
}

export async function expandDescription(...fullLine: string[]) {
  await afterMutations(getMetadata(), () => {
    getMetadata().removeAttribute('description-collapsed')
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
