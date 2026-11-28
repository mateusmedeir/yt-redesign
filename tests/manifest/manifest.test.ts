// Checks the built manifests: run `pnpm build && pnpm build:firefox` first.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const MATCHES = ['https://www.youtube.com/*']

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

function readManifest(target: string) {
  const path = join('.output', target, 'manifest.json')
  if (!existsSync(path)) {
    throw new Error(
      `${path} is missing: run \`pnpm build && pnpm build:firefox\` before \`pnpm test:manifest\`.`,
    )
  }

  return readJson(path)
}

// False for a directory, which an empty or `.` path would resolve to.
const isFile = (path: string) =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

/** Every file under `dir`, as `/`-separated paths relative to it. */
const filesIn = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'),
    )

// In `web_accessible_resources`, `*` matches any run of characters, `/`
// included. `**/` also matches no directory at all.
const resourcePattern = (glob: string) => {
  const escaped = glob.replace(/^\//, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  const source = escaped
    .split('**/')
    .map((part) => part.replace(/\*+/g, '.*'))
    .join('(?:.*/)?')
  return new RegExp(`^${source}$`)
}

describe.each(['chrome-mv3', 'firefox-mv3'])('%s manifest', (target) => {
  const dir = join('.output', target)
  const manifest = readManifest(target)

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
      expect(isFile(join(dir, file)), file).toBe(true),
    )
    expect(Object.keys(manifest.icons)).toEqual(['16', '32', '48', '128'])
  })

  it('ships its background script', () => {
    const scripts: string[] =
      target === 'chrome-mv3'
        ? [manifest.background?.service_worker]
        : (manifest.background?.scripts ?? [])

    expect(scripts.length).toBeGreaterThan(0)
    scripts.forEach((file) => {
      expect(file).toEqual(expect.any(String))
      expect(isFile(join(dir, file)), file).toBe(true)
    })
  })

  it('ships a file for every web accessible resource', () => {
    const resources: string[] = (
      manifest.web_accessible_resources ?? []
    ).flatMap((entry: { resources: string[] }) => entry.resources)
    const built = filesIn(dir)

    expect(resources.length).toBeGreaterThan(0)
    expect(
      resources.filter((resource) => {
        const pattern = resourcePattern(resource)
        return !built.some((file) => pattern.test(file))
      }),
    ).toEqual([])
  })

  // A glob above is satisfied by a single file: this catches a partial copy.
  it('copies every file of public/', () => {
    const sources = filesIn('public')

    expect(sources.length).toBeGreaterThan(0)
    expect(sources.filter((file) => !isFile(join(dir, file)))).toEqual([])
  })
})

describe('Firefox settings', () => {
  const manifest = readManifest('firefox-mv3')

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
    expect(readManifest('chrome-mv3')).not.toHaveProperty(
      'browser_specific_settings',
    )
  })
})
