import {
  createCollapsible,
  createCollapsibleButton,
} from '../../components/collapsible-button'
import { icons } from '../../utils/assets'
import { defineFeature } from '../types'
import { insertAsideCollectionsContent } from './collections-list'
import { updateEndpointsState } from './endpoint'

function getSectionTitles(section: Element): NodeListOf<HTMLElement> {
  const titles = section.querySelectorAll<HTMLElement>(
    '#items #header yt-formatted-string',
  )
  if (titles.length > 0) return titles

  return section.querySelectorAll<HTMLElement>('h3 yt-formatted-string')
}

function extractSectionData(sections: NodeListOf<Element>, position: number) {
  const section = sections[position]
  if (!section) return null

  const title = getSectionTitles(section)[0]
  const content = section.querySelector('div#items')

  return {
    section,
    title: title ? title.innerText : null,
    content,
  }
}

function refactorSections(): boolean {
  const sections = document.querySelectorAll(
    'ytd-guide-renderer#guide-renderer div#sections.style-scope.ytd-guide-renderer ytd-guide-section-renderer',
  )
  if (sections.length < 3) return false

  // TODO(phase-2): the length check above guarantees the first two sections.
  const firstItems = sections[0]!.querySelector('div#items')
  if (!firstItems) return false

  const oldSubscriptionsButton = firstItems.children[2]
  if (!oldSubscriptionsButton) return false

  let subscriptionsExists = 1
  const oldSubscriptionsButtonA =
    oldSubscriptionsButton.querySelector<HTMLAnchorElement>('a#endpoint')

  if (
    !oldSubscriptionsButtonA ||
    !oldSubscriptionsButtonA.href.includes('/feed/subscriptions')
  )
    subscriptionsExists = 0
  else oldSubscriptionsButton.id = 'ytr-old-subscriptions-button'

  // TODO(phase-2): throws when the anchor is missing.
  const subscriptionsTitle = oldSubscriptionsButtonA!.getAttribute('title')
  const subscriptionsSectionTitle = Array.from(
    getSectionTitles(sections[1]!),
  ).find((title) => title.innerText === subscriptionsTitle)
  if (!subscriptionsSectionTitle) subscriptionsExists = 0

  const explore = extractSectionData(sections, 1 + subscriptionsExists)
  if (!explore || !explore.title) return false
  explore.section.classList.add('ytr-hidden')

  if (subscriptionsExists) {
    const subscriptions = extractSectionData(sections, 1)
    if (!subscriptions || !subscriptions.title) return false

    // TODO(phase-2): throws when the section has no div#items.
    const showMore = subscriptions.content!.querySelector(
      'ytd-guide-collapsible-entry-renderer',
    )
    if (showMore && showMore.getAttribute('can-show-more') === '') {
      const showMoreLink = showMore.querySelector<HTMLElement>('a#endpoint')

      // TODO(phase-2): throws when the link is missing.
      showMoreLink!.click()
    }

    // TODO(phase-2): positional removal, throws on an empty section.
    subscriptions.section.children[0]!.remove()

    subscriptions.section.insertBefore(
      createCollapsible(
        createCollapsibleButton({
          title: subscriptions.title,
          endpoint: '/feed/subscriptions',
          icon: icons.subscriptions(),
          iconActive: icons.subscriptionsActive(),
        }),
        subscriptions.content,
      ),
      subscriptions.section.firstChild,
    )
    // The collapsible inserted above.
    ;(subscriptions.section.firstChild as Element).classList.add(
      'ytr-subscriptions-collapsible',
    )

    const collectionsContent = document.createElement('div')
    collectionsContent.classList.add('yt-collections__content')

    insertAsideCollectionsContent(collectionsContent)

    subscriptions.section.insertBefore(
      createCollapsible(
        createCollapsibleButton({
          title: 'Collections',
          endpoint: '/feed/channels',
          icon: icons.collections(),
          iconActive: icons.collectionsActive(),
          onClick: () => {
            localStorage.setItem('ytr-selected-collections-tab', 'collections')
          },
        }),
        collectionsContent,
      ),
      subscriptions.section.firstChild,
    )
  }
  firstItems.insertBefore(
    createCollapsible(
      createCollapsibleButton({
        title: explore.title,
        endpoint: '/feed/trending?bp=6gQJRkVleHBsb3Jl',
        icon: icons.explore(),
        iconActive: icons.exploreActive(),
      }),
      explore.content,
    ),
    // `null` appends, as an out-of-range child did.
    firstItems.children[1] ?? null,
  )

  return true
}

function observeSections(): boolean {
  if (refactorSections()) {
    updateEndpointsState()
    return true
  }
  return false
}

let sidebarObserved = false

function mountSidebar(): boolean {
  if (sidebarObserved) return true

  const drawer = document.querySelector('#content.ytd-app tp-yt-app-drawer')
  if (!drawer) return false

  sidebarObserved = true
  const drawerObserver = new MutationObserver(() => {
    if (observeSections()) {
      drawerObserver.disconnect()
    }
  })
  drawerObserver.observe(drawer, {
    childList: true,
    subtree: true,
  })
  return true
}

export default defineFeature({
  name: 'sidebar',
  routes: 'all',
  mount: mountSidebar,
})
