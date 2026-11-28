/**
 * The only place for YouTube selectors (rule `youtube-dom`, ADR-002).
 *
 * Each `<area>.<thing>` key maps to a fallback list, newest and most stable
 * first. Every entry, the last one included, must be specific enough not to
 * match outside its area. Never select by position or by translated text.
 *
 * API:
 * - `q(key, root?, options?)`: first match of the first entry that matches.
 * - `qAll(key, root?, options?)`: all matches of the first entry that matches.
 *
 * A miss logs `[YTR] selector-miss <key>`. Pass `{ silent: true }` for probes
 * where a miss is expected (optional or signed-in-only elements, retries).
 */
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
  // Music, Live and Movies.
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
} as const satisfies Record<string, readonly string[]>

export type SelectorKey = keyof typeof SELECTORS

export interface QueryOptions {
  /** Suppress selector-miss logging for optional/auth-dependent probes. */
  silent?: boolean
}

function reportMiss(key: SelectorKey, options?: QueryOptions): void {
  // `debug`, not `warn`: `warn` is written in production and is reserved for
  // rare events; misses can repeat on every mount.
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
