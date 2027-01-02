# Melfy — interface e adesão

## Pedido actual — páginas que não carregam
- [x] Usar uma única ligação em tempo real da subscrição, partilhada por todos os elementos do ecrã.
- [x] Confirmar no navegador que Início, Relatórios e as restantes páginas abrem sem erro (11 páginas, computador e telemóvel).
- [x] Aplicar na base de dados a gestão do ciclo das subscrições que faltava e repor a compilação.
- [ ] Publicar a versão corrigida (aguarda o dono).

## Pedido actual — confirmação EscalePay
- [x] Confirmar que o pedido real de teste de 50 MT não está nos eventos recebidos e que a conta mantém Free activo.
- [x] Verificar o segredo configurado e a função publicada: sem segredo responde 401; com segredo e corpo inválido responde 400, sem criar eventos.
- [x] Executar os testes existentes de preços e interpretação de pagamentos (19 testes aprovados).
- [x] Confirmar no navegador que a página da subscrição apresenta o Free activo guardado, sem erros.
- [ ] Identificar e corrigir a causa da ausência da entrega (aguarda o registo de entrega da EscalePay com destino, resposta HTTP e corpo sem segredos).
- [ ] Verificar o reenvio do pedido original sem outro pagamento (aguarda acesso ao reenvio na EscalePay).
- [ ] Se for solicitado acesso excepcional pelos 50 MT, confirmar primeiro ciclo e duração; não alterar os preços comerciais nem aceitar valores reduzidos automaticamente.

## Notificações no iPhone
- [x] Verificar os segredos existentes e reproduzir a rejeição Apple.
- [x] Corrigir a identificação do remetente Apple sem trocar as chaves.
- [x] Publicar e confirmar o envio pela função actualizada: 8 envios aceites, zero falhas; pedido sem sessão recusado.
- [ ] Confirmar a apresentação do aviso num iPhone (aguarda verificação do dono).

## Pagamentos EscalePay
- [x] Completar e publicar a função que recebe os pagamentos da EscalePay e activa o Avançado.
- [x] Aplicar a estrutura do Melfy Connect em falta e repor a compilação.
- [ ] Confirmar com um pagamento real: moeda e valor enviados pela EscalePay (pedido real de teste efectuado, entrega ainda não recebida; ver pedido actual).
- [x] Manter os limites do Free apenas na aplicação, sem os aplicar no servidor, conforme decisão do dono.

## Pedido atual
- [ ] Criar cartões virtuais empilhados no dashboard, com seleção por arrasto e movimentos filtrados pela conta escolhida.
- [ ] Simplificar o cabeçalho: data atual, sem botões de notificações/definições e sem saudação “Olá, João”.
- [ ] Organizar Definições como lista de páginas independentes.
- [ ] Uniformizar as cores em tons suaves e melhorar Orçamento e formulários para telemóvel.
- [ ] Verificar em dimensões móveis e desktop.

## Melhorias anteriores
- [ ] Adaptar a apresentação visual à referência xFinance e substituir a marca por Melfy.
- [ ] Criar página inicial pública e página de planos com adesão e pagamento.
- [ ] Preservar o acesso à área financeira num endereço próprio.
- [ ] Refinar navegação, hierarquia visual e controlos partilhados.
- [ ] Corrigir listas, filtros e janelas em ecrãs pequenos.
- [ ] Resolver a falha de compilação que impede a publicação, comunicada durante este trabalho.
