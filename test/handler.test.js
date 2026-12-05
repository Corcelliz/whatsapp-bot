import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessageHandler, REPLIES } from '../src/whatsapp/handler.js';
import { GeminiError } from '../src/ai/gemini.js';

const PRIV = '5511912345678@s.whatsapp.net';
const logger = { debug() {}, info() {}, warn() {}, error() {} };

function setup({ ask = async () => 'resposta', config = {} } = {}) {
  const events = [];
  const sock = {
    readMessages: async () => {
      events.push('read');
    },
    sendPresenceUpdate: async (p) => {
      events.push(`presence:${p}`);
    },
    sendMessage: async (jid, content, opts) => {
      events.push('send');
      sock.sent.push({ jid, content, opts });
    },
    sent: [],
    user: { id: '5511912345678:7@s.whatsapp.net', lid: '99887766:7@lid' },
  };
  const asked = [];
  const askGemini = async (t) => {
    asked.push(t);
    return ask(t);
  };
  const cfg = { maxInputChars: 100, allowedNumbers: new Set(), botName: 'Bot', ...config };
  const handle = createMessageHandler({ sock, askGemini, config: cfg, logger });
  return { sock, asked, events, handle };
}

const text = (t, key = {}) => ({
  key: { remoteJid: PRIV, fromMe: false, id: 'A1', ...key },
  message: { conversation: t },
});

test('responde texto privado citando a mensagem', async () => {
  const { sock, handle } = setup({ ask: async () => 'oi!' });
  const msg = text('olá');
  await handle({ type: 'notify', messages: [msg] });
  assert.equal(sock.sent.length, 1);
  assert.equal(sock.sent[0].jid, PRIV);
  assert.deepEqual(sock.sent[0].content, { text: 'oi!' });
  assert.equal(sock.sent[0].opts.quoted, msg);
});

test('ordem: lê, digitando, para de digitar, envia', async () => {
  const { events, handle } = setup();
  await handle({ type: 'notify', messages: [text('olá')] });
  assert.deepEqual(events, ['read', 'presence:composing', 'presence:paused', 'send']);
});

test('ignora grupo, status, canal, mensagem própria, sem conteúdo e reação', async () => {
  const { sock, asked, handle } = setup();
  const msgs = [
    text('a', { remoteJid: '1203@g.us' }),
    text('b', { remoteJid: 'status@broadcast' }),
    text('c', { remoteJid: '1203@newsletter' }),
    text('d', { fromMe: true }),
    { key: { remoteJid: PRIV, fromMe: false, id: 'X' } },
    { key: { remoteJid: PRIV, fromMe: false, id: 'R' }, message: { reactionMessage: { text: '👍' } } },
  ];
  await handle({ type: 'notify', messages: msgs });
  assert.equal(sock.sent.length, 0);
  assert.equal(asked.length, 0);
});

test('ignora eventos que não são notify (histórico)', async () => {
  const { sock, handle } = setup();
  await handle({ type: 'append', messages: [text('olá')] });
  assert.equal(sock.sent.length, 0);
});

test('texto só com espaços não chama o Gemini', async () => {
  const { sock, asked, handle } = setup();
  await handle({ type: 'notify', messages: [text('   \n ')] });
  assert.equal(asked.length, 0);
  assert.equal(sock.sent.length, 0);
});

test('texto grande é truncado em maxInputChars', async () => {
  const { asked, handle } = setup();
  await handle({ type: 'notify', messages: [text('x'.repeat(5000))] });
  assert.equal(asked[0].length, 100);
});

test('áudio e imagem recebem o aviso de que só texto é entendido', async () => {
  const { sock, asked, handle } = setup();
  const media = (m) => ({ key: { remoteJid: PRIV, fromMe: false, id: 'M' }, message: m });
  await handle({ type: 'notify', messages: [media({ audioMessage: {} }), media({ imageMessage: {} })] });
  assert.equal(asked.length, 0);
  assert.equal(sock.sent.length, 2);
  assert.deepEqual(sock.sent[0].content, { text: REPLIES.mediaNotSupported });
});

test('cada tipo de GeminiError vira a resposta amigável certa', async () => {
  const cases = {
    rate_limit: REPLIES.rateLimit,
    timeout: REPLIES.timeout,
    empty: REPLIES.empty,
    api: REPLIES.error,
  };
  for (const [kind, expected] of Object.entries(cases)) {
    const { sock, handle } = setup({
      ask: async () => {
        throw new GeminiError(kind, 'x');
      },
    });
    await handle({ type: 'notify', messages: [text('oi')] });
    assert.deepEqual(sock.sent[0].content, { text: expected }, kind);
  }
});

test('erro inesperado não propaga e responde com a mensagem genérica', async () => {
  const { sock, handle } = setup({
    ask: async () => {
      throw new TypeError('inesperado');
    },
  });
  await handle({ type: 'notify', messages: [text('oi')] });
  assert.deepEqual(sock.sent[0].content, { text: REPLIES.error });
});

test('falha no envio não derruba o handler', async () => {
  const { sock, handle } = setup();
  sock.sendMessage = async () => {
    throw new Error('rede');
  };
  await assert.doesNotReject(handle({ type: 'notify', messages: [text('oi')] }));
});

test('lista de permitidos compara só dígitos, ignora sufixo de dispositivo e usa remoteJidAlt', async () => {
  const allowed = new Set(['5511912345678']);
  const run = async (key) => {
    const { sock, handle } = setup({ config: { allowedNumbers: allowed } });
    await handle({ type: 'notify', messages: [text('oi', key)] });
    return sock.sent.length;
  };
  assert.equal(await run({ remoteJid: '5511912345678:12@s.whatsapp.net' }), 1);
  assert.equal(await run({ remoteJid: '5511000000000@s.whatsapp.net' }), 0);
  assert.equal(await run({ remoteJid: '99887@lid', remoteJidAlt: '5511912345678@s.whatsapp.net' }), 1);
  assert.equal(await run({ remoteJid: '99887@lid' }), 0);
});

test('respondToSelf desligado: ignora mensagem própria no chat Você', async () => {
  const { sock, handle } = setup();
  await handle({ type: 'notify', messages: [text('oi', { fromMe: true })] });
  assert.equal(sock.sent.length, 0);
});

test('respondToSelf ligado: responde no chat Você (JID de telefone e @lid)', async () => {
  for (const remoteJid of [PRIV, '99887766@lid']) {
    const { sock, handle } = setup({ config: { respondToSelf: true } });
    await handle({ type: 'notify', messages: [text('oi', { fromMe: true, remoteJid })] });
    assert.equal(sock.sent.length, 1, remoteJid);
  }
});

test('respondToSelf ligado: mensagem própria em outra conversa continua ignorada', async () => {
  const { sock, handle } = setup({ config: { respondToSelf: true } });
  await handle({
    type: 'notify',
    messages: [text('oi', { fromMe: true, remoteJid: '5511000000000@s.whatsapp.net' })],
  });
  assert.equal(sock.sent.length, 0);
});

test('respondToSelf: o eco da resposta do próprio bot não gera loop', async () => {
  const { sock, asked, handle } = setup({ config: { respondToSelf: true } });
  await handle({ type: 'notify', messages: [text('oi', { fromMe: true, id: 'ORIG' })] });
  const echoId = sock.sent[0].opts.messageId;
  assert.ok(echoId);
  await handle({ type: 'notify', messages: [text('resposta', { fromMe: true, id: echoId })] });
  assert.equal(sock.sent.length, 1);
  assert.equal(asked.length, 1);
});

test('respondToSelf: lista de permitidos não bloqueia o chat Você', async () => {
  const { sock, handle } = setup({
    config: { respondToSelf: true, allowedNumbers: new Set(['5511000000000']) },
  });
  await handle({ type: 'notify', messages: [text('oi', { fromMe: true })] });
  assert.equal(sock.sent.length, 1);
});
