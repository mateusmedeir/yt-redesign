// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { stripBidiMarks } from '../../src/utils/text'

describe('stripBidiMarks', () => {
  it.each([
    ['arabic letter mark', '\u061c'],
    ['left-to-right mark', '\u200e'],
    ['right-to-left mark', '\u200f'],
    ['embedding and override marks', '\u202a\u202b\u202c\u202d\u202e'],
    ['isolate marks', '\u2066\u2067\u2068\u2069'],
  ])('removes the %s', (_name, marks) => {
    expect(stripBidiMarks(`${marks}Name${marks}`)).toBe('Name')
  })

  it('leaves other text untouched', () => {
    expect(stripBidiMarks('Tom & Jerry مرحبا')).toBe('Tom & Jerry مرحبا')
  })
})
