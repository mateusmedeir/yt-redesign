import { collectionsState } from '../collections/state'

let channelToCollectionsMap: Record<string, string[]> = {}

const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g
const SPACED_ONE_WORD_CONJUNCTION = /^\S+ $/u
const UNSPACED_CJK_CONJUNCTION = /^[と和与與]$/u

function normalizeChannelName(name: string): string {
  return name.replace(BIDI_MARKS, '').replace(/\s+/g, ' ').trim()
}

export function collectionsOfChannel(channelName: string): string[] {
  return channelToCollectionsMap[normalizeChannelName(channelName)] || []
}

function isNamePrecededByConjunction(
  bylineText: string,
  channelName: string,
): boolean {
  if (!bylineText.endsWith(channelName)) return false
  const prefix = bylineText.slice(0, -channelName.length)
  return (
    SPACED_ONE_WORD_CONJUNCTION.test(prefix) ||
    UNSPACED_CJK_CONJUNCTION.test(prefix)
  )
}

export function collectionsOfCollaborator(bylineText: string): string[] {
  const text = normalizeChannelName(bylineText)
  const exactMatch = collectionsOfChannel(text)
  if (exactMatch.length) return exactMatch

  return Object.keys(channelToCollectionsMap)
    .filter((channelName) => isNamePrecededByConjunction(text, channelName))
    .flatMap(collectionsOfChannel)
}

export function loadChannelToCollectionsMap(): void {
  channelToCollectionsMap = {}

  const { collections } = collectionsState
  if (!collections) return

  for (const [collectionName, channels] of Object.entries(collections)) {
    for (const channelName in channels) {
      ;(channelToCollectionsMap[normalizeChannelName(channelName)] ||= []).push(
        collectionName,
      )
    }
  }
}
