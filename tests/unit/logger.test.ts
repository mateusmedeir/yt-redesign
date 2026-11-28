// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Vitest types `DEV` as a boolean: the string 'false' would read as true.
async function loadLogger(dev: boolean) {
  vi.stubEnv('DEV', dev)
  vi.resetModules()
  return import('../../src/utils/logger')
}

describe('logger', () => {
  const methods = ['debug', 'info', 'warn', 'error'] as const

  beforeEach(() => {
    methods.forEach((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const expectPrefixed = (
    logger: Awaited<ReturnType<typeof loadLogger>>['logger'],
  ) =>
    methods.forEach((method) => {
      logger[method]('message', 1)
      expect(console[method]).toHaveBeenCalledWith('[YTR]', 'message', 1)
    })

  const expectSilent = (
    logger: Awaited<ReturnType<typeof loadLogger>>['logger'],
  ) =>
    methods.forEach((method) => {
      logger[method]('message')
      expect(console[method]).not.toHaveBeenCalled()
    })

  it('writes with the [YTR] prefix by default in development', async () => {
    const { logger } = await loadLogger(true)

    expectPrefixed(logger)
  })

  it('is silent by default in production', async () => {
    const { logger } = await loadLogger(false)

    expectSilent(logger)
  })

  it('writes with the [YTR] prefix once debug is on', async () => {
    const { logger, setDebug } = await loadLogger(false)
    setDebug(true)

    expectPrefixed(logger)
  })

  it('goes silent when debug is switched off', async () => {
    const { logger, setDebug } = await loadLogger(true)
    setDebug(false)

    expectSilent(logger)
  })
})
