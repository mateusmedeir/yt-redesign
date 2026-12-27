// @vitest-environment node
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const DOM_QUERY = 'ytr/no-raw-dom-query'
const MUTATION_OBSERVER = 'ytr/no-raw-mutation-observer'
const YTR_HOOK = 'ytr/no-raw-ytr-hook'

const RAW_QUERIES = [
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

const QUERY_HELPERS = [
  "q('comments.section'); qAll('comments.thread', el); matches('comments.thread', el)",
  "queryOwn('ytr-own', el); queryOwnAll('ytr-own', el); findClosestOwn(el, 'ytr-own')",
  "queryHook('data-ytr-hook', el); queryHookAll('data-ytr-hook')",
  "el.matchesAll('x'); el.queryAll('x')",
  "const matches = 1; matches + 1",
]

const RAW_OBSERVERS = [
  'new MutationObserver(() => {})',
  'new window.MutationObserver(() => {})',
  'new globalThis.MutationObserver(() => {})',
  'new self.MutationObserver(() => {})',
  "new window['MutationObserver'](() => {})",
  'new window[`MutationObserver`](() => {})',
]

const NOT_OBSERVERS = [
  "observeMutations(el, { childList: true }, () => {}, signal)",
  'new IntersectionObserver(() => {})',
  'new ResizeObserver(() => {})',
  'new other.MutationObserver(() => {})',
  'const type: MutationObserver | null = null',
  'MutationObserver.prototype',
]

const RAW_HOOKS = [
  "el.setAttribute('data-ytr-a', '')",
  "el.removeAttribute('data-ytr-a')",
  "el.setAttribute(`data-ytr-a`, '')",
  "el?.setAttribute('data-ytr-a', '')",
  "el['setAttribute']('data-ytr-a', '')",
  "el.removeAttribute('data-ytr-a-b')",
  "el.toggleAttribute('data-ytr-a')",
  "el.toggleAttribute('data-ytr-a', true)",
  "el?.toggleAttribute(`data-ytr-a`)",
  "el.setAttributeNS(null, 'data-ytr-a', '')",
  "el.removeAttributeNS(null, 'data-ytr-a')",
  "const HOOK = 'data-ytr-a'; el.toggleAttribute(HOOK)",
  "const HOOK = 'data-ytr-a'; el.setAttributeNS(null, HOOK, '')",
  "const HOOK = 'data-ytr-a'; el.setAttribute(HOOK, '')",
  "const HOOK = 'data-ytr-a' as const; el.removeAttribute(HOOK)",
  "const HOOKS = { a: 'data-ytr-a' } as const; el.removeAttribute(HOOKS.a)",
  "const HOOKS = { a: 'data-ytr-a' } as const; el.setAttribute(HOOKS['a'], '')",
  "const HOOKS = { a: 'data-ytr-a' } satisfies Record<string, string>; el.setAttribute(HOOKS.a, '')",
  "const A = 'data-ytr-a'; const B = A; el.setAttribute(B, '')",
  'el.dataset.ytrA',
  "el.dataset['ytrA']",
  "el.dataset.ytrA = ''",
  "el.dataset['ytrA'] = ''",
  'delete el.dataset.ytrA',
  "el.dataset.ytr = ''",
]

const NOT_RAW_HOOKS = [
  "setHook(el, 'data-ytr-a'); removeHook(el, 'data-ytr-a'); removeHooksWithin(el, {})",
  "el.setAttribute('aria-hidden', 'true'); el.removeAttribute('hidden')",
  "el.setAttribute('data-keep', '')",
  "el.setAttribute('ytr-a', '')",
  "const name = 'x'; el.setAttribute(name, '')",
  "declare const dynamic: string; el.setAttribute(dynamic, '')",
  "let HOOK = 'data-ytr-a'; HOOK = 'x'; el.setAttribute(HOOK, '')",
  "el.getAttribute('data-ytr-a'); el.hasAttribute('data-ytr-a')",
  "el.dataset.name; el.dataset['label']; el.dataset.ytrelated",
  "other.ytrA; other.dataset.keep = ''",
  "el.setAttributes('data-ytr-a', '')",
  "el.toggleAttribute('hidden'); el.toggleAttribute(`open`, true)",
  "el.setAttributeNS('data-ytr-a', 'xlink:href', ''); el.removeAttributeNS('data-ytr-a', 'href')",
  "const key = 'a'; const HOOKS = { [key]: 'data-ytr-a' }; el.removeAttribute(HOOKS.key)",
]

const SILENCING_COMMENTS: [string, (rule: string) => string][] = [
  ['eslint-disable-next-line', () => '// eslint-disable-next-line'],
  ['a block eslint-disable', () => '/* eslint-disable */'],
  ['a block that turns the rule off', (rule) => `/* eslint ${rule}: 'off' */`],
]

const eslint = new ESLint({
  ruleFilter: ({ ruleId }) => ruleId.startsWith('ytr/'),
})

async function reportedLines(code: string, filePath: string, rule: string) {
  const [result] = await eslint.lintText(code, { filePath })
  const messages = result!.messages

  expect(messages.filter((message) => message.fatal)).toEqual([])

  return new Set(
    messages
      .filter((message) => message.ruleId === rule)
      .map((message) => message.line),
  )
}

async function snippetsWhere(
  snippets: string[],
  filePath: string,
  rule: string,
  reported: boolean,
) {
  const blocks = snippets.map((snippet) => `{ ${snippet} }`).join('\n')
  const lines = await reportedLines(blocks, filePath, rule)

  return snippets.filter((_, index) => lines.has(index + 1) === reported)
}

describe('raw DOM query gate (ESLint)', () => {
  it.each([
    'src/features/a.ts',
    'src/features/sidebar/a.ts',
    'src/entrypoints/a.ts',
    'src/entrypoints/youtube.content/a.ts',
  ])('reports every raw DOM query in %s', async (filePath) => {
    expect(
      await snippetsWhere(RAW_QUERIES, filePath, DOM_QUERY, false),
    ).toEqual([])
  })

  it('applies to JavaScript files too', async () => {
    const query = "document.querySelector('#foo')"

    expect(
      await snippetsWhere([query], 'src/features/a.js', DOM_QUERY, false),
    ).toEqual([])
  })

  it('accepts the map, own-node and hook helpers', async () => {
    expect(
      await snippetsWhere(QUERY_HELPERS, 'src/features/a.ts', DOM_QUERY, true),
    ).toEqual([])
  })

  it.each([
    'src/youtube/selectors.ts',
    'src/utils/dom.ts',
    'src/utils/hooks.ts',
    'src/components/a.ts',
  ])('leaves %s alone', async (filePath) => {
    expect(
      await snippetsWhere(RAW_QUERIES, filePath, DOM_QUERY, true),
    ).toEqual([])
  })

  it.each(SILENCING_COMMENTS)(
    'cannot be silenced by %s',
    async (_name, comment) => {
      const code = `${comment(DOM_QUERY)}\ndocument.querySelector('#foo')`

      expect(await reportedLines(code, 'src/features/a.ts', DOM_QUERY)).toEqual(
        new Set([2]),
      )
    },
  )
})

describe('raw MutationObserver gate (ESLint)', () => {
  it.each([
    'src/features/a.ts',
    'src/features/sidebar/a.ts',
    'src/components/a.ts',
    'src/utils/a.ts',
    'src/entrypoints/a.ts',
    'src/features/a.js',
  ])('reports every raw MutationObserver in %s', async (filePath) => {
    expect(
      await snippetsWhere(RAW_OBSERVERS, filePath, MUTATION_OBSERVER, false),
    ).toEqual([])
  })

  it.each([
    'tests/features/a.test.ts',
    'tests/components/a.test.ts',
    'tests/hooks.ts',
  ])('reports every raw MutationObserver in %s', async (filePath) => {
    expect(
      await snippetsWhere(RAW_OBSERVERS, filePath, MUTATION_OBSERVER, false),
    ).toEqual([])
  })

  it('accepts the observe helpers and other observers', async () => {
    expect(
      await snippetsWhere(
        NOT_OBSERVERS,
        'src/features/a.ts',
        MUTATION_OBSERVER,
        true,
      ),
    ).toEqual([])
  })

  it('points src/ to the observe helpers and tests/ to the wait helpers', async () => {
    const [source] = await eslint.lintText(RAW_OBSERVERS[0]!, {
      filePath: 'src/features/a.ts',
    })
    const [test] = await eslint.lintText(RAW_OBSERVERS[0]!, {
      filePath: 'tests/features/a.test.ts',
    })

    expect(source!.messages[0]!.message).toContain('src/utils/observe.ts')
    expect(test!.messages[0]!.message).toContain('tests/wait.ts')
  })

  it.each(['src/utils/observe.ts', 'tests/wait.ts'])(
    'leaves %s alone',
    async (filePath) => {
      expect(
        await snippetsWhere(RAW_OBSERVERS, filePath, MUTATION_OBSERVER, true),
      ).toEqual([])
    },
  )

  it.each([
    ['src/entrypoints/youtube.content/router.ts', 1],
    ['src/features/header/index.ts', 1],
    ['src/features/watch-menu/index.ts', 1],
    ['src/features/sidebar/native-popup.ts', 2],
    ['tests/unit/observe.test.ts', 3],
    ['tests/unit/dom.test.ts', 1],
  ])('allows %s exactly %i observer(s)', async (filePath, count) => {
    const observer = 'new MutationObserver(() => {})'
    const atCount = Array(count).fill(observer).join('\n')

    expect(await reportedLines(atCount, filePath, MUTATION_OBSERVER)).toEqual(
      new Set(),
    )
    expect(
      await reportedLines(
        `${atCount}\n${observer}`,
        filePath,
        MUTATION_OBSERVER,
      ),
    ).toEqual(new Set([count + 1]))
  })

  it.each(SILENCING_COMMENTS)(
    'cannot be silenced by %s',
    async (_name, comment) => {
      const code = `${comment(MUTATION_OBSERVER)}\nnew MutationObserver(() => {})`

      expect(
        await reportedLines(code, 'src/features/a.ts', MUTATION_OBSERVER),
      ).toEqual(new Set([2]))
      expect(
        await reportedLines(code, 'tests/features/a.test.ts', MUTATION_OBSERVER),
      ).toEqual(new Set([2]))
    },
  )
})

describe('raw data-ytr-* hook gate (ESLint)', () => {
  it.each([
    'src/features/a.ts',
    'src/features/sidebar/a.ts',
    'src/components/a.ts',
    'src/utils/dom.ts',
    'src/entrypoints/a.ts',
  ])('reports every raw hook mutation in %s', async (filePath) => {
    expect(
      await snippetsWhere(RAW_HOOKS, filePath, YTR_HOOK, false),
    ).toEqual([])
  })

  it('applies to JavaScript files too', async () => {
    const hook = "el.setAttribute('data-ytr-a', '')"

    expect(
      await snippetsWhere([hook], 'src/features/a.js', YTR_HOOK, false),
    ).toEqual([])
  })

  it('accepts the hook helpers and attributes that are not hooks', async () => {
    expect(
      await snippetsWhere(NOT_RAW_HOOKS, 'src/features/a.ts', YTR_HOOK, true),
    ).toEqual([])
  })

  it.each(['src/utils/hooks.ts', 'src/utils/scope.ts'])(
    'leaves %s alone',
    async (filePath) => {
      expect(
        await snippetsWhere(RAW_HOOKS, filePath, YTR_HOOK, true),
      ).toEqual([])
    },
  )

  it('does not apply to tests', async () => {
    expect(
      await snippetsWhere(RAW_HOOKS, 'tests/features/a.test.ts', YTR_HOOK, true),
    ).toEqual([])
  })

  it.each(SILENCING_COMMENTS)(
    'cannot be silenced by %s',
    async (_name, comment) => {
      const code = `${comment(YTR_HOOK)}\nel.setAttribute('data-ytr-a', '')`

      expect(await reportedLines(code, 'src/features/a.ts', YTR_HOOK)).toEqual(
        new Set([2]),
      )
    },
  )

  it.each([
    [
      'a constant imported from another file',
      "import { HOOK } from './hooks'\nel.setAttribute(HOOK, '')",
    ],
    [
      'a HookAttribute parameter',
      "function mark(el: Element, hook: HookAttribute) { el.setAttribute(hook, '') }",
    ],
  ])('does not follow %s, by design', async (_name, code) => {
    expect(await reportedLines(code, 'src/features/a.ts', YTR_HOOK)).toEqual(
      new Set(),
    )
  })
})
