import { storage } from 'wxt/utils/storage'

import { logger } from '../utils/logger'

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

// `defineItem` makes its own uncatchable read: define it only after ours succeeded.
async function sidebarItem() {
  if (!item) await storage.getItem(KEY)
  return (item ??= defineSidebarItem())
}

export async function readSidebarCollapsibles(): Promise<SidebarCollapsibles> {
  try {
    const stored = await (await sidebarItem()).getValue()
    return { ...FALLBACK, ...stored }
  } catch (error) {
    logger.warn('sidebar: stored state is unreadable', error)
    return { ...FALLBACK }
  }
}

async function mergeIntoStoredState(
  name: SidebarCollapsibleName,
  open: boolean,
): Promise<void> {
  try {
    const stored = await sidebarItem()
    await stored.setValue({ ...(await stored.getValue()), [name]: open })
  } catch (error) {
    logger.warn('sidebar: state not saved', error)
  }
}

let lastWrite = Promise.resolve()

export function writeSidebarCollapsible(
  name: SidebarCollapsibleName,
  open: boolean,
): Promise<void> {
  lastWrite = lastWrite.then(() => mergeIntoStoredState(name, open))
  return lastWrite
}
