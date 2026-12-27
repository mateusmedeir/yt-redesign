import { icons } from '../../utils/assets'
import {
  createHtmlElement,
  findClosestOwn,
  queryOwn,
  setTextContent,
} from '../../utils/dom'
import { observeMutations } from '../../utils/observe'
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

interface RepliesToggle {
  count: string
  toggle: () => void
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

function findSubThreadButton(comment: Element): HTMLElement | null {
  const collapsed = q('comments.collapsedSubThreads', comment, PROBE)
  return (
    collapsed && q<HTMLElement>('comments.moreRepliesSubThread', collapsed, PROBE)
  )
}

function findLegacyToggle(comment: Element): RepliesToggle | null {
  const expander = q('comments.repliesExpander', comment, PROBE)
  if (!expander) return null

  const moreButton = q<HTMLElement>('comments.moreReplies', expander, PROBE)
  const lessButton = q<HTMLElement>('comments.lessReplies', expander, PROBE)
  if (!moreButton || !lessButton) return null

  const count = parseReplyCount(
    readButtonLabel(q('comments.moreRepliesButton', moreButton, PROBE)),
  )
  if (!count) return null

  return {
    count,
    toggle: () => (moreButton.hidden ? lessButton : moreButton).click(),
  }
}

function findRepliesToggle(comment: Element): RepliesToggle | null {
  const subThreadButton = findSubThreadButton(comment)
  if (!subThreadButton) return findLegacyToggle(comment)

  const count = parseReplyCount(readButtonLabel(subThreadButton))
  return count ? { count, toggle: () => subThreadButton.click() } : null
}

function createRateButtons({
  toolbar,
  likeButton,
  dislikeButton,
}: CommentControls): HTMLDivElement {
  const likeCount = q('comments.likeCount', toolbar, PROBE)

  dislikeButton.classList.add(
    'yt-watch-comment__button',
    'yt-watch-comment__button-icon',
  )

  const likeWrapper = createHtmlElement(
    'div',
    'yt-watch-comment__button yt-watch-comment__button-icon',
    likeButton,
  )
  if (likeCount) likeWrapper.appendChild(likeCount)

  return createHtmlElement(
    'div',
    'yt-watch-comment__buttons',
    likeWrapper,
    dislikeButton,
  )
}

function createExpanderButton(): HTMLDivElement {
  const expanderButtonIcon = createHtmlElement(
    'span',
    'ytr-watch-comment__expander-icon',
  )
  expanderButtonIcon.setAttribute('aria-hidden', 'true')
  expanderButtonIcon.style.setProperty(
    '--ytr-comments-icon',
    `url("${icons.comments()}")`,
  )

  return createHtmlElement(
    'div',
    `yt-watch-comment__button yt-watch-comment__button-icon yt-watch-comment__expander ${HIDDEN}`,
    expanderButtonIcon,
    createHtmlElement('p', 'ytr-watch-comment__expander-count'),
  )
}

function createReplyButtons({ replyButton }: CommentControls): HTMLDivElement {
  replyButton.classList.add('yt-watch-comment__button')

  return createHtmlElement(
    'div',
    'yt-watch-comment__buttons',
    createExpanderButton(),
    replyButton,
  )
}

function syncRepliesPill(comment: Element): void {
  const toolbar = findToolbar(comment)
  if (!toolbar) return

  const pill = queryOwn('yt-watch-comment__expander', toolbar)
  const pillCount = pill && queryOwn('ytr-watch-comment__expander-count', pill)
  if (!pill || !pillCount) return

  const repliesToggle = findRepliesToggle(comment)
  const hasPill = repliesToggle !== null
  const count = repliesToggle?.count ?? ''
  setTextContent(pillCount, count)

  pill.classList.toggle(HIDDEN, !hasPill)
  comment.classList.toggle('ytr-comment-with-replies-pill', hasPill)
  q('comments.repliesExpanderHeader', comment, PROBE)?.classList.toggle(HIDDEN, hasPill)
}

function toggleReplies({ target }: Event): void {
  if (!(target instanceof Element)) return

  const expander = findClosestOwn(target, 'yt-watch-comment__expander')
  const comment = expander && findClosestOwn(expander, 'yt-watch-comment')
  if (comment) findRepliesToggle(comment)?.toggle()
}

function decorateComment(comment: Element): void {
  const controls = findCommentControls(comment)
  if (!controls) return

  comment.classList.add('yt-watch-comment')

  const creatorHeart = q('comments.creatorHeart', controls.toolbar, PROBE)

  const buttonsWrapper = createHtmlElement(
    'div',
    'yt-watch-comment__buttons-wrapper',
  )

  const likeDislikeWrapper = createRateButtons(controls)
  const replyAndMoreRepliesWrapper = createReplyButtons(controls)

  buttonsWrapper.appendChild(likeDislikeWrapper)
  if (creatorHeart && creatorHeart.children.length > 0)
    buttonsWrapper.appendChild(creatorHeart)
  buttonsWrapper.appendChild(replyAndMoreRepliesWrapper)
  controls.toolbar.appendChild(buttonsWrapper)
}

function isComment(element: Element): boolean {
  return (
    matches('comments.thread', element) ||
    matches('comments.replyComment', element)
  )
}

function commentsWithin(root: Element): Element[] {
  return [
    ...qAll('comments.thread', root, PROBE),
    ...qAll('comments.replyComment', root, PROBE),
  ]
}

function findCommentOf(node: Node, commentsWrapper: Element): Element | null {
  let ancestor = node instanceof Element ? node : node.parentElement
  while (ancestor && ancestor !== commentsWrapper) {
    if (isComment(ancestor)) return ancestor
    ancestor = ancestor.parentElement
  }
  return null
}

function collectAffectedComments(
  records: readonly MutationRecord[],
  commentsWrapper: Element,
): Set<Element> {
  const affected = new Set<Element>()
  for (const { target, addedNodes } of records) {
    const comment = findCommentOf(target, commentsWrapper)
    if (comment) affected.add(comment)

    addedNodes.forEach((node) => {
      if (!(node instanceof Element) || !node.isConnected) return
      if (isComment(node)) affected.add(node)
      commentsWithin(node).forEach((added) => affected.add(added))
    })
  }
  return affected
}

function processComments(comments: Iterable<Element>): void {
  for (const comment of comments) {
    if (!comment.classList.contains('yt-watch-comment')) decorateComment(comment)
    syncRepliesPill(comment)
  }
}

const observedWrappers = new WeakSet<Element>()

function observeComments(commentsWrapper: Element, signal: AbortSignal): void {
  if (signal.aborted || observedWrappers.has(commentsWrapper)) return

  observedWrappers.add(commentsWrapper)

  observeMutations(
    commentsWrapper,
    {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    },
    (records) =>
      processComments(collectAffectedComments(records, commentsWrapper)),
    signal,
  )
  commentsWrapper.addEventListener('click', toggleReplies, {
    signal,
    capture: true,
  })
  signal.addEventListener(
    'abort',
    () => observedWrappers.delete(commentsWrapper),
    { once: true },
  )
}

function mountComments({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const commentsWrapper = q('comments.section', document, PROBE)
  if (!commentsWrapper) return false

  processComments(commentsWithin(commentsWrapper))
  observeComments(commentsWrapper, signal)

  return true
}

export default defineFeature({
  name: 'comments',
  routes: ['watch'],
  mount: mountComments,
})
