# Resumo e decisões — Departamento Pessoal V3

Cópia das seções 1, 2, 3 e 5 de [PLANO_200_ETAPAS.md](PLANO_200_ETAPAS.md), que é grande demais para o GitHub mostrar formatado. As respostas do dono são registradas no plano.

## 1. Cabeçalho

- **Sistema:** Departamento Pessoal V3 (`adm01-debug/Departamento_Pessoal_V3`), banco canônico Supabase `frjbfeamybqsejlvmqbl`.
- **Data do plano:** 25/12/2026. **HEAD atual da `main`:** `171b09e95bbc1e44ad6d9e7cd7386ad57d5f151c`.
- **Auditorias usadas e versão que cada uma leu:**
  - `docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29/` (base `068b8bc`), 7.876 itens.
  - `docs/auditoria/RECONFERENCIA_2026-12-05/` (base `9294459`), com as 318 etapas de QA e os 96 itens AUD.
  - `docs/auditoria/atualizacao-2026-12-14/` (base `1263954e`), itens DP e VA.
  - `docs/qa/05-PROGRESSO.md` (302 de 318 etapas de QA concluídas).
- **Itens no inventário:** 8.518, dos quais 363 já fechados. **Em aberto:** 8.155. **Etapas:** 200, em 7 ondas mais preparação e fechamento.
- **Destino dos 8.155:** 3.622 viram etapa, 1.735 ficam adiados por decisão do dono e 2.798 saem com motivo (seção 8).
- **Como foi lido:** as 8.518 linhas foram lidas por título, estado, o que falta e início da evidência; a evidência completa foi aberta nos itens que ancoram cada etapa. Na área de testes, 495 itens foram lidos um a um e 874 cruzados por script. Nada do plano foi executado: as provas citadas vêm de leitura do código e de consultas somente leitura no banco.
- **Arquivos da auditoria lidos (bytes):** `docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29/`: 01-folha-pagamento.md 895.502, 02-esocial-fiscal-guias.md 694.476, 03-rescisao-desligamento.md 288.423, 04-seguranca-rbac-lgpd-auditoria.md 1.278.707, 05-banco-migrations-rls.md 1.409.313, 06-ponto-jornada.md 510.710, 07-ferias-afastamentos.md 272.067, 08-beneficios-descontos-consignado.md 260.951, 09-admissao-onboarding.md 270.502, 10-colaboradores-cadastros-organizacao.md 704.146, 11-documentos-contratos-assinatura.md 284.139, 12-sst-saude-ocupacional.md 170.094, 13-edge-functions-backend.md 476.335, 14-integracoes-externas.md 630.761, 15-avaliacao-ninebox-feedback.md 266.132, 16-recrutamento-selecao.md 70.378, 17-treinamentos.md 284.418, 18-relatorios-dashboards-ia.md 675.285, 19-infra-ci-deploy-observabilidade.md 1.461.510, 20-testes-qualidade.md 2.890.939, 21-ui-ux-design-system-pwa.md 1.891.789, 22-outros.md 935.533, README.md 8.803, commits-desde-19-11.txt 12.018, pendencias.csv 7.610.949; `docs/auditoria/RECONFERENCIA_2026-12-05/`: README.md 44.508, reconferencia.csv 674.238; `docs/auditoria/atualizacao-2026-12-14/`: 00-resumo.md 4.511, README.md 15.086, itens-por-area.csv 50.376, itens.csv 51.813, orfaos.md 11.913; `docs/qa/05-PROGRESSO.md` 327.034.
- **Agentes executores:** agentes de IA; preencher a coluna `agente` do CSV ao iniciar cada etapa.
- **Arquivos:** este plano, [RESUMO_E_DECISOES.md](RESUMO_E_DECISOES.md) (leitura do dono), [plano_200_etapas.csv](plano_200_etapas.csv) (acompanhamento) e [matriz_rastreabilidade.csv](matriz_rastreabilidade.csv) (uma linha por item da auditoria).

## 2. Resumo para o dono

- **Onda 1 (E006 a E047):** a folha de janeiro calcula com as tabelas novas, passa a existir cópia de segurança testada, as chaves antigas são trocadas e o ponto pelo celular volta a gravar.
- **Onda 2 (E048 a E086):** folha, férias, rescisão, guias e painéis mostram o valor certo; saem da tela números inventados e botões que não fazem nada.
- **Onda 3 (E087 a E112):** você passa a ser avisado quando algo falha; relógio de ponto, e-mail, WhatsApp e pagamento pelo servidor funcionam de ponta a ponta.
- **Ondas 4 e 5 (E113 a E135):** sai o que ninguém usa, e o banco passa a recusar dado errado.
- **Onda 6 (E136 a E167):** telas que hoje criam e não corrigem ficam completas: 13º, holerite no portal, eSocial, onboarding, SST e avaliação.
- **Onda 7 e fechamento (E168 a E200):** testes barram o erro antes de publicar, os documentos dizem a verdade e tudo é conferido de novo.
- **O que depende de você:** 81 das 200 etapas mexem em banco, segredos, CI ou custo e esperam o seu ok uma a uma.
- **Decisões:** são 48, todas com recomendação. As cinco primeiras destravam o que mais pesa: pagamento de salários, eSocial, troca de chaves, cópia de segurança e banco de testes.
- **Mais urgente:** tabelas de 2027 da folha, cópia de segurança e as duas rotinas de aviso que falham todos os dias.

## 3. Decisões pendentes

As primeiras travam mais trabalho. Sem resposta, vale o caminho escrito em cada uma; etapa R3 nunca avança só por falta de resposta.

### D01 — Pagar salários pelo servidor

- **Itens afetados:** 31 nas etapas que dependem dela.
- **Pergunta:** Hoje o arquivo que o banco usa para pagar os salários é montado no computador de quem clica. Quando passar tudo para o servidor, com registro e dupla aprovação?
- **(A)** Só depois de o servidor gerar os dois formatos (CNAB 240 e 400) iguais aos atuais e de um mês de teste. Mais tempo (3 etapas), menor risco de um banco recusar o arquivo.
- **(B)** Ligar já com CNAB 240 e deixar o 400 de fora. Mais rápido; se alguma conta usar o 400, o pagamento dela para.
- **(C)** Manter no navegador. Custo zero agora; continua sem trilha confiável de quem gerou e enviou.
- **Recomendação:** (A), porque erro em pagamento de salário custa mais do que esperar um ciclo de teste.
- **Etapas bloqueadas:** E025, E111 (e atrasa 2 que dependem delas: E054, E110).
- **Se não houver resposta:** Executar E025 e E026 e deixar a flag desligada; E111 espera a resposta.
- **Resposta do dono (data):** pendente.

### D02 — Transmissão automática ao governo

- **Itens afetados:** 59 adiados por ela (seção 8) e 78 nas etapas que dependem dela.
- **Pergunta:** O sistema deve enviar sozinho os eventos ao eSocial, FGTS Digital e DCTFWeb? Hoje isso está desligado de propósito e falta o certificado digital da empresa.
- **(A)** Não agora: o contador ou o RH continua enviando pelo portal e o sistema prepara os dados e guarda o recibo oficial. Sem custo novo.
- **(B)** Fazer: comprar certificado ICP-Brasil A1 por CNPJ (custo anual a cotar), testar em ambiente restrito do governo e só depois ligar. Projeto grande, com risco de multa se enviar errado.
- **(C)** Contratar um serviço pronto de mensageria eSocial: custo mensal a cotar, prazo menor que (B).
- **Recomendação:** (A), porque ainda não há nenhum evento gravado e os dados-base (rubricas, lotação, S-1200) precisam ficar corretos primeiro. Reavaliar depois da etapa E143.
- **Etapas bloqueadas:** E093, E127, E143, E144, E153 (e atrasa 2 que dependem delas: E173, E185).
- **Se não houver resposta:** Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo.
- **Resposta do dono (data):** pendente.

### D03 — Troca das credenciais expostas

- **Itens afetados:** 78 nas etapas que dependem dela.
- **Pergunta:** Podemos pausar o projeto antigo do Supabase e trocar as chaves e senhas dos incidentes já registrados? Quem acompanha a janela?
- **(A)** Pausar o projeto antigo já e trocar o resto numa janela de cerca de 1 hora à noite. Possível queda curta; dá para retomar o projeto antigo.
- **(B)** Só trocar as chaves, mantendo o projeto antigo ligado. Mantém custo e superfície de risco.
- **(C)** Não trocar agora. O incidente continua aberto e o verificador de segredos segue vermelho.
- **Recomendação:** (A), porque é a única que encerra o incidente de vez.
- **Etapas bloqueadas:** E010, E168.
- **Se não houver resposta:** Preparar inventário e roteiro, não trocar nada e lembrar o dono toda semana.
- **Resposta do dono (data):** pendente.

### D04 — Cópia de segurança: frequência, prazo e onde guardar

- **Itens afetados:** 3 adiados por ela (seção 8) e 37 nas etapas que dependem dela.
- **Pergunta:** Que proteção o sistema deve ter contra perda da folha, do ponto e dos cadastros?
- **(A)** Cópia diária própria guardada por 30 dias, mais uma cópia cifrada fora do Supabase (R2 ou S3). Poucos reais por mês pelo volume atual (⚠ confirmar); perda máxima de 1 dia; protege até contra perda da conta.
- **(B)** Só a recuperação por horário (PITR) paga do Supabase. Perde-se minutos, mas a mensalidade é maior (⚠ confirmar no painel) e a cópia fica no mesmo fornecedor.
- **(C)** As duas.
- **(D)** Deixar como está, sem cópia própria comprovada.
- **Recomendação:** (A), porque resolve o maior risco com custo baixo; avaliar (B) depois do primeiro ensaio de restauração.
- **Etapas bloqueadas:** E007, E009.
- **Se não houver resposta:** Ligar só a cópia diária própria, sem contratar nada, e parar antes de criar o armazenamento externo.
- **Resposta do dono (data):** pendente.

### D05 — Banco separado só para testes

- **Itens afetados:** 101 nas etapas que dependem dela.
- **Pergunta:** Onde rodar os testes que provam que uma empresa não vê os dados da outra? Eles gravam e apagam dados, então não podem usar o banco real.
- **(A)** Banco temporário criado e destruído a cada verificação no próprio GitHub: sem mensalidade, alguns dias de trabalho, verificação alguns minutos mais lenta; risco: a cópia da estrutura pode não montar de primeira
- **(B)** Projeto Supabase separado só para testes: mais parecido com o real, custo mensal novo (⚠ confirmar valor no plano atual) e um segredo a mais para guardar
- **(C)** Deixar como está: a verificação continua aparecendo verde sem testar nada
- **Recomendação:** (A), porque não tem mensalidade nem segredo novo e nunca encosta em dado real; se não montar em 2 dias de trabalho, passar para (B).
- **Etapas bloqueadas:** E085.
- **Se não houver resposta:** Preparar e provar a opção A em PR aberta, sem tornar obrigatória nem criar projeto pago.
- **Resposta do dono (data):** pendente.

### D06 — Segundo fator obrigatório para admin e RH

- **Itens afetados:** 2 nas etapas que dependem dela.
- **Pergunta:** Admin e RH devem ser obrigados a usar o código do celular (segundo fator) para ver folha, conta bancária e mudar papéis?
- **(A)** Obrigatório para admin e RH, com prazo de 7 dias depois da etapa E011. Sem custo; quem não cadastrar fica sem acesso às telas sensíveis até cadastrar.
- **(B)** Obrigatório só para admin. Menos atrito; o RH continua acessando folha e contas só com senha.
- **(C)** Opcional, como hoje. Nenhum esforço; uma senha vazada basta para chegar à folha.
- **Recomendação:** (A), porque são só 9 pessoas e é a proteção mais barata contra senha roubada.
- **Etapas bloqueadas:** E012.
- **Se não houver resposta:** Fazer a etapa E011 (cadastro liberado) e deixar a etapa E012 pronta em PR, sem aplicar.
- **Resposta do dono (data):** pendente.

### D07 — Folhas antigas que não batem

- **Itens afetados:** 26 nas etapas que dependem dela.
- **Pergunta:** Existem folhas de 2025-12, 2026-05 e 2026-06 marcadas como pagas sem nenhum colaborador dentro, e a de 2026-07 com total diferente da soma. São testes ou folhas reais?
- **(A)** São testes: guardar uma cópia e retirar do sistema. Rápido; painéis e médias ficam corretos.
- **(B)** São reais: reabrir e recalcular com os dados da época. Mais trabalho e exige a folha do contador para conferir.
- **(C)** Deixar como estão, marcadas como "histórico sem itens" e fora dos totais.
- **Recomendação:** (A) se o RH confirmar que não houve pagamento por essas folhas; caso contrário, (C).
- **Etapas bloqueadas:** E026 (e atrasa 3 que dependem delas: E054, E110, E111).
- **Se não houver resposta:** Aplicar (C): nada é apagado, as folhas ficam fora dos totais e a regra nova vale só para folhas novas.
- **Resposta do dono (data):** pendente.

### D08 — Como descontar benefícios no holerite

- **Itens afetados:** 9 nas etapas que dependem dela.
- **Pergunta:** Há 74 adesões a benefícios cadastradas e nenhuma é descontada pelo cálculo. A folha deve passar a descontar pela parte do colaborador que está no cadastro?
- **(A)** Sim, a partir da próxima folha aberta: parte do colaborador de cada benefício, vale-transporte limitado a 6% do salário e valores proporcionais aos dias. O líquido de algumas pessoas vai cair; é preciso avisar antes.
- **(B)** Só vale-transporte agora e o resto depois. Menor efeito no líquido, mas a empresa segue pagando a parte do colaborador nos demais.
- **(C)** Não descontar; a tela passa a dizer que é só cadastro.
- **Recomendação:** (A), depois de o RH conferir os valores por tipo em E060 e com aviso prévio aos colaboradores.
- **Etapas bloqueadas:** E061 (e atrasa 1 que dependem delas: E172).
- **Se não houver resposta:** Construir e testar com a opção A em folha de teste, sem ligar em folha real.
- **Resposta do dono (data):** pendente.

### D09 — Limite do consignado e dos descontos somados

- **Itens afetados:** 14 nas etapas que dependem dela.
- **Pergunta:** O sistema usa dois limites para empréstimo consignado: 30% do salário-base em um lugar e 35% do líquido em outro. Qual vale, e deve haver um limite para a soma dos descontos?
- **(A)** 35% do salário líquido para consignado, conferido com o contador, e alerta quando a soma dos descontos voluntários passar do limite do mês. Contratos atuais não mudam.
- **(B)** 30% para tudo. Mais conservador; alguns pedidos hoje aceitos seriam recusados.
- **(C)** Manter os dois. Sem custo; a resposta depende da tela usada.
- **Recomendação:** (A), porque é a regra que a edge e o service já aplicam; o percentual legal vigente deve ser confirmado pelo contador antes.
- **Etapas bloqueadas:** E027 (e atrasa 3 que dependem delas: E092, E173, E185).
- **Se não houver resposta:** Valer o limite menor (30%) em todos os caminhos até a confirmação e fazer só a baixa automática de parcelas.
- **Resposta do dono (data):** pendente.

### D10 — Exclusão de colaborador e CPF repetido entre empresas

- **Itens afetados:** 5 nas etapas que dependem dela.
- **Pergunta:** O sistema deve impedir a exclusão de quem já tem histórico e aceitar a mesma pessoa nas duas empresas?
- **(A)** Sim para os dois: com histórico só há desligamento, e o mesmo CPF pode ter um cadastro por empresa. Sem custo; risco baixo; cadastro errado com histórico passa a exigir correção em vez de exclusão.
- **(B)** Só impedir a exclusão e manter CPF único no sistema inteiro. Mais simples, mas continua impossível admitir a mesma pessoa na segunda empresa.
- **(C)** Deixar como está. Uma exclusão continua podendo apagar ponto, férias e holerites, que precisam ser guardados.
- **Recomendação:** (A), porque o histórico trabalhista precisa ser guardado por anos e o grupo tem duas empresas no sistema.
- **Etapas bloqueadas:** E037.
- **Se não houver resposta:** Executar só a parte de impedir a exclusão (B) e deixar o CPF por empresa pronto em PR separada.
- **Resposta do dono (data):** pendente.

### D11 — Alcance do administrador, papéis novos e tela de permissões

- **Itens afetados:** 13 adiados por ela (seção 8) e 19 nas etapas que dependem dela.
- **Pergunta:** O administrador deve enxergar todas as empresas ou só as dele? Precisamos de papéis como financeiro e auditor e de uma tela para editar permissões?
- **(A)** Administrador enxerga só as empresas às quais está vinculado; mantém os papéis atuais; permissões continuam mudadas por programação.
- **(B)** Administrador geral de todas as empresas, por escrito, com filtro pela empresa ativa na tela.
- **(C)** Criar papéis financeiro e auditor, papel por empresa e tela de matriz. Módulo novo, de várias semanas.
- **Recomendação:** (B) por enquanto, porque há uma empresa em uso real e os administradores são poucos; reabrir (A) ou (C) quando entrar a segunda empresa ou um financeiro separado. Ver também QA-030.
- **Etapas bloqueadas:** E015 (e atrasa 1 que dependem delas: E168).
- **Se não houver resposta:** Manter o alcance atual do administrador, documentado, e fechar só as policies dos outros papéis na etapa E015.
- **Resposta do dono (data):** pendente.

### D12 — LGPD: como atender exclusão sem contrariar a regra "nada é apagado"

- **Itens afetados:** 7 adiados por ela (seção 8) e 83 nas etapas que dependem dela.
- **Pergunta:** Quando um ex-colaborador pedir exclusão, o que pode ser feito, quem autoriza, e o que publicar de política de privacidade?
- **(A)** Anonimizar só quem está desligado, com pedido formal e prazo legal vencido; na auditoria, só os dados daquela pessoa viram código e as demais linhas antigas ficam como estão; purga automática segue desligada; o jurídico escreve a política e os termos.
- **(B)** O mesmo de (A), mais mascarar todas as linhas antigas de auditoria. Reduz exposição, mas altera registro histórico.
- **(C)** Não anonimizar ninguém e responder cada pedido por escrito. Sem mudança no sistema; risco em fiscalização.
- **Recomendação:** (A), porque atende a lei sem apagar histórico nem mexer em prova.
- **Etapas bloqueadas:** E041, E048, E168 (e atrasa 1 que dependem delas: E049).
- **Se não houver resposta:** Aplicar as proteções da etapa E041 e a trava de conclusão da etapa E048, sem executar anonimização; QA-046 (linhas antigas), página de privacidade, termos e purga ficam paradas.
- **Resposta do dono (data):** pendente.

### D13 — Assinatura do colaborador na rescisão

- **Itens afetados:** 30 nas etapas que dependem dela.
- **Pergunta:** Como o colaborador confirma a rescisão no sistema? Hoje é um administrador que clica "Assinar pelo colaborador".
- **(A)** RH anexa o termo assinado em papel ou por assinatura eletrônica e o sistema registra quem anexou: simples, sem custo.
- **(B)** O colaborador assina com o próprio login no portal: mais forte, porém depende de ele ainda ter acesso; prazo maior.
- **(C)** Manter o clique do administrador: rápido, mas frágil se o colaborador contestar.
- **Recomendação:** (A), porque gera prova documental sem depender do acesso de quem está saindo.
- **Etapas bloqueadas:** E034, E035 (e atrasa 3 que dependem delas: E144, E147, E185).
- **Se não houver resposta:** Destravar o fluxo (etapa E034) e exigir o anexo como em (A) na etapa E035.
- **Resposta do dono (data):** pendente.

### D14 — Código de barras das guias

- **Itens afetados:** 19 nas etapas que dependem dela.
- **Pergunta:** O sistema mostra nas guias um código de barras que ele mesmo inventou e que nenhum órgão reconhece. Retiramos e passamos a guardar o código oficial que o RH pega no portal?
- **(A)** Retirar o código inventado e deixar o RH colar o oficial: sem custo, etapa pequena, elimina o risco de pagamento perdido.
- **(B)** Contratar integração que emite a guia oficial: custo mensal a cotar, exige certificado digital, prazo longo.
- **(C)** Manter como está: sem trabalho, mas com risco de alguém tentar pagar um código inválido.
- **Recomendação:** (A), porque corrige o risco agora e não impede a integração depois.
- **Etapas bloqueadas:** E033, E145 (e atrasa 4 que dependem delas: E065, E110, E111, E185).
- **Se não houver resposta:** Executar (A); nada é apagado, pois as tabelas de guia estão vazias.
- **Resposta do dono (data):** pendente.

### D15 — Obrigações extintas e o que vai para o contador

- **Itens afetados:** 23 adiados por ela (seção 8) e 41 nas etapas que dependem dela.
- **Pergunta:** Retiramos as promessas de SEFIP, CAGED, RAIS, DIRF e SPED contábil e entregamos ao contador só a planilha de lançamentos da folha?
- **(A)** Retirar e entregar planilha CSV e relatório analítico. Sem custo; o lançamento por rubrica espera o contador mandar o plano de contas.
- **(B)** Construir já o lançamento por rubrica com plano de contas padrão. Trabalho grande e risco de refazer.
- **(C)** Integrar direto com o sistema do contador (Domínio ou Alterdata) ou gerar os arquivos contábeis. Contrato e custo a confirmar; meses de trabalho.
- **Recomendação:** (A), porque parte dessas obrigações não existe mais, o arquivo SPED atual não é aceito e sem o plano de contas qualquer automação sai errada.
- **Etapas bloqueadas:** E044 (e atrasa 1 que dependem delas: E185).
- **Se não houver resposta:** Vale (A), sem apagar tabela nenhuma.
- **Resposta do dono (data):** pendente.

### D16 — Quiosque de ponto: manter com PIN ou desligar

- **Itens afetados:** 8 nas etapas que dependem dela.
- **Pergunta:** O quiosque (tablet compartilhado) vai ser usado pela empresa?
- **(A)** Manter, com PIN obrigatório e tablet cadastrado pelo RH. Sem custo novo; o RH precisa entregar um PIN a cada pessoa que for usar.
- **(B)** Desligar o quiosque e usar só relógio Henry e celular. Mais barato e mais seguro; quem não tem celular nem relógio fica sem opção.
- **(C)** Deixar como está. Sem trabalho, mas a marcação feita no quiosque vale menos como prova numa disputa trabalhista.
- **Recomendação:** (A), porque mantém a opção para quem não usa o relógio e fecha a brecha; se ninguém usa o tablet, (B) resolve mais rápido.
- **Etapas bloqueadas:** E063.
- **Se não houver resposta:** Preparar a etapa com o PIN obrigatório e não ligar em produção; o quiosque segue como hoje, com o risco registrado.
- **Resposta do dono (data):** pendente.

### D17 — Tolerância da CLT e o que fazer com os meses já registrados

- **Itens afetados:** 5 nas etapas que dependem dela.
- **Pergunta:** A apuração diária deve valer só daqui para frente ou recalcular também os 121 dias já registrados (até 22/11)?
- **(A)** Só daqui para frente, com a regra da lei (5 minutos por marcação, 10 no dia). Nada do passado muda.
- **(B)** Recalcular também o passado que ainda não foi fechado. Mostra horas extras e atrasos nunca apurados; pode gerar valores a pagar ou a explicar.
- **Recomendação:** (A), porque os registros antigos ainda não vieram do relógio real; recalcular agora criaria horas extras sobre dado incompleto.
- **Etapas bloqueadas:** E087 (e atrasa 11 que dependem delas: E089, E090, E091, E092, E110, E111, E114, E140, E141, E173, E185).
- **Se não houver resposta:** Aplicar (A).
- **Resposta do dono (data):** pendente.

### D18 — Banco de horas: prazo, limite e saldo vencido

- **Itens afetados:** 17 nas etapas que dependem dela.
- **Pergunta:** Qual é o acordo de banco de horas da empresa: prazo para compensar, limite de horas e o que acontece com o que vence?
- **(A)** Acordo individual por escrito: 6 meses de prazo, limite sugerido de 40 horas (número da empresa, não da lei), e o que vencer é pago como hora extra.
- **(B)** Acordo com o sindicato: até 12 meses. Dá mais folga, mas exige a convenção assinada.
- **(C)** Não ter banco de horas: toda hora extra é paga no mês. Mais simples, com custo mensal maior.
- **Recomendação:** (A), porque é o prazo que a lei permite por acordo individual escrito e já é o padrão usado no cálculo.
- **Etapas bloqueadas:** E140.
- **Se não houver resposta:** Criar a tela com os valores de (A) sugeridos e sem gravar; o RH só salva depois da sua resposta.
- **Resposta do dono (data):** pendente.

### D19 — Colaborador pedindo férias pelo Portal

- **Itens afetados:** 3 nas etapas que dependem dela.
- **Pergunta:** O colaborador pode pedir férias sozinho pelo Portal, com aprovação do gestor e do RH?
- **(A)** Sim, o pedido entra como solicitação e segue a aprovação de hoje (gestor e depois RH). Sem custo novo; precisa criar o acesso dos colaboradores.
- **(B)** Não, o Portal só mostra as férias, e o pedido continua com o RH. Menos trabalho agora, mais trabalho manual depois.
- **Recomendação:** (A), porque o botão já existe e hoje leva a uma tela que o colaborador não pode usar.
- **Etapas bloqueadas:** E091.
- **Se não houver resposta:** Entregar só a leitura das próprias férias e esconder o botão de pedir.
- **Resposta do dono (data):** pendente.

### D20 — Nível da assinatura dos contratos

- **Itens afetados:** 10 adiados por ela (seção 8) e 16 nas etapas que dependem dela.
- **Pergunta:** A assinatura eletrônica atual (link individual, CPF, IP, data e código de verificação) basta, ou você quer contratar assinatura com certificado digital?
- **(A)** Manter a assinatura eletrônica simples e reforçar as provas: sem custo mensal, pronta com as etapas E042 e E094; risco: numa disputa, a prova é mais discutível que a do certificado
- **(B)** Contratar provedor de certificado digital: custo por assinatura ou mensalidade (cotar), semanas de integração, prova mais forte
- **(C)** Assinatura simples para todos e certificado só para contratos de maior valor: custo menor que B, dois fluxos para manter
- **Recomendação:** (A), porque nenhum contrato foi gerado até hoje; primeiro o fluxo precisa funcionar de verdade, e a troca de provedor depois não desfaz nada.
- **Etapas bloqueadas:** E042, E094 (e atrasa 2 que dependem delas: E150, E174).
- **Se não houver resposta:** Seguir com (A): reforçar provas e não contratar nada.
- **Resposta do dono (data):** pendente.

### D21 — Telas que prometem o que não fazem

- **Itens afetados:** 3 adiados por ela (seção 8) e 7 nas etapas que dependem dela.
- **Pergunta:** O canal de ética diz "denúncia anônima" mas exige login, o canal da contabilidade não avisa o contador, e foto/logo têm área de envio que não funciona. Corrigir o texto agora ou construir o recurso?
- **(A)** Dizer a verdade na tela agora (denúncia sigilosa; canal como registro interno; sem área de foto/logo): 1 etapa, sem custo
- **(B)** Construir os três recursos (formulário público sem login, e-mail ao contador, armazenamento de fotos): cerca de 3 etapas extras, com mudança no banco e risco de abuso no formulário aberto
- **(C)** (A) agora e só foto/logo depois, como etapa separada
- **Recomendação:** (A), porque a promessa falsa de anonimato expõe o colaborador e a empresa hoje; o recurso pode vir depois sem retrabalho.
- **Etapas bloqueadas:** E045.
- **Se não houver resposta:** Aplicar (A). Nada é prometido além do que funciona.
- **Resposta do dono (data):** pendente.

### D22 — Um só caminho para gerar contrato e modelos

- **Itens afetados:** 8 nas etapas que dependem dela.
- **Pergunta:** Existem dois geradores de contrato de trabalho: o oficial (modelos aprovados, com registro) e o do menu "Gerador Docs" (texto fixo, sem registro). Fica só o oficial?
- **(A)** Contrato só pelo caminho oficial; o Gerador Docs fica para declarações e termos, com modelos editáveis e cópia registrada: sem custo
- **(B)** Remover o Gerador Docs inteiro: mais simples, mas o RH perde declarações e termos
- **(C)** Manter os dois: risco de sair contrato com cláusula antiga e sem cópia guardada
- **Recomendação:** (A), porque elimina o contrato sem registro e mantém o que o RH usa no dia a dia.
- **Etapas bloqueadas:** E067 (e atrasa 2 que dependem delas: E115, E174).
- **Se não houver resposta:** Tirar só o contrato de trabalho do Gerador Docs e manter o resto como está até você responder.
- **Resposta do dono (data):** pendente.

### D23 — Desligar funções publicadas que ninguém usa

- **Itens afetados:** 52 nas etapas que dependem dela.
- **Pergunta:** Duas funções de servidor (uma leitura de documentos antiga e uma assinatura digital antiga) estão publicadas sem nenhuma tela que as chame. Pode desligar?
- **(A)** Desligar as duas e apagar o código morto ligado a elas: sem custo; volta em minutos se precisar
- **(B)** Manter publicadas: sem trabalho agora, mas é superfície aberta e código que confunde quem dá manutenção
- **Recomendação:** (A), porque os fluxos em uso já fazem as duas coisas por outro caminho mais seguro.
- **Etapas bloqueadas:** E115.
- **Se não houver resposta:** Remover só o código do site e deixar as funções publicadas até a sua autorização.
- **Resposta do dono (data):** pendente.

### D24 — Admitir sem exame admissional

- **Itens afetados:** 4 nas etapas que dependem dela.
- **Pergunta:** O sistema deve impedir a conclusão da admissão de quem não tem exame admissional apto?
- **(A)** Impedir sempre. Protege a empresa; uma admissão urgente espera o exame.
- **(B)** Impedir, mas deixar o administrador liberar com justificativa registrada. Mais flexível, com risco de virar hábito.
- **(C)** Só avisar. Mantém o risco atual de multa.
- **Recomendação:** (A), porque o exame é exigido antes de a pessoa começar a trabalhar e uma exceção não elimina o risco.
- **Etapas bloqueadas:** E105.
- **Se não houver resposta:** Executar a (A) apenas para admissões novas; as já concluídas não mudam.
- **Resposta do dono (data):** pendente.

### D25 — Módulos legais de segurança do trabalho que não existem

- **Itens afetados:** 21 adiados por ela (seção 8).
- **Pergunta:** Quer que o sistema ganhe telas próprias para CIPA, SESMT, DDS, APR, Permissão de Trabalho, ergonomia, inspeções e investigação de acidente?
- **(A)** Não construir agora: seguir com a clínica ou consultoria e guardar os documentos na aba Programas da SST. Custo zero de sistema; exige confirmar com a consultoria o que a lei cobra da empresa.
- **(B)** Construir só o que a consultoria disser que é obrigatório para o número de empregados e o ramo. Algumas semanas de trabalho por módulo.
- **(C)** Construir todos. Vários meses, com risco de telas sem uso.
- **Recomendação:** (A) agora, com uma pergunta à consultoria de segurança: "com o nosso número de empregados e ramo, quais destes são obrigatórios?". São poucos colaboradores cadastrados (16 em atividade), e parte das exigências depende do tamanho do quadro. A obrigação legal continua existindo fora do sistema.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Vale a (A): nada é construído, os itens ficam registrados como adiados e as etapas E076 a E155 seguem.
- **Resposta do dono (data):** pendente.

### D26 — Quem dá a palavra final na avaliação

- **Itens afetados:** 78 nas etapas que dependem dela.
- **Pergunta:** Depois que o gestor aprova a avaliação, o RH ainda precisa validar o potencial da pessoa?
- **(A)** Não: a aprovação do gestor é final. É como o sistema funciona hoje; só limpa botões e textos que dizem o contrário.
- **(B)** Sim: o RH valida depois. Mais controle e um passo a mais; exige religar a tela e testar de novo.
- **Recomendação:** (A), porque já é o comportamento atual, o quadro é pequeno e o RH pode reabrir uma avaliação com justificativa.
- **Etapas bloqueadas:** E159, E178.
- **Se não houver resposta:** Seguir a (A); a função de validação continua guardada no banco, então voltar atrás é possível.
- **Resposta do dono (data):** pendente.

### D27 — Por quanto tempo guardar currículos

- **Itens afetados:** 3 nas etapas que dependem dela.
- **Pergunta:** Depois que a vaga fecha, por quanto tempo a empresa guarda o currículo de quem não foi contratado?
- **(A)** 12 meses, com lista mensal para o RH descartar. Permite reaproveitar candidatos e limita a exposição.
- **(B)** 6 meses. Menos risco, banco de talentos menor.
- **(C)** 24 meses, com autorização escrita do candidato. Exige colher a autorização.
- **Recomendação:** (A), um prazo fácil de explicar ao candidato; vale confirmar com o jurídico.
- **Etapas bloqueadas:** E160.
- **Se não houver resposta:** Usar 12 meses como filtro; nada é apagado sem alguém do RH confirmar.
- **Resposta do dono (data):** pendente.

### D28 — Para onde vão os avisos de falha

- **Itens afetados:** 3 adiados por ela (seção 8) e 63 nas etapas que dependem dela.
- **Pergunta:** Quando a produção falhar, onde o aviso deve chegar? E em que conta fica o Sentry?
- **(A)** E-mail do responsável e Sentry no plano gratuito
- **(B)** WhatsApp pelo n8n já existente: mais visível, com mais uma peça que pode cair
- **(C)** Slack ou plantão pago: mensalidade e canal novo
- **Recomendação:** A agora; somar a B se um e-mail passar despercebido. Slack e plantão pago: não fazer agora.
- **Etapas bloqueadas:** E097, E099.
- **Se não houver resposta:** Avisos por e-mail e issue no GitHub; o Sentry aguarda a conta, e o healthcheck segue vermelho.
- **Resposta do dono (data):** pendente.

### D29 — Quanta aprovação humana exigir nas mudanças

- **Itens afetados:** 10 adiados por ela (seção 8) e 47 nas etapas que dependem dela.
- **Pergunta:** Toda mudança deve esperar a aprovação de uma pessoa? E o código deve continuar público?
- **(A)** Manter: 12 testes obrigatórios sem exceção, sem aprovação por mudança, código público
- **(B)** Exigir um revisor só no ambiente Production (banco e funções): cada aplicação espera um clique
- **(C)** Exigir aprovação em toda mudança e tornar o código privado: mais controle, entregas mais lentas e perda de recursos gratuitos do GitHub (⚠ confirmar custo)
- **Recomendação:** B para banco e funções. A C, não fazer agora: com um só responsável, tudo passaria a esperar por ele.
- **Etapas bloqueadas:** E131.
- **Se não houver resposta:** Vale a A; a E131 entrega o resto sem mudar o ambiente Production.
- **Resposta do dono (data):** pendente.

### D30 — Ambiente de homologação separado

- **Itens afetados:** 16 adiados por ela (seção 8).
- **Pergunta:** Contratar um segundo banco só para testes, separado da produção?
- **(A)** Agora: novo projeto Supabase (mensalidade extra, ⚠ confirmar), carga de dados fictícios e manutenção dobrada das mudanças de banco
- **(B)** Adiar: seguir testando na empresa fictícia dentro da produção, com E2E de leitura nas PRs
- **Recomendação:** B, não fazer agora. Reavaliar antes de ligar o envio real ao eSocial ou de incluir outra empresa, quando um teste errado passa a custar caro.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Mantém-se a B; testes continuam usando a empresa fictícia da produção.
- **Resposta do dono (data):** pendente.

### D31 — O caminho por Docker ainda é plano?

- **Itens afetados:** 5 adiados por ela (seção 8) e 77 nas etapas que dependem dela.
- **Pergunta:** O sistema roda na Vercel. Vale manter a receita para rodar em servidor próprio (Docker)?
- **(A)** Não: arquivar a receita e parar de mantê-la
- **(B)** Sim: manter como plano de contingência, com construção testada a cada mudança (mais tempo de CI e manutenção constante)
- **Recomendação:** A. Ninguém usa, nada a testa, e a receita arquivada pode voltar se um dia for preciso.
- **Etapas bloqueadas:** E175 (e atrasa 1 que dependem delas: E176).
- **Se não houver resposta:** Fica como está até a E175; os itens de container continuam parados.
- **Resposta do dono (data):** pendente.

### D32 — Teste logado como condição para publicar

- **Itens afetados:** 36 nas etapas que dependem dela.
- **Pergunta:** O teste que entra no sistema com conta fictícia e só lê telas deve ser obrigatório antes de cada publicação?
- **(A)** Sim, com conta fictícia sem poder de gravar e só em PRs do próprio repositório: cada PR espera alguns minutos a mais
- **(B)** Não, continuar testando depois de publicar: mais rápido, mas o erro já chegou ao usuário quando é visto
- **Recomendação:** (A), porque está quase pronto na PR #1864 e o teste logado vem estável (14 de 15 execuções verdes).
- **Etapas bloqueadas:** E184 (e atrasa 3 que dependem delas: E185, E186, E187).
- **Se não houver resposta:** Atualizar a PR e rodar como aviso, sem bloquear publicação.
- **Resposta do dono (data):** pendente.

### D33 — Exigência mínima de testes

- **Itens afetados:** 37 nas etapas que dependem dela.
- **Pergunta:** Qual exigência automática de testes deve barrar uma publicação?
- **(A)** Exigência alta (80-90%) só em folha, rescisão, férias, CNAB e login; no resto, o nível real medido, que só pode subir
- **(B)** 80% em tudo: semanas de trabalho em telas simples antes de liberar novas entregas
- **(C)** Manter o piso geral atual de 72%, que não distingue folha de tela decorativa
- **Recomendação:** (A), porque protege onde o erro custa dinheiro sem travar o resto.
- **Etapas bloqueadas:** E188.
- **Se não houver resposta:** Corrigir só a medição e manter os pisos atuais, sem mudar o que barra publicação.
- **Resposta do dono (data):** pendente.

### D34 — Tabelas vazias que ninguém usa

- **Itens afetados:** 74 nas etapas que dependem dela.
- **Pergunta:** Podemos remover as 40 tabelas vazias que nenhuma tela usa?
- **(A)** Remover em um lote, com a estrutura salva para recriar se preciso. Sem custo e sem perda de dado, porque estão vazias.
- **(B)** Manter todas. Nada quebra, mas seguem aparecendo como pendência e pedindo manutenção de segurança.
- **Recomendação:** (A), porque estão vazias, têm substituta ou nunca foram usadas, e a estrutura fica guardada.
- **Etapas bloqueadas:** E113 (e atrasa 7 que dependem delas: E122, E123, E124, E134, E169, E170, E171).
- **Se não houver resposta:** Fazer só o PR que limpa as referências no código e deixar a migration de remoção aberta, sem aplicar.
- **Resposta do dono (data):** pendente.

### D35 — Migrations antigas

- **Itens afetados:** 267 nas etapas que dependem dela.
- **Pergunta:** Encerramos a ideia de juntar todas as migrations antigas em uma só?
- **(A)** Encerrar: os arquivos antigos ficam como história, com um mapa, e um retrato atual do banco serve de ponto de recuperação. Cerca de 2 PRs, risco baixo.
- **(B)** Juntar tudo em uma migration única. Repositório mais limpo, mas exige mexer no registro oficial de produção, com risco alto e sem ganho para o usuário.
- **Recomendação:** (A), porque entrega a recuperação sem tocar no registro de produção.
- **Etapas bloqueadas:** E170, E171.
- **Se não houver resposta:** Seguir (A), que não altera produção e pode ser revista depois.
- **Resposta do dono (data):** pendente.

### D36 — Prazo de guarda da auditoria

- **Itens afetados:** 12 nas etapas que dependem dela.
- **Pergunta:** Por quanto tempo guardar os registros de quem fez o quê no sistema?
- **(A)** 5 anos para auditoria de RH, folha e ponto; 1 ano para log técnico. É o prazo que config_retencao já traz para auditoria (1.825 dias).
- **(B)** Para sempre, como está hoje. Nada se perde, mas cresce sem limite e guarda dado pessoal além do necessário.
- **Recomendação:** (A), com o prazo só registrado agora e nenhuma exclusão ligada nesta etapa. ⚠ confirmar o prazo com a contabilidade ou o jurídico.
- **Etapas bloqueadas:** E008 (e atrasa 5 que dependem delas: E098, E099, E104, E105, E106).
- **Se não houver resposta:** Manter a auditoria sem exclusão e aplicar prazo só ao histórico técnico do agendador.
- **Resposta do dono (data):** pendente.

### D37 — Webhooks próprios ou malha de eventos

- **Itens afetados:** 25 nas etapas que dependem dela.
- **Pergunta:** O DP tem dois caminhos para avisar outros sistemas: a malha de eventos do ecossistema, que já roda a cada minuto, e um cadastro de webhooks na tela de Integrações que nunca enviou nada. Ficamos só com a malha?
- **(A)** Só a malha: tirar o cadastro de webhooks e as duas funções paralelas. Uma PR, sem custo, risco baixo porque nada usa.
- **(B)** Ligar os webhooks: publicar a função, criar a chave e acionar a cada evento. Mais trabalho, um segundo canal para manter e vigiar; só vale se houver um sistema de fora do ecossistema para receber.
- **Recomendação:** (A), porque a malha já está rodando, é o padrão dos outros sistemas da empresa e nenhum webhook foi cadastrado até hoje.
- **Etapas bloqueadas:** E100 (e atrasa 2 que dependem delas: E101, E177).
- **Se não houver resposta:** Esconder só o botão "Novo Webhook" (não promete o que não faz) e manter as funções no ar até a resposta.
- **Resposta do dono (data):** pendente.

### D38 — Login com Gov.br

- **Itens afetados:** 12 nas etapas que dependem dela.
- **Pergunta:** Vale pedir ao governo a credencial para o login com Gov.br no DP?
- **(A)** Esconder o botão agora e deixar o código pronto; pedir a credencial só se houver necessidade. Sem custo.
- **(B)** Pedir a credencial já. Depende do credenciamento da empresa junto ao Gov.br/SERPRO, que pode exigir requisitos formais e levar semanas; o dono precisa conduzir.
- **(C)** Remover de vez o login Gov.br. Menos código para manter, mas perde o que já foi feito.
- **Recomendação:** (A), porque são 16 colaboradores, o login por e-mail funciona e hoje o botão só dá erro.
- **Etapas bloqueadas:** E073.
- **Se não houver resposta:** Seguir com (A): esconder o botão, sem apagar nada.
- **Resposta do dono (data):** pendente.

### D39 — Capas de treinamento criadas por inteligência artificial

- **Itens afetados:** 60 adiados por ela (seção 8) e 33 nas etapas que dependem dela.
- **Pergunta:** A geração automática de capas de curso está pronta e desligada. Ligamos?
- **(A)** Deixar desligada; as capas seguem enviadas à mão e só a parte sem uso no navegador sai. Sem custo.
- **(B)** Ligar: exige chave paga da OpenAI, limite de gasto, agendamento, botão na tela e a correção prévia de duas falhas (fila que trava e possível cobrança dupla).
- **(C)** Apagar o módulo inteiro. Limpa duas funções e três tabelas, mas perde o que já foi feito.
- **Recomendação:** (A), porque há 3 cursos e 2 trilhas: a imagem não muda o resultado e o gasto não se paga.
- **Etapas bloqueadas:** E119.
- **Se não houver resposta:** Continua desligada; ninguém cadastra chave.
- **Resposta do dono (data):** pendente.

### D40 — Ligar ou esconder o que depende de IA paga

- **Itens afetados:** 7 nas etapas que dependem dela.
- **Pergunta:** O assistente de perguntas e a leitura automática de documentos dependem de uma conta paga no provedor DeepSeek. Quer manter ligados?
- **(A)** Manter só o assistente de perguntas gerais, sem dados de pessoas, e esconder a leitura de documentos até existir base legal: custo mensal baixo por uso; risco pequeno.
- **(B)** Esconder tudo o que usa IA até decidir o provedor: custo zero; o RH perde o assistente.
- **(C)** Ligar tudo, incluindo leitura de RG e atestados: exige contrato com o provedor e registro de base legal, porque documento de pessoal sai do Brasil; risco alto de LGPD.
- **Recomendação:** (A), porque entrega utilidade sem enviar documento de colaborador para fora.
- **Etapas bloqueadas:** E108.
- **Se não houver resposta:** A etapa E108 só mede e esconde o que responder "não configurado"; nenhuma chave é contratada nem cadastrada.
- **Resposta do dono (data):** pendente.

### D41 — Novos recursos de IA (currículo, sentimento, previsão, fraude)

- **Itens afetados:** 39 adiados por ela (seção 8).
- **Pergunta:** Quer investir agora em IA para prever desligamentos, avaliar pessoas, ler currículos ou medir o humor da equipe?
- **(A)** Não fazer agora: continuam os alertas por regras claras (faltas, afastamentos), que já funcionam; custo zero.
- **(B)** Fazer um piloto só de leitura de currículo com revisão humana: 2 a 3 PRs, conta de IA e autorização do candidato.
- **(C)** Construir os módulos dos planos antigos: meses de trabalho, custo fixo e risco trabalhista por decisão automática sobre pessoas.
- **Recomendação:** (A), porque com 16 pessoas e 2 desligamentos não há dado para prever nada com seriedade.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Vale (A): nada novo de IA é construído.
- **Resposta do dono (data):** pendente.

### D42 — Manual do sistema, processos do RH e página de ajuda

- **Itens afetados:** 30 adiados por ela (seção 8).
- **Pergunta:** Quando escrever o manual do usuário, o passo a passo dos processos (admissão, férias, folha, rescisão) e as regras da empresa?
- **(A)** Depois do plano de design e das ondas 1 a 3: 1 rodada de 2 a 3 PRs, com telas já estáveis; até lá o RH usa o tour guiado.
- **(B)** Agora: ficará pronto antes, mas parte precisará ser refeita, porque há dezenas de PRs de tela abertas.
- **(C)** Só as regras da empresa agora: o RH responde um questionário de prazos, limites e quem aprova (cerca de 1 hora) e um agente organiza.
- **Recomendação:** (A), com (C) assim que o RH tiver uma hora, porque as regras não dependem das telas.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Vale (A): nenhum manual é escrito e nenhuma regra é inventada por agente.
- **Resposta do dono (data):** pendente.

### D43 — Painéis extras: orçamento de pessoal, Metabase e montador de relatórios

- **Itens afetados:** 8 adiados por ela (seção 8).
- **Pergunta:** Você quer comparar gasto com orçamento, contratar uma ferramenta de gráficos (Metabase) ou montar relatórios livres?
- **(A)** Nenhum por ora; usar os relatórios fixos das etapas E139 e E162 e o plano B de gráficos que já existe: custo zero.
- **(B)** Só o orçamento: 1 PR com tela de cadastro por departamento e mês; exige que alguém preencha os valores todo ano.
- **(C)** Contratar o Metabase: mensalidade ou servidor próprio, 1 a 2 PRs e manutenção; ganha gráficos livres.
- **Recomendação:** (A) agora e (B) quando houver um orçamento anual para comparar.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Vale (A): o quadro "orçado x real" continua mostrando que não há orçamento cadastrado.
- **Resposta do dono (data):** pendente.

### D44 — Idioma das telas

- **Itens afetados:** 9 adiados por ela (seção 8) e 12 nas etapas que dependem dela.
- **Pergunta:** O sistema deve funcionar em inglês e espanhol, ou só em português?
- **(A)** Só português: tirar o seletor, que hoje não muda nada
- **(B)** Traduzir de verdade: trabalho grande, tela por tela
- **Recomendação:** A: a equipe usa português e o seletor atual engana.
- **Etapas bloqueadas:** E046 (e atrasa 2 que dependem delas: E166, E183).
- **Se não houver resposta:** Vale A: a E046 retira o seletor e a tradução fica adiada.
- **Resposta do dono (data):** pendente.

### D45 — Uso no celular além do ponto

- **Itens afetados:** 37 adiados por ela (seção 8) e 15 nas etapas que dependem dela.
- **Pergunta:** O RH e os colaboradores vão usar o sistema pelo celular a ponto de pagar por aplicativo próprio, telas só de celular e trabalho sem internet?
- **(A)** Não agora: site adaptado e instalável (E165)
- **(B)** Fila sem internet também para outras telas, guardando dado no aparelho
- **(C)** Aplicativo Android na loja
- **Recomendação:** A: medir o uso no celular antes de gastar; B guarda dado de pessoal fora do sistema.
- **Etapas bloqueadas:** E165 (e atrasa 2 que dependem delas: E166, E183).
- **Se não houver resposta:** Vale A.
- **Resposta do dono (data):** pendente.

### D46 — Páginas de Termos, Privacidade, Ajuda, Suporte e Sobre

- **Itens afetados:** 8 adiados por ela (seção 8).
- **Pergunta:** Quem escreve e aprova os textos dessas páginas?
- **(A)** RH e jurídico entregam os textos e aí criamos as páginas
- **(B)** Só Privacidade e Ajuda
- **(C)** Não ter essas páginas
- **Recomendação:** B: são as duas que a pessoa procura; Privacidade precisa do jurídico.
- **Etapas bloqueadas:** nenhuma; a resposta só muda o que fica adiado.
- **Se não houver resposta:** Nada é publicado, para não pôr no ar texto sem aprovação.
- **Resposta do dono (data):** pendente.

### D47 — Código pronto e desligado

- **Itens afetados:** 58 nas etapas que dependem dela.
- **Pergunta:** A empresa pretende usar a integração contábil Domínio/Alterdata, os disparos automáticos por WhatsApp e o rastreamento técnico que estão no código sem uso?
- **(A)** Não: apagar; o histórico guarda
- **(B)** Sim: manter e abrir etapa própria para ligar cada um
- **Recomendação:** A: não estão ligados a nenhuma tela e confundem quem mantém.
- **Etapas bloqueadas:** E166 (e atrasa 1 que dependem delas: E183).
- **Se não houver resposta:** A E166 mantém só esses 4 arquivos e apaga o resto.
- **Resposta do dono (data):** pendente.

### D48 — O que fica para depois

- **Itens afetados:** 1.371, listados com o motivo na seção 8.
- **Pergunta:** podemos deixar fora destas 200 etapas os módulos novos, as reformas internas e os refinamentos sem uso hoje?
- **(A)** Adiar todos os grupos abaixo e rever na E193. Custo zero agora; nada é apagado.
- **(B)** Puxar um grupo para este plano. Cada um custa de 1 a 6 etapas, tira outra do lugar e pode trazer mensalidade.
- **Recomendação:** (A), porque a base tem 16 colaboradores e nenhum desses itens corrige valor, prazo ou acesso.
- **Etapas bloqueadas:** nenhuma. **Se não houver resposta:** vale (A).

| Grupo | Itens | O que está dentro | Se for puxar um, comece por |
|---|---:|---|---|
| Folha e benefícios | 93 | PLR, comissões, simuladores avulsos, previdência, integrações com VR, Alelo e Sodexo, envio de PIX direto ao banco | reajuste coletivo, na data-base da categoria |
| eSocial, guias e rescisão | 33 | EFD-Reinf, informe de rendimentos, painel de eventos, registro preliminar, carta de desligamento, novos tipos de rescisão | informe de rendimentos, se o contador não entregar |
| Ponto e férias | 59 | reconhecimento facial automático, digital pelo celular, aplicativo de loja, outros fornecedores de ponto, catracas, calculadoras avulsas | arquivo fiscal AEJ completo, quando houver certificado |
| Pessoas e documentos | 77 | mesmo CPF em mais de uma lotação, matriz e filial, assistentes em passos, classificação por IA, antivírus pago, telas só de celular | várias lotações por pessoa |
| SST, treinamento e avaliação | 28 | plataforma de aulas, relatórios específicos, IA de currículo, portais de vagas, ligação da avaliação com aumento | relatório de desempenho, depois do primeiro ciclo completo |
| Segurança e LGPD | 65 | login corporativo, chave de acesso, SMS, bloqueio por país, lista de aparelhos conectados, mudança do local da sessão | teste de invasão externo |
| Banco | 55 | viagens, veículos, visitantes, sucessão, partição de tabelas, busca textual, catálogos do eSocial ainda sem uso | catálogos do eSocial, quando a transmissão for ligada |
| Integrações | 123 | bancos por API, SMS, Teams, Slack, Google Agenda, TOTVS, SAP, boleto, documentos gerados no servidor, reforma do gateway | API do banco que paga a folha |
| Relatórios e organização | 127 | agenda geral de RH, chat interno, cálculo de premiação, utilitários genéricos, reorganização de pastas e textos | agenda de vencimentos |
| Infraestrutura | 135 | servidores de monitoramento, réplica de banco, volta automática de versão, liga/desliga por módulo, automação da lista de migrations | liga/desliga por módulo |
| Testes | 157 | testes de peças visuais simples, metas de 100%, teste de carga, foto de tela, Storybook | foto de tela das 5 telas principais |
| Telas | 419 | centenas de peças genéricas dos planos antigos sem tela que as peça: vitrine, grade avançada, Gantt, efeitos, tema por empresa | nenhuma: criar quando uma tela pedir |

## 5. Mapa de ondas

| Onda | Objetivo de negócio | Etapas | Depende de | Paralelismo |
|---|---|---|---|---|
| Preparação | Deixar base, acesso, decisões e cópia de segurança prontos antes de mexer em qualquer coisa. | E001–E005 (5) | nada | em sequência |
| 1 · Estancar | Folha de janeiro calcula, existe cópia que restaura, credenciais trocadas e ninguém grava o que não pode. | E006–E047 (42) | E003, E004 e E005 | 41 de 42 podem correr ao lado de outra; 27 não esperam ninguém da própria onda |
| 2 · Valor certo | Folha, férias, rescisão, guias e painéis mostram o número correto, e a tela só promete o que faz. | E048–E086 (39) | verificação da onda 1 (E047) | 38 de 39 podem correr ao lado de outra; 34 não esperam ninguém da própria onda |
| 3 · Avisos e canais | Rotina que falha avisa alguém, e e-mail, WhatsApp, relógio e pagamento pelo servidor funcionam de ponta a ponta. | E087–E112 (26) | verificação da onda 2 (E086) | 25 de 26 podem correr ao lado de outra; 15 não esperam ninguém da própria onda |
| 4 · Limpeza | Sai do caminho o que ninguém usa, para o resto do plano mexer em menos arquivos. | E113–E121 (9) | verificação da onda 3 (E112) | 8 de 9 podem correr ao lado de outra; 8 não esperam ninguém da própria onda |
| 5 · Regras no banco | O banco recusa dado inválido, e os dados-base do eSocial ficam corretos. | E122–E135 (14) | verificação da onda 4 (E121) | 13 de 14 podem correr ao lado de outra; 11 não esperam ninguém da própria onda |
| 6 · Completar | Telas que criam e não editam, ou mostram e não salvam, passam a fechar o ciclo. | E136–E167 (32) | verificação da onda 5 (E135) | 31 de 32 podem correr ao lado de outra; 26 não esperam ninguém da própria onda |
| 7 · Provar e documentar | Testes barram o erro antes da publicação, e os documentos dizem o que o sistema faz hoje. | E168–E190 (23) | verificação da onda 6 (E167) | 22 de 23 podem correr ao lado de outra; 16 não esperam ninguém da própria onda |
| Fechamento | Conferir o que foi feito, corrigir o inventário e decidir o próximo ciclo. | E191–E200 (10) | verificação da onda 7 (E190) | reauditorias em paralelo; o resto em sequência |

Uma onda só começa quando a verificação da anterior libera. Exceção: etapa sem dependência e sem arquivo em comum pode ser adiantada se o dono pedir. Toda etapa com migration disputa a mesma lista de `canonical-migrations.yml`, por isso nunca aparece como paralela a outra com migration.

### Diagramas de dependência

Seta: a etapa de onde ela sai precisa terminar antes. Tracejado: vem de onda anterior. Em cor, etapa R3 (aprovação do dono).

#### Preparação

```mermaid
flowchart LR
  E001["E001 Registrar o ponto de partida"]
  E002["E002 Resolver a fila de PRs abertas"]
  E003["E003 Colher as respostas do dono às decisões"]
  E004["E004 Guardar um retrato do banco e uma cópia"]
  E005["E005 Conferir nos painéis"]
  E001 --> E002
  E002 --> E003
  E001 --> E004
  E001 --> E005
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E004 r3
```

#### Onda 1 · Estancar

```mermaid
flowchart LR
  E006["E006 Valores legais por ano em uma só fonte"]
  E007["E007 Fazer o backup diário rodar de verdade"]
  E008["E008 Religar os 2 avisos parados e definir"]
  E009["E009 Guardar uma cópia cifrada diária fora"]
  E010["E010 Encerrar as credenciais expostas"]
  E011["E011 Cadastro do segundo fator acessível"]
  E012["E012 Exigir segundo fator no servidor"]
  E013["E013 Fechar as permissões de tabela"]
  E014["E014 Visões"]
  E015["E015 Fechar as funções do banco com escopo"]
  E016["E016 Permissão por papel"]
  E017["E017 Portal do candidato"]
  E018["E018 Admissões e links de contratação"]
  E019["E019 calcular-folha volta a gravar"]
  E020["E020 Fechar e reabrir folha decidem"]
  E021["E021 Um único motor de folha"]
  E022["E022 Telas de folha que falham em todo uso"]
  E023["E023 Telas de folha"]
  E024["E024 Férias"]
  E025["E025 cnab-remessa gera o arquivo do banco"]
  E026["E026 Banco do pagamento"]
  E027["E027 Consignado e adiantamento"]
  E028["E028 Definir o gestor"]
  E029["E029 Fazer a batida online voltar a gravar"]
  E030["E030 Ajuste de ponto"]
  E031["E031 Faltas"]
  E032["E032 Atestados"]
  E033["E033 Guias"]
  E034["E034 Rescisão"]
  E035["E035 Rescisão"]
  E036["E036 Fazer a trava de versão recusar"]
  E037["E037 Proteger o histórico trabalhista"]
  E038["E038 Impedir gravação em dobro quando"]
  E039["E039 Fechar o escopo de dados das funções"]
  E040["E040 Conferir a cada publicação se"]
  E041["E041 Anonimização LGPD segura no banco"]
  E042["E042 Portal do candidato"]
  E043["E043 Retirar da tela de ponto os selos sem"]
  E044["E044 Tirar da tela obrigações extintas"]
  E045["E045 Tirar da tela quatro promessas falsas"]
  E046["E046 Tirar de cena os botões que prometem"]
  E047["E047 Verificar a onda 1"]
  E004 -.-> E006
  E005 -.-> E006
  E003 -.-> E007
  E004 -.-> E007
  E005 -.-> E007
  E003 -.-> E008
  E004 -.-> E008
  E005 -.-> E008
  E003 -.-> E009
  E004 -.-> E009
  E007 --> E009
  E003 -.-> E010
  E004 -.-> E010
  E005 -.-> E010
  E005 -.-> E011
  E003 -.-> E012
  E004 -.-> E012
  E011 --> E012
  E004 -.-> E013
  E005 -.-> E013
  E004 -.-> E014
  E013 --> E014
  E003 -.-> E015
  E004 -.-> E015
  E013 --> E015
  E014 --> E015
  E004 -.-> E016
  E005 -.-> E016
  E005 -.-> E017
  E004 -.-> E018
  E017 --> E018
  E005 -.-> E019
  E019 --> E020
  E006 --> E021
  E019 --> E021
  E020 --> E021
  E005 -.-> E022
  E005 -.-> E023
  E004 -.-> E024
  E019 --> E024
  E003 -.-> E025
  E019 --> E025
  E003 -.-> E026
  E004 -.-> E026
  E019 --> E026
  E003 -.-> E027
  E004 -.-> E027
  E020 --> E027
  E021 --> E027
  E005 -.-> E028
  E004 -.-> E029
  E005 -.-> E029
  E004 -.-> E030
  E028 --> E030
  E029 --> E030
  E005 -.-> E031
  E004 -.-> E032
  E005 -.-> E032
  E003 -.-> E033
  E005 -.-> E033
  E003 -.-> E034
  E005 -.-> E034
  E003 -.-> E035
  E004 -.-> E035
  E034 --> E035
  E004 -.-> E036
  E005 -.-> E036
  E003 -.-> E037
  E004 -.-> E037
  E005 -.-> E037
  E004 -.-> E038
  E005 -.-> E038
  E005 -.-> E039
  E004 -.-> E040
  E005 -.-> E040
  E003 -.-> E041
  E004 -.-> E041
  E005 -.-> E041
  E003 -.-> E042
  E004 -.-> E042
  E017 --> E042
  E005 -.-> E043
  E003 -.-> E044
  E005 -.-> E044
  E003 -.-> E045
  E005 -.-> E045
  E003 -.-> E046
  E005 -.-> E046
  E008 --> E047
  E009 --> E047
  E010 --> E047
  E012 --> E047
  E015 --> E047
  E016 --> E047
  E018 --> E047
  E022 --> E047
  E023 --> E047
  E024 --> E047
  E025 --> E047
  E026 --> E047
  E027 --> E047
  E030 --> E047
  E031 --> E047
  E032 --> E047
  E033 --> E047
  E035 --> E047
  E036 --> E047
  E037 --> E047
  E038 --> E047
  E039 --> E047
  E040 --> E047
  E041 --> E047
  E042 --> E047
  E043 --> E047
  E044 --> E047
  E045 --> E047
  E046 --> E047
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E006,E007,E008,E009,E010,E012,E013,E014,E015,E016,E018,E024,E026,E027,E029,E030,E032,E035,E036,E037,E038,E040,E041,E042 r3
```

#### Onda 2 · Valor certo

```mermaid
flowchart LR
  E048["E048 Pedidos LGPD na tela"]
  E049["E049 Trilha de auditoria gravada no servidor"]
  E050["E050 Porta do login"]
  E051["E051 Filtrar pela empresa ativa nas telas"]
  E052["E052 Tirar dado pessoal de logs"]
  E053["E053 Validar toda entrada não confiável"]
  E054["E054 Concluir a proteção dos dados bancários"]
  E055["E055 Simulador de 13º deixa de mostrar 'R$"]
  E056["E056 Tela da folha e compliance sem selo"]
  E057["E057 Regras que faltam no motor"]
  E058["E058 Encargos do empregador por empresa"]
  E059["E059 Média de horas extras"]
  E060["E060 Benefícios"]
  E061["E061 A folha desconta os benefícios"]
  E062["E062 Batida offline com a hora de Brasília"]
  E063["E063 Quiosque de ponto"]
  E064["E064 Indicadores de férias e absenteísmo"]
  E065["E065 Apurar GPS"]
  E066["E066 Seguro-desemprego"]
  E067["E067 Gerador de documentos"]
  E068["E068 Ficha e lista de colaboradores"]
  E069["E069 Organograma e seletor de empresa"]
  E070["E070 Tela de admissões do RH"]
  E071["E071 Cadastro e importação"]
  E072["E072 Gateway de dados"]
  E073["E073 Login com Gov.br"]
  E074["E074 Tirar números e pessoas de demonstração"]
  E075["E075 Fazer o menu Exames ler os ASOs reais"]
  E076["E076 Tela SST"]
  E077["E077 Exportações"]
  E078["E078 Dashboard e Executivo"]
  E079["E079 Painel sem número"]
  E080["E080 Projeção de custo de pessoal calculada"]
  E081["E081 Passivo trabalhista confiável"]
  E082["E082 Workflows"]
  E083["E083 Corrigir dado da empresa errada"]
  E084["E084 Fazer os testes de cálculo"]
  E085["E085 Provar no CI"]
  E086["E086 Verificar a onda 2"]
  E041 -.-> E048
  E047 -.-> E048
  E041 -.-> E049
  E047 -.-> E049
  E047 -.-> E050
  E047 -.-> E051
  E047 -.-> E052
  E047 -.-> E053
  E025 -.-> E054
  E026 -.-> E054
  E047 -.-> E054
  E047 -.-> E055
  E019 -.-> E056
  E020 -.-> E056
  E047 -.-> E056
  E021 -.-> E057
  E031 -.-> E057
  E047 -.-> E057
  E006 -.-> E058
  E021 -.-> E058
  E047 -.-> E058
  E021 -.-> E059
  E047 -.-> E059
  E047 -.-> E060
  E021 -.-> E061
  E060 --> E061
  E047 -.-> E062
  E029 -.-> E063
  E062 --> E063
  E031 -.-> E064
  E047 -.-> E064
  E021 -.-> E065
  E033 -.-> E065
  E047 -.-> E065
  E047 -.-> E066
  E047 -.-> E067
  E047 -.-> E068
  E047 -.-> E069
  E018 -.-> E070
  E047 -.-> E070
  E047 -.-> E071
  E038 -.-> E072
  E047 -.-> E072
  E047 -.-> E073
  E047 -.-> E074
  E047 -.-> E075
  E047 -.-> E076
  E047 -.-> E077
  E047 -.-> E078
  E078 --> E079
  E047 -.-> E080
  E078 --> E081
  E013 -.-> E082
  E047 -.-> E082
  E047 -.-> E083
  E047 -.-> E084
  E047 -.-> E085
  E048 --> E086
  E049 --> E086
  E050 --> E086
  E051 --> E086
  E052 --> E086
  E053 --> E086
  E054 --> E086
  E055 --> E086
  E056 --> E086
  E057 --> E086
  E058 --> E086
  E059 --> E086
  E061 --> E086
  E063 --> E086
  E064 --> E086
  E065 --> E086
  E066 --> E086
  E067 --> E086
  E068 --> E086
  E069 --> E086
  E070 --> E086
  E071 --> E086
  E072 --> E086
  E073 --> E086
  E074 --> E086
  E075 --> E086
  E076 --> E086
  E077 --> E086
  E079 --> E086
  E080 --> E086
  E081 --> E086
  E082 --> E086
  E083 --> E086
  E084 --> E086
  E085 --> E086
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E049,E050,E054,E056,E057,E058,E061,E063,E072,E076,E080,E081,E085 r3
```

#### Onda 3 · Avisos e canais

```mermaid
flowchart LR
  E087["E087 Apurar o ponto sozinho todo dia"]
  E088["E088 Relógio Henry"]
  E089["E089 Férias"]
  E090["E090 Programação de férias"]
  E091["E091 Portal do Colaborador"]
  E092["E092 Rescisão"]
  E093["E093 eSocial"]
  E094["E094 Provas de contrato e assinatura"]
  E095["E095 Vínculo e contrato de experiência"]
  E096["E096 Medida disciplinar"]
  E097["E097 Ligar o Sentry de verdade"]
  E098["E098 Fazer o painel de saúde enxergar rotina"]
  E099["E099 Healthcheck que reprova rotina quebrada"]
  E100["E100 Aposentar os webhooks paralelos"]
  E101["E101 Página Integrações"]
  E102["E102 WhatsApp/Zapp"]
  E103["E103 Provar em produção que e-mail"]
  E104["E104 Lembretes automáticos do DP"]
  E105["E105 Exame obrigatório por evento"]
  E106["E106 Lista de Pendências do painel com itens"]
  E107["E107 Relatórios agendados"]
  E108["E108 IA em produção"]
  E109["E109 Fazer o envio de avisos obedecer às"]
  E110["E110 Testar o caminho completo das 5 funções"]
  E111["E111 Pagar salários só pelo servidor"]
  E112["E112 Verificar a onda 3"]
  E062 -.-> E087
  E086 -.-> E087
  E071 -.-> E088
  E086 -.-> E088
  E087 --> E089
  E089 --> E090
  E013 -.-> E091
  E028 -.-> E091
  E032 -.-> E091
  E089 --> E091
  E027 -.-> E092
  E089 --> E092
  E016 -.-> E093
  E086 -.-> E093
  E042 -.-> E094
  E086 -.-> E094
  E086 -.-> E095
  E086 -.-> E096
  E086 -.-> E097
  E008 -.-> E098
  E086 -.-> E098
  E097 --> E099
  E098 --> E099
  E086 -.-> E100
  E100 --> E101
  E086 -.-> E102
  E102 --> E103
  E008 -.-> E104
  E039 -.-> E104
  E086 -.-> E104
  E008 -.-> E105
  E070 -.-> E105
  E075 -.-> E105
  E086 -.-> E105
  E008 -.-> E106
  E078 -.-> E106
  E086 -.-> E106
  E103 --> E107
  E086 -.-> E108
  E086 -.-> E109
  E025 -.-> E110
  E026 -.-> E110
  E065 -.-> E110
  E089 --> E110
  E021 -.-> E111
  E025 -.-> E111
  E026 -.-> E111
  E110 --> E111
  E088 --> E112
  E090 --> E112
  E091 --> E112
  E092 --> E112
  E093 --> E112
  E094 --> E112
  E095 --> E112
  E096 --> E112
  E099 --> E112
  E101 --> E112
  E104 --> E112
  E105 --> E112
  E106 --> E112
  E107 --> E112
  E108 --> E112
  E109 --> E112
  E111 --> E112
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E090,E091,E093,E094,E095,E096,E097,E098,E099,E100,E101,E103,E104,E106,E111 r3
```

#### Onda 4 · Limpeza

```mermaid
flowchart LR
  E113["E113 Remover 40 tabelas vazias que nenhuma"]
  E114["E114 Órfãos do ponto"]
  E115["E115 Remover código e funções órfãos"]
  E116["E116 Escrever e ensaiar a volta de versão"]
  E117["E117 Retirar 6 funções de servidor sem uso"]
  E118["E118 Concluir a retirada do Bitrix24"]
  E119["E119 Remover do navegador a camada morta"]
  E120["E120 Remover código sem uso e unificar"]
  E121["E121 Verificar a onda 4"]
  E112 -.-> E113
  E029 -.-> E114
  E087 -.-> E114
  E112 -.-> E114
  E067 -.-> E115
  E112 -.-> E115
  E112 -.-> E116
  E040 -.-> E117
  E112 -.-> E117
  E112 -.-> E118
  E112 -.-> E119
  E078 -.-> E120
  E112 -.-> E120
  E113 --> E121
  E114 --> E121
  E115 --> E121
  E116 --> E121
  E117 --> E121
  E118 --> E121
  E119 --> E121
  E120 --> E121
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E113,E115,E117,E118 r3
```

#### Onda 5 · Regras no banco

```mermaid
flowchart LR
  E122["E122 Ligar as 17 regras de dado criadas"]
  E123["E123 Regerar os tipos do banco e reprovar"]
  E124["E124 Travar no banco os status válidos"]
  E125["E125 Dados-base do eSocial"]
  E126["E126 Domínio de status fechado no banco"]
  E127["E127 eSocial"]
  E128["E128 eSocial"]
  E129["E129 Movimentações"]
  E130["E130 Ficha do colaborador com os campos"]
  E131["E131 Alinhar a proteção da main ao que está"]
  E132["E132 Validar a entrada e testar o contrato"]
  E133["E133 Corrigir no banco 4 falhas da aprovação"]
  E134["E134 Ligar as checagens de código desligadas"]
  E135["E135 Verificar a onda 5"]
  E113 -.-> E122
  E121 -.-> E122
  E113 -.-> E123
  E121 -.-> E123
  E076 -.-> E124
  E113 -.-> E124
  E121 -.-> E124
  E057 -.-> E125
  E121 -.-> E125
  E121 -.-> E126
  E125 --> E127
  E121 -.-> E128
  E121 -.-> E129
  E121 -.-> E130
  E121 -.-> E131
  E117 -.-> E132
  E121 -.-> E132
  E121 -.-> E133
  E123 --> E134
  E122 --> E135
  E124 --> E135
  E126 --> E135
  E127 --> E135
  E128 --> E135
  E129 --> E135
  E130 --> E135
  E131 --> E135
  E132 --> E135
  E133 --> E135
  E134 --> E135
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E122,E123,E124,E125,E126,E130,E131,E132,E133 r3
```

#### Onda 6 · Completar

```mermaid
flowchart LR
  E136["E136 Rodada de 13º na folha"]
  E137["E137 Tela para rodar o 13º"]
  E138["E138 Holerite no portal"]
  E139["E139 Relatórios de folha"]
  E140["E140 Banco de horas"]
  E141["E141 Espelho de ponto do mês por colaborador"]
  E142["E142 Regras de ausência no banco"]
  E143["E143 eSocial periódicos"]
  E144["E144 Rescisão → S-2299 automático"]
  E145["E145 Guias"]
  E146["E146 eSocial"]
  E147["E147 Desligamento"]
  E148["E148 Onboarding por kit"]
  E149["E149 Ficha do colaborador"]
  E150["E150 Contrato e medida disciplinar em PDF"]
  E151["E151 Tela de documentos"]
  E152["E152 CAT"]
  E153["E153 eSocial"]
  E154["E154 Ficha de EPI em PDF assinado e entrega"]
  E155["E155 PGR e LTCAT com nível de risco"]
  E156["E156 Treinamentos"]
  E157["E157 Pós-curso"]
  E158["E158 Desempenho"]
  E159["E159 Nine-Box na tela"]
  E160["E160 Recrutamento"]
  E161["E161 Recrutamento"]
  E162["E162 Novos relatórios exportáveis"]
  E163["E163 Aliviar a primeira carga do login"]
  E164["E164 Teclado e leitor de tela"]
  E165["E165 Aplicativo instalável de verdade"]
  E166["E166 Remover o código de tela que ninguém"]
  E167["E167 Verificar a onda 6"]
  E019 -.-> E136
  E058 -.-> E136
  E059 -.-> E136
  E135 -.-> E136
  E136 --> E137
  E014 -.-> E138
  E019 -.-> E138
  E135 -.-> E138
  E058 -.-> E139
  E060 -.-> E139
  E077 -.-> E139
  E135 -.-> E139
  E024 -.-> E140
  E087 -.-> E140
  E135 -.-> E140
  E029 -.-> E141
  E087 -.-> E141
  E135 -.-> E141
  E032 -.-> E142
  E135 -.-> E142
  E093 -.-> E143
  E125 -.-> E143
  E127 -.-> E143
  E135 -.-> E143
  E034 -.-> E144
  E093 -.-> E144
  E127 -.-> E144
  E135 -.-> E144
  E065 -.-> E145
  E126 -.-> E145
  E135 -.-> E145
  E128 -.-> E146
  E135 -.-> E146
  E034 -.-> E147
  E135 -.-> E147
  E018 -.-> E148
  E135 -.-> E148
  E135 -.-> E149
  E042 -.-> E150
  E135 -.-> E150
  E135 -.-> E151
  E135 -.-> E152
  E093 -.-> E153
  E125 -.-> E153
  E130 -.-> E153
  E146 --> E153
  E152 --> E153
  E135 -.-> E154
  E135 -.-> E155
  E135 -.-> E156
  E156 --> E157
  E135 -.-> E158
  E074 -.-> E159
  E133 -.-> E159
  E135 -.-> E159
  E135 -.-> E160
  E135 -.-> E161
  E139 --> E162
  E135 -.-> E163
  E135 -.-> E164
  E135 -.-> E165
  E046 -.-> E166
  E165 --> E166
  E137 --> E167
  E138 --> E167
  E140 --> E167
  E141 --> E167
  E142 --> E167
  E143 --> E167
  E144 --> E167
  E145 --> E167
  E147 --> E167
  E148 --> E167
  E149 --> E167
  E150 --> E167
  E151 --> E167
  E153 --> E167
  E154 --> E167
  E155 --> E167
  E157 --> E167
  E158 --> E167
  E159 --> E167
  E160 --> E167
  E161 --> E167
  E162 --> E167
  E163 --> E167
  E164 --> E167
  E166 --> E167
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E138,E140,E142,E145,E148,E151,E153,E155 r3
```

#### Onda 7 · Provar e documentar

```mermaid
flowchart LR
  E168["E168 Governança de segurança"]
  E169["E169 Tirar índices e gatilhos repetidos"]
  E170["E170 Encerrar o passivo de migrations"]
  E171["E171 Restaurar o esquema do banco do zero"]
  E172["E172 Limpeza da folha"]
  E173["E173 Documentação de eSocial"]
  E174["E174 Testes das telas de cadastro"]
  E175["E175 Remover configuração morta"]
  E176["E176 Fechar as frestas do CI"]
  E177["E177 Documentar as integrações como elas são"]
  E178["E178 Arrumar os documentos do Nine-Box"]
  E179["E179 Trocar a API e os guias inventados"]
  E180["E180 Marcar como histórico ou corrigir"]
  E181["E181 Documentos de entrada certos"]
  E182["E182 Medir acessibilidade e largura"]
  E183["E183 Corrigir a documentação de tela"]
  E184["E184 Entregar a PR #1864"]
  E185["E185 Testes que reprovam erro de valor"]
  E186["E186 Testar no navegador os fluxos"]
  E187["E187 Testar no navegador cadastro"]
  E188["E188 Medir a cobertura real"]
  E189["E189 Cobrir telas"]
  E190["E190 Verificar a onda 7"]
  E010 -.-> E168
  E015 -.-> E168
  E048 -.-> E168
  E167 -.-> E168
  E113 -.-> E169
  E167 -.-> E169
  E123 -.-> E170
  E167 -.-> E170
  E170 --> E171
  E021 -.-> E172
  E058 -.-> E172
  E059 -.-> E172
  E061 -.-> E172
  E167 -.-> E172
  E092 -.-> E173
  E127 -.-> E173
  E146 -.-> E173
  E167 -.-> E173
  E042 -.-> E174
  E067 -.-> E174
  E070 -.-> E174
  E167 -.-> E174
  E116 -.-> E175
  E167 -.-> E175
  E175 --> E176
  E100 -.-> E177
  E117 -.-> E177
  E118 -.-> E177
  E167 -.-> E177
  E159 -.-> E178
  E167 -.-> E178
  E167 -.-> E179
  E167 -.-> E180
  E180 --> E181
  E164 -.-> E182
  E167 -.-> E182
  E166 -.-> E183
  E167 -.-> E183
  E167 -.-> E184
  E034 -.-> E185
  E044 -.-> E185
  E065 -.-> E185
  E092 -.-> E185
  E093 -.-> E185
  E184 --> E185
  E184 --> E186
  E184 --> E187
  E084 -.-> E188
  E167 -.-> E188
  E084 -.-> E189
  E167 -.-> E189
  E168 --> E190
  E169 --> E190
  E171 --> E190
  E172 --> E190
  E173 --> E190
  E174 --> E190
  E176 --> E190
  E177 --> E190
  E178 --> E190
  E179 --> E190
  E181 --> E190
  E182 --> E190
  E183 --> E190
  E185 --> E190
  E186 --> E190
  E187 --> E190
  E188 --> E190
  E189 --> E190
  classDef r3 stroke:#c2410c,stroke-width:3px
  class E168,E169,E171,E175,E176,E184,E188 r3
```

#### Fechamento

```mermaid
flowchart LR
  E191["E191 Corrigir os documentos"]
  E192["E192 Reconciliar o inventário"]
  E193["E193 Rever com o dono o que foi adiado"]
  E194["E194 Conferir por amostra os itens excluídos"]
  E195["E195 Reauditar o dinheiro"]
  E196["E196 Reauditar acesso"]
  E197["E197 Reauditar cadastro"]
  E198["E198 Observar o sistema por 7 dias depois"]
  E199["E199 Publicar o relatório final de cobertura"]
  E200["E200 Encerrar o plano"]
  E190 -.-> E191
  E191 --> E192
  E192 --> E193
  E192 --> E194
  E190 -.-> E195
  E190 -.-> E196
  E190 -.-> E197
  E195 --> E198
  E196 --> E198
  E197 --> E198
  E192 --> E199
  E193 --> E199
  E194 --> E199
  E198 --> E199
  E199 --> E200
  classDef r3 stroke:#c2410c,stroke-width:3px
```
