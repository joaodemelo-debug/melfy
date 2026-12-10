# Melfy Connect — infraestrutura inicial (M-Pesa)

Esta implementação adiciona a base de dados, o interpretador conservador de SMS e a API de ingestão. Não ativa a leitura de SMS no navegador nem instala uma aplicação Android/iOS.

## Componentes

- `../_shared/mpesa-parser.ts`: reconhecimento das cinco operações em português.
- `index.ts`: associação/desassociação de dispositivos e ingestão autenticada.
- `../../migrations/20261210153000_melfy_connect.sql`: tabelas, metadados de origem e políticas RLS.
- `../_shared/mpesa-parser.test.ts`: testes unitários com mensagens sintéticas (não são exemplos oficiais da operadora).

## Segredos necessários na Edge Function

Além das variáveis padrão do Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`), configurar:

- `MELFY_CONNECT_ENCRYPTION_KEY`: chave AES-256 em Base64, exatamente 32 bytes depois de descodificada. Gerar uma chave aleatória e guardá-la apenas nos Secrets do Supabase. Não a colocar no frontend, GitHub ou nesta documentação.

A função recusa guardar mensagens se a chave de encriptação não estiver configurada. O texto original é guardado cifrado com AES-GCM; a base de dados mantém apenas o hash para deduplicação.

## API

Endpoint: `/functions/v1/melfy-connect`

### Associar um dispositivo

Enviar um JWT de sessão Melfy no cabeçalho `Authorization: Bearer <user-jwt>`:

```json
{
  "action": "register",
  "device_name": "O meu Android",
  "platform": "android"
}
```

A resposta contém `device_token` uma única vez. Guardar esse token de forma segura no dispositivo; a base de dados guarda apenas o hash SHA-256.

### Sincronizar mensagens

Enviar o token do dispositivo no cabeçalho `Authorization: Bearer <device-token>`:

```json
{
  "messages": [
    {
      "sender": "M-Pesa",
      "body": "Mensagem SMS financeira original"
    }
  ]
}
```

Limite atual: 50 mensagens por pedido. O backend determina o utilizador através do token associado; nunca aceita `user_id` do corpo. O remetente deve estar identificado como M-Pesa; mensagens de outros remetentes ou sem remetente são ignoradas.

### Desassociar dispositivo

Enviar JWT de sessão Melfy:

```json
{
  "action": "revoke",
  "device_id": "UUID-do-dispositivo"
}
```

## Regras de segurança e classificação

- Sem operação reconhecida, valor, referência ou data/hora original, não é criado movimento; a mensagem fica pendente.
- Compras criam despesa; recebimentos criam receita; transferências enviadas usam `transfer_out`.
- Levantamentos e depósitos usam pares `transfer_out` / `transfer_in` com o mesmo `transfer_group`, sem afetar receitas/despesas.
- Taxas positivas são movimentos de despesa separados.
- O M-Pesa e a conta Dinheiro precisam de estar previamente associados. Para levantamento/depósito, deve existir exatamente uma conta de cada tipo; o sistema não cria contas nem escolhe uma arbitrariamente.
- Duplicados por hash da mensagem ou referência M-Pesa são ignorados por utilizador.
- A API não altera diretamente o saldo da conta; o saldo continua a ser derivado dos movimentos confirmados existentes.

## Limitações ainda abertas

1. Os padrões foram implementados sem amostras SMS reais fornecidas pelo utilizador. Os testes atuais usam texto sintético e não provam compatibilidade com todos os formatos emitidos pela Vodacom.
2. A interface de dispositivos, histórico, revisão de mensagens e correção manual pertence à Fase 3.
3. A aplicação Android nativa, fila offline e processo de submissão à Google Play pertencem à Fase 4.
4. O fluxo Shortcuts para iOS ainda precisa de ser desenhado e testado num iPhone.
5. A migração SQL e a Edge Function precisam de ser aplicadas/publicadas no projeto Supabase associado antes de a API estar operacional.

Executar os testes do parser num ambiente Deno:

```sh
deno test supabase/functions/_shared/mpesa-parser.test.ts
```
