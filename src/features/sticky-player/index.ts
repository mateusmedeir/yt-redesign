import { icons } from '../../utils/assets'
import { defineFeature } from '../types'

function toggleStickyPlayer(): void {
  const primaryInner = document.getElementById('primary-inner')
  // TODO(phase-2): throws when there is no #player (outside the watch page).
  const player = document.getElementById('player')!
  const playerContainer = player.querySelector('#player-container')
  const playerContainerInner = player.querySelector('#player-container-inner')
  const video = player.querySelector('video')

  if (primaryInner && playerContainer && playerContainerInner && video) {
    primaryInner.classList.toggle('primary-inner--sticky')
    player.classList.toggle('player--sticky')
    playerContainer.classList.toggle('player__container--sticky')
    playerContainerInner.classList.toggle('player__container-inner--sticky')
    video.classList.toggle('player__video--sticky')
  }
}

function mountStickyPlayerButton(): boolean {
  if (document.querySelector('.ytp-sticky-player')) return true

  const playerRightControls =
    document.getElementsByClassName('ytp-right-controls')[0]
  if (!playerRightControls) return false

  // TODO(phase-2): sets a plain property, not the style; it has no effect.
  Object.assign(playerRightControls, { display: 'flex' })

  const stickyButton = document.createElement('button')
  stickyButton.classList.add('ytp-sticky-player', 'ytp-button')
  stickyButton.title = 'Sticky (s)'

  const stickyDiv = document.createElement('div')
  stickyDiv.classList.add('ytp-sticky-player__content')

  const stickyIcon = document.createElement('img')
  stickyIcon.classList.add('ytp-sticky-player__icon')
  stickyIcon.src = icons.stickyPlayer()

  stickyButton.appendChild(stickyDiv)
  stickyDiv.appendChild(stickyIcon)

  stickyButton.addEventListener('click', () => {
    toggleStickyPlayer()
  })

  playerRightControls.insertBefore(
    stickyButton,
    // `null` appends, as an out-of-range child did.
    playerRightControls.children[4] ?? null,
  )

  return true
}

/** The `s` shortcut. Listens on every page from the moment the script loads. */
export function registerStickyPlayerShortcut(signal: AbortSignal): void {
  window.addEventListener(
    'keydown',
    (event) => {
      // TODO(phase-2): fires outside /watch, with modifiers and in selects.
      if (event.key !== 's') return

      const target = event.target as HTMLElement

      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable

      if (!isInput) {
        toggleStickyPlayer()
      }
    },
    { signal },
  )
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayerButton,
})
