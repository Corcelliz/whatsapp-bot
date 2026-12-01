import { normalizeMessageContent } from '@whiskeysockets/baileys';

/**
 * Extrai o texto de uma mensagem do Baileys (já desembrulha efêmera/view-once).
 * @param {object | undefined} message  msg.message
 * @returns {string} texto aparado, ou '' se a mensagem não for texto
 */
export function extractText(message) {
  const content = normalizeMessageContent(message);
  return (content?.conversation ?? content?.extendedTextMessage?.text ?? '').trim();
}
