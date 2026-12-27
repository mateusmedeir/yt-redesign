import { afterEach, beforeEach, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { pageState } from '../src/utils/page-state'

beforeEach(() => {
  fakeBrowser.reset()
  pageState.url = null
  pageState.lastSelectedCollection = null
  pageState.selectedCollection = null

  // Files in the `node` environment have no DOM.
  if (typeof window === 'undefined') return

  history.replaceState({}, '', '/')
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('lang')
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})
