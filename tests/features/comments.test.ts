import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import commentsFeature from '../../src/features/comments'
import { icons } from '../../src/utils/assets'
import { loadPage, parseFixtureSection, readSource } from '../page'
import { afterMutations, WAIT } from '../wait'

const COMMENTS_STYLESHEET = readSource('features/comments/style.css')
const FIXTURE_COMMENTS = parseFixtureComments()
const TWO_THREAD_COMMENTS = keepFirstThreads(FIXTURE_COMMENTS, 2)
const THREAD = 'ytd-comment-thread-renderer'
const HIDDEN = 'yt-watch-comment__expander--hidden'

let testController: AbortController

beforeEach(() => {
  testController = new AbortController()
})

afterEach(() => {
  testController.abort()
})

function parseFixtureComments(): Element {
  return parseFixtureSection(
    'watch/2026-11-28.html',
    'ytd-comments',
  ).querySelector('ytd-comments#comments')!
}

function keepFirstThreads(comments: Element, threadCount: number): Element {
  const copy = comments.cloneNode(true) as Element
  Array.from(copy.querySelectorAll('ytd-comment-thread-renderer'))
    .slice(threadCount)
    .forEach((thread) => thread.remove())
  return copy
}

function loadFixture(comments = TWO_THREAD_COMMENTS): HTMLElement[] {
  loadPage(comments)
  return Array.from(commentsWrapper().querySelectorAll<HTMLElement>(THREAD))
}

function commentsWrapper(): Element {
  return document.querySelector('ytd-comments#comments')!
}

function threadList(): Element {
  return commentsWrapper().querySelector(THREAD)!.parentElement!
}

function mount(signal = testController.signal): boolean {
  return commentsFeature.mount({ route: 'watch', signal })
}

function find(thread: Element, selector: string): HTMLElement {
  return thread.querySelector<HTMLElement>(selector)!
}

const SUB_THREAD_BUTTON = '#more-replies-sub-thread button'

function moreRepliesLabel(thread: Element): HTMLElement {
  return find(thread, `${SUB_THREAD_BUTTON} span[role="text"]`)
}

function removeSubThreadButtons(root: Element): void {
  root
    .querySelectorAll('#more-replies-sub-thread')
    .forEach((button) => button.remove())
}

function loadLegacyFixture(): HTMLElement[] {
  const threads = loadFixture()
  threads.forEach(removeSubThreadButtons)
  return threads
}

function pillCount(thread: Element): string | null {
  return find(thread, '.yt-watch-comment__expander p').textContent
}

function hasRepliesPill(thread: Element): boolean {
  return thread.classList.contains('ytr-comment-with-replies-pill')
}

function emptyMoreRepliesLabel(thread: Element): void {
  moreRepliesLabel(thread).textContent = ''
  find(thread, SUB_THREAD_BUTTON).removeAttribute('aria-label')
}

function toggleRepliesLikeYouTube(thread: Element): void {
  const moreButton = find(thread, '#more-replies')
  find(thread, '#more-replies').addEventListener('click', () => {
    moreButton.hidden = true
  })
  find(thread, '#less-replies').addEventListener('click', () => {
    moreButton.hidden = false
  })
}

function hidePillWithoutSyncing(thread: Element): void {
  find(thread, '.yt-watch-comment__expander').classList.add(HIDDEN)
}

function isPillHidden(thread: Element): boolean {
  return find(thread, '.yt-watch-comment__expander').classList.contains(HIDDEN)
}

function isDecorated(thread: Element): boolean {
  return (
    thread.classList.contains('yt-watch-comment') &&
    thread.querySelector('.yt-watch-comment__buttons-wrapper') !== null
  )
}

function expectNativeRepliesControls(thread: Element): void {
  const expander = find(thread, '.yt-watch-comment__expander')
  expect(expander.classList.contains(HIDDEN)).toBe(true)
  expect(expander.querySelector('p')?.textContent).toBe('')
  expect(hasRepliesPill(thread)).toBe(false)
  expect(
    thread.querySelector('.expander-header')?.classList.contains(HIDDEN) ??
      false,
  ).toBe(false)
}

async function appendAndWaitForDecoration(thread: Element): Promise<void> {
  threadList().appendChild(thread)
  await vi.waitFor(() => expect(isDecorated(thread)).toBe(true), WAIT)
}

async function waitForObserversToSeeAppend(thread: Element): Promise<void> {
  await afterMutations(commentsWrapper(), () =>
    threadList().appendChild(thread),
  )
}

function undecoratedCopy(thread: Element): Element {
  return thread.cloneNode(true) as Element
}

function applyCommentsStylesheet(): void {
  const stylesheet = document.createElement('style')
  stylesheet.textContent = COMMENTS_STYLESHEET
  document.head.appendChild(stylesheet)
}

function isHiddenByStylesheet(element: Element): boolean {
  return getComputedStyle(element).display === 'none'
}

function nativeSubThreadToggle(thread: Element): HTMLElement {
  return find(
    thread,
    '#collapsed-threads > yt-sub-thread:has(#more-replies-sub-thread)',
  )
}

function expandRepliesLikeYouTube(
  parentThread: Element,
  replyThread: Element,
): void {
  find(parentThread, '#collapsed-threads').hidden = true
  const expandedThreads = find(parentThread, '#expanded-threads')
  expandedThreads.hidden = false
  const subThread = document.createElement('yt-sub-thread')
  const content = document.createElement('div')
  content.className = 'ytSubThreadSubThreadContent'
  content.appendChild(replyThread)
  subThread.appendChild(content)
  expandedThreads.appendChild(subThread)
}

function replyCopyWithoutSubReplies(thread: Element): Element {
  const reply = undecoratedCopy(thread)
  find(reply, '#replies').replaceChildren()
  return reply
}

describe('comments feature on the watch fixture', () => {
  it('decorates the threads already rendered at mount with their numeric reply count', () => {
    const threads = loadFixture(FIXTURE_COMMENTS)

    expect(mount()).toBe(true)

    expect(threads).toHaveLength(10)
    expect(threads.every(isDecorated)).toBe(true)
    expect(
      threads.map(
        (thread) => find(thread, '.yt-watch-comment__expander p').textContent,
      ),
    ).toEqual(
      ['985', '908', '995', '995', '851', '779', '20', '992', '926', '964'],
    )
    const [first] = threads
    expect(find(first!, '.expander-header').classList.contains(HIDDEN)).toBe(
      true,
    )
    expect(
      find(first!, '.yt-watch-comment__expander').classList.contains(HIDDEN),
    ).toBe(false)
  })

  it('keeps the whole abbreviated count of a translated label', () => {
    const [thread] = loadFixture()
    moreRepliesLabel(thread!).textContent = 'Ver 1,5 mil respostas'

    mount()

    expect(find(thread!, '.yt-watch-comment__expander p').textContent).toBe(
      '1,5 mil',
    )
  })

  it('draws the reply-count icon as a decorative mask of the packaged art', () => {
    const [thread] = loadFixture()

    mount()

    const icon = find(thread!, '.ytr-watch-comment__expander-icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.style.getPropertyValue('--ytr-comments-icon')).toBe(
      `url("${icons.comments()}")`,
    )
    expect(thread!.querySelector('.yt-watch-comment__expander img')).toBeNull()
  })

  it('does not duplicate the buttons when mounted twice', () => {
    const threads = loadFixture()

    mount()
    mount()

    expect(
      document.querySelectorAll('.yt-watch-comment__buttons-wrapper'),
    ).toHaveLength(threads.length)
  })

  it('hides the native sub-thread replies toggle of threads that get the pill', () => {
    const threads = loadFixture()
    applyCommentsStylesheet()

    mount()

    expect(
      threads.map(nativeSubThreadToggle).every(isHiddenByStylesheet),
    ).toBe(true)
  })

  it('keeps the native sub-thread replies toggle of a thread without the pill', () => {
    const [thread] = loadFixture()
    applyCommentsStylesheet()
    moreRepliesLabel(thread!).textContent = 'Ver respostas'

    mount()

    expect(isHiddenByStylesheet(nativeSubThreadToggle(thread!))).toBe(false)
  })

  it('keeps the native toggle of a pill-less reply nested in a thread with the pill', async () => {
    const [parentThread] = loadFixture()
    applyCommentsStylesheet()
    const reply = undecoratedCopy(parentThread!)
    moreRepliesLabel(reply).textContent = 'Ver respostas'
    mount()

    expandRepliesLikeYouTube(parentThread!, reply)

    await vi.waitFor(() => expect(isDecorated(reply)).toBe(true), WAIT)
    expect(isHiddenByStylesheet(nativeSubThreadToggle(reply))).toBe(false)
  })

  it('decorates a reply expanded under #expanded-threads exactly once', async () => {
    const [parentThread] = loadFixture()
    const reply = replyCopyWithoutSubReplies(parentThread!)
    const laterThread = replyCopyWithoutSubReplies(parentThread!)
    mount()

    expandRepliesLikeYouTube(parentThread!, reply)
    await vi.waitFor(() => expect(isDecorated(reply)).toBe(true), WAIT)
    await appendAndWaitForDecoration(laterThread)

    expect(
      reply.querySelectorAll('.yt-watch-comment__buttons-wrapper'),
    ).toHaveLength(1)
  })

  it('forwards expander clicks to the sub-thread button YouTube shows while replies are collapsed', () => {
    const [thread] = loadFixture()
    const subThreadButton = find(thread!, SUB_THREAD_BUTTON)
    const moreButton = find(thread!, '#more-replies')
    const onSubThreadClick = vi.fn()
    subThreadButton.addEventListener('click', onSubThreadClick)
    mount()

    find(thread!, '.yt-watch-comment__expander').click()

    expect(onSubThreadClick).toHaveBeenCalledTimes(1)
    expect(moreButton.hidden).toBe(false)
  })

  it('forwards expander clicks to the less replies button once the sub-thread button is collapsed away', () => {
    const [thread] = loadFixture()
    const onLessClick = vi.fn()
    find(thread!, '#less-replies').addEventListener('click', onLessClick)
    find(thread!, '#more-replies').hidden = true
    mount()
    find(thread!, '#collapsed-threads').hidden = true

    find(thread!, '.yt-watch-comment__expander').click()

    expect(onLessClick).toHaveBeenCalledTimes(1)
  })

  it('forwards expander clicks to the more and then the less replies button when the sub-thread button is absent', () => {
    const [thread] = loadLegacyFixture()
    const moreButton = find(thread!, '#more-replies')
    toggleRepliesLikeYouTube(thread!)
    mount()
    const expander = find(thread!, '.yt-watch-comment__expander')

    expander.click()
    expect(moreButton.hidden).toBe(true)

    expander.click()
    expect(moreButton.hidden).toBe(false)
  })

  it('forwards expander clicks only while the mount signal is active', () => {
    const [thread] = loadLegacyFixture()
    const moreButton = find(thread!, '#more-replies')
    toggleRepliesLikeYouTube(thread!)
    const firstMount = new AbortController()
    mount(firstMount.signal)
    const expander = find(thread!, '.yt-watch-comment__expander')

    firstMount.abort()
    expander.click()
    expect(moreButton.hidden).toBe(false)

    mount()
    expander.click()
    expect(moreButton.hidden).toBe(true)
  })

  it('leaves the comments untouched when the signal is already aborted', () => {
    loadFixture()
    const markupBeforeMount = document.body.innerHTML
    testController.abort()

    expect(mount()).toBe(false)

    expect(document.body.innerHTML).toBe(markupBeforeMount)
  })

  it('decorates an expanded reply once when its parent has no toolbar of its own', () => {
    const [parentThread] = loadFixture()
    const reply = replyCopyWithoutSubReplies(parentThread!)
    find(parentThread!, '#toolbar').remove()
    expandRepliesLikeYouTube(parentThread!, reply)

    mount()

    expect(parentThread!.classList.contains('yt-watch-comment')).toBe(false)
    expect(isDecorated(reply)).toBe(true)
    expect(
      reply.querySelectorAll('.yt-watch-comment__buttons-wrapper'),
    ).toHaveLength(1)
    expect(
      reply.querySelectorAll('.yt-watch-comment__expander'),
    ).toHaveLength(1)
  })

  it.each(['#more-replies', '#less-replies'])(
    'does not borrow the %s of a nested reply for the parent pill',
    (missingSelector) => {
      const [parentThread] = loadFixture()
      const reply = undecoratedCopy(parentThread!)
      find(parentThread!, missingSelector).remove()
      expandRepliesLikeYouTube(parentThread!, reply)

      mount()

      expect(hasRepliesPill(parentThread!)).toBe(false)
      expect(hasRepliesPill(reply)).toBe(true)
    },
  )

  it('does not hide the replies header of a nested reply for the parent pill', () => {
    const [parentThread] = loadFixture()
    const reply = undecoratedCopy(parentThread!)
    find(reply, '#like-button').remove()
    find(parentThread!, '.expander-header').classList.remove('expander-header')
    expandRepliesLikeYouTube(parentThread!, reply)

    mount()

    expect(hasRepliesPill(parentThread!)).toBe(true)
    expect(find(reply, '.expander-header').classList.contains(HIDDEN)).toBe(
      false,
    )
  })

  it('adds the pill once a reply label that was empty at decoration resolves', async () => {
    const [thread] = loadFixture()
    emptyMoreRepliesLabel(thread!)
    mount()
    expectNativeRepliesControls(thread!)

    moreRepliesLabel(thread!).textContent = '985 replies'

    await vi.waitFor(() => expect(hasRepliesPill(thread!)).toBe(true), WAIT)
    expect(pillCount(thread!)).toBe('985')
    expect(
      find(thread!, '.yt-watch-comment__expander').classList.contains(HIDDEN),
    ).toBe(false)
    expect(find(thread!, '.expander-header').classList.contains(HIDDEN)).toBe(
      true,
    )
  })

  it('refreshes the pill count when the reply label changes', async () => {
    const [thread] = loadFixture()
    mount()

    moreRepliesLabel(thread!).textContent = '986 replies'

    await vi.waitFor(() => expect(pillCount(thread!)).toBe('986'), WAIT)
  })

  it('shows no pill for a thread whose replies section is hidden but still holds an old label', () => {
    const [thread] = loadFixture()
    find(thread!, ':scope > #replies').setAttribute('hidden', '')

    mount()

    expect(hasRepliesPill(thread!)).toBe(false)
  })

  it('drops the pill when a thread hides its replies section with no other change', async () => {
    const [thread] = loadFixture()
    mount()
    expect(hasRepliesPill(thread!)).toBe(true)

    find(thread!, ':scope > #replies').setAttribute('hidden', '')

    await vi.waitFor(() => expect(hasRepliesPill(thread!)).toBe(false), WAIT)
  })

  it('does not rewrite an unchanged pill count on later observer passes', async () => {
    const [thread] = loadFixture(keepFirstThreads(FIXTURE_COMMENTS, 1))
    mount()
    const count = find(thread!, '.yt-watch-comment__expander p')

    const shownCount = count.textContent
    let countWrites = 0
    Object.defineProperty(count, 'textContent', {
      configurable: true,
      get: () => shownCount,
      set: () => {
        countWrites++
      },
    })
    await afterMutations(thread!, () =>
      thread!.appendChild(document.createElement('div')),
    )

    expect(countWrites).toBe(0)
  })

  it('restores the native replies controls when the count stops being readable', async () => {
    const [thread] = loadFixture()
    mount()

    moreRepliesLabel(thread!).textContent = '1,2 xyz replies'

    await vi.waitFor(() => expectNativeRepliesControls(thread!), WAIT)
  })

  it.each<[string, (button: HTMLElement) => void, string]>([
    [
      'the text span over the aria-label and other text in the button',
      (button) => {
        button.prepend('Studio42 ')
        button.setAttribute('aria-label', '7 replies')
      },
      '985',
    ],
    [
      'the aria-label when the text span is empty',
      (button) => {
        button.querySelector('span[role="text"]')!.textContent = ''
        button.setAttribute('aria-label', '12 replies')
      },
      '12',
    ],
    [
      'the button text without a text span or aria-label',
      (button) => {
        button.removeAttribute('aria-label')
        button.querySelector('span[role="text"]')!.removeAttribute('role')
      },
      '985',
    ],
  ])('reads the reply count from %s', (_source, arrange, count) => {
    const [thread] = loadFixture()
    arrange(find(thread!, SUB_THREAD_BUTTON))

    mount()

    expect(pillCount(thread!)).toBe(count)
  })

  it.each(['#like-button', '#dislike-button', '#reply-button-end'])(
    'leaves a thread without %s untouched and still decorates the others',
    (missingSelector) => {
      const [incomplete, ...others] = loadFixture()
      find(incomplete!, missingSelector).remove()
      const markupBeforeMount = incomplete!.outerHTML

      expect(mount()).toBe(true)

      expect(incomplete!.outerHTML).toBe(markupBeforeMount)
      expect(others.every(isDecorated)).toBe(true)
    },
  )

  it('decorates a skipped thread once its missing button is rendered', async () => {
    const [thread] = loadFixture()
    const replyButton = find(thread!, '#reply-button-end')
    const toolbar = replyButton.parentElement!
    replyButton.remove()
    mount()

    toolbar.appendChild(replyButton)

    await vi.waitFor(() => expect(isDecorated(thread!)).toBe(true), WAIT)
  })

  it('decorates a thread without #creator-heart', () => {
    const [thread] = loadFixture()
    find(thread!, '#creator-heart').remove()

    mount()

    expect(isDecorated(thread!)).toBe(true)
  })

  it('moves a filled creator heart between the rate and reply buttons', () => {
    const [thread] = loadFixture()

    mount()

    expect(
      Array.from(
        find(thread!, '.yt-watch-comment__buttons-wrapper').children,
        (child) => child.id,
      ),
    ).toEqual(['', 'creator-heart', ''])
  })

  it.each<[string, (thread: Element) => void]>([
    [
      'no #more-replies',
      (thread) => find(thread, '#more-replies').remove(),
    ],
    [
      'no #less-replies',
      (thread) => find(thread, '#less-replies').remove(),
    ],
    [
      'a #more-replies without its button',
      (thread) => find(thread, '#more-replies button').remove(),
    ],
    [
      'a reply label without digits',
      (thread) => {
        find(thread, '#more-replies button span[role="text"]').textContent =
          'Ver respostas'
      },
    ],
  ])(
    'keeps the native replies controls on a thread with %s',
    (_description, degrade) => {
      const [thread] = loadLegacyFixture()
      degrade(thread!)

      mount()

      expect(isDecorated(thread!)).toBe(true)
      expectNativeRepliesControls(thread!)
    },
  )

  it('keeps the native replies controls on a thread whose sub-thread label has no digits', () => {
    const [thread] = loadFixture()
    moreRepliesLabel(thread!).textContent = 'Ver respostas'

    mount()

    expect(isDecorated(thread!)).toBe(true)
    expectNativeRepliesControls(thread!)
  })

  it('reads the reply count of the legacy more-replies button when the sub-thread button is absent', () => {
    const [thread] = loadLegacyFixture()
    find(thread!, '#more-replies button span[role="text"]').textContent =
      '31 replies'

    mount()

    expect(pillCount(thread!)).toBe('31')
  })

  it('does not take the count of a nested reply sub-thread button for the parent pill', () => {
    const [parentThread] = loadFixture()
    const reply = undecoratedCopy(parentThread!)
    find(parentThread!, '#more-replies').remove()
    expandRepliesLikeYouTube(parentThread!, reply)
    expect(find(reply, SUB_THREAD_BUTTON)).not.toBeNull()

    mount()

    expect(hasRepliesPill(parentThread!)).toBe(false)
    expect(hasRepliesPill(reply)).toBe(true)
  })

  it('brings the pill back when a thread shows its replies section again', async () => {
    const [thread] = loadFixture()
    find(thread!, ':scope > #replies').setAttribute('hidden', '')
    mount()
    expect(hasRepliesPill(thread!)).toBe(false)

    find(thread!, ':scope > #replies').removeAttribute('hidden')

    await vi.waitFor(() => expect(hasRepliesPill(thread!)).toBe(true), WAIT)
  })

  it('decorates comments appended after the mount', async () => {
    const [thread] = loadFixture()
    const laterThread = undecoratedCopy(thread!)
    mount()

    await appendAndWaitForDecoration(laterThread)
  })

  it('leaves the threads that are already decorated alone when a new thread is appended', async () => {
    const [first, second] = loadFixture()
    mount()
    hidePillWithoutSyncing(first!)
    hidePillWithoutSyncing(second!)
    const laterThread = undecoratedCopy(first!)

    await appendAndWaitForDecoration(laterThread)

    expect(isPillHidden(laterThread)).toBe(false)
    expect(isPillHidden(first!)).toBe(true)
    expect(isPillHidden(second!)).toBe(true)
  })

  it('decorates every thread of a batch appended inside one container', async () => {
    const [thread] = loadFixture()
    mount()
    const batch = document.createElement('div')
    const batchThreads = [undecoratedCopy(thread!), undecoratedCopy(thread!)]
    batch.append(...batchThreads)

    threadList().appendChild(batch)

    await vi.waitFor(
      () => expect(batchThreads.every(isDecorated)).toBe(true),
      WAIT,
    )
  })

  it('updates only the recycled thread when something changes inside it', async () => {
    const [recycled, untouched] = loadFixture()
    mount()
    hidePillWithoutSyncing(recycled!)
    hidePillWithoutSyncing(untouched!)

    moreRepliesLabel(recycled!).textContent = '12 replies'

    await vi.waitFor(() => expect(pillCount(recycled!)).toBe('12'), WAIT)
    expect(isPillHidden(recycled!)).toBe(false)
    expect(isPillHidden(untouched!)).toBe(true)
  })

  it('observes a recreated comments section after SPA replacement', async () => {
    loadFixture()
    mount()

    const [thread] = loadFixture()
    const laterThread = undecoratedCopy(thread!)
    expect(mount()).toBe(true)

    await appendAndWaitForDecoration(laterThread)
  })

  it('stops decorating after the signal aborts and observes again on the next mount', async () => {
    const [thread] = loadFixture()
    const threadAfterAbort = undecoratedCopy(thread!)
    const threadAfterRemount = undecoratedCopy(thread!)
    const firstMount = new AbortController()
    mount(firstMount.signal)

    firstMount.abort()
    await waitForObserversToSeeAppend(threadAfterAbort)
    expect(isDecorated(threadAfterAbort)).toBe(false)

    mount()
    await appendAndWaitForDecoration(threadAfterRemount)
  })

  it('does not react to attribute changes inside the comments section', async () => {
    const [thread] = loadFixture()
    const replyButton = find(thread!, '#reply-button-end')
    const toolbar = replyButton.parentElement!
    replyButton.removeAttribute('id')
    mount()

    replyButton.id = 'reply-button-end'
    await afterMutations(
      toolbar,
      () => replyButton.setAttribute('data-rendered', ''),
      { attributes: true, subtree: true },
    )

    expect(isDecorated(thread!)).toBe(false)
  })

  it('returns false without a comments section', () => {
    expect(mount()).toBe(false)
  })
})
