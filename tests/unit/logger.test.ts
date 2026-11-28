import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('is silent by default in production', async () => {
    const { logger } = await loadLogger(false)

    methods.forEach((method) => {
      logger[method]('message')
      expect(console[method]).not.toHaveBeenCalled()
    })
  })

  it('writes with the [YTR] prefix once debug is on', async () => {
    const { logger, setDebug } = await loadLogger(false)
    setDebug(true)

    methods.forEach((method) => {
      logger[method]('message', 1)
      expect(console[method]).toHaveBeenCalledWith('[YTR]', 'message', 1)
    })
  })
})
