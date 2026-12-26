import { icons } from '../../utils/assets'
import { findClosestOwn, queryOwn, queryOwnAll } from '../../utils/dom'
import { matches, PROBE, q, qAll } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { parseReplyCount } from './parse'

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
  return q(
    matches('comments.thread', comment)
      ? 'comments.threadToolbar'
      : 'comments.replyToolbar',
    comment,
    PROBE,
  )
}

function findCommentControls(comment: Element): CommentControls | null {
  const toolbar = findToolbar(comment)
  if (!toolbar) return null

  const likeButton = q('comments.likeButton', toolbar, PROBE)
  const dislikeButton = q('comments.dislikeButton', toolbar, PROBE)
  const replyButton = q('comments.replyButton', toolbar, PROBE)
  if (!likeButton || !dislikeButton || !replyButton) return null

  return { toolbar, likeButton, dislikeButton, replyButton }
}

function readButtonLabel(button: Element | null): string | null | undefined {
  const text = button && q('comments.buttonText', button, PROBE)

  return (
    text?.textContent?.trim() ||
    button?.getAttribute('aria-label') ||
    button?.textContent
  )
}

function findRepliesExpander(comment: Element): RepliesExpander | null {
  const expander = q('comments.repliesExpander', comment, PROBE)
  if (!expander) return null

  const moreButton = q<HTMLElement>('comments.moreReplies', expander, PROBE)
  const lessButton = q<HTMLElement>('comments.lessReplies', expander, PROBE)
  if (!moreButton || !lessButton) return null

  const count = parseReplyCount(
    readButtonLabel(q('comments.moreRepliesButton', moreButton, PROBE)),
  )
  if (!count) return null

  return { count, moreButton, lessButton }
}

function createRateButtons({
  toolbar,
  likeButton,
  dislikeButton,
}: CommentControls): HTMLDivElement {
  const likeCount = q('comments.likeCount', toolbar, PROBE)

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

  const expanderButtonCount = document.createElement('p')
  expanderButtonCount.classList.add('ytr-watch-comment__expander-count')
  expanderButton.appendChild(expanderButtonCount)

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
  const toolbar = findToolbar(comment)
  if (!toolbar) return

  const pill = queryOwn('yt-watch-comment__expander', toolbar)
  const pillCount = pill && queryOwn('ytr-watch-comment__expander-count', pill)
  if (!pill || !pillCount) return

  const repliesExpander = findRepliesExpander(comment)
  const hasPill = repliesExpander !== null
  const count = repliesExpander?.count ?? ''
  if (pillCount.textContent !== count) pillCount.textContent = count

  pill.classList.toggle(HIDDEN, !hasPill)
  comment.classList.toggle('ytr-comment-with-replies-pill', hasPill)
  q('comments.repliesExpanderHeader', comment, PROBE)?.classList.toggle(HIDDEN, hasPill)
}

function toggleReplies({ target }: Event): void {
  if (!(target instanceof Element)) return

  const expander = findClosestOwn(target, 'yt-watch-comment__expander')
  const comment = expander && findClosestOwn(expander, 'yt-watch-comment')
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

  const creatorHeart = q('comments.creatorHeart', controls.toolbar, PROBE)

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
  const comments = [
    ...qAll('comments.thread', commentsWrapper, PROBE),
    ...qAll('comments.replyComment', commentsWrapper, PROBE),
  ]
  comments
    .filter((comment) => !comment.classList.contains('yt-watch-comment'))
    .forEach(decorateComment)

  queryOwnAll('yt-watch-comment', commentsWrapper).forEach(syncRepliesPill)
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

  const commentsWrapper = q('comments.section', document, PROBE)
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
