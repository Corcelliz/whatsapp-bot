import { GoogleGenAI } from '@google/genai';

/** Erro de domínio: `kind` diz ao handler que resposta amigável dar. */
export class GeminiError extends Error {
  /** @param {'rate_limit'|'timeout'|'empty'|'api'} kind */
  constructor(kind, message, options) {
    super(message, options);
    this.name = 'GeminiError';
    this.kind = kind;
  }
}

/**
 * Cria a função que pergunta ao Gemini. Sem histórico: cada chamada envia só o texto recebido.
 * @param {{ apiKey: string, model: string, systemPrompt: string, timeoutMs: number, client?: any }} opts
 * @returns {(userText: string) => Promise<string>}
 */
export function createGeminiClient({ apiKey, model, systemPrompt, timeoutMs, client }) {
  const ai = client ?? new GoogleGenAI({ apiKey, vertexai: false });

  return async function askGemini(userText) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userText,
        config: {
          systemInstruction: systemPrompt,
          maxOutputTokens: 2048,
          temperature: 0.7,
          abortSignal: controller.signal,
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) throw new GeminiError('empty', 'O Gemini devolveu uma resposta vazia.');
      return text;
    } catch (err) {
      if (err instanceof GeminiError) throw err;
      if (controller.signal.aborted) {
        throw new GeminiError('timeout', `O Gemini não respondeu em ${timeoutMs} ms.`, { cause: err });
      }
      if (err?.status === 429) {
        throw new GeminiError('rate_limit', 'Limite de uso do Gemini atingido (429).', { cause: err });
      }
      throw new GeminiError('api', `Erro na API do Gemini: ${err?.message ?? err}`, { cause: err });
    } finally {
      clearTimeout(timer);
    }
  };
}
