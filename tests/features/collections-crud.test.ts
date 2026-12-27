import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCollapsible } from '../../src/components/collapsible-button'
import { refreshCollections } from '../../src/features/collections/list'
import { collectionsState } from '../../src/features/collections/state'
import { icons } from '../../src/utils/assets'
import { pressEnter } from '../implicit-submission'
import { WAIT } from '../wait'
import {
  buttonByText,
  createChannel,
  findConfirmationDialogs,
  confirmDeleteIn,
  findDeleteButton,
  readListedNames,
  mountChannelsPage,
  getMountedSignal,
  openConfirmationIn,
  openDialog,
  openManageDialog,
  resetCollectionsPage,
  STORED,
  readStoredCollections,
  readStoredNames,
  submitForm,
  toggleChannel,
  typeName,
  unmountCollectionsPage,
} from './collections-page'

beforeEach(resetCollectionsPage)

afterEach(unmountCollectionsPage)

describe('creating a collection', () => {
  it.each(['Fresh', 'constructor'])(
    'saves "%s" after the existing ones and lists it',
    (name) => {
      mountChannelsPage()
      const header = document.querySelector('.ytr-channel-collections__header')!
      const dialog = openDialog(buttonByText(header, 'Create collection'))
      const submit = buttonByText(
        dialog.querySelector('.ytr-dialog__buttons')!,
        'Create collection',
      )

      typeName(dialog, name)
      toggleChannel(dialog, 'Channel D')
      expect(submit.disabled).toBe(false)
      submit.click()

      expect(readStoredNames()).toEqual(['First', 'Second', 'Third', name])
      expect(readListedNames()).toEqual(['First', 'Second', 'Third', name])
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
    expect(readStoredCollections()).toEqual(STORED)
  })

  it('does nothing on a channel checkbox', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    typeName(dialog, 'Renamed')
    const checkbox = dialog.querySelector<HTMLInputElement>(
      '.ytr-mult-select__option input[type="checkbox"]',
    )!

    pressEnter(checkbox)

    expect(dialog.open).toBe(true)
    expect(readStoredCollections()).toEqual(STORED)
  })

  it('submits a valid form from the Name input', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    typeName(dialog, 'Renamed')

    pressEnter(textInput(dialog, 'collection-name'))

    expect(dialog.open).toBe(false)
    expect(readStoredNames()).toEqual(['First', 'Renamed', 'Third'])
  })
})

describe('unmounting the page', () => {
  const dialogCount = () => document.querySelectorAll('dialog.ytr-dialog').length

  it('keeps one dialog per collection however often a collection is saved', () => {
    mountChannelsPage()
    const initialCount = dialogCount()

    for (const name of ['First', 'Second']) {
      const dialog = openManageDialog(name)
      toggleChannel(dialog, 'Channel D')
      buttonByText(dialog, 'Save').click()
    }

    expect(initialCount).toBe(1 + Object.keys(STORED).length)
    expect(dialogCount()).toBe(initialCount)
  })

  it('removes the header, the list, every dialog and an open confirmation', () => {
    mountChannelsPage()
    const confirmation = openConfirmationIn(openManageDialog('Second'))
    expect(confirmation.open).toBe(true)

    unmountCollectionsPage()

    expect(dialogCount()).toBe(0)
    expect(confirmation.open).toBe(false)
    expect(
      document.querySelector('.ytr-channel-collections__header'),
    ).toBeNull()
    expect(document.querySelector('.yt-collections__collections')).toBeNull()
  })

  it('does not rebuild the list after a save that follows the unmount', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    unmountCollectionsPage()

    refreshCollections()

    expect(dialog.isConnected).toBe(false)
    expect(document.querySelector('.yt-collections__collections')).toBeNull()
  })
})

describe('updating a collection', () => {
  it('rejects renaming onto another collection, leaving both untouched', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')

    typeName(dialog, 'Second')

    submitForm(dialog)

    expect(buttonByText(dialog, 'Save').disabled).toBe(false)
    expect(dialog.open).toBe(true)
    expect(readStoredCollections()).toEqual(STORED)
  })

  it('keeps the position of a renamed collection', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')

    typeName(dialog, 'Renamed')
    buttonByText(dialog, 'Save').click()

    expect(readStoredNames()).toEqual(['First', 'Renamed', 'Third'])
    expect(readListedNames()).toEqual(['First', 'Renamed', 'Third'])
  })

  it('keeps the position of a collection whose channels change', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')

    toggleChannel(dialog, 'Channel D')
    buttonByText(dialog, 'Save').click()

    expect(readStoredNames()).toEqual(['First', 'Second', 'Third'])
    expect(Object.keys(readStoredCollections().First!)).toEqual([
      'Channel A',
      'Channel D',
    ])
  })
})

describe('deleting a collection', () => {
  it('is an icon button in the header, before the close button', () => {
    mountChannelsPage()

    const dialog = openManageDialog('Second')

    const button = findDeleteButton(dialog)
    expect(button.nextElementSibling?.classList).toContain(
      'ytr-dialog__close-button',
    )
    expect(button.type).toBe('button')
    expect(button.getAttribute('variant')).toBe('ghost')
    expect(button.getAttribute('size')).toBe('icon')
    expect(button.textContent).toBe('')
    expect(button.getAttribute('aria-label')).toBe('Delete collection')
    expect(button.title).toBe('Delete collection')
    expect(button.querySelector('img')!.src).toBe(icons.delete())
    expect(dialog.querySelector('.ytr-dialog__buttons')!.textContent).toBe(
      'CancelSave',
    )
  })

  it('opens a confirmation over "Manage collection" without deleting', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    expect(findConfirmationDialogs()).toEqual([])

    findDeleteButton(dialog).querySelector('img')!.click()

    const [confirmation, ...others] = findConfirmationDialogs()
    expect(others).toEqual([])
    expect(confirmation!.open).toBe(true)
    expect(dialog.open).toBe(true)
    expect(
      confirmation!.querySelector('.ytr-dialog__content')!.textContent,
    ).toBe(
      "Are you sure you want to delete the collection Second? This can't be undone.",
    )
    expect(
      confirmation!.querySelector('.ytr-collections__delete-message strong')!
        .textContent,
    ).toBe('Second')
    expect(confirmation!.classList.contains('ytr-dialog--compact')).toBe(true)
    expect(
      Array.from(
        confirmation!.querySelectorAll('.ytr-dialog__buttons button'),
        (button) => [button.textContent, button.getAttribute('variant')],
      ),
    ).toEqual([
      ['Cancel', 'default'],
      ['Delete', 'accent'],
    ])
    expect(readStoredCollections()).toEqual(STORED)
  })

  it('gives the initial focus of the confirmation to Cancel alone', () => {
    mountChannelsPage()

    const confirmation = openConfirmationIn(openManageDialog('Second'))

    expect(Array.from(confirmation.querySelectorAll('[autofocus]'))).toEqual([
      buttonByText(confirmation, 'Cancel'),
    ])
  })

  it('names the stored collection, not an unsaved rename', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    typeName(dialog, 'Typed')

    const confirmation = openConfirmationIn(dialog)

    expect(
      confirmation.querySelector('.ytr-collections__delete-message strong')!
        .textContent,
    ).toBe('Second')
    expect(confirmation.textContent).not.toContain('Typed')
  })

  it('shows a name with markup as text', () => {
    const nameWithMarkup = '<img src="x" onerror="alert(1)"> & "quoted"'
    mountChannelsPage({ [nameWithMarkup]: createChannel('Channel A') })

    const confirmation = openConfirmationIn(openManageDialog(nameWithMarkup))

    const message = confirmation.querySelector(
      '.ytr-collections__delete-message',
    )!
    const name = message.querySelector('strong')!
    expect(name.textContent).toBe(nameWithMarkup)
    expect(name.children).toHaveLength(0)
    expect(message.querySelector('img')).toBeNull()
  })

  it('deletes on Delete and refreshes the page and sidebar lists', async () => {
    mountChannelsPage()
    const sidebarList = document.createElement('div')
    sidebarList.classList.add('yt-collections__content')
    document.body.appendChild(
      createCollapsible(document.createElement('a'), sidebarList, {
        signal: getMountedSignal(),
      }),
    )
    const dialog = openManageDialog('Second')

    confirmDeleteIn(dialog)

    expect(dialog.open).toBe(false)
    await vi.waitFor(() => expect(findConfirmationDialogs()).toEqual([]), WAIT)
    expect(document.querySelector('dialog[open]')).toBeNull()
    expect(readStoredNames()).toEqual(['First', 'Third'])
    expect(Object.keys(collectionsState.collections!)).toEqual([
      'First',
      'Third',
    ])
    expect(readListedNames()).toEqual(['First', 'Third'])
    expect(
      Array.from(sidebarList.children, (item) => item.textContent),
    ).toEqual(['First', 'Third'])
  })

  it('does not send focus back to the trash button after Delete', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    let returnedToTrash = false
    findDeleteButton(dialog).addEventListener('focus', () => {
      returnedToTrash = true
    })

    confirmDeleteIn(dialog)

    expect(returnedToTrash).toBe(false)
  })

  describe.each<[string, (confirmation: HTMLDialogElement) => void]>([
    ['Cancel', (dialog) => buttonByText(dialog, 'Cancel').click()],
    ['a native close, as on Escape', (dialog) => dialog.close()],
    [
      'a backdrop click',
      (dialog) => {
        dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
        dialog.click()
      },
    ],
    [
      'the close button',
      (dialog) =>
        dialog
          .querySelector<HTMLElement>('.ytr-dialog__close-button')!
          .click(),
    ],
  ])('dismissing the confirmation with %s', (_, dismiss) => {
    it('removes only the confirmation and keeps the collection', async () => {
      mountChannelsPage()
      const dialog = openManageDialog('Second')
      const confirmation = openConfirmationIn(dialog)

      dismiss(confirmation)

      await vi.waitFor(
        () => expect(confirmation.isConnected).toBe(false),
        WAIT,
      )
      expect(dialog.open).toBe(true)
      expect(readStoredCollections()).toEqual(STORED)
      expect(readListedNames()).toEqual(['First', 'Second', 'Third'])
    })

    it('returns focus to the trash button', async () => {
      mountChannelsPage()
      const dialog = openManageDialog('Second')
      const confirmation = openConfirmationIn(dialog)
      buttonByText(confirmation, 'Cancel').focus()

      dismiss(confirmation)

      await vi.waitFor(
        () => expect(document.activeElement).toBe(findDeleteButton(dialog)),
        WAIT,
      )
    })
  })

  it('can be confirmed after an earlier Cancel', () => {
    mountChannelsPage()
    const dialog = openManageDialog('Second')
    buttonByText(openConfirmationIn(dialog), 'Cancel').click()

    confirmDeleteIn(dialog)

    expect(readStoredNames()).toEqual(['First', 'Third'])
  })
})
