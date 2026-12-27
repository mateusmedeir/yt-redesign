import en from './locales/en.json'
import pt from './locales/pt.json'

export type MessageKey = keyof typeof en

const CATALOG = new Map<string, Partial<Record<MessageKey, string>>>([
  ['en', en],
  ['pt', pt],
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

export function translate(
  key: MessageKey,
  pageLanguage = document.documentElement.lang,
): string {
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
