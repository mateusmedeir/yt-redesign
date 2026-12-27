import { describe, expect, it, vi } from 'vitest'

import { createCollapsibleButton } from '../../src/components/collapsible-button'
import {
  countRouteRefreshes,
  flushRouteRefreshes,
} from '../navigation'
import { WAIT } from '../wait'

describe('collapsible button', () => {
  it('refreshes the route exactly once when YouTube navigates without a native link', async () => {
    const app = document.createElement('ytd-app')
    document.body.append(app)
    let started = 0
    app.addEventListener('yt-navigate', () => {
      started++
      window.dispatchEvent(new Event('yt-navigate-start'))
    })
    const refreshes = countRouteRefreshes()
    const button = createCollapsibleButton({
      title: 'Subscriptions',
      endpoint: '/feed/subscriptions',
    })
    document.body.append(button)

    button.click()
    await vi.waitFor(() => expect(started).toBe(1), WAIT)
    for (let turn = 0; turn < 3; turn++) await flushRouteRefreshes()

    expect(refreshes()).toBe(1)
  })
})
