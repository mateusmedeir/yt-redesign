// @vitest-environment node
// Policy gate: every HTML snapshot committed under tests/fixtures/ must be
// sanitized (no personal data, raw YouTube payloads, scripts, or session
// tokens). Runs even when tests/fixtures/ is empty or absent.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

type Rules = Record<string, RegExp>

const PII_RULES: Rules = {
  'email address': /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  'accounts.google.com URL': /accounts\.google\.com/i,
  'googleusercontent.com URL': /googleusercontent\.com/i,
  'ggpht.com avatar URL': /ggpht\.com/i,
  'inline or external <script> tag': /<script\b/i,
  '<style> block': /<style\b/i,
  'inline event handler': /\son[a-z]+\s*=/i,
  'raw ytInitialData payload': /\bytInitialData\b/,
  'raw ytInitialPlayerResponse payload': /\bytInitialPlayerResponse\b/,
  'raw ytcfg payload': /\bytcfg\b/,
  'session/tracking query parameter': /(?:[?&]|&amp;)(?:continuation|itct|pp|sig|sqp|rs)=/i,
}

// Absolute, so the gate cannot pass vacuously when run from another directory.
const FIXTURES_DIR = fileURLToPath(new URL('../fixtures', import.meta.url))

function scanHtml(source: string, label: string): string[] {
  return Object.entries(PII_RULES)
    .filter(([, pattern]) => pattern.test(source))
    .map(([rule]) => `${label}: ${rule}`)
}

function fixtureHtmlFiles(): string[] {
  if (!existsSync(FIXTURES_DIR)) return []

  return readdirSync(FIXTURES_DIR, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.html?$/i.test(file),
  )
}

describe('fixtures PII gate', () => {
  it('has no personal data, scripts, raw payloads or session params in tests/fixtures/**/*.html', () => {
    const violations = fixtureHtmlFiles().flatMap((file) =>
      scanHtml(readFileSync(join(FIXTURES_DIR, file), 'utf8'), `tests/fixtures/${file}`),
    )

    expect(violations).toEqual([])
  })

  it('flags every forbidden leak pattern', () => {
    const leaks: Array<[string, string]> = [
      ['email address', '<p>user.name+1@example.com</p>'],
      ['accounts.google.com URL', '<a href="https://accounts.google.com/ServiceLogin">Sign in</a>'],
      ['googleusercontent.com URL', '<img src="https://yt3.googleusercontent.com/abc=s88">'],
      ['ggpht.com avatar URL', '<img src="https://yt3.ggpht.com/abc=s88">'],
      ['<style> block', '<style>.a{}</style>'],
      ['inline event handler', '<img src="x" onerror="alert(1)">'],
      ['inline or external <script> tag', '<script>window.x = 1</script>'],
      ['raw ytInitialData payload', '<div>var ytInitialData = {}</div>'],
      ['raw ytInitialPlayerResponse payload', '<div>ytInitialPlayerResponse</div>'],
      ['raw ytcfg payload', '<div>ytcfg.set({})</div>'],
      ['session/tracking query parameter', '<a href="/watch?v=1&amp;continuation=abc">Next</a>'],
      ['session/tracking query parameter', '<a href="/watch?v=1&itct=xyz">Next</a>'],
      ['session/tracking query parameter', '<img src="/img?sig=abc">'],
      ['session/tracking query parameter', '<img src="/img?sqp=abc">'],
      ['session/tracking query parameter', '<img src="/img?rs=abc">'],
      ['session/tracking query parameter', '<a href="/watch?v=1&amp;pp=ygU">Video</a>'],
    ]

    for (const [expectedRule, snippet] of leaks) {
      expect(scanHtml(snippet, 'sample.html')).toContain(`sample.html: ${expectedRule}`)
    }
  })

  it('allows clean sanitized YouTube markup including channel handles', () => {
    const clean = `
      <ytd-app>
        <ytd-channel-renderer>
          <a id="main-link" href="/@channel-a">Channel A</a>
          <span id="handle">@channel-a</span>
          <span id="text">Tom &amp; Jerry</span>
          <div attrs="safe" headers="ok" data-rs="1" data-sig="2">100K subscribers</div>
          <button on-tap="x" aria-label="Unsubscribe from Channel A.">Subscribed</button>
        </ytd-channel-renderer>
      </ytd-app>
    `

    expect(scanHtml(clean, 'clean.html')).toEqual([])
  })
})
