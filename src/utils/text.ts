const BIDI_MARKS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g

export function stripBidiMarks(text: string): string {
  return text.replace(BIDI_MARKS, '')
}
