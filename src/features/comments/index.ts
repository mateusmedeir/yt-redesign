import { icons } from '../../utils/assets'
import { defineFeature, type FeatureContext } from '../types'
import { parseReplyCount } from './parse'

const THREAD = 'ytd-comment-thread-renderer'
const OWN_REPLIES_EXPANDER =
  ':scope > #replies:not([hidden]) > ytd-comment-replies-renderer > #expander'
const HIDDEN = 'yt-watch-comment__expander--hidden'

interface CommentControls {
  toolbar: Element
  likeButton: Element
  dislikeButton: Element
  replyButton: Element
}

interface RepliesExpander {
  count: string
  moreButton: HTMLElement
  lessButton: HTMLElement
}

function findToolbar(comment: Element): Element | null {
  return comment.querySelector(
    comment.matches(THREAD)
      ? ':scope > #comment-container #toolbar'
      : '#toolbar',
  )
}

function findCommentControls(comment: Element): CommentControls | null {
  const toolbar = findToolbar(comment)
  const likeButton = toolbar?.querySelector('#like-button')
  const dislikeButton = toolbar?.querySelector('#dislike-button')
  const replyButton = toolbar?.querySelector('#reply-button-end')
  if (!toolbar || !likeButton || !dislikeButton || !replyButton) return null

  return { toolbar, likeButton, dislikeButton, replyButton }
}

function readButtonLabel(button: Element | null): string | null | undefined {
  return (
    button?.querySelector('span[role="text"]')?.textContent?.trim() ||
    button?.getAttribute('aria-label') ||
    button?.textContent
  )
}

function findRepliesExpander(comment: Element): RepliesExpander | null {
  const expander = comment.querySelector(OWN_REPLIES_EXPANDER)
  const moreButton = expander?.querySelector<HTMLElement>('#more-replies')
  const lessButton = expander?.querySelector<HTMLElement>('#less-replies')
  if (!moreButton || !lessButton) return null

  const count = parseReplyCount(
    readButtonLabel(moreButton.querySelector('button')),
  )
  if (!count) return null

  return { count, moreButton, lessButton }
}

function createRateButtons({
  toolbar,
  likeButton,
  dislikeButton,
}: CommentControls): HTMLDivElement {
  const likeCount = toolbar.querySelector('#vote-count-middle')

  const likeDislikeWrapper = document.createElement('div')
  likeDislikeWrapper.classList.add('yt-watch-comment__buttons')

  dislikeButton.classList.add(
    'yt-watch-comment__button',
    'yt-watch-comment__button-icon',
  )

  const likeWrapper = document.createElement('div')
  likeWrapper.classList.add(
    'yt-watch-comment__button',
    'yt-watch-comment__button-icon',
  )
  likeWrapper.appendChild(likeButton)
  if (likeCount) likeWrapper.appendChild(likeCount)

  likeDislikeWrapper.appendChild(likeWrapper)
  likeDislikeWrapper.appendChild(dislikeButton)

  return likeDislikeWrapper
}

function createExpanderButton(): HTMLDivElement {
  const expanderButton = document.createElement('div')
  expanderButton.classList.add(
    'yt-watch-comment__button',
    'yt-watch-comment__button-icon',
    'yt-watch-comment__expander',
    HIDDEN,
  )

  const expanderButtonIcon = document.createElement('span')
  expanderButtonIcon.classList.add('ytr-watch-comment__expander-icon')
  expanderButtonIcon.setAttribute('aria-hidden', 'true')
  expanderButtonIcon.style.setProperty(
    '--ytr-comments-icon',
    `url("${icons.comments()}")`,
  )
  expanderButton.appendChild(expanderButtonIcon)

  expanderButton.appendChild(document.createElement('p'))

  return expanderButton
}

function createReplyButtons({ replyButton }: CommentControls): HTMLDivElement {
  const replyAndMoreRepliesWrapper = document.createElement('div')
  replyAndMoreRepliesWrapper.classList.add('yt-watch-comment__buttons')

  replyButton.classList.add('yt-watch-comment__button')
  replyAndMoreRepliesWrapper.appendChild(createExpanderButton())
  replyAndMoreRepliesWrapper.appendChild(replyButton)

  return replyAndMoreRepliesWrapper
}

function syncRepliesPill(comment: Element): void {
  const pill = findToolbar(comment)?.querySelector('.yt-watch-comment__expander')
  const pillCount = pill?.querySelector('p')
  if (!pill || !pillCount) return

  const repliesExpander = findRepliesExpander(comment)
  const hasPill = repliesExpander !== null
  const count = repliesExpander?.count ?? ''
  if (pillCount.textContent !== count) pillCount.textContent = count

  pill.classList.toggle(HIDDEN, !hasPill)
  comment.classList.toggle('ytr-comment-with-replies-pill', hasPill)
  comment
    .querySelector(`${OWN_REPLIES_EXPANDER} > .expander-header`)
    ?.classList.toggle(HIDDEN, hasPill)
}

function toggleReplies({ target }: Event): void {
  if (!(target instanceof Element)) return

  const comment = target
    .closest('.yt-watch-comment__expander')
    ?.closest('.yt-watch-comment')
  const repliesExpander = comment && findRepliesExpander(comment)
  if (!repliesExpander) return

  const { moreButton, lessButton } = repliesExpander
  if (moreButton.hidden) lessButton.click()
  else moreButton.click()
}

function decorateComment(comment: Element): void {
  const controls = findCommentControls(comment)
  if (!controls) return

  comment.classList.add('yt-watch-comment')

  const creatorHeart = controls.toolbar.querySelector('#creator-heart')

  const buttonsWrapper = document.createElement('div')
  buttonsWrapper.classList.add('yt-watch-comment__buttons-wrapper')

  const likeDislikeWrapper = createRateButtons(controls)
  const replyAndMoreRepliesWrapper = createReplyButtons(controls)

  buttonsWrapper.appendChild(likeDislikeWrapper)
  if (creatorHeart && creatorHeart.children.length > 0)
    buttonsWrapper.appendChild(creatorHeart)
  buttonsWrapper.appendChild(replyAndMoreRepliesWrapper)
  controls.toolbar.appendChild(buttonsWrapper)
}

function decorateComments(commentsWrapper: Element): void {
  commentsWrapper
    .querySelectorAll(
      `${THREAD}:not(.yt-watch-comment), #expander-contents ytd-comment-view-model:not(.yt-watch-comment)`,
    )
    .forEach(decorateComment)

  commentsWrapper.querySelectorAll('.yt-watch-comment').forEach(syncRepliesPill)
}

const observedWrappers = new WeakSet<Element>()

function observeComments(commentsWrapper: Element, signal: AbortSignal): void {
  if (signal.aborted || observedWrappers.has(commentsWrapper)) return

  observedWrappers.add(commentsWrapper)

  const commentsObserver = new MutationObserver(() => {
    decorateComments(commentsWrapper)
  })

  commentsObserver.observe(commentsWrapper, { childList: true, subtree: true })
  commentsWrapper.addEventListener('click', toggleReplies, {
    signal,
    capture: true,
  })
  signal.addEventListener(
    'abort',
    () => {
      commentsObserver.disconnect()
      observedWrappers.delete(commentsWrapper)
    },
    { once: true },
  )
}

function mountComments({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const commentsWrapper = document.querySelector('ytd-comments#comments')
  if (!commentsWrapper) return false

  decorateComments(commentsWrapper)
  observeComments(commentsWrapper, signal)

  return true
}

export default defineFeature({
  name: 'comments',
  routes: ['watch'],
  mount: mountComments,
})
