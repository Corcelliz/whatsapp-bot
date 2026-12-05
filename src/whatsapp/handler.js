import { normalizeMessageContent, generateMessageIDV2 } from '@whiskeysockets/baileys';
import { GeminiError } from '../ai/gemini.js';
import { extractText } from './extractText.js';

/** Respostas fixas para quando algo não dá certo. */
export const REPLIES = Object.freeze({
  rateLimit: 'Estou recebendo mensagens demais agora. Tente de novo em um minutinho, por favor. 🙏',
  timeout: 'Demorei demais para pensar nessa. Pode tentar de novo?',
  empty: 'Não consegui formular uma resposta para isso. Pode reescrever a pergunta de outro jeito?',
  error: 'Tive um problema aqui e não consegui responder agora. Tente novamente daqui a pouco.',
  mediaNotSupported: 'Por enquanto eu só entendo mensagens de texto. Pode escrever sua dúvida?',
});

const MEDIA_KEYS = ['audioMessage', 'imageMessage', 'videoMessage', 'stickerMessage', 'documentMessage'];
const PHONE_JID_SUFFIX = '@s.whatsapp.net';
const MAX_SENT_IDS = 200;

function isPrivateChat(jid) {
  return typeof jid === 'string' && (jid.endsWith(PHONE_JID_SUFFIX) || jid.endsWith('@lid'));
}

/** '5511...:12@s.whatsapp.net' -> '5511...' */
function jidDigits(jid) {
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}

function isAllowed(key, allowedNumbers) {
  if (allowedNumbers.size === 0) return true;
  return [key.remoteJid, key.remoteJidAlt]
    .filter((jid) => typeof jid === 'string' && jid.endsWith(PHONE_JID_SUFFIX))
    .some((jid) => allowedNumbers.has(jidDigits(jid)));
}

function replyForError(err, logger) {
  if (err instanceof GeminiError) {
    logger.warn({ kind: err.kind, err: err.message }, 'falha ao consultar o Gemini');
    if (err.kind === 'rate_limit') return REPLIES.rateLimit;
    if (err.kind === 'timeout') return REPLIES.timeout;
    if (err.kind === 'empty') return REPLIES.empty;
    return REPLIES.error;
  }
  logger.error({ err }, 'erro inesperado ao gerar resposta');
  return REPLIES.error;
}

/**
 * Cria o tratador de `messages.upsert`. Tudo chega por injeção, então dá para testar sem rede.
 * @param {{ sock: any, askGemini: (t: string) => Promise<string>, config: any, logger: any }} deps
 */
export function createMessageHandler({ sock, askGemini, config, logger }) {
  /** IDs das mensagens que o próprio bot enviou (evita responder ao próprio eco). */
  const sentIds = new Set();

  async function send(jid, content, quoted) {
    const messageId = generateMessageIDV2(sock.user?.id);
    sentIds.add(messageId);
    if (sentIds.size > MAX_SENT_IDS) sentIds.delete(sentIds.values().next().value);
    return sock.sendMessage(jid, content, { quoted, messageId });
  }

  function isSelfChat(jid) {
    const me = [sock.user?.id, sock.user?.lid].filter(Boolean).map(jidDigits);
    return me.length > 0 && me.includes(jidDigits(jid));
  }

  async function bestEffort(label, fn) {
    try {
      await fn();
    } catch (err) {
      logger.debug({ err: err?.message }, `falhou (ignorado): ${label}`);
    }
  }

  async function handleOne(msg) {
    const key = msg?.key;
    if (!key || !msg.message || !isPrivateChat(key.remoteJid)) return;
    logger.debug({ jid: key.remoteJid, fromMe: !!key.fromMe, id: key.id }, 'mensagem recebida');

    // Só responde a si mesmo no chat "Você", se habilitado e se não for eco do próprio bot.
    const selfChat =
      !!key.fromMe && config.respondToSelf && isSelfChat(key.remoteJid) && !sentIds.has(key.id);
    if (key.fromMe && !selfChat) return;

    if (!selfChat && !isAllowed(key, config.allowedNumbers)) {
      logger.debug({ jid: key.remoteJid }, 'número fora da lista de permitidos');
      return;
    }

    const jid = key.remoteJid;
    const text = extractText(msg.message);

    if (!text) {
      const content = normalizeMessageContent(msg.message) ?? {};
      if (MEDIA_KEYS.some((k) => k in content)) {
        await send(jid, { text: REPLIES.mediaNotSupported }, msg);
      }
      return;
    }

    const input = text.slice(0, config.maxInputChars);
    await bestEffort('marcar como lida', () => sock.readMessages([key]));
    await bestEffort('digitando', () => sock.sendPresenceUpdate('composing', jid));

    let reply;
    try {
      reply = await askGemini(input);
    } catch (err) {
      reply = replyForError(err, logger);
    } finally {
      await bestEffort('parar de digitar', () => sock.sendPresenceUpdate('paused', jid));
    }

    await send(jid, { text: reply }, msg);
  }

  return async function handleUpsert({ messages, type }) {
    if (type !== 'notify') return;
    for (const msg of messages) {
      try {
        await handleOne(msg);
      } catch (err) {
        logger.error({ err }, 'falha ao tratar mensagem');
      }
    }
  };
}
