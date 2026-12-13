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
  "q('comments.section'); qAll('comments.thread', el); matches('comments.thread', el)",
]

const eslint = new ESLint()

async function isReported(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  const messages = result!.messages

  expect(
    messages.filter((message) => message.fatal),
    code,
  ).toEqual([])

  return messages.some((message) => message.ruleId === RULE)
}

const snippetsWhere = async (
  snippets: string[],
  filePath: string,
  reported: boolean,
) => {
  const found: string[] = []
  for (const code of snippets) {
    if ((await isReported(code, filePath)) === reported) found.push(code)
  }
  return found
}

describe('inline YouTube selector gate (ESLint)', () => {
  it.each(['src/features/a.ts', 'src/entrypoints/a.ts'])(
    'reports every inline YouTube query in %s',
    async (filePath) => {
      expect(await snippetsWhere(FORBIDDEN, filePath, false)).toEqual([])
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
    expect(
      await isReported(
        "// eslint-disable-next-line\ndocument.querySelector('#foo')",
        'src/features/a.ts',
      ),
    ).toBe(true)
  })
})
