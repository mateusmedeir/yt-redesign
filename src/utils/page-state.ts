/** State shared by the router, the sidebar and the subscriptions feature. */
export const pageState: {
  /** Last URL handled by the router. `null` forces the page to be handled again. */
  url: string | null
  lastSelectedCollection: string | null
  selectedCollection: string | null
} = {
  url: null,
  lastSelectedCollection: null,
  selectedCollection: null,
}

export function notifyRouteRefresh(): void {
  pageState.url = null
  triggerObserver()
}

/** Mutates the body so that the router observer runs again. */
export function triggerObserver(): void {
  const existingTrigger = document.querySelector('#trigger-observer')
  if (existingTrigger) {
    document.body.removeChild(existingTrigger)
  } else {
    const trigger = document.createElement('div')
    trigger.id = 'trigger-observer'
    document.body.appendChild(trigger)
  }
}
