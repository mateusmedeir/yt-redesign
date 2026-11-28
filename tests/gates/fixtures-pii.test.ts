// @vitest-environment node
// Policy gate: every HTML snapshot committed under tests/fixtures/ must be
// sanitized (no personal data, raw YouTube payloads, scripts, or session
// tokens). Runs even when tests/fixtures/ is empty or absent.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type Rules = Record<string, RegExp>

const PII_RULES: Rules = {
  'email address': /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  'accounts.google.com URL': /accounts\.google\.com/i,
  'googleusercontent.com URL': /googleusercontent\.com/i,
  'inline or external <script> tag': /<script\b/i,
  'raw ytInitialData payload': /\bytInitialData\b/,
  'raw ytInitialPlayerResponse payload': /\bytInitialPlayerResponse\b/,
  'raw ytcfg payload': /\bytcfg\b/,
  'session/tracking query parameter': /\b(?:continuation|itct|sig|sqp|rs)=/i,
}

const FIXTURES_DIR = 'tests/fixtures'

function scanHtml(source: string, label: string): string[] {
  return Object.entries(PII_RULES)
    .filter(([, pattern]) => pattern.test(source))
    .map(([rule]) => `${label}: ${rule}`)
}

function fixtureHtmlFiles(): string[] {
  if (!existsSync(FIXTURES_DIR)) return []

  return readdirSync(FIXTURES_DIR, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.html'),
  )
}

describe('fixtures PII gate', () => {
  it('has no personal data, scripts, raw payloads or session params in tests/fixtures/**/*.html', () => {
    const violations = fixtureHtmlFiles().flatMap((file) =>
      scanHtml(readFileSync(join(FIXTURES_DIR, file), 'utf8'), `${FIXTURES_DIR}/${file}`),
    )

    expect(violations).toEqual([])
  })

  it('flags every forbidden leak pattern', () => {
    const leaks: Array<[string, string]> = [
      ['email address', '<p>user.name+1@example.com</p>'],
      ['accounts.google.com URL', '<a href="https://accounts.google.com/ServiceLogin">Sign in</a>'],
      ['googleusercontent.com URL', '<img src="https://yt3.googleusercontent.com/abc=s88">'],
      ['inline or external <script> tag', '<script>window.x = 1</script>'],
      ['raw ytInitialData payload', '<div>var ytInitialData = {}</div>'],
      ['raw ytInitialPlayerResponse payload', '<div>ytInitialPlayerResponse</div>'],
      ['raw ytcfg payload', '<div>ytcfg.set({})</div>'],
      ['session/tracking query parameter', '<a href="/watch?v=1&amp;continuation=abc">Next</a>'],
      ['session/tracking query parameter', '<a href="/watch?v=1&itct=xyz">Next</a>'],
      ['session/tracking query parameter', '<img src="/img?sig=abc">'],
      ['session/tracking query parameter', '<img src="/img?sqp=abc">'],
      ['session/tracking query parameter', '<img src="/img?rs=abc">'],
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
          <div attrs="safe" headers="ok">100K subscribers</div>
        </ytd-channel-renderer>
      </ytd-app>
    `

    expect(scanHtml(clean, 'clean.html')).toEqual([])
  })
})
