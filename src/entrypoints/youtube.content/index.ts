import { defineContentScript } from '#imports'

// The import order is the cascade order of the stylesheets. Keep it.
import '../../global.css'
import '../../features/sidebar/style.css'
import '../../features/sidebar/endpoint.css'
import '../../features/sidebar/mini-guide.css'
import '../../components/button/style.css'
import '../../components/collapsible-button/style.css'
import '../../components/flyout/style.css'
import '../../features/sidebar/native-popup.css'
import '../../components/dialog/style.css'
import '../../components/form/style.css'
import '../../features/header/style.css'
import '../../components/mult-select/style.css'
import '../../components/select/style.css'
import '../../components/tabs/style.css'
import '../../features/channel/style.css'
import '../../features/subscriptions/style.css'
import '../../features/collections/style.css'
import '../../features/search-filters/style.css'
import '../../features/watch-tabs/style.css'
import '../../features/sticky-player/style.css'
import '../../features/player-settings-menu/style.css'
import '../../features/player-config/style.css'
import '../../features/watch-menu/style.css'
import '../../features/comments/style.css'

import { features } from '../../features/registry'
import { startRouter } from './router'

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  main(ctx) {
    const stopRouter = startRouter(features, ctx.signal)
    ctx.onInvalidated(stopRouter)
  },
})
