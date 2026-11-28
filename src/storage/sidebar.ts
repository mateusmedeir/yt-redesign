import { storage } from 'wxt/utils/storage'

import { logger } from '../utils/logger'

/** Last open/closed state of each sidebar collapsible (`true` = open). */
export interface SidebarCollapsibles {
  explore: boolean
  collections: boolean
  subscriptions: boolean
}

export type SidebarCollapsibleName = keyof SidebarCollapsibles

const KEY = 'local:sidebarCollapsibles'

const FALLBACK: Readonly<SidebarCollapsibles> = {
  explore: false,
  collections: false,
  subscriptions: false,
}

function defineSidebarItem() {
  return storage.defineItem<SidebarCollapsibles>(KEY, {
    version: 1,
    fallback: { ...FALLBACK },
  })
}

let item: ReturnType<typeof defineSidebarItem> | undefined

/**
 * `defineItem` reads storage on its own, and nobody can catch that read. So the
 * item is defined on first use, after a read of ours has worked.
 */
async function sidebarItem() {
  if (!item) await storage.getItem(KEY)
  return (item ??= defineSidebarItem())
}

/** Never rejects: unreadable storage means everything closed. */
export async function readSidebarCollapsibles(): Promise<SidebarCollapsibles> {
  try {
    const stored = await (await sidebarItem()).getValue()
    return { ...FALLBACK, ...stored }
  } catch (error) {
    logger.warn('sidebar: stored state is unreadable', error)
    return { ...FALLBACK }
  }
}

/** Never rejects: a failed write only loses the remembered state. */
export async function writeSidebarCollapsibles(
  value: SidebarCollapsibles,
): Promise<void> {
  try {
    await (await sidebarItem()).setValue(value)
  } catch (error) {
    logger.warn('sidebar: state not saved', error)
  }
}
