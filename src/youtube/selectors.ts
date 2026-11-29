import { logger } from '../utils/logger'

export const SELECTORS = {
  'aside.drawer': ['tp-yt-app-drawer#guide', '#content.ytd-app tp-yt-app-drawer'],
  'aside.sectionsContainer': [
    'ytd-guide-renderer#guide-renderer #sections',
    'ytd-guide-renderer #sections',
  ],
  'aside.section': ['ytd-guide-section-renderer'],
  'aside.sectionTitle': [
    'ytd-guide-section-renderer h3:not([hidden]) #guide-section-title',
    'ytd-guide-section-renderer h3:not([hidden]) yt-formatted-string',
  ],
  'aside.sectionItems': [
    'ytd-guide-section-renderer > #items',
    'ytd-guide-section-renderer #items',
  ],
  'aside.entry': ['ytd-guide-entry-renderer'],
  'aside.entryLink': [
    'ytd-guide-entry-renderer a#endpoint',
    'ytd-guide-entry-renderer a.yt-simple-endpoint',
  ],
  // Shorts is the only guide entry whose link has no address.
  'aside.shortsLink': [
    'ytd-guide-entry-renderer a#endpoint:not([href])',
    'ytd-guide-entry-renderer a.yt-simple-endpoint:not([href])',
  ],
  'aside.entryTitle': [
    'ytd-guide-entry-renderer yt-formatted-string.title',
    'ytd-guide-entry-renderer #endpoint',
  ],
  'aside.homeLink': [
    'ytd-guide-entry-renderer a#endpoint[href="/"]',
    'ytd-guide-entry-renderer a.yt-simple-endpoint[href="/"]',
  ],
  'aside.subscriptionsLink': [
    'ytd-guide-entry-renderer a#endpoint[href="/feed/subscriptions"]',
    'ytd-guide-entry-renderer a.yt-simple-endpoint[href="/feed/subscriptions"]',
  ],
  'aside.youLink': [
    'ytd-guide-entry-renderer a#endpoint[href="/feed/you"]',
    'ytd-guide-entry-renderer a.yt-simple-endpoint[href="/feed/you"]',
  ],
  'aside.reportHistoryLink': [
    'ytd-guide-entry-renderer a#endpoint[href="/reporthistory"]',
    'ytd-guide-entry-renderer a.yt-simple-endpoint[href="/reporthistory"]',
  ],
  'aside.collapsibleSection': ['ytd-guide-collapsible-section-entry-renderer'],
  'aside.collapsibleEntry': ['ytd-guide-collapsible-entry-renderer'],
  'aside.expanderLink': [
    'ytd-guide-collapsible-entry-renderer #expander-item a#endpoint',
  ],
  'aside.exploreAnchor': [
    'ytd-guide-entry-renderer a#endpoint[href="/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"]',
    'ytd-guide-entry-renderer a#endpoint[href="/channel/UC4R8DWoMoI7CAwX8_LjQHig"]',
    'ytd-guide-entry-renderer a#endpoint[href^="/feed/storefront"]',
  ],
  'aside.moreFromYouTubeAnchor': [
    'ytd-guide-entry-renderer a#endpoint[href*="music.youtube.com"]',
    'ytd-guide-entry-renderer a#endpoint[href*="youtubekids.com"]',
    'ytd-guide-entry-renderer a#endpoint[href="/premium"]',
    'ytd-guide-entry-renderer a#endpoint[href="/labs"]',
  ],
  'watch.metadata': ['ytd-watch-metadata'],
  'watch.topRow': [
    'ytd-watch-metadata #top-row',
    '#above-the-fold #top-row',
  ],
  'watch.actions': ['ytd-watch-metadata #top-row #actions', '#top-row #actions'],
  'watch.likeDislike': [
    'ytd-watch-metadata segmented-like-dislike-button-view-model',
    'segmented-like-dislike-button-view-model',
  ],
  'watch.topLevelButton': [
    'ytd-watch-metadata #top-level-buttons-computed yt-button-view-model button, ytd-watch-metadata #top-level-buttons-computed ytd-button-renderer button',
    '#top-row #top-level-buttons-computed yt-button-view-model button, #top-row #top-level-buttons-computed ytd-button-renderer button',
  ],
  'watch.flexibleButton': [
    'ytd-watch-metadata #flexible-item-buttons button',
    '#top-row #flexible-item-buttons button',
  ],
  'watch.moreButton': [
    'ytd-watch-metadata #menu ytd-menu-renderer > yt-button-shape#button-shape button',
    '#top-row #menu ytd-menu-renderer > yt-button-shape button',
  ],
  'watch.buttonIcon': [
    '.ytSpecButtonShapeNextIcon',
    '.yt-spec-button-shape-next__icon',
  ],
  'watch.buttonLabel': [
    '.ytSpecButtonShapeNextButtonTextContent',
    '.yt-spec-button-shape-next__button-text-content',
  ],
  'watch.infoText': [
    'ytd-watch-metadata #ytd-watch-info-text',
    'ytd-watch-info-text',
  ],
  'watch.infoTooltip': ['tp-yt-paper-tooltip #tooltip', '#tooltip'],
  'watch.infoSegment': ['#info > span', 'yt-formatted-string > span'],
  // The stylesheet targets these stable anchors directly; listed for the canary.
  'watch.description': [
    'ytd-watch-metadata #description',
    '#bottom-row #description',
  ],
  'watch.subscribeButton': [
    'ytd-watch-metadata ytd-subscribe-button-renderer #subscribe-button-shape button',
    '#owner #subscribe-button-shape button',
  ],
  'watch.sponsorButton': [
    'ytd-watch-metadata #sponsor-button button',
    '#owner #sponsor-button button',
  ],
} as const satisfies Record<string, readonly string[]>

export type SelectorKey = keyof typeof SELECTORS

export interface QueryOptions {
  silent?: boolean
}

function reportMiss(key: SelectorKey, options?: QueryOptions): void {
  if (!options?.silent) logger.debug('selector-miss', key)
}

export function q<E extends Element = Element>(
  key: SelectorKey,
  root: ParentNode = document,
  options?: QueryOptions,
): E | null {
  for (const selector of SELECTORS[key]) {
    const match = root.querySelector<E>(selector)
    if (match) return match
  }
  reportMiss(key, options)
  return null
}

export function qAll<E extends Element = Element>(
  key: SelectorKey,
  root: ParentNode = document,
  options?: QueryOptions,
): E[] {
  for (const selector of SELECTORS[key]) {
    const matches = root.querySelectorAll<E>(selector)
    if (matches.length > 0) return Array.from(matches)
  }
  reportMiss(key, options)
  return []
}
