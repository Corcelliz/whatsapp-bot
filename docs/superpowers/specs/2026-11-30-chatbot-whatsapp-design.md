# Design — Chatbot de WhatsApp (Baileys + Gemini)

Data: 30/11/2026 · Aprovado por Guilherme em 30/11/2026

## Intenção e porquê
Projeto real e profissional, para estudo e portfólio: um bot de WhatsApp que conversa
em diálogo livre e tira dúvidas, rodando local. Serve para aprender integração com
WhatsApp (biblioteca não oficial) e com um modelo de IA gratuito.

## Objetivos
- Receber texto em conversa privada e responder com o Gemini (camada gratuita).
- Código limpo, em camadas, testável, com README em português.
- Rodar local no Windows, com sessão persistida (escaneia o QR uma vez).

## Não-objetivos (por enquanto)
- Memória/histórico de conversa (o bot é stateless).
- Grupos, mídia (áudio, imagem), banco de dados, deploy em nuvem, painel.

## Anti-objetivos
- Banir o número: usar número secundário, não responder em massa, lista de permitidos opcional.
- Vazar segredo: `.env` e `auth/` nunca vão para o Git.

## Restrições
- Node.js 22+, ESM.
- Baileys é não oficial: risco de banimento e quebra por atualização do WhatsApp.
- Camada gratuita do Gemini: limites de requisições por minuto e por dia, e o Google pode usar o conteúdo para melhorar produtos.

## Abordagem
Uma única forma sensata: Node puro, sem framework, com injeção de dependência simples
(o handler recebe `sock`, `askGemini`, `config`, `logger`), o que permite testar com `node --test`
sem rede e sem WhatsApp. Alternativas descartadas: API oficial (você pediu biblioteca não oficial),
framework de bot (peso desnecessário para o estudo), memória por conversa (fora do escopo).

## Decisões (minhas, a corrigir se quiser)
- Baileys `7.0.0-rc14` (latest do npm em 30/11/2026; a linha estável antiga é a 6.7.24).
- `@google/genai` (SDK atual do Gemini), `dotenv`, `pino`, `qrcode-terminal`.
- Modelo padrão `gemini-3.1-flash-lite` (troca por variável de ambiente `GEMINI_MODEL`).
- Fluxo: só texto de conversa privada; ignora grupos, status, canais e mensagens próprias.
  Mostra "digitando…", chama o Gemini com instrução de sistema e SEM histórico, responde citando a mensagem.
  Erro/limite (429) → resposta amigável. Mídia → aviso de que só entende texto.
- Estrutura: src/{config,whatsapp,ai,utils}, test/, auth/ (ignorado), docs/.

## Deixado ao construtor
Textos exatos das mensagens de erro, tamanho máximo de entrada e de saída, detalhes de reconexão.
