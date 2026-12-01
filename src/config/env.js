/**
 * Leitura e validação das variáveis de ambiente.
 * Função pura: recebe o objeto de ambiente (quem chama decide se vem do dotenv).
 */

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

const PLACEHOLDER_KEYS = new Set(['', 'SUA_CHAVE_AQUI']);

function positiveInt(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new ConfigError(`${name} precisa ser um número inteiro maior que zero (recebi "${value}").`);
  }
  return n;
}

function parseBool(value, fallback, name) {
  const v = (value ?? '').trim().toLowerCase();
  if (v === '') return fallback;
  if (['true', '1', 'sim', 'yes', 's'].includes(v)) return true;
  if (['false', '0', 'nao', 'não', 'no', 'n'].includes(v)) return false;
  throw new ConfigError(`${name} precisa ser true ou false (recebi "${value}").`);
}

function parseAllowedNumbers(raw) {
  if (!raw) return new Set();
  const digits = raw
    .split(',')
    .map((n) => n.replace(/\D/g, ''))
    .filter(Boolean);
  return new Set(digits);
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {{
 *   geminiApiKey: string, geminiModel: string, botName: string, logLevel: string,
 *   allowedNumbers: Set<string>, respondToSelf: boolean, maxInputChars: number, geminiTimeoutMs: number, authDir: string
 * }}
 */
export function loadConfig(env = process.env) {
  const apiKey = (env.GEMINI_API_KEY ?? '').trim();
  if (PLACEHOLDER_KEYS.has(apiKey)) {
    throw new ConfigError(
      'GEMINI_API_KEY não configurada. Copie .env.example para .env e preencha com a chave do Google AI Studio.',
    );
  }

  return Object.freeze({
    geminiApiKey: apiKey,
    geminiModel: (env.GEMINI_MODEL ?? '').trim() || 'gemini-3.1-flash-lite',
    botName: (env.BOT_NAME ?? '').trim() || 'Assistente',
    logLevel: (env.LOG_LEVEL ?? '').trim() || 'info',
    allowedNumbers: parseAllowedNumbers(env.ALLOWED_NUMBERS),
    respondToSelf: parseBool(env.RESPOND_TO_SELF, false, 'RESPOND_TO_SELF'),
    maxInputChars: positiveInt(env.MAX_INPUT_CHARS, 2000, 'MAX_INPUT_CHARS'),
    geminiTimeoutMs: positiveInt(env.GEMINI_TIMEOUT_MS, 20000, 'GEMINI_TIMEOUT_MS'),
    authDir: (env.AUTH_DIR ?? '').trim() || 'auth',
  });
}
