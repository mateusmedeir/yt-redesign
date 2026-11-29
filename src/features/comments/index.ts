import { icons } from '../../utils/assets'
import { defineFeature, type FeatureContext } from '../types'
import { parseReplyCount } from './parse'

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

function findCommentControls(comment: Element): CommentControls | null {
  const toolbar = comment.querySelector('#toolbar')
  const likeButton = toolbar?.querySelector('#like-button')
  const dislikeButton = toolbar?.querySelector('#dislike-button')
  const replyButton = toolbar?.querySelector('#reply-button-end')
  if (!toolbar || !likeButton || !dislikeButton || !replyButton) return null

  return { toolbar, likeButton, dislikeButton, replyButton }
}

function findRepliesExpander(comment: Element): RepliesExpander | null {
  const moreButton = comment.querySelector<HTMLElement>('#more-replies')
  const lessButton = comment.querySelector<HTMLElement>('#less-replies')
  const count = parseReplyCount(
    moreButton?.querySelector('button')?.textContent,
  )
  if (!moreButton || !lessButton || !count) return null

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

function createExpanderButton(replyCount: string): HTMLDivElement {
  const expanderButton = document.createElement('div')
  expanderButton.classList.add(
    'yt-watch-comment__button',
    'yt-watch-comment__button-icon',
    'yt-watch-comment__expander',
  )

  const expanderButtonIcon = document.createElement('img')
  expanderButtonIcon.src = icons.comments()
  expanderButton.appendChild(expanderButtonIcon)

  const expanderButtonText = document.createElement('p')
  expanderButtonText.textContent = replyCount
  expanderButton.appendChild(expanderButtonText)

  return expanderButton
}

function createReplyButtons(
  comment: Element,
  { replyButton }: CommentControls,
): HTMLDivElement {
  const repliesExpander = findRepliesExpander(comment)

  const replyAndMoreRepliesWrapper = document.createElement('div')
  replyAndMoreRepliesWrapper.classList.add('yt-watch-comment__buttons')

  const expanderButton = createExpanderButton(repliesExpander?.count ?? '')

  replyButton.classList.add('yt-watch-comment__button')
  replyAndMoreRepliesWrapper.appendChild(expanderButton)
  replyAndMoreRepliesWrapper.appendChild(replyButton)

  if (!repliesExpander) {
    expanderButton.classList.add('yt-watch-comment__expander--hidden')
    return replyAndMoreRepliesWrapper
  }

  comment.classList.add('ytr-comment-with-replies-pill')
  comment
    .querySelector('.expander-header')
    ?.classList.add('yt-watch-comment__expander--hidden')

  const { moreButton, lessButton } = repliesExpander
  expanderButton.addEventListener('click', () => {
    if (moreButton.hidden) lessButton.click()
    else moreButton.click()
  })

  return replyAndMoreRepliesWrapper
}

function decorateComment(comment: Element): void {
  const controls = findCommentControls(comment)
  if (!controls) return

  comment.classList.add('yt-watch-comment')

  const creatorHeart = controls.toolbar.querySelector('#creator-heart')

  const buttonsWrapper = document.createElement('div')
  buttonsWrapper.classList.add('yt-watch-comment__buttons-wrapper')

  const likeDislikeWrapper = createRateButtons(controls)
  const replyAndMoreRepliesWrapper = createReplyButtons(comment, controls)

  buttonsWrapper.appendChild(likeDislikeWrapper)
  if (creatorHeart && creatorHeart.children.length > 0)
    buttonsWrapper.appendChild(creatorHeart)
  buttonsWrapper.appendChild(replyAndMoreRepliesWrapper)
  controls.toolbar.appendChild(buttonsWrapper)
}

function decorateComments(commentsWrapper: Element): void {
  commentsWrapper
    .querySelectorAll(
      'ytd-comment-thread-renderer:not(.yt-watch-comment), #expander-contents ytd-comment-view-model:not(.yt-watch-comment)',
    )
    .forEach(decorateComment)
}

const observedWrappers = new WeakSet<Element>()

function observeComments(commentsWrapper: Element, signal: AbortSignal): void {
  if (signal.aborted || observedWrappers.has(commentsWrapper)) return

  observedWrappers.add(commentsWrapper)

  const commentsObserver = new MutationObserver(() => {
    decorateComments(commentsWrapper)
  })

  commentsObserver.observe(commentsWrapper, { childList: true, subtree: true })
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
