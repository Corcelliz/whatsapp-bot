import { test } from 'node:test';
import assert from 'node:assert/strict';

test('connection.js carrega e exporta startWhatsApp (nomes do Baileys existem)', async () => {
  const mod = await import('../src/whatsapp/connection.js');
  assert.equal(typeof mod.startWhatsApp, 'function');
});
