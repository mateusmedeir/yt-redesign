import { findClosestOwn, queryOwn } from '../../utils/dom'

const POINTER_X = '--ytr-light-x'
const POINTER_Y = '--ytr-light-y'
const RIPPLE_X = '--ytr-ripple-x'
const RIPPLE_Y = '--ytr-ripple-y'
const TOUCHING = 'ytr-endpoint--touching'
const RIPPLE_DURATION_MS = 1400
const RIPPLE_EASING = 'cubic-bezier(0.17, 0.17, 0.1, 1)'
const RIPPLE_KEYFRAMES: Keyframe[] = [
  { width: '0px', height: '0px', opacity: 0.306 },
  { width: '102px', height: '102px', opacity: 0.774, offset: 0.25 },
  { width: '244.8px', height: '244.8px', opacity: 0.828, offset: 0.6 },
  { width: '408px', height: '408px', opacity: 0.9 },
]

function createLayer(): HTMLElement {
  const layer = document.createElement('span')
  layer.classList.add('ytr-light')
  layer.setAttribute('aria-hidden', 'true')

  const hover = document.createElement('span')
  hover.classList.add('ytr-light__hover')

  const ripple = document.createElement('span')
  ripple.classList.add('ytr-light__ripple')
  const core = document.createElement('span')
  core.classList.add('ytr-light__ripple-core')
  ripple.appendChild(core)

  layer.append(hover, ripple)
  return layer
}

function endpointOf(event: Event): HTMLElement | null {
  return event.target instanceof Element
    ? findClosestOwn<HTMLElement>(event.target, 'ytr-endpoint')
    : null
}

function pointInside(
  endpoint: HTMLElement,
  event: PointerEvent,
): [number, number] {
  const rect = endpoint.getBoundingClientRect()
  const scale = rect.width ? endpoint.offsetWidth / rect.width : 1
  return [
    (event.clientX - rect.left) * scale,
    (event.clientY - rect.top) * scale,
  ]
}

function setPoint(
  endpoint: HTMLElement,
  names: readonly [string, string],
  [x, y]: [number, number],
): void {
  endpoint.style.setProperty(names[0], `${x}px`)
  endpoint.style.setProperty(names[1], `${y}px`)
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function restartRipple(endpoint: HTMLElement): void {
  const core = queryOwn<HTMLElement>('ytr-light__ripple-core', endpoint)
  if (!core || typeof core.animate !== 'function') return
  if (typeof core.getAnimations !== 'function') return
  core.getAnimations().forEach((animation) => animation.cancel())
  if (prefersReducedMotion()) return
  core.animate(RIPPLE_KEYFRAMES, {
    duration: RIPPLE_DURATION_MS,
    easing: RIPPLE_EASING,
    fill: 'forwards',
  })
}

function clearEndpoint(endpoint: HTMLElement): void {
  ;[POINTER_X, POINTER_Y, RIPPLE_X, RIPPLE_Y].forEach((name) =>
    endpoint.style.removeProperty(name),
  )
  endpoint.classList.remove(TOUCHING)
}

export function enableLightTouch(
  root: HTMLElement,
  signal?: AbortSignal,
): void {
  const layers = new Set<HTMLElement>()
  const touched = new Set<HTMLElement>()
  let frame = 0
  let pressed: HTMLElement | null = null

  const ensureLayer = (endpoint: HTMLElement) => {
    if (queryOwn('ytr-light', endpoint)) return
    const layer = createLayer()
    layers.add(layer)
    endpoint.appendChild(layer)
  }

  const release = () => {
    pressed?.classList.remove(TOUCHING)
    pressed = null
  }

  const follow = (event: Event) => {
    const endpoint = endpointOf(event)
    if (!endpoint) return
    ensureLayer(endpoint)
    if (!(event instanceof PointerEvent) || event.type !== 'pointermove') return
    const point = pointInside(endpoint, event)
    cancelAnimationFrame(frame)
    touched.add(endpoint)
    frame = requestAnimationFrame(() =>
      setPoint(endpoint, [POINTER_X, POINTER_Y], point),
    )
  }

  const leave = (event: PointerEvent) => {
    const endpoint = endpointOf(event)
    if (!endpoint) return
    if (event.relatedTarget instanceof Node && endpoint.contains(event.relatedTarget))
      return
    cancelAnimationFrame(frame)
    endpoint.style.removeProperty(POINTER_X)
    endpoint.style.removeProperty(POINTER_Y)
    if (pressed === endpoint) release()
  }

  const press = (event: PointerEvent) => {
    const endpoint = endpointOf(event)
    if (!endpoint || event.button !== 0) return
    ensureLayer(endpoint)
    touched.add(endpoint)
    setPoint(endpoint, [RIPPLE_X, RIPPLE_Y], pointInside(endpoint, event))
    endpoint.classList.add(TOUCHING)
    restartRipple(endpoint)
    pressed = endpoint
  }

  root.addEventListener('pointerover', follow, { signal })
  root.addEventListener('pointermove', follow, { signal })
  root.addEventListener('pointerout', leave, { signal })
  root.addEventListener('pointerdown', press, { signal })
  window.addEventListener('pointerup', release, { signal })
  window.addEventListener('pointercancel', release, { signal })

  signal?.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame)
      layers.forEach((layer) => layer.remove())
      layers.clear()
      touched.forEach(clearEndpoint)
      touched.clear()
      release()
    },
    { once: true },
  )
}
