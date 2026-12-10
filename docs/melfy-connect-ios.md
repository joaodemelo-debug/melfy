# Melfy Connect — configuração no iPhone (iOS)

## O que esta integração faz

O iPhone usa uma automação pessoal do Apple Atalhos para encaminhar mensagens M-Pesa que correspondam ao filtro configurado. O Atalho envia o texto à Edge Function do Melfy por HTTPS, autenticado por um token individual do dispositivo.

O Melfy não obtém acesso geral à aplicação Mensagens nem lê retroativamente a caixa de entrada. O fluxo depende da disponibilidade do gatilho Mensagem e das permissões/versão do iOS.

## Preparação no Melfy

1. Abrir Definições → Melfy Connect.
2. Associar o iPhone e copiar o token apresentado. O token é apresentado uma única vez.
3. Não partilhar o token. Se for perdido, revogar o dispositivo e associar novamente.
4. Confirmar que existe uma conta M-Pesa no Melfy. Para levantamentos e depósitos, também é necessária exatamente uma conta Dinheiro.

## Criar a automação pessoal

Os nomes dos menus podem variar entre versões do iOS.

1. Abrir **Atalhos** → **Automação** → criar automação pessoal.
2. Escolher o gatilho **Mensagem**.
3. Preferir o filtro **Remetente** se o identificador do remetente M-Pesa puder ser selecionado. Se não puder, usar **Mensagem contém** com uma expressão curta que exista nas mensagens M-Pesa e que não apareça em mensagens comuns.
4. Configurar para executar imediatamente / sem confirmação, se a versão do iOS apresentar essa opção.
5. Na ação seguinte, usar a entrada da automação como texto da mensagem recebida.

Se o iOS não permitir selecionar o remetente curto da operadora, não inventar um contacto nem usar um filtro amplo. Nesse caso, usar um termo distintivo do corpo do SMS e validar cuidadosamente com mensagens reais.

## Enviar o SMS ao Melfy

Adicionar a ação **URL** com o endpoint:

```
https://qoqzcgnmbydffskmwwyh.supabase.co/functions/v1/melfy-connect
```

O domínio exato deve ser copiado do painel Melfy Connect, que usa a URL do projeto Supabase configurado no Melfy.

Adicionar **Obter conteúdo do URL** com:
- Método: POST
- Cabeçalho: `Authorization` = `Bearer <TOKEN_DO_DISPOSITIVO>`
- Cabeçalho: `Content-Type` = `application/json`
- Corpo: JSON

Estrutura do corpo (a variável `Shortcut Input` deve ser inserida no campo `body`, não escrita literalmente):

```json
{
  "messages": [
    {
      "sender": "M-Pesa",
      "body": "<Shortcut Input>"
    }
  ]
}
```

O valor fixo `sender: "M-Pesa"` é uma indicação do filtro que configurou no gatilho; não é uma prova criptográfica da identidade do remetente. Por isso, o filtro do gatilho deve ser específico e o interpretador não cria movimentos quando os dados obrigatórios não são encontrados.

## Alternativa manual

Se a automação não estiver disponível:
1. Copiar o texto completo do SMS.
2. Abrir Definições → Melfy Connect.
3. Na área Teste manual / alternativa, introduzir o token do dispositivo e colar o SMS.
4. Enviar para o Melfy e consultar o estado na lista de mensagens.

## Limitações importantes

- Não há leitura geral ou retroativa da caixa de SMS.
- A automação pode depender de confirmação, desbloqueio e condições específicas da versão do iOS.
- Atalhos não fornece neste fluxo uma fila offline persistente garantida. Sem internet, o envio pode falhar; deve ser repetido manualmente quando a ligação regressar.
- O Atalho pode não conseguir selecionar o remetente curto M-Pesa no gatilho. Se isso ocorrer, usar um filtro de conteúdo distintivo e confirmar o remetente em testes reais.
- O texto SMS não é tratado como prova suficiente para atualizar o saldo do operador; o Melfy continua a calcular os saldos através dos movimentos confirmados.
- Os padrões de SMS devem ser validados com mensagens reais da operadora antes de ativar o registo automático em produção.

## Teste de aceitação antes de uso real

1. Associar um iPhone de teste.
2. Enviar uma mensagem de teste controlada pelo formulário manual.
3. Confirmar uma linha de sincronização e a mensagem recebida.
4. Confirmar que mensagens sem referência/data ou com formato desconhecido ficam pendentes.
5. Enviar a mesma mensagem novamente e confirmar que não duplica.
6. Testar as cinco operações com mensagens reais e verificar os movimentos no Melfy.
7. Revogar o dispositivo e confirmar que o token deixa de sincronizar.

## Publicar a infraestrutura Supabase

A interface não consegue ativar a API sozinha. Antes de associar o iPhone, a migração e a Edge Function têm de estar publicadas no projeto Supabase.

Com a Supabase CLI autenticada e a partir da raiz do repositório:

```sh
supabase link --project-ref qoqzcgnmbydffskmwwyh
openssl rand -base64 32
```

Copie o resultado do segundo comando e configure-o como Secret `MELFY_CONNECT_ENCRYPTION_KEY` no projeto Supabase (Edge Functions → Secrets). Não coloque essa chave no GitHub, no Lovable ou no frontend.

Depois publique a migração e a função:

```sh
supabase db push
supabase functions deploy melfy-connect --no-verify-jwt
```

A função tem de aceitar chamadas sem verificação JWT automática porque usa dois esquemas de autenticação próprios: JWT de sessão Melfy para associar/revogar dispositivos e token de dispositivo para sincronizar mensagens. A função valida ambos explicitamente.

Após a publicação, abrir Melfy → Definições → Melfy Connect e associar o iPhone. Se o projeto Supabase tiver migrações pendentes não relacionadas, rever o plano de migração antes de executar `db push`; não aplicar alterações não revistas em produção.
