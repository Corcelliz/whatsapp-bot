# Chatbot de WhatsApp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bot de WhatsApp local, stateless, que responde texto privado usando o Gemini gratuito.

**Architecture:** Node ESM puro. `config` valida o ambiente; `ai` encapsula o Gemini; `whatsapp/handler` decide o que responder (recebe tudo por injeção, testável sem rede); `whatsapp/connection` liga o Baileys, mostra QR e reconecta; `index.js` só junta as peças.

**Tech Stack:** Node 22+, `@whiskeysockets/baileys@7.0.0-rc14`, `@google/genai`, `dotenv`, `pino`, `qrcode-terminal`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-chatbot-whatsapp-design.md`

## Global Constraints
- Node.js 22+, ESM (`"type": "module"`), sem framework e sem TypeScript.
- Baileys exatamente `7.0.0-rc14`; modelo padrão `gemini-3.1-flash-lite` (variável `GEMINI_MODEL`).
- Stateless: nenhuma estrutura guarda histórico de conversa.
- Só texto em conversa privada (`@s.whatsapp.net` ou `@lid`); grupos, status, canais e mensagens próprias são ignorados.
- `.env` e `auth/` nunca no Git; `.env.example` só com marcadores.
- Textos para o usuário em português do Brasil.

## Review Focus
1. Texto vazio/só espaços ou maior que `MAX_INPUT_CHARS`: ignora o vazio, trunca o grande, nunca quebra.
2. Gemini devolve texto vazio (bloqueio de segurança): resposta amigável, não mensagem em branco.
3. Gemini com 429, timeout ou erro: resposta amigável e o bot continua vivo.
4. Grupo, status, canal, mensagem própria, reação e `type` diferente de `notify`: ignorados sem resposta.
5. `ALLOWED_NUMBERS` com formatação (`+55 (11) 9...`) e JID com sufixo de dispositivo ou `@lid`: comparação só por dígitos, usando `remoteJidAlt` quando houver.

---
### Task 1: Esqueleto e configuração
**Files:** Create `package.json`, `.gitignore`, `.env.example`, `src/config/env.js`, `src/utils/logger.js`; Test `test/env.test.js`
**Interfaces:** Produces `loadConfig(env = process.env): Config` e `class ConfigError extends Error`; `createLogger(level: string): pino.Logger`. `Config = { geminiApiKey, geminiModel, botName, logLevel, allowedNumbers: Set<string>, maxInputChars: number, geminiTimeoutMs: number, authDir: string }`.
- [ ] Teste: sem `GEMINI_API_KEY` ou com `SUA_CHAVE_AQUI` lança `ConfigError`; padrões (`gemini-3.1-flash-lite`, 2000, 20000, `auth`); `ALLOWED_NUMBERS="+55 (11) 91234-5678, 5511987654321"` vira `Set{"5511912345678","5511987654321"}`; `MAX_INPUT_CHARS=abc` lança `ConfigError`.
- [ ] Rodar e ver falhar; implementar `loadConfig` puro (não lê `process.env` por conta própria nem chama dotenv); rodar e ver passar.
### Task 2: Camada Gemini
**Files:** Create `src/ai/systemPrompt.js`, `src/ai/gemini.js`; Test `test/gemini.test.js`
**Interfaces:** Consumes `Config`. Produces `buildSystemPrompt(botName: string): string`; `class GeminiError extends Error { kind: 'rate_limit'|'timeout'|'empty'|'api' }`; `createGeminiClient({ apiKey, model, systemPrompt, timeoutMs, client? }): (userText: string) => Promise<string>` (`client` injeta um fake com `models.generateContent`).
- [ ] Testes com fake: texto normal devolve `text` aparado; `text` vazio → `GeminiError('empty')`; erro com `status: 429` → `rate_limit`; fake que nunca resolve até o abort + `timeoutMs: 20` → `timeout`; outro erro → `api`; a chamada leva `config.systemInstruction` e **não** leva histórico (`contents` é só a string do usuário).
- [ ] Implementar com `AbortController` + `setTimeout` limpo no `finally`, `maxOutputTokens: 2048`.
### Task 3: Handler de mensagens
**Files:** Create `src/whatsapp/extractText.js`, `src/whatsapp/handler.js`; Test `test/extract-text.test.js`, `test/handler.test.js`
**Interfaces:** Consumes `GeminiError`, `Config`. Produces `extractText(message): string`; `createMessageHandler({ sock, askGemini, config, logger }): ({ messages, type }) => Promise<void>`; `const REPLIES = { rateLimit, timeout, empty, error, mediaNotSupported }`.
- [ ] Testes (fake `sock` com `sendMessage`, `sendPresenceUpdate`, `readMessages`): responde texto privado citando a mensagem; ignora os casos do Review Focus 4; texto só com espaços não chama o Gemini; texto de 5000 chars chega ao Gemini com `maxInputChars`; áudio/imagem recebem `REPLIES.mediaNotSupported`; cada `GeminiError.kind` vira a resposta amigável certa; erro inesperado não propaga; allowlist (Review Focus 5); `composing` antes e `paused` depois.
- [ ] Implementar; `extractText` usa `normalizeMessageContent` do Baileys (`conversation` ou `extendedTextMessage.text`).
### Task 4: Conexão e entrada
**Files:** Create `src/whatsapp/connection.js`, `src/index.js`; Test `test/imports.test.js`
**Interfaces:** Consumes `createMessageHandler`, `createGeminiClient`, `loadConfig`. Produces `startWhatsApp({ config, logger, createHandler }): Promise<{ stop(): void }>` onde `createHandler(sock)` devolve o handler de `messages.upsert`.
- [ ] Teste: `import('../src/whatsapp/connection.js')` e `import('../src/index.js')` não são testáveis por efeito colateral; testar só que `connection.js` carrega e exporta `startWhatsApp` (prova que os nomes importados do Baileys existem).
- [ ] Implementar: QR com `qrcode-terminal`; `creds.update` salva; fechamento com `loggedOut` (401) ou `connectionReplaced` (440) é fatal com instrução clara; demais reconectam com espera crescente (1s a 30s, zera ao conectar); `SIGINT` encerra limpo.
### Task 5: README e verificação final
**Files:** Create `README.md`
- [ ] README em português: pré-requisitos, chave no AI Studio, `.env`, `npm install`, `npm start`, escanear QR, estrutura, riscos (banimento, limites e privacidade do plano gratuito), solução de problemas.
- [ ] `npm test` todo verde; `node --check` em cada arquivo de `src`; subir `node src/index.js` sem `.env` e ver erro claro com código de saída 1.
