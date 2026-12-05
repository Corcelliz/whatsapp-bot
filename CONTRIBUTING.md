# Como contribuir

Obrigado pelo interesse! Este é um projeto de estudo, então sugestões e correções são bem-vindas.

## Rodando localmente

```bash
npm install
cp .env.example .env     # no Windows: copy .env.example .env
npm run check            # lint + formatação + testes
```

Os testes não usam rede nem WhatsApp, então rodam sem chave e sem número.

## Antes de abrir um Pull Request

1. Crie uma branch a partir da `main`.
2. Rode `npm run format` e `npm run check`: o CI roda os mesmos passos.
3. Escreva commits curtos no formato `tipo: descrição` (`feat`, `fix`, `docs`, `chore`, `test`, `style`).
4. Inclua teste para o que mudou, quando houver comportamento novo.

## Regras importantes

- **Nunca** envie `.env`, a pasta `auth/`, chaves ou números de telefone reais.
- Use um **número de WhatsApp secundário** para testar. A biblioteca (Baileys) não é oficial.
