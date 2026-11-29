import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createCollapsible } from '../../src/components/collapsible-button'
import collectionsFeature from '../../src/features/collections'
import {
  type Collections,
  collectionsState,
} from '../../src/features/collections/state'
import { pressEnter } from '../implicit-submission'

const CHANNELS_FIXTURE = readFileSync(
  resolve(__dirname, '../fixtures/channels/2026-11-28.html'),
  'utf8',
)
const PLACEHOLDER_AVATAR =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='

const channel = (name: string) => ({
  [name]: {
    subscribers: '1K',
    img: PLACEHOLDER_AVATAR,
    url: 'https://www.youtube.com/@channel',
  },
})

const STORED: Collections = {
  First: channel('Channel A'),
  Second: channel('Channel B'),
  Third: channel('Channel C'),
}

let mounted: AbortController

beforeEach(() => {
  mounted = new AbortController()
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
})

afterEach(() => mounted.abort())

function mountChannelsPage(stored: Collections = STORED): void {
  localStorage.setItem('yt-collections-names-migrated', '1')
  localStorage.setItem('yt-collections', JSON.stringify(stored))
  document.body.innerHTML = CHANNELS_FIXTURE
  document
    .querySelectorAll<HTMLImageElement>('ytd-channel-renderer #avatar img')
    .forEach((img) => {
      img.src = PLACEHOLDER_AVATAR
    })
  expect(
    collectionsFeature.mount({ route: 'collections', signal: mounted.signal }),
  ).toBe(true)
}

const storedCollections = (): Collections =>
  JSON.parse(localStorage.getItem('yt-collections')!)

const storedNames = () => Object.keys(storedCollections())

const listedNames = () =>
  Array.from(
    document.querySelectorAll('.yt-collection__title'),
    (title) => title.textContent,
  )

function buttonByText(scope: Element, text: string): HTMLButtonElement {
  return Array.from(scope.querySelectorAll('button')).find(
    (button) => button.textContent === text,
  )!
}

function openDialog(trigger: HTMLElement): HTMLDialogElement {
  trigger.click()
  return document.querySelector<HTMLDialogElement>('dialog[open]')!
}

function openManageDialog(name: string): HTMLDialogElement {
  const collection = document.querySelector(
    `.yt-collections__collection[collection-name="${CSS.escape(name)}"]`,
  )!
  return openDialog(buttonByText(collection, 'Manage Collection'))
}

function typeName(dialog: Element, name: string): void {
  const input = dialog.querySelector<HTMLInputElement>(
    "[data-name='collection-name'] input",
  )!
  input.value = name
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function toggleChannel(dialog: Element, channelName: string): void {
  dialog
    .querySelector<HTMLInputElement>(
      `.ytr-mult-select__option input[value="${CSS.escape(channelName)}"]`,
    )!
    .click()
}

const submitForm = (dialog: Element) =>
  dialog.querySelector('form')!.requestSubmit()

describe('creating a collection', () => {
  it.each(['Fresh', 'constructor'])(
    'saves "%s" after the existing ones and lists it',
    (name) => {
      mountChannelsPage()
      const header = document.querySelector('.ytr-channel-collections__header')!
      const dialog = openDialog(buttonByText(header, 'Create Collection'))
      const submit = buttonByText(
        dialog.querySelector('.ytr-dialog__buttons')!,
        'Create Collection',
      )

      typeName(dialog, name)
      toggleChannel(dialog, 'Channel D')
      expect(submit.disabled).toBe(false)
      submit.click()

      expect(storedNames()).toEqual(['First', 'Second', 'Third', name])
      expect(listedNames()).toEqual(['First', 'Second', 'Third', name])
    },
  )
})

describe('pressing Enter in a collection dialog', () => {
  const textInput = (dialog: Element, field: string) =>
    dialog.querySelector<HTMLInputElement>(
      `[data-name='${field}'] input[type="text"]`,
    )!

  it('does nothing in the channel search', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    typeName(dialog, 'Renamed')

    pressEnter(textInput(dialog, 'collection-channels'))

    expect(dialog.open).toBe(true)
    expect(storedCollections()).toEqual(STORED)
  })

  it('submits a valid form from the Name input', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    typeName(dialog, 'Renamed')

    pressEnter(textInput(dialog, 'collection-name'))

    expect(dialog.open).toBe(false)
    expect(storedNames()).toEqual(['First', 'Renamed', 'Third'])
  })
})

describe('updating a collection', () => {
  it('rejects renaming onto another collection, leaving both untouched', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')

    typeName(dialog, 'Second')

    expect(buttonByText(dialog, 'Save').disabled).toBe(true)
    submitForm(dialog)
    expect(storedCollections()).toEqual(STORED)
  })

  it('keeps the position of a renamed collection', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')

    typeName(dialog, 'Renamed')
    buttonByText(dialog, 'Save').click()

    expect(storedNames()).toEqual(['First', 'Renamed', 'Third'])
    expect(listedNames()).toEqual(['First', 'Renamed', 'Third'])
  })

  it('keeps the position of a collection whose channels change', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')

    toggleChannel(dialog, 'Channel D')
    buttonByText(dialog, 'Save').click()

    expect(storedNames()).toEqual(['First', 'Second', 'Third'])
    expect(Object.keys(storedCollections().First!)).toEqual([
      'Channel A',
      'Channel D',
    ])
  })
})

describe('deleting a collection', () => {
  const deleteButtonOf = (dialog: Element) =>
    dialog.querySelector<HTMLButtonElement>(
      '.ytr-dialog__header-actions .yt-collections__delete',
    )!

  const expectDisarmed = (button: HTMLButtonElement) => {
    expect(button.hasAttribute('data-ytr-armed')).toBe(false)
    expect(button.getAttribute('aria-label')).toBe('Delete collection')
    expect(button.title).toBe('Delete collection')
  }

  it('is an icon button in the header, before the close button', () => {
    mountChannelsPage()

    const dialog = openManageDialog('Second')

    const button = deleteButtonOf(dialog)
    expect(button.nextElementSibling?.classList).toContain(
      'ytr-dialog__close-button',
    )
    expect(button.type).toBe('button')
    expect(button.textContent).toBe('')
    expect(button.querySelector('img')!.src).toMatch(
      /\/assets\/delete-icon\.svg$/,
    )
    expectDisarmed(button)
    expect(dialog.querySelector('.ytr-dialog__buttons')!.textContent).toBe(
      'CancelSave',
    )
  })

  it('arms on the first click without deleting', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    const button = deleteButtonOf(dialog)

    button.click()

    expect(button.hasAttribute('data-ytr-armed')).toBe(true)
    expect(button.getAttribute('aria-label')).toBe('Click again to delete')
    expect(button.title).toBe('Click again to delete')
    expect(dialog.open).toBe(true)
    expect(storedCollections()).toEqual(STORED)
  })

  it('deletes on the second click and refreshes the page and sidebar lists', () => {
    mountChannelsPage()
    const sidebarList = document.createElement('div')
    sidebarList.classList.add('yt-collections__content')
    document.body.appendChild(
      createCollapsible(document.createElement('a'), sidebarList, {
        signal: mounted.signal,
      }),
    )
    const dialog = openManageDialog('Second')
    const button = deleteButtonOf(dialog)

    button.click()
    button.click()

    expect(dialog.open).toBe(false)
    expect(storedNames()).toEqual(['First', 'Third'])
    expect(Object.keys(collectionsState.collections!)).toEqual([
      'First',
      'Third',
    ])
    expect(listedNames()).toEqual(['First', 'Third'])
    expect(
      Array.from(sidebarList.children, (item) => item.textContent),
    ).toEqual(['First', 'Third'])
  })

  it.each<[string, (dialog: HTMLDialogElement) => void]>([
    [
      'the close button',
      (dialog) =>
        dialog
          .querySelector<HTMLElement>('.ytr-dialog__close-button')!
          .click(),
    ],
    ['Cancel', (dialog) => buttonByText(dialog, 'Cancel').click()],
    ['a native close, as on Escape', (dialog) => dialog.close()],
  ])('disarms when the dialog is closed by %s', (_, close) => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    deleteButtonOf(dialog).click()

    close(dialog)
    const reopened = openManageDialog('Second')

    expectDisarmed(deleteButtonOf(reopened))
    deleteButtonOf(reopened).click()
    expect(storedCollections()).toEqual(STORED)
  })
})
