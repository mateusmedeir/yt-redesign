import { type HookAttribute, setHook } from '../../utils/hooks'
import { matches } from '../../youtube/selectors'

const COLLAPSED_HOOK = 'data-ytr-guide-collapsed' as const satisfies HookAttribute

export function watchGuideCollapse(
  drawer: Element,
  signal: AbortSignal,
): void {
  const sync = () => {
    const collapsed =
      matches('aside.drawerPersistent', drawer) &&
      (matches('aside.drawerCollapsing', drawer) ||
        !matches('aside.drawerExpanded', drawer))
    if (collapsed) setHook(drawer, COLLAPSED_HOOK)
    else drawer.removeAttribute(COLLAPSED_HOOK)
  }

  const observer = new MutationObserver(sync)
  observer.observe(drawer, {
    attributes: true,
    attributeFilter: ['opened', 'persistent', 'mini-guide-transition'],
  })
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      drawer.removeAttribute(COLLAPSED_HOOK)
    },
    { once: true },
  )
  sync()
}
