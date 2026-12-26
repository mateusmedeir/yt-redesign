import { describe, expect, it, vi } from 'vitest'

import {
  hasAddedNodes,
  observeAncestors,
  observeMutations,
  observeUntil,
} from '../../src/utils/observe'
import { WAIT } from '../wait'

function appendDiv(parent: Element): HTMLElement {
  const child = document.createElement('div')
  parent.append(child)
  return child
}

function nestedDivs() {
  const outside = appendDiv(document.body)
  const stopAt = appendDiv(outside)
  const middle = appendDiv(stopAt)
  const node = appendDiv(middle)
  return { outside, stopAt, middle, node }
}

async function flushMutations() {
  await new Promise<void>((resolve) => {
    const sentinel = new MutationObserver(() => {
      sentinel.disconnect()
      resolve()
    })
    sentinel.observe(document.body, { attributes: true })
    document.body.toggleAttribute('data-flush')
  })
  document.body.removeAttribute('data-flush')
}

function watchChildren(host: Element) {
  return (observer: MutationObserver) =>
    observer.observe(host, { childList: true })
}

describe('hasAddedNodes', () => {
  it('is true only when some record added a node', async () => {
    const host = appendDiv(document.body)
    const seen: MutationRecord[][] = []
    const observer = new MutationObserver((records) => seen.push(records))
    observer.observe(host, { childList: true })

    const child = appendDiv(host)
    await vi.waitFor(() => expect(seen).toHaveLength(1), WAIT)
    child.remove()
    await vi.waitFor(() => expect(seen).toHaveLength(2), WAIT)
    observer.disconnect()

    expect(seen.map(hasAddedNodes)).toEqual([true, false])
    expect(hasAddedNodes([])).toBe(false)
  })
})

describe('observeMutations', () => {
  it('calls back on mutations of the target', async () => {
    const host = appendDiv(document.body)
    const onMutation = vi.fn()

    observeMutations(
      host,
      { childList: true },
      onMutation,
      new AbortController().signal,
    )
    appendDiv(host)

    await vi.waitFor(() => expect(onMutation).toHaveBeenCalledTimes(1), WAIT)
  })

  it('stops calling back once the signal aborts', async () => {
    const host = appendDiv(document.body)
    const controller = new AbortController()
    const onMutation = vi.fn()
    observeMutations(host, { childList: true }, onMutation, controller.signal)

    controller.abort()
    appendDiv(host)
    await flushMutations()

    expect(onMutation).not.toHaveBeenCalled()
  })

  it('does not observe when the signal is already aborted', async () => {
    const host = appendDiv(document.body)
    const controller = new AbortController()
    controller.abort()
    const onMutation = vi.fn()

    observeMutations(host, { childList: true }, onMutation, controller.signal)
    appendDiv(host)
    await flushMutations()

    expect(onMutation).not.toHaveBeenCalled()
  })
})

describe('observeAncestors', () => {
  it('watches each ancestor up to and including the stop element, shallowly', async () => {
    const { outside, stopAt, middle, node } = nestedDivs()
    const seen: Node[] = []
    const observer = new MutationObserver((records) =>
      records.forEach((record) => seen.push(record.target)),
    )

    observeAncestors(observer, node, stopAt)
    appendDiv(node)
    appendDiv(middle)
    appendDiv(stopAt)
    appendDiv(outside)
    await vi.waitFor(() => expect(seen).toContain(stopAt), WAIT)
    await flushMutations()
    observer.disconnect()

    expect(seen).toEqual([middle, stopAt])
  })

  it('walks up to the root when the stop element is not an ancestor', async () => {
    const { outside, node } = nestedDivs()
    let seenOutside = false
    const observer = new MutationObserver(() => {
      seenOutside = true
    })

    observeAncestors(observer, node, document.createElement('div'))
    appendDiv(outside)
    await vi.waitFor(() => expect(seenOutside).toBe(true), WAIT)
    observer.disconnect()
  })
})

describe('observeUntil', () => {
  it('keeps checking until the check passes, then stops observing', async () => {
    const host = appendDiv(document.body)
    let ready = false
    const check = vi.fn(() => ready)
    observeUntil(watchChildren(host), check, new AbortController().signal)

    appendDiv(host)
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(1), WAIT)
    ready = true
    appendDiv(host)
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(2), WAIT)
    appendDiv(host)
    await flushMutations()

    expect(check).toHaveBeenCalledTimes(2)
  })

  it('hands the mutation records to the check', async () => {
    const host = appendDiv(document.body)
    const targets: Node[] = []
    observeUntil(
      watchChildren(host),
      (records) => {
        records.forEach((record) => targets.push(record.target))
        return true
      },
      new AbortController().signal,
    )

    appendDiv(host)
    await vi.waitFor(() => expect(targets).toEqual([host]), WAIT)
  })

  it('stops observing on abort', async () => {
    const host = appendDiv(document.body)
    const controller = new AbortController()
    const check = vi.fn(() => false)
    observeUntil(watchChildren(host), check, controller.signal)

    controller.abort()
    appendDiv(host)
    await flushMutations()

    expect(check).not.toHaveBeenCalled()
  })

  it('does not observe with a signal that is already aborted', async () => {
    const host = appendDiv(document.body)
    const check = vi.fn(() => false)
    observeUntil(watchChildren(host), check, AbortSignal.abort())

    appendDiv(host)
    await flushMutations()

    expect(check).not.toHaveBeenCalled()
  })

  it('returns a function that stops it early', async () => {
    const host = appendDiv(document.body)
    const check = vi.fn(() => false)
    const stop = observeUntil(
      watchChildren(host),
      check,
      new AbortController().signal,
    )

    stop()
    appendDiv(host)
    await flushMutations()

    expect(check).not.toHaveBeenCalled()
  })

  it('can watch several targets with their own options', async () => {
    const first = appendDiv(document.body)
    const second = appendDiv(document.body)
    const controller = new AbortController()
    const targets: Node[] = []
    observeUntil(
      (observer) => {
        observer.observe(first, { childList: true })
        observer.observe(second, { attributes: true })
      },
      (records) => {
        records.forEach((record) => targets.push(record.target))
        return false
      },
      controller.signal,
    )

    appendDiv(first)
    second.setAttribute('data-x', '')
    await vi.waitFor(() => expect(targets).toEqual([first, second]), WAIT)
    controller.abort()
  })
})
