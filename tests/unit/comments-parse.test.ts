// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { parseReplyCount } from '../../src/features/comments/parse'

describe('parseReplyCount', () => {
  it.each([
    ['12 replies', '12'],
    ['1 reply', '1'],
    ['\n  985 replies\n  ', '985'],
    ['Ver 12 respostas', '12'],
    ['1,234 replies', '1,234'],
    ['1\u202f234 réponses', '1\u202f234'],
    ['1.2K replies', '1.2K'],
    ['1,5 mil respostas', '1,5 mil'],
    ['1,5\u00a0mil respuestas', '1,5\u00a0mil'],
    ['1,2 M de respuestas', '1,2 M'],
    ['1,2 Mio. Antworten', '1,2 Mio.'],
    ['1,2 тыс. ответов', '1,2 тыс.'],
    ['3 件の返信', '3'],
    ['返信 1.2万 件', '1.2万'],
    ['查看12条回复', '12'],
    ['답글 1.5천개', '1.5천'],
    ['١٢ ردًا', '١٢'],
    ['\u200f12\u200f תגובות', '12'],
  ])('reads the count of %j as %j', (label, count) => {
    expect(parseReplyCount(label)).toBe(count)
  })

  it.each([
    ['3 messages', '3'],
    ['2 komentarze', '2'],
    ['4 bình luận', '4'],
  ])(
    'does not take the first letters of a word in %j as a magnitude',
    (label, count) => {
      expect(parseReplyCount(label)).toBe(count)
    },
  )

  it('ignores digits inside a mentioned handle', () => {
    expect(parseReplyCount('@user123 · 5 replies')).toBe('5')
  })

  it.each([[null], [undefined], [''], ['Ver respostas'], ['@user123 replied']])(
    'returns null for %j, which has no reply count',
    (label) => {
      expect(parseReplyCount(label)).toBeNull()
    },
  )
})
