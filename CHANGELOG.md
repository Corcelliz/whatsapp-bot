# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versionamento semântico.

## [1.0.0] - 2026-12-05

### Adicionado
- Bot de WhatsApp com Baileys e Google Gemini: conversa em texto, sem memória, rodando localmente.
- Tratador de mensagens com injeção de dependências, respostas amigáveis para cada tipo de erro do Gemini e
  proteção contra loop no modo de teste (`RESPOND_TO_SELF`).
- Reconexão com espera crescente e patch de uma linha para o erro 405 do Baileys.
- 34 testes sem rede e sem WhatsApp.
- CI no GitHub Actions (ESLint, Prettier e testes), Dependabot, `SECURITY.md`, `CONTRIBUTING.md` e templates.
- Resumo em inglês no README.

### Alterado
- Fim de linha padronizado em LF (`.gitattributes`, `.editorconfig`).
- Nome do pacote ajustado para `whatsapp-bot`, igual ao repositório.

### Segurança
- O log de inicialização não registra mais nenhum trecho da chave do Gemini.
