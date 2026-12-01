import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractText } from '../src/whatsapp/extractText.js';

test('lê conversation', () => assert.equal(extractText({ conversation: ' oi ' }), 'oi'));
test('lê extendedTextMessage', () =>
  assert.equal(extractText({ extendedTextMessage: { text: 'olá' } }), 'olá'));
test('lê texto dentro de ephemeralMessage', () =>
  assert.equal(extractText({ ephemeralMessage: { message: { conversation: 'efêmera' } } }), 'efêmera'));
test('imagem sem texto devolve vazio', () =>
  assert.equal(extractText({ imageMessage: { caption: 'foto' } }), ''));
test('undefined devolve vazio', () => assert.equal(extractText(undefined), ''));
