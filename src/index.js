import dotenv from 'dotenv';
import { buildSystemPrompt } from './ai/systemPrompt.js';
import { createGeminiClient } from './ai/gemini.js';
import { ConfigError, loadConfig } from './config/env.js';
import { createLogger } from './utils/logger.js';
import { startWhatsApp } from './whatsapp/connection.js';
import { createMessageHandler } from './whatsapp/handler.js';

dotenv.config({ quiet: true });

async function main() {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(`Erro de configuração: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }

  const logger = createLogger(config.logLevel);
  const askGemini = createGeminiClient({
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
    systemPrompt: buildSystemPrompt(config.botName),
    timeoutMs: config.geminiTimeoutMs,
  });

  logger.info(
    {
      model: config.geminiModel,
      restrito: config.allowedNumbers.size > 0,
      chaveGemini: { caracteres: config.geminiApiKey.length, inicio: config.geminiApiKey.slice(0, 4) },
    },
    'iniciando o bot',
  );

  const whatsapp = await startWhatsApp({
    config,
    logger,
    createHandler: (sock) => createMessageHandler({ sock, askGemini, config, logger }),
    onFatal: () => process.exit(1),
  });

  const shutdown = () => {
    logger.info('encerrando...');
    whatsapp.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Falha ao iniciar:', err);
  process.exit(1);
});
