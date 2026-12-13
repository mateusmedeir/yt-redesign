const FULL_BLEED_LAYOUTS = ['theater', 'full-bleed-player']

export const SUSPENDING_LAYOUT = 'fullscreen'
export const LAYOUT_ATTRIBUTES = [...FULL_BLEED_LAYOUTS, SUSPENDING_LAYOUT]

// Narrow windows use the full-bleed box too, without being in Theater.
export function isFullBleed(watchPage: Element): boolean {
  return FULL_BLEED_LAYOUTS.some((name) => watchPage.hasAttribute(name))
}
