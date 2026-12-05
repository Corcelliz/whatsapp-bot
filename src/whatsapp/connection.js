import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';

/** Motivos de desconexão em que reconectar não adianta. */
const FATAL_REASONS = new Set([DisconnectReason.loggedOut, DisconnectReason.connectionReplaced]);

const FATAL_HELP = {
  [DisconnectReason.loggedOut]:
    'O WhatsApp encerrou esta sessão (dispositivo removido). Apague a pasta de sessão e rode de novo para escanear um novo QR.',
  [DisconnectReason.connectionReplaced]: 'Outra instância do bot abriu a mesma sessão. Deixe só uma rodando.',
};

/**
 * Liga o Baileys: mostra o QR, salva a sessão e reconecta sozinho.
 * @param {{ config: any, logger: any, createHandler: (sock: any) => (ev: any) => Promise<void>, onFatal?: (code: number) => void }} deps
 * @returns {Promise<{ stop: () => void }>}
 */
export async function startWhatsApp({ config, logger, createHandler, onFatal }) {
  let stopped = false;
  let attempts = 0;
  let timer;
  let currentSock;
  let warned405 = false;

  function scheduleReconnect(delayMs) {
    if (stopped) return;
    logger.warn({ inMs: delayMs }, 'reconectando ao WhatsApp');
    timer = setTimeout(() => {
      connect().catch((err) => {
        logger.error({ err }, 'falha ao reconectar');
        scheduleReconnect(nextDelay());
      });
    }, delayMs);
  }

  function nextDelay() {
    const delay = Math.min(30_000, 1000 * 2 ** attempts);
    attempts += 1;
    return delay;
  }

  async function connect() {
    const { state, saveCreds } = await useMultiFileAuthState(config.authDir);

    let version;
    try {
      ({ version } = await fetchLatestBaileysVersion());
    } catch (err) {
      logger.warn(
        { err: err?.message },
        'não consegui checar a versão do WhatsApp Web; usando a padrão do Baileys',
      );
    }

    const sock = makeWASocket({
      ...(version && { version }),
      auth: state,
      logger: logger.child({ module: 'baileys' }, { level: 'warn' }),
      browser: Browsers.windows('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
    });
    currentSock = sock;

    const handleUpsert = createHandler(sock);

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', (event) => {
      handleUpsert(event).catch((err) => logger.error({ err }, 'erro não tratado no handler'));
    });

    sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        logger.info('Escaneie o QR code abaixo: WhatsApp > Aparelhos conectados > Conectar um aparelho');
        qrcode.generate(qr, { small: true });
      }

      if (connection === 'open') {
        attempts = 0;
        logger.info('Conectado ao WhatsApp. O bot está online.');
        return;
      }

      if (connection === 'close') {
        if (stopped) return;
        const code = lastDisconnect?.error?.output?.statusCode;
        logger.warn({ code, reason: lastDisconnect?.error?.message }, 'conexão com o WhatsApp fechada');
        if (code === 405 && !warned405) {
          warned405 = true;
          logger.error(
            'Código 405: o WhatsApp recusou a conexão antes de gerar o QR. Costuma ser problema da biblioteca com o servidor do WhatsApp, não da sua configuração. Veja a seção "Solução de problemas" do README.',
          );
        }
        if (FATAL_REASONS.has(code)) {
          logger.error({ code }, FATAL_HELP[code]);
          onFatal?.(code);
          return;
        }
        // restartRequired (515) é esperado logo depois de parear: reconecta na hora.
        scheduleReconnect(code === DisconnectReason.restartRequired ? 0 : nextDelay());
      }
    });
  }

  await connect();

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      try {
        currentSock?.end(undefined);
      } catch {
        // socket já fechado
      }
    },
  };
}
