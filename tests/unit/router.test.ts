import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import type { Feature } from '../../src/features/types'
import { pageState, triggerObserver } from '../../src/utils/page-state'

// MutationObserver callbacks run asynchronously.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

async function mutate() {
  triggerObserver()
  await flush()
}

function visit(path: string) {
  const { happyDOM } = window as unknown as {
    happyDOM: { setURL(url: string): void }
  }
  happyDOM.setURL(`https://www.youtube.com${path}`)
}

describe('parity router', () => {
  let stop: () => void
  const controller = new AbortController()
  const ready = { first: true, second: true }
  const first = vi.fn(() => ready.first)
  const second = vi.fn(() => ready.second)
  const everywhere = vi.fn(() => true)
  const features: Feature[] = [
    { name: 'everywhere', routes: 'all', mount: everywhere },
    { name: 'first', routes: ['watch'], mount: first },
    { name: 'second', routes: ['watch'], mount: second },
  ]

  beforeEach(() => {
    document.body.innerHTML = '<div id="page-manager"></div>'
    pageState.url = null
    Object.assign(ready, { first: true, second: true })
    vi.clearAllMocks()
    stop = startRouter(features, controller.signal)
  })

  afterEach(() => stop())

  const renderWatch = () =>
    (document.querySelector('#page-manager')!.innerHTML =
      '<ytd-watch-flexy></ytd-watch-flexy>')

  it('waits for the page element before mounting', async () => {
    visit('/watch?v=a')
    await mutate()
    expect(first).not.toHaveBeenCalled()

    renderWatch()
    await flush()
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
  })

  it('retries every feature of the route until all of them succeed', async () => {
    ready.first = false
    visit('/watch?v=b')
    renderWatch()
    await flush()
    expect(second).toHaveBeenCalledOnce()
    expect(pageState.url).toBeNull()

    ready.first = true
    await mutate()
    expect(second).toHaveBeenCalledTimes(2)
    expect(pageState.url).toBe('https://www.youtube.com/watch?v=b')

    await mutate()
    expect(second).toHaveBeenCalledTimes(2)
  })

  it('runs global features on every mutation', async () => {
    visit('/')
    await mutate()
    await mutate()

    expect(everywhere).toHaveBeenCalledTimes(2)
  })

  it('stops observing when stopped', async () => {
    stop()
    await mutate()

    expect(everywhere).not.toHaveBeenCalled()
  })
})
