import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const PLACEHOLDER_AVATAR =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='

export function readFixture(path: string): string {
  return readFileSync(resolve(__dirname, 'fixtures', path), 'utf8')
}

export function parseHtml(html: string): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content
}

export function parseFixture(path: string): DocumentFragment {
  return parseHtml(readFixture(path))
}

export function parseFixtureSection(
  path: string,
  tag: string,
): DocumentFragment {
  const page = readFixture(path)
  const end = `</${tag}>`
  const start = page.indexOf(`<${tag}`)
  const finish = page.indexOf(end)
  if (start === -1 || finish === -1) {
    throw new Error(`Fixture ${path} has no <${tag}> section`)
  }
  return parseHtml(page.slice(start, finish + end.length))
}

export function loadPage(page: Node): void {
  document.body.replaceChildren(document.importNode(page, true))
}

export function readSource(path: string): string {
  return readFileSync(resolve(__dirname, '../src', path), 'utf8')
}

export function $<E extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): E {
  return root.querySelector<E>(selector)!
}

export function $$<E extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): E[] {
  return Array.from(root.querySelectorAll<E>(selector))
}

export function appendDiv(parent: Element): HTMLDivElement {
  const child = document.createElement('div')
  parent.append(child)
  return child
}
