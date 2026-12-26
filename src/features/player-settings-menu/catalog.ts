import { icons } from '../../utils/assets'
import type { SelectorKey } from '../../youtube/selectors'

export const MORE_ROW = 'data-ytr-settings-more'
export const BACK_ROW = 'data-ytr-settings-back'
export const DIVIDER = 'data-ytr-settings-divider'
export const LIST = 'data-ytr-settings-list'
export const GROUP = 'data-ytr-settings-group'
export const VIEW = 'data-ytr-settings-view'
export const ICON = 'data-ytr-settings-icon'
export const ICON_URL = '--ytr-settings-icon'
export const CHEVRON_URL = '--ytr-settings-chevron'
export const PROVING_ITEMS_NEEDED = 2
export const FIRST_UNRANKED = 20

export type View = 'main' | 'more'

interface NativeItem {
  key: SelectorKey
  view: View
  order: number
  icon?: () => string
  provesLayout?: true
}

export const NATIVE_ITEMS: readonly NativeItem[] = [
  {
    key: 'player.settingsSleepTimerItem',
    view: 'main',
    order: 2,
    provesLayout: true,
    icon: icons.settingsSleepTimer,
  },
  {
    key: 'player.settingsSubtitlesItem',
    view: 'main',
    order: 3,
    provesLayout: true,
    icon: icons.settingsSubtitles,
  },
  {
    key: 'player.settingsSpeedItem',
    view: 'main',
    order: 4,
    provesLayout: true,
    icon: icons.settingsSpeed,
  },
  {
    key: 'player.settingsQualityItem',
    view: 'main',
    order: 5,
  },
  {
    key: 'player.settingsAudioTrackItem',
    view: 'more',
    order: 10,
    icon: icons.settingsAudioTrack,
  },
  {
    key: 'player.settingsAnnotationsItem',
    view: 'more',
    order: 11,
    icon: icons.settingsAnnotations,
  },
  {
    key: 'player.settingsStableVolumeItem',
    view: 'more',
    order: 13,
    icon: icons.settingsStableVolume,
  },
  {
    key: 'player.settingsAmbientItem',
    view: 'more',
    order: 14,
    icon: icons.settingsAmbient,
  },
]
