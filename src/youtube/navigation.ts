import { PROBE, q } from './selectors'

const BROWSE_IDS: Readonly<Record<string, string>> = {
  '/feed/channels': 'FEchannels',
  '/feed/subscriptions': 'FEsubscriptions',
}

const START_CONFIRMATION_MS = 500

type CloneInto = <T>(value: T, scope: Window) => T

function shareWithPage<T>(payload: T): T {
  const cloneInto = (globalThis as { cloneInto?: CloneInto }).cloneInto
  const page = document.defaultView
  return typeof cloneInto === 'function' && page
    ? cloneInto(payload, page)
    : payload
}

export async function navigateViaYouTube(href: string): Promise<boolean> {
  const app = q('player.app', document, PROBE)
  if (!Object.hasOwn(BROWSE_IDS, href) || !app) return false

  const detail = shareWithPage({
    endpoint: {
      commandMetadata: {
        webCommandMetadata: {
          url: href,
          webPageType: 'WEB_PAGE_TYPE_BROWSE',
          rootVe: 3611,
          apiUrl: '/youtubei/v1/browse',
        },
      },
      browseEndpoint: { browseId: BROWSE_IDS[href] },
    },
  })

  const listeners = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let started = false
  const confirmation = new Promise<boolean>((resolve) => {
    const confirmStart = () => {
      started = true
      resolve(true)
    }
    window.addEventListener('yt-navigate-start', confirmStart, {
      signal: listeners.signal,
    })
    window.addEventListener('yt-navigate-finish', confirmStart, {
      signal: listeners.signal,
    })
    timer = setTimeout(() => resolve(false), START_CONFIRMATION_MS)
  })

  try {
    app.dispatchEvent(
      new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail }),
    )
    return started || (await confirmation)
  } finally {
    clearTimeout(timer)
    listeners.abort()
  }
}
