import { $$, loadPage, parseFixture, PLACEHOLDER_AVATAR } from './page'

const FULL_PAGE = parseFixture('channels/2026-11-28.html')
const FOUR_PAGE = keepFirstChannels(FULL_PAGE, 4)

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

export function fillChannelAvatars(): void {
  $$<HTMLImageElement>('ytd-channel-renderer #avatar img').forEach((img) => {
    img.src = PLACEHOLDER_AVATAR
  })
}

export function loadFullChannelsPage(): void {
  loadPage(FULL_PAGE)
}

export function loadFourChannelsPage(): void {
  loadPage(FOUR_PAGE)
}
