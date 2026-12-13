import { PROBE, q } from '../../youtube/selectors'

const SLOT = 'data-ytr-sticky-slot'
const MASTHEAD_HEIGHT = 56

interface SlotWatcher {
  element: HTMLElement
  signal: AbortSignal
  onAway: () => void
  onReturn: () => void
}

// The pinned player stays put, so a stand-in at its original top tells the scroll position.
export function watchSlot(watcher: SlotWatcher): void {
  const { element, signal, onAway, onReturn } = watcher
  const slot = document.createElement('div')
  slot.setAttribute(SLOT, '')
  slot.setAttribute('aria-hidden', 'true')
  element.before(slot)

  const masthead = q<HTMLElement>('header.masthead', document, PROBE)
  const top = masthead?.offsetHeight || MASTHEAD_HEIGHT
  const intersection = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]!
      if (!entry.isIntersecting && entry.boundingClientRect.top < top) onAway()
      else onReturn()
    },
    { rootMargin: `-${top}px 0px 0px 0px` },
  )
  intersection.observe(slot)

  signal.addEventListener(
    'abort',
    () => {
      intersection.disconnect()
      slot.remove()
    },
    { once: true },
  )
}
