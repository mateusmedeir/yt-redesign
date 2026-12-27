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

describe('delete confirmation wording', () => {
  it('puts the name where the page language wants it and never reads it as markup', () => {
    document.documentElement.lang = 'ko-KR'
    const button = createDeleteButton('<img src=x onerror=alert(1)>', () => {})
    document.body.appendChild(button)

    button.click()

    const message = document.querySelector(
      'dialog.ytr-dialog .ytr-collections__delete-message',
    )!
    expect((message.firstChild as Element).tagName).toBe('STRONG')
    expect(message.querySelector('img')).toBeNull()
    expect(message.textContent).toBe(
      '<img src=x onerror=alert(1)> 컬렉션을 삭제하시겠습니까? 이 작업은 취소할 수 없습니다.',
    )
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
