import { logger } from '../utils/logger'
import { createLazyItem } from './item'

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

const sidebarItem = createLazyItem<SidebarCollapsibles>(KEY, {
  version: 1,
  fallback: { ...FALLBACK },
})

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
