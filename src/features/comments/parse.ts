const MENTIONS = /@\S+/gu
const BIDI_MARKS = /[\u061c\u200e\u200f\u2066-\u2069]/g

const NUMBER = String.raw`\p{Nd}+(?:[.,'’\u00a0\u202f\u066b\u066c]\p{Nd}+)*`
const SPACED_OR_ATTACHED_WORD_MAGNITUDE = String.raw`(?:mil|mi|mln|mio\.?|mrd\.?|tsd\.?|tys\.?|tis\.?|тыс\.?|млн\.?|млрд\.?|rb|jt|lakh|crore|[kmb])(?![\p{L}\p{M}])`
const UNSPACED_SCRIPT_MAGNITUDE = '[万萬亿億천만억]'

const REPLY_COUNT = new RegExp(
  String.raw`${NUMBER}(?:\s?(?:${SPACED_OR_ATTACHED_WORD_MAGNITUDE}|${UNSPACED_SCRIPT_MAGNITUDE}))?`,
  'iu',
)

export function parseReplyCount(
  text: string | null | undefined,
): string | null {
  if (!text) return null

  const label = text.replace(BIDI_MARKS, '').replace(MENTIONS, ' ')
  return label.match(REPLY_COUNT)?.[0] ?? null
}
