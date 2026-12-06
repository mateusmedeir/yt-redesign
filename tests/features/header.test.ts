import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import header from '../../src/features/header'
import { SELECTORS } from '../../src/youtube/selectors'
import { WAIT } from '../wait'

const FIXTURES = {
  'logged-in': '2026-11-29-masthead-logged-in',
  'logged-out': '2026-11-28-logged-out',
} as const

type Auth = keyof typeof FIXTURES

function mastheadMarkup(auth: Auth): string {
  const page = readFileSync(`tests/fixtures/home/${FIXTURES[auth]}.html`, 'utf8')
  const end = '</ytd-masthead>'
  return page.slice(
    page.indexOf('<ytd-masthead'),
    page.indexOf(end) + end.length,
  )
}

function parseMasthead(auth: Auth): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = mastheadMarkup(auth)
  return template.content
}

const MASTHEADS = {
  'logged-in': parseMasthead('logged-in'),
  'logged-out': parseMasthead('logged-out'),
}

const load = (auth: Auth) => {
  document.body.replaceChildren(document.importNode(MASTHEADS[auth], true))
}

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E & HTMLElement>(selector)!
const $$ = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))

const hooked = (hook: string) => $$(`[data-ytr-header-${hook}]`)

const allHooks = () =>
  $$('*').flatMap((element) =>
    element
      .getAttributeNames()
      .filter((name) => name.startsWith('data-ytr-header-')),
  )

const html = () => document.body.innerHTML

let controller: AbortController

const mount = () =>
  header.mount({ signal: controller.signal, route: 'other' })

async function afterEarlierObserversRan(change: () => void) {
  let notified = false
  const sentinel = new MutationObserver(() => {
    notified = true
  })
  sentinel.observe(document.body, { childList: true, subtree: true })
  change()
  await vi.waitFor(() => expect(notified).toBe(true), WAIT)
  sentinel.disconnect()
}

function innerSearchIcon(): HTMLElement {
  const icon = document.createElement('div')
  icon.className = 'ytSearchboxComponentInnerSearchIcon'
  return icon
}

function detach(selector: string): () => void {
  const element = $(selector)
  const parent = element.parentElement!
  const next = element.nextSibling
  element.remove()
  return () => parent.insertBefore(element, next)
}

beforeEach(() => {
  controller = new AbortController()
})

afterEach(() => {
  controller.abort()
})

describe.each(['logged-in', 'logged-out'] as const)('header, %s', (auth) => {
  beforeEach(() => load(auth))

  it('marks the search row, input box and submit button', () => {
    mount()

    expect(hooked('search-row')).toEqual([
      $('.ytSearchboxComponentInputContainer'),
    ])
    expect(hooked('search-input-box')).toEqual([
      $('.ytSearchboxComponentInputBox'),
    ])
    expect(hooked('search-button')).toEqual([
      $('button.ytSearchboxComponentSearchButton'),
    ])
  })

  it('marks the suggestions popup and nothing inside it', () => {
    mount()

    const listbox = $('yt-searchbox [role="listbox"]')
    expect(hooked('search-suggestions')).toEqual([listbox])
    expect(
      listbox.querySelectorAll(
        '[data-ytr-header-search-row], [data-ytr-header-search-input-box], [data-ytr-header-search-button]',
      ),
    ).toHaveLength(0)
  })

  it('is idempotent', () => {
    mount()
    const once = html()

    mount()

    expect(html()).toBe(once)
  })

  it('removes every hook and stops observing on abort', async () => {
    const original = html()
    mount()
    mount()

    controller.abort()
    await afterEarlierObserversRan(() => {
      $('form[action="/results"]').prepend(innerSearchIcon())
    })
    $('form[action="/results"] > .ytSearchboxComponentInnerSearchIcon').remove()

    expect(html()).toBe(original)
  })

  it('marks the search icon YouTube inserts on focus', async () => {
    $('.ytSearchboxComponentInnerSearchIcon')?.remove()
    mount()
    const icon = innerSearchIcon()

    await afterEarlierObserversRan(() => {
      $('form[action="/results"]').prepend(icon)
    })

    expect(hooked('search-inner-icon')).toEqual([icon])
  })

  it('marks a suggestions popup rendered after the mount', async () => {
    const renderSuggestions = detach('yt-searchbox [role="listbox"]')
    mount()

    await afterEarlierObserversRan(renderSuggestions)

    expect(hooked('search-suggestions')).toHaveLength(1)
  })

  it('waits for a search box rendered after the mount', async () => {
    const renderSearchbox = detach('yt-searchbox')
    mount()
    expect(hooked('search-row')).toHaveLength(0)

    await afterEarlierObserversRan(renderSearchbox)

    expect(hooked('search-row')).toHaveLength(1)
  })

  it('mounts again on a search box YouTube recreated', () => {
    mount()
    const searchbox = $('yt-searchbox')
    const recreated = searchbox.cloneNode(true) as Element
    recreated
      .querySelectorAll('[data-ytr-header-search-row]')
      .forEach((element) =>
        element.removeAttribute('data-ytr-header-search-row'),
      )
    searchbox.replaceWith(recreated)

    mount()

    expect(hooked('search-row')).toHaveLength(1)
  })

  it('matches only the inner search icon with its structural selector', () => {
    const [structural] = SELECTORS['header.searchInnerIcon']

    expect($$(structural)).toEqual($$('.ytSearchboxComponentInnerSearchIcon'))
  })

  it('marks the buttons and the search box rendered apart from each other', async () => {
    const renderSearchbox = detach('yt-searchbox')
    const renderButtons = detach('#end #buttons')
    mount()

    await afterEarlierObserversRan(renderSearchbox)
    expect(hooked('search-row')).toHaveLength(1)

    await afterEarlierObserversRan(renderButtons)
    expect(hooked('create')).toHaveLength(auth === 'logged-in' ? 1 : 0)
  })

  it('does not watch outside #center and #end while waiting for the search box', async () => {
    const searchbox = $('yt-searchbox')
    searchbox.remove()
    mount()

    await afterEarlierObserversRan(() => $('#start').append(searchbox))

    expect(hooked('search-row')).toHaveLength(0)
  })

  it('marks the search box while #end is missing', () => {
    $('#end').remove()

    mount()

    expect(hooked('search-row')).toHaveLength(1)
  })

  it('marks Create, when signed in, while #center is missing', () => {
    $('#center').remove()

    mount()

    expect(hooked('create')).toHaveLength(auth === 'logged-in' ? 1 : 0)
  })

  it('attaches a #center rendered after the mount on the next mount', () => {
    const renderCenter = detach('#center')
    mount()
    renderCenter()

    mount()

    expect(hooked('search-row')).toHaveLength(1)
  })

  it.each(['ytd-masthead', 'yt-searchbox'])(
    'does not throw or touch the search box without %s',
    (anchor) => {
      $(anchor).remove()

      expect(mount).not.toThrow()
      expect(hooked('search-row')).toHaveLength(0)
    },
  )

  it('marks nothing in the search box when the submit button is missing', () => {
    $('button.ytSearchboxComponentSearchButton').remove()

    mount()

    expect($$('yt-searchbox [data-ytr-header-search-suggestions]')).toEqual([])
    expect(allHooks().filter((name) => name.includes('-search-'))).toEqual([])
  })

  it('does not mount with an aborted signal', () => {
    controller.abort()

    expect(mount()).toBe(false)
    expect(allHooks()).toEqual([])
  })
})

describe('header buttons', () => {
  const createButton = () => $('#end #buttons ytd-button-renderer button')

  it('marks Create and its label only', () => {
    load('logged-in')

    mount()

    expect(hooked('create')).toEqual([createButton()])
    expect(hooked('create-label')).toHaveLength(1)
    expect(hooked('create-label')[0]!.textContent).toBe('Create')
    expect(createButton().contains(hooked('create-label')[0]!)).toBe(true)
  })

  it('does not mark the Clear, Remove or report buttons', () => {
    load('logged-in')

    mount()

    const untouched = $$(
      'yt-searchbox button:not(.ytSearchboxComponentSearchButton)',
    )
    expect(untouched.map((button) => button.className)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('ClearButton'),
        expect.stringContaining('RemoveLink'),
        expect.stringContaining('ReportButton'),
      ]),
    )
    expect(
      untouched.filter((button) =>
        button
          .getAttributeNames()
          .some((name) => name.startsWith('data-ytr-')),
      ),
    ).toEqual([])
  })

  it('does not mark the signed-out Sign in link', () => {
    load('logged-out')

    mount()

    expect($('#end #buttons ytd-button-renderer a')).not.toBeNull()
    expect(hooked('create')).toHaveLength(0)
    expect(hooked('create-label')).toHaveLength(0)
  })

  it('marks Create when Polymer stamps its content after the mount', async () => {
    load('logged-in')
    const stamp = detach('#end #buttons ytd-button-renderer yt-button-shape')
    mount()
    expect(hooked('create')).toHaveLength(0)

    await afterEarlierObserversRan(stamp)

    expect(hooked('create')).toHaveLength(1)
  })

  it('keeps a button whose label it cannot find as YouTube made it', () => {
    load('logged-in')
    createButton().querySelector('.ytSpecButtonShapeNextButtonTextContent')!.remove()

    mount()

    expect(hooked('create')).toHaveLength(0)
  })
})
