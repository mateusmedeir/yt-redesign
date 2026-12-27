import { type HookAttribute, setHook } from '../../utils/hooks'
import { observeMutations } from '../../utils/observe'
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

  observeMutations(
    drawer,
    {
      attributes: true,
      attributeFilter: ['opened', 'persistent', 'mini-guide-transition'],
    },
    sync,
    signal,
  )
  signal.addEventListener(
    'abort',
    () => drawer.removeAttribute(COLLAPSED_HOOK),
    { once: true },
  )
  sync()
}
