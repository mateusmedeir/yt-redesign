import { expect } from 'vitest'

import collectionsFeature from '../../src/features/collections'
import {
  type Collections,
  collectionsState,
} from '../../src/features/collections/state'
import { fillChannelAvatars, loadFourChannelsPage } from '../channels-page'
import { PLACEHOLDER_AVATAR } from '../page'

export function createChannel(name: string) {
  return {
    [name]: {
      subscribers: '1K',
      img: PLACEHOLDER_AVATAR,
      url: 'https://www.youtube.com/@channel',
    },
  }
}

export const STORED: Collections = {
  First: createChannel('Channel A'),
  Second: createChannel('Channel B'),
  Third: createChannel('Channel C'),
}

let mounted: AbortController

export function getMountedSignal(): AbortSignal {
  return mounted.signal
}

export function findDeleteButton(dialog: Element) {
  return dialog.querySelector<HTMLButtonElement>(
    '.ytr-dialog__header-actions .ytr-collections__delete',
  )!
}

export function findConfirmationDialogs() {
  return Array.from(
    document.querySelectorAll<HTMLDialogElement>('dialog.ytr-dialog'),
  ).filter(
    (dialog) =>
      dialog.querySelector('.ytr-dialog__title')!.textContent ===
      'Delete collection',
  )
}

export function openConfirmationIn(dialog: Element): HTMLDialogElement {
  findDeleteButton(dialog).click()
  return findConfirmationDialogs().at(-1)!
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

export function unmountCollectionsPage() {
  mounted.abort()
}

export function mountChannelsPage(stored: Collections = STORED): void {
  localStorage.setItem('ytr-collections-names-migrated', '1')
  localStorage.setItem('yt-collections', JSON.stringify(stored))
  loadFourChannelsPage()
  fillChannelAvatars()
  expect(
    collectionsFeature.mount({ route: 'collections', signal: mounted.signal }),
  ).toBe(true)
}

export function readStoredCollections(): Collections {
  return JSON.parse(localStorage.getItem('yt-collections')!)
}

export function readStoredNames() {
  return Object.keys(readStoredCollections())
}

export function readListedNames() {
  return Array.from(
    document.querySelectorAll('.yt-collection__title'),
    (title) => title.textContent,
  )
}

export function buttonByText(scope: Element, text: string): HTMLButtonElement {
  return Array.from(scope.querySelectorAll('button')).find(
    (button) => button.textContent === text,
  )!
}

export function openDialog(trigger: HTMLElement): HTMLDialogElement {
  trigger.click()
  return document.querySelector<HTMLDialogElement>('dialog[open]')!
}

export function findManageButton(name: string) {
  return buttonByText(
    Array.from(document.querySelectorAll('.yt-collections__collection')).find(
      (collection) => collection.getAttribute('collection-name') === name,
    )!,
    'Manage Collection',
  )
}

export function openManageDialog(name: string) {
  return openDialog(findManageButton(name))
}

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

export function submitForm(dialog: Element) {
  dialog.querySelector('form')!.requestSubmit()
}

export function readFieldError(dialog: Element, field: string) {
  return dialog.querySelector(`[data-name='${field}'] .ytr-field__error`)!
    .textContent
}
