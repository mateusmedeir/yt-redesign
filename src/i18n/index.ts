import cs from './locales/cs.json'
import de from './locales/de.json'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import it from './locales/it.json'
import ko from './locales/ko.json'
import nl from './locales/nl.json'
import pl from './locales/pl.json'
import pt from './locales/pt.json'
import ru from './locales/ru.json'
import th from './locales/th.json'
import tr from './locales/tr.json'
import vi from './locales/vi.json'
import zhCN from './locales/zh-CN.json'
import zhTW from './locales/zh-TW.json'

export type MessageKey = keyof typeof en

const CATALOG = new Map<string, Partial<Record<MessageKey, string>>>([
  ['en', en],
  ['pt', pt],
  ['zh-cn', zhCN],
  ['zh-tw', zhTW],
  ['cs', cs],
  ['nl', nl],
  ['fr', fr],
  ['de', de],
  ['it', it],
  ['pl', pl],
  ['ru', ru],
  ['es', es],
  ['th', th],
  ['tr', tr],
  ['ko', ko],
  ['vi', vi],
])

const TRADITIONAL_CHINESE_PARTS = new Set(['hant', 'tw', 'hk', 'mo'])

function candidateTags(parts: string[]): string[] {
  if (parts[0] === 'zh') {
    const isTraditional =
      !parts.includes('hans') && parts.some((part) => TRADITIONAL_CHINESE_PARTS.has(part))
    return [isTraditional ? 'zh-tw' : 'zh-cn']
  }
  return [parts.join('-'), parts[0]!]
}

function lookup(key: MessageKey, pageLanguage: string): string {
  const parts = pageLanguage
    .trim()
    .replaceAll('_', '-')
    .toLowerCase()
    .split('-')
    .filter(Boolean)
  for (const tag of parts.length > 0 ? candidateTags(parts) : []) {
    const message = CATALOG.get(tag)?.[key]
    if (message) return message
  }
  return en[key]
}

export function translateNodes<T extends Node | string | number>(
  key: MessageKey,
  slots: Record<string, T>,
  pageLanguage = document.documentElement.lang,
): (string | T)[] {
  return lookup(key, pageLanguage)
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1]
      return name !== undefined && Object.hasOwn(slots, name)
        ? slots[name]!
        : part
    })
}

export function translate(
  key: MessageKey,
  params: Record<string, string | number> = {},
  pageLanguage = document.documentElement.lang,
): string {
  return translateNodes(key, params, pageLanguage).join('')
}
