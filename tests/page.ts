import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const PLACEHOLDER_AVATAR =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='

export function fixtureHtml(path: string): string {
  return readFileSync(resolve(__dirname, 'fixtures', path), 'utf8')
}

export function parseHtml(html: string): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content
}

export const parseFixture = (path: string) => parseHtml(fixtureHtml(path))

export const loadPage = (page: DocumentFragment) =>
  document.body.replaceChildren(document.importNode(page, true))

export function sourceFile(path: string): string {
  return readFileSync(resolve(__dirname, '../src', path), 'utf8')
}
