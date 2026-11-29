import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
let now: number

const advanceTime = (milliseconds: number) => {
  now += milliseconds
}

const deleteButtonOf = (dialog: Element) =>
  dialog.querySelector<HTMLButtonElement>(
    '.ytr-dialog__header-actions .ytr-collections__delete',
  )!

function confirmDeleteIn(dialog: Element): void {
  deleteButtonOf(dialog).click()
  advanceTime(500)
  deleteButtonOf(dialog).click()
}

beforeEach(() => {
  mounted = new AbortController()
  now = 1_000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
})

afterEach(() => mounted.abort())

function mountChannelsPage(stored: Collections = STORED): void {
  localStorage.setItem('ytr-collections-names-migrated', '1')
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

const manageButton = (name: string) =>
  buttonByText(
    document.querySelector(
      `.yt-collections__collection[collection-name="${CSS.escape(name)}"]`,
    )!,
    'Manage Collection',
  )

describe('collection names', () => {
  const dialogFor = {
    creating: () =>
      openDialog(
        buttonByText(
          document.querySelector('.ytr-channel-collections__header')!,
          'Create Collection',
        ),
      ),
    renaming: () => openManageDialog('First'),
  }
  const submitButtonOf = (dialog: Element) =>
    dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!

  describe.each(['creating', 'renaming'] as const)('when %s', (action) => {
    it.each(['Second ', '  Second', '   ', 'second', ' SECOND '])(
      'rejects "%s" and saves nothing',
      (typed) => {
        mountChannelsPage()
        const dialog = dialogFor[action]()
        if (action === 'creating') toggleChannel(dialog, 'Channel D')

        typeName(dialog, typed)

        expect(submitButtonOf(dialog).disabled).toBe(true)
        submitForm(dialog)
        expect(storedCollections()).toEqual(STORED)
      },
    )

    it('saves the name without surrounding spaces', () => {
      mountChannelsPage()
      const dialog = dialogFor[action]()
      if (action === 'creating') toggleChannel(dialog, 'Channel D')

      typeName(dialog, '  Padded  ')
      submitButtonOf(dialog).click()

      expect(storedNames()).toContain('Padded')
      expect(storedNames()).not.toContain('  Padded  ')
    })
  })

  it.each(['creating', 'renaming'] as const)(
    'treats an accent as a different name when %s',
    (action) => {
      mountChannelsPage({ ...STORED, Musica: channel('Channel D') })
      const dialog = dialogFor[action]()
      if (action === 'creating') toggleChannel(dialog, 'Channel D')

      typeName(dialog, 'Música')
      submitButtonOf(dialog).click()

      expect(storedNames()).toEqual(
        expect.arrayContaining(['Musica', 'Música']),
      )
    },
  )

  it('lets a collection change the case of its own name', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')

    typeName(dialog, 'second')
    submitButtonOf(dialog).click()

    expect(storedNames()).toEqual(['First', 'second', 'Third'])
  })

  it('still saves collections already stored as case variants', () => {
    mountChannelsPage({
      Games: channel('Channel A'),
      games: channel('Channel B'),
    })
    const dialog = openManageDialog('games')

    toggleChannel(dialog, 'Channel D')
    submitButtonOf(dialog).click()

    expect(storedNames()).toEqual(['Games', 'games'])
    expect(storedCollections().games).toHaveProperty(['Channel D'])
  })

  it('edits a collection stored with surrounding spaces, found by its stored name', () => {
    mountChannelsPage({ ' Legacy ': channel('Channel A') })
    const dialog = openManageDialog(' Legacy ')

    submitButtonOf(dialog).click()

    expect(storedNames()).toEqual(['Legacy'])
  })
})

describe('saving a collection with channels the page does not offer', () => {
  const unlisted = channel('Not Loaded Yet')

  it('keeps them through a rename', () => {
    mountChannelsPage({ Mixed: { ...channel('Channel A'), ...unlisted } })
    const dialog = openManageDialog('Mixed')

    typeName(dialog, 'Renamed')
    buttonByText(dialog, 'Save').click()

    expect(Object.keys(storedCollections().Renamed!)).toEqual([
      'Channel A',
      'Not Loaded Yet',
    ])
    expect(storedCollections().Renamed!['Not Loaded Yet']).toEqual(
      unlisted['Not Loaded Yet'],
    )
  })

  it('keeps them while an offered channel is unchecked and another added', () => {
    mountChannelsPage({ Mixed: { ...channel('Channel A'), ...unlisted } })
    const dialog = openManageDialog('Mixed')

    toggleChannel(dialog, 'Channel A')
    toggleChannel(dialog, 'Channel D')
    buttonByText(dialog, 'Save').click()

    expect(Object.keys(storedCollections().Mixed!)).toEqual([
      'Channel D',
      'Not Loaded Yet',
    ])
  })

  it('renames a collection whose channels are all unlisted', () => {
    mountChannelsPage({ Hidden: unlisted })
    const dialog = openManageDialog('Hidden')

    typeName(dialog, 'Renamed')
    buttonByText(dialog, 'Save').click()

    expect(storedCollections()).toEqual({ Renamed: unlisted })
  })

  it('keeps one that became a subscription after the dialog was built', () => {
    mountChannelsPage({ Mixed: { ...channel('Channel A'), ...unlisted } })
    collectionsState.subscribedChannels['Not Loaded Yet'] =
      unlisted['Not Loaded Yet']!
    const dialog = openManageDialog('Mixed')

    buttonByText(dialog, 'Save').click()

    expect(storedCollections().Mixed).toHaveProperty(['Not Loaded Yet'])
  })

  it('keeps a checked one that left the page after the dialog was built', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')
    collectionsState.subscribedChannelsElements = []

    buttonByText(dialog, 'Save').click()

    expect(storedCollections().First).toEqual(STORED.First)
  })
})

describe('focus after the list is rendered again', () => {
  it('returns to the saved collection', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')

    typeName(dialog, 'Renamed')
    buttonByText(dialog, 'Save').click()

    expect(document.activeElement).toBe(manageButton('Renamed'))
  })

  it.each([
    ['Second', 'Third'],
    ['Third', 'Second'],
  ])('moves from the deleted %s to %s', (deleted, neighbour) => {
    mountChannelsPage()

    confirmDeleteIn(openManageDialog(deleted))

    expect(document.activeElement).toBe(manageButton(neighbour))
  })

  it('moves to Create Collection when no collection is left', () => {
    mountChannelsPage({ Only: channel('Channel A') })

    confirmDeleteIn(openManageDialog('Only'))

    expect(document.activeElement).toBe(
      document.querySelector('.yt-collections__add-wrapper button'),
    )
  })
})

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

    confirmDeleteIn(dialog)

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
    advanceTime(500)
    deleteButtonOf(reopened).click()
    expect(storedCollections()).toEqual(STORED)
  })

  it('ignores a second click that comes too soon, as in a double click', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    const button = deleteButtonOf(dialog)

    button.click()
    advanceTime(499)
    button.click()

    expect(dialog.open).toBe(true)
    expect(button.hasAttribute('data-ytr-armed')).toBe(true)
    expect(storedCollections()).toEqual(STORED)

    advanceTime(1)
    button.click()

    expect(storedNames()).toEqual(['First', 'Third'])
  })

  it('does not let a held Enter confirm, however late the key repeats', () => {
    mountChannelsPage()
    const button = deleteButtonOf(openManageDialog('Second'))
    const pressEnterOnButton = (repeat: boolean) => {
      const keydown = new KeyboardEvent('keydown', {
        key: 'Enter',
        repeat,
        bubbles: true,
        cancelable: true,
      })
      if (button.dispatchEvent(keydown)) button.click()
    }

    pressEnterOnButton(false)
    advanceTime(600)
    pressEnterOnButton(true)

    expect(storedCollections()).toEqual(STORED)

    pressEnterOnButton(false)

    expect(storedNames()).toEqual(['First', 'Third'])
  })

  it('disarms when focus leaves the button', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    const button = deleteButtonOf(dialog)
    button.focus()
    button.click()

    dialog
      .querySelector<HTMLInputElement>("[data-name='collection-name'] input")!
      .focus()

    expectDisarmed(button)
  })

  it.each([
    '.ytr-dialog__title',
    "[data-name='collection-name'] input",
    '.ytr-dialog__content',
  ])('disarms on a click elsewhere in the dialog (%s)', (elsewhere) => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    deleteButtonOf(dialog).click()

    dialog.querySelector<HTMLElement>(elsewhere)!.click()

    expectDisarmed(deleteButtonOf(dialog))
  })

  it('stays armed on a click on its icon', () => {
    mountChannelsPage()
    const button = deleteButtonOf(openManageDialog('Second'))
    button.click()

    button.querySelector('img')!.click()

    expect(button.hasAttribute('data-ytr-armed')).toBe(true)
  })

  it('announces the armed state in a live region of the dialog', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    const status = dialog.querySelector('[role="status"]')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')

    deleteButtonOf(dialog).click()
    expect(status.textContent).toBe('Click again to delete')

    dialog.close()
    expect(status.textContent).toBe('')
  })
})
