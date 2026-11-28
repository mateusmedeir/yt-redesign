// @vitest-environment node
// Policy gate: runs the network rules of eslint.config.js on in-memory snippets,
// so a rule that stops matching fails here. `pnpm lint` applies them to src/.
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const GATE_RULES = [
  'no-restricted-globals',
  'no-restricted-properties',
  'no-restricted-syntax',
  'network/no-external-url',
]

const FORBIDDEN = [
  "fetch('/a')",
  "window.fetch('/a')",
  "globalThis.fetch('/a')",
  "self['fetch']('/a')",
  'export const request = fetch',
  'export const { fetch: request } = window',
  'export const { WebSocket } = globalThis',
  'new XMLHttpRequest()',
  'new window.XMLHttpRequest()',
  "new WebSocket('wss://example.com')",
  "new globalThis.WebSocket('wss://example.com')",
  "new EventSource('/events')",
  "new window.EventSource('/events')",
  'export const Source = globalThis.EventSource',
  "navigator.sendBeacon('/a')",
  "window.navigator.sendBeacon('/a')",
  'export const { sendBeacon } = navigator',
  "new Worker('https://example.com/w.js')",
  "new SharedWorker(new URL('https://example.com/w.js'))",
  "new self.Worker('/w.js')",
  "importScripts('/a.js')",
  "self.importScripts('https://example.com/a.js')",
  "new Audio('https://example.com/a.mp3')",
  "new window.Audio('//example.com/' + id + '.mp3')",
  "new WebTransport('https://example.com')",
  "new window.WebTransport('https://example.com')",
  "fetchLater('/a')",
  "window.fetchLater('/a')",
  'new RTCPeerConnection()',
  'new globalThis.RTCPeerConnection(config)',
  "navigator.serviceWorker.register('/sw.js')",
  "window.navigator.serviceWorker.register('/sw.js')",
  "navigator?.serviceWorker?.register('/sw.js')",
  "navigator['serviceWorker']['register']('/sw.js')",
  "const { serviceWorker } = navigator; serviceWorker.register('/sw.js')",
  'let f; ({ fetch: f } = window)',
  'let Socket; ({ WebSocket: Socket } = globalThis)',
  'let send; ({ fetchLater: send } = self)',
  "import('https://example.com/a.js')",
  "import('//example.com/a.js')",
  'import(`https://example.com/${location.hash}.js`)',
  "import('https://' + location.hash)",
  "import 'https://example.com/a.js'",
  "export * from 'https://example.com/a.js'",
  "export { a } from '//example.com/a.js'",
  "img.src = 'https://example.com/a.png'",
  "img.src = 'HTTP://example.com/a.png'",
  "img['src'] = '//example.com/a.png'",
  'img.src = `https://example.com/${id}.png`',
  "img.src = 'https://example.com/' + id",
  "img.src = id ? '//example.com/a.png' : local",
  "img.src = local ?? 'https://example.com/a.png'",
  "const link = document.createElement('link'); link.href = 'https://example.com/a.css'",
  "let el; el = document.createElement('link'); el['href'] = '//example.com/a.css'",
  "document.createElement('link').href = 'https://example.com/a.css'",
  "Object.assign(document.createElement('link'), { href: 'https://example.com/a.css' })",
  "const use = document.createElementNS(SVG, 'use'); use.setAttribute('href', 'https://example.com/a.svg#a')",
  "img.srcset = 'https://example.com/a.png 2x'",
  "form.action = 'https://example.com/submit'",
  "Object.assign(img, { src: 'https://example.com/a.png' })",
  "el.setAttribute('src', 'https://example.com/a.png')",
  "const image = document.createElementNS(SVG, 'image'); image.setAttribute('href', `//example.com/${id}`)",
  "el.setAttribute('srcset', 'https://example.com/a.png 2x')",
  "el.setAttribute('action', 'http://example.com/submit')",
  "style.textContent = '@import \"https://example.com/a.css\";'",
  'style.textContent = `.a { background: url(//example.com/${id}) }`',
  'el.innerHTML = \'<img src="https://example.com/a.png">\'',
  'el.innerHTML = \'<link rel="stylesheet" href="//example.com/a.css">\'',
  // The leftmost operand, however deep.
  "img.src = 'https://example.com/' + id + '.png'",
  "img.src = 'https://example.com/' + a + b + c",
  "img.src = flag ? 'https://example.com/' + id + '.png' : local",
  "img.src = `${'https://example.com/'}${id}`",
  // The tag is opened before the first `${}`.
  'el.innerHTML = `<img alt="${alt}" src="https://example.com/a.png">`',
  'el.innerHTML = `<link rel="${rel}" href="//example.com/a.css">`',
]

// TypeScript wrappers around a value, which only parse in .ts files.
const FORBIDDEN_TS = [
  "img.src = 'https://example.com/a.png' as string",
  "img.src = 'https://example.com/a.png' satisfies string",
  "img.src = ('https://example.com/' as string) + id + '.png'",
  "img.src = ('https://example.com/' + id) as string",
  "img.src = <string>'https://example.com/a.png'",
  "img.src = 'https://example.com/a.png'!",
  // A wrapper around the element's creation.
  "const use = document.createElementNS(SVG, 'use') as SVGUseElement; use.setAttribute('href', 'https://example.com/a.svg#a')",
  "const link = document.createElement('link')!; link.href = 'https://example.com/a.css'",
  "const link = <HTMLLinkElement>document.createElement('link'); link.href = 'https://example.com/a.css'",
  "let el; el = document.createElement('link') satisfies Element; el.href = 'https://example.com/a.css'",
]

const INLINE_DISABLED = [
  "// eslint-disable-next-line no-restricted-globals\nfetch('/a')",
  "fetch('/a') // eslint-disable-line",
  "/* eslint-disable */\nfetch('/a')",
  "/* eslint no-restricted-globals: 'off' */\nfetch('/a')",
  "/* eslint-disable no-restricted-properties */\nnavigator.sendBeacon('/a')",
  "/* eslint-disable no-restricted-syntax */\nnavigator.serviceWorker.register('/a')",
  "/* eslint-disable network/no-external-url */\nimg.src = 'https://example.com/a.png'",
]

const ALLOWED = [
  'img.src = icons.x()',
  "const link = document.createElement('link'); link.href = '/feed/subscriptions'",
  "const a = document.createElement('a'); a.href = 'https://example.com'",
  "const a = document.createElement('a'); a.setAttribute('href', 'https://example.com')",
  "Object.assign(document.createElement('a'), { href: 'https://example.com' })",
  "export const item = { href: 'https://example.com' }",
  "window.open('https://example.com')",
  "el.setAttribute('src', browser.runtime.getURL('/assets/x.svg'))",
  "el.setAttribute('data-url', 'https://example.com')",
  "import('./a')",
  "new Audio(browser.runtime.getURL('/assets/a.mp3'))",
  'new Audio()',
  'registry.register(feature)',
  'let f; ({ fetch: f } = api)',
  "export const matches = ['https://www.youtube.com/*']",
  "browser.tabs.create({ url: 'https://youtuberedesign.com/changelogs' })",
  'el.innerHTML = \'<a href="https://example.com">a</a>\'',
  'export const { location } = window',
  'export let socket: WebSocket | undefined',
  'export const store = { fetch: () => 1 }; store.fetch()',
  "img.src = base + '//example.com/a.png'",
  'el.innerHTML = `<a title="${title}" href="https://example.com">a</a>`',
]

const eslint = new ESLint()

async function gateViolations(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  const messages = result!.messages

  // A snippet that does not parse would otherwise look allowed.
  expect(
    messages.filter((message) => message.fatal),
    code,
  ).toEqual([])

  return messages.filter((message) => GATE_RULES.includes(message.ruleId!))
}

const snippetsWhere = async (
  snippets: string[],
  filePath: string,
  flagged: boolean,
) => {
  const matches: string[] = []
  for (const code of snippets) {
    const found = (await gateViolations(code, filePath)).length > 0
    if (found === flagged) matches.push(code)
  }
  return matches
}

describe('network gate (ESLint)', () => {
  it.each(['src/features/a.ts', 'src/features/a.js', 'src/features/a.mjs'])(
    'reports every kind of network use in %s',
    async (filePath) => {
      expect(await snippetsWhere(FORBIDDEN, filePath, false)).toEqual([])
    },
  )

  it('reports URLs wrapped in TypeScript syntax', async () => {
    expect(
      await snippetsWhere(FORBIDDEN_TS, 'src/features/a.ts', false),
    ).toEqual([])
  })

  it('cannot be silenced by an inline comment', async () => {
    expect(
      await snippetsWhere(INLINE_DISABLED, 'src/features/a.ts', false),
    ).toEqual([])
  })

  it('accepts local URLs, runtime values and visible tabs', async () => {
    expect(
      await snippetsWhere(ALLOWED, 'src/entrypoints/a.ts', true),
    ).toEqual([])
  })

  it('allows the network in src/remote/', async () => {
    expect(
      await snippetsWhere(FORBIDDEN, 'src/remote/a.ts', true),
    ).toEqual([])
  })
})
