import { afterEach, beforeEach, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

beforeEach(() => {
  fakeBrowser.reset()

  // Files in the `node` environment have no DOM.
  if (typeof window === 'undefined') return

  document.head.innerHTML = ''
  document.body.innerHTML = ''
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})
