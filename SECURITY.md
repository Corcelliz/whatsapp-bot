# Política de segurança

Este é um projeto de estudo e portfólio, mantido por uma pessoa só. Mesmo assim, segredos e a sessão do WhatsApp
merecem cuidado.

## Como relatar uma vulnerabilidade

Use o **relato privado de vulnerabilidades do GitHub**: aba **Security** do repositório → **Report a vulnerability**.
Por favor, **não abra uma issue pública** com detalhes de uma falha de segurança.

## O que nunca deve ir para o repositório

- A chave da API do Gemini (`GEMINI_API_KEY`). Ela fica só no `.env`, que está no `.gitignore`.
- A pasta `auth/` (sessão do WhatsApp): quem a tiver controla o número conectado.
- Números de telefone reais, prints com nomes ou conversas de terceiros.

Se uma chave ou sessão vazar: **revogue a chave no Google AI Studio**, apague a pasta `auth/` e desconecte o
aparelho em WhatsApp → Aparelhos conectados.

## Versões suportadas

Só a versão mais recente da branch `main`.
