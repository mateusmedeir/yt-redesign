import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { youtubeLocalStorageKeysBesidesCollectionsData } from './youtube-local-storage'

import { mountCollectionsHeader } from '../../src/features/collections/header'
import { renderCollectionsList } from '../../src/features/collections/list'
import { collectionsState } from '../../src/features/collections/state'
import subscriptions from '../../src/features/subscriptions'
import {
  takeCollectionsPageHandoff,
  writeCollectionsPageHandoff,
} from '../../src/storage/handoff'
import { pageState } from '../../src/utils/page-state'
import { WAIT } from '../wait'

const stored = () => fakeBrowser.storage.local.get(null)

beforeEach(() => {
  pageState.selectedCollection = null
  collectionsState.collections = null
})

describe('Collections page handoff', () => {
  let wrapper: Element

  beforeEach(() => {
    document.body.innerHTML = `
      <ytd-browse class="ytd-page-manager">
        <div id="header"><div id="page-header-container"></div></div>
        <div id="primary"><div></div></div>
      </ytd-browse>`
    wrapper = document.querySelector('ytd-browse')!
  })

  const mountPage = () => {
    mountCollectionsHeader(wrapper)
    renderCollectionsList(wrapper)
  }
  const openEditors = () =>
    Array.from(
      document.querySelectorAll<HTMLDialogElement>('dialog[open]'),
    ).map(
      (dialog) =>
        dialog.querySelector<HTMLInputElement>(
          "[data-name='collection-name'] input",
        )!.value,
    )

  // happy-dom caches `:checked` matches across property changes.
  const checkedTab = () =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>('.ytr-tabs input'),
    ).find((input) => input.checked)!.value

  it('opens on Channels without a request', async () => {
    mountCollectionsHeader(wrapper)
    await takeCollectionsPageHandoff()

    expect(checkedTab()).toBe('channels')
  })

  it('opens on Collections when requested, and consumes the request', async () => {
    await writeCollectionsPageHandoff()

    mountCollectionsHeader(wrapper)

    await vi.waitFor(() => expect(checkedTab()).toBe('collections'), WAIT)
    expect(await stored()).not.toHaveProperty('collectionsPageHandoff')
  })

  it.each(['first render', 'already rendered'])(
    'opens the editor of the requested collection only, once (%s)',
    async (state) => {
      collectionsState.collections = { Gaming: {}, 'Say "hi"': {} }
      if (state === 'already rendered') {
        mountPage()
        await takeCollectionsPageHandoff()
      }
      await writeCollectionsPageHandoff('Say "hi"')

      mountPage()

      await vi.waitFor(
        () => expect(openEditors()).toEqual(['Say "hi"']),
        WAIT,
      )
      document.querySelector<HTMLDialogElement>('dialog[open]')!.close()
      mountPage()
      await takeCollectionsPageHandoff()
      expect(openEditors()).toEqual([])
    },
  )

  it('ignores youtube.com localStorage when deciding what to edit', async () => {
    collectionsState.collections = { Gaming: {} }
    localStorage.setItem('ytr-collection-to-edit', 'Gaming')

    mountPage()
    await takeCollectionsPageHandoff()

    expect(openEditors()).toEqual([])
  })

  it('switches a header that is already there, then back to Channels', async () => {
    mountCollectionsHeader(wrapper)
    await takeCollectionsPageHandoff()

    await writeCollectionsPageHandoff()
    mountCollectionsHeader(wrapper)
    await vi.waitFor(() => expect(checkedTab()).toBe('collections'), WAIT)

    mountCollectionsHeader(wrapper)
    expect(checkedTab()).toBe('channels')
    expect(
      document.querySelectorAll('.ytr-channel-collections__header'),
    ).toHaveLength(1)
  })
})

describe('Subscriptions page, selected collection', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <ytd-browse page-subtype="subscriptions">
        <div><div id="contents" class="ytd-rich-grid-renderer"></div></div>
      </ytd-browse>`
  })

  const mount = () =>
    subscriptions.mount({
      signal: new AbortController().signal,
      route: 'subscriptions',
    })
  const header = () => document.querySelector('.ytr-subscriptions__header')!
  const videos = () => document.querySelector('#contents')!

  it('filters by the collection selected in the sidebar', () => {
    pageState.selectedCollection = 'Gaming'

    mount()

    expect(header().getAttribute('collection-selected')).toBe('Gaming')
    expect(videos().getAttribute('collection-selected')).toBe('Gaming')
    expect(pageState.lastSelectedCollection).toBe('Gaming')
  })

  it('shows everything without a selection, ignoring youtube.com localStorage', () => {
    localStorage.setItem('yt-collection-selected', 'Old')

    mount()

    expect(header().getAttribute('is-collection-selected')).toBe('false')
    expect(videos().getAttribute('collection-selected')).toBe('')
    expect(pageState.lastSelectedCollection).toBeNull()
  })

  it('saves the request, with the collection to edit, before Manage Collections navigates', async () => {
    pageState.selectedCollection = 'Gaming'
    mount()
    let storedAtNavigation: ReturnType<typeof stored> | undefined
    const assign = vi
      .spyOn(window.location, 'href', 'set')
      .mockImplementation(() => {
        storedAtNavigation = stored()
      })

    document
      .querySelector<HTMLElement>('.ytr-subscriptions__manage-collection')!
      .click()
    expect(assign).not.toHaveBeenCalled()
    await vi.waitFor(
      () => expect(assign).toHaveBeenCalledWith('/feed/channels'),
      WAIT,
    )

    expect(await storedAtNavigation).toMatchObject({
      collectionsPageHandoff: { collectionToEdit: 'Gaming' },
    })
    expect(youtubeLocalStorageKeysBesidesCollectionsData()).toEqual([])
  })
})
