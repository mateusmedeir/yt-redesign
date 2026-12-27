import { logger } from '../utils/logger'

export const SELECTORS = {
  'aside.drawer': ['tp-yt-app-drawer#guide', '#content.ytd-app tp-yt-app-drawer'],
  'aside.sectionsContainer': [
    'ytd-guide-renderer#guide-renderer #sections',
    'ytd-guide-renderer #sections',
  ],
  'aside.miniGuide': ['ytd-mini-guide-renderer'],
  'aside.miniGuideRail': ['ytd-mini-guide-renderer[rail]'],
  'aside.miniGuideShown': [
    'ytd-mini-guide-renderer[mini-guide-visible]:not([hidden])',
  ],
  'aside.miniGuideDrawerOpened': [
    'tp-yt-app-drawer#guide[opened]',
    '#content.ytd-app tp-yt-app-drawer[opened]',
  ],
  'aside.miniGuideItem': [
    'ytd-mini-guide-renderer > #items > *',
    'ytd-mini-guide-renderer #items > *',
  ],
  'aside.miniGuideEntryLink': [
    'ytd-mini-guide-entry-renderer a#endpoint',
    'ytd-mini-guide-entry-renderer a.yt-simple-endpoint',
  ],
  'aside.miniGuideSubscriptionsLink': [
    'ytd-mini-guide-entry-renderer a#endpoint[href="/feed/subscriptions"]',
    'ytd-mini-guide-entry-renderer a.yt-simple-endpoint[href="/feed/subscriptions"]',
  ],
  'aside.miniGuideYouLink': [
    'ytd-mini-guide-entry-renderer a#endpoint[href="/feed/you"]',
    'ytd-mini-guide-entry-renderer a.yt-simple-endpoint[href="/feed/you"]',
  ],
  'aside.miniGuideOpenPopup': [
    'ytd-popup-container tp-yt-iron-dropdown:not([aria-hidden="true"]):has(yt-contextual-sheet-layout)',
    'ytd-popup-container tp-yt-iron-dropdown:not([aria-hidden="true"])',
  ],
  'aside.miniGuideEntryMenuButton': [
    'ytd-mini-guide-entry-renderer #ally-menu-button',
  ],
  'aside.miniGuidePopupContainer': ['ytd-popup-container'],
  'aside.miniGuidePopupDropdown': ['ytd-popup-container > tp-yt-iron-dropdown'],
  'aside.miniGuidePopupContent': [
    'ytd-popup-container > tp-yt-iron-dropdown > #contentWrapper',
  ],
  'aside.miniGuidePopupTitle': [
    'yt-contextual-sheet-layout yt-panel-header-view-model h2',
  ],
  'aside.miniGuidePopupSheet': ['yt-sheet-view-model'],
  'aside.miniGuidePopupLayout': ['yt-contextual-sheet-layout'],
  'aside.miniGuidePopupLayoutPart': ['yt-contextual-sheet-layout > div'],
  'aside.miniGuidePopupHeader': ['yt-panel-header-view-model'],
  'aside.miniGuidePopupList': ['yt-list-view-model'],
  'aside.miniGuidePopupRow': ['yt-list-item-view-model'],
  'aside.miniGuidePopupRowLayout': ['yt-list-item-view-model > div'],
  'aside.miniGuidePopupRowMain': ['yt-list-item-view-model > div > div'],
  'aside.miniGuidePopupRowLeading': [
    'yt-list-item-view-model > div > div > :has(+ [role="menuitem"])',
    'yt-list-item-view-model .ytListItemViewModelLeading',
  ],
  'aside.miniGuidePopupRowTrailing': [
    'yt-list-item-view-model > div > div > [role="menuitem"] ~ div',
    'yt-list-item-view-model .ytListItemViewModelTrailing',
  ],
  'aside.miniGuidePopupRowLink':['yt-list-item-view-model [role="menuitem"]'],
  'aside.miniGuidePopupRowText': [
    'yt-list-item-view-model [role="menuitem"] [role="text"]',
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
  'aside.guideItem': [
    'ytd-guide-section-renderer > #items > *',
    'ytd-guide-section-renderer #items > *',
  ],
  'aside.singleSections': ['ytd-guide-renderer[fox-layout] #sections'],
  'aside.entry': ['ytd-guide-entry-renderer'],
  'aside.entryLink': [
    'ytd-guide-entry-renderer a#endpoint',
    'ytd-guide-entry-renderer a.yt-simple-endpoint',
  ],
  // Shorts is the only top-level guide entry whose link has no address.
  'aside.shortsLink': [
    '#items > ytd-guide-entry-renderer a#endpoint:not([href])',
    '#items > ytd-guide-entry-renderer a.yt-simple-endpoint:not([href])',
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
  'aside.collapsibleHeader': [
    'ytd-guide-collapsible-section-entry-renderer > #header',
  ],
  'aside.collapsibleHeaderEntry': [
    'ytd-guide-collapsible-section-entry-renderer > #header > ytd-guide-entry-renderer#header-entry',
    'ytd-guide-collapsible-section-entry-renderer #header-entry',
  ],
  'aside.collapsibleToggle': [
    'ytd-guide-collapsible-section-entry-renderer > #header > button#expander-collapser-button',
    'ytd-guide-collapsible-section-entry-renderer #expander-collapser-button',
  ],
  'aside.collapsibleItems': [
    'ytd-guide-collapsible-section-entry-renderer #section-items-wrapper > #section-items',
    'ytd-guide-collapsible-section-entry-renderer > #section-items',
  ],
  'aside.collapsibleItemsWrapper': [
    'ytd-guide-collapsible-section-entry-renderer > #section-items-wrapper',
  ],
  'aside.collapsibleToggleIcon': [
    'ytd-guide-collapsible-section-entry-renderer #expander-collapser-icon',
  ],
  'aside.entryIcon': ['ytd-guide-entry-renderer yt-icon.guide-icon'],
  'aside.entryLabel': ['ytd-guide-entry-renderer yt-formatted-string'],
  'aside.drawerPersistent': [
    'tp-yt-app-drawer#guide[persistent]',
    '#content.ytd-app tp-yt-app-drawer[persistent]',
  ],
  'aside.drawerCollapsing': [
    'tp-yt-app-drawer#guide[mini-guide-transition="collapse"]',
    '#content.ytd-app tp-yt-app-drawer[mini-guide-transition="collapse"]',
  ],
  'aside.drawerExpanded': [
    'tp-yt-app-drawer#guide[opened]',
    '#content.ytd-app tp-yt-app-drawer[opened]',
  ],
  'aside.entryAvatar': ['ytd-guide-entry-renderer yt-img-shadow'],
  'aside.collapsibleEntry': ['ytd-guide-collapsible-entry-renderer'],
  'aside.entryContent': ['ytd-guide-entry-renderer > a > tp-yt-paper-item'],
  'aside.entryLayers': ['ytd-guide-entry-renderer #interaction-layers'],
  'aside.entryRim': ['ytd-guide-entry-renderer #brand-rim'],
  'aside.miniGuideEntry': ['ytd-mini-guide-entry-renderer'],
  'aside.miniGuideEntryFeedback': [
    'ytd-mini-guide-entry-renderer yt-light-touch-feedback-shape',
  ],
  'aside.miniGuideEntryRim': ['ytd-mini-guide-entry-renderer #brand-rim'],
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
  'router.pageManager': ['ytd-page-manager#page-manager', '#page-manager'],
  'router.resultsPage': ['ytd-search'],
  'router.subscriptionsPage': ['ytd-browse[page-subtype="subscriptions"]'],
  'router.activePage': [':scope > :not([hidden])'],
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
  'comments.collapsedSubThreads': [':scope > #replies:not([hidden]) > ytd-comment-replies-renderer > #collapsed-threads:not([hidden])'],
  'comments.moreRepliesSubThread': ['#more-replies-sub-thread button', '#more-replies-sub-thread'],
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
