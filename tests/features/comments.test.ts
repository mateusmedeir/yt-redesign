import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import commentsFeature from '../../src/features/comments'

const WATCH_FIXTURE = readFileSync(
  resolve(__dirname, '../fixtures/watch/2026-11-28.html'),
  'utf8',
)
const COMMENTS_STYLESHEET = readFileSync(
  resolve(__dirname, '../../src/features/comments/style.css'),
  'utf8',
)
const WAIT = { interval: 5 }
const THREAD = 'ytd-comment-thread-renderer'
const HIDDEN = 'yt-watch-comment__expander--hidden'

function loadFixture(): HTMLElement[] {
  document.body.innerHTML = WATCH_FIXTURE
  return Array.from(commentsWrapper().querySelectorAll<HTMLElement>(THREAD))
}

function commentsWrapper(): Element {
  return document.querySelector('ytd-comments#comments')!
}

function threadList(): Element {
  return commentsWrapper().querySelector(THREAD)!.parentElement!
}

function mount(signal = new AbortController().signal): boolean {
  return commentsFeature.mount({ route: 'watch', signal })
}

function find(thread: Element, selector: string): HTMLElement {
  return thread.querySelector<HTMLElement>(selector)!
}

function moreRepliesLabel(thread: Element): HTMLElement {
  return find(thread, '#more-replies button span[role="text"]')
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
  let sentinelSawAppend = false
  const sentinel = new MutationObserver(() => {
    sentinelSawAppend = true
  })
  sentinel.observe(commentsWrapper(), { childList: true, subtree: true })
  threadList().appendChild(thread)
  await vi.waitFor(() => expect(sentinelSawAppend).toBe(true), WAIT)
  sentinel.disconnect()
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
    const threads = loadFixture()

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
    find(thread!, '#less-replies').remove()

    mount()

    expect(isHiddenByStylesheet(nativeSubThreadToggle(thread!))).toBe(false)
  })

  it('keeps the native toggle of a pill-less reply nested in a thread with the pill', async () => {
    const [parentThread] = loadFixture()
    applyCommentsStylesheet()
    const reply = undecoratedCopy(parentThread!)
    find(reply, '#less-replies').remove()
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

  it('forwards expander clicks to the more and then the less replies button', () => {
    const [thread] = loadFixture()
    const moreButton = find(thread!, '#more-replies')
    const lessButton = find(thread!, '#less-replies')
    moreButton.addEventListener('click', () => {
      moreButton.hidden = true
    })
    lessButton.addEventListener('click', () => {
      moreButton.hidden = false
    })
    mount()
    const expander = find(thread!, '.yt-watch-comment__expander')

    expander.click()
    expect(moreButton.hidden).toBe(true)

    expander.click()
    expect(moreButton.hidden).toBe(false)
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
        moreRepliesLabel(thread).textContent = 'Ver respostas'
      },
    ],
  ])(
    'keeps the native replies controls on a thread with %s',
    (_description, degrade) => {
      const [thread] = loadFixture()
      degrade(thread!)

      mount()

      expect(isDecorated(thread!)).toBe(true)
      expectNativeRepliesControls(thread!)
    },
  )

  it('decorates comments appended after the mount', async () => {
    const [thread] = loadFixture()
    const laterThread = undecoratedCopy(thread!)
    mount()

    await appendAndWaitForDecoration(laterThread)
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
    let sentinelSawAttribute = false
    const sentinel = new MutationObserver(() => {
      sentinelSawAttribute = true
    })
    sentinel.observe(toolbar, { attributes: true, subtree: true })
    replyButton.setAttribute('data-rendered', '')
    await vi.waitFor(() => expect(sentinelSawAttribute).toBe(true), WAIT)
    sentinel.disconnect()

    expect(isDecorated(thread!)).toBe(false)
  })

  it('returns false without a comments section', () => {
    expect(mount()).toBe(false)
  })
})
