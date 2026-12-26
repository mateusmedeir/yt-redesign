// @vitest-environment node
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const RULE = 'ytr/no-inline-youtube-selector'

const FORBIDDEN = [
  "document.querySelector('#foo')",
  "document.querySelectorAll('ytd-foo')",
  "document['querySelector']('#foo')",
  "document.getElementById('secondary-inner')",
  "document.getElementById('ytr-own')",
  "document.getElementsByClassName('ytp-live')",
  "document.getElementsByTagName('video')",
  "el.closest('.yt-foo')",
  "el.matches('ytd-comment-thread-renderer')",
  "el?.querySelector('.foo')",
  "el.querySelector('p')",
  "el.querySelector('input')",
  "el.closest('input, textarea')",
  "el.matches('input, .foo')",
  "el.querySelector('.ytr-own, ytd-foo')",
  "el.querySelector('.yt-results-filters-other')",
  'declare const selector: string; el.querySelector(selector)',
  'declare const id: string; el.querySelector(`#${id}`)',
  'declare const hook: string; el.querySelector(`[${hook}]`)',
  "const HOOK = 'data-other'; el.querySelector(`[${HOOK}]`)",
  "const SELECTOR = 'ytd-foo'; el.querySelector(SELECTOR)",
  "let selector = '.ytr-own'; el.querySelector(selector)",
  "el.querySelector('.ytr-own ytd-foo')",
  "el.querySelector('.yt-watch-comment #toolbar')",
  "el.querySelector('.yt-watch-commentary')",
  'declare const sel: string; el.querySelector(`.ytr-x ${sel}`)',
  'declare const sel: string; el.querySelector(`.ytr-x[value=${sel}]`)',
  "el.querySelector('[data-ytr-hook] + input')",
  "el.querySelector('[data-ytr-hook]>#toolbar')",
  "el.querySelector('.ytr-own .foo')",
  "el.querySelector('.ytr-own:has(ytd-foo)')",
  "el.querySelector('.ytr-own:not(#secondary)')",
  "el.querySelector('.ytr-own:is(.ytr-other, .foo)')",
  "el.querySelector(':scope > input')",
  "el.querySelector('.ytr-own:nth-child(n):has(ytd-foo)')",
  "el.querySelector('.ytr-own:nth-child(1 of ytd-foo)')",
  'el.querySelector(\'.ytr-own [id="secondary"]\')',
  'el.querySelector(\'.yt-watch-comment [id="toolbar"]\')',
  'el.querySelector(\'[class~="ytd-foo"]\')',
  'document[`querySelector`](\'#foo\')',
  "document.getElementsByName('search_query')",
  "document.getElementsByTagNameNS('*', 'ytd-browse')",
  "const SELECTOR = 'ytd-foo' as const; el.querySelector(SELECTOR)",
]

const ALLOWED = [
  "el.querySelector('.ytr-own')",
  "el.querySelector('#ytr-own')",
  "el.querySelector('[data-ytr-hook]')",
  "el.querySelectorAll('a.ytr-endpoint')",
  'declare const tab: string; el.querySelector(`.ytr-tabs input[value="${tab}"]`)',
  "const HOOKS = { icon: 'data-ytr-icon' } as const; el.querySelector(`[${HOOKS.icon}]`)",
  "const BUTTON = 'data-ytr-button'; el.querySelectorAll(`[${BUTTON}]`)",
  "el.matches('input, textarea, select')",
  "el.querySelector('.yt-collections__content')",
  "el.querySelector('.yt-collection__header-manage button')",
  "el.closest('.yt-watch-comment__expander')?.closest('.yt-watch-comment')",
  "el.querySelectorAll('.yt-watch-tabs__option input')",
  "el.querySelector('.yt-results-filters')",
  "el.querySelector('.secondary__tabs')",
  "el.querySelector('.ytr-tabs > input:checked:not(.ytr-off)')",
  "el.querySelector(':scope > .ytr-own')",
  "el.querySelector('.ytr-own:not(.ytr-a):not(.ytr-b)')",
  "el.querySelector('.ytr-own:nth-child(2n+1)')",
  "const HOOK = 'data-ytr-a' as const; el.querySelector(`[${HOOK}]`)",
  "const HOOKS = { a: 'data-ytr-a' } satisfies object; el.querySelector(`[${HOOKS.a}]`)",
  "q('comments.section'); qAll('comments.thread', el); matches('comments.thread', el)",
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

describe('inline YouTube selector gate (ESLint)', () => {
  it('reports every inline YouTube query in src/features/', async () => {
    expect(
      await snippetsWhere(FORBIDDEN, 'src/features/a.ts', false),
    ).toEqual([])
  })

  it.each(['src/entrypoints/a.ts', 'src/features/a.js'])(
    'applies to %s',
    async (filePath) => {
      const query = "document.querySelector('#foo')"

      expect(await snippetsWhere([query], filePath, false)).toEqual([])
    },
  )

  it('accepts own elements, legacy own classes and map helpers', async () => {
    expect(await snippetsWhere(ALLOWED, 'src/features/a.ts', true)).toEqual([])
  })

  it.each([
    'src/youtube/selectors.ts',
    'src/components/a.ts',
    'src/utils/a.ts',
  ])('leaves %s alone', async (filePath) => {
    expect(await snippetsWhere(FORBIDDEN, filePath, true)).toEqual([])
  })

  it('cannot be silenced by an inline comment', async () => {
    const code = "// eslint-disable-next-line\ndocument.querySelector('#foo')"

    expect(await reportedLines(code, 'src/features/a.ts')).toEqual(new Set([2]))
  })
})
