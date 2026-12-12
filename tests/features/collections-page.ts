import { expect } from 'vitest'

import collectionsFeature from '../../src/features/collections'
import {
  type Collections,
  collectionsState,
} from '../../src/features/collections/state'
import { FOUR_CHANNELS_PAGE, loadPage } from '../channels-page'

const PLACEHOLDER_AVATAR =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='

export const channel = (name: string) => ({
  [name]: {
    subscribers: '1K',
    img: PLACEHOLDER_AVATAR,
    url: 'https://www.youtube.com/@channel',
  },
})

export const STORED: Collections = {
  First: channel('Channel A'),
  Second: channel('Channel B'),
  Third: channel('Channel C'),
}

export let mounted: AbortController

export const deleteButtonOf = (dialog: Element) =>
  dialog.querySelector<HTMLButtonElement>(
    '.ytr-dialog__header-actions .ytr-collections__delete',
  )!

export const confirmationDialogs = () =>
  Array.from(
    document.querySelectorAll<HTMLDialogElement>('dialog.ytr-dialog'),
  ).filter(
    (dialog) =>
      dialog.querySelector('.ytr-dialog__title')!.textContent ===
      'Delete collection',
  )

export function openConfirmationIn(dialog: Element): HTMLDialogElement {
  deleteButtonOf(dialog).click()
  return confirmationDialogs().at(-1)!
}

export function confirmDeleteIn(dialog: Element): void {
  buttonByText(openConfirmationIn(dialog), 'Delete').click()
}

export function resetCollectionsPage(): void {
  mounted = new AbortController()
  collectionsState.collections = null
  collectionsState.subscribedChannels = {}
  collectionsState.subscribedChannelsElements = []
}

export const unmountCollectionsPage = () => mounted.abort()

export function mountChannelsPage(stored: Collections = STORED): void {
  localStorage.setItem('ytr-collections-names-migrated', '1')
  localStorage.setItem('yt-collections', JSON.stringify(stored))
  loadPage(FOUR_CHANNELS_PAGE)
  document
    .querySelectorAll<HTMLImageElement>('ytd-channel-renderer #avatar img')
    .forEach((img) => {
      img.src = PLACEHOLDER_AVATAR
    })
  expect(
    collectionsFeature.mount({ route: 'collections', signal: mounted.signal }),
  ).toBe(true)
}

export const storedCollections = (): Collections =>
  JSON.parse(localStorage.getItem('yt-collections')!)

export const storedNames = () => Object.keys(storedCollections())

export const listedNames = () =>
  Array.from(
    document.querySelectorAll('.yt-collection__title'),
    (title) => title.textContent,
  )

export function buttonByText(scope: Element, text: string): HTMLButtonElement {
  return Array.from(scope.querySelectorAll('button')).find(
    (button) => button.textContent === text,
  )!
}

export function openDialog(trigger: HTMLElement): HTMLDialogElement {
  trigger.click()
  return document.querySelector<HTMLDialogElement>('dialog[open]')!
}

export const manageButton = (name: string) =>
  buttonByText(
    Array.from(document.querySelectorAll('.yt-collections__collection')).find(
      (collection) => collection.getAttribute('collection-name') === name,
    )!,
    'Manage Collection',
  )

export const openManageDialog = (name: string) => openDialog(manageButton(name))

export function typeName(dialog: Element, name: string): void {
  const input = dialog.querySelector<HTMLInputElement>(
    "[data-name='collection-name'] input",
  )!
  input.value = name
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

export function toggleChannel(dialog: Element, channelName: string): void {
  dialog
    .querySelector<HTMLInputElement>(
      `.ytr-mult-select__option input[value="${CSS.escape(channelName)}"]`,
    )!
    .click()
}

export const submitForm = (dialog: Element) =>
  dialog.querySelector('form')!.requestSubmit()

export const errorUnder = (dialog: Element, field: string) =>
  dialog.querySelector(`[data-name='${field}'] .ytr-field__error`)!
    .textContent
