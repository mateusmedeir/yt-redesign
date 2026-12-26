// @vitest-environment node
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const RULE = 'ytr/no-raw-dom-query'

const BANNED = [
  "document.querySelector('#foo')",
  "el.querySelectorAll('.ytr-own')",
  "el.closest('.yt-foo')",
  "el.matches('input')",
  "document.getElementById('secondary-inner')",
  "document.getElementsByClassName('ytp-live')",
  "document.getElementsByTagName('video')",
  "document.getElementsByTagNameNS('*', 'ytd-browse')",
  "document.getElementsByName('search_query')",
  "el?.querySelector('.foo')",
  "document['querySelector']('#foo')",
  "document[`querySelector`]('#foo')",
  'declare const selector: string; el.querySelector(selector)',
]

const ALLOWED = [
  "q('comments.section'); qAll('comments.thread', el); matches('comments.thread', el)",
  "queryOwn('ytr-own', el); queryOwnAll('ytr-own', el); findClosestOwn(el, 'ytr-own')",
  "queryHook('data-ytr-hook', el); queryHookAll('data-ytr-hook'); findClosestHook(el, 'data-ytr-hook')",
  "el.matchesAll('x'); el.queryAll('x')",
  "const matches = 1; matches + 1",
]

const eslint = new ESLint({ ruleFilter: ({ ruleId }) => ruleId === RULE })

async function reportedLines(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  const messages = result!.messages

  expect(messages.filter((message) => message.fatal)).toEqual([])

  return new Set(
    messages
      .filter((message) => message.ruleId === RULE)
      .map((message) => message.line),
  )
}

async function snippetsWhere(
  snippets: string[],
  filePath: string,
  reported: boolean,
) {
  const blocks = snippets.map((snippet) => `{ ${snippet} }`).join('\n')
  const lines = await reportedLines(blocks, filePath)

  return snippets.filter((_, index) => lines.has(index + 1) === reported)
}

describe('raw DOM query gate (ESLint)', () => {
  it.each([
    'src/features/a.ts',
    'src/features/sidebar/a.ts',
    'src/entrypoints/a.ts',
    'src/entrypoints/youtube.content/a.ts',
  ])('reports every raw DOM query in %s', async (filePath) => {
    expect(await snippetsWhere(BANNED, filePath, false)).toEqual([])
  })

  it('applies to JavaScript files too', async () => {
    const query = "document.querySelector('#foo')"

    expect(await snippetsWhere([query], 'src/features/a.js', false)).toEqual([])
  })

  it('accepts the map, own-node and hook helpers', async () => {
    expect(await snippetsWhere(ALLOWED, 'src/features/a.ts', true)).toEqual([])
  })

  it.each([
    'src/youtube/selectors.ts',
    'src/utils/dom.ts',
    'src/utils/hooks.ts',
    'src/components/a.ts',
  ])('leaves %s alone', async (filePath) => {
    expect(await snippetsWhere(BANNED, filePath, true)).toEqual([])
  })

  it('cannot be silenced by an inline comment', async () => {
    const code = "// eslint-disable-next-line\ndocument.querySelector('#foo')"

    expect(await reportedLines(code, 'src/features/a.ts')).toEqual(new Set([2]))
  })
})
