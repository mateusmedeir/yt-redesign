import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { collectionsState, saveCollections } from '../../src/features/collections/state'
import {
  buttonByText,
  errorUnder,
  channel,
  confirmDeleteIn,
  manageButton,
  mountChannelsPage,
  openDialog,
  openManageDialog,
  resetCollectionsPage,
  STORED,
  storedCollections,
  storedNames,
  submitForm,
  toggleChannel,
  typeName,
  unmountCollectionsPage,
} from './collections-page'

const DUPLICATE = 'A collection with this name already exists'
const REQUIRED = 'Collection name is required'

beforeEach(resetCollectionsPage)

afterEach(unmountCollectionsPage)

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
  const nameInput = (dialog: Element) =>
    dialog.querySelector<HTMLInputElement>("[data-name='collection-name'] input")!

  describe.each(['creating', 'renaming'] as const)('when %s', (action) => {
    it.each([
      ['Second ', DUPLICATE],
      ['  Second', DUPLICATE],
      ['   ', REQUIRED],
      ['second', DUPLICATE],
      [' SECOND ', DUPLICATE],
    ])('rejects "%s" under Name, keeps the dialog open and saves nothing', (typed, message) => {
      mountChannelsPage()
      const dialog = dialogFor[action]()
      if (action === 'creating') toggleChannel(dialog, 'Channel D')

      typeName(dialog, typed)
      submitForm(dialog)

      expect(submitButtonOf(dialog).disabled).toBe(false)
      expect(errorUnder(dialog, 'collection-name')).toBe(message)
      expect(dialog.open).toBe(true)
      expect(nameInput(dialog).value).toBe(typed)
      expect(document.activeElement).toBe(nameInput(dialog))
      expect(storedCollections()).toEqual(STORED)
    })

    it('shows nothing when the dialog opens, then clears the error once the name is fixed', () => {
      mountChannelsPage()
      const dialog = dialogFor[action]()
      expect(errorUnder(dialog, 'collection-name')).toBe('')

      typeName(dialog, 'Second')
      expect(errorUnder(dialog, 'collection-name')).toBe(DUPLICATE)
      expect(nameInput(dialog).getAttribute('aria-invalid')).toBe('true')

      typeName(dialog, 'Fresh')
      expect(errorUnder(dialog, 'collection-name')).toBe('')
      expect(nameInput(dialog).hasAttribute('aria-invalid')).toBe(false)
    })

    it('rejects a name longer than 100 characters', () => {
      mountChannelsPage()
      const dialog = dialogFor[action]()
      if (action === 'creating') toggleChannel(dialog, 'Channel D')

      typeName(dialog, 'x'.repeat(101))
      submitForm(dialog)

      expect(errorUnder(dialog, 'collection-name')).toBe(
        'Collection name must be 100 characters or fewer',
      )
      expect(storedCollections()).toEqual(STORED)

      typeName(dialog, ` ${'x'.repeat(100)} `)
      submitForm(dialog)

      expect(storedNames()).toContain('x'.repeat(100))
    })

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

  it('edits the channels of a collection stored with spaces next to one with the trimmed name', () => {
    mountChannelsPage({
      ' Legacy ': channel('Channel A'),
      Legacy: channel('Channel B'),
    })
    const dialog = openManageDialog(' Legacy ')

    toggleChannel(dialog, 'Channel D')
    submitForm(dialog)

    expect(dialog.open).toBe(false)
    expect(storedNames()).toEqual([' Legacy ', 'Legacy'])
    expect(Object.keys(storedCollections()[' Legacy ']!)).toEqual([
      'Channel A',
      'Channel D',
    ])
    expect(storedCollections().Legacy).toEqual(channel('Channel B'))
  })

  it('saves a collection whose unchanged stored name is longer than 100 characters', () => {
    const legacy = 'x'.repeat(120)
    mountChannelsPage({ [legacy]: channel('Channel A') })
    const dialog = openManageDialog(legacy)

    toggleChannel(dialog, 'Channel D')
    submitForm(dialog)

    expect(dialog.open).toBe(false)
    expect(Object.keys(storedCollections()[legacy]!)).toEqual([
      'Channel A',
      'Channel D',
    ])
  })

  it('still rejects changing a long stored name to another over-long name', () => {
    const legacy = 'x'.repeat(120)
    mountChannelsPage({ [legacy]: channel('Channel A') })
    const dialog = openManageDialog(legacy)

    typeName(dialog, 'y'.repeat(120))
    submitForm(dialog)

    expect(dialog.open).toBe(true)
    expect(storedNames()).toEqual([legacy])
  })

  it('counts a name by characters, not UTF-16 units', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')

    typeName(dialog, '😀'.repeat(60))
    submitForm(dialog)

    expect(storedNames()).toContain('😀'.repeat(60))
  })

  it('creates a collection from its own channels even when a collection is stored under an empty name', () => {
    mountChannelsPage({ ...STORED, '': channel('Not Loaded Yet') })
    const dialog = openDialog(
      buttonByText(
        document.querySelector('.ytr-channel-collections__header')!,
        'Create Collection',
      ),
    )

    typeName(dialog, 'Fresh')
    toggleChannel(dialog, 'Channel D')
    submitForm(dialog)

    expect(Object.keys(storedCollections().Fresh!)).toEqual(['Channel D'])
  })

  it('closes without saving or bringing back a collection deleted while its dialog was open', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')
    saveCollections({ Second: STORED.Second!, Third: STORED.Third! })
    typeName(dialog, 'Renamed')

    submitForm(dialog)

    expect(dialog.open).toBe(false)
    expect(storedNames()).toEqual(['Second', 'Third'])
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

describe('collections whose channels cannot be resolved on the page', () => {
  it.each(['creating', 'renaming'] as const)(
    'rejects %s one, shows the error under Channels and keeps the dialog open',
    (action) => {
      mountChannelsPage()
      const dialog =
        action === 'creating'
          ? openDialog(
              buttonByText(
                document.querySelector('.ytr-channel-collections__header')!,
                'Create Collection',
              ),
            )
          : openManageDialog('First')
      if (action === 'creating') typeName(dialog, 'Fresh')
      else toggleChannel(dialog, 'Channel A')
      toggleChannel(dialog, 'Channel D')
      collectionsState.subscribedChannelsElements = []

      submitForm(dialog)

      expect(errorUnder(dialog, 'collection-channels')).toBe(
        'The selected channels are not loaded on this page',
      )
      expect(dialog.open).toBe(true)
      expect(storedCollections()).toEqual(STORED)
    },
  )

  it('keeps the channel options closed over the error after a failed submit', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')
    toggleChannel(dialog, 'Channel A')

    submitForm(dialog)

    expect(errorUnder(dialog, 'collection-channels')).toBe(
      'Select at least one channel',
    )
    expect(
      dialog
        .querySelector("[data-name='collection-channels'] .ytr-mult-select")!
        .getAttribute('active'),
    ).not.toBe('true')
  })

  it('focuses the first invalid field and reports every error at once', () => {
    mountChannelsPage()
    const dialog = openDialog(
      buttonByText(
        document.querySelector('.ytr-channel-collections__header')!,
        'Create Collection',
      ),
    )

    submitForm(dialog)

    expect(errorUnder(dialog, 'collection-name')).toBe(
      'Collection name is required',
    )
    expect(errorUnder(dialog, 'collection-channels')).toBe(
      'Select at least one channel',
    )
    expect(document.activeElement).toBe(
      dialog.querySelector("[data-name='collection-name'] input"),
    )
  })

  it('clears the errors when the dialog is closed', () => {
    mountChannelsPage()
    const dialog = openManageDialog('First')
    typeName(dialog, 'Second')
    submitForm(dialog)

    dialog.close()

    expect(errorUnder(dialog, 'collection-name')).toBe('')
    expect(errorUnder(dialog, 'collection-channels')).toBe('')
  })
})
