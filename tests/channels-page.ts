import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const template = document.createElement('template')
template.innerHTML = readFileSync(
  resolve(__dirname, 'fixtures/channels/2026-11-28.html'),
  'utf8',
)

export const FULL_CHANNELS_PAGE = template.content
export const FOUR_CHANNELS_PAGE = keepFirstChannels(FULL_CHANNELS_PAGE, 4)

function keepFirstChannels(
  page: DocumentFragment,
  count: number,
): DocumentFragment {
  const copy = page.cloneNode(true) as DocumentFragment
  Array.from(copy.querySelectorAll('ytd-channel-renderer'))
    .slice(count)
    .forEach((card) => card.remove())
  copy.querySelectorAll('lottie-component').forEach((el) => el.remove())
  return copy
}

export const loadPage = (page: DocumentFragment) =>
  document.body.replaceChildren(document.importNode(page, true))
