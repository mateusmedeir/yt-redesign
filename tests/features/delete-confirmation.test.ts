import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  confirmationDialogs,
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
    expect(confirmationDialogs()).toEqual([confirmation])
  })
})
