const THEATER_LAYOUT = 'theater'
const SUSPENDING_LAYOUT = 'fullscreen'
const FULL_BLEED_LAYOUTS = [THEATER_LAYOUT, 'full-bleed-player']

export const LAYOUT_ATTRIBUTES = [...FULL_BLEED_LAYOUTS, SUSPENDING_LAYOUT]

export function isWatchPage(): boolean {
  return location.pathname === '/watch'
}

export function isTheater(watchPage: Element): boolean {
  return watchPage.hasAttribute(THEATER_LAYOUT)
}

export function isFullscreen(watchPage: Element): boolean {
  return watchPage.hasAttribute(SUSPENDING_LAYOUT)
}

// Narrow windows use the full-bleed box too, without being in Theater.
export function isFullBleed(watchPage: Element): boolean {
  return FULL_BLEED_LAYOUTS.some((name) => watchPage.hasAttribute(name))
}
