import { icons } from '../../utils/assets'
import { defineFeature } from '../types'

function createRateButtons(toolbar: Element): HTMLDivElement {
  const likeButton = toolbar.querySelector('#like-button')
  const likeCount = toolbar.querySelector('#vote-count-middle')
  const dislikeButton = toolbar.querySelector('#dislike-button')

  const likeDislikeWrapper = document.createElement('div')
  likeDislikeWrapper.classList.add('yt-watch-comment__buttons')

  // TODO(phase-2): throws when the like or dislike button is missing.
  dislikeButton!.classList.add('yt-watch-comment__button')
  dislikeButton!.classList.add('yt-watch-comment__button-icon')

  const likeWrapper = document.createElement('div')
  likeWrapper.classList.add('yt-watch-comment__button')
  likeWrapper.classList.add('yt-watch-comment__button-icon')
  likeWrapper.appendChild(likeButton!)
  if (likeCount) likeWrapper.appendChild(likeCount)

  likeDislikeWrapper.appendChild(likeWrapper)
  likeDislikeWrapper.appendChild(dislikeButton!)

  return likeDislikeWrapper
}

function createReplyButtons(
  comment: Element,
  toolbar: Element,
): HTMLDivElement {
  const replyButton = toolbar.querySelector('#reply-button-end')
  const moreRepliesButton = comment.querySelector<HTMLElement>('#more-replies')
  const expanderHeader = comment.querySelector('.expander-header')
  const lessRepliesButton = comment.querySelector<HTMLElement>('#less-replies')

  const replyAndMoreRepliesWrapper = document.createElement('div')
  replyAndMoreRepliesWrapper.classList.add('yt-watch-comment__buttons')

  // TODO(phase-2): throws when there is no reply button.
  replyButton!.parentElement!.removeChild(replyButton!)
  replyButton!.classList.add('yt-watch-comment__button')

  const expanderButton = document.createElement('div')
  expanderButton.classList.add('yt-watch-comment__button')
  expanderButton.classList.add('yt-watch-comment__button-icon')
  expanderButton.classList.add('yt-watch-comment__expander')

  const expanderButtonIcon = document.createElement('img')
  expanderButtonIcon.src = icons.comments()
  expanderButton.appendChild(expanderButtonIcon)

  const expanderButtonText = document.createElement('p')
  // TODO(phase-2): locale-dependent (first word), throws without the span, and
  // writes "undefined" into the hidden expander when there are no replies.
  expanderButtonText.textContent = moreRepliesButton
    ?.querySelector('.yt-spec-button-shape-next__button-text-content span')!
    .textContent.split(' ')[0] as string
  expanderButton.appendChild(expanderButtonText)

  replyAndMoreRepliesWrapper.appendChild(expanderButton)
  replyAndMoreRepliesWrapper.appendChild(replyButton!)

  if (moreRepliesButton == null) {
    expanderButton.classList.add('yt-watch-comment__expander--hidden')
  } else {
    expanderHeader?.classList.add('yt-watch-comment__expander--hidden')

    expanderButton.addEventListener('click', () => {
      if (!moreRepliesButton.hidden) moreRepliesButton.click()
      // TODO(phase-2): throws when there is no #less-replies.
      else lessRepliesButton!.click()
    })
  }

  return replyAndMoreRepliesWrapper
}

function decorateComments(commentsWrapper: Element): void {
  const comments = commentsWrapper.querySelectorAll(
    'ytd-comment-thread-renderer:not(.yt-watch-comment), #expander-contents ytd-comment-view-model:not(.yt-watch-comment)',
  )

  comments.forEach((comment) => {
    const toolbar = comment.querySelector('#toolbar')
    if (!toolbar) return

    comment.classList.add('yt-watch-comment')

    const creatorHeart = toolbar.querySelector('#creator-heart')

    const buttonsWrapper = document.createElement('div')
    buttonsWrapper.classList.add('yt-watch-comment__buttons-wrapper')

    const likeDislikeWrapper = createRateButtons(toolbar)
    const replyAndMoreRepliesWrapper = createReplyButtons(comment, toolbar)

    buttonsWrapper.appendChild(likeDislikeWrapper)
    // TODO(phase-2): throws when there is no #creator-heart.
    if (creatorHeart!.children.length > 0)
      buttonsWrapper.appendChild(creatorHeart!)
    buttonsWrapper.appendChild(replyAndMoreRepliesWrapper)
    toolbar.appendChild(buttonsWrapper)
  })
}

let commentsObserved = false

function mountComments(): boolean {
  if (commentsObserved) return true

  const commentsWrapper = document.querySelector('ytd-comments#comments')
  if (!commentsWrapper) return false

  commentsObserved = true

  // Never disconnected: comments keep loading while the page is open.
  const commentsObserver = new MutationObserver(() => {
    decorateComments(commentsWrapper)
  })

  commentsObserver.observe(commentsWrapper, {
    childList: true,
    subtree: true,
    attributes: true,
  })

  return true
}

export default defineFeature({
  name: 'comments',
  routes: ['watch'],
  mount: mountComments,
})
