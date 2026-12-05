import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiClient, GeminiError } from '../src/ai/gemini.js';
import { buildSystemPrompt } from '../src/ai/systemPrompt.js';

function fakeClient(impl) {
  const calls = [];
  return {
    calls,
    models: {
      generateContent: async (req) => {
        calls.push(req);
        return impl(req);
      },
    },
  };
}

const opts = { apiKey: 'x', model: 'm', systemPrompt: 'SP', timeoutMs: 1000 };

test('devolve o texto aparado e envia só a mensagem do usuário (sem histórico)', async () => {
  const client = fakeClient(() => ({ text: '  olá!  ' }));
  const ask = createGeminiClient({ ...opts, client });
  assert.equal(await ask('oi'), 'olá!');
  assert.equal(client.calls[0].model, 'm');
  assert.equal(client.calls[0].contents, 'oi');
  assert.equal(client.calls[0].config.systemInstruction, 'SP');
});

test('texto vazio vira GeminiError empty', async () => {
  const ask = createGeminiClient({ ...opts, client: fakeClient(() => ({ text: '   ' })) });
  await assert.rejects(ask('oi'), (e) => e instanceof GeminiError && e.kind === 'empty');
});

test('status 429 vira rate_limit', async () => {
  const client = fakeClient(() => {
    throw Object.assign(new Error('quota'), { status: 429 });
  });
  const ask = createGeminiClient({ ...opts, client });
  await assert.rejects(ask('oi'), (e) => e instanceof GeminiError && e.kind === 'rate_limit');
});

test('estouro de tempo vira timeout', async () => {
  const client = fakeClient(
    (req) =>
      new Promise((_, reject) => {
        req.config.abortSignal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );
  const ask = createGeminiClient({ ...opts, timeoutMs: 20, client });
  await assert.rejects(ask('oi'), (e) => e instanceof GeminiError && e.kind === 'timeout');
});

test('outro erro vira api', async () => {
  const client = fakeClient(() => {
    throw new Error('boom');
  });
  const ask = createGeminiClient({ ...opts, client });
  await assert.rejects(ask('oi'), (e) => e instanceof GeminiError && e.kind === 'api');
});

test('o prompt de sistema cita o nome do bot e pede português', () => {
  const p = buildSystemPrompt('Zé');
  assert.match(p, /Zé/);
  assert.match(p, /português/i);
});
