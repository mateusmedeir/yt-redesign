import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createDeleteButton } from '../../src/features/collections/delete-button'
import {
  findConfirmationDialogs,
  mountChannelsPage,
  openConfirmationIn,
  openManageDialog,
  resetCollectionsPage,
  unmountCollectionsPage,
} from './collections-page'

beforeEach(resetCollectionsPage)

afterEach(unmountCollectionsPage)

describe('delete confirmation accessibility', () => {
  it('is named by its title and described by its message', () => {
    mountChannelsPage()
    const confirmation = openConfirmationIn(openManageDialog('Second'))

    const title = confirmation.querySelector('.ytr-dialog__title')!
    const message = confirmation.querySelector(
      '.ytr-collections__delete-message',
    )!
    expect(confirmation.getAttribute('aria-labelledby')).toBe(title.id)
    expect(message.id).not.toBe('')
    expect(confirmation.getAttribute('aria-describedby')).toBe(message.id)
    expect(findConfirmationDialogs()).toEqual([confirmation])
  })
})

describe('delete confirmation and the abort signal', () => {
  it('does not open once the signal is aborted', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const button = createDeleteButton('Second', () => {}, AbortSignal.abort())
    document.body.appendChild(button)

    button.click()

    expect(showModal).not.toHaveBeenCalled()
    expect(findConfirmationDialogs()).toEqual([])
  })

  it('does not send focus back to the trigger when the abort closes it', () => {
    const controller = new AbortController()
    const button = createDeleteButton('Second', () => {}, controller.signal)
    document.body.appendChild(button)
    button.click()
    expect(findConfirmationDialogs()).toHaveLength(1)

    controller.abort()

    expect(document.activeElement).not.toBe(button)
  })
})
