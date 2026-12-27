import { stripBidiMarks } from '../../utils/text'
import { collectionsState } from '../collections/state'

let channelToCollectionsMap: Record<string, string[]> = {}

const SPACED_ONE_WORD_CONJUNCTION = /^\S+ $/u
const UNSPACED_CJK_CONJUNCTION = /^[と和与與]$/u

function normalizeChannelName(name: string): string {
  return stripBidiMarks(name).replace(/\s+/g, ' ').trim()
}

export function getCollectionsOfChannel(channelName: string): string[] {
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

export function getCollectionsOfCollaborator(bylineText: string): string[] {
  const text = normalizeChannelName(bylineText)
  const exactMatch = getCollectionsOfChannel(text)
  if (exactMatch.length) return exactMatch

  return Object.keys(channelToCollectionsMap)
    .filter((channelName) => isNamePrecededByConjunction(text, channelName))
    .flatMap(getCollectionsOfChannel)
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
