# Chatbot de WhatsApp com Gemini

[![CI](https://github.com/Corcelliz/whatsapp-bot/actions/workflows/ci.yml/badge.svg)](https://github.com/Corcelliz/whatsapp-bot/actions/workflows/ci.yml) ![Node.js 22+](https://img.shields.io/badge/node-%3E%3D22-3c873a) ![Baileys](https://img.shields.io/badge/WhatsApp-Baileys-25d366) ![Gemini](https://img.shields.io/badge/IA-Google%20Gemini-4285f4) [![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Bot de WhatsApp que conversa em diálogo livre e tira dúvidas, usando a biblioteca não oficial
[Baileys](https://github.com/WhiskeySockets/Baileys) e a API gratuita do Google Gemini.
Roda localmente e **não tem memória**: cada mensagem é respondida de forma independente.
Projeto de estudo e portfólio.

> **English summary.** A WhatsApp chatbot built with Node.js, [Baileys](https://github.com/WhiskeySockets/Baileys)
> (unofficial WhatsApp Web library) and the free tier of Google Gemini. It answers private text messages in
> free-form conversation, runs locally and is stateless (no conversation memory). Highlights: dependency-injected
> message handler (34 tests run with no network and no WhatsApp), typed Gemini errors that map to friendly replies,
> exponential-backoff reconnection, loop protection for single-number testing, a one-line Baileys patch for the
> WhatsApp 405 error, and CI with ESLint, Prettier and `node --test`.
>
> **Quick start:** `npm install`, copy `.env.example` to `.env` and set `GEMINI_API_KEY`, run `npm start`, scan
> the QR code with a **secondary** WhatsApp number. Run `npm run check` for lint, format check and tests.
> This is a study project; Baileys is unofficial and unaffiliated with WhatsApp or Meta, so use it at your own risk.

## Demonstração

<!-- Depois de tirar os prints, descomente e ajuste os nomes:
![Conversa com o bot](docs/img/conversa.png)
![Terminal com o bot online](docs/img/terminal.png)
![Demonstração em GIF](docs/img/demo.gif)
-->

_Prints e GIF a adicionar em `docs/img/`._

## Como funciona

```mermaid
flowchart LR
    U[Pessoa no WhatsApp] -->|mensagem| B[Baileys<br/>connection.js]
    B -->|messages.upsert| H[handler.js]
    H -->|filtros| F{Responder?}
    F -->|não: grupo, status, canal,<br/>número fora da lista, eco do bot| X[ignora]
    F -->|sim| G[gemini.js<br/>timeout + erros tipados]
    G -->|texto| H
    H -->|resposta citando a mensagem| B
    B --> U
```

Cada mensagem passa por estes passos: marca como lida, mostra "digitando…", consulta o Gemini e responde
citando a mensagem original. Se o Gemini falhar, a pessoa recebe uma resposta amigável em vez de silêncio.

## Decisões técnicas

- **Sem memória (stateless):** cada pergunta vai sozinha ao Gemini. É mais simples, mais barato e deixa a privacidade previsível. Memória é o próximo passo do roteiro.
- **Handler com injeção de dependências:** o `handler` recebe o socket, o cliente do Gemini e a config de fora, então os 34 testes rodam sem rede e sem WhatsApp.
- **Erros tipados do Gemini:** `rate_limit`, `timeout`, `empty` e `api` viram respostas diferentes e claras para a pessoa.
- **Reconexão com espera crescente:** de 1 s até 30 s; o reinício pedido pelo WhatsApp (código 515) reconecta na hora; sessão encerrada (401/440) para de vez em vez de ficar em loop.
- **Proteção contra loop no modo de teste:** com `RESPOND_TO_SELF=true` o bot responde no chat "Você", mas guarda o ID de cada resposta que envia e ignora o eco.
- **Patch para o Baileys:** o WhatsApp passou a recusar (erro 405) a plataforma "web" usada pela versão `7.0.0-rc14`. O projeto traz um patch de uma linha em `patches/`, aplicado sozinho pelo `npm install` (patch-package).
- **Segredos fora do Git:** chave do Gemini no `.env`, sessão do WhatsApp em `auth/`; ambos no `.gitignore`.

## Pré-requisitos

- Node.js 22 ou mais novo (`node -v`)
- Uma chave da API do Gemini: https://aistudio.google.com/apikey (gratuita, sem cartão)
- **Um número de WhatsApp secundário** (chip separado). A biblioteca não é oficial e o WhatsApp pode banir números usados com ela. Não use o seu número principal.

## Configuração

```bash
npm install
copy .env.example .env      # Windows (no Linux/macOS: cp .env.example .env)
```

Abra o `.env` e preencha ao menos `GEMINI_API_KEY`. As demais variáveis estão explicadas no próprio `.env.example`.

## Rodando

```bash
npm start
```

Na primeira vez aparece um QR code no terminal. No celular do **número secundário**:
WhatsApp → Aparelhos conectados → Conectar um aparelho → escaneie o QR.
A sessão fica salva em `auth/`, então das próximas vezes não pede o QR.

Para testar, mande mensagem **de outro número** para o número do bot. Mensagem enviada pelo próprio
número do bot é ignorada de propósito.

Para testar com um único número, use `RESPOND_TO_SELF=true`: o bot responde às mensagens que você escreve no chat "Você" (conversa consigo mesmo). Só vale para esse chat, e as respostas do próprio bot são ignoradas para não gerar loop.

Dica de segurança: preencha `ALLOWED_NUMBERS` com o seu número pessoal enquanto estiver testando.

## Testes e qualidade

```bash
npm test             # testes (node --test)
npm run lint         # ESLint
npm run format:check # Prettier
npm run check        # os três acima, como no CI
```

Os testes não usam rede nem WhatsApp: o handler e o cliente do Gemini recebem dependências falsas.
O CI do GitHub roda `lint`, `format:check` e `test` a cada push e pull request.

## Estrutura

```
src/
  index.js                 junta as peças e trata o encerramento
  config/env.js            lê e valida o .env
  ai/gemini.js             cliente do Gemini (timeout, erros tipados)
  ai/systemPrompt.js       instrução de sistema do bot
  whatsapp/connection.js   Baileys: QR, sessão, reconexão
  whatsapp/handler.js      decide se e como responder
  whatsapp/extractText.js  tira o texto da mensagem
  utils/logger.js          logs (pino)
test/                      node --test
auth/                      sessão do WhatsApp (ignorada pelo Git)
docs/superpowers/          desenho e plano do projeto
.github/                  CI (Actions), Dependabot e templates
```

## Limites e cuidados

- **Banimento:** biblioteca não oficial. Use chip secundário, não faça envio em massa.
- **Privacidade:** na camada gratuita do Gemini, o Google pode usar o conteúdo das conversas para melhorar seus produtos. Não envie dados sensíveis.
- **Limites de uso:** a camada gratuita tem limite por minuto e por dia. Ao estourar, o bot avisa a pessoa para tentar de novo.
- **Só texto:** áudio, imagem e figurinha recebem um aviso; grupos são ignorados.

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| `GEMINI_API_KEY não configurada` | Crie o `.env` a partir do `.env.example` e preencha a chave |
| Fica em "reconectando ao WhatsApp" e nunca mostra o QR | Veja no log a linha "conexão com o WhatsApp fechada": o `code` diz o motivo. `405` = o WhatsApp recusou a conexão. O projeto já traz um patch para o Baileys (pasta `patches/`, aplicado automaticamente pelo `npm install`): se o 405 persistir, rode `npm install` de novo e confira se a pasta existe. Outro código ou sem código: confira internet, firewall, antivírus ou proxy bloqueando `web.whatsapp.com` |
| Bot parou com "sessão encerrada" | Apague a pasta `auth/` e rode de novo para escanear um novo QR |
| "Outra instância abriu a mesma sessão" | Deixe só um `npm start` rodando |
| Responde sempre "Tive um problema…" | Rode com `LOG_LEVEL=debug` e veja o erro; confira a chave e o `GEMINI_MODEL` |
| "model not found" | Troque `GEMINI_MODEL` por outro modelo com camada gratuita |
| Não responde a ninguém | Veja se `ALLOWED_NUMBERS` está restringindo; mensagens de grupo são ignoradas |

## Roteiro

- [ ] Memória curta de conversa por contato
- [ ] Caso de uso real (ex.: atendimento com base de conhecimento)
- [ ] Suporte a áudio (transcrição) e imagens
- [ ] Rodar 24 h em um servidor

## Aviso

Projeto de estudo. O Baileys não é oficial e não tem relação com o WhatsApp ou a Meta; use por sua conta e risco.

## Contribuindo e segurança

Veja [CONTRIBUTING.md](CONTRIBUTING.md) e [SECURITY.md](SECURITY.md). Mudanças estão em [CHANGELOG.md](CHANGELOG.md).

## Licença

[MIT](LICENSE)
