import arrowDown from '../assets/icons/arrow-down-icon.svg?raw'
import calendar from '../assets/icons/calendar-icon.svg?raw'
import check from '../assets/icons/check-icon.svg?raw'
import chevronUp from '../assets/icons/chevron-up-icon.svg?raw'
import collectionsActive from '../assets/icons/collections-a-icon.svg?raw'
import collections from '../assets/icons/collections-icon.svg?raw'
import comments from '../assets/icons/comments-icon.svg?raw'
import deleteIcon from '../assets/icons/delete-icon.svg?raw'
import exploreActive from '../assets/icons/explore-a-icon.svg?raw'
import explore from '../assets/icons/explore-icon.svg?raw'
import settingsAmbient from '../assets/icons/options-ambient-mode.svg?raw'
import settingsAnnotations from '../assets/icons/options-annotations.svg?raw'
import settingsAudioTrack from '../assets/icons/options-audio-channel.svg?raw'
import settingsBack from '../assets/icons/options-back.svg?raw'
import settingsChevron from '../assets/icons/options-chevron-right.svg?raw'
import settingsMore from '../assets/icons/options-more.svg?raw'
import settingsSpeed from '../assets/icons/options-playback-speed.svg?raw'
import settingsSleepTimer from '../assets/icons/options-sleep-timer.svg?raw'
import settingsStableVolume from '../assets/icons/options-stable-volume.svg?raw'
import settingsSticky from '../assets/icons/options-sticky-on-scroll.svg?raw'
import settingsSubtitles from '../assets/icons/options-subtitles.svg?raw'
import subscriptionsActive from '../assets/icons/subscriptions-a-icon.svg?raw'
import subscriptions from '../assets/icons/subscriptions-icon.svg?raw'
import verified from '../assets/icons/verified-icon.svg?raw'
import views from '../assets/icons/views-icon.svg?raw'
import x from '../assets/icons/x-icon.svg?raw'

// Chromium logs "Unsafe attempt to load URL" for an extension SVG shown by YouTube.
const dataUrl = (svg: string) => {
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`
  return () => url
}

export const icons = {
  arrowDown: dataUrl(arrowDown),
  calendar: dataUrl(calendar),
  check: dataUrl(check),
  chevronUp: dataUrl(chevronUp),
  collections: dataUrl(collections),
  collectionsActive: dataUrl(collectionsActive),
  comments: dataUrl(comments),
  delete: dataUrl(deleteIcon),
  explore: dataUrl(explore),
  exploreActive: dataUrl(exploreActive),
  settingsAmbient: dataUrl(settingsAmbient),
  settingsAnnotations: dataUrl(settingsAnnotations),
  settingsAudioTrack: dataUrl(settingsAudioTrack),
  settingsBack: dataUrl(settingsBack),
  settingsChevron: dataUrl(settingsChevron),
  settingsMore: dataUrl(settingsMore),
  settingsSpeed: dataUrl(settingsSpeed),
  settingsSleepTimer: dataUrl(settingsSleepTimer),
  settingsStableVolume: dataUrl(settingsStableVolume),
  settingsSticky: dataUrl(settingsSticky),
  settingsSubtitles: dataUrl(settingsSubtitles),
  subscriptions: dataUrl(subscriptions),
  subscriptionsActive: dataUrl(subscriptionsActive),
  verified: dataUrl(verified),
  views: dataUrl(views),
  x: dataUrl(x),
}
