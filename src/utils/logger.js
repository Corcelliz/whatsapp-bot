import pino from 'pino';

/** Logger estruturado (JSON). O nível vem de LOG_LEVEL. */
export function createLogger(level = 'info') {
  return pino({ level });
}
