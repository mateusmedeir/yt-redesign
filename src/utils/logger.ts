const PREFIX = '[YTR]'

// Silent in production builds unless debug is switched on.
let debugEnabled: boolean = import.meta.env.DEV

export function setDebug(enabled: boolean): void {
  debugEnabled = enabled
}

function write(
  level: 'debug' | 'info' | 'warn' | 'error',
  args: unknown[],
): void {
  if (debugEnabled) console[level](PREFIX, ...args)
}

export const logger = {
  debug: (...args: unknown[]) => write('debug', args),
  info: (...args: unknown[]) => write('info', args),
  warn: (...args: unknown[]) => write('warn', args),
  error: (...args: unknown[]) => write('error', args),
}
