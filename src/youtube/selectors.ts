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
  'watch.topRow': ['#top-row'],
  'watch.actions': ['#top-row #actions'],
  'watch.likeDislike': ['segmented-like-dislike-button-view-model'],
  'watch.topLevelButton': [
    '#top-level-buttons-computed yt-button-view-model button, #top-level-buttons-computed ytd-button-renderer button',
  ],
  'watch.flexibleButton': ['#flexible-item-buttons button'],
  'watch.moreButton': [
    '#menu ytd-menu-renderer > yt-button-shape#button-shape button',
    '#menu ytd-menu-renderer > yt-button-shape button',
  ],
  'watch.buttonIcon': [
    '.ytSpecButtonShapeNextIcon',
    '.yt-spec-button-shape-next__icon',
  ],
  'watch.buttonLabel': [
    '.ytSpecButtonShapeNextButtonTextContent',
    '.yt-spec-button-shape-next__button-text-content',
  ],
  'watch.infoText': ['#ytd-watch-info-text', 'ytd-watch-info-text'],
  'watch.viewCount': ['#view-count'],
  'watch.infoTooltip': ['tp-yt-paper-tooltip #tooltip', '#tooltip'],
  'watch.infoLine': ['#info', '#info-container > yt-formatted-string'],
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
  'header.masthead': ['ytd-masthead#masthead', '#masthead'],
  'header.center': ['ytd-masthead #center', '#masthead #center'],
  'header.end': ['ytd-masthead #end', '#masthead #end'],
  'header.searchbox': [
    '#masthead yt-searchbox',
    'yt-searchbox[role="search"]',
    'yt-searchbox',
  ],
  'header.searchInputContainer': [
    'yt-searchbox div:has(> div > form[action="/results"]):has(> button)',
    'yt-searchbox .ytSearchboxComponentInputContainer',
  ],
  'header.searchInputBox': [
    'yt-searchbox div:has(> form[action="/results"])',
    'yt-searchbox .ytSearchboxComponentInputBox',
  ],
  'header.searchForm': [
    'yt-searchbox form[action="/results"]',
    'yt-searchbox .ytSearchboxComponentSearchForm',
  ],
  'header.searchButton': [
    'yt-searchbox div:has(> form[action="/results"]) + button',
    'yt-searchbox button.ytSearchboxComponentSearchButton',
  ],
  'header.searchInnerIcon': [
    'yt-searchbox form[action="/results"] > div:not(:has(input))',
    'yt-searchbox .ytSearchboxComponentInnerSearchIcon',
  ],
  'header.searchSuggestions': [
    'yt-searchbox [role="listbox"]',
    'yt-searchbox .ytSearchboxComponentSuggestionsContainer',
  ],
  'header.endButtons': [
    'ytd-masthead #end #buttons',
    '#masthead #container #end #buttons',
  ],
  // Create's aria-label is translated; Sign in is a link, so it never matches.
  'header.createButton': [
    'ytd-masthead #end #buttons > ytd-button-renderer yt-button-shape > button:has(svg)',
    '#masthead #end #buttons ytd-button-renderer button:has(svg)',
  ],
  // Other masthead buttons use the same label classes: query inside createButton.
  'header.createButtonLabel': [
    '.ytSpecButtonShapeNextButtonTextContent',
    '.yt-spec-button-shape-next__button-text-content',
  ],
  'player.app': ['ytd-app'],
  'player.watchPage': ['ytd-watch-flexy'],
  'player.primaryInner': ['ytd-watch-flexy #primary-inner', '#primary-inner'],
  'player.host': ['ytd-watch-flexy #player', '#player'],
  // No fallback: the inner full-bleed box is too short to stick inside.
  'player.theaterFullBleed': ['#full-bleed-container'],
  // Query inside player.host: Theater and fullscreen move the container out.
  'player.container': ['#player-container'],
  'player.containerInner': ['#player-container-inner'],
  'player.moviePlayer': ['#movie_player', '.html5-video-player'],
  'player.video': ['video.html5-main-video', 'video'],
  // The stylesheet hides it while pinned; listed for the canary.
  'player.cinematics': ['#cinematics'],
  'player.settingsButton': ['.ytp-settings-button'],
  'player.settingsMenu': ['.ytp-settings-menu'],
  // Submenus reuse the list class; only the main panel has no header.
  'player.settingsMenuList': [
    '.ytp-settings-menu .ytp-panel:not(:has(.ytp-panel-header)) .ytp-panel-menu[role="menu"]',
  ],
  'player.settingsMenuItem': ['.ytp-menuitem'],
  'player.settingsMenuIcon': ['.ytp-menuitem-icon'],
  'player.settingsSubmenuHeader': ['.ytp-panel-header'],
  // Labels are translated and rows move; the icon paths are the same in every language.
  'player.settingsSleepTimerItem': ['.ytp-menuitem:has(path[d^="M12.33 1.00"])'],
  'player.settingsSubtitlesItem': ['.ytp-menuitem:has(path[d^="M21.20 3.01"])'],
  'player.settingsSpeedItem': ['.ytp-menuitem:has(path[d^="M12 1c1.44 0"])'],
  'player.settingsQualityItem': ['.ytp-menuitem:has(path[d^="M9 3C8.11 2.99"])'],
  'player.settingsAudioTrackItem': [
    '.ytp-audio-menu-item',
    '.ytp-menuitem:has(path[d^="M19.4 .2C19.29"])',
  ],
  'player.settingsAnnotationsItem': ['.ytp-menuitem:has(path[d^="M9.65 6.00"])'],
  'player.settingsStableVolumeItem': [
    '.ytp-drc-menu-item',
    '.ytp-menuitem:has(path[d^="M12 .99C5.92"])',
  ],
  'player.settingsAmbientItem': ['.ytp-menuitem:has(path[d^="M12 .5C11.73"])'],
} as const satisfies Record<string, readonly string[]>

export type SelectorKey = keyof typeof SELECTORS

export interface QueryOptions {
  silent?: boolean
}

export const PROBE: Readonly<QueryOptions> = { silent: true }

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
