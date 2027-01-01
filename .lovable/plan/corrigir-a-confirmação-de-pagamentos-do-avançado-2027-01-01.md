# Corrigir a confirmação de pagamentos do Avançado

## Situação confirmada
- O utilizador informou que o pedido ESC20270101917401 foi pago realmente por M-Pesa, por 50 MZN, após reduzir temporariamente o preço na EscalePay para testar. Não é uma alteração do preço comercial.
- O pedido não aparece nos eventos guardados pelo Melfy. A conta indicada tem email confirmado e subscrição Free activa, sem validade definida.
- O código exige 279 MT para o mensal ou 2.799 MT para o anual. Portanto, mesmo entregue, este pagamento de 50 MT não seria aceite automaticamente pelas regras actuais.
- A causa da ausência da entrega ainda não foi confirmada. Não concluir que o segredo está errado apenas pela ausência do evento.

## Objectivo
Verificar a entrega da EscalePay, corrigir a causa comprovada e validar o fluxo de activação sem novo pagamento, sem reduzir a segurança e sem mudar os preços normais.

## Passos
1. Verificar a função publicada e a existência dos segredos necessários sem mostrar os seus valores. Comparar a configuração publicada com a configuração do projecto e consultar os registos das chamadas.
2. Obter o histórico de entrega do pedido na EscalePay: destino, resultado HTTP e corpo enviado, sem segredos. Se não houver acesso directo à EscalePay, pedir ao utilizador esses detalhes e o reenvio do evento original; não inventar um evento nem declarar o pagamento verificado pelo fornecedor a partir do texto do comprovativo.
3. Corrigir apenas a causa demonstrada: destino incorrecto, segredo incompatível, falha da função ou interpretação do evento. Manter a autenticação da EscalePay e a correspondência com o email confirmado da conta.
4. Reenviar o pedido original e confirmar que fica registado. Os 50 MT devem continuar a ser identificados como valor fora do preço normal, com motivo claro; não aceitar qualquer pagamento barato como Avançado e não criar uma excepção permanente para este pedido.
5. Usar o pedido real como teste de entrega. Caso o proprietário queira também conceder acesso por este pagamento excepcional, confirmar o ciclo e a duração antes de uma concessão administrativa pontual, mantendo-a separada da activação automática normal e prevenindo uma segunda extensão pelo mesmo pedido.
6. Confirmar que o estado apresentado no Melfy acompanha a subscrição guardada. O código já consulta o plano a cada 30 segundos e ao voltar à janela; corrigir apenas se o teste demonstrar falha de actualização ou de leitura.

## Verificação
- Chamada sem segredo correcto é recusada.
- Reenvio do pedido original chega à caixa de eventos, com resultado rastreável.
- Pagamento de 50 MT não activa automaticamente um plano de 279 MT.
- Evento marcado pelo fornecedor como teste não activa acesso; o pagamento real reduzido não deve ser confundido com um evento de simulação.
- Pagamento confirmado com valor normal, moeda correcta e email confirmado activa o ciclo correspondente; reenvios não prolongam duas vezes.
- A página de subscrição mostra o mesmo plano e validade que estão guardados.
- Executar os testes relevantes e verificar os erros de compilação após alterações.

## Detalhes técnicos
Preservar a integração existente em escalepay-webhook, as regras puras em supabase/functions/_shared/escalepay.ts e a rotina process_escalepay_payment. Não alterar a estrutura de dados sem uma necessidade demonstrada. Preservar RLS, dados financeiros, validação do remetente e idempotência. Não divulgar segredos em mensagens, registos ou testes.

## Dependências externas
A verificação da entrega poderá precisar do histórico e de um reenvio na EscalePay pelo utilizador. Não é necessário efectuar outro pagamento. Nenhum acesso excepcional será concedido com duração presumida.
