import { expect, vi } from 'vitest'

export const WAIT = { interval: 1 }

export async function afterMutations(
  target: Element,
  change: () => void,
  options: MutationObserverInit = {
    childList: true,
    subtree: true,
    characterData: true,
  },
): Promise<void> {
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(target, options)
  try {
    change()
    await vi.waitFor(() => expect(notified).toBe(true), WAIT)
  } finally {
    sentinel.disconnect()
  }
}

export async function flushMutations(): Promise<void> {
  await new Promise<void>((resolve) => {
    const sentinel = new MutationObserver(() => {
      sentinel.disconnect()
      resolve()
    })
    sentinel.observe(document.body, { attributes: true })
    document.body.toggleAttribute('data-flush')
  })
  document.body.removeAttribute('data-flush')
  await Promise.resolve()
}
