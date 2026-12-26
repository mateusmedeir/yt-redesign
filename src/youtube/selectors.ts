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
  'player.watchPage': ['ytd-watch-flexy'],
  'player.primaryInner': ['ytd-watch-flexy #primary-inner', '#primary-inner'],
  'player.host': ['ytd-watch-flexy #player', '#player'],
  // Query inside player.host: Theater and fullscreen move the container out.
  'player.container': ['#player-container'],
  'player.containerInner': ['#player-container-inner'],
  'player.moviePlayer': ['#movie_player', '.html5-video-player'],
  'player.video': ['video.html5-main-video', 'video'],
  'player.rightControls': [
    '#movie_player .ytp-right-controls',
    '.ytp-right-controls',
  ],
  'player.theaterButton': [
    '#movie_player .ytp-size-button',
    '.ytp-size-button',
  ],
  'player.fullscreenButton': [
    '#movie_player .ytp-fullscreen-button',
    '.ytp-fullscreen-button',
  ],
  'router.pageManager': ['ytd-page-manager#page-manager', '#page-manager'],
  'router.resultsPage': ['ytd-search'],
  'router.subscriptionsPage': ['ytd-browse[page-subtype="subscriptions"]'],
  'router.channelPage': ['ytd-browse[page-subtype]:not([hidden])'],
  'router.collectionsPage': ['ytd-browse[page-subtype="subscriptions-channels"]', 'ytd-browse'],
  'collections.page': ['ytd-browse[page-subtype="subscriptions-channels"]'],
  'collections.headerContainer': ['#header #page-header-container'],
  'collections.primaryContainer': ['#primary'],
  'collections.channelCard': ['#grid-container.ytd-expanded-shelf-contents-renderer ytd-channel-renderer', 'ytd-channel-renderer'],
  'collections.channelName': ['#info #text-container #text'],
  'collections.channelSubscribers': ['#metadata #video-count'],
  'collections.channelAvatar': ['#avatar img'],
  'collections.channelLink': ['a#main-link'],
  'collections.verifiedBadge': ['ytd-badge-supported-renderer.ytd-channel-name'],
  'subscriptions.feedContents': ['ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer'],
  'subscriptions.videoCard': ['ytd-rich-item-renderer'],
  'subscriptions.channelLink': ['ytd-channel-name yt-formatted-string a.yt-simple-endpoint', '.ytLockupViewModelHost .ytContentMetadataViewModelMetadataRow a.ytAttributedStringLink', '.yt-lockup-view-model__metadata .yt-lockup-metadata-view-model__metadata .yt-content-metadata-view-model__metadata-row a'],
  'subscriptions.collaborationAvatarStack': ['yt-avatar-stack-view-model'],
  'subscriptions.collaborationAvatar': ['avatar-view-model'],
  'subscriptions.bylineRow': ['yt-content-metadata-view-model [role="group"]'],
  'subscriptions.bylineNames': ['span[role="text"]:not([aria-label])'],
  'comments.section': ['ytd-comments#comments'],
  'comments.thread': ['ytd-comment-thread-renderer'],
  'comments.replyComment': ['#expander-contents ytd-comment-view-model'],
  'comments.threadToolbar': [':scope > #comment-container #toolbar'],
  'comments.replyToolbar': ['#toolbar'],
  'comments.likeButton': ['#like-button'],
  'comments.dislikeButton': ['#dislike-button'],
  'comments.replyButton': ['#reply-button-end'],
  'comments.likeCount': ['#vote-count-middle'],
  'comments.creatorHeart': ['#creator-heart'],
  'comments.repliesExpander': [':scope > #replies:not([hidden]) > ytd-comment-replies-renderer > #expander'],
  'comments.repliesExpanderHeader': [':scope > #replies:not([hidden]) > ytd-comment-replies-renderer > #expander > .expander-header'],
  'comments.moreReplies': ['#more-replies'],
  'comments.lessReplies': ['#less-replies'],
  'comments.moreRepliesButton': ['button'],
  'comments.buttonText': ['span[role="text"]'],
  'watchTabs.secondaryInner': ['ytd-watch-flexy #secondary-inner', '#secondary-inner'],
  'watchTabs.liveBadge': ['#movie_player .ytp-live', '.ytp-live'],
  'searchFilters.container': ['ytd-search #container'],
  'channel.browse': ['ytd-browse[page-subtype="channels"]:not([hidden])'],
  'channel.header': ['ytd-tabbed-page-header', '#header.ytd-browse'],
  'channel.pageHeader': ['#page-header yt-page-header-view-model', '#page-header'],
  'channel.avatar': [
    'yt-decorated-avatar-view-model',
    '.ytPageHeaderViewModelHeadlineImage',
    '.yt-page-header-view-model__page-header-headline-image',
  ],
  'channel.headlineInfo': [
    'div:has(> yt-dynamic-text-view-model)',
    '.ytPageHeaderViewModelHeadline > .ytPageHeaderViewModelHeadlineInfo',
    '.yt-page-header-view-model__page-header-headline-info',
  ],
  'channel.title': [
    'yt-dynamic-text-view-model',
    '.ytPageHeaderViewModelTitleLarge',
    '.page-header-view-model-wiz__page-header-title--page-header-title-large',
  ],
  'channel.description': [
    'yt-description-preview-view-model',
    '.ytPageHeaderViewModelDescription',
    '.page-header-view-model-wiz__page-header-description',
  ],
  'channel.attribution': [
    'yt-attribution-view-model',
    '.ytPageHeaderViewModelAttribution',
    '.page-header-view-model-wiz__page-header-attribution',
  ],
  'channel.actions': [
    'yt-flexible-actions-view-model',
    '.ytPageHeaderViewModelFlexibleActions',
  ],
  'channel.tabGroup': [
    '#header yt-tab-group-shape',
    '#header #wrapper .yt-tab-group-shape-wiz',
  ],
  'channel.tabSlider': ['.tabGroupShapeSlider'],
  'channel.tabBar': [
    'yt-tab-shape .ytTabShapeTabBar',
    '.yt-tab-shape .yt-tab-shape__tab-bar',
  ],
  'channel.searchTab': [
    'yt-tab-shape:has(ytd-expandable-tab-renderer)',
    '.ytTabShapeLastTab',
    '.yt-tab-shape__tab--last-tab',
  ],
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
    const found = root.querySelectorAll<E>(selector)
    if (found.length > 0) return Array.from(found)
  }
  reportMiss(key, options)
  return []
}

export function matches(key: SelectorKey, element: Element): boolean {
  return SELECTORS[key].some((selector) => element.matches(selector))
}
