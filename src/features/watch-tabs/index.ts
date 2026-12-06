import { logger } from '../../utils/logger'
import { defineFeature } from '../types'

const suggestionsTab = {
  label: 'Suggestions',
  value: 'suggestions',
  activated: true,
}
const liveChatTab = {
  label: 'Live Chat',
  value: 'live-chat',
  activated: false,
}

const watchTabs = {
  name: 'watch-tabs',
  options: [
    suggestionsTab,
    { label: 'Transcripts', value: 'transcript', activated: false },
    liveChatTab,
  ],
}

function createTabOptions(): HTMLUListElement {
  const tabOptions = document.createElement('ul')
  tabOptions.classList.add('yt-watch-tabs__options')

  watchTabs.options.forEach((option) => {
    const tabOption = document.createElement('li')
    tabOption.classList.add('yt-watch-tabs__option')

    const tabOptionInput = document.createElement('input')
    tabOptionInput.type = 'radio'
    tabOptionInput.name = watchTabs.name
    tabOptionInput.value = option.value
    Object.assign(tabOptionInput, { 'data-label': option.label })
    tabOptionInput.checked = !!option.activated
    tabOption.appendChild(tabOptionInput)

    const tabOptionSpan = document.createElement('span')
    tabOptionSpan.textContent = option.label
    tabOption.appendChild(tabOptionSpan)

    tabOptions.appendChild(tabOption)
  })

  return tabOptions
}

/** Live videos open on the chat tab. */
function selectDefaultTab(): void {
  const isLive = document.getElementsByClassName('ytp-live').length > 0
  suggestionsTab.activated = !isLive
  liveChatTab.activated = isLive
}

function findTabInputs(secondaryTabs: Element): HTMLInputElement[] | null {
  const tabs = secondaryTabs.querySelectorAll('.yt-watch-tabs__option')
  const inputs = watchTabs.options.map(
    (_, index) => tabs[index]?.querySelector('input') ?? null,
  )
  return inputs.every((input) => input !== null) ? inputs : null
}

function updateTabs(tabInputs: HTMLInputElement[]): boolean {
  selectDefaultTab()
  watchTabs.options.forEach((option, index) => {
    tabInputs[index]!.checked = !!option.activated
  })
  return true
}

function createWatchTabs(
  secondaryVideoWrapper: ParentNode,
  secondaryInner: Element,
): boolean {
  selectDefaultTab()

  secondaryInner.classList.add('secondary-inner')

  const wrapper = document.createElement('div')
  wrapper.classList.add('ytr-text-base', 'secondary__tabs')
  wrapper.appendChild(createTabOptions())

  secondaryVideoWrapper.insertBefore(wrapper, secondaryVideoWrapper.firstChild)

  return true
}

function mountWatchTabs(): boolean {
  const secondaryTabs = document.querySelector('.secondary__tabs')
  if (secondaryTabs) {
    const tabInputs = findTabInputs(secondaryTabs)
    if (tabInputs) return updateTabs(tabInputs)
    secondaryTabs.remove()
  }

  try {
    const secondaryInner = document.getElementById('secondary-inner')
    const secondaryVideoWrapper = secondaryInner?.parentNode

    if (secondaryVideoWrapper && secondaryInner) {
      return createWatchTabs(secondaryVideoWrapper, secondaryInner)
    }
  } catch (error) {
    logger.debug('watch tabs: create failed', error)
    return false
  }

  return false
}

export default defineFeature({
  name: 'watch-tabs',
  routes: ['watch'],
  mount: mountWatchTabs,
})
