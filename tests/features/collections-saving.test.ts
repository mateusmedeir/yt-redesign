import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { collectionsState } from '../../src/features/collections/state'
import {
  buttonByText,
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
