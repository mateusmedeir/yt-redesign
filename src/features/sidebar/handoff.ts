import { writeCollectionsPageHandoff } from '../../storage/handoff'
import { pageState, triggerObserver } from '../../utils/page-state'
import { findNativeLink } from './endpoint'

export async function openCollectionsTab(): Promise<void> {
  await writeCollectionsPageHandoff()
  // Before a full page load, re-running the router would let this page take the handoff.
  if (!findNativeLink('/feed/channels')) return
  pageState.url = null
  triggerObserver()
}
