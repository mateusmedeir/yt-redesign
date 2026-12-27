import { PROBE, qAll, type SelectorKey } from './selectors'

export type SelectorRoute =
  | 'all'
  | 'home'
  | 'watch'
  | 'results'
  | 'subscriptions'
  | 'collections'
  | 'channel'

export type SelectorAuth = 'public' | 'logged-in'

export interface SelectorMeta {
  readonly routes: readonly SelectorRoute[]
  readonly auth: SelectorAuth
  readonly required: boolean
  readonly parent?: SelectorKey
}

export const SELECTOR_META = {
  'aside.drawer': { routes: ['all'], auth: 'public', required: true },
  'aside.sectionsContainer': { routes: ['all'], auth: 'public', required: true },
  'aside.miniGuide': { routes: ['all'], auth: 'public', required: false },
  'aside.miniGuideRail': { routes: ['all'], auth: 'public', required: false },
  'aside.miniGuideShown': { routes: ['all'], auth: 'public', required: false },
  'aside.miniGuideDrawerOpened': { routes: ['all'], auth: 'public', required: false },
  'aside.miniGuideItem': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuideEntryLink': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuideSubscriptionsLink': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuideYouLink': { routes: ['all'], auth: 'logged-in', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuideEntryMenuButton': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuidePopupContainer': { routes: ['all'], auth: 'public', required: false },
  'aside.miniGuidePopupContent': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupTitle': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupSheet': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupLayout': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupLayoutPart': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupLayout' },
  'aside.miniGuidePopupDropdown': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupHeader': {routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupList': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupContainer' },
  'aside.miniGuidePopupRow': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupList' },
  'aside.miniGuidePopupRowLayout': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRow' },
  'aside.miniGuidePopupRowMain': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRow' },
  'aside.miniGuidePopupRowLeading': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRow' },
  'aside.miniGuidePopupRowTrailing': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRow' },
  'aside.miniGuidePopupRowLink':{ routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRow' },
  'aside.miniGuidePopupRowText': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuidePopupRowLink' },
  'aside.miniGuideOpenPopup': { routes: ['all'], auth: 'public', required: false },
  'aside.section': { routes: ['all'], auth: 'public', required: true },
  'aside.sectionTitle': { routes: ['all'], auth: 'public', required: false },
  'aside.sectionItems': { routes: ['all'], auth: 'public', required: true },
  'aside.guideItem': { routes: ['all'], auth: 'public', required: true },
  'aside.singleSections': { routes: ['all'], auth: 'public', required: false },
  'aside.entry': { routes: ['all'], auth: 'public', required: true },
  'aside.entryLink': { routes: ['all'], auth: 'public', required: true },
  'aside.shortsLink': { routes: ['all'], auth: 'public', required: false },
  'aside.entryTitle': { routes: ['all'], auth: 'public', required: true },
  'aside.homeLink': { routes: ['all'], auth: 'public', required: true },
  'aside.subscriptionsLink': { routes: ['all'], auth: 'public', required: true },
  'aside.youLink': { routes: ['all'], auth: 'logged-in', required: false },
  'aside.reportHistoryLink': { routes: ['all'], auth: 'public', required: false },
  'aside.collapsibleSection': { routes: ['all'], auth: 'logged-in', required: false },
  'aside.collapsibleHeader': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleSection' },
  'aside.collapsibleHeaderEntry': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleHeader' },
  'aside.collapsibleToggle': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleHeader' },
  'aside.collapsibleItems': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleSection' },
  'aside.collapsibleItemsWrapper': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleSection' },
  'aside.collapsibleToggleIcon': { routes: ['all'], auth: 'public', required: false, parent: 'aside.collapsibleToggle' },
  'aside.entryIcon': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.entryLabel': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.drawerPersistent': { routes: ['all'], auth: 'public', required: false },
  'aside.drawerCollapsing': { routes: ['all'], auth: 'public', required: false },
  'aside.drawerExpanded':{ routes: ['all'], auth: 'public', required: false },
  'aside.entryAvatar': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.collapsibleEntry': { routes: ['all'], auth: 'logged-in', required: false },
  'aside.entryContent': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.entryLayers': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.entryRim': { routes: ['all'], auth: 'public', required: false, parent: 'aside.entry' },
  'aside.miniGuideEntry': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuide' },
  'aside.miniGuideEntryFeedback': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuideEntry' },
  'aside.miniGuideEntryRim': { routes: ['all'], auth: 'public', required: false, parent: 'aside.miniGuideEntry' },
  'aside.expanderLink': { routes: ['all'], auth: 'logged-in', required: false },
  'aside.exploreAnchor': { routes: ['all'], auth: 'public', required: false },
  'aside.moreFromYouTubeAnchor': { routes: ['all'], auth: 'public', required: false },
  'watch.metadata': { routes: ['watch'], auth: 'public', required: true },
  'watch.topRow': { routes: ['watch'], auth: 'public', required: true },
  'watch.actions': { routes: ['watch'], auth: 'public', required: true },
  'watch.likeDislike': { routes: ['watch'], auth: 'public', required: true },
  'watch.topLevelButton': { routes: ['watch'], auth: 'public', required: true },
  'watch.flexibleButton': { routes: ['watch'], auth: 'public', required: true },
  'watch.moreButton': { routes: ['watch'], auth: 'public', required: true },
  'watch.buttonIcon': { routes: ['watch'], auth: 'public', required: true, parent: 'watch.actions' },
  'watch.buttonLabel': { routes: ['watch'], auth: 'public', required: true, parent: 'watch.actions' },
  'watch.infoText': { routes: ['watch'], auth: 'public', required: true },
  'watch.viewCount': { routes: ['watch'], auth: 'public', required: true, parent: 'watch.infoText' },
  'watch.infoTooltip': { routes: ['watch'], auth: 'public', required: false, parent: 'watch.infoText' },
  'watch.infoLine': { routes: ['watch'], auth: 'public', required: true, parent: 'watch.infoText' },
  'watch.description': { routes: ['watch'], auth: 'public', required: true },
  'watch.subscribeButton': { routes: ['watch'], auth: 'public', required: true },
  'watch.sponsorButton': { routes: ['watch'], auth: 'public', required: false },
  'header.masthead': { routes: ['all'], auth: 'public', required: true },
  'header.center': { routes: ['all'], auth: 'public', required: true },
  'header.end': { routes: ['all'], auth: 'public', required: true },
  'header.searchbox': { routes: ['all'], auth: 'public', required: true },
  'header.searchInputContainer': { routes: ['all'], auth: 'public', required: true },
  'header.searchInputBox': { routes: ['all'], auth: 'public', required: true },
  'header.searchForm': { routes: ['all'], auth: 'public', required: true },
  'header.searchButton': { routes: ['all'], auth: 'public', required: true },
  'header.searchInnerIcon': { routes: ['all'], auth: 'public', required: false },
  'header.searchSuggestions': { routes: ['all'], auth: 'public', required: false },
  'header.endButtons': { routes: ['all'], auth: 'public', required: true },
  'header.createButton': { routes: ['all'], auth: 'logged-in', required: false },
  'header.createButtonLabel': { routes: ['all'], auth: 'logged-in', required: false, parent: 'header.createButton' },
  'player.watchPage': { routes: ['watch'], auth: 'public', required: true },
  'player.primaryInner': { routes: ['watch'], auth: 'public', required: true },
  'player.host': { routes: ['watch'], auth: 'public', required: true },
  'player.container': { routes: ['watch'], auth: 'public', required: true, parent: 'player.host' },
  'player.containerInner': { routes: ['watch'], auth: 'public', required: true, parent: 'player.host' },
  'player.moviePlayer': { routes: ['watch'], auth: 'public', required: true },
  'player.video': { routes: ['watch'], auth: 'public', required: true },
  'player.app': { routes: ['all'], auth: 'public', required: false },
  'player.theaterFullBleed': { routes: ['watch'], auth: 'public', required: false, parent: 'player.watchPage' },
  'player.cinematics': { routes: ['watch'], auth: 'public', required: false },
  'player.settingsButton': { routes: ['watch'], auth: 'public', required: true, parent: 'player.moviePlayer' },
  'player.settingsMenu': { routes: ['watch'], auth: 'public', required: false, parent: 'player.moviePlayer' },
  'player.settingsMenuList': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenu' },
  'player.settingsMenuItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenu' },
  'player.settingsMenuIcon': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuItem' },
  'player.settingsSubmenuHeader': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenu' },
  'player.settingsSleepTimerItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsSubtitlesItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsSpeedItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsQualityItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsAudioTrackItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsAnnotationsItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsStableVolumeItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'player.settingsAmbientItem': { routes: ['watch'], auth: 'public', required: false, parent: 'player.settingsMenuList' },
  'router.pageManager': { routes: ['all'], auth: 'public', required: true },
  'router.resultsPage': { routes: ['results'], auth: 'public', required: true, parent: 'router.pageManager' },
  'router.subscriptionsPage': { routes: ['subscriptions'], auth: 'logged-in', required: true, parent: 'router.pageManager' },
  'router.activePage': { routes: ['all'], auth: 'public', required: true, parent: 'router.pageManager' },
  'router.collectionsPage': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'router.pageManager' },
  'collections.page': { routes: ['collections'], auth: 'logged-in', required: true },
  'collections.headerContainer': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.page' },
  'collections.primaryContainer': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.page' },
  'collections.channelCard': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.page' },
  'collections.channelName': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.channelCard' },
  'collections.channelSubscribers': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.channelCard' },
  'collections.channelAvatar': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.channelCard' },
  'collections.channelLink': { routes: ['collections'], auth: 'logged-in', required: true, parent: 'collections.channelCard' },
  'collections.verifiedBadge': { routes: ['collections'], auth: 'logged-in', required: false, parent: 'collections.channelCard' },
  'subscriptions.feedContents': { routes: ['subscriptions'], auth: 'logged-in', required: true },
  'subscriptions.videoCard': { routes: ['subscriptions'], auth: 'logged-in', required: true, parent: 'subscriptions.feedContents' },
  'subscriptions.channelLink': { routes: ['subscriptions'], auth: 'logged-in', required: true, parent: 'subscriptions.videoCard' },
  'subscriptions.collaborationAvatarStack': { routes: ['subscriptions'], auth: 'logged-in', required: false, parent: 'subscriptions.videoCard' },
  'subscriptions.collaborationAvatar': { routes: ['subscriptions'], auth: 'logged-in', required: false, parent: 'subscriptions.collaborationAvatarStack' },
  'subscriptions.bylineRow': { routes: ['subscriptions'], auth: 'logged-in', required: false, parent: 'subscriptions.videoCard' },
  'subscriptions.bylineNames': { routes: ['subscriptions'], auth: 'logged-in', required: false, parent: 'subscriptions.bylineRow' },
  'comments.section': { routes: ['watch'], auth: 'public', required: true },
  'comments.thread': { routes: ['watch'], auth: 'public', required: true, parent: 'comments.section' },
  'comments.replyComment': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.section' },
  'comments.threadToolbar': { routes: ['watch'], auth: 'public', required: true, parent: 'comments.thread' },
  'comments.replyToolbar': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.replyComment' },
  'comments.likeButton': { routes: ['watch'], auth: 'public', required: true, parent: 'comments.threadToolbar' },
  'comments.dislikeButton': { routes: ['watch'], auth: 'public', required: true, parent: 'comments.threadToolbar' },
  'comments.replyButton': { routes: ['watch'], auth: 'public', required: true, parent: 'comments.threadToolbar' },
  'comments.likeCount': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.threadToolbar' },
  'comments.creatorHeart': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.threadToolbar' },
  'comments.repliesExpander': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.thread' },
  'comments.repliesExpanderHeader': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.thread' },
  'comments.collapsedSubThreads': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.thread' },
  'comments.moreRepliesSubThread': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.collapsedSubThreads' },
  'comments.moreReplies': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.repliesExpander' },
  'comments.lessReplies': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.repliesExpander' },
  'comments.moreRepliesButton': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.moreReplies' },
  'comments.buttonText': { routes: ['watch'], auth: 'public', required: false, parent: 'comments.moreRepliesSubThread' },
  'watchTabs.secondaryInner': { routes: ['watch'], auth: 'public', required: true },
  'watchTabs.liveBadge': { routes: ['watch'], auth: 'public', required: false },
  'searchFilters.container': { routes: ['results'], auth: 'public', required: true },
  'channel.browse': { routes: ['channel'], auth: 'public', required: true },
  'channel.header': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.browse' },
  'channel.pageHeader': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.header' },
  'channel.avatar': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.pageHeader' },
  'channel.headlineInfo': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.pageHeader' },
  'channel.title': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.headlineInfo' },
  'channel.description': { routes: ['channel'], auth: 'public', required: false, parent: 'channel.headlineInfo' },
  'channel.attribution': { routes: ['channel'], auth: 'public', required: false, parent: 'channel.headlineInfo' },
  'channel.actions': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.headlineInfo' },
  'channel.tabGroup': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.browse' },
  'channel.tabSlider': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.tabGroup' },
  'channel.tabBar': { routes: ['channel'], auth: 'public', required: true, parent: 'channel.tabGroup' },
  'channel.searchTab': { routes: ['channel'], auth: 'public', required: false, parent: 'channel.tabGroup' },
} as const satisfies Record<SelectorKey, SelectorMeta>

function parentOf(key: SelectorKey): SelectorKey | undefined {
  const meta: SelectorMeta = SELECTOR_META[key]
  return meta.parent
}

function ancestorsOf(key: SelectorKey): SelectorKey[] | null {
  const chain: SelectorKey[] = []
  for (let parent = parentOf(key); parent; parent = parentOf(parent)) {
    if (parent === key || chain.includes(parent)) return null
    chain.unshift(parent)
  }
  return chain
}

export function resolveRoots(
  key: SelectorKey,
  root: ParentNode = document,
): ParentNode[] {
  const ancestors = ancestorsOf(key)
  if (!ancestors) return []

  return ancestors.reduce<ParentNode[]>(
    (scopes, ancestor) =>
      scopes.flatMap((scope) => qAll(ancestor, scope, PROBE)),
    [root],
  )
}
