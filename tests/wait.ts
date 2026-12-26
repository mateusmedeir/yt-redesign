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
