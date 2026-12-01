import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, ConfigError } from '../src/config/env.js';

test('lança ConfigError quando falta GEMINI_API_KEY', () => {
  assert.throws(() => loadConfig({}), ConfigError);
});

test('lança ConfigError quando a chave é o marcador do .env.example', () => {
  assert.throws(() => loadConfig({ GEMINI_API_KEY: 'SUA_CHAVE_AQUI' }), ConfigError);
});

test('aplica os valores padrão', () => {
  const c = loadConfig({ GEMINI_API_KEY: 'abc' });
  assert.equal(c.geminiModel, 'gemini-3.1-flash-lite');
  assert.equal(c.maxInputChars, 2000);
  assert.equal(c.geminiTimeoutMs, 20000);
  assert.equal(c.authDir, 'auth');
  assert.equal(c.allowedNumbers.size, 0);
});

test('normaliza ALLOWED_NUMBERS para dígitos', () => {
  const c = loadConfig({
    GEMINI_API_KEY: 'abc',
    ALLOWED_NUMBERS: '+55 (11) 91234-5678, 5511987654321',
  });
  assert.deepEqual([...c.allowedNumbers], ['5511912345678', '5511987654321']);
});

test('MAX_INPUT_CHARS inválido lança ConfigError', () => {
  assert.throws(() => loadConfig({ GEMINI_API_KEY: 'abc', MAX_INPUT_CHARS: 'abc' }), ConfigError);
  assert.throws(() => loadConfig({ GEMINI_API_KEY: 'abc', MAX_INPUT_CHARS: '0' }), ConfigError);
});

test('RESPOND_TO_SELF: padrão false, aceita true/sim e rejeita lixo', async () => {
  const { loadConfig, ConfigError } = await import('../src/config/env.js');
  const base = { GEMINI_API_KEY: 'k' };
  assert.equal(loadConfig(base).respondToSelf, false);
  assert.equal(loadConfig({ ...base, RESPOND_TO_SELF: 'true' }).respondToSelf, true);
  assert.equal(loadConfig({ ...base, RESPOND_TO_SELF: 'Sim' }).respondToSelf, true);
  assert.equal(loadConfig({ ...base, RESPOND_TO_SELF: '0' }).respondToSelf, false);
  assert.throws(() => loadConfig({ ...base, RESPOND_TO_SELF: 'talvez' }), ConfigError);
});
