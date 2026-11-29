import { collectionsState } from '../collections/state'

let channelToCollectionsMap: Record<string, string[]> = {}

export function collectionsOfChannel(channelName: string): string[] {
  return channelToCollectionsMap[channelName] || []
}

const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g
const ONE_WORD_CONJUNCTION = /^\S+ ?$/u

function normalizeBylineText(text: string): string {
  return text.replace(BIDI_MARKS, '').replace(/\s+/g, ' ').trim()
}

function isNamePrecededByOneWord(bylineText: string, channelName: string): boolean {
  if (!bylineText.endsWith(channelName)) return false
  const prefix = bylineText.slice(0, -channelName.length)
  return ONE_WORD_CONJUNCTION.test(prefix)
}

export function collectionsOfCollaborator(bylineText: string): string[] {
  const text = normalizeBylineText(bylineText)
  const exactMatch = collectionsOfChannel(text)
  if (exactMatch.length) return exactMatch

  return Object.keys(channelToCollectionsMap)
    .filter((channelName) => isNamePrecededByOneWord(text, channelName))
    .flatMap(collectionsOfChannel)
}

export function loadChannelToCollectionsMap(): void {
  channelToCollectionsMap = {}

  const { collections } = collectionsState
  if (!collections) return

  for (const [collectionName, channels] of Object.entries(collections)) {
    for (const channelName in channels) {
      ;(channelToCollectionsMap[channelName] ||= []).push(collectionName)
    }
  }
}
