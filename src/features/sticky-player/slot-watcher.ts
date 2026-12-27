import { setHook } from '../../utils/hooks'
import { PROBE, q } from '../../youtube/selectors'

const SLOT = 'data-ytr-sticky-slot'
const MASTHEAD_HEIGHT = 56

interface WatchSlotOptions {
  element: HTMLElement
  signal: AbortSignal
  onScroll: (scrolledPast: number) => void
}

// The pinned player stays put, so a stand-in at its original top tells the scroll position.
export function watchSlot({ element, signal, onScroll }: WatchSlotOptions): void {
  const slot = document.createElement('div')
  setHook(slot, SLOT)
  slot.setAttribute('aria-hidden', 'true')
  element.before(slot)

  const masthead = q<HTMLElement>('header.masthead', document, PROBE)
  const top = masthead?.offsetHeight || MASTHEAD_HEIGHT
  let frame = 0
  const report = () => {
    frame = 0
    onScroll(Math.round(top - slot.getBoundingClientRect().top))
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(report)
  }
  window.addEventListener('scroll', schedule, { signal, passive: true })
  window.addEventListener('resize', schedule, { signal })
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame)
      slot.remove()
    },
    { once: true },
  )
  report()
}
