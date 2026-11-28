const PREFIX = '[YTR]'

// Silent in production builds unless debug is switched on, except `warn`.
let debugEnabled: boolean = import.meta.env.DEV

export function setDebug(enabled: boolean): void {
  debugEnabled = enabled
}

function write(
  level: 'debug' | 'info' | 'error',
  args: unknown[],
): void {
  if (debugEnabled) console[level](PREFIX, ...args)
}

export const logger = {
  debug: (...args: unknown[]) => write('debug', args),
  info: (...args: unknown[]) => write('info', args),
  // Written in every build, production included.
  warn: (...args: unknown[]) => console.warn(PREFIX, ...args),
  error: (...args: unknown[]) => write('error', args),
}
