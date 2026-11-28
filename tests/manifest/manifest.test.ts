// Checks the built manifests: run `pnpm build && pnpm build:firefox` first.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const MATCHES = ['https://www.youtube.com/*']

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

describe.each(['chrome-mv3', 'firefox-mv3'])('%s manifest', (target) => {
  const dir = join('.output', target)
  const manifest = readJson(join(dir, 'manifest.json'))

  it('is MV3 with the version from package.json', () => {
    expect(manifest.manifest_version).toBe(3)
    expect(manifest.version).toBe(readJson('package.json').version)
  })

  it('injects only into www.youtube.com', () => {
    expect(manifest.content_scripts).toHaveLength(1)
    expect(manifest.content_scripts[0].matches).toEqual(MATCHES)
    manifest.web_accessible_resources.forEach(
      (entry: { matches: string[] }) => expect(entry.matches).toEqual(MATCHES),
    )
  })

  it('asks for no permission', () => {
    expect(manifest.permissions ?? []).toEqual([])
    expect(manifest).not.toHaveProperty('host_permissions')
    expect(manifest).not.toHaveProperty('optional_permissions')
    expect(manifest).not.toHaveProperty('optional_host_permissions')
  })

  it('ships the files it declares', () => {
    const script = manifest.content_scripts[0]
    const declared: string[] = [
      ...script.js,
      ...script.css,
      ...Object.values<string>(manifest.icons),
    ]

    declared.forEach((file) =>
      expect(existsSync(join(dir, file)), file).toBe(true),
    )
    expect(Object.keys(manifest.icons)).toEqual(['16', '32', '48', '128'])
  })
})

describe('Firefox settings', () => {
  const manifest = readJson('.output/firefox-mv3/manifest.json')

  it('keeps the add-on id and declares no data collection', () => {
    expect(manifest.browser_specific_settings.gecko).toEqual({
      id: 'extension_id@youtuberedesign.com',
      strict_min_version: '140.0',
      data_collection_permissions: { required: ['none'] },
    })
  })
})

describe('Chrome settings', () => {
  it('has no Firefox block', () => {
    expect(readJson('.output/chrome-mv3/manifest.json')).not.toHaveProperty(
      'browser_specific_settings',
    )
  })
})
