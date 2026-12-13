const SLOT = 'data-ytr-sticky-slot'
const AWAY_RATIO = 0.1
const RETURN_RATIO = 0.9

interface SlotWatcher {
  element: HTMLElement
  signal: AbortSignal
  measure: () => number
  onAway: () => void
  onReturn: () => void
}

function reachableReturnRatio(slot: Element, height: number): number {
  const top = slot.getBoundingClientRect().top + window.scrollY
  const reachable = Math.min(1, (window.innerHeight - top) / height)
  return Math.max(AWAY_RATIO * 2, RETURN_RATIO * reachable)
}

// The sticky styles move or resize the element itself, so a stand-in keeps its original box.
export function watchSlot(watcher: SlotWatcher): void {
  const { element, signal, measure, onAway, onReturn } = watcher
  const slot = document.createElement('div')
  slot.setAttribute(SLOT, '')
  slot.setAttribute('aria-hidden', 'true')
  element.before(slot)

  let intersection: IntersectionObserver | null = null
  let observed = ''

  function refresh(): void {
    const height = measure()
    slot.style.height = `${height}px`
    slot.style.marginBottom = `-${height}px`
    const returnRatio = height > 0 ? reachableReturnRatio(slot, height) : 0
    const next = `${height}:${returnRatio}`
    if (next === observed) return
    observed = next
    intersection?.disconnect()
    intersection = null
    if (height === 0) return

    intersection = new IntersectionObserver(
      (entries) => {
        const ratio = entries[entries.length - 1]!.intersectionRatio
        if (ratio < AWAY_RATIO) onAway()
        else if (ratio >= returnRatio) onReturn()
      },
      { root: null, threshold: [AWAY_RATIO, returnRatio] },
    )
    intersection.observe(slot)
  }

  const resize = new ResizeObserver(refresh)
  resize.observe(element)
  window.addEventListener('resize', refresh, { signal })
  signal.addEventListener(
    'abort',
    () => {
      resize.disconnect()
      intersection?.disconnect()
      slot.remove()
    },
    { once: true },
  )
  refresh()
}
