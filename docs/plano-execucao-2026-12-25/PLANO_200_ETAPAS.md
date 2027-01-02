# Plano de 200 etapas — Departamento Pessoal V3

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

## 4. Regras globais de execução

1. Uma etapa por vez por agente. Marque a etapa como "em andamento — <agente> — <data/hora>" antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar: liste as PRs abertas no repositório. Se existir PR aberta tocando os mesmos arquivos, **pare e reporte**; não trabalhe em cima dela.
3. Branch nova a partir da base atualizada, com nome único: `<prefixo>/<tipo>-E<NNN>-<slug>-<AAMMDD-HHMM>` (tipo = fix, feat, chore, infra ou docs). Nunca commit na branch base. Nunca escrever em branch de outro agente.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" (seção 9). Não corrija.
5. Commits curtos com prefixo do tipo. PR com: etapa (`E<NNN>`), IDs da auditoria, o que mudou e o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS, segredo, CI, infra, custo, arquitetura): abrir PR e **não mergear** sem aprovação humana registrada.
7. Nunca afirmar que testou ou validou algo que não rodou. Se não conseguiu verificar, marque o item como `não verificado — motivo`.
8. Ao concluir: marque os checkboxes, anexe evidências, atualize o inventário e o status da etapa (`✅ concluída` / `⛔ bloqueada — motivo` / `↩️ revertida`).
9. As restrições do dono prevalecem sobre este plano: nunca commitar em `main`; merge na `main` publica em produção; DDL ou migration em produção, CI/workflows, segredos, Dockerfile/stack, deleção de dado e mudança de arquitetura ou de custo só com aprovação dele; segredo nunca entra em código, commit ou resposta; branch com data e hora no nome (`claude/<tipo>-<slug>-<AAMMDD-HHMM>` para agentes Claude, com `E<NNN>` no slug).
10. Primeiro passo de toda etapa: reconfirmar a evidência na `main` do dia, porque a base muda rápido (🔄). Se outra etapa ou PR já resolveu, fechar como "resolvido por terceiros" com a prova.
11. Referência marcada com ⚠ não foi confirmada: conferir antes de usar e registrar o resultado. Linha citada (arquivo:linha) vale para o commit `171b09e9`.
12. Repositório público: não escrever dado pessoal, valor de segredo nem como explorar uma falha aberta; citar o ID.
13. Banco só muda pela esteira `canonical-migrations.yml` (validate, apply, verify), com arquivo `.verify.sql`; função de servidor só pela `canonical-edge-functions.yml`. Consulta de conferência em produção é sempre somente leitura.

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

## 6. As 200 etapas

Nos textos, um número entre parênteses, como (0846), é o final de um ID da linha **Rastreio** da mesma etapa. A lista completa de IDs de cada etapa está na seção 7.

### Preparação

> Deixar base, acesso, decisões e cópia de segurança prontos antes de mexer em qualquer coisa.

#### E001 — Registrar o ponto de partida: versão, publicação, verificações e rotinas do sistema

- **Rastreio:** apoia (fechados em outras etapas): `testes-qua-1750`, `infra-ci-d-1000`, `QA-059`
- **Onda · ordem:** preparação · depois de nenhuma etapa · paralelizável com nenhuma
- **Objetivo de negócio:** Saber o que já estava quebrado antes do plano, para ninguém culpar nem encobrir uma etapa.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O plano foi escrito sobre o commit 171b09e9 (25/12). Nesse dia já estavam vermelhos: Gitleaks (QA-059), smoke pós-deploy e Supabase Preview; duas rotinas do banco falhavam todos os dias. Dezenas de PRs de design entram por semana, então a base muda rápido.
- **Escopo, fazer:**
  1. Anotar o HEAD da main, a versão no ar na Vercel e a versão das funções.
  2. Listar as verificações vermelhas da main e a causa de cada uma, separando herdado de novo.
  3. Listar as rotinas agendadas com execuções e falhas de 7 dias (cron.job_run_details).
  4. Anotar contagem de linhas das 20 tabelas de negócio principais.
  5. Comparar a main do dia com 171b09e9 nos arquivos citados no plano e anotar o que mudou de lugar.
- **Escopo, NÃO fazer:** Não corrigir nada. Não copiar dado pessoal: só contagens.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/linha-de-base.md (novo)
- **Checklist de conclusão:**
  - [ ] linha-de-base.md tem SHA, data e hora, versão no ar e lista de verificações vermelhas com link
  - [ ] Tabela de rotinas com nome, execuções e falhas em 7 dias
  - [ ] Contagem das 20 tabelas com a consulta usada
  - [ ] Lista de arquivos do plano que mudaram desde 171b09e9 (ou "nenhum")
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** O próprio arquivo, com links dos runs.
- **Rollback:** Reverter a PR do documento.
- **Se travar:** Sem leitura do banco ou da Vercel: registrar a permissão que falta e seguir com o que é público; marcar o item como não verificado.

#### E002 — Resolver a fila de PRs abertas que tocam os mesmos arquivos do plano

- **Rastreio:** apoia (fechados em outras etapas): `AUD-5-1`, `VA-07`, `AUD-4-3`, `AUD-19-1`
- **Onda · ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Evitar dois agentes mudando a mesma tela e trabalho pronto parado na fila.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em 25/12 havia 109 PRs abertas, quase todas do plano de design. Estas se cruzam com o plano: #1852 (férias), #1860, #1864 (teste logado), #1865 (Docker), #1874, #1890, #1892 (rotinas), #1930, #1951, #1980 (CNPJ), #1988 e #1989 (Gitleaks). Branch de outro agente é somente leitura.
- **Escopo, fazer:**
  1. Listar as PRs abertas do dia e os arquivos de cada uma.
  2. Cruzar com os arquivos das etapas das ondas 1 e 2 e montar a tabela PR × etapa × quem segue.
  3. Para cada PR que se cruza: dizer se está pronta, se conflita ou se foi superada, com a prova.
  4. Levar ao dono só as que dependem dele (banco, CI ou segredo).
- **Escopo, NÃO fazer:** Não commitar, fazer rebase nem mergear PR de outro agente. Não fechar PR sem a resposta de quem abriu ou do dono.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/prs-em-aberto.md (novo)
- **Checklist de conclusão:**
  - [ ] Tabela com todas as PRs abertas do dia (total igual ao da API)
  - [ ] Cada PR que se cruza tem destino escrito: segue, espera ou superada, com link da prova
  - [ ] Etapas afetadas têm a PR citada em "Se travar"
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Tabela PR × etapa e contagem da API.
- **Rollback:** Reverter a PR do documento.
- **Se travar:** Dono de uma PR não responde: a etapa que cruza fica ⛔ e a fila segue com as outras.

#### E003 — Colher as respostas do dono às decisões que travam as ondas 1 e 2

- **Rastreio:** apoia (fechados em outras etapas): `QA-030`, `QA-044`, `QA-046`, `QA-054`
- **Onda · ordem:** preparação · depois de E002 · paralelizável com nenhuma
- **Objetivo de negócio:** Nenhum agente escolhe pelo dono, e nenhuma etapa para no meio esperando resposta.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D01, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, D14, D15, D16, D20, D21, D22, D36, D38, D44
- **Contexto mínimo:** O plano tem decisões com opções, custo, risco e recomendação. As primeiras da lista travam mais etapas. Cada uma já diz o que acontece se não houver resposta.
- **Escopo, fazer:**
  1. Enviar ao dono as decisões das ondas 1 e 2, uma por vez, na ordem do plano, com a recomendação.
  2. Registrar a resposta com data em docs/agentes/decisoes-e-gaps.md e na linha "Resposta" da decisão no plano.
  3. Aplicar o caminho "se não houver resposta" nas que ficarem em aberto e listar as etapas que mudam.
  4. Atualizar a coluna decisao do CSV.
- **Escopo, NÃO fazer:** Não transformar silêncio em aprovação de etapa R3. Não resumir a opção a ponto de esconder custo ou risco.
- **Arquivos e objetos:** `docs/agentes/decisoes-e-gaps.md`; `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Cada decisão das ondas 1 e 2 tem resposta com data ou a marca "sem resposta: vale o caminho padrão"
  - [ ] decisoes-e-gaps.md traz as mesmas respostas
  - [ ] Etapas bloqueadas por falta de resposta estão ⛔ no plano e no CSV
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Trecho das respostas com data, sem dado pessoal.
- **Rollback:** Resposta muda: registrar a nova com data, sem apagar a anterior.
- **Se travar:** Sem resposta: seguir o caminho padrão escrito em cada decisão e deixar ⛔ o que exige aprovação.

#### E004 — Guardar um retrato do banco e uma cópia dos dados antes da primeira mudança

- **Rastreio:** apoia (fechados em outras etapas): `infra-ci-d-0980`, `banco-migr-0660`, `AUD-4-7`
- **Onda · ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Se uma das primeiras etapas der errado, existe para onde voltar.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04
- **Contexto mínimo:** Não há cópia recente comprovada: backup_logs tem 1 linha, com situação "skipped". A rotina diária e a cópia externa só ficam prontas na onda 1. Esta etapa faz uma cópia única, à mão, para o plano poder começar.
- **Escopo, fazer:**
  1. Conferir no painel se o plano do Supabase já guarda cópia diária e por quantos dias.
  2. Gerar o retrato da estrutura (sem dados) e a cópia dos dados com papel só de leitura.
  3. Cifrar a cópia e guardar no local que o dono indicar, fora do repositório.
  4. Restaurar em banco descartável e comparar a contagem por tabela.
  5. Escrever o passo a passo de volta em infra/runbooks/ROLLBACK_SCHEMA.md.
- **Escopo, NÃO fazer:** Não pôr a cópia no repositório, em artefato do GitHub ou em conversa. Não restaurar sobre produção.
- **Arquivos e objetos:** `infra/runbooks/ROLLBACK_SCHEMA.md`; supabase/baseline/ (só estrutura)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) para gerar a cópia e para o local de guarda
  - [ ] Estado anterior registrado: contagem de linhas por tabela no momento da cópia
  - [ ] Restauração em banco descartável com 0 tabela divergente
  - [ ] Local, data, tamanho e SHA-256 anotados (nunca a chave)
  - [ ] Pontos ⚠ conferidos: retenção do plano Supabase registrada
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Contagens antes e depois, tempo da restauração e SHA-256.
- **Rollback:** Nada muda em produção; a cópia pode ser apagada quando a rotina diária estiver provada.
- **Se travar:** Sem acesso ao painel ou sem local de guarda: marcar ⛔ e não iniciar nenhuma etapa R3 com dado.

#### E005 — Conferir nos painéis o que o repositório não mostra e fechar os pontos ⚠ da onda 1

- **Rastreio:** `banco-migr-0597`, `infra-ci-d-0603`
- **Onda · ordem:** preparação · depois de E001 · paralelizável com nenhuma
- **Objetivo de negócio:** Trocar "deve estar ligado" por "está ligado, visto em tal dia".
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Vários itens da auditoria ficaram "não verificados" porque dependem de painel: login do Supabase, integração do Lovable apontada para o projeto antigo, regras do banco externo, funções no ar e variáveis da Vercel. Referências marcadas ⚠ no plano também precisam desta leitura.
- **Escopo, fazer:**
  1. Ler nos painéis (somente leitura): ajustes de login do Supabase, projeto conectado no Lovable, nomes das variáveis da Vercel e dos segredos das funções, regras de borda.
  2. Conferir as permissões do banco externo usado pelo gateway de dados.
  3. Percorrer as etapas da onda 1 com ⚠ e confirmar arquivo, função ou tabela.
  4. Registrar cada resposta e corrigir a referência no plano quando o nome for outro.
- **Escopo, NÃO fazer:** Não alterar configuração. Não registrar valor de segredo, só o nome e se existe. Não descrever falha aberta: citar o ID.
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/linha-de-base.md`; `docs/agentes/arquitetura.md`; painéis Supabase, Vercel e Lovable (⚠ confirmar acesso)
- **Checklist de conclusão:**
  - [ ] Cada pergunta tem resposta "visto em <data>" ou "não foi possível ver, porque…"
  - [ ] Projeto conectado no Lovable registrado (é ou não o canônico)
  - [ ] 0 referência ⚠ sem resposta nas etapas da onda 1
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: banco-migr-0597, infra-ci-d-0603 → resolvido (E005)
- **Evidência a anexar:** Tabela pergunta × resposta × data, sem valores.
- **Rollback:** Reverter a PR do documento.
- **Se travar:** Painel sem acesso: pedir ao dono uma leitura guiada e seguir com as etapas que não dependem dela.

### Onda 1 — Estancar

> Folha de janeiro calcula, existe cópia que restaura, credenciais trocadas e ninguém grava o que não pode.

#### E006 — Valores legais por ano em uma só fonte e tabelas de 2027 (INSS, IRRF, salário mínimo e salário-família)

- **Rastreio:** `AUD-11-3`, `folha-paga-0049`, `folha-paga-0242`, `folha-paga-0286`, `folha-paga-0306`, `folha-paga-0381`, `folha-paga-0685`, `folha-paga-0734`, `esocial-fi-0155`
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** A folha de janeiro de 2027 calcula com os valores oficiais do ano, em vez de ser recusada na virada.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As tabelas de INSS e IRRF só existem para 2025 e 2026 (faixas_inss e faixas_irrf, lidas em 25/12): a competência 2027-01 será recusada pelo cálculo. O salário-família é fixo (1.980,38 e 67,54) na edge e em src/calculators/tabelas.ts, e os mesmos valores aparecem em mais de um arquivo.
- **Escopo, fazer:**
  1. Escolher uma fonte por vigência para INSS, IRRF, salário mínimo, teto, dedução e salário-família, com cópia embutida para a edge e erro claro quando faltar o ano.
  2. Trocar as constantes repetidas da edge e do front por essa fonte; salário-família só para filho menor de 14 anos, com regra única.
  3. Quando a norma oficial de 2027 sair, cadastrar os valores com a referência da publicação em scripts/autofix/regras/referencia.mjs e pedir a conferência do contador.
  4. Teste com a fronteira de cada faixa de 2026 e de 2027 e com competência de ano sem tabela.
- **Escopo, NÃO fazer:** Não estimar nem projetar valor de 2027: sem publicação oficial, a recusa do cálculo é o comportamento certo. Não recalcular folha fechada.
- **Arquivos e objetos:** `supabase/functions/_shared/inss.ts`; `supabase/functions/_shared/irrf.ts`; `supabase/functions/calcular-folha/index.ts`; `src/calculators/tabelas.ts`; `scripts/autofix/regras/referencia.mjs`; `public.faixas_inss`; `public.faixas_irrf`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de carregar as tabelas fiscais em produção
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] SELECT DISTINCT ano em faixas_inss e faixas_irrf inclui 2027, com a norma citada na PR (se ainda não publicada: etapa fica bloqueada com esse motivo)
  - [ ] `rg "1980.38|67.54" src supabase/functions` retorna só a fonte por ano e os testes
  - [ ] Teste: competência de ano sem tabela responde 422 com o ano na mensagem
  - [ ] Teste: dependente de 14 anos não gera salário-família
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E006 na seção 7 → resolvido (E006)
- **Evidência a anexar:** Link da norma oficial, SELECT das faixas e saída dos testes.
- **Rollback:** Republicar a edge anterior e apagar as linhas de 2027 por migration de volta; folha já calculada com valor errado é recalculada antes de fechar.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E007 — Fazer o backup diário rodar de verdade e provar que ele restaura

- **Rastreio:** `AUD-4-7`, `banco-migr-0544`, `banco-migr-0623`, `banco-migr-0640`, `banco-migr-0658`, `banco-migr-0660`, `banco-migr-1271`, `banco-migr-1455`, `banco-migr-1538`, `banco-migr-1754` e mais 4 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005 · paralelizável com E008, E010, E011, E012, E013, E014, E015, E016 e mais 18 (CSV)
- **Objetivo de negócio:** Se algo apagar ou corromper folha, ponto ou cadastro, existe cópia recente e já testada para voltar.
- **Tipo:** integração · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D04
- **Contexto mínimo:** backup_logs tem um único registro em produção, de 26/11/2026, com status skipped: não há backup da aplicação concluído nesse registro. A edge backup-automatico só aceita administrador logado (index.ts:72-110) e nenhum agendador a chama; .github/workflows/agendador-edge.yml aciona só processar-agendamentos. A lista de tabelas da edge não traz registros_ponto nem folha_itens, e o alerta de backup parado falha todo dia (correção na PR #1892, ver E008). A cópia da plataforma Supabase e a recuperação por horário (PITR) não são legíveis por SQL, e nenhum teste de restauração está registrado. docs/BACKUP.md descreve um esquema em S3 que não encontrei no código.
- **Escopo, fazer:**
  1. Abrir Database > Backups no painel (somente leitura) e registrar: há cópia diária? por quantos dias? PITR ligado? Se não houver acesso, pedir ao dono uma captura e seguir com os demais passos.
  2. Dar à edge um segundo caminho de entrada por X-Cron-Secret, no molde de processar-agendamentos, limitado a action=run e a empresas ativas, retomando por proxima_tabela até concluir.
  3. Completar a lista de tabelas com as de folha, ponto, férias, rescisão e benefícios que têm dado (registros_ponto, folha_itens, periodos_aquisitivos, trct, grrf, pensoes etc.), inclusive as ligadas à empresa só pelo colaborador; gravar success, partial ou error em backup_logs.
  4. Agendar execução diária de madrugada em agendador-edge.yml e apagar do bucket backups os arquivos além do prazo decidido em D04.
  5. Criar scripts/db/restore-and-diff.sh: baixar a última cópia para fora do repositório, restaurar em Postgres descartável, comparar contagem por tabela e SHA-256, e reprovar arquivo corrompido.
  6. Executar um ensaio completo, anotar tempo e perda máxima em docs/BACKUP.md reescrito, com o passo de exportar tabela antes de DROP, e tirar da BackupPage a exportação de colaboradores sem máscara de dado pessoal.
  7. Tela /backup: número de tabelas vindo de BACKUP_TABLES (hoje "10" fixo) e data da última cópia vinda de backup_logs.
- **Escopo, NÃO fazer:** Não contratar PITR sem a decisão, não restaurar sobre produção e não guardar cópia com dado pessoal no repositório, em log ou em artefato do GitHub.
- **Arquivos e objetos:** `supabase/functions/backup-automatico/index.ts`; `.github/workflows/agendador-edge.yml`; scripts/db/restore-and-diff.sh (novo); `docs/BACKUP.md`; `infra/runbooks/ROLLBACK_SCHEMA.md`; `src/services/backupService.ts`; `src/pages/BackupPage.tsx`; src/components/admin/BackupHealthSection.tsx (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de agendar o backup e de contratar qualquer opção paga
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Resposta sobre cópia da plataforma e PITR registrada em docs/BACKUP.md com data
  - [ ] SQL: backup_logs com status de sucesso para as 2 empresas em 3 dias seguidos
  - [ ] POST na edge sem segredo e sem login responde 401; com segredo errado, 401
  - [ ] restore-and-diff.sh sai com 0 na cópia do dia e com 1 na cópia adulterada
  - [ ] docs/BACKUP.md traz tempo de restauração medido, em minutos, e a data do ensaio
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E007 na seção 7 → resolvido (E007)
- **Evidência a anexar:** Linhas de backup_logs, saída do ensaio de restauração (só contagens) e run do agendador.
- **Rollback:** Remover o passo do agendador e reverter a edge pela esteira canonical-edge-functions; as cópias já geradas ficam.
- **Se travar:** Sem resposta à D04: Implementar (A) com 30 dias e não contratar nada. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E008 — Religar os 2 avisos parados e definir uma única regra de guarda dos registros

- **Rastreio:** `AUD-4-3`, `AUD-6-7`, `DP-0068`, `banco-migr-0759`, `banco-migr-0772`, `banco-migr-0826`, `banco-migr-0839`, `banco-migr-1486`, `banco-migr-1487`, `banco-migr-0809` e mais 2 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005 · paralelizável com E006, E007, E010, E011, E017, E019, E020, E021 e mais 14 (CSV) · externo: PR #1892
- **Objetivo de negócio:** O aviso de ASO vencendo e o de backup parado voltam a chegar, e o prazo de guarda de cada registro passa a ser um só.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D36
- **Contexto mínimo:** notificar-asos-vencendo-diario e notificar-backup-parado-diario falharam 7 de 7 vezes na semana porque gravam em logs_sistema.categoria e metadata, colunas que não existem (criadas em 20261217100000:98-175); a PR #1892 corrige essas colunas, mas mantém COALESCE(c.status, '') sobre um tipo enumerado: rodada em 25/12, só leitura, essa expressão falha ("invalid input value for enum"). Sozinha, a PR não religa o aviso de ASO. O histórico do agendador (cron.job_run_details) tem 66.224 linhas desde 24/07 e 46 MB dos 164 MB da base, sem limpeza. Há duas tabelas de prazo (config_retencao e lgpd_retencao_logs), as duas regras de dp_retention_policy estão desligadas embora os 2 jobs rodem todo dia, e logs_sistema é apagado com 30 dias apesar de config_retencao dizer 365. A guarda da auditoria por idade foi suspensa em 15/12 (20261215120000).
- **Escopo, fazer:**
  1. Atualizar a PR #1892 com a main e trocar COALESCE(c.status, '') <> 'desligado' por c.status IS DISTINCT FROM 'desligado' (ou refazê-la em branch própria, se ela for de outro agente); levar ao lote canônico e conferir no dia seguinte a execução das 2 rotinas.
  2. Migration: job diário que apaga cron.job_run_details com mais de 30 dias; remover os jobs dp-retention-anonymize-90d e dp-retention-delete-730d, que não fazem nada com as regras desligadas.
  3. Escolher lgpd_retencao_logs como fonte única (é a que run_lgpd_purge lê e a tela RetencaoLogsPanel edita): copiar os prazos de config_retencao que faltarem, aposentar config_retencao e lgpd_purge_log depois de confirmar que nenhuma função as usa, e aplicar nela o prazo decidido em D36.
  4. Fazer fn_cleanup_old_logs ler o prazo da tabela única em vez dos 30 dias fixos.
  5. Unificar contrato_lembretes_diario e contratos-lembretes-assinatura, que às 12h avisam sobre os mesmos contratos pendentes: manter um job com as duas janelas de prazo.
  6. Ampliar scripts/audit-cron-jobs.mjs para reprovar rotina com 100% de falha em 7 dias e rotina ativa sem migration que a declare.
  7. contratos_alertar_vencimentos: conferir se grava colunas que notificacoes não tem (link, prioridade; ui-ux-desi-1085) e corrigir na mesma migration.
- **Escopo, NÃO fazer:** Não ligar run_lgpd_purge em modo real nesta etapa e não apagar nenhuma linha de auditoria, ponto, folha ou férias.
- **Arquivos e objetos:** PR #1892 (supabase/migrations/20261223190000_cron_aso_backup_logs_sistema_colunas.sql); supabase/migrations/<nova>_cron_limpeza_e_retencao_unica.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); `scripts/audit-cron-jobs.mjs`; `src/components/lgpd/RetencaoLogsPanel.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança de rotinas e prazos
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL: cron.job_run_details das 2 rotinas com status 'succeeded' na primeira execução após o apply
  - [ ] SQL: select min(start_time) from cron.job_run_details fica dentro dos últimos 31 dias
  - [ ] SQL: cron.job sem dp-retention-anonymize-90d e dp-retention-delete-730d e com um único job de lembrete de contrato
  - [ ] SQL: contagem de audit_log, auditoria_logs e audit_log_unified igual ou maior que a de antes do apply
  - [ ] node scripts/audit-cron-jobs.mjs sai com código 0 na main e com código 1 no teste com rotina 100% falha
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E008 na seção 7 → resolvido (E008)
- **Evidência a anexar:** Execuções das rotinas antes e depois, contagens de auditoria e run do gate.
- **Rollback:** cron.schedule com os comandos originais, guardados no cabeçalho da migration. As linhas de cron.job_run_details apagadas não voltam, e são só histórico técnico.
- **Se travar:** Sem resposta à D36: Manter a auditoria sem exclusão e aplicar prazo só ao histórico técnico do agendador. Se a pendência externa (PR #1892) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E009 — Guardar uma cópia cifrada diária fora do Supabase, com restauração semanal provada

- **Rastreio:** `infra-ci-d-0866`, `infra-ci-d-0998`, `infra-ci-d-1477`, `infra-ci-d-1612`, `infra-ci-d-1149`, `infra-ci-d-1614`, `infra-ci-d-1065`, `infra-ci-d-0089`, `infra-ci-d-1057`, `infra-ci-d-1040` e mais 13 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005, E007 · paralelizável com E006, E010, E011, E012, E015, E017, E018, E019 e mais 24 (CSV)
- **Objetivo de negócio:** A empresa passa a ter cópia diária da folha e do ponto fora do provedor, com restauração testada e aviso quando a cópia falhar.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D04
- **Contexto mínimo:** A cópia feita pela aplicação (E007) fica no mesmo projeto que ela protege; se a conta do Supabase for perdida, a cópia vai junto. scripts/backup.sh:8-14 aponta para um Postgres local e não serve. O backup próprio do plano Supabase não pôde ser conferido: ⚠ confirmar no painel.
- **Escopo, fazer:**
  1. Criar workflow diário: pg_dump com papel só de leitura, cifra com chave do dono, envio ao armazenamento escolhido em D04 e retenção 7 diárias/4 semanais/12 mensais
  2. No mesmo workflow, uma vez por semana, restaurar em Postgres descartável com scripts/db/restore-and-diff.sh (criado na E007) e comparar contagem por tabela, medindo o tempo
  3. Gravar o resultado em backup_logs, para alert_stale_backup() e BackupHealthSection avisarem atraso
  4. Acrescentar a cópia externa ao docs/BACKUP.md já reescrito na E007 e apagar scripts/backup.sh
- **Escopo, NÃO fazer:** Não publicar a cópia como artefato do GitHub (repositório público), não criar botão de restaurar na tela e não restaurar em produção.
- **Arquivos e objetos:** .github/workflows/ (workflow novo); `docs/BACKUP.md`; `scripts/backup.sh`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de criar o armazenamento, os segredos e o workflow
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Run agendado = success e objeto cifrado listado no armazenamento externo (nome, tamanho, SHA-256)
  - [ ] Run de restauração = success com 0 tabelas divergentes na comparação de contagens e tempo total em minutos
  - [ ] SELECT count(*) FROM backup_logs WHERE status='success' AND started_at > now()-interval '26 hours' retorna ≥ 1
  - [ ] grep -E "S3|AES-256|RTO" docs/BACKUP.md só traz linhas com prova citada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 23 IDs de E009 na seção 7 → resolvido (E009)
- **Evidência a anexar:** Links dos runs de cópia e de restauração, tempo medido e linha de backup_logs.
- **Rollback:** Desativar o workflow e reverter a PR; as cópias já feitas permanecem no armazenamento.
- **Se travar:** Sem resposta à D04: O plano segue com a A, parando antes de criar o armazenamento e os segredos. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E010 — Encerrar as credenciais expostas e deixar o verificador de segredos verde na main

- **Rastreio:** `QA-059`, `seguranca--1001`, `seguranca--1108`, `seguranca--1232`, `seguranca--0890`, `seguranca--0891`, `seguranca--0898`, `seguranca--0901`, `seguranca--0908`, `seguranca--1342` e mais 27 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005 · paralelizável com E006, E007, E008, E009, E011, E012, E013, E014 e mais 32 (CSV)
- **Objetivo de negócio:** Fecha os incidentes de credencial já registrados e devolve sentido ao alarme de segredos, que hoje vive vermelho.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D03
- **Contexto mínimo:** O runbook infra/runbooks/ROTACAO_SEGREDOS.md mantém os itens 1 a 3 da §3 abertos, a §4 cita o workflow errado (o certo é gitleaks.yml) e o log da §5 não tem executor. O estado do incidente está em docs/auditoria/REGISTRO_SEGURANCA_2026-12-13.md. O alarme de segredos precisa voltar ao verde (QA-059). A troca só pode ser feita e vista nos painéis (Supabase, GitHub, Cloudflare). Detalhe técnico: ver os IDs.
- **Escopo, fazer:**
  1. Inventariar por nome (nunca por valor) as credenciais citadas nos IDs: chave de serviço, senha do banco, chave do banco externo, segredo de webhook, segredo dos crons, acesso do MCP e tokens de CI, com data da última troca e consumidores.
  2. Conforme a D03, pausar ou rotacionar o projeto legado; depois trocar chave de serviço, senha do banco e os segredos sem troca registrada, atualizando os consumidores na mesma janela.
  3. Conferir a natureza (papel) das chaves do banco externo e registrar só o papel (0358, 0761); a unificação do motor de cálculo citada em 0363 é da área folha.
  4. Provar o negativo: cada credencial antiga é recusada e cada consumidor funciona com a nova (1108, 1219).
  5. Desativar ou trocar a senha das contas de teste em produção (0908); apurar os acessos do migrate-helper no período ou registrar que o log expirou (0898); confirmar a remoção dos logs dos 99 runs (0901).
  6. MCP: endereço antigo recusado, segunda autenticação ativa e perfil padrão só de leitura (1323, 1342, 1344). Conferir branch e refs com dado pessoal (0850).
  7. Preencher a §5 com data, executor (papel) e resultado, e corrigir a §4.
  8. Só depois da prova de recusa, pôr no .gitleaksignore as impressões digitais dos achados do histórico, cada uma com comentário e data da revogação (QA-059); se a PR #1989 já tiver feito, conferir e registrar.
- **Escopo, NÃO fazer:** Não escrever valor, trecho, impressão digital ou referência de chave em PR, issue ou log. Não reescrever o histórico do Git. Não trocar a chave JWT sem janela combinada, porque derruba todas as sessões.
- **Arquivos e objetos:** `infra/runbooks/ROTACAO_SEGREDOS.md`; `docs/auditoria/REGISTRO_SEGURANCA_2026-12-13.md`; `.gitleaks.toml`; painéis Supabase, GitHub e Cloudflare (⚠ confirmar estado); `.gitleaksignore`; `docs/qa/05-PROGRESSO.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a rotação e a pausa do projeto legado
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Requisição com cada credencial antiga retorna 401/403 (ou projeto pausado); só o status é registrado
  - [ ] healthcheck responde 200 e o próximo cron de cada segredo trocado termina "succeeded"
  - [ ] Itens 1, 2 e 3 da §3 marcados e §5 com uma linha por credencial trocada
  - [ ] Endereço antigo do MCP retorna 404 e a chamada sem autenticação retorna 401/403
  - [ ] Login das contas de teste antigas falha em produção
  - [ ] Run do workflow Gitleaks na main após o merge = success (link)
  - [ ] .gitleaksignore só ganhou linhas com data de revogação comentada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 37 IDs de E010 na seção 7 → resolvido (E010)
- **Evidência a anexar:** Tabela nome × data × status antigo × status novo, sem valores; links dos runs de cron e healthcheck.
- **Rollback:** Chave nova com defeito: gerar outra e atualizar o consumidor. Nunca reativar a antiga. O projeto pausado pode ser retomado pelo painel.
- **Se travar:** Sem resposta à D03: Preparar inventário e roteiro, não trocar nada e lembrar o dono toda semana. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E011 — Cadastro do segundo fator acessível no perfil e uma única regra de MFA nos guards de rota

- **Rastreio:** `seguranca--0792`, `AUD-2-4`, `seguranca--0785`, `seguranca--0951`, `seguranca--1113`, `seguranca--0396`, `seguranca--0330`, `seguranca--1223`, `seguranca--0152`, `seguranca--1122`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E006, E007, E008, E009, E010, E013, E014, E015 e mais 27 (CSV)
- **Objetivo de negócio:** Admin e RH conseguem cadastrar o segundo fator sem ficar presos, e a proteção de tela passa a ser igual em todo lugar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O MfaGate manda para /perfil?tab=seguranca (src/components/MfaGate.tsx:244), o perfil manda para /configuracoes?tab=seguranca (PerfilPage.tsx:440) e essa rota está dentro do AdminRoute, que exige MFA (App.tsx:393-399): quem não tem fator não consegue cadastrar. O MFASetup só existe em ConfiguracoesPage.tsx:109. O ProtectedRoute repete a verificação por conta própria (linhas 33-90). A QA-310 registra quantos já têm o fator.
- **Escopo, fazer:**
  1. Renderizar components/settings/MFASetup na aba Segurança do PerfilPage, fora de rota que exija MFA, e trocar o link circular da linha 440.
  2. Extrair um hook único de estado de MFA e usá-lo no MfaGate e no ProtectedRoute; quando a checagem falhar para papel privilegiado, bloquear com mensagem e "tentar de novo" (AUD-2-4, 0785, 0951, 1113).
  3. Envolver /importacao em guard de papel (App.tsx:373) e alinhar o item do menu (AppSidebar.tsx:309), como a edge já exige (0396).
  4. Trocar o adminOnly do menu Auditoria (AppSidebar.tsx:224) pela permissão auditoria.read usada na rota (App.tsx:341) e dar estado de erro com nova tentativa na AuditoriaPage (0330).
  5. Testes: matriz papel × fator × resposta da checagem para os três guards e teste da seção de segurança do perfil (0152, 1122, 1223); a matriz roda no CI e reprova divergência.
- **Escopo, NÃO fazer:** Não tornar MFA obrigatório aqui (é a D06/etapa E012). Não mexer no E2E do portão de MFA da PR #1864. Não criar tela de sessões.
- **Arquivos e objetos:** `src/components/MfaGate.tsx`; `src/components/ProtectedRoute.tsx`; `src/pages/PerfilPage.tsx`; `src/components/settings/MFASetup.tsx`; `src/App.tsx`; `src/components/layout/AppSidebar.tsx`; `src/pages/AuditoriaPage.tsx`
- **Checklist de conclusão:**
  - [ ] Teste: admin sem fator abre /perfil?tab=seguranca e vê o MFASetup, sem redirecionamento
  - [ ] Teste: erro na consulta de AAL e de fatores com papel admin ou rh não renderiza o conteúdo protegido
  - [ ] Teste: usuário sem papel de RH em /importacao é barrado
  - [ ] Teste: papel com auditoria.read vê o item Auditoria no menu; papel sem a permissão não vê
  - [ ] grep de getAuthenticatorAssuranceLevel nos guards aponta só o hook compartilhado
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E011 na seção 7 → resolvido (E011)
- **Evidência a anexar:** Saída do vitest com a matriz e captura da aba Segurança com dados fictícios.
- **Rollback:** Reverter a PR; não há mudança de banco.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E012 — Exigir segundo fator no servidor para papéis, folha, dados bancários e ações sensíveis

- **Rastreio:** `AUD-2-2`, `seguranca--1114`
- **Onda · ordem:** 1 · depois de E003, E004, E005, E011 · paralelizável com E006, E007, E009, E010, E017, E019, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** Uma senha vazada deixa de bastar para mudar papel, ver conta bancária ou disparar pagamento.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D06
- **Contexto mínimo:** Várias funções de servidor já pedem o segundo fator (supabase/functions/_shared/aal2.ts), mas a exigência ainda não alcança todos os caminhos citados nos IDs, e poucos usuários de admin e RH têm o fator cadastrado (QA-310). Ligar antes do cadastro bloquearia a operação.
- **Escopo, fazer:**
  1. Pré-condição: etapa E011 publicada e todos os usuários admin/rh com fator verificado; conferir por contagem, sem listar pessoas.
  2. Migration com policies AS RESTRICTIVE para authenticated exigindo aal2 em user_roles, folhas_pagamento, folha_itens e contas_bancarias (AUD-2-2). Preservar a leitura do próprio dado pelo colaborador e o service_role.
  3. Levantar por grep as edges sem requireAal2 que mexem com dinheiro, papel ou dado pessoal em lote (rescisão, pagamento, holerites, adiantamento, importação, administração de usuários) e incluir a checagem (1114).
  4. Usar useStepUpMfa nas telas que chamam essas edges e tratar a resposta AAL2_REQUIRED com pedido do código e repetição da ação.
  5. Gravar na trilha a reautenticação aceita e a recusada, por operação.
  6. Testes transacionais com claims aal1 e aal2 por papel, mais teste Deno do 403 por edge.
- **Escopo, NÃO fazer:** Não aplicar enquanto existir admin/rh sem fator. Não exigir aal2 de colaborador comum, de cron ou de chamada com service_role. Não alterar o conteúdo das policies permissivas (etapa E015).
- **Arquivos e objetos:** supabase/migrations/ (nova + .verify.sql); `supabase/functions/_shared/aal2.ts`; `src/hooks/useStepUpMfa.ts`; edges sem requireAal2 (levantar por grep); user_roles, folhas_pagamento, folha_itens, contas_bancarias
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as policies RESTRICTIVE em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL: usuários admin/rh sem fator verificado = 0 antes do apply
  - [ ] SQL: pg_policies com permissive = RESTRICTIVE e aal2 retorna as 4 tabelas
  - [ ] Teste transacional: admin com aal1 lê 0 linhas de contas_bancarias; com aal2 lê as da empresa; colaborador segue lendo o próprio holerite
  - [ ] Teste Deno: cada edge incluída devolve 403 AAL2_REQUIRED com aal1
  - [ ] canonical-migrations.yml e canonical-edge-functions.yml verdes
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: AUD-2-2, seguranca--1114 → resolvido (E012)
- **Evidência a anexar:** Saída do .verify.sql, dos testes por papel e link dos dois runs.
- **Rollback:** Migration de volta que remove só as policies RESTRICTIVE novas; reverter a PR das edges. Manter à mão o runbook BREAK_GLASS.md.
- **Se travar:** Sem resposta à D06: Fazer a etapa E011 (cadastro liberado) e deixar a etapa E012 pronta em PR, sem aplicar. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E013 — Fechar as permissões de tabela que sobraram: por empresa, por papel e sem regra repetida

- **Rastreio:** `VA-53`, `banco-migr-0013`, `banco-migr-0179`, `banco-migr-0394`, `banco-migr-0723`, `banco-migr-1625`, `banco-migr-1657`, `banco-migr-1682`, `banco-migr-1729`, `banco-migr-0004` e mais 38 (seção 7)
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E006, E007, E010, E011, E017, E019, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** Cada pessoa só lê e grava o que o papel dela permite na própria empresa, também nas tabelas que ficaram de fora dos lotes anteriores.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A maior parte do RLS já foi corrigida e os auditores automáticos passaram em 25/12. Restam regras antigas citadas na auditoria: decisão por dado do token em vez do vínculo salvo, regras repetidas para o mesmo comando, escrita sem exigir papel e inserção direta em trilha. O detalhe por tabela está nos IDs e não deve ser copiado para PR ou issue.
- **Escopo, fazer:**
  1. Reler pg_policies no dia e montar a lista final tabela a tabela na PR, citando os IDs; o que outra PR já tiver fechado sai da lista (há PR aberta para férias, #1852).
  2. Migration A: trocar as regras por token pela função de vínculo com a empresa ou de papel de RH; rubrica global só leitura; corrigir as comparações citadas em banco-migr-0127; escopar a telemetria por empresa.
  3. Migration B (listar na PR quem perde a edição): exigir papel na escrita das tabelas de jornada, faltas e programação de férias citadas nos IDs, inclusive na RPC de mover programação; tirar o ramo sem empresa; dar ao colaborador a leitura das próprias férias.
  4. Migration C: inserção em trilha só pela RPC, apagar as regras repetidas e, para cada USING (true) restante, restringir ou justificar em COMMENT.
  5. Travas no CI em audit-rls-tenant-open.mjs: regra repetida, regra ampla ao lado de regra por papel e WITH CHECK diferente de USING, com exceções nomeadas; versionar o inventário das regras por token.
  6. Teste por papel em banco descartável: usuário sem empresa, de outra empresa, colaborador, gestor e RH; registrar em docs/agentes/banco.md quando o administrador enxerga todas as empresas.
- **Escopo, NÃO fazer:** Não reescrever em massa auth.uid() para subselect (D48), não dar DELETE novo a colaborador e não detalhar em texto público como explorar o que ainda está aberto.
- **Arquivos e objetos:** supabase/migrations/<novas>_rls_residual_{a..c}.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); `scripts/audit-rls-tenant-open.mjs`; infra/audit/rls-claim-based-policies.md (novo); `docs/agentes/banco.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar cada migration de RLS
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL: policies de public que citam auth.jwt, request.jwt ou get_auth_empresa_id = 0, fora as exceções escritas no sidecar
  - [ ] SQL: grupos (tabela, comando, papel) com mais de uma policy permissiva = 0, fora as exceções justificadas
  - [ ] Job "Integridade do banco canônico (live)" SUCCESS com todos os passos executados na main após o apply
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 48 IDs de E013 na seção 7 → resolvido (E013)
- **Evidência a anexar:** Lista antes/depois de pg_policies, saída dos sidecars e link do run do gate ao vivo.
- **Rollback:** Uma migration compensadora por letra, com o texto original das policies salvo em supabase/rollback/.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E014 — Visões, funções de diagnóstico e pastas de arquivos com o mesmo limite de acesso das tabelas

- **Rastreio:** `banco-migr-0503`, `banco-migr-0504`, `banco-migr-0505`, `banco-migr-0513`, `banco-migr-0548`, `banco-migr-0551`, `banco-migr-0555`, `banco-migr-0560`, `AUD-16-1`, `seguranca--0025` e mais 17 (seção 7)
- **Onda · ordem:** 1 · depois de E004, E005, E013 · paralelizável com E006, E007, E010, E011, E017, E019, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** Relatório, visão e arquivo passam a obedecer à mesma regra de quem pode ver, sem caminho paralelo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os auditores cobrem tabelas, mas não visões nem pastas de Storage. A auditoria publicada cita visões sem security_invoker, funções de diagnóstico com execução ampla, pastas sem limite de tamanho ou tipo e tabelas com RLS sem nenhuma regra e sem explicação. Detalhe: ver os IDs.
- **Escopo, fazer:**
  1. Reler pg_views, pg_proc e storage.buckets no dia e montar a lista final por ID na PR, sem descrever como explorar.
  2. Ligar security_invoker nas visões da lista, testando antes quem lê cada uma; exceção só com motivo em COMMENT. Conferir também as colunas pessoais de vw_colaboradores_completo.
  3. Revogar a execução anônima das funções sem fluxo público e a das funções de diagnóstico para usuário comum.
  4. Definir tamanho e tipos em todas as pastas que ainda não têm e a exclusão na de afastamentos; policies de admissao-docs só se a pasta existir (⚠ confirmar).
  5. COMMENT de intenção nas tabelas com RLS e sem regra.
  6. Trava nova no CI: scripts/audit-views-security.mjs, com exceções nomeadas, e manifesto versionado das pastas.
- **Escopo, NÃO fazer:** Não mudar regra de tabela (é da E013) nem função com escopo próprio (é da E015). Não alterar arquivos já guardados.
- **Arquivos e objetos:** supabase/migrations/<novas>_views_storage_{a,b}.sql + .verify.sql; scripts/audit-views-security.mjs (novo); infra/audit/storage-buckets.json (novo); `.github/workflows/ci.yml`; `infra/runbooks/GRANTS_REVOGADOS.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar cada migration
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] SQL: storage.buckets com file_size_limit ou allowed_mime_types nulo = 0
  - [ ] SQL: visões de public sem security_invoker = 0, fora as exceções com COMMENT
  - [ ] `node scripts/audit-views-security.mjs` sai com 0 na main e com 1 numa visão de teste sem security_invoker
  - [ ] Telas que leem as visões alteradas abrem com usuário RH e colaborador da empresa de teste, sem erro
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 27 IDs de E014 na seção 7 → resolvido (E014)
- **Evidência a anexar:** Lista antes e depois, saída dos sidecars e run do gate.
- **Rollback:** Uma migration compensadora por letra, com a definição original salva em supabase/rollback/.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E015 — Fechar as funções do banco com escopo próprio e a execução sem login fora da lista permitida

- **Rastreio:** `seguranca--0017`, `AUD-3-3`, `AUD-3-5`, `AUD-16-3`, `seguranca--0716`, `seguranca--0719`, `seguranca--1346`, `seguranca--1370`, `seguranca--0725`, `edge-funct-0472` e mais 9 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005, E013, E014 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 15 (CSV)
- **Objetivo de negócio:** Cada pessoa só lê e altera o que o papel e a empresa dela permitem, mesmo fora das telas.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D11
- **Contexto mínimo:** Muito já foi fechado (20261210010000, 20261214140000, 20261214150000). A auditoria ainda lista funções que recebem o identificador de outra pessoa, regras por papel sem empresa e execução por usuário não logado além da lista de entrada. O corpo atual não foi lido nesta preparação: ⚠ confirmar. Detalhe: ver os IDs.
- **Escopo, fazer:**
  1. Extrair pg_policies e pg_proc de produção e listar o que ainda se encaixa em cada ID, tirando o que a E013 e a E014 já fecharam.
  2. Tabelas citadas em 0017, 0372, 0374 e 0725 que não entraram na E013: exigir papel além da empresa, inclusive pelo gateway de dados.
  3. Policies por papel ganham filtro de empresa conforme a D11 (AUD-3-3); trocar as de claim por has_role (AUD-3-5, 0828, 0949).
  4. Funções de papel e empresa respondem só pelo próprio usuário, salvo admin e service_role; ajustar a allowlist de scripts/audit-secdef-authz.mjs:106-112. Vínculo gov.br só para o próprio usuário (1346); handle_new_user_role valida empresa (1340).
  5. REVOKE EXECUTE de anon e PUBLIC nas funções fora da lista pré-login e nas de gatilho, com default privileges, e atualizar MAPA_API.md (AUD-16-3, 0656, 0864).
- **Escopo, NÃO fazer:** Não mexer em quem usa service_role (processar-ponto-offline chama has_role). Não criar papel novo. Dividir em migrations por assunto se passar de uma janela segura.
- **Arquivos e objetos:** supabase/migrations/ (novas + .verify.sql); `has_role`; `get_user_empresas`; `get_user_default_empresa`; `fn_link_gov_br_account`; `handle_new_user_role`; `scripts/audit-secdef-authz.mjs`; `docs/MAPA_API.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as mudanças de RLS e grants
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] SQL: pg_policies com auth.jwt() e role = 0
  - [ ] SQL: funções de public executáveis por anon = lista pré-login documentada
  - [ ] Matriz transacional user/gestor/rh/admin × 2 empresas × leitura e escrita com 0 divergência
  - [ ] Smoke E2E de ponto, folha e admissão verde após o apply
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E015 na seção 7 → resolvido (E015)
- **Evidência a anexar:** Tabela antes/depois por ID, saída do .verify.sql e da matriz.
- **Rollback:** Uma migration de volta por assunto, com as definições extraídas no primeiro passo.
- **Se travar:** Sem resposta à D11: Manter o alcance atual do administrador, documentado, e fechar só as policies dos outros papéis na etapa E015. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E016 — Permissão por papel: fechar no banco e nas rotas as telas fiscais, eSocial e rescisão

- **Rastreio:** `VA-11`, `esocial-fi-0527`, `esocial-fi-0528`, `rescisao-d-0145`, `rescisao-d-0158`
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E006, E007, E010, E019, E020, E021, E022, E025 e mais 9 (CSV)
- **Objetivo de negócio:** Só RH e administração passam a gravar eventos, guias, certificados e homologações.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Ver IDs para o detalhe já publicado. As regras das tabelas fiscais, de eSocial e de rescisão conferem a empresa, mas ainda falta exigir o papel, e as rotas correspondentes em src/App.tsx (277, 327, 328, 372) não têm PermissionRoute. O modelo certo já existe em guias_fgts_digital, trct e grrf.
- **Escopo, fazer:**
  1. Migration canônica com sidecar .verify.sql: em esocial_eventos, esocial_lotes, configuracoes_esocial, certificados_digitais, guias_fgts, guias_inss, dctfweb_declaracoes, sefip_arquivos, homologacoes_rescisao e verbas_rescisorias, separar leitura e escrita, exigindo pode_gerir_rh(empresa_id) com WITH CHECK (nas duas de rescisão, via desligamentos.empresa_id).
  2. Restringir também a leitura de certificados_digitais a quem gere RH.
  3. Envolver as quatro rotas em PermissionRoute e esconder os itens do menu para quem não tem a permissão; escolher a permissão na matriz existente (⚠ confirmar o nome; não há "esocial.*" nem "desligamentos.*" no código).
  4. Checar o papel em rescisaoService.homologar antes do upsert, com mensagem clara.
  5. Provar em Postgres descartável com usuário comum, RH da empresa A e RH da empresa B.
- **Escopo, NÃO fazer:** Não mexer em policies de folha, férias ou colaboradores; não tirar do colaborador a leitura do próprio desligamento (desligamentos_self_read); não detalhar a falha na PR pública.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; .github/workflows/canonical-migrations.yml (lista do lote); `src/App.tsx`; `src/components/layout/AppSidebar.tsx`; `src/services/rescisaoService.ts`; `docs/seguranca/MATRIZ_PAPEIS.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as policies em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Sidecar .verify.sql devolve só "ok" no run de verify
  - [ ] Matriz de teste: usuário comum recebe erro ou 0 linhas ao gravar nas 10 tabelas; RH da empresa grava; RH de outra empresa não
  - [ ] SELECT em pg_policies das 10 tabelas mostra toda policy de escrita com pode_gerir_rh
  - [ ] Teste de rota: usuário sem permissão em /calculadora-rescisao vê a tela de acesso restrito
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-11, esocial-fi-0527, esocial-fi-0528, rescisao-d-0145, rescisao-d-0158 → resolvido (E016)
- **Evidência a anexar:** Run de validate/apply/verify, matriz de teste e consulta pg_policies depois.
- **Rollback:** Nova migration recriando as policies anteriores (texto guardado no cabeçalho) e revert das rotas.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E017 — Portal do candidato: fazer o envio de documentos concluir e conferir o conteúdo real do arquivo

- **Rastreio:** `VA-13`, `admissao-o-0157`, `admissao-o-0158`, `admissao-o-0164`, `admissao-o-0193`, `documentos-0114`, `documentos-0119`, `documentos-0215`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E008, E009, E010, E012, E013, E014, E015, E024 e mais 13 (CSV)
- **Objetivo de negócio:** O candidato consegue enviar os documentos da admissão e o RH só recebe arquivo do tipo que diz ser.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O portal grava via supabase/functions/admissao-publica/index.ts. Na linha 118 o código lê admissoes como lista ([0]), mas a relação token → admissão é de um para um e a API devolve objeto; o resultado provável é erro 409 ADMISSAO_SEM_EMPRESA em todo envio (⚠ confirmar com uma chamada). Combina com a produção: 3 tokens, 0 documentos_admissao. O arquivo só é conferido pela extensão (ver VA-13), e a rota /contratacao (App.tsx:780) não tem a proteção de erro das demais rotas públicas.
- **Escopo, fazer:**
  1. Reproduzir com token de teste e registrar o status atual do envio
  2. Ler a empresa aceitando objeto ou lista na linha 118 e cobrir o caminho de sucesso em contract_test.ts com o formato real da API
  3. Conferir os primeiros bytes (PDF, JPEG, PNG, WebP), recusar divergência com 415 e gravar o contentType derivado do conteúdo, não o informado pelo navegador
  4. Validar com Zod a resposta do modelo (valid, confidence, extractedData) em _shared/ocr.ts antes de devolver
  5. Trocar a rota /contratacao para LazyPage, como /assinar-contrato
  6. Depois do deploy, enviar 1 imagem de teste e registrar se o OCR respondeu ou deu "não configurado"; se faltar a chave, a tela mostra "conferência manual pelo RH"; apagar o dado de teste
- **Escopo, NÃO fazer:** Não contratar antivírus, não mudar bucket nem policies, não aceitar novos tipos de arquivo.
- **Arquivos e objetos:** `supabase/functions/admissao-publica/index.ts`; `supabase/functions/admissao-publica/contract_test.ts`; `supabase/functions/_shared/ocr.ts`; src/App.tsx (rota /contratacao); `src/hooks/useDocumentOCR.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] deno test em supabase/functions/admissao-publica termina com 0 failed e inclui caso de sucesso com admissoes como objeto
  - [ ] POST com PNG válido e token de teste responde 200 e ok=true
  - [ ] POST com arquivo de texto renomeado para .pdf responde 415
  - [ ] SELECT count(*) FROM documentos_admissao WHERE admissao_id = <teste> retorna 1 após o envio e 0 após a limpeza
  - [ ] grep "path=\"/contratacao\"" -A3 src/App.tsx mostra LazyPage
  - [ ] O log da edge do envio de teste mostra OCR com resultado ou a mensagem "não configurado", registrada na PR
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E017 na seção 7 → resolvido (E017)
- **Evidência a anexar:** Respostas HTTP dos 2 envios (sem dado pessoal), saída do deno test e id do run de canonical-edge-functions.yml
- **Rollback:** Reverter a PR e republicar a versão anterior da edge pelo mesmo workflow
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E018 — Admissões e links de contratação: só RH grava, com token protegido e status fechados no banco

- **Rastreio:** `admissao-o-0081`, `admissao-o-0084`, `admissao-o-0115`, `admissao-o-0117`, `admissao-o-0129`, `admissao-o-0224`, `AUD-11-6`, `outros-0653`, `rescisao-d-0125`
- **Onda · ordem:** 1 · depois de E004, E005, E017 · paralelizável com E006, E007, E009, E010, E011, E019, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** Só quem é do RH cria, altera ou aprova admissão e gera link de contratação.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As regras de admissão ainda precisam conferir o papel, além da empresa (ver admissao-o-0084, 0224 e 0081), e o link de contratação precisa usar só o código protegido que o banco já tem desde 20261203280000. estado_civil e status de notificacoes_admissao aceitam qualquer texto.
- **Escopo, fazer:**
  1. Listar por papel quem usa /admissoes hoje e confirmar que pode_gerir_rh(empresa_id) cobre todos
  2. Substituir as 6 policies de admissoes por SELECT da empresa e escrita com pode_gerir_rh(empresa_id); aplicar o mesmo critério em admissao_tokens
  3. Guardar só o código protegido: "Copiar link" passa a gerar link novo e a coluna antiga é zerada depois da troca do front
  4. Restringir a execução de admissao_registrar_documento ao servidor, já que só a edge a chama
  5. CHECK NOT VALID em admissoes.estado_civil (valores de estadosCivis.ts) e notificacoes_admissao.status (enviado, aberto_manual, falhou)
  6. Passar empresaId nos métodos gerar link, e-mail e WhatsApp do service e filtrar por ele
- **Escopo, NÃO fazer:** Não mexer nas RPCs públicas do portal além do grant citado; não apagar admissões nem tokens; não detalhar a brecha na PR (repositório público).
- **Arquivos e objetos:** tabelas admissoes, admissao_tokens, notificacoes_admissao; função public.admissao_registrar_documento; `src/services/contratacaoService.ts`; src/components/admissoes/DetalhesAdmissaoDialog.tsx (handleCopiarLinkPortal); `src/pages/AdmissoesPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as novas permissões e a troca do token
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT em pg_policies mostra pode_gerir_rh em toda policy de escrita das duas tabelas
  - [ ] UPDATE em admissoes com usuário comum da empresa afeta 0 linhas; com RH afeta 1
  - [ ] SELECT count(*) FROM admissao_tokens WHERE token_hash IS NULL retorna 0
  - [ ] pg_get_constraintdef mostra os 2 CHECKs novos
  - [ ] Copiar link gera endereço que abre o portal (HTTP 200 e formulário carregado)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E018 na seção 7 → resolvido (E018)
- **Evidência a anexar:** Resultado do .verify.sql e contagem por papel antes/depois
- **Rollback:** Migration de reversão recriando as policies antigas (texto salvo antes); o link antigo não volta, mas o RH gera link novo
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E019 — calcular-folha volta a gravar no servidor e a chave anti-duplicidade chega às três edges de folha

- **Rastreio:** `folha-paga-0535`, `folha-paga-0461`, `folha-paga-0371`, `folha-paga-0536`, `folha-paga-0518`, `folha-paga-0520`, `folha-paga-0526`, `folha-paga-0316`, `AUD-6-2`, `folha-paga-0907` e mais 17 (seção 7)
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 18 (CSV)
- **Objetivo de negócio:** O cálculo oficial da folha funciona de ponta a ponta e um clique repetido não gera cálculo ou fechamento em dobro.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** calcular-folha/index.ts:713,779,881,906 chama as RPCs qa198_folha_* com o cliente do usuário (dbUntyped = userClient, :115), mas em produção essas RPCs só têm EXECUTE para service_role: a gravação tende a falhar com 42501 (⚠ confirmar a versão publicada). A chave vai no corpo e calcularFolhaSchema (_shared/schemas/common.ts, ~:54) a descarta antes de extractIdempotencyKey; fechar e reabrir nem a enviam (folhaPagamentoService.ts). idempotency_keys tem 0 linhas em produção. O schema aceita mês 13 e a edge não recusa GET.
- **Escopo, fazer:**
  1. Chamar as RPCs qa198_* pelo cliente service_role já existente (`db`), sempre depois de requireRh e do vínculo com a empresa.
  2. Enviar o cabeçalho Idempotency-Key em calcular, fechar, reabrir e distribuir, com chave estável por tentativa também após recarregar a página; 400 quando faltar no cálculo.
  3. Incluir user_id no hash das três edges, auditar IDEMPOTENCY_STORE_ERROR e tratar registro vencido como livre.
  4. Contrato de entrada: schema strict, mês 01–12 (422), 405 para método, 415 para Content-Type e 403 para empresa inativa.
  5. Corrigir o corpo dos e2e_concorrencia.test.ts (hoje mandam folha_id) e cobrir: mesma chave, chave de outro usuário, calcular × fechar, fechar × reabrir e folha fechada; teste de contrato e de clique duplo no front.
- **Escopo, NÃO fazer:** Não conceder EXECUTE das qa198_* a authenticated. Não mudar fórmula de cálculo (E057 a E059).
- **Arquivos e objetos:** `supabase/functions/calcular-folha/index.ts`; `supabase/functions/fechar-folha/index.ts`; `supabase/functions/reabrir-folha/index.ts`; `supabase/functions/_shared/schemas/common.ts`; `supabase/functions/_shared/idempotency.ts`; `src/services/edgeFunctionsService.ts`; `docs/SIMULACAO_FOLHA_CENARIOS.md`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] POST de cálculo em folha de teste responde 200 e COUNT(folha_itens) = COUNT(holerites) = colaboradores calculados
  - [ ] Repetir o POST com a mesma chave devolve a mesma resposta e idempotency_keys mantém 1 linha para a chave
  - [ ] GET → 405; competência 2026-13 → 422; text/plain → 415; empresa inativa → 403
  - [ ] Fechar e reabrir em paralelo com a mesma version: uma resposta 200 e outra 409 VERSION_CONFLICT
  - [ ] deno test das três pastas de folha termina com 0 falhas e 0 ignorados nos casos novos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 27 IDs de E019 na seção 7 → resolvido (E019)
- **Evidência a anexar:** Saída dos testes Deno, respostas dos POST/GET com status e SELECT de contagem.
- **Rollback:** Republicar a versão anterior das edges pelo workflow canônico e reverter o PR do front.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E020 — Fechar e reabrir folha decidem no servidor: alertas graves, líquido ≤ 0, administrador e trilha por empresa

- **Rastreio:** `folha-paga-0508`, `folha-paga-0512`, `folha-paga-0496`, `folha-paga-0724`, `folha-paga-0537`, `folha-paga-0510`, `folha-paga-0507`, `folha-paga-0513`, `folha-paga-0357`, `folha-paga-0506` e mais 1 (seção 7)
- **Onda · ordem:** 1 · depois de E005, E019 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** A folha só fecha quando está certa, e o administrador consegue reabrir quando a regra permite.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os alertas graves só existem no navegador: validadorFolha.ts procura rubricas com .eq('empresa_id') e as 1000–1002 são globais (empresa_id nulo), então o alerta alto sai sempre e fecharFolha (folhaPagamentoService.ts ~:215) deve travar todo fechamento pela tela (⚠ confirmar em execução). Em erro o validador devolve lista vazia. requireRh (_shared/authz.ts) responde isAdmin:false para quem também gere RH, e a reabertura após 90 dias nega o próprio admin. fechar-folha compara provisoes_mensais.competencia (date) com 'AAAA-MM' e avisa PROVISOES_AUSENTES sempre.
- **Escopo, fazer:**
  1. Levar as regras de alerta grave para fechar-folha (422 com a lista) e fazer a tela só exibir a resposta; incluir rubricas globais e tratar erro de leitura como bloqueio.
  2. Regras novas: provento com valor negativo e líquido ≤ 0, listando os colaboradores no cálculo e no fechamento.
  3. requireRh passa a informar isAdmin verdadeiro para admin; reabrir-folha usa esse valor nas travas de 90 dias e de eSocial.
  4. Corrigir a comparação de data das provisões e gravar empresa_id no audit_log das duas edges.
  5. Trocar mensagens com status interno por texto genérico com código e detalhe só no log; alinhar docs/SIMULACAO_FOLHA_CENARIOS.md aos códigos reais.
  6. Testes de transição: reabrir folha aberta, fechar sem itens e transições inválidas 116–130.
- **Escopo, NÃO fazer:** Não afrouxar o trigger trg_folhas_pagamento_status_transition. Gravar esocial_status = enviado é da área esocial.
- **Arquivos e objetos:** `supabase/functions/fechar-folha/index.ts`; `supabase/functions/reabrir-folha/index.ts`; `supabase/functions/reabrir-folha/guardaReabertura.ts`; `supabase/functions/_shared/authz.ts`; `src/utils/folha/validadorFolha.ts`; `src/services/folhaPagamentoService.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Folha de teste sem pendência fecha pela tela: status = fechada no SELECT
  - [ ] POST fechar-folha com item de líquido ≤ 0 → 422 com o colaborador na lista
  - [ ] deno test: admin reabre folha fechada há mais de 90 dias (200) e RH não admin recebe 403 AUDIT_WINDOW_LOCK
  - [ ] SELECT em audit_log após fechar e reabrir mostra empresa_id preenchido nas duas linhas
  - [ ] Competência com provisões gravadas fecha sem o aviso PROVISOES_AUSENTES
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E020 na seção 7 → resolvido (E020)
- **Evidência a anexar:** Saída dos testes, respostas HTTP e SELECT de status e audit_log.
- **Rollback:** Republicar as edges anteriores e reverter o PR do front.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E021 — Um único motor de folha: a tela passa a calcular pela edge calcular-folha, com casos de paridade

- **Rastreio:** `folha-paga-0733`, `AUD-1-1`, `AUD-14-2`, `folha-paga-0750`, `folha-paga-0752`, `folha-paga-0837`, `folha-paga-0823`, `folha-paga-0674`, `folha-paga-0785`, `folha-paga-0392` e mais 8 (seção 7)
- **Onda · ordem:** 1 · depois de E005, E006, E019, E020 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** O valor do holerite passa a ser um só, calculado no servidor, e não depende de qual botão foi usado.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Há dois motores: a edge calcular-folha e o calculoLoteService.ts, que o wizard usa no navegador (useCalculoFolha.ts) gravando folha_itens e folha_auditoria um a um. Eles divergem: o lote soma hora extra aprovada (horasExtrasFolha.ts) e a edge não; o VT é arredondado no lote e truncado na edge. O wizard (~:133-146) ainda grava auditoria com textos fixos ("compliance: 100%", versão 2.0.26).
- **Escopo, fazer:**
  1. Escrever 12 casos de referência (admissão no mês, afastamento, férias, hora extra, adicionais, VT, pensão, consignado, líquido baixo) com valor esperado em centavos e rodá-los nos dois motores.
  2. Levar para a edge o que só o lote tem: hora extra aprovada e arredondamento de _shared/money.ts.
  3. Fazer o wizard chamar a edge por folha, com progresso e lista de erros por colaborador, usando useMutation.
  4. Gravar a auditoria do cálculo no servidor, com contagem, totais e versão reais, tratando erro do insert.
  5. Remover calculoLoteService.processarLote e o caminho do navegador depois da paridade.
  6. Spec Playwright calcular → conferir totais → fechar → reabrir e testes de FolhaPage e FolhaPagamentoPage.
- **Escopo, NÃO fazer:** Não corrigir regra legal aqui (E057 a E059): primeiro igualar. O bloqueio de escrita em folha_itens fica em E111.
- **Arquivos e objetos:** `supabase/functions/calcular-folha/index.ts`; `src/services/folha/calculoLoteService.ts`; `src/hooks/useCalculoFolha.ts`; `src/components/folha/CalculoFolhaWizard.tsx`; `src/services/horasExtrasFolha.ts`; `src/utils/folhaCalc.ts`; e2e/authenticated/folha-ciclo.spec.ts (novo)
- **Checklist de conclusão:**
  - [ ] Os 12 casos passam na edge com diferença de 0 centavo contra o esperado
  - [ ] rg "processarLote" src retorna 0 fora de testes
  - [ ] Cálculo pela tela gera 1 requisição a calcular-folha e nenhuma gravação direta em folha_itens (aba de rede)
  - [ ] SELECT em folha_auditoria após calcular mostra totais iguais aos do cabeçalho, sem o texto "100%"
  - [ ] folha-ciclo.spec.ts passa em ambiente de teste com os totais conferidos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 18 IDs de E021 na seção 7 → resolvido (E021)
- **Evidência a anexar:** Tabela dos 12 casos com esperado e obtido, relatório do Playwright e captura da rede.
- **Rollback:** Reverter o PR do front, que volta ao motor antigo enquanto ele existir, e republicar a edge anterior.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E022 — Telas de folha que falham em todo uso: Calcular Provisões, Contabilidade, filtro de Holerites e PDF do wizard

- **Rastreio:** `folha-paga-0848`, `folha-paga-0828`, `folha-paga-0036`, `folha-paga-0664`, `folha-paga-0340`, `folha-paga-0341`, `folha-paga-0847`, `folha-paga-0238`, `folha-paga-0393`, `folha-paga-0395` e mais 2 (seção 7)
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 18 (CSV)
- **Objetivo de negócio:** Quatro botões ou telas que hoje dão erro ou não filtram passam a funcionar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ProvisoesPage.tsx:55,75 envia `${competencia}-01` e calcular-provisoes exige AAAA-MM, então todo clique recebe 422. ContabilidadePage.tsx:65 chama folhaService.list() sem empresa e o service lança erro. HoleritesPage.tsx (~:58-75) embute folhas_pagamento sem !inner e sem filtro: o mês escolhido não filtra e a lista mistura empresas de quem tem mais de uma. CalculoFolhaWizard.tsx (~:405) passa um endereço blob: por safeHref, que só aceita http(s), mailto e tel, e abre "#".
- **Escopo, fazer:**
  1. Enviar AAAA-MM na tela de provisões e aceitar só esse formato no service; teste de contrato tela × schema da edge.
  2. Tornar empresaId obrigatório em folhaService.list/listarFolhas e corrigir a chamada da Contabilidade.
  3. Usar folhas_pagamento!inner(empresa_id, competencia, tipo) com filtro de empresa e de mês em Holerites, com a empresa na queryKey.
  4. Baixar o PDF do wizard por download direto (sem abrir blob por safeHref) e incluir empregador e eventos detalhados no holerite.
  5. Criar testes de ProvisoesPage, ContabilidadePage e do fluxo de HoleritesPage (mês, busca e PDF com registro de acesso a dado pessoal).
- **Escopo, NÃO fazer:** Não afrouxar safeUrl.ts para aceitar blob: em geral. Não criar cadastro de plano de contas nem estorno contábil.
- **Arquivos e objetos:** `src/pages/ProvisoesPage.tsx`; `src/pages/ContabilidadePage.tsx`; `src/pages/HoleritesPage.tsx`; `src/components/folha/CalculoFolhaWizard.tsx`; `src/services/folhaService.ts`; supabase/functions/calcular-provisoes/index.ts (só leitura do contrato)
- **Checklist de conclusão:**
  - [ ] Botão Calcular em /provisoes gera requisição com competencia no formato AAAA-MM e resposta 200
  - [ ] /contabilidade abre com a lista de folhas da empresa e sem erro no console
  - [ ] Teste de HoleritesPage: trocar o mês muda o filtro enviado e a consulta contém empresa_id
  - [ ] Teste do wizard: o clique no PDF gera arquivo com tamanho > 0 e nenhum link "#"
  - [ ] tsc falha se folhaService.list for chamado sem empresaId
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E022 na seção 7 → resolvido (E022)
- **Evidência a anexar:** Saída dos testes, capturas das três telas e a requisição de provisões com status.
- **Rollback:** Reverter o PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E023 — Telas de folha, banco e provisões só abrem para RH e administrador (rota, menu e barra do celular)

- **Rastreio:** `folha-paga-0604`, `folha-paga-0605`, `folha-paga-0832`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E006, E007, E008, E009, E010, E012, E013, E014 e mais 28 (CSV)
- **Objetivo de negócio:** Quem não é do RH deixa de ver e abrir telas de salário e pagamento.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** App.tsx:287-295 registra folha, folha/calcular, folha/compliance, rubricas, provisoes, financeiro-bancario e contabilidade sem PermissionRoute, e AppSidebar.tsx:179-198 mostra os itens a todos. MobileBottomNav.tsx:14 também leva a /folha; só a ação rápida do celular já exige folha.create (#1426). O banco segue sendo a barreira principal; esta etapa fecha a parte de tela (ver folha-paga-0604, 0605 e 0832).
- **Escopo, fazer:**
  1. Envolver as rotas de folha, cálculo, compliance, rubricas, provisões, bancário, contabilidade, holerites (gestão) e benefícios em src/components/PermissionRoute.tsx com a permissão já usada na matriz.
  2. Aplicar a mesma permissão aos itens do AppSidebar e do MobileBottomNav, sem lista paralela de papéis.
  3. Esconder os botões Encerrar, Reabrir, gerar remessa e gerar lote para quem não tem a permissão de escrita.
  4. Teste por papel (admin, RH, gestor, colaborador) para rota, menu e barra do celular.
- **Escopo, NÃO fazer:** Não mexer em RLS nem na matriz de permissões: a leitura de pix_lotes por papel, no banco, é da área de segurança. Não bloquear o portal do colaborador nem o holerite próprio.
- **Arquivos e objetos:** `src/App.tsx`; `src/components/PermissionRoute.tsx`; `src/components/layout/AppSidebar.tsx`; `src/components/layout/MobileBottomNav.tsx`; `src/pages/FolhaPagamentoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Teste: usuário colaborador em /folha, /folha/calcular, /financeiro-bancario e /provisoes recebe a tela de acesso negado
  - [ ] Teste: AppSidebar e MobileBottomNav não renderizam nenhum link de folha para o papel colaborador
  - [ ] Teste: usuário RH abre as mesmas rotas e vê os itens de menu
  - [ ] rg das 7 rotas em src/App.tsx mostra todas dentro de PermissionRoute
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: folha-paga-0604, folha-paga-0605, folha-paga-0832 → resolvido (E023)
- **Evidência a anexar:** Saída do vitest e captura das rotas com papel colaborador e com papel RH.
- **Rollback:** Reverter o PR; nenhuma mudança de banco envolvida.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E024 — Férias, despesas, suspensões e premiações aprovadas viram lançamento da folha

- **Rastreio:** `folha-paga-0459`, `beneficios-0244`, `beneficios-0243`, `folha-paga-0702`, `folha-paga-0692`, `folha-paga-0807`, `folha-paga-0918`
- **Onda · ordem:** 1 · depois de E004, E005, E019 · paralelizável com E006, E007, E009, E010, E011, E017, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** O que o RH aprova fora da folha aparece no holerite, em vez de só mudar de status na tela.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** gerar_rubricas_ferias usa ON CONFLICT (origem_ferias_id, rubrica_id) sem o WHERE do índice parcial uq_eventos_variaveis_ferias_rubrica (erro 42P10) e grava texto em referencia, que é numérica: férias nunca chegam à folha. despesaService.integrarFolha só muda o status. consumir_pendencias_medida_no_holerite grava em lancamentos_folha, que nenhum motor soma. Nenhum motor lê premiacoes_pagamentos. eventos_variaveis, a tabela que os motores leem, tem 0 linhas em produção.
- **Escopo, fazer:**
  1. Migration: corrigir gerar_rubricas_ferias (conflito com o predicado do índice e referencia numérica) e criar em eventos_variaveis a origem do lançamento com índice único por origem.
  2. RPC única que transforma despesa aprovada (provento sem incidência), suspensão (desconto de dias) e premiação aprovada (provento com incidência) em evento variável da competência.
  3. Validar que holerite, colaborador e empresa se correspondem; derivar a empresa do registro e gravar auditoria nas três RPCs do folha-paga-0918.
  4. Ligar as telas: Enviar para Folha chama a RPC; aprovar premiação no financeiro também; estornar remove o evento se a folha estiver aberta.
  5. Permitir editar lançamento em LancamentosDialog.tsx.
- **Escopo, NÃO fazer:** Não criar apuração automática de campanha (D48). Não gravar em folha fechada ou paga. Não apagar lancamentos_folha.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql + .verify.sql; função gerar_rubricas_ferias; função consumir_pendencias_medida_no_holerite; tabela eventos_variaveis; `src/components/despesas/EnviarParaFolhaDialog.tsx`; `src/components/folha/LancamentosDialog.tsx`; `src/services/premiacoesService.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration das RPCs e da coluna de origem
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Aprovar férias de teste cria linhas em eventos_variaveis com origem_ferias_id preenchido e não repete ao aprovar de novo
  - [ ] Enviar uma despesa aprovada cria 1 evento de provento, e o cálculo da competência mostra o valor no holerite
  - [ ] Suspensão de 1 dia gera 1 evento de desconto na competência
  - [ ] RPC com holerite de outro colaborador é recusada e a tentativa aparece na auditoria
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E024 na seção 7 → resolvido (E024)
- **Evidência a anexar:** Resultado do .verify.sql, SELECT dos eventos por origem e holerite de teste.
- **Rollback:** Migration de volta das funções anteriores; eventos criados são removidos pela origem enquanto a folha estiver aberta.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E025 — cnab-remessa gera o arquivo do banco no servidor (CNAB 240 e 400) com contratos versionados

- **Rastreio:** `folha-paga-0813`, `folha-paga-0833`, `folha-paga-0614`, `folha-paga-0984`, `folha-paga-0408`, `integracoe-0254`, `integracoe-0255`, `integracoe-0256`, `integracoe-0471`
- **Onda · ordem:** 1 · depois de E003, E005, E019 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** O arquivo que paga os salários passa a sair do servidor, igual ao validado em 25/12, sem depender do computador de quem clica.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D01
- **Contexto mínimo:** A edge cnab-remessa grava a remessa com status "gerado" (index.ts:149), que o CHECK chk_cnab_remessas_status não aceita (pendente, processando, enviado, finalizado, erro): ligar a flag hoje quebraria. Ela também não devolve o arquivo. O CNAB 240/400 só existe no navegador (cnabService.ts; o 400 em ~:1479), e a etapa QA-071 está parada por isso. cnabLayoutService.ts descreve layouts e não tem chamador.
- **Escopo, fazer:**
  1. Extrair do cnabService a montagem e a leitura para módulo puro compartilhado, com tipos de header, lote, detalhe e trailer por banco e versão, sem `any`.
  2. Fazer a edge gerar o conteúdo 240 ou 400 em centavos inteiros, conferir a soma com os itens e devolver arquivo, nome e hash.
  3. Gravar status aceito pelo CHECK em cnab_remessas e cnab_itens, com as transições em um só lugar.
  4. Ler o retorno no servidor com o mesmo contrato e devolver a lista pago/rejeitado por item.
  5. Golden files por banco (ida e volta) e casos negativos: linha truncada, codificação, banco ou layout desconhecido e total divergente.
  6. Usar ou apagar cnabLayoutService.ts; não deixar duas descrições de layout.
  7. Recusar remessa de folha não fechada e listar, em vez de pular em silêncio, o colaborador sem conta (integracoe-0256, 0471).
- **Escopo, NÃO fazer:** Não ligar a flag nem remover o caminho atual (E111). Não usar conta bancária real em fixture: o repositório é público.
- **Arquivos e objetos:** `supabase/functions/cnab-remessa/index.ts`; supabase/functions/_shared/cnab/ (novo); `src/services/cnabService.ts`; `src/services/cnabLayoutService.ts`; tabelas cnab_remessas e cnab_itens
- **Checklist de conclusão:**
  - [ ] deno test: arquivo da edge é byte a byte igual ao golden file de cada banco, em 240 e em 400
  - [ ] POST em cnab-remessa de teste → 201 com conteúdo e hash, e cnab_remessas.status dentro do CHECK
  - [ ] Retorno de teste com 1 pago e 1 rejeitado devolve exatamente esses 2 resultados
  - [ ] Total divergente, linha truncada e banco desconhecido → 422
  - [ ] rg "as any" no módulo CNAB retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E025 na seção 7 → resolvido (E025)
- **Evidência a anexar:** Saída dos testes, resposta do POST e diff vazio contra os golden files.
- **Rollback:** Republicar a edge anterior; o caminho atual do navegador segue ativo até E111.
- **Se travar:** Sem resposta à D01: Executar E025 e E026 e deixar a flag desligada; E111 espera a resposta. Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E026 — Banco do pagamento: PIX com dupla aprovação atômica, status válidos e cabeçalho igual à soma dos itens

- **Rastreio:** `folha-paga-0723`, `AUD-6-4`, `AUD-6-1`, `folha-paga-0414`, `folha-paga-0412`, `folha-paga-0407`, `folha-paga-0413`, `beneficios-0156`, `folha-paga-0398`, `beneficios-0165` e mais 16 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005, E019 · paralelizável com E009, E010, E011, E023, E028, E031, E034, E040 e mais 4 (CSV)
- **Objetivo de negócio:** O banco passa a recusar lote aprovado por uma pessoa só, status inventado e folha cujo total não bate.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D07
- **Contexto mínimo:** pix-lote (~:255-330) decide a aprovação com leitura, gravação e atualização separadas, sem trava (ver folha-paga-0723). Não têm CHECK de status: cnab_itens, pix_lotes, pix_itens, folha_itens.status_pagamento, premiacoes_campanhas, recargas_vale, despesas_aprovacoes_log e as tabelas de benefícios. pensoes.percentual não tem limite. Em produção há folhas pagas sem itens (2025-12, 2026-05, 2026-06) e 2026-07 com total diferente da soma; ver D07.
- **Escopo, fazer:**
  1. RPC de aprovação de PIX com SELECT … FOR UPDATE, contagem de aprovadores distintos e índice único por lote e usuário; pix-lote passa a chamá-la.
  2. Levantar os valores distintos em uso e criar CHECK NOT VALID e depois VALIDATE para cada coluna de status listada, inclusive aprovado_parcial e excluido onde o código os usa.
  3. CHECK de 0 a 100 em pensoes.percentual (e no formulário) e coluna updated_at com gatilho genérico em pensoes.
  4. qa198_folha_consolidar recusa quando cabeçalho e soma dos itens diferem em centavos.
  5. Sanear as folhas divergentes conforme D07, com cópia das linhas antes.
  6. Documentar valores e transições em docs/contexto/regras/manual/.
- **Escopo, NÃO fazer:** Não apagar folha sem a resposta de D07. Não criar enum: usar CHECK. Não alterar dado para caber na regra sem registrar.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql + .verify.sql; `supabase/functions/pix-lote/index.ts`; função qa198_folha_consolidar; tabelas pix_lotes, pix_itens, cnab_itens, folha_itens, pensoes, recargas_vale, seguros_colaboradores, sinistros_seguro
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar os CHECKs, a RPC de aprovação e o saneamento das folhas
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Teste: 2 aprovações simultâneas do mesmo usuário contam 1 e o lote continua pendente
  - [ ] SELECT em pg_constraint mostra convalidated = true para todas as colunas da lista
  - [ ] INSERT de teste com status inexistente e com percentual 150 falha com 23514
  - [ ] SELECT de folhas com total diferente da soma dos itens retorna 0 linhas ou só as mantidas pela D07
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 26 IDs de E026 na seção 7 → resolvido (E026)
- **Evidência a anexar:** Saída do .verify.sql, teste de concorrência e SELECT antes e depois do saneamento.
- **Rollback:** Migration que remove CHECKs e RPC; folhas saneadas voltam pela cópia guardada.
- **Se travar:** Sem resposta à D07: Aplicar (C): nada é apagado, as folhas ficam fora dos totais e a regra nova vale só para folhas novas. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E027 — Consignado e adiantamento: baixa automática ao fechar, contratação só pela edge e um teto único

- **Rastreio:** `VA-22`, `VA-25`, `beneficios-0145`, `beneficios-0235`, `beneficios-0246`, `beneficios-0154`, `beneficios-0158`, `folha-paga-0739`, `beneficios-0159`, `folha-paga-0034` e mais 4 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005, E020, E021 · paralelizável com E009, E010, E011, E023, E028, E031, E034, E040 e mais 4 (CSV)
- **Objetivo de negócio:** Ninguém é descontado além do limite nem continua pagando empréstimo quitado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09
- **Contexto mínimo:** parcelas_pagas só avança se alguém clicar (EmprestimosTable.tsx:104-112), e adiantamento nunca chega a "pago". O teto difere: 35% do líquido em emprestimo-consignado (:23,180) e consignadoService, 30% no gatilho do banco e na tela. ConsignadosPanel usa a edge, mas DescontosPage.tsx:78-92 grava direto na tabela, sem a mesma conferência (ver beneficios-0145). Há 6 contratos ativos em produção. Cada desconto tem seu próprio limite e nada soma todos (VA-25).
- **Escopo, fazer:**
  1. No fechamento, dar baixa da parcela descontada e do adiantamento uma única vez por competência; ao reabrir, desfazer.
  2. Gravar o vínculo entre item da folha e parcela, para o fechamento repetido não contar duas vezes.
  3. DescontosPage passa a criar pela edge emprestimo-consignado e pela adiantamento-salarial; restringir a gravação direta.
  4. Um teto só, conforme D09, lido do mesmo parâmetro por edge, gatilho e tela, com trava por colaborador contra dois pedidos simultâneos.
  5. Somar consignado, adiantamento, convênio e pensão no limite do mês e avisar antes de calcular.
  6. Permitir cancelar adiantamento; testes Deno das duas edges e teste de DescontosPage.
- **Escopo, NÃO fazer:** Não recalcular contratos já assinados. Não descontar saldo na rescisão aqui (área fiscal). Pensão judicial tem prioridade e não é cortada pelo teto.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql + .verify.sql; `supabase/functions/fechar-folha/index.ts`; `supabase/functions/emprestimo-consignado/index.ts`; `supabase/functions/adiantamento-salarial/index.ts`; `src/pages/DescontosPage.tsx`; `src/components/descontos/EmprestimosTable.tsx`; `src/services/consignadoService.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o teto único, o gatilho e a baixa automática
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Fechar folha de teste sobe parcelas_pagas em 1; reabrir e fechar de novo mantém o mesmo número
  - [ ] Contrato de teste na última parcela muda para quitado e não é descontado no mês seguinte
  - [ ] POST acima do teto → 422 pela edge, e INSERT direto acima do teto falha no banco
  - [ ] Dois pedidos simultâneos que juntos passam do teto: 1 aceito e 1 recusado
  - [ ] rg de insert em emprestimos ou adiantamentos em src/pages retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E027 na seção 7 → resolvido (E027)
- **Evidência a anexar:** Saída dos testes, SELECT das parcelas antes e depois e resultado do .verify.sql.
- **Rollback:** Migration de volta e edge anterior; baixas automáticas são desfeitas pelo vínculo com o item da folha.
- **Se travar:** Sem resposta à D09: Valer o limite menor (30%) em todos os caminhos até a confirmação e fazer só a baixa automática de parcelas. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E028 — Definir o gestor, a conta de acesso e o local de trabalho de cada colaborador pela tela

- **Rastreio:** `avaliacao--0237`, `avaliacao--0276`, `avaliacao--0275`, `avaliacao--0194`, `avaliacao--0246`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 29 (CSV)
- **Objetivo de negócio:** Portal, ponto pelo celular e avaliação de desempenho saem do impasse: hoje ninguém tem gestor nem conta vinculada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Conferido em 25/12 em produção: os 16 colaboradores ativos ou em férias estão com supervisor_id vazio e nenhum colaborador tem user_id. A função enviar_avaliacao_ao_gestor recusa os dois casos (gestor_nao_atribuido e gestor_sem_conta_ou_papel). A ficha mostra "Gestor direto: Não definido" (TrabalhoHierarquiaTab.tsx:384 e :516), e nenhum arquivo de src grava supervisor_id: não há tela para resolver. As 3 aprovações registradas saíram por uma exceção de homologação que já expirou.
- **Escopo, fazer:**
  1. Em Trabalho & Hierarquia, criar "Definir gestor" para quem pode editar colaborador: busca só na mesma empresa, impede a própria pessoa e ciclo na hierarquia, grava supervisor_id pelo colaboradorService com empresa_id.
  2. Em Colaboradores, permitir definir o mesmo gestor para vários selecionados.
  3. Mostrar ao lado do gestor se ele tem conta vinculada e papel de gestor; para admin, permitir vincular uma conta existente ao colaborador (user_id), com confirmação do nome e do e-mail e recusa de conta já vinculada; ⚠ confirmar se a RLS permite ou se precisa de função no servidor.
  4. Depois de trocar o gestor, reenviar as avaliações que estavam em sem_gestor chamando enviar_avaliacao_ao_gestor para cada ciclo aberto e invalidar as consultas de consolidação.
  5. Na fila de Feedbacks, transformar o aviso "colaborador sem gestor" em link para a ficha.
  6. Testes: definir, impedir ciclo, lote, conta já vinculada e reenvio.
  7. Depois do deploy, percorrer na empresa E2E o fluxo inteiro (RH envia, gestor devolve, RH corrige, gestor aprova) e a conclusão por avaliador designado sem gestor, registrando as linhas de feedbacks_360_aprovacoes_gestor.
  8. Na mesma tela, permitir escolher o local de trabalho cadastrado (local_trabalho_id), usado para conferir o raio da batida.
- **Escopo, NÃO fazer:** Não preencher gestor por script nem adivinhar vínculo: a escolha é do RH. Não criar conta de usuário nem conceder papel. Não renovar a exceção de homologação.
- **Arquivos e objetos:** `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx`; `src/services/colaboradorService.ts`; `src/services/avaliacaoService.ts`; `src/components/avaliacao/FeedbackDetalheDialog.tsx`; public.colaboradores (supervisor_id, user_id); `public.enviar_avaliacao_ao_gestor()`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep -rn "supervisor_id" src/components/colaborador-detalhes devolve uma gravação, não só leitura
  - [ ] Teste prova que A gestor de B e B gestor de A é recusado
  - [ ] Teste prova que conta já vinculada a outro colaborador é recusada
  - [ ] Na empresa E2E, definir gestor com conta e papel leva a consolidação de sem_gestor para aguardando_gestor (SELECT status)
  - [ ] SELECT count(*) FROM colaboradores WHERE status='ativo' AND supervisor_id IS NULL registrado antes e uma semana depois da entrega
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: avaliacao--0194, avaliacao--0237, avaliacao--0246, avaliacao--0275, avaliacao--0276 → resolvido (E028)
- **Evidência a anexar:** Resumo dos testes, SELECT de status antes e depois, contagem de pessoas sem gestor.
- **Rollback:** git revert; vínculos gravados podem ser limpos na própria tela.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E029 — Fazer a batida online voltar a gravar: RPC registrar_batida_ponto usa colunas que não existem no banco

- **Rastreio:** `VA-01`, `ponto-jorn-0479`, `ponto-jorn-0475`, `ponto-jorn-0515`, `ponto-jorn-0643`, `ponto-jorn-0226`, `ponto-jorn-0251`, `ponto-jorn-0252`, `ponto-jorn-0239`, `ponto-jorn-0018` e mais 6 (seção 7)
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 14 (CSV)
- **Objetivo de negócio:** Quem bate ponto pelo app ou quiosque passa a ter a batida realmente gravada, com a distância conferida no servidor.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Lido em produção em 25/12: a função registrar_batida_ponto insere em audit_sha256, audit_conformidade e metadata, e batidas_ponto não tem nenhuma das três (só device_metadata); a origem é 20261215180000_ponto_geofence_no_servidor.sql, que copiou o corpo de 20260924220000. Pela leitura, toda batida online falha com "column does not exist"; a tabela tem 1 linha, vinda do relógio. O geofence no servidor (VA-01) já está escrito nessa função, então só passa a valer com este conserto. Na tela, src/pages/PontoPage.tsx:363 ainda usa 500 m fixos, enquanto a configuração da empresa é 200 m.
- **Escopo, fazer:**
  1. Criar migration com CREATE OR REPLACE de registrar_batida_ponto mantendo assinatura, permissões e geofence: tirar audit_sha256/audit_conformidade, gravar p_metadata em device_metadata, a distância em distancia_local_metros e não repassar p_hash_integridade (o gatilho enforce_batida_ponto_hash gera o selo).
  2. Escrever o .verify.sql com 1 caso positivo e 4 negativos (sem login, papel errado, outra empresa, ID arbitrário), com ROLLBACK.
  3. PontoPage.tsx: trocar o raio fixo e o estado geoStatus pelo dentro_raio que a RPC devolve; na busca de "me-colaborador-ponto" (linha 135) filtrar também pela empresa ativa.
  4. pontoService.ts: registrar no loggerService o erro da RPC e exigir empresa_id em buscarRegistroHoje/buscarRegistrosSemana e batidasPontoService.listar; pontoMonitorService.ts: arredondar latitude/longitude para 3 casas.
  5. Acrescentar em e2e/mobile/ponto.spec.ts um teste que concede localização, clica em Entrada e confere o retorno.
  6. Fazer uma batida real de teste em produção, combinada com o RH, e conferir a linha gravada.
- **Escopo, NÃO fazer:** Não criar as colunas antigas só para a função passar; não bloquear batida fora do raio (continua como aviso); não mexer nos gatilhos do relógio.
- **Arquivos e objetos:** `public.registrar_batida_ponto`; `public.batidas_ponto`; `supabase/migrations/20261215180000_ponto_geofence_no_servidor.sql`; `src/pages/PontoPage.tsx`; `src/services/pontoService.ts`; `src/services/batidasPontoService.ts`; `src/services/pontoMonitorService.ts`; `e2e/mobile/ponto.spec.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration da RPC
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT pg_get_functiondef('public.registrar_batida_ponto'::regproc) ~ 'audit_sha256|audit_conformidade' retorna false em produção
  - [ ] O .verify.sql passa no canonical-migrations.yml com 1 caso positivo e 4 negativos
  - [ ] Depois da batida de teste, SELECT count(*) FROM batidas_ponto WHERE origem='web' AND created_at::date=current_date retorna 1 ou mais
  - [ ] grep -n 'dist <= 500' src/pages/PontoPage.tsx não devolve nada
  - [ ] e2e/mobile/ponto.spec.ts passa no CI com o clique em Entrada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 16 IDs de E029 na seção 7 → resolvido (E029)
- **Evidência a anexar:** Run do canonical-migrations.yml, resultado das consultas e a linha da batida de teste (sem nome nem coordenada).
- **Rollback:** Reaplicar a versão anterior da função por nova migration; no front, reverter a PR.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E030 — Ajuste de ponto: aprovar de verdade e dar ao colaborador a tela para pedir correção

- **Rastreio:** `ponto-jorn-0641`, `ponto-jorn-0528`, `ponto-jorn-0314`, `ponto-jorn-0467`, `ponto-jorn-0382`, `ponto-jorn-0472`, `ponto-jorn-0267`
- **Onda · ordem:** 1 · depois de E004, E005, E028, E029 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 13 (CSV)
- **Objetivo de negócio:** O pedido de correção de batida passa a existir na tela e, quando aprovado, a batida corrigida entra no ponto.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O front já grava aprovada/rejeitada (src/components/ponto/decisaoAjuste.ts:40), mas o banco não acompanhou. Lido em produção: a policy de UPDATE do gestor só aceita aprovado/recusado/revisao/encaminhado, valores que o CHECK proíbe; a de INSERT do colaborador exige rascunho/enviado, também proibidos; e processar_ajuste_aprovado exige status "aprovado" e insere numa coluna "ajustada", que não existe (a coluna é ajustado), sem preencher ordem. Há 3 pedidos parados em em_analise. criarSolicitacao (src/hooks/usePontoMelhorado.ts:60) não tem nenhuma tela que a chame e envia o status inválido "enviado".
- **Escopo, fazer:**
  1. Migration: recriar as policies com pendente (INSERT/UPDATE do próprio dono) e aprovada/rejeitada/em_analise (gestor/RH, limitado às empresas do usuário).
  2. Mesma migration: corrigir processar_ajuste_aprovado (status aprovada, coluna ajustado, próxima ordem com a trava já usada em registrar_batida_ponto, recusa se já processado) e a condição do gatilho tr_gerar_conformidade_ponto.
  3. Mesma migration: ligar registrar_auditoria_ponto também em UPDATE de batidas_ponto, para ficar o antes e o depois.
  4. usePontoMelhorado.ts: gravar pendente no lugar de enviado e tirar do payload os campos de conformidade fixos (geofencing: true, portaria_671_conformidade: true).
  5. Criar o diálogo "Pedir correção de ponto" (dia, tipo, hora certa, motivo) em src/components/ponto e abri-lo em PontoPage, usando criarSolicitacao.
  6. Decidir com o RH os 3 pedidos parados pela própria tela, sem UPDATE manual.
- **Escopo, NÃO fazer:** Não criar aprovação por níveis nem prazo (tabela ponto_regras_aprovacao fica como está); não usar as tabelas ponto_ajustes e ajustes_ponto; não apagar batida original.
- **Arquivos e objetos:** public.solicitacoes_ajuste_ponto (policies); `public.processar_ajuste_aprovado`; `public.registrar_auditoria_ponto`; `src/hooks/usePontoMelhorado.ts`; `src/components/ponto/decisaoAjuste.ts`; `src/components/ponto/PontoAdjustmentRequests.tsx`; `src/pages/PontoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar policies e função
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM pg_policies WHERE tablename='solicitacoes_ajuste_ponto' AND with_check ~ 'recusado|enviado' retorna 0
  - [ ] O .verify.sql prova, com ROLLBACK: gestor aprova e nasce 1 batida com ajustado=true; outra empresa é recusada; segunda aprovação não duplica
  - [ ] Um pedido criado pela tela aparece com status pendente e, ao aprovar, gera 1 linha em batidas_ponto e 1 em ponto_auditoria
  - [ ] vitest do novo diálogo e de usePontoMelhorado passa no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E030 na seção 7 → resolvido (E030)
- **Evidência a anexar:** Run do canonical-migrations.yml, saída do .verify.sql e contagem antes/depois das duas tabelas.
- **Rollback:** Migration de volta com as policies e a função anteriores; reverter a PR do front.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E031 — Faltas: registrar falta volta a funcionar com tipos aceitos pelo banco e edição dos dados

- **Rastreio:** `ponto-jorn-0575`, `ponto-jorn-0556`, `ponto-jorn-0452`, `ponto-jorn-0118`, `ponto-jorn-0110`, `ponto-jorn-0111`, `ferias-afa-0146`, `outros-0321`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 32 (CSV)
- **Objetivo de negócio:** O RH consegue lançar, corrigir e classificar faltas; hoje o tipo padrão da tela é recusado pelo banco.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/FaltasPage.tsx:26-44 oferece 17 tipos e o padrão é "injustificada" (linha 73), mas o CHECK chk_faltas_tipo do banco só aceita falta_injustificada, falta_justificada, atestado_medico, licenca, ausencia_parcial, atraso, saida_antecipada, luto, casamento, doacao_sangue, servico_militar, doenca_familiar, maternidade, paternidade e outros. A tabela faltas tem 0 linhas em produção. Os status já foram corrigidos (pendente, justificada, rejeitada). Os dados de uma falta lançada não podem ser editados, e não há teste da tela.
- **Escopo, fazer:**
  1. Criar src/constants/tiposFalta.ts com os 15 valores do CHECK e rótulos em português, inclusive atraso e saída antecipada, e usá-la no formulário, na lista e nos contadores.
  2. Trocar o tipo padrão para falta_injustificada e corrigir os contadores e o botão de desconto, que comparam com "injustificada" e "justificada" (linhas 187-188, 437 e 474).
  3. Criar src/schemas/falta.ts (zod): colaborador, data, data final maior ou igual, tipo da constante, horas obrigatórias em atraso e saída antecipada; validar em faltasService.criar e atualizar.
  4. Acrescentar a ação Editar na lista, reaproveitando o mesmo diálogo com faltasService.atualizar.
  5. Usar useCriarFalta/useAtualizarFalta na página ou remover os hooks duplicados de useNovasTabelas.ts:72.
  6. Criar src/pages/__tests__/FaltasPage.test.tsx cobrindo criar, editar, aprovar, rejeitar e aplicar desconto.
- **Escopo, NÃO fazer:** Não alterar o CHECK do banco; não calcular desconto na folha aqui (é da área folha); não importar atestado por esta tela.
- **Arquivos e objetos:** `src/pages/FaltasPage.tsx`; `src/services/faltasService.ts`; `src/hooks/useNovasTabelas.ts`; src/constants/tiposFalta.ts (novo); src/schemas/falta.ts (novo); src/pages/__tests__/FaltasPage.test.tsx (novo); public.faltas (chk_faltas_tipo)
- **Checklist de conclusão:**
  - [ ] Teste compara a lista de src/constants/tiposFalta.ts com os 15 valores de chk_faltas_tipo e passa
  - [ ] grep -nE "tipo(:| ===) 'injustificada'" src/pages/FaltasPage.tsx não devolve nada
  - [ ] Falta de teste criada em produção com o tipo padrão devolve sucesso e aparece em SELECT count(*) FROM faltas; depois é excluída pela tela
  - [ ] src/pages/__tests__/FaltasPage.test.tsx passa no CI com 5 casos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E031 na seção 7 → resolvido (E031)
- **Evidência a anexar:** Saída do vitest e o resultado da consulta com a falta de teste (sem nome).
- **Rollback:** Reverter a PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E032 — Atestados: abrir o arquivo anexado, apagar de verdade do cofre e registrar a validação do RH

- **Rastreio:** `ferias-afa-0370`, `ferias-afa-0135`, `ferias-afa-0197`, `ferias-afa-0145`
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 15 (CSV)
- **Objetivo de negócio:** O RH volta a conseguir ver o atestado que recebeu, e o documento de saúde não fica guardado depois de excluído.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Desde o #962 o sistema guarda só o caminho do arquivo (src/services/afastamentoService.ts:157), mas o botão Abrir ainda usa esse caminho como endereço (AfastamentoDocumentManager.tsx:213), então o documento não abre. A exclusão (excluirDocumento, afastamentoService.ts:209) apaga só a linha da tabela; o arquivo fica no cofre, porque o bucket afastamentos não tem permissão de DELETE em storage. As colunas validado/validado_em/validado_por e o gatilho já existem em produção (20261209120000). documentos_afastamento tem 0 linhas hoje, bom momento para corrigir.
- **Escopo, fazer:**
  1. AfastamentoDocumentManager: ao clicar em Abrir, gerar createSignedUrl(caminho, 300) no bucket afastamentos e abrir em nova aba; para registro antigo com endereço completo, extrair o caminho antes.
  2. Migration: policy de DELETE em storage.objects para o bucket afastamentos, só para quem gere RH da empresa dona da pasta.
  3. excluirDocumento: apagar o arquivo e depois a linha; se o arquivo falhar, não apagar a linha e avisar.
  4. Mostrar no gerenciador o selo Validado/Pendente e o botão Validar para RH, usando afastamentoService.validarDocumento (linha 178).
  5. Registrar a abertura em log de acesso a dado sensível com o mesmo helper registrarAcessoPII usado no ponto.
  6. Criar src/pages/__tests__/AfastamentosPage.test.tsx com lista, filtro e criação, e testes do gerenciador (abrir, excluir, validar).
- **Escopo, NÃO fazer:** Não voltar a guardar link assinado de longa duração; não tornar o bucket público; não mostrar CID na lista de documentos.
- **Arquivos e objetos:** `src/components/afastamentos/AfastamentoDocumentManager.tsx`; `src/services/afastamentoService.ts`; storage.objects (bucket afastamentos); `public.documentos_afastamento`; src/pages/__tests__/AfastamentosPage.test.tsx (novo)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a policy de storage
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND cmd='DELETE' AND qual LIKE '%afastamentos%' retorna 1
  - [ ] PDF de teste enviado pela tela abre em nova aba com status 200, e o mesmo link responde erro após 5 minutos
  - [ ] Após excluir o PDF de teste, SELECT count(*) FROM storage.objects WHERE bucket_id='afastamentos' volta ao número anterior
  - [ ] Clicar em Validar preenche validado_em e validado_por na linha de teste
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: ferias-afa-0135, ferias-afa-0145, ferias-afa-0197, ferias-afa-0370 → resolvido (E032)
- **Evidência a anexar:** Run da migration, status do link antes e depois de expirar e contagem do bucket.
- **Rollback:** Remover a policy por nova migration e reverter a PR.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E033 — Guias: retirar o código de barras inventado e aceitar só o código oficial do portal

- **Rastreio:** `esocial-fi-0213`, `esocial-fi-0214`, `esocial-fi-0216`, `esocial-fi-0610`
- **Onda · ordem:** 1 · depois de E003, E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 18 (CSV)
- **Objetivo de negócio:** Evitar que o RH tente pagar uma guia com código que nenhum banco ou órgão reconhece.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D14
- **Contexto mínimo:** gerar-guias/arrecadacao.ts monta 44 dígitos com órgão "0000" e campo livre calculado por hash local; nenhum órgão emitiu esse número. A edge grava isso em codigo_barras (gerar-guias/index.ts, insert em guias_inss/guias_fgts) e GuiasTable.tsx:90 mostra como forma de pagamento, enquanto o aviso da própria tela diz "sem código de barras". A auditoria pedia guia pagável; a solução adotada em 11/12 (etapa 091 do QA) criou uma aparência de guia pagável. As tabelas de guia têm 0 linhas, então não há dado a corrigir.
- **Escopo, fazer:**
  1. Parar de chamar gerarArrecadacao em gerar-guias/index.ts e gravar codigo_barras nulo; remover arrecadacao.ts e arrecadacao.test.ts.
  2. Manter em GuiasTable o texto "Sem código de barras — não pagável" (etapa 090) para guia sem código.
  3. Criar na linha da guia a ação "Informar guia oficial": o RH cola a linha digitável emitida no portal; validar tamanho (44, 47 ou 48 dígitos) e gravar em codigo_barras.
  4. Mostrar o código só quando informado pelo usuário e registrar em docs/agentes/decisoes-e-gaps.md que a etapa 091 foi revertida e por quê.
- **Escopo, NÃO fazer:** Não gerar DV, PIX, PDF ou protocolo próprio; não integrar com órgão nem banco; não mudar o cálculo do valor (etapa E065).
- **Arquivos e objetos:** `supabase/functions/gerar-guias/index.ts`; `supabase/functions/gerar-guias/arrecadacao.ts`; `supabase/functions/gerar-guias/arrecadacao.test.ts`; `src/components/obrigacoes/GuiasTable.tsx`; `src/pages/ObrigacoesFiscaisPage.tsx`; `docs/agentes/decisoes-e-gaps.md`
- **Checklist de conclusão:**
  - [ ] `grep -rn "gerarArrecadacao" supabase/functions` retorna 0 linhas
  - [ ] `deno test --allow-env --allow-read --allow-net supabase/functions/gerar-guias` termina com 0 failed
  - [ ] Teste de GuiasTable prova: guia sem código mostra "não pagável"; com código informado mostra o número digitado
  - [ ] Teste prova que linha com 43 dígitos é recusada e nada é gravado
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: esocial-fi-0213, esocial-fi-0214, esocial-fi-0216, esocial-fi-0610 → resolvido (E033)
- **Evidência a anexar:** Saída dos testes, print da aba FGTS antes/depois e run do deploy da edge.
- **Rollback:** Reverter a PR e republicar a versão anterior da edge pelo canonical-edge-functions.yml.
- **Se travar:** Sem resposta à D14: Executar (A); nada é apagado, pois as tabelas de guia estão vazias. Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E034 — Rescisão: destravar o caminho homologar → assinar → pagar, que hoje não chega ao fim

- **Rastreio:** `rescisao-d-0001`, `rescisao-d-0003`, `rescisao-d-0088`, `rescisao-d-0133`, `rescisao-d-0134`, `rescisao-d-0205`, `rescisao-d-0283`, `rescisao-d-0314`, `rescisao-d-0333`, `rescisao-d-0337` e mais 12 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 30 (CSV)
- **Objetivo de negócio:** Permitir concluir uma rescisão no sistema; hoje nenhuma chega a "pago" e o colaborador fica ativo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D13
- **Contexto mínimo:** Os botões de assinatura e pagamento já existem, mas são inalcançáveis. A quarta conferência ("colaborador") tem o botão desabilitado (DesligamentoDetailSheet.tsx:881), então o status nunca vira "homologado". O bloco de assinatura só aparece depois de homologado (linha 892), mas a função assinar_desligamento só aceita status "calculado" ou "em_homologacao" (migration 20260719000000). Os dois lados se bloqueiam. Banco, edge pagar-desligamento e testes do service estão prontos.
- **Escopo, fazer:**
  1. Mostrar AssinaturaRescisao quando o status for calculado ou em_homologacao (não depois de homologado).
  2. Fazer a conferência "colaborador" ser aprovada quando a assinatura do colaborador estiver registrada: habilitar o botão nesse caso e explicar na tela quando faltar.
  3. Exigir as duas assinaturas antes da última aprovação, para não homologar um registro que não poderá mais ser assinado.
  4. Manter "Registrar pagamento" para homologado com as duas assinaturas; trocar o campo livre de link por envio do comprovante a um bucket privado existente (⚠ confirmar qual), gravando o caminho.
  5. Acrescentar a ação "Cancelar desligamento" (status cancelado) nas fases em que o gatilho do banco permite.
  6. Escrever teste do percurso inteiro com service simulado respeitando as regras da função do banco.
- **Escopo, NÃO fazer:** Não alterar a função assinar_desligamento nem pagar_desligamento (etapa E035); não aprovar "colaborador" sem evidência de assinatura; não executar pagamento real em produção para testar.
- **Arquivos e objetos:** `src/components/desligamentos/DesligamentoDetailSheet.tsx`; `src/components/desligamentos/AssinaturaRescisao.tsx`; `src/services/rescisaoService.ts`; `src/components/__tests__/DesligamentoDetailSheet.test.tsx`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste: com status em_homologacao os dois botões de assinatura aparecem; com homologado não aparecem
  - [ ] Teste: sem assinatura do colaborador a última conferência fica bloqueada com motivo visível; com assinatura, homologar é chamado e o status vira homologado
  - [ ] Teste do percurso calculado → assinaturas → 4 conferências → pagar-rescisao chama processarPagamento uma vez
  - [ ] `npx vitest run src/components/desligamentos src/components/__tests__/DesligamentoDetailSheet.test.tsx src/services/__tests__/rescisaoService.test.ts` com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 22 IDs de E034 na seção 7 → resolvido (E034)
- **Evidência a anexar:** Saída dos testes e vídeo ou prints do percurso em ambiente de teste.
- **Rollback:** Reverter a PR; nenhum dado é migrado.
- **Se travar:** Sem resposta à D13: Destravar o fluxo (etapa E034) e exigir o anexo como em (A) na etapa E035. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E035 — Rescisão: travas no banco para assinatura, processo duplicado e registro já pago

- **Rastreio:** `VA-15`, `rescisao-d-0139`, `rescisao-d-0163`, `rescisao-d-0310`, `rescisao-d-0311`, `banco-migr-0698`, `banco-migr-0751`, `banco-migr-1353`
- **Onda · ordem:** 1 · depois de E003, E004, E005, E034 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 14 (CSV)
- **Objetivo de negócio:** Impedir dois processos para a mesma pessoa, assinatura em nome de outro e alteração depois de pago.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D13
- **Contexto mínimo:** Ver IDs. Não há índice único em desligamentos por colaborador com processo aberto, e tanto o diálogo novo (NovoDesligamentoDialog.tsx) quanto a calculadora (CalculadoraRescisaoPage.tsx:422) inserem sem checar. A função assinar_desligamento (migration 20260719000000) decide só pelo papel de administrador, e a parte "colaborador" sai do login de quem clicou. O gatilho impedir_alteracao_desligamento_homologado não protege data_pagamento, comprovante_pagamento_url nem checklist_pagamento.
- **Escopo, fazer:**
  1. Migration canônica com sidecar: índice único parcial (colaborador_id) para status fora de pago, concluido, finalizado, cancelado e rejeitado; antes, consultar se há duplicidade nas 2 linhas atuais.
  2. Recriar assinar_desligamento exigindo pode_gerir_rh da empresa do desligamento e registrando quem assinou; para a parte "colaborador", aplicar a opção decidida em D13 (termo assinado anexado ou assinatura no login da própria pessoa).
  3. Incluir data_pagamento, comprovante_pagamento_url e checklist_pagamento na lista imutável quando o status anterior for pago.
  4. No service criar() e na calculadora, checar processo aberto e tratar o erro 23505 com mensagem clara; esconder na lista quem já tem processo.
  5. Testar em Postgres descartável os casos negativos: outra empresa, assinatura repetida, pagamento antes da homologação, alteração depois de pago.
  6. Gravar rescisão e verbas na mesma transação, por RPC (banco-migr-0698).
- **Escopo, NÃO fazer:** Não apagar nem fundir desligamentos existentes; não mudar a sequência de status do gatilho; não criar fluxo de token por e-mail sem decisão.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; `public.assinar_desligamento`; `public.impedir_alteracao_desligamento_homologado`; `src/services/desligamentoService.ts`; `src/components/desligamentos/NovoDesligamentoDialog.tsx`; `src/pages/CalculadoraRescisaoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Segundo INSERT de desligamento aberto para o mesmo colaborador falha com 23505 no banco de teste
  - [ ] assinar_desligamento por gestor de outra empresa falha com 42501
  - [ ] UPDATE de data_pagamento em linha paga falha com check_violation
  - [ ] pagar_desligamento sobre linha homologada continua funcionando no mesmo banco de teste
  - [ ] Sidecar .verify.sql devolve só "ok"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E035 na seção 7 → resolvido (E035)
- **Evidência a anexar:** Log dos casos positivos e negativos e run de validate/apply/verify.
- **Rollback:** Nova migration removendo o índice e recriando as duas funções com o corpo anterior.
- **Se travar:** Sem resposta à D13: Destravar o fluxo (etapa E034) e exigir o anexo como em (A) na etapa E035. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E036 — Fazer a trava de versão recusar gravação antiga em folha, colaborador e cargo

- **Rastreio:** `AUD-6-5`, `banco-migr-0148`, `banco-migr-0163`, `banco-migr-1354`, `banco-migr-1355`
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E010, E011, E023, E031, E034, E043, E044, E045 e mais 1 (CSV)
- **Objetivo de negócio:** Impedir que duas pessoas editando a mesma folha ou o mesmo cadastro apaguem, sem aviso, o que a outra gravou.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em folhas_pagamento o gatilho tr_increment_version_folhas (NEW.version = OLD.version + 1) dispara antes de trg_folha_optimistic_lock por ordem alfabética; a trava aceita OLD.version + 1, então nunca recusa ninguém (corpos lidos em produção em 25/12). No front, src/services/baseService.ts:164-168 lê a versão atual do banco e filtra por ela, em vez de usar a versão que o usuário abriu; colaboradorService.ts:32 e cargoService.ts:10 usam essa trava. A edge fechar-folha (index.ts:127-186) já compara a versão do cliente e não precisa mudar de contrato.
- **Escopo, fazer:**
  1. Migration com sidecar: remover só o gatilho tr_increment_version_folhas; fn_folha_optimistic_lock já soma 1 e continua aceitando OLD.version + 1, que é o que fechar-folha grava.
  2. Em baseService.atualizar, aceitar a versão esperada (campo version do payload), usar .eq("version", esperada) e retirar version do que é gravado; sem versão informada, lançar erro em vez de ler a atual.
  3. Passar a versão lida nos formulários de colaborador e de cargo; em conflito, mostrar "Este registro foi alterado por outra pessoa. Recarregue para continuar" e manter o que foi digitado.
  4. Teste em Postgres descartável (scripts/tests/) com dois gravadores: o primeiro confirma e soma 1 uma única vez; o segundo recebe erro 40001.
  5. Listar no corpo da PR as gravações com e sem trava (só as tabelas que têm version: cargos, colaboradores, folhas_pagamento, registros_ponto).
- **Escopo, NÃO fazer:** Não criar coluna version em outras tabelas, não criar tela de mesclagem e não mexer nos gatilhos de cargos, colaboradores e registros_ponto.
- **Arquivos e objetos:** supabase/migrations/<nova>_folha_trava_versao.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); `src/services/baseService.ts`; `src/services/colaboradorService.ts`; `src/services/cargoService.ts`; scripts/tests/migrations-p0-folha-optimistic-lock.sh (novo); supabase/functions/fechar-folha/index.ts (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration de folhas_pagamento
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL: select count(*) from pg_trigger where tgname='tr_increment_version_folhas' retorna 0
  - [ ] Script novo em scripts/tests sai com código 0 e imprime incremento de exatamente 1 e o erro 40001 no segundo gravador
  - [ ] vitest de baseService: caso 'versão antiga' rejeita e caso 'versão atual' grava (saída com 0 falhas)
  - [ ] Teste das edges fechar-folha e reabrir-folha com 0 falhas (deno test)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: AUD-6-5, banco-migr-0148, banco-migr-0163, banco-migr-1354, banco-migr-1355 → resolvido (E036)
- **Evidência a anexar:** Saída do script de concorrência, resultado do sidecar e run do CI.
- **Rollback:** Recriar tr_increment_version_folhas (definição copiada no cabeçalho da migration) e reverter o PR do front.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E037 — Proteger o histórico trabalhista na exclusão e liberar o mesmo CPF em outra empresa

- **Rastreio:** `AUD-6-9`, `AUD-6-8`, `QA-153`, `banco-migr-0749`, `banco-migr-1350`
- **Onda · ordem:** 1 · depois de E003, E004, E005 · paralelizável com E006, E007, E010, E011, E017, E019, E020, E021 e mais 13 (CSV)
- **Objetivo de negócio:** Excluir um cadastro deixa de apagar ponto, férias, holerites e rescisão; a mesma pessoa pode ter vínculo nas duas empresas.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D10
- **Contexto mínimo:** Em 25/12, 79 chaves estrangeiras apontam para colaboradores com ON DELETE CASCADE (entre elas registros_ponto, ferias, holerites, afastamentos, desligamentos, historico_salarial, folha_auditoria, trct e grrf) e a policy colaboradores_rh_manage permite DELETE ao RH. CPF e matrícula são únicos no sistema inteiro (colaboradores_cpf_key, colaboradores_matricula_key, ux_colaboradores_cpf_hash); as versões por empresa já existem (20260924180000), só falta a fase de retirada. Faltam ainda FKs em exames_agendamentos, feedbacks_360_* e departamentos.gestor_id; a contagem de hoje deu 0 órfãos em exames_agendamentos.colaborador_id, departamentos.gestor_id e feedbacks_360_consolidacoes.colaborador_id.
- **Escopo, fazer:**
  1. Classificar as 79 FKs em três grupos na PR: histórico legal (vira RESTRICT), dado pessoal acessório (fica CASCADE, com motivo) e tabela que sai na E113 (não tocar).
  2. Migration 1: recriar as FKs do primeiro grupo com ON DELETE RESTRICT usando NOT VALID + VALIDATE na mesma versão; explicitar a ação nas 20 FKs para colaboradores que hoje estão sem ação declarada.
  3. Migration 2: criar as FKs faltantes de exames_agendamentos (colaborador_id, aso_id, empresa_id), feedbacks_360_consolidacoes, feedbacks_360_aprovacoes_gestor, feedbacks_360_validacoes_potencial, departamentos.gestor_id e workflows_execucoes.solicitante_id, com contagem de órfãos que aborta se achar algum.
  4. Migration 3 (só se D10 = A): remover colaboradores_cpf_key e colaboradores_matricula_key e trocar ux_colaboradores_cpf_hash por índice único em (empresa_id, cpf_hash).
  5. Tratar o erro 23503 na exclusão com a mensagem "Este colaborador tem histórico. Use o desligamento."
  6. Teste em scripts/tests: DELETE de colaborador com holerite falha, sem histórico funciona e grava audit_log; escrever a regra de cada grupo de FK em docs/agentes/banco.md.
- **Escopo, NÃO fazer:** Não apagar nem mover linha; não mexer na anonimização LGPD (anonimizar_dados_pessoais) nem nas FKs que não apontam para colaboradores, salvo as listadas.
- **Arquivos e objetos:** supabase/migrations/<nova>_fk_historico_trabalhista_restrict.sql + .verify.sql; supabase/migrations/<nova>_fk_faltantes_filhas.sql + .verify.sql; supabase/migrations/<nova>_colaboradores_cpf_por_empresa.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); `src/services/colaboradorService.ts`; `docs/agentes/banco.md`; ⚠ confirmar: tela que chama a exclusão de colaborador
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as migrations de chaves
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] SQL: FKs para colaboradores com confdeltype='c' caem de 79 para o número aprovado na PR (valor escrito no sidecar)
  - [ ] SQL: registros_ponto, ferias, holerites, historico_salarial, desligamentos, afastamentos, folha_auditoria, trct e grrf aparecem com confdeltype = r
  - [ ] SQL: pg_constraint sem colaboradores_cpf_key e colaboradores_matricula_key, e pg_indexes com colaboradores_empresa_cpf_key (se D10 = A)
  - [ ] Script de teste: exclusão com holerite devolve erro 23503 e sem histórico devolve DELETE 1
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: AUD-6-8, AUD-6-9, QA-153, banco-migr-0749, banco-migr-1350 → resolvido (E037)
- **Evidência a anexar:** Tabela das FKs antes e depois, saída dos sidecars e do script de teste.
- **Rollback:** Migration compensadora que recria as FKs com a ação anterior (lista salva em supabase/rollback/). A unicidade global só volta se não houver CPF repetido.
- **Se travar:** Sem resposta à D10: Executar só a parte de impedir a exclusão (B) e deixar o CPF por empresa pronto em PR separada. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E038 — Impedir gravação em dobro quando o gateway de dados repete uma escrita após falha

- **Rastreio:** `edge-funct-0470`, `edge-funct-0518`, `edge-funct-0337`, `edge-funct-0158`, `edge-funct-0398`
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** Um cadastro ou pagamento salvo não é gravado duas vezes quando a resposta do servidor se perde.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O navegador repete a chamada até 3 vezes em erro 5xx ou 429 e manda a mesma Idempotency-Key em todas (src/integrations/supabase/client.ts, fetchWithRetry). O gateway external-db-bridge não lê esse cabeçalho: não há nenhuma ocorrência de idempotência em external-db-bridge/index.ts. Se o banco gravou e a resposta falhou, a repetição grava outra linha. O auxiliar _shared/idempotency.ts já funciona em 12 funções e a tabela idempotency_keys existe (0 linhas hoje).
- **Escopo, fazer:**
  1. No external-db-bridge, chamar beginIdempotency de _shared/idempotency.ts para insert, upsert, update e delete quando vier Idempotency-Key, depois de JWT, CSRF, limite por minuto e escopo de empresa, e antes de gravar.
  2. Concluir a chave com a resposta gravada; na repetição, devolver a mesma resposta sem tocar na tabela; com mesma chave e corpo diferente, responder 409.
  3. Usar endpoint próprio por ação e tabela na chave e incluir empresa e usuário, para não haver colisão entre empresas.
  4. Se a tabela de chaves estiver fora do ar, recusar a escrita com 503 em vez de gravar sem proteção.
  5. Remover de _shared/idempotency.ts a busca pelo formato antigo de chave (linhas 114-166), cujo prazo de 24 h já venceu.
  6. Escrever no topo de _shared/idempotency.ts a lista das funções que usam a proteção (hoje 12) e a ação esperada do cliente em 409.
  7. Teste Deno do handler com cliente simulado: 1ª chamada grava, 2ª com a mesma chave devolve a resposta guardada.
- **Escopo, NÃO fazer:** Não mudar CSRF, limites, listas de tabelas/RPC nem o número de tentativas do navegador. Não aplicar a leituras nem a RPC nesta etapa.
- **Arquivos e objetos:** `supabase/functions/external-db-bridge/index.ts`; `supabase/functions/_shared/idempotency.ts`; `supabase/functions/_shared/idempotency.test.ts`; src/integrations/supabase/client.ts (só leitura); tabela idempotency_keys; ⚠ confirmar: arquivo novo supabase/functions/external-db-bridge/idempotencia.test.ts
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança no gateway external-db-bridge (regra 8)
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] `deno test supabase/functions/external-db-bridge/` termina com 0 falhas e inclui o caso "mesma chave não grava de novo"
  - [ ] Teste mostra 1 única chamada de insert no cliente simulado para 2 requisições com a mesma chave
  - [ ] Teste com mesma chave e corpo diferente recebe status 409
  - [ ] `grep -c legacyKeyHash supabase/functions/_shared/idempotency.ts` devolve 0
  - [ ] Após o deploy, `SELECT count(*) FROM idempotency_keys WHERE endpoint LIKE 'external-db-bridge%'` é maior que 0 depois de uma gravação real
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: edge-funct-0158, edge-funct-0337, edge-funct-0398, edge-funct-0470, edge-funct-0518 → resolvido (E038)
- **Evidência a anexar:** Saída do deno test, corpo da resposta 409, contagem da tabela idempotency_keys antes e depois.
- **Rollback:** Reverter a PR e republicar a versão anterior do external-db-bridge por canonical-edge-functions.yml; as linhas de idempotency_keys expiram sozinhas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E039 — Fechar o escopo de dados das funções de exportação, métricas, alertas e backup

- **Rastreio:** `edge-funct-0102`, `edge-funct-0101`, `edge-funct-0090`, `edge-funct-0129`, `edge-funct-0104`, `infra-ci-d-0416`, `infra-ci-d-0417`, `seguranca--0760`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E008, E009, E010, E011, E012, E013, E014, E015 e mais 19 (CSV)
- **Objetivo de negócio:** Cada pessoa só recebe dados da empresa em que atua, e o link do backup deixa de valer um dia inteiro.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Quatro funções ainda têm escopo ou prazo mais largo que o necessário; ver IDs edge-funct-0102, 0101, 0090, 0129 e 0104 na auditoria publicada. Conferido em 25/12 em exportacao/index.ts (bloco após BodySchema), metricas/index.ts:235, alertas-dp/index.ts:246-263 e backup-automatico/index.ts:363. O teto de bytes por execução do backup já existe (backup-automatico/index.ts:206-209); falta o prazo do link.
- **Escopo, fazer:**
  1. exportacao: exigir empresaId para todos os papéis e sempre filtrar por empresa_id nas duas ações; ajustar a mensagem de erro para 400 EMPRESA_REQUIRED.
  2. metricas: devolver os números de metricas_processamento só a administrador geral; para os demais, omitir o bloco e indicar "indisponível para o seu perfil". A tabela não tem coluna de empresa.
  3. alertas-dp: incluir o bloco de anomalias de login só quando quem chama é administrador geral.
  4. backup-automatico: reduzir o prazo do link assinado de 24 h para 5 min e corrigir o comentário da linha.
  5. Um teste Deno por função: usuário de outra empresa, RH da empresa e administrador.
- **Escopo, NÃO fazer:** Não criar coluna nem política no banco. Não alterar o conteúdo do backup nem a auditoria bloqueante da exportação. Não detalhar o cenário de uso indevido na PR (repositório público): citar o ID.
- **Arquivos e objetos:** `supabase/functions/exportacao/index.ts`; `supabase/functions/metricas/index.ts`; `supabase/functions/alertas-dp/index.ts`; `supabase/functions/backup-automatico/index.ts`; `src/hooks/useExportacaoDados.ts`; `src/hooks/useSystemHealth.ts`; ⚠ confirmar: arquivos de teste novos em cada pasta
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] `deno test supabase/functions/exportacao/ supabase/functions/metricas/ supabase/functions/alertas-dp/ supabase/functions/backup-automatico/` termina com 0 falhas
  - [ ] Teste: exportacao sem empresaId responde 400 também para administrador
  - [ ] `grep -c "60 \* 60 \* 24" supabase/functions/backup-automatico/index.ts` devolve 0
  - [ ] Teste: metricas chamada por RH não administrador vem sem os dados de metricas_processamento
  - [ ] Teste: alertas-dp chamada por RH não administrador não traz o tipo de alerta de login
  - [ ] A exportação na tela LGPD continua baixando o CSV da empresa atual (status 200 registrado)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E039 na seção 7 → resolvido (E039)
- **Evidência a anexar:** Saída dos testes, status das chamadas em produção e versão publicada das quatro funções.
- **Rollback:** Reverter a PR e republicar as quatro funções por canonical-edge-functions.yml.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E040 — Conferir a cada publicação se as funções no ar batem com o repositório (versão, acesso e excedentes)

- **Rastreio:** `edge-funct-0455`, `edge-funct-0581`, `edge-funct-0395`, `edge-funct-0349`, `edge-funct-0446`, `edge-funct-0406`, `edge-funct-0299`, `edge-funct-0278`, `edge-funct-0282`, `edge-funct-0503` e mais 21 (seção 7)
- **Onda · ordem:** 1 · depois de E004, E005 · paralelizável com E006, E007, E008, E010, E011, E012, E013, E014 e mais 30 (CSV)
- **Objetivo de negócio:** O que está no ar passa a ser comprovadamente o que foi aprovado, sem configuração de acesso divergente.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A auditoria de 05/12 leu o ambiente e achou funções publicadas com configuração de acesso diferente do config.toml; ver IDs edge-funct-0395, 0455 e 0581. O workflow canonical-edge-functions.yml só confere se faltam nomes no ar (linhas 306-318): não compara verify_jwt, não acusa função excedente e publica sem --prune (linha 287). Depois disso houve muitas publicações (#1319 em diante), então o estado atual precisa ser lido antes de corrigir. Nesta análise a leitura remota foi negada por permissão.
- **Escopo, fazer:**
  1. Rodar supabase functions list no projeto canônico (só leitura) e montar tabela: nome, versão, data, verify_jwt no ar, verify_jwt esperado pelo config.toml, existe no repositório.
  2. Se houver divergência, republicar as funções afetadas pelo workflow_dispatch, uma leva por vez, e reler a lista. Se não houver, registrar a paridade e seguir.
  3. Acrescentar ao passo "Verificar inventário remoto" a comparação de verify_jwt por função e a lista de excedentes; divergência de verify_jwt reprova, excedente gera aviso com nome.
  4. Acrescentar ao smoke: preflight OPTIONS com a origem de produção (204), escrita sem JWT (401) e RPC fora da lista (403) no external-db-bridge.
  5. Acrescentar deno lint das funções alteradas antes do deploy.
  6. Colocar a comparação num script com teste positivo e negativo usando JSON de exemplo.
  7. Guardar a tabela de paridade como artefato do run.
- **Escopo, NÃO fazer:** Não usar --prune. Não apagar função nesta etapa (isso é da E117). Não mudar verify_jwt no config.toml para fazer o teste passar. Não publicar a lista de divergências na PR: citar os IDs.
- **Arquivos e objetos:** `.github/workflows/canonical-edge-functions.yml`; `supabase/config.toml`; `scripts/audit-security-config.mjs`; ⚠ confirmar: novo scripts/audit-edge-paridade.mjs e scripts/tests/audit-edge-paridade.test.mjs
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança do workflow e a republicação
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] `node --test scripts/tests/audit-edge-paridade.test.mjs` passa com um caso igual e um caso divergente
  - [ ] Run do canonical-edge-functions.yml na main termina verde e imprime "divergentes=0"
  - [ ] O log do smoke mostra 204 no OPTIONS, 401 na escrita sem JWT e 403 na RPC fora da lista
  - [ ] O artefato do run traz uma linha por função com verify_jwt esperado e no ar
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 31 IDs de E040 na seção 7 → resolvido (E040)
- **Evidência a anexar:** Link do run, artefato de paridade e id da execução que republicou as funções.
- **Rollback:** Reverter a PR do workflow; republicar versão anterior de função específica por workflow_dispatch.
- **Se travar:** Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E041 — Anonimização LGPD segura no banco: guarda de status, autorização, cobertura e teste real

- **Rastreio:** `seguranca--0846`, `seguranca--0847`, `seguranca--0378`, `seguranca--1345`, `seguranca--0825`, `seguranca--0567`, `seguranca--0727`, `seguranca--0736`, `seguranca--0350`, `seguranca--0954` e mais 5 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E004, E005 · paralelizável com E006, E007, E009, E010, E011, E017, E019, E020 e mais 14 (CSV)
- **Objetivo de negócio:** O apagamento de dados passa a atingir só quem pode ser anonimizado e a cobrir todos os lugares onde o dado está.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D12
- **Contexto mínimo:** A rotina lgpd-fila-drenagem-daily está agendada e com sucesso, e chama anonimizar_dados_pessoais sem conferir se a pessoa continua desligada (20261013152000:308-366). A função exige só is_admin (20261028120000:39+) e não cobre pix_itens nem trilhas. O gatilho trigger_lgpd_limpeza_desligamento só agenda. lgpd_solicitacoes tem 0 linhas, então dá para corrigir sem migrar dado.
- **Escopo, fazer:**
  1. Na drenagem, processar só quem está desligado e com data_desligamento; senão marcar o item como cancelado com motivo (0846). Gatilho que cancela a fila quando a pessoa sai de "desligado" (0847).
  2. Autorizar por empresa do titular e papel, exigir motivo e id da solicitação, e gravar quem pediu e quem executou (0825, 1345).
  3. Cobrir pix_itens e pseudonimizar o titular nas tabelas de trilha, sem apagar linha (0361, 0378).
  4. CHECK de status em lgpd_solicitacoes com as transições em docs/contexto/regras/manual/ (0567).
  5. Policy para o titular criar e ler o próprio pedido (0727) e RPC para executar pedido aprovado, usada na etapa E048.
  6. Completar config_retencao por atividade do ROPA (folha, ponto, férias, admissão, solicitações, Storage) respeitando legal_hold (0736, 0954).
  7. Teste em BEGIN…ROLLBACK com pessoa fictícia: simulação, execução, recontratado, admin de outra empresa, papel errado e id inexistente (0384, 0835, 0350).
- **Escopo, NÃO fazer:** Não ligar purga nem apagar linha: vale a regra do dono de 14-15/12 (20261215120000). Não anonimizar pessoa real no teste. Não alterar linhas antigas de trilha sem a D12.
- **Arquivos e objetos:** `drenar_fila_limpeza_lgpd`; `anonimizar_dados_pessoais`; `lgpd_fila_limpeza`; `lgpd_solicitacoes`; `config_retencao`; `pix_itens`; supabase/migrations/ (nova + .verify.sql); `docs/lgpd/ROPA.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança nas funções de anonimização
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Teste: item de fila de recontratado termina cancelado e o cadastro fica igual
  - [ ] Teste: admin de outra empresa e papel sem permissão recebem erro 42501
  - [ ] Teste: após anonimizar a pessoa fictícia, a busca do CPF de teste em colaboradores, contas_bancarias, pix_itens e trilhas retorna 0
  - [ ] SQL: INSERT com status fora da lista em lgpd_solicitacoes falha pelo CHECK
  - [ ] Cron lgpd-fila-drenagem-daily "succeeded" no dia seguinte ao apply
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 15 IDs de E041 na seção 7 → resolvido (E041)
- **Evidência a anexar:** Saída dos testes transacionais, do .verify.sql e do job_run_details.
- **Rollback:** Migration que restaura as definições anteriores das funções e remove CHECK, gatilho e policy; nenhum dado é alterado.
- **Se travar:** Sem resposta à D12: Aplicar as proteções da etapa E041 e a trava de conclusão da etapa E048, sem executar anonimização; QA-046 (linhas antigas), página de privacidade, termos e purga ficam paradas. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E042 — Portal do candidato: mostrar e assinar o contrato oficial gerado pelo RH, nunca um texto montado na tela

- **Rastreio:** `admissao-o-0040`, `admissao-o-0072`, `admissao-o-0096`, `admissao-o-0132`, `admissao-o-0254`, `admissao-o-0256`, `admissao-o-0257`, `documentos-0282`
- **Onda · ordem:** 1 · depois de E003, E004, E005, E017 · paralelizável com E006, E007, E009, E010, E011, E019, E020, E021 e mais 14 (CSV)
- **Objetivo de negócio:** O candidato lê e assina exatamente o contrato que a empresa aprovou, com vínculo entre assinatura e documento.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D20
- **Contexto mínimo:** ContratacaoPage.tsx chama contratacaoService.gerarTemplateContrato, que lê admissoes direto; o candidato não tem login, a leitura é negada e a prévia fica travada. O texto é HTML fixo ("prazo indeterminado"), diferente do modelo oficial usado por gerar-contrato-pdf. A função admissao_assinar_contrato grava só em admissao_tokens: não aponta para contratos_gerados nem marca checklist_contrato_assinado. Produção: 0 contratos gerados, 0 tokens assinados.
- **Escopo, fazer:**
  1. Criar RPC SECURITY DEFINER por token que devolve o html_final e o sha256 do último contrato gerado (não cancelado) da admissão
  2. Alterar admissao_assinar_contrato para exigir contrato gerado, gravar o id e o sha256 assinados, marcar checklist_contrato_assinado e pôr contratos_gerados como assinado
  3. No portal, trocar gerarTemplateContrato pela RPC, tratar erro e mostrar "contrato ainda não liberado pelo RH"
  4. Manter o botão Assinar desabilitado sem contrato carregado
  5. Remover gerarTemplateContrato e o HTML fixo
  6. Escrever teste da ContratacaoPage: token inválido, dados, documentos, sem contrato, com contrato, assinado
- **Escopo, NÃO fazer:** Não criar segundo modelo de contrato, não relaxar RLS para anônimo, não integrar certificado digital (D20).
- **Arquivos e objetos:** `src/pages/ContratacaoPage.tsx`; src/services/contratacaoService.ts (gerarTemplateContrato); função public.admissao_assinar_contrato; tabelas contratos_gerados, admissao_tokens, admissoes; src/pages/__tests__/ContratacaoPage.test.tsx (novo)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança das funções do portal em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] .verify.sql da migration devolve só "ok"
  - [ ] RPC com token inválido não devolve linha
  - [ ] Chamada de assinatura sem contrato gerado retorna erro e não altera admissao_tokens
  - [ ] Após assinar em ambiente de teste, contratos_gerados.status = assinado e checklist_contrato_assinado = true na mesma admissão
  - [ ] grep -rn "gerarTemplateContrato" src retorna 0 linhas
  - [ ] npx vitest run ContratacaoPage passa com pelo menos 6 casos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E042 na seção 7 → resolvido (E042)
- **Evidência a anexar:** Saída do .verify.sql, saída do vitest e captura do portal com contrato de teste
- **Rollback:** Migration de reversão com o corpo anterior das funções (guardar pg_get_functiondef antes) e revert da PR do front
- **Se travar:** Sem resposta à D20: Seguir com (A): reforçar provas e não contratar nada. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E043 — Retirar da tela de ponto os selos sem lastro ("REP-P homologado", "Biometria ativa", "Conforme 671")

- **Rastreio:** `ponto-jorn-0442`, `ponto-jorn-0447`, `ponto-jorn-0413`
- **Onda · ordem:** 1 · depois de E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 29 (CSV)
- **Objetivo de negócio:** O sistema deixa de afirmar ao colaborador e ao fiscal uma homologação e uma biometria que não existem.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/PontoPage.tsx:554-570 mostra, fixos no código, "Ambiente Certificado MTP 671/21", "criptografia de ponta a ponta", "REP-P HOMOLOGADO" e "BIOMETRIA ATIVA". Desde a decisão QA-043 (docs/agentes/decisoes-e-gaps.md:201) não existe comparação facial: a foto só fica guardada para conferência humana. O PDF de conformidade (src/services/exportService.ts:236) imprime "CONFORME" porque o próprio front grava true. docs/lgpd/ROPA.md:11 declara "biometria facial (hash)", mas nenhum código grava hash_biometrico. O PDF de registros já foi corrigido.
- **Escopo, fazer:**
  1. Substituir o bloco das linhas 545-572 por um aviso factual: registro com data, hora, local e selo de integridade; foto guardada para conferência do RH quando a empresa exigir.
  2. Trocar "Protocolo de Segurança MTP 671 Ativo" em PontoClockRegister.tsx:494 e "Analisando biometria..." (487) por texto que descreva a captura da foto.
  3. exportService.ts: no relatório da solicitação, imprimir apenas dados medidos (divergência em minutos, fuso, origem) e remover a linha Status Portaria 671 e o título "Relatório de Conformidade".
  4. docs/lgpd/ROPA.md: trocar "biometria facial (hash)" por "foto do rosto para conferência humana, sem comparação automática".
  5. docs/PONTO.md: tirar "Biométrico" das modalidades ou explicar que é foto.
  6. Acrescentar em PontoGeoEstrutura.test.ts, ou em teste novo, a proibição desses termos no fonte da tela.
- **Escopo, NÃO fazer:** Não remover a captura da foto nem o aviso de falha de envio; não mexer nos títulos AFD/AEJ, que citam a norma do formato; não prometer homologação futura.
- **Arquivos e objetos:** `src/pages/PontoPage.tsx`; `src/components/ponto/PontoClockRegister.tsx`; `src/services/exportService.ts`; `docs/lgpd/ROPA.md`; `docs/PONTO.md`; `src/components/__tests__/PontoGeoEstrutura.test.ts`
- **Checklist de conclusão:**
  - [x] grep -rnE 'REP-P HOMOLOGADO|BIOMETRIA ATIVA|Ambiente Certificado|ponta a ponta' src/pages src/components/ponto não devolve nenhum texto de tela
  - [x] grep -n "'CONFORME'" src/services/exportService.ts não devolve nada
  - [x] grep -n 'biometria facial (hash)' docs/lgpd/ROPA.md não devolve nada
  - [x] Teste que proíbe os quatro termos passa no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [x] Inventário atualizado: ponto-jorn-0413, ponto-jorn-0442, ponto-jorn-0447 → resolvido (E043)
- **Evidência a anexar:** Print da tela de ponto antes e depois, em desktop e celular, e a saída dos greps.
- **Rollback:** Reverter a PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.
- **Execução (E043, 01/01/2027):** selos do banner de ponto, do registro e da tabela de ajustes trocados por texto factual; PDF da solicitação sem "Status Portaria 671"/"CONFORME"; ROPA e PONTO.md corrigidos; teste `SeloPortaria671.proibido.test.ts` (7 casos) proíbe os termos. Local: vitest 41 testes nos 4 arquivos afetados, tsc 0, eslint 0, prettier ok. Pendente: CI, deploy e prova em produção.

#### E044 — Tirar da tela obrigações extintas e o arquivo SPED inválido, e entregar ao contador a planilha de lançamentos

- **Rastreio:** `VA-24`, `VA-41`, `esocial-fi-0022`, `esocial-fi-0028`, `esocial-fi-0554`, `esocial-fi-0556`, `esocial-fi-0573`, `esocial-fi-0613`, `esocial-fi-0661`, `esocial-fi-0669` e mais 31 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 29 (CSV)
- **Objetivo de negócio:** Nenhuma tela promete arquivo que o governo recusa, e o contador recebe um arquivo que consegue importar.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D15
- **Contexto mínimo:** A aba SEFIP só lista sefip_arquivos (0 linhas, sem gerador). O arquivo SPED ECD não é aceitável: montarSpedEcd (contabilidadeService.ts) põe ponto de milhar nos valores, deixa UF vazia e conta o bloco I com startsWith("|I") em linhas sem a barra inicial, sempre dando 1. IntegracoesPage.tsx:30 anuncia SPED, DIRF e RAIS. Em FolhaESocialSync.tsx o botão Conciliar abre um aviso de indisponível, igual à aba Conciliação do eSocial. SEFIP/GFIP, CAGED, RAIS e DIRF foram substituídos por eSocial, FGTS Digital e DCTFWeb.
- **Escopo, fazer:**
  1. Remover a aba, o indicador e o texto de SEFIP da página de obrigações, preservando a tabela no banco.
  2. Trocar "Exportar SPED" por "Exportar lançamentos (CSV)" com data, débito, crédito, valor com vírgula e sem milhar, histórico e competência (src/utils/csv.ts), pôr na mesma tela o relatório analítico já existente e remover exportarSPED e montarSpedEcd com seus testes.
  3. Corrigir o cartão de IntegracoesPage para descrever só o que existe.
  4. Remover o botão Conciliar da folha e a aba Conciliação do eSocial, com seus componentes e testes.
  5. Ligar canalContabilidadeService.toggleContato na aba Contatos e permitir editar o contato; remover o órfão dominioAlterdataService.ts (nome repetido dominioService).
  6. Registrar em docs/agentes/decisoes-e-gaps.md que SEFIP, CAGED, RAIS e DIRF não serão feitas, com a base legal da extinção conferida na fonte oficial.
  7. contabilidadeService.ts:32: não duplicar o lançamento quando a folha é gerada de novo (trava por folha; relatorios-0287).
  8. Manter a trilha de acesso a dado pessoal (registrarAcessoPII) na nova exportação.
- **Escopo, NÃO fazer:** Não apagar sefip_arquivos nem lançamentos; não implementar ECD, Alterdata ou totalizadores; não mexer no FGTS Digital e na DCTFWeb.
- **Arquivos e objetos:** `src/pages/ObrigacoesFiscaisPage.tsx`; `src/components/obrigacoes/DeclaracoesTable.tsx`; `src/services/contabilidadeService.ts`; `src/pages/ContabilidadePage.tsx`; `src/pages/IntegracoesPage.tsx`; `src/components/folha/FolhaESocialSync.tsx`; `src/components/esocial/ESocialConciliacao.tsx`; `src/pages/ESocialPage.tsx`; `src/pages/CanalContabilidadePage.tsx`; `src/services/dominioAlterdataService.ts`; `src/components/folha/RelatorioContabilDialog.tsx`; `src/utils/csv.ts`
- **Checklist de conclusão:**
  - [ ] `grep -rniE "SEFIP|montarSpedEcd|\bDIRF\b|\bRAIS\b" src/pages src/services src/components` só retorna testes ajustados ou 0 linhas
  - [ ] `grep -rn "Conciliação indisponível" src --include=*.tsx` retorna 0 linhas
  - [ ] Teste: exportar gera arquivo com uma linha por lançamento e soma igual à da tela
  - [ ] Teste: ativar/desativar contato chama toggleContato e recarrega a lista
  - [ ] `npm run typecheck` sai com código 0
  - [ ] Teste: CSV com valor 1234.5 traz "1234,50" e nenhuma célula começa com =, +, - ou @ sem proteção
  - [ ] Teste: gerar o lançamento da mesma folha duas vezes mantém 1 lançamento
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 41 IDs de E044 na seção 7 → resolvido (E044)
- **Evidência a anexar:** Prints antes/depois das quatro telas e o arquivo exportado de exemplo.
- **Rollback:** Reverter a PR; nada é apagado do banco.
- **Se travar:** Sem resposta à D15: Executar (A) sem apagar tabelas; dá para voltar atrás. Sem resposta à D15: Fica (A). Os itens de rubrica, estorno, plano de contas e conexão com o ERP continuam adiados. Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E045 — Tirar da tela quatro promessas falsas: denúncia anônima, canal do contador, foto/logo e endereço no portal

- **Rastreio:** `VA-34`, `VA-37`, `colaborado-0471`, `colaborado-0543`, `colaborado-0544`, `colaborado-0547`, `colaborado-0548`
- **Onda · ordem:** 1 · depois de E003, E005 · paralelizável com E006, E007, E008, E009, E010, E011, E012, E013 e mais 31 (CSV)
- **Objetivo de negócio:** Ninguém age confiando em algo que o sistema não faz.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21
- **Contexto mínimo:** CanalEticaPage.tsx:187 oferece "Denúncia anônima", mas o envio exige login. CanalContabilidadePage.tsx:178 promete "acompanhe respostas da contabilidade", porém nada avisa o escritório e ele não tem acesso. ColaboradorFormPage.tsx:213 e EmpresaFormPage.tsx:169 mostram "Alterar Foto" e "Logo Empresa" sem ação. PortalMeusDadosTab.tsx:110-114 pede "Endereço Atualizado" e grava só o telefone (linha 45), descartando o que a pessoa digitou.
- **Escopo, fazer:**
  1. Canal de ética: trocar para "Não registrar meu nome" com aviso de que é preciso estar logado e de quem lê o relato
  2. Canal contabilidade: descrever como registro interno das solicitações e avisar que o contador não é notificado; mostrar o e-mail do contato cadastrado para o RH avisar
  3. Foto e logo: remover o controle de envio; manter só a inicial/ícone enquanto não houver armazenamento
  4. Portal: remover o campo de endereço e orientar a pedir a mudança ao RH
  5. Ajustar os testes das páginas alteradas
- **Escopo, NÃO fazer:** Não criar formulário público, envio de e-mail, bucket nem coluna; não apagar mensagens já gravadas.
- **Arquivos e objetos:** `src/pages/CanalEticaPage.tsx`; `src/pages/CanalContabilidadePage.tsx`; `src/pages/ColaboradorFormPage.tsx`; `src/pages/EmpresaFormPage.tsx`; `src/components/portal/PortalMeusDadosTab.tsx`
- **Checklist de conclusão:**
  - [x] grep -rn "Denúncia anônima" src/pages/CanalEticaPage.tsx retorna 0 linhas
  - [x] grep -rn "Alterar Foto\|Logo Empresa" src/pages retorna 0 linhas
  - [x] grep -n "endereco" src/components/portal/PortalMeusDadosTab.tsx retorna 0 linhas
  - [x] A tela do canal contabilidade contém o aviso "não é notificada" (teste de render passa)
  - [x] npx vitest run CanalEticaPage EmpresaFormPage ColaboradorFormPage termina com 0 failed
  - [x] PR mergeada na base com CI verde (link)
  - [x] Deploy confirmado: Vercel em Ready no SHA do merge
  - [x] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [x] Inventário atualizado: os 7 IDs de E045 na seção 7 → resolvido (E045)
- **Evidência a anexar:** Capturas das 5 telas antes/depois (sem dado pessoal) e saída do vitest
- **Rollback:** Revert da PR
- **Se travar:** Sem resposta à D21: Aplicar (A). Nada é prometido além do que funciona. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E046 — Tirar de cena os botões que prometem e não fazem: idioma, enviar relatório, busca de empresa e filtro morto

- **Rastreio:** `ui-ux-desi-1109`, `ui-ux-desi-1178`, `ui-ux-desi-1077`, `ui-ux-desi-1071`, `ui-ux-desi-0929`, `ui-ux-desi-0048`, `ui-ux-desi-0049`, `ui-ux-desi-0001`, `ui-ux-desi-0804`, `infra-ci-d-0281` e mais 2 (seção 7)
- **Onda · ordem:** 1 · depois de E003, E005 · paralelizável com E006, E007, E008, E009, E010, E012, E013, E014 e mais 28 (CSV) · externo: PR #1874 (E001 do PLANO-150) no Header
- **Objetivo de negócio:** Nenhum controle visível diz que fez algo que o sistema não faz.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D44
- **Contexto mínimo:** O seletor de idioma troca a bandeira, mas nenhuma tela usa t(). "Enviar relatório" na tela de erro só mostra o aviso de enviado (RouteErrorBoundary.tsx:93-95). A busca global leva a /empresas/<id>/editar, e a rota real é /empresas/editar/:id (App.tsx:300): cai em 404. As categorias do Gerador de Documentos parecem filtro e não têm clique (linhas ~318-328).
- **Escopo, fazer:**
  1. Sem resposta em D44, retirar o LanguageSelector do Header.tsx:7,108 e apagar o componente, useTranslation.ts, seu teste e src/locales/*.json se ficarem sem uso.
  2. Em RouteErrorBoundary.tsx, fazer o botão gravar de fato pelo loggerService já importado (linha 5) e só mostrar "enviado" após sucesso; na falha, avisar.
  3. Corrigir command-palette.tsx:493 para /empresas/editar/${id}.
  4. Ligar as categorias do GeradorDocumentosPage ao filtro da lista, com botão de verdade (aria-pressed).
  5. Envolver /contratacao (App.tsx:780) com o mesmo LazyPage/RouteErrorBoundary das outras rotas.
- **Escopo, NÃO fazer:** Não traduzir telas aqui. Não mexer no visual do cabeçalho: a E001 do PLANO-150 (PR #1874) altera Header e LanguageSelector; conferir se já entrou e rebasear.
- **Arquivos e objetos:** `src/components/layout/Header.tsx`; `src/components/i18n/LanguageSelector.tsx`; `src/hooks/useTranslation.ts`; `src/components/RouteErrorBoundary.tsx`; `src/components/ui/command-palette.tsx`; `src/pages/GeradorDocumentosPage.tsx`; `src/App.tsx`
- **Checklist de conclusão:**
  - [x] `rg -n "LanguageSelector" src` devolve 0 linhas (se D44 = A)
  - [x] `rg -n "/empresas/\$\{" src/components/ui/command-palette.tsx` devolve 0 linhas
  - [x] Teste novo: com o logger falhando, a tela de erro não mostra "Relatório de erro enviado"
  - [x] Teste novo: clicar numa categoria reduz a lista de modelos
  - [x] Teste novo: erro forçado em /contratacao mostra a tela de erro, não página em branco
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [x] Inventário atualizado: os 12 IDs de E046 na seção 7 → resolvido (E046)
- **Execução (E046, 01/01/2027):** branch `copilot/fix-honestidade-telas-270101-1015` (PR #2249). D44 (sem resposta) = Vale A: LanguageSelector, useTranslation e locales removidos. Local: `tsc --noEmit` 0 erros (src), `tsc -p tsconfig.tests.json` 0 erros nos tocados, eslint 0 erros, `format:check:changed` ok, ratchets any/warnings ok; `vitest run` 5 arquivos/112 testes verdes (RouteErrorBoundary 6, GeradorDocumentosPage.e046 1, LazyPage.contratacao.e046 1, command-palette.empresa-rota 1, command-palette.busca 103). Pendente: CI, deploy e prova logada (E494).
- **Evidência a anexar:** Saída dos testes novos e gravação curta da busca abrindo a edição de uma empresa.
- **Rollback:** Reverter a PR; nada é gravado de forma diferente no banco.
- **Se travar:** Sem resposta à D44: Vale A: a E046 retira o seletor e a tradução fica adiada. Se a pendência externa (PR #1874 (E001 do PLANO-150) no Header) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E047 — Verificar a onda 1 (Estancar) antes de liberar a onda 2

- **Rastreio:** os 564 IDs das etapas E006 a E046; amostra: `AUD-11-3`, `AUD-4-7`, `AUD-4-3`, `infra-ci-d-0006`, `QA-059`, `AUD-2-4`, `AUD-2-2`, `VA-53`, `AUD-16-1`, `AUD-16-3`, `VA-11`, `VA-13`
- **Onda · ordem:** 1 · depois de todas da onda (E006–E046) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: folha de janeiro calcula, existe cópia que restaura, credenciais trocadas e ninguém grava o que não pode.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 41 etapas (E006 a E046). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 41 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] SELECT da folha de teste de janeiro: calcula com a tabela oficial ou a etapa das tabelas está ⛔ aguardando a norma
  - [ ] Última cópia de segurança restaurada em banco descartável com 0 tabela divergente
  - [ ] Usuário sem papel de RH recebe erro ao gravar em tabela de folha, eSocial e admissão (matriz de teste anexada)
  - [ ] Batida de ponto feita pelo celular aparece em batidas_ponto e registros_ponto
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 2 — Valor certo

> Folha, férias, rescisão, guias e painéis mostram o número correto, e a tela só promete o que faz.

#### E048 — Pedidos LGPD na tela: só conclui depois de executar, com pacote do titular e consentimento

- **Rastreio:** `VA-47`, `AUD-16-5`, `seguranca--0376`, `seguranca--0978`, `seguranca--0677`, `seguranca--0082`, `seguranca--0674`, `seguranca--0733`, `seguranca--0737`, `seguranca--0488` e mais 17 (seção 7)
- **Onda · ordem:** 2 · depois de E041, E047 · paralelizável com E049, E050, E051, E052, E053, E054, E055, E056 e mais 29 (CSV)
- **Objetivo de negócio:** A empresa para de marcar como atendido um pedido que não foi atendido e entrega os dados ao titular dentro do prazo.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D12
- **Contexto mínimo:** Em LGPDPage.tsx:221-232 concluirSol só muda o status (botão em :551). lgpdService.criarConsentimento (:71) não tem chamador. A nota de conformidade procura DPO, RIPD e política pelo nome do arquivo (:635-650), porque DocumentosPage.tsx:55-65 não tem esses tipos. A exportação em lote já existe; falta o pacote de um titular. /lgpd é só admin.
- **Escopo, fazer:**
  1. Exclusão e anonimização: concluir chama a RPC da etapa E041 e só grava "concluída" com o retorno de sucesso; falha mantém aberta com o motivo (VA-47, 0376, 0978). Incluir o tipo anonimização no formulário.
  2. Correção: exigir a descrição do que foi alterado antes de concluir.
  3. Acesso e portabilidade: edge que confere empresa, papel e identidade do titular, monta JSON e PDF, cifra com AES-GCM, grava em bucket privado e devolve link curto; registrar a geração na trilha (AUD-16-5, 0677, 0692).
  4. Consentimento: formulário na LGPDPage e aceite no portal com finalidade, versão do termo e data; termo novo pede novo aceite (0082, 0674).
  5. Mostrar prazo e atraso do pedido e permitir que o titular abra e acompanhe pelo portal (0737, 0963).
  6. Criar os tipos DPO, RIPD e Política em TIPOS_DOCUMENTO e calcular a nota pelo tipo (0733). Corrigir GRANTS_REVOGADOS.md, que cita funções que não existem (1004).
  7. Teste da LGPDPage por tipo de pedido e spec E2E de /lgpd (0172, 0488).
- **Escopo, NÃO fazer:** Não liberar execução para papel além do definido na D12. Não mandar o pacote por e-mail. Não criar página pública de privacidade (D12).
- **Arquivos e objetos:** `src/pages/LGPDPage.tsx`; `src/services/lgpdService.ts`; `src/pages/DocumentosPage.tsx`; PortalDocumentosTab (⚠ confirmar melhor aba); edge nova + bucket privado; `infra/runbooks/GRANTS_REVOGADOS.md`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste: RPC com erro deixa o pedido aberto e mostra a mensagem
  - [ ] Teste: pacote gerado de titular fictício contém só linhas dele e da empresa dele
  - [ ] Request do pacote por usuário de outra empresa retorna 403
  - [ ] Link do pacote retorna 400/403 depois de expirar
  - [ ] SQL: aceite de teste gravado em lgpd_consentimentos com versão e data
  - [ ] vitest da LGPDPage e spec de /lgpd verdes no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 27 IDs de E048 na seção 7 → resolvido (E048)
- **Evidência a anexar:** Runs do CI, status das requests e captura das abas com dados fictícios.
- **Rollback:** Reverter a PR e republicar a versão anterior da edge; o bucket novo fica vazio e privado.
- **Se travar:** Sem resposta à D12: Aplicar as proteções da etapa E041 e a trava de conclusão da etapa E048, sem executar anonimização; QA-046 (linhas antigas), página de privacidade, termos e purga ficam paradas. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E049 — Trilha de auditoria gravada no servidor para papéis, LGPD, bloqueios, CNAB e autenticação

- **Rastreio:** `AUD-3-4`, `seguranca--0272`, `seguranca--0425`, `seguranca--0451`, `seguranca--0454`, `seguranca--0994`, `seguranca--1064`, `seguranca--1120`, `seguranca--1265`, `seguranca--1392` e mais 8 (seção 7)
- **Onda · ordem:** 2 · depois de E041, E047 · paralelizável com E048, E051, E052, E055, E059, E060, E062, E064 e mais 17 (CSV)
- **Objetivo de negócio:** Toda mudança sensível fica registrada com autor, antes e depois, e ninguém consegue editar o registro.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** db/triggers.txt não mostra gatilho de auditoria em user_roles, user_empresas, dp_user_roles, lgpd_solicitacoes, lgpd_consentimentos, blocked_ips e canal_etica. A trilha canônica é audit_log_unified (QA-229; 59 mil linhas), sem gatilho de imutabilidade. A AuditoriaPage já tem campos de IP e navegador (:43-45, :332), mas listar_auditoria (20260820000000) não os devolve. security_alerts tem 0 linhas.
- **Escopo, fazer:**
  1. Migration com gatilhos INSERT/UPDATE/DELETE nas tabelas acima, em feedbacks_360 (1064) e em cnab_remessas (0454), usando a função de auditoria já existente e a máscara de dado pessoal.
  2. Em canal_etica, colunas tratado_por e tratado_em preenchidas pelo servidor; não gravar conteúdo da denúncia nem identidade na trilha (1265).
  3. Mudança de papel gera linha em security_alerts, com destaque para ganho de admin (0272, 0801); mostrar login_lockouts na SegurancaPage.
  4. Gravar troca e reset de senha, cadastro e remoção de fator, início e fim do gov.br sem CPF, e uso da conta de emergência como BREAK_GLASS_* (0451, 0994, 1432).
  5. REVOKE UPDATE, DELETE e TRUNCATE e gatilho de bloqueio em audit_log_unified, com exceção só para a máscara e a anonimização da etapa E041 (1120).
  6. listar_auditoria devolve IP, navegador, antes e depois, inclusive das linhas de registrar_auditoria; edges gravam IP e user agent (1390, 1392, 1393, 1407).
  7. Alertas novos chegam a uma pessoa pelo canal de notificação que já existir (0999).
- **Escopo, NÃO fazer:** Não criar outra tabela de auditoria. Não alterar nem mascarar linhas antigas (D12). Encadeamento por hash fica na D48.
- **Arquivos e objetos:** supabase/migrations/ (nova + .verify.sql); `audit_log_unified`; `listar_auditoria`; `src/pages/AuditoriaPage.tsx`; `src/services/auditoriaService.ts`; `src/components/settings/MFASetup.tsx`; `src/pages/SegurancaPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar gatilhos e REVOKE em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Teste transacional: troca de papel gera 1 linha em audit_log_unified e 1 em security_alerts
  - [ ] Teste: UPDATE e DELETE diretos em audit_log_unified como authenticated e service_role falham
  - [ ] SQL: pg_trigger retorna o gatilho novo em cada tabela listada
  - [ ] RPC listar_auditoria retorna ip_address e user_agent preenchidos em evento gerado por edge
  - [ ] Teste: linha de canal_etica na trilha não contém o relato
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 18 IDs de E049 na seção 7 → resolvido (E049)
- **Evidência a anexar:** Saída do .verify.sql e dos testes transacionais; captura da tela com evento fictício.
- **Rollback:** Migration que remove gatilhos e devolve grants e a versão anterior da RPC; as linhas gravadas permanecem.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E050 — Porta do login: bloqueio de IP valendo, CAPTCHA, senha forte e lockout com o tempo prometido

- **Rastreio:** `seguranca--1387`, `AUD-2-3`, `seguranca--0701`, `seguranca--0435`, `seguranca--0943`, `seguranca--1110`, `seguranca--1116`, `seguranca--1373`, `seguranca--0206`, `seguranca--0816` e mais 28 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E051, E055, E060, E064, E066, E067, E068 e mais 12 (CSV)
- **Objetivo de negócio:** O que a tela de segurança promete passa a valer no login e ataques de senha perdem força.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** auth-login tem limite por IP/e-mail, lockout e Turnstile opcional, mas não consulta blocked_ips, e o IPBlockingTab.tsx promete o bloqueio (1387). O front não tem o widget. supabase/config.toml não tem [auth]; passwordPolicy.ts:1 usa mínimo 8. alertas-dp/index.ts:261-262 lê colunas que v_login_anomalies não tem. O que está ligado no painel do Supabase Auth não foi visto: ⚠ confirmar.
- **Escopo, fazer:**
  1. auth-login consulta is_ip_whitelisted e is_ip_blocked antes da senha; regra de bloqueio temporário após mais de 10 falhas do mesmo IP (0701, 1379) e tela para a lista de IPs liberados (0206, 0658, 0673).
  2. Widget Turnstile no LoginPage enviando o token; ligar o CAPTCHA e os limites nativos do Supabase Auth para cobrir também a chamada direta (0019, 0943, 1110, 1220); registrar a ADR.
  3. [auth] no config.toml: senha mínima 12, proteção contra senha vazada, cadastro aberto desligado, confirmação de e-mail e SMTP conferidos no painel (AUD-2-3, 0238, 0470, 0710).
  4. passwordPolicy.ts com 12 e indicador de força nos formulários (0180).
  5. Lockout de 5 falhas por 15 minutos em calculate_lockout_duration, sem zerar o contador antes da hora (0435).
  6. Resposta igual em reset e cadastro exista ou não a conta (1116).
  7. Mapear identifier, failed_attempts e last_ip em alertas-dp e mostrar as anomalias em /admin/seguranca (1373).
  8. Remover LoginForm.tsx com teste e os métodos órfãos do authService (0326, 0805, 0816); retirar do texto as edges inexistentes (0667).
  9. pgaudit: mover para o schema extensions ou registrar por que não é movível (1524).
- **Escopo, NÃO fazer:** Não ligar bloqueio por país (D48). Não forçar troca de senha de quem já tem conta. Não ativar CAPTCHA no servidor antes de o widget estar em produção.
- **Arquivos e objetos:** `supabase/functions/auth-login/index.ts`; `supabase/functions/alertas-dp/index.ts`; `supabase/config.toml`; `src/pages/LoginPage.tsx`; `src/utils/passwordPolicy.ts`; `src/services/authService.ts`; `src/components/settings/IPBlockingTab.tsx`; supabase/migrations/ (nova + .verify.sql)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança no Supabase Auth, no segredo e na migration
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste Deno: IP em blocked_ips recebe 403; IP liberado segue para a senha
  - [ ] Request de login sem token de CAPTCHA é recusada; com token de teste válido segue
  - [ ] Teste SQL: 5ª falha bloqueia por 15 minutos e a tentativa seguinte não zera
  - [ ] Senha de 11 caracteres é recusada no front e no Supabase Auth
  - [ ] Reset para e-mail existente e inexistente devolve o mesmo status e corpo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 38 IDs de E050 na seção 7 → resolvido (E050)
- **Evidência a anexar:** Status das requests, saída dos testes e captura do painel de Auth sem segredos.
- **Rollback:** Desligar o CAPTCHA no painel, republicar a versão anterior de auth-login e reverter a PR e a função de lockout.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E051 — Filtrar pela empresa ativa nas telas e serviços que ainda dependem só da regra do banco

- **Rastreio:** `seguranca--0814`, `seguranca--0408`, `seguranca--0409`, `seguranca--0439`, `seguranca--0440`, `seguranca--0446`, `seguranca--0447`, `seguranca--0796`, `seguranca--0802`, `seguranca--0351`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E053, E054, E055, E056, E057 e mais 26 (CSV)
- **Objetivo de negócio:** Quem atende mais de uma empresa deixa de ver dados misturados na mesma tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useOrganograma.ts:25-29 busca departamentos sem empresa e com enabled fixo. HoleritesPage.tsx:55-70 lê folha_itens confiando só na RLS. VinculosPromoPage.tsx:34 e NotificacoesPage (113, 143, 158) não filtram. Ainda há cerca de 20 assinaturas com empresaId opcional em services (baseService, folhaService, beneficioService, premiacoesService e outros). O banco tem 2 empresas, então a mistura já pode acontecer para quem tem vínculo com as duas.
- **Escopo, fazer:**
  1. useOrganograma: filtrar departamentos e colaboradores por empresaAtual.id, com enabled: !!empresaId e empresa na chave da consulta (0814).
  2. Aplicar o filtro em HoleritesPage (pela folha da empresa), VinculosPromoPage, NotificacoesPage e nos lookups de PontoPage (0409, 0440, 0796, 0802); conferir DashboardPage:101, ExamesPage, FolhaPagamentoPage, SST e Vales ⚠ confirmar um a um.
  3. Tornar empresaId obrigatório nas assinaturas de baseService (15, 30, 182), folhaService, beneficioService, premiacoesService, batidasPontoService, contratacaoService, rescisaoService, afastamentoService, documentosService e services/tabelas, ajustando os chamadores (0408, 0439, 0446).
  4. Guard único que lança erro quando empresaId vier vazio, inclusive em notificacoesService.criarNotificacao (0447).
  5. Registrar em comentário e no inventário as tabelas globais (promo_brindes, times_brindes e registros com empresa_id nulo), fechando a revisão da camada de services (0351).
  6. Teste por tela alterada: a consulta recebe a empresa ativa e refaz ao trocar de empresa.
- **Escopo, NÃO fazer:** Não criar coluna empresa_id em tabela nova. Não mudar RLS (etapa E015). Não esconder registros globais legítimos, como rubricas e feriados.
- **Arquivos e objetos:** `src/hooks/useOrganograma.ts`; `src/pages/HoleritesPage.tsx`; `src/pages/VinculosPromoPage.tsx`; `src/pages/NotificacoesPage.tsx`; `src/pages/PontoPage.tsx`; `src/services/baseService.ts`; `src/services/notificacoesService.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep de "empresaId?:" em src/services retorna 0, ou só exceções com comentário
  - [ ] Teste: useOrganograma sem empresa não dispara consulta; com empresa filtra as duas tabelas
  - [ ] Teste: trocar de empresa refaz as consultas de holerites, vínculos e notificações
  - [ ] Teste: chamada de service sem empresaId lança erro antes da rede
  - [ ] tsc sem erros novos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E051 na seção 7 → resolvido (E051)
- **Evidência a anexar:** Saída do grep, do vitest e do tsc; lista das tabelas globais registradas.
- **Rollback:** Reverter a PR; não há mudança de banco.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E052 — Tirar dado pessoal de logs, Sentry, IA e exportações e registrar quem baixou o quê

- **Rastreio:** `VA-48`, `QA-056`, `seguranca--0416`, `seguranca--0429`, `seguranca--0655`, `seguranca--0678`, `seguranca--0732`, `seguranca--0952`, `seguranca--0957`, `seguranca--1040` e mais 4 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E054, E055, E056, E060, E064, E066 e mais 15 (CSV)
- **Objetivo de negócio:** CPF, salário e dado de saúde deixam de vazar por canais secundários e todo download fica rastreado.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O baseService grava o conteúdo enviado no log (:145, :177). _shared/logger.ts e _shared/sentry.ts não têm redação e o beforeSend de src/main.tsx só filtra robôs; loggerService.ts:34 já tem o padrão de campos sensíveis. BackupPage.tsx:28 guarda o histórico só em memória. PDFs de holerite, rescisão e afastamento e o exportService não chamam registrarAcessoPII, que hoje engole erro.
- **Escopo, fazer:**
  1. Redator compartilhado (mesma lista do loggerService) em _shared/logger.ts, _shared/sentry.ts e no beforeSend, com teste; logs do baseService só com id e nomes de campos (0416, 0732, 0952).
  2. fechar-folha/index.ts:138-142: logar só id da folha, código e contagens (0655).
  3. assistente-ia: remover CPF, PIS, conta e chave PIX do texto antes do envio ao provedor (0678).
  4. Incluir ip e ip_address em piiMask.ts:51-52 para o export da AuditoriaPage (0403); projeção explícita em AdminSecurityPage.tsx:112 (0402).
  5. registrarAcessoPII em exportService, usePDFExport, PDFs de holerite, rescisão e afastamento e visualização/download em ContratosGeradosPage; falha do registro vira erro no log, não silêncio (0742, 0957). QA-056: registrar também no servidor e manter o token de assinatura fora da URL.
  6. Backup manual: gravar cada exportação em backup_logs (RPC record_backup_run ⚠ confirmar permissão) e listar na tela (VA-48); arquivo cifrado com senha digitada na hora ou CPF e dados bancários mascarados (0429).
  7. ProximasAtividadesCard.tsx:52: trocar o tipo do afastamento por texto neutro (1040).
- **Escopo, NÃO fazer:** Não apagar log ou evento antigo do Sentry. Não mudar o conteúdo dos PDFs. Não guardar a senha do arquivo de backup.
- **Arquivos e objetos:** `src/services/baseService.ts`; `supabase/functions/_shared/logger.ts`; `supabase/functions/_shared/sentry.ts`; `src/main.tsx`; `src/services/backupService.ts`; `src/pages/BackupPage.tsx`; `src/services/exportService.ts`; `supabase/functions/assistente-ia/index.ts`; `src/components/dashboard/ProximasAtividadesCard.tsx`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste do redator: evento com CPF, e-mail, salário e conta fictícios sai sem nenhum deles, no front e nas edges
  - [ ] Teste Deno: texto com CPF enviado ao assistente-ia chega ao provedor simulado mascarado
  - [ ] Teste: cada export/PDF listado chama registrarAcessoPII uma vez
  - [ ] SQL: exportação manual de teste gera 1 linha em backup_logs e ela aparece após recarregar a tela
  - [ ] Teste: o card de atividades não contém o tipo do afastamento
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E052 na seção 7 → resolvido (E052)
- **Evidência a anexar:** Saída dos testes, linha de backup_logs do teste e evento do Sentry com dado fictício já limpo.
- **Rollback:** Reverter a PR e republicar as versões anteriores das edges tocadas.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E053 — Validar toda entrada não confiável: arquivos, links, filtros e documentos

- **Rastreio:** `AUD-16-2`, `seguranca--0432`, `seguranca--0431`, `seguranca--0357`, `seguranca--0367`, `seguranca--0317`, `seguranca--0433`, `seguranca--0806`, `seguranca--0918`, `seguranca--1227` e mais 7 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E051, E055, E060, E064, E066, E067, E068 e mais 10 (CSV)
- **Objetivo de negócio:** Arquivo disfarçado, link malicioso ou CNPJ inválido são barrados antes de entrar no sistema.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** admissao-publica valida a extensão e grava o tipo informado pelo cliente (AUD-16-2). src/utils/fileSignature.ts já verifica a assinatura do arquivo, mas só o AfastamentoDocumentManager e o uploadValidation usam. O CNPJ em schemas/empresa.ts:5 só confere tamanho. encryptionService.ts não tem uso fora de teste e traz um validateCNPJ falso (0806). O CPF em colaboradorFormSchema.ts já confere dígito.
- **Escopo, fazer:**
  1. admissao-publica: conferir os primeiros bytes contra PDF, JPEG e PNG e gravar o tipo derivado deles (AUD-16-2).
  2. Usar um validador único (assinatura, tamanho, nome) nos demais envios: admissão, ponto, despesas, documentos, contabilidade, medidas disciplinares, foto de perfil, SST, portal, férias, afastamento e treinamentos (0918, 1226).
  3. safeUrl.ts:22-36: casos do ID 0432 e tratamento de URL inválida sem derrubar a tela; validar o destino de volta em integrations/lovable/index.ts:13 (0431, 0444).
  4. Filtros .or(): escapar valores em cnabService.ts:1250 e no isSafeOrExpression do bridge, com o caso do ID 0357 como regressão (0362, 0367).
  5. Listar as funções SQL com EXECUTE dinâmico e corrigir por migration separada as que não usarem %I/%L ou USING (0316 ⚠ confirmar se há alguma).
  6. passwordPolicy: rejeitar valor que não seja texto (0433). CNPJ com dígito verificador em schemas/empresa.ts e CPF no schema de contratação, reaproveitando o mesmo util (0317, 0318).
  7. Remover encryptionService.ts e seu teste (0493, 0806).
  8. Testes negativos: arquivo com assinatura trocada, compactado suspeito, nome com caminho e campo extra no corpo (1227).
- **Escopo, NÃO fazer:** Não contratar antivírus agora (D48). Não revalidar arquivos já guardados. Não trocar o provedor de upload.
- **Arquivos e objetos:** `supabase/functions/admissao-publica/index.ts`; `src/utils/fileSignature.ts`; `src/utils/safeUrl.ts`; `src/services/cnabService.ts`; `supabase/functions/external-db-bridge/validation.ts`; `src/schemas/empresa.ts`; `src/services/encryptionService.ts`; `src/integrations/lovable/index.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Request de admissão com conteúdo diferente da extensão retorna 400/415; PDF, JPEG e PNG reais retornam sucesso
  - [ ] grep: todo .upload( em src passa pelo validador único, com exceções listadas na PR
  - [ ] Teste: safeHref devolve "#" para os casos do 0432 e assertAllowedUrl não quebra com URL inválida
  - [ ] Teste: valor com vírgula e parêntese em filtro não altera a consulta (front e bridge)
  - [ ] Teste: CNPJ com dígito errado é recusado no formulário de empresa
  - [ ] grep encryptionService em src retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 17 IDs de E053 na seção 7 → resolvido (E053)
- **Evidência a anexar:** Status das requests, saída dos testes e tabela tela × validador.
- **Rollback:** Reverter a PR e republicar as versões anteriores de admissao-publica e do bridge.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E054 — Concluir a proteção dos dados bancários já iniciada no banco

- **Rastreio:** `banco-migr-0793`, `banco-migr-0799`, `banco-migr-1618`, `folha-paga-0606`, `seguranca--0988`
- **Onda · ordem:** 2 · depois de E025, E026, E047 · paralelizável com E048, E051, E052, E055, E059, E060, E062, E064 e mais 17 (CSV)
- **Objetivo de negócio:** Conta e PIX dos colaboradores ficam protegidos também dentro do banco, sem parar o pagamento.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A proteção foi começada e a auditoria registra o que falta para concluí-la: ver os IDs desta etapa. O pagamento por CNAB e PIX e a ficha do colaborador leem esses dados, por isso a ordem dos passos importa.
- **Escopo, fazer:**
  1. Medir em produção, só com contagens, quantas linhas estão em cada estágio e se a chave do cofre existe; registrar apenas números.
  2. Mapear toda leitura desses campos (telas, serviços e funções de remessa) e passar para a leitura protegida, com papel conferido e registro de quem viu.
  3. Completar o preenchimento protegido das linhas antigas e comparar linha a linha, sem imprimir valor.
  4. Em migration separada, com o retorno testado, concluir a retirada citada nos IDs.
  5. Repetir uma remessa de teste e conferir que o arquivo sai igual ao anterior.
- **Escopo, NÃO fazer:** Não escrever valor, trecho ou exemplo real em PR, log ou teste. Não fazer a retirada no mesmo dia da troca de leitura. Não incluir CPF (segue adiado em D48).
- **Arquivos e objetos:** objetos citados nos IDs (⚠ confirmar definição atual); supabase/migrations/ (novas + .verify.sql); `src/services/cnabService.ts`; `supabase/functions/cnab-remessa/`; `supabase/functions/pix-lote/`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de cada migration
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Cópia do estado anterior registrada e restauração testada em banco descartável
  - [ ] Contagem de linhas protegidas = total de linhas com dado
  - [ ] Arquivo de remessa de teste idêntico ao gerado antes da mudança (comparação por SHA-256)
  - [ ] Usuário sem papel de RH recebe erro ao pedir o dado; a leitura do RH gera linha de acesso
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: banco-migr-0793, banco-migr-0799, banco-migr-1618, folha-paga-0606, seguranca--0988 → resolvido (E054)
- **Evidência a anexar:** Contagens antes e depois, comparação do arquivo de teste e saída do .verify.sql, sem nenhum valor.
- **Rollback:** Voltar a leitura anterior por PR de reversão; a retirada só ocorre depois de prova de que o dado protegido volta ao original.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E055 — Simulador de 13º deixa de mostrar "R$ NaN" e o simulador de custo para de cobrar RAT e terceiros em dobro

- **Rastreio:** `folha-paga-0055`, `folha-paga-0211`, `folha-paga-0215`, `folha-paga-0216`, `folha-paga-0565`, `folha-paga-0701`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E056 e mais 26 (CSV)
- **Objetivo de negócio:** Quem simula 13º ou custo de um funcionário vê um número certo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useCalcular13Salario chama montarPayload13Salario(dados) sem empresa, então vai um identificador fictício e quem não é admin recebe 403. A resposta da edge é snake_case (valor_bruto_integral, adiantamento_1_parcela, data_limite_pagamento) e Simulador13Dialog lê camelCase: aparece "R$ NaN" e data inválida. SimuladorWhatIf.tsx:28-31,42-55 parte de INSS patronal 27,8% e ainda soma RAT 2% e terceiros 5,8%. A fonte certa por empresa já existe em src/lib/encargosPatronais.ts (aliquotasPatronais).
- **Escopo, fazer:**
  1. Passar a empresa atual e um colaborador real ao payload do 13º e tipar a resposta com o schema da edge.
  2. Mostrar bruto, 1ª e 2ª parcela, INSS, IRRF e data limite a partir dos campos reais.
  3. Permitir informar a média de variáveis (hoje fixa em 0) até E059 calculá-la sozinha.
  4. Trocar os percentuais do What-if por aliquotasPatronais(empresa), com regime e RAT×FAP visíveis e editáveis.
  5. Carregar salário e benefícios de um colaborador real no What-if e permitir excluir simulação salva em HistoricoSimulacoesDialog.
- **Escopo, NÃO fazer:** Não persistir 13º em folha (E136). Não criar simulador novo de folha, aumento ou promoção (D48).
- **Arquivos e objetos:** `src/components/folha/Simulador13Dialog.tsx`; `src/hooks/useCalcular13Salario.ts`; `src/hooks/calculo13Payload.ts`; `src/components/folha/SimuladorWhatIf.tsx`; `src/components/folha/HistoricoSimulacoesDialog.tsx`; `src/lib/encargosPatronais.ts`
- **Checklist de conclusão:**
  - [ ] Teste do diálogo com a resposta real da edge: nenhum texto "NaN" ou "Invalid Date" no DOM
  - [ ] Requisição do 13º leva o empresa_id da empresa atual e responde 200 com usuário RH
  - [ ] Teste do What-if no lucro real com RAT 2% e terceiros 5,8%: soma dos encargos patronais = 27,8% do salário
  - [ ] Teste do What-if com empresa do simples_nacional usa as alíquotas de aliquotasPatronais e não 27,8%
  - [ ] Excluir uma simulação salva remove a linha da lista e do banco
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: folha-paga-0055, folha-paga-0211, folha-paga-0215, folha-paga-0216, folha-paga-0565, folha-paga-0701 → resolvido (E055)
- **Evidência a anexar:** Saída do vitest e captura dos dois simuladores com os números.
- **Rollback:** Reverter o PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E056 — Tela da folha e compliance sem selo fabricado: etapas reais, conferência do hash e memória de cálculo

- **Rastreio:** `folha-paga-0655`, `folha-paga-0657`, `folha-paga-0800`, `folha-paga-0501`, `folha-paga-0503`, `folha-paga-0514`, `folha-paga-0787`, `folha-paga-0278`, `folha-paga-0290`, `folha-paga-0391` e mais 6 (seção 7)
- **Onda · ordem:** 2 · depois de E019, E020, E047 · paralelizável com E048, E051, E052, E055, E059, E060, E062, E064 e mais 18 (CSV)
- **Objetivo de negócio:** O RH só vê "auditado" ou "íntegro" quando o sistema de fato conferiu, e entende como cada desconto foi calculado.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** FolhaPagamentoPage.tsx:366-367 exibe sempre "Cálculo Auditado / Portaria 671" e folhaResumo.ts:54,69-72 dá todas as etapas como feitas assim que existe folha. FolhaCompliancePage.tsx:278-281 pinta o escudo verde sem recalcular o hash; auditCalculation e verifyCalculationIntegrity (src/calculators/auditHelper.ts) não têm chamador. A faixa de INSS e IRRF é o texto fixo "Progressiva" (:~350). FolhaDashboard.tsx:39 lança o erro da consulta e a tela não o mostra.
- **Escopo, fazer:**
  1. Remover o selo fixo; mostrar "conferido" só com o resultado de uma verificação real e a data dela.
  2. Derivar cada etapa de fonte própria: ponto, eventos, benefícios, cálculo, fechamento e pagamento.
  3. Uma só receita de hash entre banco e _shared/integrityHash.ts, com verificador no servidor chamado pela tela de compliance e pelo fechamento; refazer o hash ao reabrir e fechar.
  4. Sinalizar holerite assinado cujo hash não bate com o item recalculado.
  5. Memória por colaborador: INSS por faixa, IRRF (base, dependentes, redutor) e FGTS (8% ou 2%), com os valores do motor.
  6. Estado de erro com tentar de novo no FolhaDashboard e testes de FolhaCompliancePage; ligar ou apagar o auditHelper.
- **Escopo, NÃO fazer:** Não citar Portaria 671 como certificação do cálculo. Não recalcular folha fechada para fazer o hash bater.
- **Arquivos e objetos:** `src/pages/FolhaPagamentoPage.tsx`; `src/pages/folhaResumo.ts`; `src/pages/FolhaCompliancePage.tsx`; `src/components/folha/FolhaComposicao.tsx`; `src/components/folha/FolhaPipeline.tsx`; `src/components/folha/FolhaDashboard.tsx`; `supabase/functions/_shared/integrityHash.ts`; `src/calculators/auditHelper.ts`; função enforce_folha_pagamento_hash (migration com .verify.sql)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança do gatilho de hash da folha no banco
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] rg "Portaria 671" src/pages/FolhaPagamentoPage.tsx retorna 0
  - [ ] Teste: folha com hash adulterado mostra "não confere" e folha íntegra mostra "conferido" com data
  - [ ] Teste: folha sem ponto e sem eventos não marca essas etapas como concluídas
  - [ ] Teste: soma das faixas da memória de INSS = inss_mes do item, em centavos
  - [ ] Teste: erro na consulta do FolhaDashboard renderiza mensagem e botão de tentar de novo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 16 IDs de E056 na seção 7 → resolvido (E056)
- **Evidência a anexar:** Saída dos testes e capturas da folha e do compliance nos dois estados.
- **Rollback:** Reverter o PR, republicar a edge anterior e migration de volta da função de hash.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E057 — Regras que faltam no motor: admissão e demissão no mês, sem salário, DSR completo e rubricas únicas

- **Rastreio:** `folha-paga-0498`, `folha-paga-0499`, `folha-paga-0521`, `folha-paga-0497`, `folha-paga-0732`, `folha-paga-0783`, `folha-paga-0770`, `folha-paga-0796`, `folha-paga-0791`, `folha-paga-0500` e mais 7 (seção 7)
- **Onda · ordem:** 2 · depois de E021, E031, E047 · paralelizável com E048, E051, E055, E060, E064, E066, E067, E068 e mais 12 (CSV)
- **Objetivo de negócio:** Quem entrou, saiu ou faltou no mês recebe o valor devido, e não o salário cheio.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** calcular-folha seleciona só status ativo e não lê data_admissao nem data_desligamento: admitido no dia 20 recebe o mês inteiro e demitido no mês some. Sem salário cadastrado, processa com 0. O DSR incide só sobre hora extra e não cai com falta injustificada. Os códigos divergem: a edge emite 1012/1013 para periculosidade e insalubridade, src/constants/rubricas.ts usa 1005/1006, folhaCalc.ts:176 usa 1011/1012 para 13º, e nenhum deles existe em rubricas_folha. RubricasPage só lista as da empresa e esconde as globais.
- **Escopo, fazer:**
  1. Salário proporcional (/30) para admissão e desligamento na competência, reaproveitando calcularProRata, ou exclusão com aviso quando já houver rescisão.
  2. Pular colaborador sem salário, registrar em auditoria e devolver a lista na resposta; devolver também aviso de férias no período.
  3. DSR sobre hora extra, adicional noturno e comissões, com feriados nacionais e locais, e perda do DSR da semana com falta injustificada.
  4. Uma tabela única de códigos compartilhada entre edge e front, sem colisão (1012, 1050), e carga em rubricas_folha dos códigos que faltam com incidências.
  5. RubricasPage passa a mostrar as globais em modo leitura; teste da tela.
- **Escopo, NÃO fazer:** Não calcular a rescisão (área esocial/fiscal). Não alterar rubrica de folha já fechada. Carga de rubricas global segue por migration canônica com aprovação.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql + .verify.sql; `supabase/functions/calcular-folha/index.ts`; `src/constants/rubricas.ts`; `src/utils/folhaCalc.ts`; `src/calculators/trabalhista-base.ts`; `src/pages/RubricasPage.tsx`; tabela rubricas_folha
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a carga de rubricas globais
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] deno test: admissão em 16/11 com salário 3.000,00 gera 1.500,00 de salário
  - [ ] deno test: desligado na competência aparece proporcional ou na lista de avisos, nunca ausente sem aviso
  - [ ] Colaborador sem salário vem em `pulados` na resposta e não tem linha em folha_itens
  - [ ] deno test: 1 falta injustificada desconta o dia e o DSR da semana
  - [ ] SELECT dos códigos emitidos pela edge contra rubricas_folha retorna 0 códigos sem cadastro e 0 duplicados
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 17 IDs de E057 na seção 7 → resolvido (E057)
- **Evidência a anexar:** Saída dos testes com valores e SELECT de rubricas.
- **Rollback:** Republicar a edge anterior; rubricas novas podem ficar inativas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E058 — Encargos do empregador por empresa (regime, RAT×FAP e terceiros) na folha, nas provisões e no painel

- **Rastreio:** `folha-paga-0738`, `folha-paga-0332`, `folha-paga-0700`, `folha-paga-0821`, `folha-paga-0388`, `folha-paga-0037`, `folha-paga-0052`, `folha-paga-0189`
- **Onda · ordem:** 2 · depois de E006, E021, E047 · paralelizável com E048, E051, E060, E064, E066, E067, E068, E069 e mais 11 (CSV)
- **Objetivo de negócio:** O custo total da folha e as provisões usam a alíquota de cada empresa, com um só número em todas as telas.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Hoje há três contas diferentes: calcular-provisoes (:26-32) fixa RAT 3%, provisionar_holerite aplica 34,8% com RAT 1% sem olhar o regime, e o painel usa outra. Uma empresa é do Simples e outra do lucro real, e ambas já têm rat, fap e terceiros cadastrados. calcular-folha não grava total_inss_patronal.
- **Escopo, fazer:**
  1. Levar aliquotasPatronais para módulo compartilhado e usá-lo em calcular-folha, calcular-provisoes e provisionar_holerite (migration).
  2. Gravar INSS patronal, RAT×FAP e terceiros no cabeçalho e expor um resumo por competência para a tela da folha.
  3. Provisões com base real da folha (variáveis incluídas) e casos de referência; teste Deno do handler.
- **Escopo, NÃO fazer:** Não recalcular provisões de folha fechada. Não mexer nas tabelas de INSS e IRRF por ano, que são da E006.
- **Arquivos e objetos:** `supabase/functions/calcular-folha/index.ts`; `supabase/functions/calcular-provisoes/index.ts`; `src/lib/encargosPatronais.ts`; função provisionar_holerite
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration de provisionar_holerite
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Teste: empresa do Simples e do lucro real produzem encargos iguais aos de aliquotasPatronais nos três cálculos
  - [ ] SELECT: total_inss_patronal > 0 na folha de teste do lucro real
  - [ ] `rg "0.348" src supabase/functions` retorna 0 linhas fora de teste
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E058 na seção 7 → resolvido (E058)
- **Evidência a anexar:** Saída dos testes, SELECT do cabeçalho e resultado do .verify.sql.
- **Rollback:** Republicar as edges anteriores e migration de volta da função.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E059 — Média de horas extras, noturno e comissões calculada sozinha para férias, 13º e rescisão

- **Rastreio:** `folha-paga-0779`, `folha-paga-0762`, `folha-paga-0704`, `folha-paga-0044`, `folha-paga-0185`
- **Onda · ordem:** 2 · depois de E021, E047 · paralelizável com E048, E049, E051, E054, E055, E056, E060, E064 e mais 18 (CSV)
- **Objetivo de negócio:** Quem faz hora extra ou recebe comissão deixa de receber férias e 13º só sobre o salário fixo.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** calcular-ferias/index.ts:152-172 soma horas do ponto com Number(intervalo do Postgres), que dá NaN e vira 0: a média sai sempre zerada. O 13º depende de alguém digitar o valor e o simulador manda 0. eventos_variaveis (comissões, adicionais lançados) não entra na média. calcularMedias existe em src/calculators, com teste e sem chamador; _shared/pgInterval.ts já existe no servidor.
- **Escopo, fazer:**
  1. Criar módulo compartilhado de médias: horas extras e noturnas convertidas por _shared/pgInterval.ts e valorizadas pela hora atual, mais eventos variáveis com incidência.
  2. Período de cada direito: 12 meses aquisitivos para férias, meses do ano civil para 13º, 12 últimos para rescisão.
  3. Usar o módulo em calcular-ferias e calcular-13-salario; o valor digitado passa a ser só um ajuste com motivo.
  4. Devolver na resposta a memória da média (meses, horas, valores) para a tela mostrar.
  5. Apagar calcularMedias do front ou fazê-la usar o mesmo módulo.
- **Escopo, NÃO fazer:** Não reabrir férias já pagas. O uso na rescisão fica na edge da área fiscal: aqui entregar só o módulo e o contrato.
- **Arquivos e objetos:** `supabase/functions/calcular-ferias/index.ts`; `supabase/functions/calcular-13-salario/index.ts`; `supabase/functions/_shared/pgInterval.ts`; supabase/functions/_shared/mediasVariaveis.ts (novo); `src/calculators/beneficios.ts`
- **Checklist de conclusão:**
  - [ ] deno test: 10 h extras por mês em 12 meses resulta em média de 10 h e valor > 0 (hoje 0)
  - [ ] deno test: intervalo "02:30:00" converte para 2,5 h
  - [ ] deno test: comissão lançada em eventos_variaveis entra na média do 13º do ano
  - [ ] POST em calcular-ferias de colaborador com hora extra devolve a memória da média com os meses usados
  - [ ] rg "calcularMedias" src não acha função sem chamador
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: folha-paga-0044, folha-paga-0185, folha-paga-0704, folha-paga-0762, folha-paga-0779 → resolvido (E059)
- **Evidência a anexar:** Saída dos testes e resposta JSON com a memória da média.
- **Rollback:** Republicar as edges anteriores.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E060 — Benefícios: tela, dossiê e portal passam a ler as adesões que existem de verdade

- **Rastreio:** `beneficios-0241`, `beneficios-0216`, `beneficios-0206`, `beneficios-0009`, `beneficios-0015`, `beneficios-0309`, `beneficios-0150`, `beneficios-0160`, `beneficios-0046`, `beneficios-0039` e mais 4 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 28 (CSV)
- **Objetivo de negócio:** As 74 adesões já cadastradas aparecem com custo certo para o RH e para o próprio colaborador.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As adesões estão em beneficios_colaboradores (74 linhas, ligada a beneficios); beneficios_colaborador e tipos_beneficio têm 0 linhas. Mas beneficioService.listComAdesao pede beneficios_colaborador(count), sem chave estrangeira com beneficios, o que quebra a consulta; BeneficiosTab do dossiê lê as tabelas vazias; PortalPage.tsx:83-90 procura beneficios.colaborador_id. O formulário oferece os tipos "transporte, alimentacao, saude, vida, outros" (useBeneficios.ts:46), diferentes dos 8 tipos usados no banco (vale_transporte, plano_saude…).
- **Escopo, fazer:**
  1. Adotar beneficios + beneficios_colaboradores como modelo único em service, lista, painel, dossiê e portal; remover as leituras das tabelas vazias.
  2. Corrigir a contagem e o custo por adesão ativa, com teste que use o formato real da resposta.
  3. Validar que benefício e colaborador são da mesma empresa ao vincular (ver beneficios-0150).
  4. Criar src/constants/tiposBeneficio.ts com os tipos do banco e rótulos, e usá-lo no formulário e nos gráficos.
  5. Ligar a exclusão na lista, com bloqueio quando houver adesão ativa.
  6. Testes de BeneficioFormPage e do schema, e spec de criar, editar, aderir e excluir.
- **Escopo, NÃO fazer:** Não apagar as tabelas vazias: a limpeza no banco é da área banco. Não calcular desconto em folha aqui (E061).
- **Arquivos e objetos:** `src/services/beneficioService.ts`; `src/hooks/useBeneficios.ts`; `src/pages/BeneficiosPage.tsx`; `src/pages/BeneficioFormPage.tsx`; `src/components/colaborador-detalhes/BeneficiosTab.tsx`; `src/pages/PortalPage.tsx`; src/constants/tiposBeneficio.ts (novo)
- **Checklist de conclusão:**
  - [ ] Soma das adesões na tela = SELECT COUNT(*) de beneficios_colaboradores ativos da empresa
  - [ ] Dossiê e portal de um colaborador de teste com 2 adesões mostram as 2
  - [ ] rg "tipos_beneficio|beneficios_colaborador\b" src retorna 0 fora de tipos gerados e testes
  - [ ] Teste: vincular colaborador de outra empresa é recusado
  - [ ] Spec de benefícios passa: criar com tipo vale_transporte, editar, aderir e excluir
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E060 na seção 7 → resolvido (E060)
- **Evidência a anexar:** Saída dos testes, SELECT de contagem e capturas da lista e do dossiê.
- **Rollback:** Reverter o PR; nenhum dado é alterado.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E061 — A folha desconta os benefícios das adesões reais: VT até 6%, parte do colaborador, coparticipação e convênio

- **Rastreio:** `beneficios-0252`, `VA-21`, `beneficios-0238`, `beneficios-0147`, `beneficios-0217`, `beneficios-0242`, `folha-paga-0382`, `beneficios-0316`, `beneficios-0045`
- **Onda · ordem:** 2 · depois de E021, E047, E060 · paralelizável com E048, E051, E055, E064, E066, E067, E068, E069 e mais 11 (CSV)
- **Objetivo de negócio:** O desconto de benefícios no holerite passa a seguir o que cada pessoa contratou.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D08
- **Contexto mínimo:** calcular-folha lê beneficios_colaborador + tipos_beneficio (0 linhas) e, sem achar nada, cai em vales_transporte e vales_alimentacao (também vazias) com 20% fixo de coparticipação. Na prática, hoje nenhum benefício é descontado, embora haja 74 adesões com valor_colaborador cadastrado por tipo. A tela de Convênios mostra "Saldo Utilizado" (ConveniosPage.tsx:479) e esse valor nunca vai para a folha. A regra de negócio depende de D08.
- **Escopo, fazer:**
  1. Ler beneficios_colaboradores + beneficios na edge e descontar valor_colaborador por adesão ativa na competência.
  2. VT: descontar o menor entre 6% do salário-base e o custo do vale, com a regra legal na descrição.
  3. VT, VA e VR proporcionais a dias efetivos (faltas, férias, afastamento, admissão), com periodicidade explícita (dia ou mês) no benefício.
  4. Coparticipação de plano de saúde como percentual ou valor do próprio benefício, sem 20% fixo, com lançamento de uso no mês.
  5. Convênio e seguro: descontar o saldo utilizado da competência e zerá-lo só no fechamento.
  6. Uma única função de VT para a edge e a tela; remover o ramo legado.
- **Escopo, NÃO fazer:** Não descontar benefício retroativo. Não aplicar em produção sem a resposta de D08. Não alterar folha fechada.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql + .verify.sql; `supabase/functions/calcular-folha/index.ts`; supabase/functions/_shared/beneficiosFolha.ts (novo); tabelas beneficios, beneficios_colaboradores e convenios_colaboradores (saldo_utilizado); `src/pages/ConveniosPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a coluna de periodicidade e o desconto em folha real
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] deno test: salário 2.000,00 com VT de 220,00 desconta 120,00; salário 5.000,00 desconta 220,00
  - [ ] deno test: 10 dias de férias reduzem VT e VA na proporção dos dias úteis
  - [ ] Folha de teste: soma dos descontos de benefício = soma esperada das adesões do colaborador
  - [ ] rg "Legacy" supabase/functions/calcular-folha/index.ts retorna 0
  - [ ] Saldo de convênio de teste vira desconto no holerite e zera só após fechar
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E061 na seção 7 → resolvido (E061)
- **Evidência a anexar:** Saída dos testes e holerite de teste com as rubricas de benefício.
- **Rollback:** Republicar a edge anterior; folhas abertas podem ser recalculadas.
- **Se travar:** Sem resposta à D08: Construir e testar com a opção A em folha de teste, sem ligar em folha real. Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E062 — Batida offline com a hora de Brasília: hoje a sincronização grava a hora de Londres (UTC)

- **Rastreio:** `ponto-jorn-0503`, `VA-05`, `seguranca--1481`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E051, E054, E055, E056, E060, E064 e mais 18 (CSV)
- **Objetivo de negócio:** A batida feita sem internet entra no dia e na hora certos, sem 3 horas a mais no espelho.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O aparelho envia new Date().toISOString(), que é UTC (PontoClockRegister.tsx:271, usePontoOffline.ts:45, PontoKioskPage.tsx:235). Na edge, separarTimestampDataHora (supabase/functions/_shared/timestamp.ts:17) recorta data e hora do texto, sem converter: batida às 08:00 vira 11:00, e às 21:30 cai no dia seguinte. A janela retroativa de 72 h/30 dias, a duplicidade e a ordem já estão no código (conflitoBatida.ts, janelaPontoOffline.ts); falta confirmar que essa versão é a publicada (VA-05).
- **Escopo, fazer:**
  1. Em _shared/timestamp.ts, quando o texto tiver Z ou deslocamento (+hh:mm), converter o instante para America/Sao_Paulo com Intl.DateTimeFormat antes de separar data e hora; sem deslocamento, manter como hora local.
  2. Manter o timestamp original em device_metadata.offline_timestamp e preencher timestamp_dispositivo e timezone na linha gravada.
  3. Conferir que deduplicação, ordem por dia e retorno da edge usam a data já convertida.
  4. Remover partirTimestamp de janelaRetroativa.ts se continuar sem uso, junto com o caso de teste correspondente.
  5. Acrescentar testes Deno: 11:00Z vira 08:00; 00:30Z vira 21:30 do dia anterior; "2026-11-20 08:00" fica igual; -02:00 de 2018 respeitado.
  6. Publicar por canonical-edge-functions.yml e registrar a versão no ar.
- **Escopo, NÃO fazer:** Não mudar o formato que o aparelho envia (há filas antigas guardadas); não reescrever batidas passadas: a única linha do banco veio do relógio.
- **Arquivos e objetos:** `supabase/functions/_shared/timestamp.ts`; `supabase/functions/_shared/timestamp.test.ts`; `supabase/functions/processar-ponto-offline/index.ts`; `supabase/functions/processar-ponto-offline/janelaRetroativa.ts`
- **Checklist de conclusão:**
  - [ ] deno test supabase/functions/_shared/timestamp.test.ts supabase/functions/processar-ponto-offline termina com 0 failed e os 4 casos novos
  - [ ] Batida de teste enviada às HH:MM de Brasília grava essa mesma hora em batidas_ponto (diferença menor que 2 minutos)
  - [ ] Batida de teste com mais de 30 dias volta em rejected_fora_da_janela (prova da VA-05 no ar)
  - [ ] Versão publicada de processar-ponto-offline tem data posterior ao merge
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-05, ponto-jorn-0503, seguranca--1481 → resolvido (E062)
- **Evidência a anexar:** Saída do deno test, versão da edge e o retorno JSON das duas batidas de teste.
- **Rollback:** Republicar a versão anterior da edge pelo canonical-edge-functions.yml.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E063 — Quiosque de ponto: terminal cadastrado pelo RH, PIN obrigatório e fim da localização inventada

- **Rastreio:** `ponto-jorn-0498`, `ponto-jorn-0616`, `ponto-jorn-0501`, `ponto-jorn-0563`, `ponto-jorn-0415`, `ponto-jorn-0253`, `ponto-jorn-0505`, `ponto-jorn-0308`
- **Onda · ordem:** 2 · depois de E029, E047, E062 · paralelizável com E048, E051, E055, E060, E064, E066, E067, E068 e mais 12 (CSV)
- **Objetivo de negócio:** Ninguém marca ponto no lugar de um colega só sabendo a matrícula, e cada batida aponta um terminal conhecido.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D16
- **Contexto mínimo:** O quiosque ainda não valida o terminal nem exige PIN em todos os casos, e a tela inventa uma localização quando não há GPS (src/pages/PontoKioskPage.tsx). Detalhes: ver ponto-jorn-0498, 0616 e 0501. Já existe um modelo pronto para copiar: token por unidade com revogação em ponto_rep_dispositivos/gerar_token_coletor_ponto.
- **Escopo, fazer:**
  1. Migration: tabela ponto_terminais (empresa, nome, token_hash, ativo, revogado_em, ultimo_uso) com RLS só para RH, e RPCs para gerar e revogar token, no padrão do coletor; exigir_pin_quiosque passa a true por padrão e nas 2 empresas.
  2. Tela do RH, junto de Regras de Ponto (InlineTabs.tsx), para cadastrar e revogar terminal e ver quem está sem PIN.
  3. PontoKioskPage: pedir o token na primeira vez, recusar terminal não cadastrado ou revogado, exigir sempre o PIN, voltar à tela inicial após 20 segundos sem uso e enviar localização vazia quando não houver GPS.
  4. Edge processar-ponto-offline: aceitar lote de quiosque só com token válido e assinar com chave derivada desse token; sem chave válida, recusar com 401 em vez de aceitar sem conferir.
  5. pontoOfflineService.ts: usar chave aleatória não exportável guardada no IndexedDB para cifrar a fila e remover LEGACY_KEY após migrar.
  6. Testes: PIN certo e errado, terminal revogado, fila offline e reenvio repetido.
- **Escopo, NÃO fazer:** Não ligar a obrigatoriedade antes de o RH cadastrar os PINs; não descartar fila offline já guardada: a leitura antiga vale por uma versão; não publicar segredo em código.
- **Arquivos e objetos:** `src/pages/PontoKioskPage.tsx`; `src/pages/__tests__/PontoKioskPage.test.tsx`; `src/services/pontoOfflineService.ts`; `supabase/functions/processar-ponto-offline/index.ts`; `src/components/settings/InlineTabs.tsx`; `public.verificar_pin_quiosque`; `public.empresas.exigir_pin_quiosque`; public.ponto_terminais (nova)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de criar a tabela e ligar o PIN obrigatório
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM empresas WHERE exigir_pin_quiosque IS NOT TRUE retorna 0
  - [ ] grep -n 'KIOSK_GEO_FIXO' src/pages/PontoKioskPage.tsx não devolve nada
  - [ ] POST em processar-ponto-offline com terminal revogado responde 401
  - [ ] grep -n 'LEGACY_KEY' src/services/pontoOfflineService.ts não devolve nada, ou aparece só na função de migração com data de remoção
  - [ ] Testes de PontoKioskPage cobrem PIN inválido, terminal revogado e fila offline e passam no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E063 na seção 7 → resolvido (E063)
- **Evidência a anexar:** Runs dos dois workflows canônicos, resposta 401 e consulta das empresas.
- **Rollback:** Migration que volta exigir_pin_quiosque a false; revogar os terminais; republicar a edge anterior.
- **Se travar:** Sem resposta à D16: Preparar a etapa com o PIN obrigatório e não ligar em produção; o quiosque segue como hoje, com o risco registrado. Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E064 — Indicadores de férias e absenteísmo corretos: contagem no banco, PDF sem número copiado e gráfico mensal

- **Rastreio:** `ferias-afa-0265`, `ferias-afa-0105`, `ferias-afa-0318`, `ferias-afa-0104`, `ferias-afa-0084`, `ferias-afa-0106`, `ferias-afa-0121`, `ferias-afa-0406`, `ferias-afa-0111`, `ponto-jorn-0121` e mais 3 (seção 7)
- **Onda · ordem:** 2 · depois de E031, E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 25 (CSV)
- **Objetivo de negócio:** O dono e o RH param de ver "0 vencidas" quando há férias em dobra, e enxergam a evolução das ausências.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O indicador Vencidas conta ferias com status vencida (FeriasPage.tsx:162), que não existe em nenhuma das 15 linhas, enquanto periodos_aquisitivos tem 12 períodos marcados em dobra. Os demais indicadores somam só a página carregada (155-161). O PDF de férias troca apenas o total e copia o resto (FeriasRelatorioDialog.tsx:56-61, comentário "Mock update"). O absenteísmo usa 22 dias úteis fixos (DashboardPage.tsx:185), sem gráfico nem relatório, apesar de existir calendario_eh_dia_util no banco. O histórico de férias não tem tela, e os 28 feriados cadastrados são de uma só das 2 empresas.
- **Escopo, fazer:**
  1. Criar em feriasService uma contagem por status com consulta count por empresa e trocar os indicadores da página.
  2. Indicador Vencidas: contar em v_ferias_alertas_criticos as severidades de dobra, com atalho para o cartão que já existe, sem incluir período gozado ou pago.
  3. FeriasRelatorioDialog: recalcular todos os números a partir de filteredData e remover o comentário de mock.
  4. Cartão no painel inicial com próximas férias (30 dias) e pedidos aguardando aprovação.
  5. Absenteísmo: dias úteis reais do mês pela função de calendário, filtro por empresa, gráfico de 12 meses e relatório por departamento e colaborador com CSV em /relatorios, a partir de vw_kpi_absenteismo, faltas e afastamentos.
  6. Aba Férias da ficha: ligar "Ver todos" (onVerTodosMarcos) ao histórico, lido de ferias_audit_log ou dos períodos.
  7. Avisar em Feriados quando a empresa ativa não tiver nenhum feriado cadastrado no ano.
  8. Testes da FeriasPage (indicadores, filtros, vazio) e do gráfico.
- **Escopo, NÃO fazer:** Não gravar o status vencida em ferias; não criar view nem tabela; não mostrar motivo de saúde no relatório por colaborador.
- **Arquivos e objetos:** `src/pages/FeriasPage.tsx`; `src/services/feriasService.ts`; `src/components/ferias/FeriasKPIs.tsx`; `src/components/ferias/FeriasRelatorioDialog.tsx`; `src/pages/DashboardPage.tsx`; `src/pages/ColaboradorDetalhesPage.tsx`; `src/components/colaborador-detalhes/FeriasResumoTab.tsx`; `src/pages/FeriadosPage.tsx`; `public.v_ferias_alertas_criticos`; `public.vw_kpi_absenteismo`
- **Checklist de conclusão:**
  - [ ] O número Vencidas na tela é igual a SELECT count(*) FROM v_ferias_alertas_criticos WHERE severidade='DOBRA_VENCIDA' da empresa, descontados os períodos gozados e pagos
  - [ ] grep -n 'Mock' src/components/ferias/FeriasRelatorioDialog.tsx não devolve nada
  - [ ] grep -n '\* 22' src/pages/DashboardPage.tsx não devolve nada
  - [ ] Teste do PDF com filtro aplicado confere pendentes, aprovadas, em gozo e abono do conjunto filtrado
  - [ ] src/pages/__tests__/FeriasPage.test.tsx passa no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 13 IDs de E064 na seção 7 → resolvido (E064)
- **Evidência a anexar:** Print dos indicadores ao lado das consultas e PDF de exemplo com dados fictícios.
- **Rollback:** Reverter a PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E065 — Apurar GPS, FGTS e DCTFWeb no servidor a partir da folha fechada

- **Rastreio:** `AUD-11-2`, `AUD-11-4`, `esocial-fi-0373`, `esocial-fi-0567`, `esocial-fi-0609`, `esocial-fi-0612`, `edge-funct-0141`, `folha-paga-0121`
- **Onda · ordem:** 2 · depois de E021, E033, E047 · paralelizável com E048, E049, E051, E054, E055, E056, E060, E064 e mais 18 (CSV)
- **Objetivo de negócio:** Os valores a recolher passam a bater com os holerites, em vez de partir do salário de cadastro.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A DARF já usa folha_itens (gerar-guias/baseDarf.ts), mas GPS e FGTS ainda somam colaboradores.salario_base (gerar-guias/index.ts, laço sobre colaboradores ativos). A folha pode estar só calculada, sem bloqueio. aliquotasPatronais.ts zera a contribuição patronal de todo Simples, inclusive Anexo IV, embora empresas.simples_anexo exista. Na DCTFWeb o usuário digita os débitos (GerarDctfWebDialog.tsx) e a edge aceita o valor recebido.
- **Escopo, fazer:**
  1. Criar um módulo de apuração em supabase/functions/_shared que leia folha_itens da folha mensal fechada (ou paga): INSS retido = soma de inss_mes, FGTS = soma de fgts_mes, IRRF = soma de irrf_mes, base patronal a partir de detalhes.detalheEventos e das incidências das rubricas.
  2. Em gerar-guias, usar essa apuração para GPS e FGTS e responder 409 com mensagem clara quando não houver folha fechada; retirar a estimativa por cadastro.
  3. Em aliquotasPatronais, ler simples_anexo: Anexo IV paga patronal e RAT; demais anexos ficam zerados; sem anexo informado, recusar.
  4. Em dctfweb e fgts-digital, montar débitos e total no servidor e ignorar valor do cliente; manter ajuste manual apenas com justificativa registrada na auditoria.
  5. Na tela, trocar a digitação por conferência dos valores apurados e mostrar a folha usada.
  6. Testar com casos de horas extras, faltas, pensão, 13º e Simples Anexo III e IV.
- **Escopo, NÃO fazer:** Não transmitir nada a órgão; não alterar o cálculo da folha; não reemitir guia paga; não mudar status da folha.
- **Arquivos e objetos:** `supabase/functions/gerar-guias/index.ts`; `supabase/functions/gerar-guias/aliquotasPatronais.ts`; `supabase/functions/gerar-guias/baseDarf.ts`; `supabase/functions/dctfweb/index.ts`; `supabase/functions/fgts-digital/index.ts`; `src/components/obrigacoes/GerarDctfWebDialog.tsx`; `src/pages/ObrigacoesFiscaisPage.tsx`
- **Checklist de conclusão:**
  - [ ] `grep -n "salario_base" supabase/functions/gerar-guias/index.ts` retorna 0 linhas
  - [ ] Teste Deno: FGTS da guia é igual à soma de fgts_mes dos itens, em centavos
  - [ ] Teste Deno: competência com folha aberta ou só calculada devolve 409 e não grava
  - [ ] Teste Deno: Simples Anexo IV gera patronal maior que zero; Anexo III gera zero
  - [ ] Teste Deno: débito enviado pelo cliente com valor diferente do apurado não é gravado
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E065 na seção 7 → resolvido (E065)
- **Evidência a anexar:** Saída dos testes e comparação guia × soma dos holerites de uma competência em ambiente de teste.
- **Rollback:** Republicar as versões anteriores das três edges e reverter a PR.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E066 — Seguro-desemprego: tabela vigente, média de 3 salários e número da solicitação

- **Rastreio:** `rescisao-d-0078`, `rescisao-d-0091`, `rescisao-d-0166`, `rescisao-d-0170`, `rescisao-d-0171`, `rescisao-d-0253`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** O valor informado ao colaborador desligado deixa de vir de uma tabela vencida.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** FAIXAS_SEGURO_DESEMPREGO_2026 (src/calculators/tabelas.ts:121) traz comentário de salário mínimo de R$ 1.518,00 e limites que, segundo a auditoria, são de 2024; a mesma cópia está em calcular-rescisao/motor.ts:38. A "média" é o salário atual (motor.ts:269) e as parcelas são só 4 ou 5, da 1ª solicitação (motor.ts:295).
- **Escopo, fazer:**
  1. Buscar a resolução oficial vigente em 2026, registrar número e data no código e corrigir as faixas nos dois motores, por ano (como já é feito com o salário mínimo) e falhando quando o ano não tiver tabela.
  2. Receber os 3 últimos salários, quantidade de meses trabalhados na janela legal e número da solicitação (1ª, 2ª, 3ª ou mais); sem esses dados, exibir "estimativa indisponível".
  3. Calcular carência e número de parcelas conforme a Lei 7.998/90, art. 4º, e a elegibilidade pelo tipo de desligamento.
  4. Pré-preencher os salários a partir da folha quando o colaborador for importado.
  5. Mostrar na tela os dados que o RH usa no portal Empregador Web e um campo para anotar que o requerimento foi enviado.
- **Escopo, NÃO fazer:** Não emitir requerimento nem integrar com o governo; não incluir o seguro no líquido da rescisão.
- **Arquivos e objetos:** `src/calculators/tabelas.ts`; `src/utils/rescisaoCalc.ts`; `src/calculators/rescisao.ts`; `supabase/functions/calcular-rescisao/motor.ts`; `src/components/calculadoraRescisao/ResultadoRescisao.tsx`
- **Checklist de conclusão:**
  - [ ] Constante das faixas cita número e data da resolução e os dois motores têm os mesmos valores (teste de igualdade)
  - [ ] Teste: 1ª solicitação com 11 meses é inelegível; com 12 meses é elegível
  - [ ] Teste: 2ª e 3ª solicitação usam carência e parcelas próprias
  - [ ] Teste: média de 3 salários diferentes muda o valor da parcela
  - [ ] Teste: justa causa e pedido de demissão devolvem inelegível
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: rescisao-d-0078, rescisao-d-0091, rescisao-d-0166, rescisao-d-0170, rescisao-d-0171, rescisao-d-0253 → resolvido (E066)
- **Evidência a anexar:** Link da resolução oficial e saída dos testes.
- **Rollback:** Reverter a PR e republicar a edge anterior.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E067 — Gerador de documentos: tirar o contrato paralelo e passar termos e declarações para modelos com cópia guardada

- **Rastreio:** `VA-33`, `documentos-0008`, `documentos-0009`, `documentos-0079`, `documentos-0130`, `documentos-0241`, `documentos-0268`, `documentos-0338`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** Todo documento entregue ao colaborador sai de um modelo aprovado e fica registrado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D22
- **Contexto mínimo:** GeradorDocumentosPage.tsx:24 tem modelos fixos no código; o "Contrato de Trabalho" (linhas 132-157) é um segundo contrato, com cláusulas próprias, e só baixa o arquivo (linha 286), sem registro. Os filtros de categoria (linha 322) não fazem nada. A rota em App.tsx:325 não exige perfil de RH. O caminho oficial é contrato_templates (5 modelos) + gerar-contrato-pdf. A tabela documento_templates existe com isolamento por empresa e 0 linhas, sem tela.
- **Escopo, fazer:**
  1. Remover o modelo contrato_trabalho e apontar para o contrato oficial na admissão
  2. Proteger a rota com a mesma guarda de permissão das telas de RH
  3. Ler os demais modelos de documento_templates; cadastrar pela tela (listar, criar, editar, inativar) os que hoje são fixos
  4. Incluir modelos de admissão: ficha de registro, termo de opção de VT, termo de salário-família e termo de privacidade, com campos do cadastro
  5. Fazer o filtro por categoria funcionar
  6. Ao gerar, salvar o PDF no bucket documentos e criar a linha em documentos do colaborador; falha ao salvar impede o "gerado com sucesso"
  7. Teste da página: gerar, filtrar, erro ao salvar
- **Escopo, NÃO fazer:** Não usar IA para escrever cláusula, não mudar contrato_templates, não criar tabela nova; o texto jurídico dos termos é do RH.
- **Arquivos e objetos:** `src/pages/GeradorDocumentosPage.tsx`; src/App.tsx (rota gerador-documentos); src/services/tabelas/documentosService.ts (documentoTemplatesService); tabelas documento_templates e documentos; src/pages/__tests__/GeradorDocumentosPage.test.tsx (novo)
- **Checklist de conclusão:**
  - [ ] grep -n "contrato_trabalho" src/pages/GeradorDocumentosPage.tsx retorna 0 linhas
  - [ ] Usuário sem perfil de RH que abre /gerador-documentos vê acesso negado (teste de rota passa)
  - [ ] SELECT count(*) FROM documento_templates WHERE ativo retorna 8 ou mais após o cadastro
  - [ ] Gerar 1 declaração de teste cria 1 linha em documentos com storage_path preenchido
  - [ ] npx vitest run GeradorDocumentosPage passa com pelo menos 3 casos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E067 na seção 7 → resolvido (E067)
- **Evidência a anexar:** Lista dos modelos cadastrados (nome e categoria) e saída do vitest
- **Rollback:** Revert da PR; modelos ficam inativos em documento_templates
- **Se travar:** Sem resposta à D22: Tirar só o contrato de trabalho do Gerador Docs e manter o resto como está até você responder. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E068 — Ficha e lista de colaboradores: mostrar dado real, erro de verdade e filtro que funciona

- **Rastreio:** `colaborado-0319`, `colaborado-0615`, `colaborado-0716`, `colaborado-0737`, `colaborado-0746`, `colaborado-0747`, `colaborado-0782`, `colaborado-0807`, `colaborado-0809`, `colaborado-0820` e mais 9 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 28 (CSV)
- **Objetivo de negócio:** O RH para de decidir em cima de "nenhum" quando o sistema só não conseguiu ler.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** ColaboradorDetalhesPage.tsx:402 mostra "Nenhum associado" fixo no lugar do gestor. FinanceiroResumoCards.tsx:88-105 ignora falha de consulta e exibe vazio ou alerta falso; ContasBancariasTab.tsx:81 também. O bloco Competências (DesenvolvimentoProfissionalCard.tsx:166-182) sempre fica vazio porque não existe tabela de nota por colaborador. ColaboradorFilters.tsx:54 oferece "Inativo", valor que o banco não tem, e omite "Pendente". A lista de próximos eventos não abre completa.
- **Escopo, fazer:**
  1. Resumo da ficha: gestor real (gestor do departamento ou supervisor_id), saldo de banco de horas, afastamento ativo e percentual de cadastro preenchido
  2. Expor isError no agregado financeiro e usar FalhaConsulta nos 4 cards e na lista de contas; excluir conta passa a filtrar por empresa e avisar sucesso/erro
  3. Remover o bloco Competências e o hook useCompetenciasColaborador até existir fonte
  4. Passar onVerTodosProximosEventos no uso de HistoricoColaborador
  5. Trocar "inativo" por "pendente" no filtro e alinhar o tipo status de entities.ts:58 ao enum do banco
  6. Exportar os componentes da lista no index.ts e testar filtro, limpar filtros e opção Pendente
- **Escopo, NÃO fazer:** Não criar tabela de competências nem redesenhar as abas; há PRs de design abertas (#1877, #1995, #1996): rebasear, não duplicar.
- **Arquivos e objetos:** `src/pages/ColaboradorDetalhesPage.tsx`; `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx`; `src/components/colaborador-detalhes/ContasBancariasTab.tsx`; `src/components/colaborador-detalhes/desenvolvimento/DesenvolvimentoProfissionalCard.tsx`; `src/components/colaboradores/ColaboradorFilters.tsx`; `src/types/entities.ts`
- **Checklist de conclusão:**
  - [ ] grep -rn "Nenhum associado" src/pages/ColaboradorDetalhesPage.tsx só aparece dentro de condição de gestor ausente
  - [ ] Teste com consulta de contas em erro mostra o texto de falha e nenhum alerta de pendência
  - [ ] grep -rn "useCompetenciasColaborador" src retorna 0 linhas
  - [ ] grep -n "value=\"inativo\"" src/components/colaboradores/ColaboradorFilters.tsx retorna 0 linhas e "pendente" retorna 1
  - [ ] Teste "Ver todos" de próximos eventos abre o diálogo
  - [ ] npm run typecheck termina com exit 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E068 na seção 7 → resolvido (E068)
- **Evidência a anexar:** Saída dos testes e captura da ficha com dado de teste
- **Rollback:** Revert da PR
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E069 — Organograma e seletor de empresa: isolar por empresa e permitir montar a hierarquia

- **Rastreio:** `VA-64`, `colaborado-0314`, `colaborado-0323`, `colaborado-0465`, `colaborado-0466`, `colaborado-0494`, `colaborado-0553`, `colaborado-0622`, `colaborado-0626`, `colaborado-0627` e mais 1 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E052, E053, E054, E055, E056 e mais 27 (CSV)
- **Objetivo de negócio:** Cada empresa vê só o próprio organograma, e o RH consegue montar quem responde a quem.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useOrganograma.ts:25-26 busca departamentos sem filtro de empresa, com comentário que diz que a coluna não existe (ela existe). Os colaboradores já são filtrados (linha 40). NovoDepartamentoDialog não tem departamento pai, gestor nem responsável, embora as colunas existam e DepartamentosPage.tsx:121 as leia. EmpresaContext.tsx:28 monta a lista a partir de ue.empresa, que a função get_my_user_empresas não devolve, então a lista fica vazia. Não há como escolher a empresa padrão e EmpresaSwitcher não é usado.
- **Escopo, fazer:**
  1. Filtrar departamentos por empresa_id e usar enabled: !!empresaId; apagar o comentário falso
  2. Incluir departamento pai, gestor e responsável no diálogo, só da mesma empresa, bloqueando ciclo
  3. Montar empresas do contexto e dos dois seletores cruzando vínculos com todasEmpresas por empresa_id
  4. Adicionar "definir como padrão" no seletor, chamando definirEmpresaPadrao
  5. Renderizar EmpresaSwitcher (consolidado/única) só quando houver mais de uma empresa ativa
  6. Renomear um dos dois EmpresaSelector e remover a criação/edição de empresa sem uso em useEmpresas
  7. Em UsuariosPage, mostrar por padrão só quem tem vínculo com a empresa atual (admin_list_profiles devolve todos)
- **Escopo, NÃO fazer:** Não criar conceito de matriz/filial, não alterar policies.
- **Arquivos e objetos:** `src/hooks/useOrganograma.ts`; `src/components/departamentos/NovoDepartamentoDialog.tsx`; `src/contexts/EmpresaContext.tsx`; `src/components/empresa/EmpresaSelector.tsx`; `src/components/layout/EmpresaSelector.tsx`; `src/components/layout/EmpresaSwitcher.tsx`; `src/hooks/useEmpresas.ts`; `src/pages/UsuariosPage.tsx`
- **Checklist de conclusão:**
  - [ ] Teste de useOrganograma prova chamada .eq(empresa_id) em departamentos e nenhuma busca sem empresa
  - [ ] Teste do diálogo grava departamento_pai_id e recusa o próprio departamento ou descendente como pai
  - [ ] Teste do EmpresaContext com 2 vínculos devolve 2 empresas com nome
  - [ ] Clicar em "definir como padrão" chama set_own_default_empresa 1 vez (teste)
  - [ ] grep -rnE "function EmpresaSelector" src retorna 1 linha
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E069 na seção 7 → resolvido (E069)
- **Evidência a anexar:** Saída do vitest e captura do organograma com 2 níveis
- **Rollback:** Revert da PR; hierarquia gravada permanece e não afeta outras telas
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E070 — Tela de admissões do RH: status verdadeiro do WhatsApp, documento validável e etapas com pré-requisito

- **Rastreio:** `VA-14`, `admissao-o-0080`, `admissao-o-0152`, `admissao-o-0175`, `admissao-o-0181`, `admissao-o-0213`, `admissao-o-0255`, `admissao-o-0278`, `admissao-o-0320`, `admissao-o-0333` e mais 2 (seção 7)
- **Onda · ordem:** 2 · depois de E018, E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** O RH enxerga o que de fato foi enviado e não avança uma admissão faltando algo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** contratacaoService.enviarWhatsApp grava "enviado" mesmo quando o envio falhou e só abriu a conversa no Zapp. Em DetalhesAdmissaoDialog.tsx:197 o item do checklist só vira "validado" ou "pendente", mas os botões Validar/Rejeitar exigem "enviado" (linha 1141): nunca aparecem. No kanban, qualquer etapa aceita qualquer salto (AdmissoesKanban.tsx, handleDragEnd). A mesma etapa tem nomes diferentes em 3 lugares e os cards da auditoria não mostram o percentual já calculado.
- **Escopo, fazer:**
  1. Gravar status "enviado" só com sucesso do provedor e "aberto_manual" quando abrir o Zapp; a tela diz "confirme o envio no Zapp"
  2. Montar o status do item com documentos_admissao (enviado) e liberar validar/rejeitar para quem gere RH, inclusive foto
  3. Definir pré-requisito por etapa: exame com ASO, assinatura com contrato gerado, conclusão com contrato assinado e S-2200 criado; faltando algo, avisar e não mover
  4. Usar ETAPA_LABELS de admissoesComum.ts no kanban e em GestaoCandidatos
  5. Mostrar pctSucesso, pctPendentes e pctFalhas nos cards da auditoria
  6. Trocar gradient por tone nos dois MetricCard e remover TONE_GRADIENT e imports mortos de AdmissoesPage.tsx:5
- **Escopo, NÃO fazer:** Não transmitir S-2200 real nem mudar o motor de workflow; não refazer layout (PRs #1879 e #1957 abertas).
- **Arquivos e objetos:** `src/services/contratacaoService.ts`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx`; `src/components/admissoes/AdmissoesKanban.tsx`; `src/components/admissoes/kanbanComum.ts`; `src/components/admissoes/GestaoCandidatos.tsx`; `src/components/admissoes/AuditoriaAdmissoesContent.tsx`; `src/components/admissoes/AdmissoesDashboard.tsx`
- **Checklist de conclusão:**
  - [ ] Teste com envio em falha grava status aberto_manual e nenhum "enviado"
  - [ ] Teste com documento enviado mostra Validar e Rejeitar para perfil de RH
  - [ ] Teste: arrastar para "concluída" sem contrato assinado não chama concluir e mostra o motivo
  - [ ] grep -rn "TONE_GRADIENT" src/components/admissoes retorna 0 linhas
  - [ ] grep -n "const ETAPA_LABELS" src/components/admissoes/GestaoCandidatos.tsx retorna 0 linhas
  - [ ] Cards Sucesso, Pendentes e Falhas exibem "%" no teste de render
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E070 na seção 7 → resolvido (E070)
- **Evidência a anexar:** Saída do vitest das telas de admissão
- **Rollback:** Revert da PR
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E071 — Cadastro e importação: recusar telefone, CEP, RG, CTPS, CNPJ e data inválidos e contar o que entrou de verdade

- **Rastreio:** `colaborado-0193`, `colaborado-0202`, `colaborado-0209`, `colaborado-0214`, `colaborado-0215`, `colaborado-0313`, `colaborado-0404`, `colaborado-0443`, `colaborado-0537`, `colaborado-0653` e mais 28 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** Erro de digitação é barrado na tela, e a importação informa quantos realmente entraram.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** CPF e PIS já são validados por src/lib/documentos.ts. Telefone, CEP, RG, CTPS e datas continuam texto livre em colaboradorFormSchema.ts e schemas/colaborador.ts; empresa.ts aceita CNPJ só pelo tamanho (a PR rascunho #1980 trata disso). ImportacaoPage.tsx:43-49 mostra como "sucesso" as linhas validadas, não as gravadas: useImportacaoColaboradores conta certo e descarta o número. A tela promete "Excel ou CSV" e aceita só .xlsx. contarHistorico não considera mensagens de WhatsApp, que impedem a exclusão no banco.
- **Escopo, fazer:**
  1. Adicionar em documentos.ts validadores de telefone (DDD, 10/11 dígitos), CEP, RG, CTPS, CBO de 6 dígitos e data real AAAA-MM-DD, com mensagem em português
  2. Ligar aos schemas de colaborador, empresa, admissão, dependente, cargo, sindicato e feriado; aproveitar ou concluir a #1980 para CNPJ
  3. Remover as cópias em hooks/validators.ts, masks.ts e encryptionService.ts sem uso
  4. importar() devolve {gravados, falhas com motivo}; a página usa esse retorno; validar PIS e e-mail do arquivo
  5. Aceitar .csv pelo mesmo parser ou trocar o texto para "Excel (.xlsx)"
  6. Limitar pageSize em colaboradorService.listar
  7. Incluir whatsapp_mensagens_logs em contarHistorico
  8. Consultar 1 CNPJ e 1 CEP públicos em produção e registrar a resposta
  9. Testes dos schemas
- **Escopo, NÃO fazer:** Não reescrever dados já gravados nem mudar o banco; campo opcional vazio continua aceito.
- **Arquivos e objetos:** `src/lib/documentos.ts`; `src/pages/colaboradorFormSchema.ts`; src/schemas/colaborador.ts, empresa.ts, cargo.ts, admissao.ts, colaboradorDetalhes.ts; `src/hooks/useImportacaoColaboradores.ts`; `src/pages/ImportacaoPage.tsx`; `src/utils/importacao/parser.ts`; `src/services/colaboradorService.ts`
- **Checklist de conclusão:**
  - [ ] npx vitest run src/schemas src/lib termina com 0 failed e cobre 1 caso válido e 1 inválido por campo
  - [ ] Teste: 3 linhas válidas com 1 falha no banco mostram 2 importadas e 1 erro
  - [ ] grep -rn "isValidCNPJ\|validateRG" src --include=*.ts só encontra a fonte única ou 0 linhas
  - [ ] Arquivo .csv de teste importa, ou grep "CSV" src/pages/ImportacaoPage.tsx retorna 0
  - [ ] consultarCNPJ e consultarCEP respondem 200 com dado público
  - [ ] listar({pageSize: 5000}) usa no máximo o teto definido (teste)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 38 IDs de E071 na seção 7 → resolvido (E071)
- **Evidência a anexar:** Saída do vitest e as 2 respostas de consulta
- **Rollback:** Revert da PR
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E072 — Gateway de dados: avisar lista cortada em 100 linhas e devolver o erro certo de tempo esgotado

- **Rastreio:** `AUD-14-5`, `edge-funct-0139`, `edge-funct-0526`, `edge-funct-0511`, `edge-funct-0499`, `edge-funct-0531`, `edge-funct-0322`, `edge-funct-0509`, `edge-funct-0502`, `integracoe-0280` e mais 7 (seção 7)
- **Onda · ordem:** 2 · depois de E038, E047 · paralelizável com E048, E049, E051, E054, E055, E056, E060, E064 e mais 18 (CSV)
- **Objetivo de negócio:** O usuário deixa de ver lista incompleta como se fosse completa, e entende quando a consulta demorou demais.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Sem limite informado, o gateway devolve só 100 linhas (external-db-bridge/index.ts:645) e não avisa. Já há tabelas maiores que isso: notificacoes 480, registros_ponto 121, historico_alertas 103. Tempo esgotado numa consulta volta como erro 400 "Falha na consulta", porque só a exceção vira 504 (index.ts:822) e o supabase-js devolve o erro sem lançar. A ordenação aceita "coluna.desc.nullsfirst" na validação, mas repassa o texto inteiro para query.order (index.ts:691). As respostas de erro usam cabeçalho CORS fixo (index.ts:29 e :230).
- **Escopo, fazer:**
  1. No select sem limite, pedir uma linha a mais e devolver has_more=true quando houver corte; incluir limit aplicado na resposta.
  2. No client.ts, repassar has_more e registrar aviso com o nome da tabela; expor o dado a quem chamou.
  3. Levantar com grep os services sem .limit/.range nas tabelas com mais de 80 linhas hoje e paginar essas telas, começando por notificacoes, registros_ponto, historico_alertas e escalas_trabalho.
  4. Tratar erro de tempo esgotado devolvido (não lançado) em select, insert, update, delete e rpc com 504 QUERY_TIMEOUT.
  5. Separar nome da coluna, direção e nulls antes de chamar query.order.
  6. Usar getCorsHeaders(req) em jsonError e jsonOk; mascarar também CPF/CNPJ com pontuação e aplicar a máscara aos textos de erro da telemetria.
  7. No client.ts, aceitar AbortSignal e cortar a chamada após 20 s; não mandar a chave pública como Bearer quando não há sessão.
  8. Remover parseCursor (validation.ts:37-60), que nenhum código usa, e registrar que a paginação oficial é por offset.
  9. Trocar o timeout.test.ts, que é ignorado sem BRIDGE_URL, por teste com cliente simulado; cobrir single com 0, 1 e várias linhas e os quatro valores de countMode.
- **Escopo, NÃO fazer:** Não aumentar o padrão de 100 nem o teto de 1000 (index.ts:32). Não afrouxar listas de tabela/RPC, CSRF ou limite por minuto. Não criar cache de leitura autenticada.
- **Arquivos e objetos:** `supabase/functions/external-db-bridge/index.ts`; `supabase/functions/external-db-bridge/validation.ts`; `supabase/functions/external-db-bridge/request-schema.ts`; `supabase/functions/external-db-bridge/timeout.test.ts`; `supabase/functions/_shared/rpc-error-logging.ts`; `src/integrations/supabase/client.ts`; ⚠ confirmar: services das telas de notificações, ponto e alertas
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança no gateway external-db-bridge (regra 8)
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste do gateway: select de 101 linhas sem limite devolve 100 linhas e has_more=true
  - [ ] Teste do gateway: erro AbortError devolvido pelo cliente simulado gera status 504 e código QUERY_TIMEOUT
  - [ ] Teste do gateway: order "created_at.desc.nullsfirst" chama order com coluna "created_at", ascending=false e nullsFirst=true
  - [ ] `grep -rn parseCursor supabase/functions` devolve 0 linhas e nenhum teste do gateway aparece como ignored
  - [ ] Na tela Notificações de um usuário com mais de 100 registros, a segunda página carrega (print com total)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 17 IDs de E072 na seção 7 → resolvido (E072)
- **Evidência a anexar:** Saída do deno test e do vitest, print da segunda página de Notificações, resposta JSON com has_more.
- **Rollback:** Reverter a PR e republicar a versão anterior do gateway; o cliente ignora has_more ausente.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E073 — Login com Gov.br: esconder o botão sem credencial e completar o protocolo de segurança

- **Rastreio:** `integracoe-0450`, `integracoe-0488`, `integracoe-0389`, `integracoe-0426`, `integracoe-0495`, `integracoe-0624`, `integracoe-0373`, `integracoe-0299`, `integracoe-0622`, `VA-44` e mais 2 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E051, E054, E055, E056, E060, E064 e mais 18 (CSV)
- **Objetivo de negócio:** Ninguém clica num botão de login que só devolve erro, e o acesso fica pronto para quando a credencial chegar.
- **Tipo:** integração · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D38
- **Contexto mínimo:** O botão Gov.br aparece sempre em src/pages/LoginPage.tsx:608, mas a função responde 503 "Gov.br não configurado" sem GOVBR_CLIENT_ID, e docs/prod-readiness.md registrou a chave ausente. A assinatura do token, o emissor, a validade e o nonce já são conferidos (auth-gov-br/idToken.ts, com teste). Falta o PKCE: a URL de autorização não leva code_challenge (auth-gov-br/index.ts, get_auth_url). A troca do código não tem repetição, e só identidade e token têm teste, não o fluxo.
- **Escopo, fazer:**
  1. Criar a ação "status" em auth-gov-br que devolve apenas {configurado:true|false} e mostrar o botão só quando true.
  2. Acrescentar PKCE S256 sem mudar o banco: derivar o code_verifier no servidor por HMAC do state com o GOVBR_CLIENT_SECRET, mandar code_challenge na autorização e code_verifier na troca.
  3. Repetir a busca das chaves públicas e do perfil em erro 5xx; na troca do código, repetir só quando a conexão falhar antes de haver resposta.
  4. Teste Deno do handler com gov.br simulado: status, autorização, retorno válido, state vencido, state já usado e nonce trocado.
  5. Reescrever README.md da função: secrets, endereço de retorno real (/auth/callback do site), homologação e produção, níveis bronze/prata/ouro e onde ficam gravados; tirar WEBHOOK_SECRET, que a função não usa.
  6. Se D38 for obter a credencial: após o cadastro, fazer 1 login real e conferir o certificado do endereço de retorno.
- **Escopo, NÃO fazer:** Não criar mTLS, que só é preciso se o SERPRO exigir. Não guardar o token do Gov.br. Não mudar a regra de vínculo por CPF (govbrIdentity.ts).
- **Arquivos e objetos:** `src/pages/LoginPage.tsx`; `src/pages/AuthCallbackPage.tsx`; `supabase/functions/auth-gov-br/index.ts`; `supabase/functions/auth-gov-br/idToken.ts`; `supabase/functions/auth-gov-br/README.md`; `DOCS_GOVBR.md`; ⚠ confirmar: supabase/functions/auth-gov-br/index.test.ts (novo)
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Com GOVBR_CLIENT_ID ausente, POST {action:"status"} responde 200 com configurado=false
  - [ ] Teste vitest: LoginPage sem configuração não renderiza o texto "Gov.br"
  - [ ] Teste Deno: a URL gerada contém code_challenge_method=S256 e a troca envia code_verifier correspondente
  - [ ] Teste Deno: state já usado responde 400 e nonce trocado não cria sessão
  - [ ] `grep -c WEBHOOK_SECRET supabase/functions/auth-gov-br/README.md` devolve 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E073 na seção 7 → resolvido (E073)
- **Evidência a anexar:** Saída dos testes, print da tela de login sem o botão, resposta da ação status.
- **Rollback:** Reverter a PR e republicar auth-gov-br; o login por e-mail e senha não é tocado.
- **Se travar:** Sem resposta à D38: Seguir com (A): esconder o botão, sem apagar nada. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E074 — Tirar números e pessoas de demonstração das telas de Pesquisas de Clima e Desempenho

- **Rastreio:** `avaliacao--0291`, `avaliacao--0113`, `avaliacao--0087`, `avaliacao--0018`, `avaliacao--0015`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** O dono e o RH deixam de ver variação inventada como se fosse resultado real da empresa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Responder pesquisa e ver resultado por pergunta já existem (PR #1022: ResponderPesquisaDialog, ResultadosPesquisa, PortalPesquisasTab). Mas os cartões do topo de /pesquisas-clima mostram em produção "+25%", "+100%", "+12 p.p." e "+10", que são texto fixo em src/components/pesquisas/pesquisasComum.ts:296 (VARIACAO_INDICADORES), sem nenhum histórico por trás. No Desempenho sobram blocos marcados TEMPORÁRIO, que só ligam em desenvolvimento: 15 colaboradores fictícios somados no Nine-Box (NineBoxTab.tsx:13 e :141), percentual falso de PDI (PdiCard.tsx:15, embora o progresso real já exista na coluna progresso) e o painel OrigemHomologacao (AvaliacaoPage.tsx:68).
- **Escopo, fazer:**
  1. Remover VARIACAO_INDICADORES e as passagens variacao={...} em PesquisasClimaPage.tsx (:437, :445 e as demais); IndicadorPesquisa.tsx já trata variacao como opcional, então o selo some.
  2. Remover nineBoxMock.ts e o bloco aplicarMockNineBox do NineBoxTab, seguindo a instrução do cabeçalho do próprio nineBoxMock.ts (:17).
  3. Remover pdiProgressoMock.ts, o uso em PdiCard.tsx e o teste PdiProgressoMock.test.tsx.
  4. Remover OrigemHomologacao.tsx, seu teste, o uso em AvaliacaoPage.tsx e a variável VITE_HOMOLOG_ORIGEM de .env.example e src/vite-env.d.ts.
  5. Atualizar docs/protegido/desempenho-layout.baseline.json só se npm run verificar:layout acusar âncora removida.
- **Escopo, NÃO fazer:** Não criar tabela de histórico de pesquisas nem calcular variação. Não mexer em desempenhoMock.ts: o E2E sobe com VITE_DESEMPENHO_MOCK=true (playwright.config.ts:121).
- **Arquivos e objetos:** `src/components/pesquisas/pesquisasComum.ts`; `src/pages/PesquisasClimaPage.tsx`; `src/components/avaliacao/NineBoxTab.tsx`; `src/components/avaliacao/nineBoxMock.ts`; `src/components/avaliacao/PdiCard.tsx`; `src/components/avaliacao/pdiProgressoMock.ts`; `src/components/avaliacao/OrigemHomologacao.tsx`; `src/pages/AvaliacaoPage.tsx`
- **Checklist de conclusão:**
  - [ ] grep -rn "VARIACAO_INDICADORES" src devolve 0 linhas
  - [ ] grep -rnE "aplicarMockNineBox|pdiProgressoMock|OrigemHomologacao" src devolve 0 linhas
  - [ ] npx vitest run src/components/pesquisas src/components/__tests__/PdiCard.test.tsx termina com 0 falhas
  - [ ] Run do e2e.yml na branch ou na main após o merge com conclusão success (specs layout-protegido e ninebox-aprovacao)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: avaliacao--0015, avaliacao--0018, avaliacao--0087, avaliacao--0113, avaliacao--0291 → resolvido (E074)
- **Evidência a anexar:** Saída dos dois grep, resumo do vitest e link do run E2E; captura do topo de /pesquisas-clima sem os selos.
- **Rollback:** git revert do commit; nenhuma mudança de dado.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E075 — Fazer o menu Exames ler os ASOs reais e usar um único vocabulário de tipo e resultado

- **Rastreio:** `VA-26`, `sst-saude--0156`, `sst-saude--0151`, `sst-saude--0001`, `sst-saude--0013`, `sst-saude--0016`, `sst-saude--0054`, `sst-saude--0076`, `banco-migr-0526`, `sst-saude--0051` e mais 1 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 28 (CSV)
- **Objetivo de negócio:** O RH abre "Exames" e encontra os exames que existem, em vez de uma tela sempre vazia, e nenhum ASO com restrição fica fora do eSocial.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/ExamesPage.tsx lê e grava public.exames (:62, :100, :125, :167, :196), que tem 0 linhas; os exames reais estão em public.asos (6) e exames_agendamentos (6). O filtro por empresa já foi corrigido (PR #1181); falta a fonte certa. Conferido em 25/12: "apto com restrição" tem três grafias: apto_restricao (ExameFormDialog.tsx:21 e esocialEventosSST.ts:86), apto_com_restricao (ASOTab.tsx:126) e apto_com_restricoes (gatilho asos_validar_restricoes, AdminAsoWorkflowPage.tsx:133 e o dado gravado). O ASOTab ainda grava o tipo como "Admissional"/"Periódico", que o mapa do S-2220 não reconhece. O cartão da manhã (useMorningBriefing.ts:63) também conta a tabela vazia.
- **Escopo, fazer:**
  1. Criar src/constants/exames.ts com os 5 tipos do CHECK de exames_agendamentos (admissional, periodico, demissional, mudanca_funcao, retorno_trabalho) e os resultados apto, apto_com_restricoes, inapto, com rótulos; usar em ExamesPage, ExameFormDialog, ExameKPIs, ASOTab, AdminAgendamentoExamesPage e AdminAsoWorkflowPage.
  2. Criar schema Zod de ASO com esses valores, médico/CRM e, para apto_com_restricoes, descrição (mínimo 5 caracteres) e data-fim, que o gatilho do banco exige; aplicar no formulário de exames e no ASOTab.
  3. Criar src/services/exameService.ts (listar paginado, agregados, criar em rascunho, editar e excluir só em rascunho, sempre com empresa_id) sobre public.asos e trocar as chamadas diretas da ExamesPage.
  4. Trocar useMorningBriefing.ts para contar asos vencidos.
  5. Corrigir RES_ASO_POR_RESULTADO e TP_EXAME_POR_TIPO em esocialEventosSST.ts para o vocabulário único, aceitando as grafias antigas na leitura.
  6. Escrever src/pages/__tests__/ExamesPage.test.tsx (lista, filtro, criação, bloqueio de edição de ASO validado) e caso de restrição no teste do S-2220.
- **Escopo, NÃO fazer:** Não apagar a tabela exames (DDL) nem alterar ASO já emitido: os gatilhos de imutabilidade continuam valendo. Não criar arquivos de tipo separados se Tables<"asos"> bastar.
- **Arquivos e objetos:** `src/pages/ExamesPage.tsx`; `src/components/exames/ExameFormDialog.tsx`; `src/components/exames/ExameKPIs.tsx`; `src/components/colaborador-detalhes/ASOTab.tsx`; `src/components/dashboard/useMorningBriefing.ts`; `src/utils/esocialEventosSST.ts`; src/services/exameService.ts (novo); src/constants/exames.ts (novo)
- **Checklist de conclusão:**
  - [ ] grep -rn "from('exames')" src devolve 0 linhas
  - [ ] grep -rnE "apto_restricao|apto_com_restricao\b" src só encontra o mapa de compatibilidade de leitura
  - [ ] npx vitest run src/pages/__tests__/ExamesPage.test.tsx src/utils/__tests__ termina com 0 falhas
  - [ ] Em produção, /exames da empresa principal mostra o mesmo total de SELECT count(*) FROM asos WHERE empresa_id = <empresa>
  - [ ] Teste prova que ASO apto_com_restricoes gera S-2220 com resAso=1
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E075 na seção 7 → resolvido (E075)
- **Evidência a anexar:** Saída dos testes, contagem SQL ao lado da captura de /exames.
- **Rollback:** git revert; a tabela exames continua intacta.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E076 — Tela SST: anexar e abrir laudos, avisar erro do painel e encerrar incidente

- **Rastreio:** `VA-28`, `sst-saude--0149`, `sst-saude--0179`, `sst-saude--0021`, `sst-saude--0031`, `sst-saude--0074`, `sst-saude--0077`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E051, E052, E055, E059, E060, E062, E064 e mais 18 (CSV)
- **Objetivo de negócio:** PCMSO, LTCAT e PPP recebidos da clínica passam a ficar guardados e abrindo de verdade, e um incidente pode ser encerrado.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A aba Programas ganhou cadastro (SSTProgramasTab.tsx), mas falha em dois pontos: o bucket sst-programas só tem policy de leitura em produção (tenant_select_sst_programas; nenhuma de INSERT), então o envio do arquivo é recusado; e o botão Visualizar passa o caminho do bucket por safeHref (:260), que devolve "#", então nada abre. O campo aceita imagem, porém o bucket só aceita PDF. O Dashboard SST (AdminSstDashboardPage.tsx:22 e :32) não trata erro e gira para sempre se a consulta falhar. Incidente só pode ser criado: não há edição nem encerramento em SSTIncidentesTab. As entregas de EPI em SSTPage.tsx (consulta sst_entregas) não filtram por empresa.
- **Escopo, fazer:**
  1. Migration canônica com .verify.sql criando policies de INSERT e UPDATE no bucket sst-programas para quem gere RH da empresa dona da pasta (mesmo molde de curriculos_insert_empresa).
  2. Trocar o Visualizar por URL assinada de curta duração (reusar a função de src/services/sst/documentosTecnicosService.ts:44); sem arquivo, desabilitar o botão com o motivo no title.
  3. Restringir o campo de arquivo a application/pdf e gravar status "ativo", valor usado pelo índice uq_sst_programa_ativo e por gerar-pgr, no lugar de "vigente"; tratar o conflito de programa ativo do mesmo tipo com mensagem clara.
  4. Usar isError e refetch em AdminSstDashboardPage com EstadoErroConsulta.
  5. Adicionar em SSTIncidentesTab editar medidas tomadas e mudar status até encerrado (update com empresa_id) e um atalho para /admin/sst/cat quando o tipo exigir CAT.
  6. Filtrar epis_entregas por empresa_id na SSTPage.
  7. Testes: SSTPage (render e fluxo de incidente) e AdminSstDashboardPage (erro e sucesso).
- **Escopo, NÃO fazer:** Não gerar PCMSO nem PPP pelo sistema (ver decisão D25). Não abrir o bucket ao público nem dar DELETE.
- **Arquivos e objetos:** `src/components/sst/SSTProgramasTab.tsx`; `src/hooks/useSstProgramas.ts`; `src/pages/AdminSstDashboardPage.tsx`; `src/components/sst/SSTIncidentesTab.tsx`; `src/pages/SSTPage.tsx`; supabase/migrations/<timestamp>_storage_sst_programas_escrita.sql + .verify.sql (novos); storage.objects (policies do bucket sst-programas)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a policy de escrita do bucket
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND cmd='INSERT' AND with_check LIKE '%sst-programas%' devolve 1 ou mais
  - [ ] Teste de SSTProgramasTab prova que Visualizar chama createSignedUrl e não window.open("#")
  - [ ] Teste de AdminSstDashboardPage com rpc rejeitada mostra botão "Tentar novamente"
  - [ ] Teste prova UPDATE de sst_incidentes.status com filtro de empresa
  - [ ] npx vitest run src/components/sst src/components/__tests__/SSTProgramasTab.test.tsx src/pages/__tests__ termina com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E076 na seção 7 → resolvido (E076)
- **Evidência a anexar:** Run do canonical-migrations.yml, saída do SELECT, resumo dos testes e id do objeto enviado em teste na empresa E2E.
- **Rollback:** git revert do front; migration reversa com DROP das policies criadas.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E077 — Exportações: neutralizar fórmula nos CSVs que faltam e registrar toda exportação na trilha

- **Rastreio:** `relatorios-0604`, `relatorios-0288`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E050, E051, E055, E056, E057, E058, E059 e mais 24 (CSV)
- **Objetivo de negócio:** Arquivo exportado não executa fórmula escondida ao abrir no Excel, e o RH sabe quem baixou dados de pessoal.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O utilitário src/utils/csv.ts (csvEscapeCell/toCsv) já protege RelatoriosPage, backup, afastamentos, contratos gerados, regimento, telemetria e compliance. Ainda montam CSV sem proteção: src/components/recrutamento/analyticsRelatorio.ts:125 (Papa.unparse sem escapeFormulae), src/components/folha/RelatorioContabilDialog.tsx:90-100 (nome do colaborador concatenado) e, a confirmar pelo conteúdo, src/components/seguranca/RegressoesRlsPanel.tsx:34 e src/components/lgpd/TrilhaAcessoPiiTab.tsx:46. Nenhum de useExcelExport, usePDFExport e exportService registra auditoria; só RelatoriosPage chama auditoriaService.registrarEvento.
- **Escopo, fazer:**
  1. Trocar a montagem manual por csvEscapeCell/toCsv em analyticsRelatorio.ts e RelatorioContabilDialog.tsx; abrir os geradores de RegressoesRlsPanel e TrilhaAcessoPiiTab e aplicar o mesmo se não neutralizarem.
  2. Arquivos de lote bancário (FinanceiroBancarioPage.tsx:192, PagamentoBancarioWizard.tsx:52, CNABDialog.tsx): o banco lê o layout, então não prefixar célula; validar nome/descrição na origem (cnabService.generatePIXBatch) e recusar valor que comece com = + - @.
  3. Criar uma função única registrarExportacao({empresaId, origem, formato, linhas}) sobre auditoriaService.registrarEvento (acao EXPORT) e chamá-la dentro de useExcelExport, usePDFExport e exportService; remover a chamada duplicada de RelatoriosPage.
  4. Falha ao gravar a trilha avisa no logger e não bloqueia o download.
  5. Testes unitários: célula "=1+1" vira texto nos geradores alterados; os três exportadores chamam o registro uma vez.
- **Escopo, NÃO fazer:** Não mudar layout de colunas, separador ou nome de arquivo; não alterar o formato aceito pelo banco no lote PIX/CNAB; não gravar o conteúdo exportado na trilha, só a contagem. O limite de 5.000 linhas do envio por e-mail já falha com erro claro e fica como está.
- **Arquivos e objetos:** `src/utils/csv.ts`; `src/components/recrutamento/analyticsRelatorio.ts`; `src/components/folha/RelatorioContabilDialog.tsx`; src/components/seguranca/RegressoesRlsPanel.tsx ⚠ confirmar; src/components/lgpd/TrilhaAcessoPiiTab.tsx ⚠ confirmar; `src/services/cnabService.ts`; `src/hooks/useExcelExport.ts`; `src/hooks/usePDFExport.ts`; `src/services/exportService.ts`; `src/services/auditoriaService.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep -L "csvEscapeCell\|toCsv\|escapeFormulae" em analyticsRelatorio.ts e RelatorioContabilDialog.tsx não lista nenhum arquivo
  - [ ] Teste com nome "=HYPERLINK(1)" passa nos dois geradores (npx vitest run dos arquivos → 0 falhas)
  - [ ] Teste dos 3 exportadores confirma exatamente 1 registro EXPORT por download
  - [ ] SQL em produção após um export real: linha com acao EXPORT, empresa e contagem criada nos últimos 10 minutos
  - [ ] Arquivo de lote PIX gerado antes e depois, com a mesma folha, tem diff vazio
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: relatorios-0288, relatorios-0604 → resolvido (E077)
- **Evidência a anexar:** Saída dos testes, linha da trilha (sem dado pessoal) e diff do lote PIX.
- **Rollback:** Reverter a PR; nenhum dado é alterado.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E078 — Dashboard e Executivo: contar só a empresa selecionada e com os status que o banco usa

- **Rastreio:** `VA-60`, `relatorios-0279`, `relatorios-0281`, `relatorios-0289`, `relatorios-0278`, `relatorios-0435`, `relatorios-0452`, `relatorios-0579`, `outros-0793`, `relatorios-0229` e mais 4 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E052, E053, E054, E055, E056 e mais 23 (CSV)
- **Objetivo de negócio:** Quem administra mais de uma empresa deixa de ver números misturados, e ajustes de ponto e assinaturas pendentes aparecem.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** useDashboardStats só filtra empresa_id nas duas consultas de folha; colaboradores, férias, banco_horas, admissões, desligamentos e departamentos vão sem filtro (src/pages/DashboardPage.tsx:95-170). usePendencias tem chave de cache sem empresa, não filtra e descarta os erros (DashboardPage.tsx:232-258). vw_kpi_turnover nem tem coluna empresa_id no banco. O Executivo filtra ajuste de ponto por status "enviado" (useExecutiveDashboard.ts), valor que o CHECK do banco não aceita, e fixa assinaturas em 0 (DashboardExecutivoPage.tsx:776). useOrganograma lê departamentos sem empresa e com enabled:true (useOrganograma.ts:23-28), embora departamentos.empresa_id exista. Produção tem 2 empresas.
- **Escopo, fazer:**
  1. Adicionar .eq("empresa_id", empresaAtualId) em todas as consultas de useDashboardStats e usePendencias; em vw_kpi_absenteismo a coluna já existe.
  2. Trocar vw_kpi_turnover pela taxa por empresa que get_indicadores_pessoal já devolve (hook useIndicadoresPessoal), ou pelo cálculo próprio já usado como reserva.
  3. usePendencias: chave ["dashboard-pendencias", empresaAtualId], enabled só com empresa e unwrapCount em cada resposta, como em useDashboardStats.
  4. Ajustes de ponto pendentes: .in("status", ["pendente","em_analise"]) nos dois painéis; conferir a invalidação do realtime com a nova chave.
  5. Executivo: contar documentos_assinatura com status pendente da empresa no lugar do 0 fixo.
  6. useOrganograma: enabled só com empresa, filtro empresa_id em departamentos e remover o comentário que nega a coluna.
  7. Extrair useDashboardStats para arquivo próprio e testar que toda consulta recebe empresa_id.
- **Escopo, NÃO fazer:** Não mexer em policy, view ou função do banco; não redesenhar cards; não alterar o cálculo de passivo (E081) nem as sparklines (E079).
- **Arquivos e objetos:** `src/pages/DashboardPage.tsx`; `src/hooks/useExecutiveDashboard.ts`; `src/pages/DashboardExecutivoPage.tsx`; `src/hooks/useOrganograma.ts`; `src/hooks/useIndicadoresPessoal.ts`; `src/hooks/__tests__/useExecutiveDashboard.test.ts`
- **Checklist de conclusão:**
  - [ ] Teste do hook extraído falha se qualquer consulta sair sem empresa_id (npx vitest run → 0 falhas)
  - [ ] grep -n "'enviado'" src/hooks/useExecutiveDashboard.ts retorna 0 linhas e grep "quantidade: 0, descricao: 'Documentos" retorna 0
  - [ ] Com a empresa A selecionada, colaboradores ativos na tela = SELECT count(*) FROM colaboradores WHERE status='ativo' AND empresa_id=A; repetir com a B
  - [ ] Ajustes pendentes no Executivo = SELECT count(*) FROM solicitacoes_ajuste_ponto WHERE status IN ('pendente','em_analise') AND empresa_id=A
  - [ ] Teste simula erro em uma consulta de pendências e a tela mostra estado de erro, não zero
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E078 na seção 7 → resolvido (E078)
- **Evidência a anexar:** Tabela tela × SQL por empresa e saída dos testes.
- **Rollback:** Reverter a PR; mudança só de leitura.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E079 — Painel sem número, vazio ou alerta falso: tendência, índice de saúde, presença e avisos com erro à vista

- **Rastreio:** `relatorios-0397`, `relatorios-0394`, `relatorios-0569`, `relatorios-0573`, `relatorios-0587`, `relatorios-0600`, `relatorios-0589`, `outros-0490`, `relatorios-0411`, `relatorios-0477` e mais 9 (seção 7)
- **Onda · ordem:** 2 · depois de E047, E078 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 25 (CSV)
- **Objetivo de negócio:** O painel para de mostrar linha zerada, "cadastros 100%", presença errada e "nenhum alerta" quando a consulta falhou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** DashboardPage.tsx:312 define emptySparkline com 12 zeros e a passa a 4 cards (:544,558,569,578). WorkforceHealthScore recebe colaboradoresAtivos como cadastrosCompletos, então esse item dá sempre 100%; os pesos somam 0,9 e o limite do passivo é fixo em R$ 100 mil (WorkforceHealthScore.tsx:89-97). "Presentes" conta linhas de batidas_ponto (1 linha no banco), enquanto o ponto real está em registros_ponto (121). AlertasRHWidget e CadastroIncompletoWidget ignoram erro (analytics/widgets.tsx:187,243).
- **Escopo, fazer:**
  1. Sparklines: séries mensais reais de useExecutiveKPIs (headcountPorMes, custosMensal) nos cards que têm série; nos demais, remover a prop.
  2. Índice de saúde: contar vw_cadastro_incompleto da empresa, pesos somando 1 e limite do passivo relativo à folha (1,5x, como diz o comentário do código).
  3. Presença: contar colaborador_id distintos do dia em registros_ponto; nunca passar de 100%.
  4. EventTimeline.tsx:93: classificar registros_ponto como ponto; quadro de pessoal: uma só reconstrução (reconstruirHeadcountPorMes) e aviso quando o saldo ficar negativo, em vez do corte em 0.
  5. Widgets de alerta/cadastro e a aba Analytics de Relatórios: tratar isError e isLoading com "tentar de novo"; filtrar por empresa as duas leituras.
  6. useSystemHealth: descartar resposta que chegar após troca de empresa ou desmontagem. Testes de ResumoOperacionalCard, ProximasAtividadesCard e useMorningBriefing.
  7. KPIs do cabeçalho: mostrar falha quando a edge metricas devolver nulo por erro (infra-ci-d-1015).
- **Escopo, NÃO fazer:** Não redesenhar o painel nem criar cards; não mexer em "Limpar Cache" (é da E117); não tocar no plano de design em curso (há PR aberta em WorkforceHealthScore, #1902: coordenar).
- **Arquivos e objetos:** `src/pages/DashboardPage.tsx`; `src/components/dashboard/WorkforceHealthScore.tsx`; `src/components/dashboard/useMorningBriefing.ts`; `src/components/dashboard/ResumoOperacionalCard.tsx`; `src/components/dashboard/EventTimeline.tsx`; `src/components/dashboard/HeadcountOverviewCard.tsx`; `src/components/dashboard/analytics/widgets.tsx`; `src/hooks/useSystemHealth.ts`; `src/pages/RelatoriosPage.tsx`
- **Checklist de conclusão:**
  - [ ] grep -rn "emptySparkline" src retorna 0 linhas
  - [ ] Teste: 10 ativos com 3 em vw_cadastro_incompleto resulta em 70% no item de cadastro
  - [ ] Teste: 4 batidas da mesma pessoa contam 1 presente
  - [ ] Teste: consulta de alertas com erro mostra "tentar de novo" e não "Nenhum alerta de RH"
  - [ ] npx vitest run dos arquivos de teste novos e alterados → 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E079 na seção 7 → resolvido (E079)
- **Evidência a anexar:** Saída dos testes, captura do painel com nomes ocultos.
- **Rollback:** Reverter a PR; sem efeito em dados.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E080 — Projeção de custo de pessoal calculada da folha real, sem base inventada de R$ 5.000

- **Rastreio:** `relatorios-0438`, `relatorios-0366`, `relatorios-0165`
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E051, E052, E059, E060, E062, E064, E065 e mais 16 (CSV)
- **Objetivo de negócio:** A diretoria decide com projeção baseada na folha e nos encargos da empresa, ou vê que ainda não há dado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A aba Analytics de Relatórios mostra "Projeção de Custos" com meses Jan-Jun fixos e multiplicadores 0,95 a 1,03 sobre o total de salários (src/components/relatorios/RelatoriosAnalyticsTab.tsx, gráfico LineChart). O Executivo usa a RPC get_personnel_cost_projection, criada em supabase/migrations/20260509122342_*.sql:47-60: ela usa média do líquido com reserva de 5.000 e compara provisoes_mensais.competencia (date no banco) com texto, o que deve falhar ⚠ confirmar com uma chamada real. O front ignora o erro da RPC (useStrategicFinancials) e o texto da tela promete encargos de 27,8% que a função não aplica (DashboardExecutivoPage.tsx:633).
- **Escopo, fazer:**
  1. Só leitura: chamar a RPC com uma empresa real e registrar erro ou resultado; guardar o corpo atual da função.
  2. Migration canônica com .verify.sql recriando a RPC com a mesma assinatura: base = média de total_proventos das últimas 3 folhas fechadas + FGTS + provisões de provisoes_folha (12 linhas; provisoes_mensais tem 0), devolvendo 0 linhas sem folha. Manter SECURITY e grants atuais.
  3. Encargo patronal pela empresa (regime_tributario, rat, fap, terceiros, aliquota_encargos_folha), com a mesma regra de src/lib/encargosPatronais.ts.
  4. useStrategicFinancials: lançar os três erros; o cartão mostra estado de erro ou "sem folha fechada".
  5. RelatoriosAnalyticsTab: usar a mesma RPC e remover os 6 pontos fixos; corrigir também o texto de 27,8% no Executivo e em ProvisoesPage.tsx:308.
- **Escopo, NÃO fazer:** Não criar cadastro de orçamento (D43); não prever reajuste ou admissões; não alterar dados de folha ou provisão.
- **Arquivos e objetos:** supabase/migrations/<nova>_projecao_custo_folha_real.sql e .verify.sql; `public.get_personnel_cost_projection`; `src/hooks/useExecutiveDashboard.ts`; `src/components/relatorios/RelatoriosAnalyticsTab.tsx`; `src/pages/DashboardExecutivoPage.tsx`; `src/pages/ProvisoesPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] SELECT prosrc LIKE '%5000%' FROM pg_proc WHERE proname='get_personnel_cost_projection' retorna false
  - [ ] Chamada da RPC com empresa real retorna 6 linhas sem erro; com empresa sem folha retorna 0 linhas
  - [ ] Primeiro mês da projeção = soma calculada à mão em SQL, com diferença de até R$ 0,01
  - [ ] grep -n "0.95\|1.03" src/components/relatorios/RelatoriosAnalyticsTab.tsx retorna 0 linhas
  - [ ] Teste do hook: erro da RPC deixa isError verdadeiro
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: relatorios-0165, relatorios-0366, relatorios-0438 → resolvido (E080)
- **Evidência a anexar:** Corpo antigo e novo da função, SQL de conferência e run da canonical-migrations.
- **Rollback:** Nova migration recriando a função com o corpo guardado; reverter a PR do front.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E081 — Passivo trabalhista confiável: data de férias correta, encargos da empresa, multa real e projeção pela provisão

- **Rastreio:** `relatorios-0400`, `relatorios-0399`, `relatorios-0514`, `rescisao-d-0317`, `colaborado-0628`
- **Onda · ordem:** 2 · depois de E047, E078 · paralelizável com E048, E051, E052, E059, E060, E062, E065, E066 e mais 14 (CSV)
- **Objetivo de negócio:** O valor de passivo mostrado ao dono passa a seguir o regime da empresa e o cálculo diário do banco.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/pages/PassivoTrabalhistaPage.tsx usa constantes FGTS 8%, multa 40% e INSS 20% (:53-55), calcula a multa sobre FGTS×12 e projeta +1,5% ao mês sem base (:234). A tela lê provisoes_mensais (0 linhas), e não provisoes_folha (12). O painel principal faz outra conta e multiplica por 1,358 (DashboardPage.tsx:212). O banco já tem mv_passivo_trabalhista (16 pessoas) e v_passivo_summary, atualizadas todo dia às 05:40 com sucesso, mas a tela não pode ler: a migration 20261217045000 só dá acesso ao serviço interno e nenhuma está na lista da bridge. src/lib/encargosPatronais.ts já calcula a alíquota por regime e hoje só serve a folhaResumo.ts. Além disso, na linha 160 a data das últimas férias vira texto de milissegundos e o total sai inválido (NaN) para quem já tirou férias, e as três consultas ignoram o erro (rescisao-d-0317).
- **Escopo, fazer:**
  1. Migration canônica com .verify.sql criando a função get_passivo_trabalhista(p_empresa_id), só leitura, no modelo de get_indicadores_pessoal: confere empresa e papel do usuário e devolve totais e detalhe. Não abrir as visões ao usuário comum.
  2. Página e painel principal passam a ler essa função, com o mesmo total.
  3. Encargo patronal por aliquotasPatronais(empresa); mostrar na tela o regime e a alíquota usada.
  4. Projeção: total atual + total_provisao_mensal × mês, no lugar de 1 + i×0,015.
  5. Aviso prévio: linha separada "se todos fossem dispensados hoje" (30 dias + 3 por ano, teto 90), fora do total e com rótulo de estimativa.
  6. Divergências comparam com provisoes_folha; erro de consulta mostra falha, não vazio. Testes de cálculo e da página.
  7. Passar a data em AAAA-MM-DD para calcFerias, tratar datas sem fuso e usar periodos_aquisitivos para os períodos vencidos.
  8. Multa: 40% do FGTS acumulado (soma de fgts_mes das folhas ou mv_fgts_passivo lida pela função do servidor); sem dado, mostrar "sem saldo informado".
  9. Trocar o percentual fixo de encargos de DashboardPage.tsx:212 pela mesma conta (colaborado-0628).
- **Escopo, NÃO fazer:** Não alterar as visões nem o cron existentes; não dar acesso direto a elas; não somar aviso prévio ao total sem aprovação; não mudar provisões gravadas; não fixar alíquota de FGTS diferente da lei.
- **Arquivos e objetos:** `src/pages/PassivoTrabalhistaPage.tsx`; `src/pages/DashboardPage.tsx`; `src/lib/encargosPatronais.ts`; `public.v_passivo_summary`; `public.mv_passivo_trabalhista`; supabase/migrations/<nova>_rpc_passivo_por_empresa.sql e .verify.sql; supabase/migrations/20261217045000_passivo_trabalhista_sem_fanout.sql (só leitura); `src/pages/__tests__/PassivoTrabalhistaComposicao.test.tsx`; `public.mv_fgts_passivo`; `public.periodos_aquisitivos`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] grep -n "0.015\|1.358" src/pages/PassivoTrabalhistaPage.tsx src/pages/DashboardPage.tsx retorna 0 linhas
  - [ ] Total na página = total no painel = SELECT total_passivo_empresa FROM v_passivo_summary da empresa (diferença até R$ 0,01)
  - [ ] Teste: empresa do Simples Nacional tem INSS patronal 0; lucro presumido usa 20% + RAT×FAP + terceiros
  - [ ] Teste: 2 anos completos de casa resultam em 36 dias de aviso
  - [ ] Chamada da função com empresa alheia responde erro de permissão ou 0 linhas; sem login responde 401
  - [ ] Teste: colaborador com férias concluídas gera total numérico (Number.isFinite = true)
  - [ ] `grep -n "fgtsTotal \* 12" src/pages/PassivoTrabalhistaPage.tsx` retorna 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: colaborado-0628, relatorios-0399, relatorios-0400, relatorios-0514, rescisao-d-0317 → resolvido (E081)
- **Evidência a anexar:** Comparação tela × SQL por empresa e saída dos testes.
- **Rollback:** Reverter a PR do front e remover a função nova por migration de retorno; nenhum dado muda.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E082 — Workflows: Aprovar e Rejeitar passam pela etapa atual, em vez de encerrar o fluxo inteiro

- **Rastreio:** `outros-0676`, `outros-0597`, `outros-0703`, `outros-0428`, `outros-0445`
- **Onda · ordem:** 2 · depois de E013, E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** Um pedido só fica aprovado depois de todos os níveis, com quem aprovou e quando.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os botões Aprovar/Rejeitar em src/pages/WorkflowsPage.tsx chamam atualizarExecucao com status final e pulam as etapas restantes, sem histórico. O serviço já tem registrarAprovacao (workflowService.ts:447), que confere etapa atual, evita repetição, avança e reinicia o prazo, mas nenhuma tela a usa. O prazo mostrado é fixo em 48 h, embora cada etapa grave sla_horas e exista statusSLA (:594). O designer salva só nós de aprovação e descarta e-mail, webhook, espera e decisão com mensagem de sucesso (WorkflowsPage.tsx, filtro type aprovador). Produção: 2 fluxos, 1 etapa, 12 execuções.
- **Escopo, fazer:**
  1. Aprovar/Rejeitar: chamar registrarAprovacao com etapa_atual_id e o usuário logado; pedir motivo na rejeição. Execução antiga sem etapa: só rejeitar ou encerrar, com aviso claro.
  2. Mostrar etapa atual, aprovador esperado e progresso real (etapas concluídas / total).
  3. Prazo por etapa: usar config.sla_horas e sla_iniciado_em (statusSLA/execucoesComSLAVencido) no lugar de 48 h.
  4. Habilitar botões só para quem a etapa designa (aprovador_id ou papel); conferir que o serviço e a policy também recusam ⚠ confirmar.
  5. Tornar empresa_id obrigatório em criarDefinicao, criarExecucao e registrarHistorico, e conferir a empresa ao criar/listar/excluir etapas.
  6. Designer: impedir salvar com nós que o motor não executa, dizendo quais são.
  7. Testes da WorkflowsPage (criar, listar, aprovar etapa 1 de 2) e do serviço.
- **Escopo, NÃO fazer:** Não criar motor no servidor nem execução de e-mail/webhook; não reabrir fluxo salvo no desenho; não alterar as 12 execuções existentes; não mudar policy (se faltar, registrar para segurança).
- **Arquivos e objetos:** `src/pages/WorkflowsPage.tsx`; `src/services/workflowService.ts`; `src/components/workflows/WorkflowDesigner.tsx`; `src/components/workflows/NodeInspector.tsx`; src/pages/__tests__/WorkflowsPage.test.tsx (novo)
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste: fluxo de 2 etapas aprovado na 1ª fica em_andamento na 2ª; aprovado na 2ª fica concluida
  - [ ] grep -n "status: 'concluida'" src/pages/WorkflowsPage.tsx não aparece dentro de mutação de aprovação
  - [ ] Execução de teste em produção tem 1 linha em workflows_historico por etapa decidida, com usuário
  - [ ] Teste: designer com nó de e-mail não salva e lista o nó
  - [ ] Teste: criarDefinicao sem empresa_id lança erro
  - [ ] npx vitest run WorkflowsPage e workflowService → 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: outros-0428, outros-0445, outros-0597, outros-0676, outros-0703 → resolvido (E082)
- **Evidência a anexar:** Consulta de workflows_execucoes/historico do fluxo de teste e saída dos testes.
- **Rollback:** Reverter a PR; execuções já avançadas continuam válidas.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E083 — Corrigir dado da empresa errada no Bancário, busca a cada tecla e cliques que repetem a ação

- **Rastreio:** `ui-ux-desi-0920`, `ui-ux-desi-0923`, `ui-ux-desi-0927`, `ui-ux-desi-0932`, `ui-ux-desi-0925`, `ui-ux-desi-0294`, `ui-ux-desi-1399`, `ui-ux-desi-1044`, `ui-ux-desi-0509`, `AUD-11-5` e mais 1 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E053, E054, E055, E056 e mais 27 (CSV)
- **Objetivo de negócio:** Trocar de empresa rápido nunca mostra o saldo da outra, e a lista não consulta a cada letra.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** FinanceiroBancarioPage.tsx:80-110 carrega em paralelo e grava o resultado sem conferir se a empresa ainda é a mesma. useGenericCrud.ts:91-95 põe o texto digitado direto na chave da consulta, e 11 cadastros usam esse hook. Exportar SPED (ContabilidadePage.tsx:113,178) e Aprovar horas extras (SolicitacaoDetalhesDialog.tsx:228) aceitam clique repetido. Vários downloads criam endereço temporário e não o liberam.
- **Escopo, fazer:**
  1. No Bancário, passar para useQuery com a empresa na chave, ou descartar resposta de empresa anterior.
  2. Aplicar useDebounce (300 ms) ao search dentro de useGenericCrud, mantendo o campo imediato.
  3. Criar um utilitário único de download que chama URL.revokeObjectURL e usá-lo em exportarBancoHoras, folhaPagamentoService, ContabilidadePage:117, FinanceiroBancarioPage, exportService, GeradorDocumentosPage e feriasPDF.
  4. Travar o SPED e o Aprovar enquanto a ação roda.
  5. Ligar alterarPageSize (useGenericCrud.ts:85-88) ao seletor de linhas por página em Cargos, Departamentos e Locais.
  6. Usar pt-BR em HealthTrendCard.tsx:118 e AdminDiagnosticoMigracaoPage.tsx:286.
  7. No ThemeProvider, reagir quando o aparelho troca claro/escuro com a tela aberta.
  8. Trocar new Date de coluna DATE por parseDateLocalISO (AUD-11-5), que já existe em dateLocal.ts.
  9. Controle de Acesso: ligar controleAcessoService.excluir a um botão com motivo e confirmação, só para RH (VA-45).
- **Escopo, NÃO fazer:** Não repetir a E119 do PLANO-150 (clique duplo nas telas que ela lista) nem o Rejeitar, que é da E117. Não mudar regra de cálculo.
- **Arquivos e objetos:** `src/pages/FinanceiroBancarioPage.tsx`; `src/hooks/useGenericCrud.ts`; `src/pages/ContabilidadePage.tsx`; `src/components/horas-extras/SolicitacaoDetalhesDialog.tsx`; `src/services/exportService.ts`; `src/components/ui/app-pagination.tsx`; `src/providers/ThemeProvider.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo: resposta da empresa A chegando depois da B deixa na tela só os dados da B
  - [ ] Teste novo: digitar 5 letras seguidas em Cargos gera 1 consulta de busca
  - [ ] Teste novo: dois cliques em Aprovar chamam a ação 1 vez
  - [ ] Teste novo: mudar para 50 linhas volta à página 1 e pede 50 registros
  - [ ] `rg -l "createObjectURL" src --glob "!**/__tests__/**"` só lista o utilitário e telas que também chamam revokeObjectURL
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E083 na seção 7 → resolvido (E083)
- **Evidência a anexar:** Saída dos testes novos no CI da PR.
- **Rollback:** Reverter a PR; não há mudança de dado.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E084 — Fazer os testes de cálculo, ponto e validação provarem a regra, e não só que o código roda

- **Rastreio:** `testes-qua-1416`, `testes-qua-1405`, `testes-qua-1413`, `testes-qua-1510`, `testes-qua-0892`, `testes-qua-2042`, `testes-qua-2041`, `testes-qua-1673`, `banco-migr-1501`, `folha-paga-0679` e mais 27 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E054, E055, E056 e mais 28 (CSV)
- **Objetivo de negócio:** Uma alíquota trocada ou um CPF aceito errado passa a ser barrado antes de chegar ao RH.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** tabelas.test.ts confere salário mínimo e FGTS, mas INSS e IRRF só têm teste de "ordem crescente" (linhas 34-98); encargos só exigem "maior que zero" (scenarios.test.ts:369). pontoCompliance.test.ts importa só vitest e crypto-js, ou seja, testa a si mesmo. 6 simulações de módulo apontam para caminho inexistente (ex.: RubricasDialog.test.tsx:29 usa @/validators/esocial; o código importa @/schemas/esocial). fileSignature, documentFileType, encargosPatronais e jornadaService não têm teste direto.
- **Escopo, fazer:**
  1. tabelas: congelar limite, alíquota e dedução de cada faixa INSS/IRRF 2025 e 2026, teto e deduções, com a norma citada; calcularEncargos com valores exatos e RAT/terceiros variados; completar o teste do barrel.
  2. pontoCompliance: importar o hash e a distância reais (pontoService/hashSeguro/pontoGeofencing) e provar que mudar 1 campo muda o hash e que fora do raio reprova.
  3. Corrigir as 6 simulações: RubricasDialog:29, GestaoRegistrosPonto:93 e :97, ContratosAssinaturaKPICard:25, useESocial:56, pontoService.test:22.
  4. Schemas: ASO, histórico salarial, centro de custo, conta bancária, dependente, holerite, CEP e CNAB com válido e inválidos; paridade front x _shared/schemas do colaborador.
  5. Sem teste hoje: jornadaService, tabelasComplementaresService, fileSignature, documentFileType, bankBrand, tracing, sessaoLocal e o leitor do arquivo AFDT.
  6. Ligar no CI as simulações de scripts/simulacao que importam o código real.
- **Escopo, NÃO fazer:** Não testar peça visual de base (cartão, tabela, separador). Não alterar src/calculators; divergência vira correção separada.
- **Arquivos e objetos:** `src/calculators/__tests__/tabelas.test.ts`; `src/services/__tests__/pontoCompliance.test.ts`; `src/components/__tests__/RubricasDialog.test.tsx`; `src/schemas/__tests__/`; `src/utils/fileSignature.ts`
- **Checklist de conclusão:**
  - [ ] `npx vitest run src/calculators` passa e trocar 1 alíquota em cópia local reprova
  - [ ] `grep -c "from '@/" src/services/__tests__/pontoCompliance.test.ts` é maior que 0
  - [ ] Varredura de vi.mock com caminho inexistente em src devolve 0 linhas (hoje 6)
  - [ ] `npm run audit:ratchet-weak` termina com código 0
  - [ ] Existem e passam testes de fileSignature, documentFileType e jornadaService
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 37 IDs de E084 na seção 7 → resolvido (E084)
- **Evidência a anexar:** Saída do vitest, da varredura de simulações e do run de Unit Tests.
- **Rollback:** Reverter a PR; só arquivos de teste mudam.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E085 — Provar no CI, antes do merge, que a empresa A não lê nem altera dados da empresa B, em banco de teste

- **Rastreio:** `QA-061`, `QA-062`, `AUD-17-3`, `testes-qua-1403`, `testes-qua-1404`, `testes-qua-1408`, `testes-qua-1505`, `testes-qua-1628`, `testes-qua-1850`, `testes-qua-1572` e mais 91 (seção 7)
- **Onda · ordem:** 2 · depois de E047 · paralelizável com E048, E049, E050, E051, E052, E053, E054, E055 e mais 29 (CSV)
- **Objetivo de negócio:** Uma mudança de permissão que vaze dados entre empresas passa a ser barrada antes de ir para produção.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D05
- **Contexto mínimo:** O passo que roda supabase/tests existe (ci.yml:393-422), mas sai com sucesso sem testar nada, porque TEST_SUPABASE_URL e as chaves não existem (docs/qa/05-PROGRESSO.md, etapas 061 e 062, ambas em aberto). No run 51736978809 ele terminou em menos de 1 segundo. O teste de permissões só roda depois do merge, no job rls-live (ci.yml:245). Os testes de concorrência de calcular/fechar/reabrir folha e ponto ficam sempre ignorados. A base para subir um banco do zero está em supabase/baseline/20260831_canonical.
- **Escopo, fazer:**
  1. Conforme D05, subir o banco de teste. Na opção A: Postgres/Supabase local no runner, a partir de um retrato só de estrutura gerado no dia (sem dado); se não restaurar em 2 dias de trabalho, registrar o motivo e parar para a opção B. A E171 depois torna esse retrato oficial.
  2. Semear 2 empresas fictícias (A e B) e usuários admin, RH, gestor e colaborador, com nome de execução próprio e limpeza só do que criou.
  3. Criar a matriz tabela x papel x operação (ler, criar, alterar, apagar) para colaboradores, folha, ponto, férias, holerites, sst_incidentes, esocial_transmissao_logs e arquivos; linha da empresa B sempre negada. Incluir anônimo em view e função chamada indiretamente.
  4. Ligar no mesmo job: supabase/tests, rpc-permissions, e2e_concorrencia de calcular/fechar/reabrir folha, e2e_idempotencia do ponto, bloqueio de login simultâneo, mudança de status inválida e bridge (anônimo, empresa alheia, tabela fora da lista, repetição após timeout).
  5. Converter docs/ninebox-testes-seguranca.sql e os 11 casos de escrita direta em teste automático (concorrência em 2 conexões, 1 linha de auditoria por operação, empresas isoladas) e apagar os 3 roteiros manuais do Nine-Box.
  6. Tornar o job obrigatório no ruleset após 10 execuções verdes.
- **Escopo, NÃO fazer:** Nunca apontar para o banco de produção nem copiar dado real. Não corrigir política aqui: falha encontrada vira item da área de segurança, sem detalhe em PR pública (ver ID).
- **Arquivos e objetos:** `.github/workflows/ci.yml`; `supabase/tests/`; `supabase/baseline/20260831_canonical/`; `src/tests/rpc-permissions.test.ts`; `supabase/functions/*/e2e_*.test.ts`; `docs/ninebox-homologacao.md`; `docs/ninebox-homologacao-funcional.md`; `docs/ninebox-implantacao-minima.md`; `infra/github/ruleset-main.json`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança no CI, o banco de teste e o ruleset
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Log do job mostra `deno test supabase/tests/` com 0 failed e 0 ignored
  - [ ] Abrir de propósito uma política em PR de prova deixa o job vermelho (link do run)
  - [ ] Matriz publicada no resumo do run com as 8 áreas e 4 operações, sem célula vazia
  - [ ] Testes e2e_concorrencia aparecem como executados, não ignorados
  - [ ] `ls docs/ninebox-homologacao*.md docs/ninebox-implantacao-minima.md` não encontra arquivo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge; primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 101 IDs de E085 na seção 7 → resolvido (E085)
- **Evidência a anexar:** Links dos runs verde e vermelho de prova, matriz e leitura do ruleset pela API.
- **Rollback:** Tirar o job do ruleset e reverter a PR; o banco de teste é descartável.
- **Se travar:** Sem resposta à D05: Preparar e provar a opção A em PR aberta, sem tornar obrigatória nem criar projeto pago. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E086 — Verificar a onda 2 (Valor certo) antes de liberar a onda 3

- **Rastreio:** os 579 IDs das etapas E048 a E085; amostra: `AUD-16-5`, `AUD-3-4`, `AUD-2-3`, `seguranca--0351`, `QA-056`, `AUD-16-2`, `banco-migr-0793`, `folha-paga-0055`, `folha-paga-0078`, `ferias-afa-0301`, `folha-paga-0037`, `folha-paga-0044`
- **Onda · ordem:** 2 · depois de todas da onda (E048–E085) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: folha, férias, rescisão, guias e painéis mostram o número correto, e a tela só promete o que faz.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 38 etapas (E048 a E085). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 38 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] Folha de teste: total do cabeçalho = soma dos itens, com diferença de até R$ 0,01
  - [ ] Total do passivo na página = total no painel = consulta no banco
  - [ ] Uma rescisão e uma férias de teste conferidas com cálculo feito fora do sistema (planilha anexada)
  - [ ] PR de prova com política aberta deixa o CI vermelho
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 3 — Avisos e canais

> Rotina que falha avisa alguém, e e-mail, WhatsApp, relógio e pagamento pelo servidor funcionam de ponta a ponta.

#### E087 — Apurar o ponto sozinho todo dia, com a tolerância da CLT aplicada em cada marcação

- **Rastreio:** `ponto-jorn-0517`, `ponto-jorn-0620`, `ponto-jorn-0507`, `ponto-jorn-0506`, `ponto-jorn-0482`
- **Onda · ordem:** 3 · depois de E062, E086 · paralelizável com E093, E094, E095, E096, E097, E099, E100, E103 e mais 2 (CSV)
- **Objetivo de negócio:** Horas extras, atrasos e banco de horas passam a sair prontos toda manhã, sem depender de alguém lembrar do botão.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D17
- **Contexto mínimo:** O único disparo de processar-ponto é o botão de src/pages/PontoPage.tsx:432-438; não há agendamento no cron nem nos workflows. Em produção, 121 registros de ponto e nenhum com horas_extras_50 ou horas_extras_100 preenchidas, sinal de que a apuração nunca rodou sobre eles. A tolerância é um número só, tudo ou nada (processar-ponto/logica.ts:137 e 146), quando o art. 58 §1º da CLT manda 5 min por marcação e 10 min no dia. A edge já calcula o descanso que faltou (index.ts:610-611), mas só devolve na resposta. O agendador-edge.yml já chama processar-agendamentos a cada 15 min.
- **Escopo, fazer:**
  1. Extrair para um módulo comum a apuração de um colaborador/dia de processar-ponto, sem mudar o resultado, e chamá-la também por processar-agendamentos.
  2. processar-agendamentos: uma vez por dia, após 5h de Brasília, apurar o dia anterior de cada empresa ativa em fatias de até 200 pares, com marca de concluído para não repetir.
  3. logica.ts: aplicar tolerância de 5 min por marcação com teto de 10 min no dia; o valor de configuracoes_ponto.tolerancia_minutos vira o teto diário.
  4. Gravar em conformidade_ponto_logs a falta de intervalo (art. 71) e de 11 h entre jornadas (art. 66), sem duplicar ao reprocessar.
  5. Pular dia de período fechado e registrar em logs_sistema quantos pares foram apurados e quantos falharam.
  6. Testes Deno: 4 min não conta; 6 min numa marcação conta; duas de 5 min não contam; soma acima de 10 conta; rodar duas vezes não duplica banco de horas.
- **Escopo, NÃO fazer:** Não criar novo workflow nem cron; não recalcular meses passados sem a decisão D17; não aprovar registro automaticamente.
- **Arquivos e objetos:** `supabase/functions/processar-ponto/index.ts`; `supabase/functions/processar-ponto/logica.ts`; `supabase/functions/processar-ponto/logica.test.ts`; `supabase/functions/processar-agendamentos/index.ts`; `public.registros_ponto`; `public.conformidade_ponto_logs`
- **Checklist de conclusão:**
  - [ ] deno test supabase/functions/processar-ponto termina com 0 failed, incluindo os 5 casos de tolerância e repetição
  - [ ] No dia seguinte à publicação, logs_sistema tem 1 registro de apuração por empresa ativa com o total de pares
  - [ ] Segunda chamada no mesmo dia responde que não há nada a apurar e a contagem de banco_horas não muda
  - [ ] SELECT count(*) FROM registros_ponto WHERE data=current_date-1 AND total_batidas>0 AND horas_extras_50 IS NULL retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: ponto-jorn-0482, ponto-jorn-0506, ponto-jorn-0507, ponto-jorn-0517, ponto-jorn-0620 → resolvido (E087)
- **Evidência a anexar:** Log da primeira execução automática, versões das duas edges e as contagens.
- **Rollback:** Republicar a versão anterior das duas edges; a apuração manual continua no botão.
- **Se travar:** Sem resposta à D17: Aplicar (A). Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E088 — Relógio Henry: ligar os dois coletores e provar o primeiro lote de batidas reais

- **Rastreio:** `VA-06`, `ponto-jorn-0519`, `ponto-jorn-0520`
- **Onda · ordem:** 3 · depois de E071, E086 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 5 (CSV)
- **Objetivo de negócio:** As batidas do relógio físico das duas unidades chegam ao sistema sem digitação.
- **Tipo:** integração · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O caminho está pronto: coletor Windows (tools/coletor-ponto-atecsoft), edge ingest-ponto-rep, tabelas ponto_rep_*, tela de relógios (src/components/ponto/relogio) e alerta de coletor parado, que rodou 672 vezes com sucesso em 7 dias. Falta ligar: ponto_rep_dispositivos, ponto_rep_lotes e ponto_rep_dias têm 0 linhas. O dono já decidiu em 21/11 que quem usa o relógio bate só nele e que o técnico de TI instala o coletor nos dois PCs (docs/PLANO_INTEGRACAO_PONTO_HENRY_ATECSOFT.md, seção 4). Enquanto não houver dispositivo ativo, essa regra também não vale para ninguém.
- **Escopo, fazer:**
  1. Conferir por POST sem token que ingest-ponto-rep responde 401 e que a versão publicada é a da main.
  2. Preparar o roteiro de 1 página para o técnico: gerar o token de cada unidade na tela de Relógios, rodar instalar.bat, conferir o log (base em tools/coletor-ponto-atecsoft/README.md).
  3. Com o técnico, instalar na primeira unidade e enviar 1 dia; só depois a segunda unidade.
  4. Vincular na aba Vínculos os funcionários sem CPF ou PIS correspondente, até zerar os pendentes ativos.
  5. Comparar 10 pares colaborador/dia escolhidos ao acaso entre a tela do AtecSoft e batidas_ponto.
  6. Se algo falhar: erro de rede ou token, corrigir a configuração; erro de layout, abrir PR no coletor ou na edge com o caso em teste; sem acesso ao PC, registrar a etapa como bloqueada pelo dono.
  7. Atualizar a tabela de progresso do plano próprio (hoje 55 de 120).
- **Escopo, NÃO fazer:** Não gravar nada no banco do AtecSoft (Fase 9 do plano próprio); não importar histórico além de 1 mês; não escrever token em documento, PR ou print.
- **Arquivos e objetos:** `tools/coletor-ponto-atecsoft/README.md`; `tools/coletor-ponto-atecsoft/instalar.bat`; `supabase/functions/ingest-ponto-rep/index.ts`; `docs/PLANO_INTEGRACAO_PONTO_HENRY_ATECSOFT.md`; `public.ponto_rep_dispositivos`; `public.ponto_rep_lotes`
- **Checklist de conclusão:**
  - [ ] SELECT count(*) FROM ponto_rep_dispositivos WHERE ativo retorna 2
  - [ ] SELECT count(DISTINCT dispositivo_id) FROM ponto_rep_lotes retorna 2, com mensagem_erro nula no último lote de cada
  - [ ] SELECT count(*) FROM batidas_ponto WHERE origem='relogio' AND data >= current_date-7 retorna mais que 0
  - [ ] SELECT count(*) FROM ponto_rep_funcionarios WHERE colaborador_id IS NULL AND data_desligamento IS NULL retorna 0
  - [ ] Conferência dos 10 pares registra 10 iguais, ou lista as diferenças com a causa
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-06, ponto-jorn-0519, ponto-jorn-0520 → resolvido (E088)
- **Evidência a anexar:** Consultas acima e a tabela dos 10 pares identificados só por matrícula mascarada.
- **Rollback:** Revogar o token da unidade na tela (revogar_coletor_ponto) e desinstalar o serviço no PC.
- **Se travar:** Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E089 — Férias: valor oficial calculado no servidor, com média de horas extras, e gravado na solicitação

- **Rastreio:** `ferias-afa-0307`, `ferias-afa-0021`, `ferias-afa-0319`, `ferias-afa-0306`, `ferias-afa-0302`, `ferias-afa-0313`, `ferias-afa-0317`, `ferias-afa-0144`, `ferias-afa-0010`, `ferias-afa-0211` e mais 2 (seção 7)
- **Onda · ordem:** 3 · depois de E086, E087 · paralelizável com E093, E094, E095, E096, E097, E099, E100, E103 e mais 2 (CSV)
- **Objetivo de negócio:** O valor de férias que o colaborador recebe passa a incluir as médias e a ser o mesmo na tela, no recibo e na folha.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A edge calcular-ferias já trata faltas, dobra do art. 137, INSS/IRRF 2026 e persiste quando recebe ferias_id, mas ninguém envia esse campo: FeriasPage.tsx:131 manda só salário e dias, edgeFunctionsService.calcularFerias (573) nem aceita ferias_id e FeriasForm.tsx:196-206 grava a conta do navegador. A média de variáveis sai sempre zero: Number() sobre colunas do tipo intervalo ("02:00:00") vira NaN, e o divisor usa quantidade de registros/30 como meses. Nas 15 férias de produção, INSS está zerado em todas.
- **Escopo, fazer:**
  1. calcular-ferias: ler horas com parsePgIntervalToHours (_shared/pgInterval.ts), dividir pelos meses reais do período aquisitivo e somar comissões e adicionais de eventos_variaveis do mesmo período.
  2. Acrescentar periculosidade e insalubridade à base, com a mesma regra de calcular-folha.
  3. edgeFunctionsService: aceitar ferias_id; useFerias/FeriasForm: após criar a solicitação, chamar a edge com ferias_id, colaborador_id e periodo_aquisitivo_id e mostrar o valor devolvido.
  4. Na aba de cálculo de FeriasPage, escolher o colaborador (opcional) e enviar os identificadores; o prévio local fica rotulado como estimativa sem médias.
  5. Recalcular pela edge as férias solicitadas e aprovadas; nas concluídas, só entregar ao RH a lista da diferença.
  6. safeError.ts: traduzir FERIAS_SPLIT_INVALIDO, FERIAS_INICIO_INVALIDO e FERIAS_AQUISITIVO_INVALIDO sem o prefixo técnico.
  7. Testes Deno do cálculo (média, dobra, faltas, abono) e e2e que preenche e envia uma solicitação.
- **Escopo, NÃO fazer:** Não alterar férias concluídas ou com recibo assinado; não mudar tabelas de INSS/IRRF; não abater dias de férias do salário aqui (área folha).
- **Arquivos e objetos:** `supabase/functions/calcular-ferias/index.ts`; `supabase/functions/_shared/pgInterval.ts`; `src/services/edgeFunctionsService.ts`; `src/components/ferias/FeriasForm.tsx`; `src/pages/FeriasPage.tsx`; `src/utils/safeError.ts`; `docs/FERIAS.md`; `e2e/authenticated/ferias.spec.ts`
- **Checklist de conclusão:**
  - [ ] deno test supabase/functions/calcular-ferias termina com 0 failed e com caso de "02:00:00" gerando média maior que zero
  - [ ] Solicitação de teste criada pela tela fica com valor_liquido igual ao campo liquido devolvido pela edge
  - [ ] SELECT count(*) FROM ferias WHERE status IN ('solicitada','aprovada') AND coalesce(descontos_inss,0)=0 retorna 0 após o recálculo
  - [ ] Mensagem mostrada ao violar o fracionamento não contém FERIAS_SPLIT_INVALIDO (teste em safeError)
  - [ ] e2e/authenticated/ferias.spec.ts envia uma solicitação e passa no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E089 na seção 7 → resolvido (E089)
- **Evidência a anexar:** Saída dos testes, versão da edge e a lista de diferenças das concluídas, sem nomes.
- **Rollback:** Republicar a edge anterior e reverter a PR; guardar em anexo os valores antigos das férias recalculadas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E090 — Programação de férias: converter em solicitação sem erro e gestor aprovando a própria etapa

- **Rastreio:** `ferias-afa-0226`, `ferias-afa-0234`, `ferias-afa-0224`, `ferias-afa-0220`, `ferias-afa-0232`, `ferias-afa-0413`, `ferias-afa-0148`
- **Onda · ordem:** 3 · depois de E086, E089 · paralelizável com E088, E092, E097, E099, E100, E102, E103, E105 e mais 4 (CSV)
- **Objetivo de negócio:** O planejamento anual vira pedido de férias de verdade, com valores, e o RH deixa de aprovar no lugar do gestor.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Lido em produção: programacao_ferias_converter insere em ferias sem dias_gozo, salario_base, valor_ferias, valor_terco, valor_total e valor_liquido, todos obrigatórios e sem padrão, então toda conversão falha. O período aquisitivo é opcional na programação e obrigatório em ferias. ferias_programacao tem 0 linhas. Na tela, FeriasProgramacaoPage.tsx:31 só libera ações para RH e admin, embora as RPCs aceitem gestor. NovaProgramacaoDialog.tsx:34 pega o primeiro período diferente de "gozado", inclusive pago, e o botão Cancelar (142) não limpa o rascunho.
- **Escopo, fazer:**
  1. Migration em programacao_ferias_converter: exigir período aquisitivo, preencher dias_gozo com dias_previstos, salario_base do cadastro e valores iniciais zerados, e devolver a linha criada.
  2. Mesma migration em programacao_ferias_rejeitar: recusar motivo nulo ou vazio.
  3. useProgramacaoFerias.converter: em seguida, chamar o cálculo oficial da etapa E089 com o ferias_id criado; se o cálculo falhar, avisar que os valores estão pendentes e bloquear a aprovação do RH.
  4. FeriasProgramacaoPage/CardProgramacao: gestor sugere, aprova a etapa do gestor, move e rejeita; aprovação final e conversão continuam só com RH.
  5. NovaProgramacaoDialog: sugerir o período mais antigo com status adquirido ou vencido e sem perda de direito; exigir período; Cancelar, Escape e clique fora limpam tudo.
  6. Teste da página com os papéis gestor e RH e das quatro formas de fechar; tirar do e2e o "se estiver visível".
- **Escopo, NÃO fazer:** Não criar aprovação por equipe (não há vínculo gestor-equipe confiável); não apagar programação já convertida; não alterar as validações de fracionamento.
- **Arquivos e objetos:** `public.programacao_ferias_converter`; `public.programacao_ferias_rejeitar`; `src/hooks/ferias/useProgramacaoFerias.ts`; `src/pages/FeriasProgramacaoPage.tsx`; `src/components/ferias/programacao/CardProgramacao.tsx`; `src/components/ferias/programacao/NovaProgramacaoDialog.tsx`; `e2e/authenticated/ferias.spec.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration das duas funções
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] O .verify.sql converte 1 programação aprovada e encontra 1 linha em ferias com status solicitada, com ROLLBACK
  - [ ] O .verify.sql prova que rejeitar com motivo vazio é recusado
  - [ ] Teste com papel gestor mostra Aprovar (Gestor) e não mostra Converter
  - [ ] Teste reabre o diálogo após Cancelar, Escape e clique fora e encontra todos os campos vazios
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E090 na seção 7 → resolvido (E090)
- **Evidência a anexar:** Run do canonical-migrations.yml, saída do .verify.sql e do vitest.
- **Rollback:** Migration que restaura as duas funções; reverter a PR do front.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E091 — Portal do Colaborador: ver as próprias férias, pedir férias e enviar atestado sem passar pela tela do RH

- **Rastreio:** `VA-07`, `ferias-afa-0300`, `ferias-afa-0094`
- **Onda · ordem:** 3 · depois de E013, E028, E032, E086, E089 · paralelizável com E088, E092, E097, E099, E100, E102, E103, E105 e mais 4 (CSV) · externo: PR #1852 (policies de férias)
- **Objetivo de negócio:** O colaborador enxerga as férias dele e faz o pedido pelo celular, com o RH só aprovando.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D19
- **Contexto mínimo:** O quadro "Minhas Férias" consulta ferias com o login do colaborador (src/pages/PortalPage.tsx:70), mas as três policies da tabela só liberam RH e gestor, então ele fica sempre vazio. A consulta ainda filtra pelo status "pendente", que não existe mais. O botão "Solicitar Férias" (PortalOverviewTab.tsx:35 e 270) leva à tela administrativa. O atestado enviado no portal vira só um documento, sem abrir afastamento. Hoje 0 de 16 colaboradores têm usuário vinculado: sem isso o portal não mostra dado de ninguém. A PR #1852, aberta, também mexe nas policies de ferias.
- **Escopo, fazer:**
  1. Conferir o estado da PR #1852 e partir das policies que estiverem em produção.
  2. Migration: policy de leitura em ferias e periodos_aquisitivos com sou_o_colaborador(colaborador_id); RPC solicitar_ferias_proprias(inicio, dias, abono) que valida antecedência, saldo e fracionamento e cria a linha com status solicitada.
  3. PortalPage: filtrar por solicitada, em_analise, aprovada e em_gozo.
  4. Criar no portal o formulário de pedido (período, datas, abono, resumo dos dias disponíveis) e a lista com o andamento; apontar o botão para ele.
  5. No envio de documento do tipo Atestado, pedir data inicial e quantidade de dias e avisar o RH por notificação com link para abrir o afastamento já preenchido.
  6. Testes: colaborador vê só as próprias férias, não vê a de colega, pede com saldo e é recusado sem saldo.
- **Escopo, NÃO fazer:** Não dar ao colaborador UPDATE em ferias; não expor salário nem valores de outra pessoa; não criar afastamento sem o RH confirmar; não usar a tabela ferias_solicitacoes.
- **Arquivos e objetos:** `src/pages/PortalPage.tsx`; `src/components/portal/PortalOverviewTab.tsx`; `src/components/portal/PortalDocumentosTab.tsx`; public.ferias (policies); public.periodos_aquisitivos (policies); `public.sou_o_colaborador`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar policies e RPC
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] O .verify.sql, como colaborador de teste, lê 1 linha própria e 0 de colega em ferias
  - [ ] Pedido feito no portal cria 1 linha com status solicitada; pedido acima do saldo responde erro e não cria linha
  - [ ] grep -n "path: '/ferias'" src/components/portal/PortalOverviewTab.tsx não devolve nada
  - [ ] Atestado enviado no portal gera 1 notificação para o RH
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-07, ferias-afa-0094, ferias-afa-0300 → resolvido (E091)
- **Evidência a anexar:** Run da migration, saída do .verify.sql e prints do portal com usuário de teste.
- **Rollback:** Migration que remove policies e RPC; reverter a PR do front.
- **Se travar:** Sem resposta à D19: Entregar só a leitura das próprias férias e esconder o botão de pedir. Se a pendência externa (PR #1852 (policies de férias)) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E092 — Rescisão: calcular sobre remuneração real, férias do cadastro, saldos a descontar e dependentes

- **Rastreio:** `rescisao-d-0131`, `rescisao-d-0254`, `rescisao-d-0255`, `rescisao-d-0256`, `rescisao-d-0257`, `rescisao-d-0291`
- **Onda · ordem:** 3 · depois de E027, E086, E089 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 5 (CSV)
- **Objetivo de negócio:** O valor pago na rescisão deixa de ignorar horas extras, férias vencidas e dívidas do colaborador.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O motor usa só salarioBase em saldo, aviso, férias e 13º (calcular-rescisao/motor.ts). Férias vencidas são um sim/não que vale um salário (motor.ts:176), sem contar períodos nem dobra, embora periodos_aquisitivos tenha 13 linhas com em_dobra. Não há desconto de consignado (7 contratos), adiantamento (4 registros) nem pensão. A calculadora envia dependentes_irrf: 0 (CalculadoraRescisaoPage.tsx:302). A multa do art. 477 só entra se o cálculo for refeito com a data de pagamento, e após homologar o valor fica imutável.
- **Escopo, fazer:**
  1. Criar no servidor a montagem dos dados por colaborador: média de variáveis dos últimos 12 meses (folha_itens.detalhes), períodos aquisitivos vencidos e em dobra, dependentes com para_irrf, parcelas de consignado, adiantamentos em aberto, pensão e benefícios.
  2. Estender os dois motores (motor.ts e rescisaoCalc.ts) com esses campos, mantendo a paridade testada; saldo de salário segue sobre o salário contratual e as médias entram em aviso, férias e 13º.
  3. Itemizar os descontos em verbas_rescisorias e no PDF, com teto legal de desconto aplicado e parâmetro documentado.
  4. Na tela, pré-preencher com os dados reais, mostrar a origem de cada número e permitir ajuste com motivo.
  5. Preencher dependentes na calculadora a partir do colaborador importado.
  6. Antes de homologar, pedir a data prevista de pagamento e somar a multa quando passar de 10 dias; ao pagar fora do previsto, avisar e exigir voltar ao cálculo.
  7. Submeter 3 casos calculados à conferência do contador antes do merge.
- **Escopo, NÃO fazer:** Não baixar parcelas nem saldos no banco (só calcular); não recalcular rescisões já homologadas; não criar tipo novo de desligamento.
- **Arquivos e objetos:** `supabase/functions/calcular-rescisao/motor.ts`; `supabase/functions/calcular-rescisao/index.ts`; `src/utils/rescisaoCalc.ts`; `src/utils/rescisaoVerbas.ts`; `src/services/rescisaoService.ts`; `src/pages/CalculadoraRescisaoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Teste: 2 períodos vencidos, 1 em dobra, resultam em 3 remunerações de férias mais 1/3
  - [ ] Teste: média de variáveis de 300,00 aumenta aviso, férias e 13º e não altera o saldo contratual
  - [ ] Teste: consignado, adiantamento e pensão aparecem como verbas de desconto e o líquido não fica negativo
  - [ ] `grep -n "dependentes_irrf: 0" src/pages/CalculadoraRescisaoPage.tsx` retorna 0 linhas
  - [ ] Teste de paridade entre motor.ts e rescisaoCalc.ts com 0 falhas
  - [ ] Conferência dos 3 casos pelo contador anexada à PR
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: rescisao-d-0131, rescisao-d-0254, rescisao-d-0255, rescisao-d-0256, rescisao-d-0257, rescisao-d-0291 → resolvido (E092)
- **Evidência a anexar:** Testes, planilha dos 3 casos e retorno do contador.
- **Rollback:** Reverter a PR e republicar a edge anterior; rescisões já gravadas não são tocadas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E093 — eSocial: registrar à mão o recibo oficial e parar de oferecer um envio que sempre falha

- **Rastreio:** `VA-17`, `VA-42`, `esocial-fi-0416`, `esocial-fi-0548`, `esocial-fi-0628`, `infra-ci-d-0842`
- **Onda · ordem:** 3 · depois de E016, E086 · paralelizável com E087, E088, E089, E092, E097, E099, E100, E102 e mais 5 (CSV)
- **Objetivo de negócio:** A admissão passa a poder ser concluída com o recibo emitido no portal ou pelo contador.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D02
- **Contexto mínimo:** Em produção enviar-esocial devolve 503 por desenho (sem certificado), então "Enviar", "Reenviar" e "Transmitir Lote" sempre falham. contratacaoService.transmitirESocial depende desse envio, logo a admissão nunca fecha essa etapa. O status "erro" só é gravado na falha de admissão (fail_admission_esocial_event); nos demais eventos o botão Reenviar da tela nunca aparece. O gatilho tr_protect_esocial_transport_fields protege os campos de transporte, então o registro manual precisa de função própria no banco.
- **Escopo, fazer:**
  1. Migration canônica com sidecar: função registrar_recibo_esocial(evento, número do recibo, data, observação) só para pode_gerir_rh, que marca origem "manual", grava recibo e data, preenche a admissão quando o evento for S-2200 e escreve no audit_log.
  2. Guardar a origem do recibo (manual ou transmissão) para nunca confundir os dois.
  3. Na ESocialPage, quando a transmissão estiver indisponível, trocar Enviar/Reenviar/Transmitir Lote por "Registrar recibo oficial"; permitir marcar "rejeitado no portal" com motivo, gravando status erro e habilitando a correção.
  4. Na contratação, oferecer a mesma ação para concluir a etapa eSocial.
  5. Substituir o cartão "Status do Webservice" por texto único: transmissão automática desativada, registro manual ativo.
  6. enviar-esocial/index.ts:42: recusar o modo simulado em produção (infra-ci-d-0842).
- **Escopo, NÃO fazer:** Não aceitar recibo começado por SANDBOX; não ligar ESOCIAL_SIMULATE; não criar cliente SOAP; não permitir alterar recibo já registrado sem trilha.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; `public.protect_esocial_transport_fields`; `src/pages/ESocialPage.tsx`; `src/services/esocialService.ts`; `src/hooks/useESocial.ts`; `src/services/contratacaoService.ts`; `src/pages/ContratacaoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a função em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] No banco de teste, registrar recibo por usuário comum falha com 42501 e por RH grava origem manual
  - [ ] No banco de teste, registrar recibo de S-2200 muda admissoes.status_esocial para enviado
  - [ ] Recibo começado por SANDBOX é recusado
  - [ ] Teste de tela: sem transmissão não existem os botões Enviar e Transmitir Lote
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-17, VA-42, esocial-fi-0416, esocial-fi-0548, esocial-fi-0628, infra-ci-d-0842 → resolvido (E093)
- **Evidência a anexar:** Log do banco de teste, run de apply/verify e prints das duas telas.
- **Rollback:** Nova migration removendo a função e revert do front; recibos já gravados permanecem.
- **Se travar:** Sem resposta à D02: Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E094 — Provas de contrato e assinatura: IP do servidor, trilha de auditoria e cancelamento pela tela

- **Rastreio:** `documentos-0172`, `documentos-0198`, `documentos-0208`, `documentos-0210`, `documentos-0214`, `documentos-0278`, `documentos-0285`, `ui-ux-desi-1150`
- **Onda · ordem:** 3 · depois de E042, E086 · paralelizável com E087, E088, E089, E092, E097, E099, E100, E102 e mais 6 (CSV)
- **Objetivo de negócio:** Se um contrato for questionado, a empresa tem quem, quando e de onde, sem lacunas.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D20
- **Contexto mínimo:** A assinatura no Portal do Colaborador insere em documentos_assinatura sem IP (PortalDocumentosTab.tsx:239-251, com comentário de que o servidor registra; nenhum dos 5 gatilhos da tabela faz isso). contratos_gerados não tem gatilho de auditoria; só os tokens têm. O status aceita rascunho, gerado, enviado, assinado e cancelado, mas não existe ação para cancelar nem arquivar. Há dois lembretes diários de assinatura no mesmo horário (12h), com funções diferentes.
- **Escopo, fazer:**
  1. Gatilho em documentos_assinatura que grava ip_assinatura a partir do cabeçalho do gateway, ignorando o valor do cliente, no padrão de admissao_assinar_contrato; precisa rodar antes de tr_enforce_documento_assinatura_hash, que inclui o IP no hash
  2. Gatilho de auditoria em contratos_gerados para geração, mudança de status e assinatura (evento CONTRATO_ASSINADO), guardando o sha256
  3. RPC para cancelar (não assinado) e arquivar (assinado ou encerrado) com motivo, restrita ao RH, e o CHECK com "arquivado"; cancelar revoga os tokens abertos
  4. Botões Cancelar e Arquivar em ContratosGeradosPage com confirmação e motivo
  5. CHECK NOT VALID em contratos.status
  6. Comparar contrato_lembretes_pendentes e contratos_enviar_lembretes_assinatura; se avisarem a mesma pessoa, desligar um
  7. Atualizar docs/contratos/MODELO_LOGICO.md com o que existe
- **Escopo, NÃO fazer:** Não criar chaves criptográficas nem integrar provedor (D20); não apagar contrato.
- **Arquivos e objetos:** tabelas documentos_assinatura, contratos_gerados, contratos; `src/pages/ContratosGeradosPage.tsx`; `src/services/contratoTemplateService.ts`; `src/components/portal/PortalDocumentosTab.tsx`; `docs/contratos/MODELO_LOGICO.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar os gatilhos, a RPC de cancelamento e o desligamento de lembrete repetido
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] .verify.sql devolve só "ok"
  - [ ] INSERT de teste com ip_assinatura forjado grava o IP do gateway ou nulo, nunca o forjado
  - [ ] Mudar status de contrato de teste cria 1 linha na trilha de auditoria
  - [ ] Cancelar contrato assinado pela RPC retorna erro; cancelar "gerado" retorna status cancelado
  - [ ] SELECT em cron.job mostra 1 lembrete diário de assinatura, ou a PR registra por que os dois ficam
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E094 na seção 7 → resolvido (E094)
- **Evidência a anexar:** Saída do .verify.sql, comparação das duas funções de lembrete e captura da tela
- **Rollback:** Migration de reversão (DROP dos gatilhos e RPC; reativar o job)
- **Se travar:** Sem resposta à D20: Seguir com (A): reforçar provas e não contratar nada. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E095 — Vínculo e contrato de experiência nascem com a admissão, inclusive para quem já está cadastrado

- **Rastreio:** `admissao-o-0002`, `admissao-o-0011`, `admissao-o-0121`, `admissao-o-0180`, `colaborado-0359`, `colaborado-0795`, `colaborado-0956`
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E087, E088, E089, E092, E097, E099, E100, E102 e mais 5 (CSV)
- **Objetivo de negócio:** O histórico de vínculos deixa de estar vazio e o fim da experiência avisa antes de virar prazo indeterminado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** vinculoService.criarVinculoInicial só é chamado na readmissão (colaboradorService.ts:320); admissão e cadastro direto não criam vínculo. Em produção, 16 de 16 colaboradores estão sem linha em vinculos e periodos_experiencia está vazia. O limite de 90 dias já é validado no formulário (colaboradorDetalhes.ts:104-117) e o contrato com prazo já pode ser prorrogado, mas nada cria o período nem alerta o fim: a rotina que olha periodos_experiencia (automacaoService.ts:104) não tem quem a chame.
- **Escopo, fazer:**
  1. Criar o vínculo "ativo" na conclusão da admissão e no cadastro direto; falha avisa e não some
  2. Criar o período de experiência (45+45) quando o contrato for CLT de experiência, com a data de admissão
  3. Script de preenchimento dos vínculos faltantes a partir de data_admissao e data_desligamento, idempotente
  4. CHECK em vinculos.status (ativo, encerrado) e periodos_experiencia.status (em_andamento, prorrogado, efetivado, encerrado), limite de 90 dias e fim >= início
  5. Agendar no banco o aviso ao RH 10 e 3 dias antes de cada fim, uma vez por data, e remover o método morto de automacaoService
  6. Corrigir/excluir vínculo na aba Trabalho & Hierarquia, só RH
  7. Testar a recontratação em ambiente de teste: vínculo antigo fechado e novo aberto
- **Escopo, NÃO fazer:** Não inventar data: sem data de admissão, listar e parar; não calcular rescisão antecipada.
- **Arquivos e objetos:** src/services/admissaoService.ts (concluir); `src/services/colaboradorService.ts`; `src/services/vinculoService.ts`; `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx`; tabelas vinculos e periodos_experiencia
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o preenchimento dos vínculos e o novo agendamento
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) de colaboradores sem linha em vinculos retorna 0 depois do preenchimento
  - [ ] Rodar o preenchimento 2 vezes não muda SELECT count(*) FROM vinculos
  - [ ] INSERT com dias_total = 91 em periodos_experiencia falha por CHECK
  - [ ] cron.job_run_details do novo aviso mostra status succeeded
  - [ ] Teste de recontratação confirma 1 vínculo encerrado e 1 ativo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E095 na seção 7 → resolvido (E095)
- **Evidência a anexar:** Contagens antes/depois, saída do .verify.sql e do vitest
- **Rollback:** Apagar só os vínculos marcados pelo preenchimento (guardar a lista de ids), remover o job e os CHECKs
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E096 — Medida disciplinar: anular em vez de apagar, com status fechado e link de ciência protegido

- **Rastreio:** `colaborado-0232`, `colaborado-0235`, `colaborado-0304`, `documentos-0171`, `documentos-0173`, `documentos-0174`, `documentos-0207`
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E087, E088, E089, E092, E097, E099, E100, E102 e mais 6 (CSV)
- **Objetivo de negócio:** Advertência ou suspensão aplicada nunca some do histórico do colaborador.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** MedidasTable.tsx:359 e :440 mostram Excluir em qualquer medida, em 1 clique e sem confirmação, e o service apaga fisicamente. O gatilho tr_proibir_delete_medida_aplicada (20260712212615) olha a coluna status, não status_workflow, que é a usada pela tela. A coluna status aceita qualquer texto e convive com status_workflow, que já é restrita; o log do workflow também não valida. O link de ciência usa token guardado como na criação (ver documentos-0207). Produção: 0 medidas, momento certo para mudar.
- **Escopo, fazer:**
  1. Esconder Excluir fora de rascunho e pedir confirmação no rascunho (conferir a PR #1889)
  2. Criar anulação com motivo e autor, restrita ao RH, que mantém a linha e aparece no histórico
  3. Garantir no gatilho que status_workflow diferente de rascunho não pode ser apagado
  4. Eleger status_workflow como oficial: CHECK em status, de_status e para_status com os 8 valores já aceitos (mais anulada)
  5. Guardar só o hash do token de ciência e ajustar as funções de gerar, consultar e registrar
  6. Validar com Zod: suspensão com dias entre 1 e 30, data, motivo e colaborador obrigatórios
- **Escopo, NÃO fazer:** Não alterar a integração com folha/ponto nem o texto dos documentos.
- **Arquivos e objetos:** `src/components/medidas-disciplinares/MedidasTable.tsx`; `src/services/medidasDisciplinaresService.ts`; tabelas medidas_disciplinares, medidas_disciplinares_workflow_log, medidas_ciencia_tokens; funções medida_gerar_link_ciencia, medida_consultar_por_token, medida_registrar_ciencia_publica
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o bloqueio de exclusão, os CHECKs e a troca do token
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] DELETE de medida aplicada em teste retorna erro
  - [ ] Anular grava motivo e autor e a linha continua no SELECT
  - [ ] INSERT com status inventado falha por CHECK nas 2 tabelas
  - [ ] Link de ciência novo abre a página pública e registra ciência 1 vez
  - [ ] npx vitest run medidas termina com 0 failed, incluindo suspensão de 31 dias recusada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E096 na seção 7 → resolvido (E096)
- **Evidência a anexar:** Saída do .verify.sql e do vitest
- **Rollback:** Migration de reversão com os corpos anteriores; como há 0 medidas, não há dado a converter
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E097 — Ligar o Sentry de verdade: erro de tela e de função chega com dado pessoal mascarado

- **Rastreio:** `AUD-9-2`, `VA-54`, `AUD-10-2`, `infra-ci-d-0219`, `infra-ci-d-0226`, `infra-ci-d-1381`, `infra-ci-d-1467`, `infra-ci-d-1059`, `infra-ci-d-1060`, `infra-ci-d-1489` e mais 26 (seção 7)
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E087, E088, E089, E090, E091, E092, E093, E094 e mais 15 (CSV)
- **Objetivo de negócio:** Quando uma tela quebra para um funcionário, a equipe fica sabendo sem depender de alguém reclamar.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D28
- **Contexto mínimo:** src/main.tsx:21-86 só inicia o Sentry se VITE_SENTRY_DSN existir no build, e ela não está na Vercel: healthcheck e smoke pós-deploy estão vermelhos desde 18/12 só por isso, o que esconde qualquer outra falha. Mesmo ligado, ErrorBoundary.tsx e RouteErrorBoundary.tsx não mandam o erro ao Sentry (0 usos de captureException em src) e o beforeSend não mascara dado pessoal. Existe redator pronto em src/services/loggerService.ts:20-60.
- **Escopo, fazer:**
  1. Criar ou confirmar o projeto Sentry (D28)
  2. Antes de ligar: mascarar CPF, e-mail e salário no beforeSend, reaproveitando o redator do loggerService
  3. Chamar captureException nos dois boundaries e, com tracesSampleRate baixo, medir LCP, INP, CLS e TTFB por rota
  4. Cadastrar VITE_SENTRY_DSN e SENTRY_AUTH_TOKEN na Vercel (Production), SENTRY_DSN nas edges (_shared/sentry.ts:24) e SENTRY_RELEASE_TRACKING=1
  5. Ligar o modo jitless do zod, para parar o aviso de eval da CSP
  6. Criar 2 regras de aviso: erro novo em produção e pico de erros
- **Escopo, NÃO fazer:** Não ligar a DSN antes da máscara, não ativar replay sem maskAllText e não abrir a CSP com unsafe-eval.
- **Arquivos e objetos:** `src/main.tsx`; `src/errors/ErrorBoundary.tsx`; `src/components/RouteErrorBoundary.tsx`; `src/services/loggerService.ts`; `vite.config.ts`; `supabase/functions/_shared/sentry.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de cadastrar DSN e token na Vercel e no Supabase
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Teste unitário: evento com CPF, e-mail e salário sai do beforeSend sem os três valores
  - [ ] Teste unitário: erro lançado dentro de cada boundary chama captureException 1 vez
  - [ ] Erro provocado em produção aparece no Sentry com release igual ao SHA da main e linha do código-fonte (id do evento)
  - [ ] Runs de Healthcheck e Smoke pós-deploy na main = success (links)
  - [ ] Console do navegador em /auth sem violação de CSP por eval
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge; primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 36 IDs de E097 na seção 7 → resolvido (E097)
- **Evidência a anexar:** Id do evento de teste no Sentry e links dos dois runs verdes.
- **Rollback:** Apagar VITE_SENTRY_DSN na Vercel e refazer o deploy: o app volta a não enviar nada.
- **Se travar:** Sem resposta à D28: Avisos por e-mail e issue no GitHub; o Sentry aguarda a conta, e o healthcheck segue vermelho. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E098 — Fazer o painel de saúde enxergar rotina falhando, ponte com erro e telemetria perdida

- **Rastreio:** `AUD-10-1`, `infra-ci-d-1019`, `infra-ci-d-1048`, `infra-ci-d-0792`, `infra-ci-d-1013`, `infra-ci-d-1016`, `infra-ci-d-1670`, `infra-ci-d-0595`, `infra-ci-d-0645`, `infra-ci-d-1383` e mais 8 (seção 7)
- **Onda · ordem:** 3 · depois de E008, E086 · paralelizável com E097, E100, E103, E105
- **Objetivo de negócio:** O painel deixa de mostrar tudo parado ou tudo certo por engano e passa a apontar a rotina que falhou de madrugada.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** get_cron_jobs_health() (migration 20260712222252) filtra nomes 'lovable-%' e nenhum job ativo usa esse prefixo: o painel nasce vazio. Por isso duas rotinas falharam a semana inteira sem que o painel mostrasse (corrigidas na E008). Em healthcheck/index.ts:44-52 a ponte conta como boa mesmo respondendo erro. No external-db-bridge o envio da telemetria não usa EdgeRuntime.waitUntil, e os erros :711-783 perdem code, details e trace_id.
- **Escopo, fazer:**
  1. Confirmar que a E008 religou as duas rotinas (cron.job_run_details = succeeded)
  2. Migration com sidecar: a função devolve todos os jobs, com última execução, status e falhas em 7 dias
  3. AdminDiagnosticoMigracaoPage: trocar a lista esperada pelos jobs reais e marcar falha, não só ausência
  4. healthcheck: ponte reprova quando a consulta volta com erro; gravar em health_checks, que metrics/index.ts:63 já lê
  5. Bridge: waitUntil no flush, como em _shared/monitor.ts:26-28, e log de erro único com code, details, hint e trace_id
- **Escopo, NÃO fazer:** Não recriar as rotinas pelo painel do Supabase e não mudar o contrato HTTP da ponte.
- **Arquivos e objetos:** supabase/migrations/ (nova + sidecar .verify.sql); `supabase/functions/healthcheck/index.ts`; `supabase/functions/metrics/index.ts`; `supabase/functions/external-db-bridge/index.ts`; `src/pages/AdminDiagnosticoMigracaoPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de aplicar a migration e publicar as 3 funções
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM get_cron_jobs_health() é igual ao count(*) de cron.job
  - [ ] As 2 rotinas de notificação têm status succeeded em cron.job_run_details no dia seguinte
  - [ ] Teste Deno: consulta da ponte com error devolve healthcheck degradado, não ok
  - [ ] SELECT count(*) FROM health_checks nas últimas 24 h ≥ 1
  - [ ] Captura de /admin/diagnostico-migracao com 0 rotina "faltando"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 18 IDs de E098 na seção 7 → resolvido (E098)
- **Evidência a anexar:** Run do canonical-migrations, id da publicação das edges e resultado das consultas.
- **Rollback:** Migration que restaura a definição anterior da função; republicar as edges do commit anterior.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E099 — Healthcheck que reprova rotina quebrada e avisa fora do GitHub

- **Rastreio:** `AUD-9-4`, `VA-55`, `infra-ci-d-0032`, `infra-ci-d-1001`, `infra-ci-d-1053`, `infra-ci-d-1117`, `infra-ci-d-0969`, `infra-ci-d-1111`, `infra-ci-d-1312`, `infra-ci-d-1233` e mais 17 (seção 7)
- **Onda · ordem:** 3 · depois de E086, E097, E098 · paralelizável com E087, E088, E089, E090, E091, E092, E093, E094 e mais 14 (CSV)
- **Objetivo de negócio:** Uma falha de produção chega ao responsável em até 1 hora, por um canal que ele de fato lê.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D28
- **Contexto mínimo:** healthcheck.yml roda a cada 6 h e scripts/healthcheck.sh não olha rotinas do banco nem volume de erros: 2 rotinas falharam 7 dias seguidos e a telemetria acumulou cerca de 9,6 mil erros desde 17/12 sem nenhum aviso. O teste de métricas é opcional por um comentário vencido (:288), embora a ponte já responda 200. A falha só vira issue, com duplicação tratada à mão dentro do YAML, mesmo existindo scripts/ci/issue-rotativa.mjs.
- **Escopo, fazer:**
  1. Passar a rodar de hora em hora e gravar tabela com URL, SHA e resultado de cada teste no resumo do run
  2. Reprovar quando get_cron_jobs_health() trouxer job com falha nas últimas 24 h ou quando os erros da telemetria passarem de um limite versionado
  3. Testar também cabeçalhos de segurança, validade do certificado, um arquivo de /assets e resposta 402 (cota do plano)
  4. Tornar REQUIRE_METRICS=1 o padrão
  5. Trocar a duplicação do YAML por issue-rotativa.mjs: 1 issue por falha, fechada na recuperação; o job de RLS ao vivo passa a fechar a #1030
  6. Enviar aviso ao canal da D28 na primeira falha e na recuperação
- **Escopo, NÃO fazer:** Não avisar a cada execução repetida, não pôr dado de funcionário na mensagem e não usar credencial de escrita.
- **Arquivos e objetos:** `.github/workflows/healthcheck.yml`; `scripts/healthcheck.sh`; `scripts/ci/issue-rotativa.mjs`; `scripts/ci/notifica-falha.mjs`; `.github/workflows/post-deploy-smoke.yml`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de mudar os workflows e cadastrar o segredo do canal
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Teste em scripts/tests: resposta simulada com job falhando faz healthcheck.sh sair com código ≠ 0
  - [ ] Run manual com falha simulada cria 1 issue e 1 aviso; a segunda falha não cria outra
  - [ ] Run seguinte verde fecha a issue e envia o aviso de recuperação
  - [ ] Resumo do run mostra URL e SHA iguais aos do deploy de produção
  - [ ] Issue #1030 fechada pelo workflow
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 27 IDs de E099 na seção 7 → resolvido (E099)
- **Evidência a anexar:** Links do run com falha simulada, da issue aberta e fechada e do aviso recebido.
- **Rollback:** Reverter a PR devolve a frequência e os testes anteriores.
- **Se travar:** Sem resposta à D28: Avisos por e-mail e issue no GitHub; o Sentry aguarda a conta, e o healthcheck segue vermelho. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E100 — Aposentar os webhooks paralelos e deixar a malha de eventos como único canal com outros sistemas

- **Rastreio:** `integracoe-0418`, `integracoe-0349`, `integracoe-0509`, `integracoe-0461`, `integracoe-0449`, `integracoe-0417`, `integracoe-0541`, `edge-funct-0016`, `edge-funct-0500`, `edge-funct-0320` e mais 15 (seção 7)
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E087, E088, E089, E090, E091, E092, E093, E094 e mais 13 (CSV)
- **Objetivo de negócio:** A tela para de prometer avisos a sistemas externos que nunca são enviados.
- **Tipo:** integração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D37
- **Contexto mínimo:** Em Integrações, "Novo Webhook" grava em webhooks_config e diz que a URL vai receber eventos (ConfigPanels.tsx), mas ninguém chama a função disparo-webhooks; a tabela tem 0 linhas. Na entrada, a função webhook valida a assinatura, registra e responde 202 "não processado" (webhook/index.ts, etapa 085); a última conferência dizia que faltava WEBHOOK_SECRET. O padrão do ecossistema é a malha: gatilhos em colaboradores, ferias e feriados publicam, e a rotina que aciona eventos-despachante rodou 10.080 vezes sem erro em 7 dias, com 2 destinos cadastrados. eventos-inbox é a entrada, ainda com 0 eventos recebidos.
- **Escopo, fazer:**
  1. Confirmar D37 (passos abaixo: opção A) e conferir em evento_fila_saude que a malha não tem evento morto; se tiver, registrar e avisar o dono antes de remover o caminho paralelo.
  2. Conferir que webhooks_config, webhooks_logs e webhook_logs seguem com 0 linhas; havendo linha, parar e levar ao dono.
  3. Remover o cartão e o painel de Webhooks de IntegracoesPage/ConfigPanels, a aba Webhooks de Configurações e listarWebhooks/criarWebhook de colaboradorDetalhesService.ts.
  4. Remover webhookService.ts, useWebhooksAvancados.ts e o objeto webhookService de integracaoService.ts, com seus testes.
  5. Remover as pastas disparo-webhooks e webhook, os blocos no config.toml e os nomes em scripts/audit-security-config.mjs.
  6. Com aprovação, apagar as duas funções no projeto Supabase.
  7. Escrever em docs/MAPA_API.md como um sistema novo se conecta: eventos-inbox, evento_destinos, colaboradores-api e calendario-api.
  8. Se a decisão for B: publicar disparo-webhooks, criar WEBHOOK_DISPATCH_KEY, acionar a função a partir da fila da malha, validar https e endereço público ao salvar e restringir a tabela a admin/RH.
- **Escopo, NÃO fazer:** Não apagar as tabelas nesta etapa (pedir à área de banco). Não mexer em eventos-despachante, eventos-inbox nem no kit promo-tarefas, que é copiado de outro repositório. Não criar segundo mecanismo de fila.
- **Arquivos e objetos:** `src/components/integracoes/ConfigPanels.tsx`; `src/pages/IntegracoesPage.tsx`; `src/components/settings/InlineTabs.tsx`; `src/pages/ConfiguracoesPage.tsx`; `src/services/webhookService.ts`; `src/hooks/useWebhooksAvancados.ts`; `src/services/integracaoService.ts`; `src/services/colaboradorDetalhesService.ts`; `supabase/functions/disparo-webhooks/`; `supabase/functions/webhook/`; `supabase/config.toml`; `scripts/audit-security-config.mjs`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a exclusão das funções webhook e disparo-webhooks
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] `SELECT (SELECT count(*) FROM webhooks_config), (SELECT count(*) FROM webhook_logs)` devolve 0 e 0 antes da remoção
  - [ ] `grep -rn "Novo Webhook" src --include=*.tsx` devolve 0 linhas
  - [ ] `node scripts/audit-security-config.mjs` termina com código 0
  - [ ] `npm run typecheck` e `npm run test` terminam com código 0
  - [ ] POST em /functions/v1/webhook e /functions/v1/disparo-webhooks responde 404 após a exclusão
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 25 IDs de E100 na seção 7 → resolvido (E100)
- **Evidência a anexar:** Consulta das contagens, prints das duas telas, status 404 das duas rotas.
- **Rollback:** Reverter a PR e republicar as duas funções; as tabelas continuam intactas.
- **Se travar:** Sem resposta à D37: Esconder só o botão "Novo Webhook" (não promete o que não faz) e manter as funções no ar até a resposta. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E101 — Página Integrações: mostrar o estado real de cada conexão, inclusive da malha de eventos

- **Rastreio:** `integracoe-0066`, `integracoe-0185`, `integracoe-0228`, `integracoe-0408`, `integracoe-0348`, `integracoe-0347`, `integracoe-0068`, `integracoe-0308`
- **Onda · ordem:** 3 · depois de E086, E100 · paralelizável com E097, E099, E103, E105
- **Objetivo de negócio:** O dono abre uma tela e sabe o que está ligado, parado ou com falha, sem depender de texto fixo.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os cartões Contabilidade, eSocial e Relógio de Ponto têm estado escrito no código (src/pages/IntegracoesPage.tsx, integracoesFixas). O banco já diz a verdade: certificados_digitais 0 linhas, ponto_rep_dispositivos 0, lancamentos_contabeis 5. A saúde da malha existe nas visões evento_fila_saude e evento_rota_saude, sem acesso pela tela. A aba "Integ. Logs" lê logs_integracoes, que está vazia porque o único gravador, gerar-guias/index.ts:393, usa colunas inexistentes e esconde o erro. A aba "Integ." lista a tabela integracoes, também vazia e sem quem grave.
- **Escopo, fazer:**
  1. Criar por migration a RPC integracoes_estado(p_empresa_id), só para admin/RH da empresa, devolvendo contagem e última atividade de: certificado, relógios, lançamentos contábeis, canal de mensagem e, só para admin geral, pendentes, mortos e última entrega da malha.
  2. Incluir a RPC na lista do gateway e regenerar os tipos.
  3. Trocar integracoesFixas pela resposta da RPC: Ativo, Configurado sem uso, Não configurado, Com falha, com a data da última atividade.
  4. Acrescentar cartão "Malha de eventos" com destinos, pendentes e falhas, sem mostrar URL nem nome de segredo.
  5. Corrigir o insert de gerar-guias para as colunas reais (tipo, mensagem, detalhes, status) e enviar falha ao Sentry.
  6. Remover a aba "Integ." baseada na tabela integracoes e apontar para /integracoes.
  7. Criar IntegracoesPage.test.tsx e um spec e2e que abre /integracoes.
- **Escopo, NÃO fazer:** Não criar tela de cadastro de destinos da malha. Não mostrar segredo, URL ou dado de colaborador. Não marcar eSocial como ativo por haver certificado: transmissão real é da área de eSocial.
- **Arquivos e objetos:** `src/pages/IntegracoesPage.tsx`; `src/components/settings/InlineTabs.tsx`; `src/pages/ConfiguracoesPage.tsx`; `src/components/settings/LogsIntegracoesTab.tsx`; `supabase/functions/gerar-guias/index.ts`; `supabase/functions/external-db-bridge/validation.ts`; visões evento_fila_saude e evento_rota_saude; ⚠ confirmar: migration nova com sidecar .verify.sql
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration e a mudança na lista de RPC do gateway
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] `grep -n integracoesFixas src/pages/IntegracoesPage.tsx` devolve 0 linhas
  - [ ] SQL como usuário sem vínculo com a empresa: integracoes_estado devolve erro de permissão ou 0 linhas
  - [ ] Com 0 linhas em certificados_digitais, o cartão eSocial mostra "Não configurado" (teste vitest)
  - [ ] Após emitir uma guia de teste, `SELECT count(*) FROM logs_integracoes` passa de 0 para pelo menos 1
  - [ ] Spec e2e de /integracoes termina verde no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E101 na seção 7 → resolvido (E101)
- **Evidência a anexar:** Print da página com dados reais, resposta da RPC, linha criada em logs_integracoes.
- **Rollback:** Reverter a PR do front; DROP FUNCTION integracoes_estado por migration de reversão.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E102 — WhatsApp/Zapp: interruptores de aviso passam a valer e o RH vê o histórico de envios

- **Rastreio:** `integracoe-0295`, `integracoe-0455`, `integracoe-0183`, `integracoe-0208`, `integracoe-0245`, `integracoe-0375`, `integracoe-0376`, `integracoe-0307`
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 3 (CSV)
- **Objetivo de negócio:** Desligar um aviso realmente impede o envio, e o RH sabe quem recebeu a mensagem.
- **Tipo:** integração · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O painel tem três chaves em "Notificações Automáticas": ponto, férias e holerite (ConfigPanels.tsx:782-799). Elas são gravadas em whatsapp_config, mas nenhuma função as lê na hora de enviar: distribuir-holerites/index.ts:366 envia sem conferir. Aviso de ponto e de férias por WhatsApp nem existe. O canal oficial é o Zapp Web V2 (_shared/canalWhatsapp.ts, decisão de 14/12/2026). whatsapp_mensagens_logs tem 32 linhas, mas listLogs não aparece em nenhuma tela. whatsapp-send gera requestId novo a cada chamada, então repetir o clique pode mandar duas vezes.
- **Escopo, fazer:**
  1. distribuir-holerites: antes do canal WhatsApp, ler notificar_holerite da empresa; se desligado, registrar "desativado_pela_empresa" e não enviar.
  2. Retirar da tela as chaves de ponto e de férias, que não têm envio por trás, e trocar o texto do cartão que promete alerta de ponto.
  3. Trocar o título "WhatsApp (Evolution)" por "WhatsApp (Zapp Web V2)", citando o número pessoal como reserva.
  4. Criar aba "Envios" no painel com listLogs: data, colaborador, canal, situação e motivo da falha, com telefone mascarado e paginação.
  5. whatsapp-send: aceitar request_id do navegador (uma por clique) e usá-lo no lugar de crypto.randomUUID().
  6. Registrar no log o canal usado e o motivo da troca de canal, sem telefone completo nem chave.
  7. Teste Deno do handler whatsapp-send com o Zapp simulado: sucesso, falha, repetição da mesma chave e canal não configurado.
- **Escopo, NÃO fazer:** Não criar envio de ponto ou férias por WhatsApp. Não criar tela de modelos: a tabela está vazia e o Zapp cuida do texto; remover listTemplates/sendTemplateMessage só se seguirem sem uso. Não gravar chave nem telefone completo no log.
- **Arquivos e objetos:** `src/components/integracoes/ConfigPanels.tsx`; `src/pages/IntegracoesPage.tsx`; `src/services/whatsappService.ts`; `supabase/functions/distribuir-holerites/index.ts`; `supabase/functions/whatsapp-send/index.ts`; `supabase/functions/_shared/canalWhatsapp.ts`; tabelas whatsapp_config e whatsapp_mensagens_logs; ⚠ confirmar: supabase/functions/whatsapp-send/index.test.ts (novo)
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste de distribuir-holerites com notificar_holerite=false registra 0 chamadas ao Zapp e à Evolution
  - [ ] `grep -rnE "Notificar (registro de ponto|aviso de férias)" src --include=*.tsx` devolve 0 linhas
  - [ ] A aba "Envios" mostra os registros de whatsapp_mensagens_logs da empresa atual, com telefone mascarado (print)
  - [ ] Duas chamadas a whatsapp-send com o mesmo request_id usam o mesmo requestId no Zapp (teste)
  - [ ] `deno test supabase/functions/whatsapp-send/ supabase/functions/distribuir-holerites/` termina com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E102 na seção 7 → resolvido (E102)
- **Evidência a anexar:** Saída dos testes, print da aba Envios e do painel sem as duas chaves.
- **Rollback:** Reverter a PR e republicar whatsapp-send e distribuir-holerites.
- **Se travar:** Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E103 — Provar em produção que e-mail, push e Zapp funcionam, com um envio real de cada

- **Rastreio:** `integracoe-0510`, `integracoe-0442`, `integracoe-0435`, `integracoe-0453`, `integracoe-0396`, `integracoe-0518`, `integracoe-0560`, `integracoe-0301`, `edge-funct-0497`, `edge-funct-0370` e mais 15 (seção 7)
- **Onda · ordem:** 3 · depois de E086, E102 · paralelizável com E087, E088, E089, E090, E091, E092, E093, E094 e mais 12 (CSV)
- **Objetivo de negócio:** Saber com prova o que o sistema consegue enviar hoje e quais chaves ainda faltam cadastrar.
- **Tipo:** verificação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O código dos canais está pronto; o que falta saber é se as chaves existem no ambiente. Em 13/11, docs/prod-readiness.md registrou RESEND_API_KEY e EMAIL_FROM presentes e DEEPSEEK_API_KEY ausente (leitura de documento, assistente e biometria param sem ela). O agendador do dreno já roda a cada 15 min (agendador-edge.yml). push_subscriptions tem 0 linhas e fila_notificacoes tem 1. O envio pelo Zapp precisa de ZAPP_MENSAGENS_URL e ZAPP_MENSAGENS_SECRET (canalWhatsapp.ts), que nenhuma leitura confirmou.
- **Escopo, fazer:**
  1. Listar só os NOMES dos secrets do projeto canônico e das variáveis da Vercel; montar matriz: canal, chave, presente ou ausente, o que para sem ela.
  2. Chaves a conferir: RESEND_API_KEY, EMAIL_FROM, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, ZAPP_MENSAGENS_*, DEEPSEEK_API_KEY, CRON_SECRET, EXTERNAL_DB_PUBLISHABLE_KEY, CSRF_DOUBLE_SUBMIT, SLACK_WEBHOOK_URL e ESOCIAL_SIMULATE.
  3. Para cada canal com chave presente, fazer 1 envio ao próprio dono ou ao usuário de teste e guardar a situação gravada: e-mail pela fila, push pelo navegador, Zapp por whatsapp-send.
  4. Se a chave faltar: registrar o canal como desligado, conferir que a tela diz "não configurado" e pedir a chave ao dono com o passo a passo de onde cadastrar.
  5. Se o envio falhar com a chave presente: abrir issue com a mensagem sanitizada; não corrigir aqui.
  6. Gravar a matriz em docs/env-matrix.md, sem valores.
- **Escopo, NÃO fazer:** Nunca imprimir valor de segredo. Não cadastrar chave por conta própria. Não enviar mensagem a colaborador real. Não ligar a geração de imagens nem a transmissão do eSocial. A prova da IA é da E108.
- **Arquivos e objetos:** `supabase/functions/_shared/outboundDelivery.ts`; `supabase/functions/_shared/canalWhatsapp.ts`; `supabase/functions/_shared/webPush.ts`; `supabase/functions/_shared/aiProvider.ts`; `supabase/functions/processar-agendamentos/filaNotificacoes.ts`; `.github/workflows/agendador-edge.yml`; `docs/prod-readiness.md`; ⚠ confirmar: docs/env-matrix.md (novo)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar qualquer cadastro de segredo novo
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] docs/env-matrix.md tem uma linha por chave listada, com presente/ausente e data da leitura, sem nenhum valor
  - [ ] `SELECT status FROM fila_notificacoes WHERE id = '<id do teste>'` devolve enviado, ou o motivo está na matriz
  - [ ] whatsapp_mensagens_logs tem 1 linha nova do teste com status sent, ou o motivo está na matriz
  - [ ] Leitura de documento fictício responde 200, ou a matriz marca DEEPSEEK_API_KEY ausente
  - [ ] Os 3 últimos runs do agendador-edge.yml estão com conclusão success
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 25 IDs de E103 na seção 7 → resolvido (E103)
- **Evidência a anexar:** Matriz preenchida, ids dos envios de teste, links dos runs do agendador.
- **Rollback:** Só leitura e 1 envio de teste por canal; nada a desfazer além de apagar o arquivo de documentação.
- **Se travar:** Leitura negada: registrar qual permissão falta e marcar ⛔.

#### E104 — Lembretes automáticos do DP: documento, experiência, férias e aniversário, sem precisar abrir tela

- **Rastreio:** `edge-funct-0367`, `edge-funct-0062`, `edge-funct-0059`, `edge-funct-0060`, `edge-funct-0061`, `edge-funct-0460`, `edge-funct-0578`, `integracoe-0454`
- **Onda · ordem:** 3 · depois de E008, E039, E086 · paralelizável com E097, E099, E100, E103, E105
- **Objetivo de negócio:** O RH é avisado de exame, documento, experiência, férias e aniversário sem precisar abrir uma tela.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** alertas-dp calcula férias, experiência e exame, mas só roda por botão (MorningBriefing.tsx:102, SystemHealthTab.tsx:110). Documento vencendo e aniversário não têm rotina: automacaoService.ts, que faria isso, não tem chamador. A tela não mostra se o e-mail do alerta saiu. O aviso de exame é religado antes, na E008.
- **Escopo, fazer:**
  1. Criar a função SQL notificar_lembretes_dp para: férias perto do limite, fim de experiência em 7 dias, documentos com data_validade em 30 dias e aniversariantes do dia. Avisos no sistema, só para RH/admin da empresa, sem repetir no mesmo dia.
  2. Agendar a rotina uma vez por dia no pg_cron, seguindo o padrão da migration 20261217100000.
  3. Enfileirar também 1 e-mail-resumo diário por destinatário em fila_notificacoes, com chave única por dia; o dreno já existe.
  4. alertas-dp: mandar Idempotency-Key ao Resend e avisar quando a lista de destinatários for cortada; nas telas, mostrar email_delivery em vez de só "sucesso".
  5. Remover automacaoService.ts e seus testes.
  6. Conferir antes as rotinas de férias, contrato e assinatura já agendadas, para não duplicar aviso.
- **Escopo, NÃO fazer:** Não mandar mensagem ao colaborador, só ao RH. Não colocar dado de saúde no e-mail: só a quantidade e o link. Não mexer nas duas rotinas da E008.
- **Arquivos e objetos:** supabase/migrations/20261217100000_cron_aso_e_backup_stale.sql (referência); `supabase/functions/alertas-dp/index.ts`; `src/components/dashboard/MorningBriefing.tsx`; `src/components/dashboard/SystemStatusCard.tsx`; `src/components/settings/SystemHealthTab.tsx`; `src/services/automacaoService.ts`; tabelas notificacoes, asos, documentos, fila_notificacoes; ⚠ confirmar: migration nova com .verify.sql
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration e o agendamento
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Executar a rotina 2 vezes no mesmo dia em banco de teste cria aviso só na primeira
  - [ ] Teste SQL com 1 documento vencendo em 10 dias gera 1 aviso para o RH e 0 para o colaborador
  - [ ] `grep -c Idempotency-Key supabase/functions/alertas-dp/index.ts` é maior que 0
  - [ ] `ls src/services/automacaoService.ts` devolve "No such file"
  - [ ] cron.job_run_details mostra 3 execuções seguidas succeeded da rotina nova
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 8 IDs de E104 na seção 7 → resolvido (E104)
- **Evidência a anexar:** Erro original do cron, execuções verdes, avisos gerados com nomes ocultos.
- **Rollback:** cron.unschedule da rotina nova e DROP FUNCTION por migration de reversão; reverter a PR do front.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E105 — Exame obrigatório por evento: travar admissão sem ASO apto e listar os exames devidos

- **Rastreio:** `VA-27`, `sst-saude--0169`, `sst-saude--0172`, `sst-saude--0070`
- **Onda · ordem:** 3 · depois de E008, E070, E075, E086 · paralelizável com E087, E088, E089, E090, E091, E092, E094, E096 e mais 14 (CSV)
- **Objetivo de negócio:** Ninguém é admitido sem exame admissional apto e o RH vê quem precisa de exame periódico, de retorno, de mudança de função ou demissional.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D24
- **Contexto mínimo:** O item "Exame admissional (ASO)" é uma caixinha manual (DetalhesAdmissaoDialog.tsx:210; contratacaoService.ts:120) e admissaoService.concluir cria o colaborador sem consultar exame algum. Há uma dificuldade real: asos.colaborador_id é obrigatório e o colaborador só nasce na conclusão, então o ASO do candidato não tem onde ficar antes disso. Para os demais eventos, só o vencimento do ASO é avisado, por um cron diário (notificar-asos-vencendo-diario) que está falhando há 7 dias; a correção está na PR #1892.
- **Escopo, fazer:**
  1. Na etapa Exame da admissão, trocar a caixinha por um formulário curto (data, médico, CRM, resultado, PDF no bucket documentos-admissao) gravado em admissoes.metadata.aso_admissional; marcar checklist_exame_admissional só a partir dele.
  2. Em admissaoService.concluir e na passagem para contrato, recusar quando não houver ASO com resultado apto ou apto_com_restricoes, com mensagem que diga o que falta.
  3. Ao criar o colaborador, inserir a linha correspondente em asos (tipo admissional), de forma idempotente.
  4. Em AdminAgendamentoExamesPage, criar a lista "Exames devidos", calculada na leitura: desligamento aberto sem ASO demissional, afastamento encerrado com mais de 30 dias sem ASO de retorno, troca de cargo sem ASO de mudança de função e ASO vencido; cada linha com o botão Agendar já preenchido.
  5. Testes da trava (sem ASO, inapto, apto), da conclusão repetida, da lista de devidos e da tela AdminAsoWorkflowPage.
- **Escopo, NÃO fazer:** Não criar gatilho nem coluna no banco. Não aplicar a trava a admissões já concluídas. Não emitir o ASO pelo sistema: quem emite e assina é o médico.
- **Arquivos e objetos:** `src/services/admissaoService.ts`; `src/services/contratacaoService.ts`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx`; `src/components/admissoes/AdmissoesKanban.tsx`; `src/components/admissoes/kanbanComum.ts`; `src/pages/AdminAgendamentoExamesPage.tsx`; `src/pages/AdminAsoWorkflowPage.tsx`; ⚠ confirmar a origem do histórico de troca de cargo
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste de admissaoService.concluir sem aso_admissional rejeita e nenhum INSERT em colaboradores é chamado
  - [ ] Teste com ASO apto cria 1 linha em asos, e a segunda conclusão não cria outra
  - [ ] Teste da lista de devidos cobre os 4 eventos com casos positivo e negativo
  - [ ] npx vitest run src/services/__tests__ src/pages/__tests__ termina com 0 falhas
  - [ ] Existe src/pages/__tests__/AdminAsoWorkflowPage.test.tsx passando no job Unit Tests
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-27, sst-saude--0070, sst-saude--0169, sst-saude--0172 → resolvido (E105)
- **Evidência a anexar:** Resumo dos testes e captura da mensagem de bloqueio na empresa E2E.
- **Rollback:** git revert; os dados em metadata ficam sem efeito.
- **Se travar:** Sem resposta à D24: Executar a (A) apenas para admissões novas; as já concluídas não mudam. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E106 — Lista de Pendências do painel com itens reais, em vez de uma tabela que ninguém preenche

- **Rastreio:** `relatorios-0404`, `outros-0563`, `VA-59`, `relatorios-0329`
- **Onda · ordem:** 3 · depois de E008, E078, E086 · paralelizável com E087, E088, E089, E092, E097, E099, E100, E102 e mais 6 (CSV)
- **Objetivo de negócio:** O RH abre o painel e vê o que de fato espera uma ação, com o link para resolver.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A tabela pendencias tem 0 linhas, nenhum código insere nela e está fora do tempo real, assim como conformidade_ponto_logs. A lista do painel, por isso, nunca mostra nada.
- **Escopo, fazer:**
  1. Lista de Pendências: derivar de férias, ajustes de ponto, documentos_assinatura e vw_cadastro_incompleto da empresa, com link para a origem; a ação de status vira "abrir".
  2. Remover do front a leitura e a gravação de public.pendencias e a assinatura em tempo real dela.
  3. Migration canônica com .verify.sql que publica conformidade_ponto_logs no tempo real.
- **Escopo, NÃO fazer:** Não apagar a tabela pendencias (entra na E113 se ficar sem uso). Não mexer nas rotinas de aviso, que são da E008 e da E104.
- **Arquivos e objetos:** supabase/migrations/<nova>_realtime_conformidade.sql e .verify.sql; `src/hooks/usePendencias.ts`; `src/components/dashboard/AnalyticsSection.tsx`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='conformidade_ponto_logs' retorna 1
  - [ ] grep -rn "from('pendencias')" src retorna 0 linhas
  - [ ] Teste: 1 ajuste em_analise e 1 cadastro incompleto geram 2 itens na lista
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-59, outros-0563, relatorios-0329, relatorios-0404 → resolvido (E106)
- **Evidência a anexar:** Captura do painel com nomes ocultos, consulta da publicação e saída dos testes.
- **Rollback:** Reverter a PR do front e retirar a tabela da publicação por migration de volta.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E107 — Relatórios agendados: editar, cobrir todos os tipos, não duplicar na repetição e provar a entrega

- **Rastreio:** `VA-58`, `relatorios-0378`, `relatorios-0379`, `relatorios-0443`, `relatorios-0398`, `relatorios-0454`, `relatorios-0602`, `relatorios-0299`, `relatorios-0268`, `relatorios-0109`
- **Onda · ordem:** 3 · depois de E086, E103 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 4 (CSV)
- **Objetivo de negócio:** O relatório programado chega ao e-mail do gestor uma vez, legível, e pode ser corrigido sem apagar.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O agendador roda a cada 15 min e responde HTTP 200 desde dezembro (docs/qa/05-PROGRESSO.md, etapa 094), mas relatorios_agendados e log_envio_relatorios têm 0 linhas: nenhuma entrega real foi provada. A tela só cria e exclui (RelatoriosAgendadosTab.tsx), embora exista policy de UPDATE, e a exclusão não trata erro. A edge aceita 5 tipos (enviar-relatorio/index.ts:50) e manda colunas técnicas como colaborador_id. Na falha, releaseClaim grava a nova hora em proximo_envio e a chave de envio é montada com ela (processar-agendamentos/index.ts), então a repetição pode mandar o mesmo relatório duas vezes.
- **Escopo, fazer:**
  1. Extrair a leitura por tipo da edge para módulo testável e incluir aniversariantes, turnover e encargos com o mesmo recorte da tela; atualizar reportScheduleContract.ts e EMAIL_REPORT_TYPE.
  2. Trocar identificadores por nome, departamento e cargo; encargos só com colunas realmente calculadas.
  3. Repetição: guardar a ocorrência original em parametros.ocorrencia_pendente e usá-la na chave de envio até o sucesso, sem criar coluna; limpar ao concluir.
  4. Tela: Editar e Pausar/Reativar com o mesmo formulário validado por schema Zod; onError em excluir.
  5. Testes Deno: falha seguida de sucesso usa a mesma chave; duas chamadas simultâneas não reivindicam a mesma agenda.
  6. Prova: criar agenda de teste com e-mail indicado pelo dono, esperar o ciclo e conferir o log. Se falhar por segredo ausente (RESEND_API_KEY, EMAIL_FROM), registrar o nome do segredo e parar para o dono cadastrar.
- **Escopo, NÃO fazer:** Não enviar a colaborador nem a endereço não indicado pelo dono; não mudar o workflow agendador-edge.yml; não gravar segredo; não criar coluna ou tabela; manter CPF e salário fora do e-mail.
- **Arquivos e objetos:** `src/components/relatorios/RelatoriosAgendadosTab.tsx`; `src/components/relatorios/reportScheduleContract.ts`; `src/pages/RelatoriosPage.tsx`; `supabase/functions/enviar-relatorio/index.ts`; `supabase/functions/processar-agendamentos/index.ts`; `supabase/functions/processar-agendamentos/scheduleContract.ts`; `public.relatorios_agendados`; `public.log_envio_relatorios`
- **Checklist de conclusão:**
  - [ ] log_envio_relatorios tem 1 linha status sucesso para a agenda de teste, até 20 min após o horário marcado
  - [ ] Dono confirma por escrito que recebeu 1 (um) e-mail com o CSV
  - [ ] Teste Deno de repetição: a mesma chave de envio nas duas tentativas (deno test → 0 falhas)
  - [ ] POST a enviar-relatorio com cada um dos 8 tipos responde 200; tipo inexistente responde 400
  - [ ] Teste da aba: editar muda a frequência e recalcula proximo_envio; excluir com erro mostra mensagem
  - [ ] Agenda de teste removida ao final (SELECT count(*) = 0 com o nome de teste)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E107 na seção 7 → resolvido (E107)
- **Evidência a anexar:** Run do agendador, linha do log, confirmação do dono e saída dos testes.
- **Rollback:** Republicar a versão anterior das duas edges pelo workflow canônico e reverter a PR; pausar agendas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E108 — IA em produção: provar assistente, leitura de documento e alertas, ou esconder o que não funciona

- **Rastreio:** `relatorios-0377`, `relatorios-0447`, `relatorios-0491`, `relatorios-0381`, `relatorios-0312`, `relatorios-0313`, `relatorios-0316`
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 4 (CSV)
- **Objetivo de negócio:** O RH só vê botões de IA que respondem de verdade, com o provedor e os dados enviados aprovados pelo dono.
- **Tipo:** verificação · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D40
- **Contexto mínimo:** Assistente, OCR e biometria usam DeepSeek (supabase/functions/_shared/aiProvider.ts) e respondem "não configurado" sem DEEPSEEK_API_KEY; em 13/11 a chave não existia em produção (docs/prod-readiness.md:122). O menu continua mostrando /assistente-ia. Os alertas preditivos usam regras fixas (alertas-preditivos/index.ts:21, "NÃO é ML") e chaves diferentes (OPENAI_API_KEY/AI_GATEWAY_*) só para o texto opcional. Não há teste do handler de alertas-preditivos nem da AssistenteIAPage. A base legal do envio de documentos ao provedor é a etapa QA-044, ainda aberta.
- **Escopo, fazer:**
  1. Só leitura: listar nomes (nunca valores) dos segredos e a versão ativa das edges assistente-ia, OCR e alertas-preditivos.
  2. Se a chave existir: uma chamada autenticada por função com texto e documento fictícios, registrando status e tempo.
  3. Se não existir ou o dono escolher (B): esconder do menu e da busca o Assistente e o botão de leitura automática quando a função responder "não configurado", com mensagem honesta na rota.
  4. Rotular o widget como "Alertas por regras", sem dizer predição por IA, e alinhar o resumo opcional ao mesmo provedor de aiProvider.ts.
  5. Extrair o handler de alertas-preditivos e testar: sem login 401, empresa alheia 403, dados insuficientes e resposta normal.
  6. Teste da AssistenteIAPage: pergunta, resposta e erro; completar o teste do handler de assistente-ia.
- **Escopo, NÃO fazer:** Não contratar nem cadastrar chave; não enviar documento ou nome real nos testes; não mexer na biometria do ponto (área ponto); não criar módulo de IA novo.
- **Arquivos e objetos:** `supabase/functions/assistente-ia/index.ts`; `supabase/functions/alertas-preditivos/index.ts`; `supabase/functions/OCR/index.ts`; `supabase/functions/_shared/aiProvider.ts`; `src/pages/AssistenteIAPage.tsx`; `src/components/layout/AppSidebar.tsx`; `src/components/dashboard/analytics/AlertasPreditivosWidget.tsx`
- **Checklist de conclusão:**
  - [ ] Tabela registrada na PR com função, versão, segredo presente (sim/não) e status HTTP das 3 chamadas
  - [ ] Com chave: as 3 respondem 200 a conteúdo fictício. Sem chave: a tela não mostra menu do Assistente (teste do menu passa)
  - [ ] deno test supabase/functions/alertas-preditivos → 0 falhas, com casos 401 e 403
  - [ ] npx vitest run AssistenteIAPage → 0 falhas
  - [ ] grep -rni "preditiv" nos textos visíveis do widget retorna 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E108 na seção 7 → resolvido (E108)
- **Evidência a anexar:** Tabela de chamadas, saídas de teste e registro da decisão D40.
- **Rollback:** Reverter a PR e republicar a edge anterior pelo workflow canônico.
- **Se travar:** Sem resposta à D40: A etapa E108 só mede e esconde o que responder "não configurado"; nenhuma chave é contratada nem cadastrada. Leitura negada: registrar qual permissão falta e marcar ⛔.

#### E109 — Fazer o envio de avisos obedecer às preferências que a pessoa marcou no sistema

- **Rastreio:** `ui-ux-desi-0327`, `ui-ux-desi-0328`, `ui-ux-desi-0937`, `ui-ux-desi-1149`, `ui-ux-desi-0036`, `ui-ux-desi-0362`
- **Onda · ordem:** 3 · depois de E086 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 4 (CSV)
- **Objetivo de negócio:** Quem desliga e-mail, push, férias ou holerite para de receber aquele aviso.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A tela grava em portal_notificacoes_settings (email_alertas, push_alertas, alertar_ferias, alertar_holerite) e afirma "As mudanças valem na hora", mas nenhuma função lê a tabela. A função notificacao (index.ts:155-163) põe na fila e-mail e push para todo destinatário. Hoje a tabela de preferências está vazia e não há aparelho inscrito para push; quem não tem linha deve seguir recebendo.
- **Escopo, fazer:**
  1. Em notificacao/index.ts, ler as preferências dos destinatários numa consulta só e não enfileirar o canal ou assunto desligado; sem linha = tudo ligado.
  2. Mapear os tipos de aviso de férias e de holerite para alertar_ferias e alertar_holerite num ponto só, com teste.
  3. Rechecar a preferência em processar-agendamentos/filaNotificacoes.ts antes do envio, para valer também no que já estava na fila.
  4. Aviso obrigatório (senha, segurança, acesso) sai sempre; escrever essa exceção na tela.
  5. Na tela, desabilitar push com explicação quando a função webpush-key não devolver chave.
  6. Medir uma inscrição e um push reais em conta de teste. ⚠ confirmar: chaves VAPID e o dreno da fila no agendador não puderam ser vistos daqui.
- **Escopo, NÃO fazer:** Não criar canal de WhatsApp (a fila não tem esse canal). Não gravar chave no repositório. Não mudar o agendador: é da área de infra.
- **Arquivos e objetos:** `supabase/functions/notificacao/index.ts`; `supabase/functions/processar-agendamentos/filaNotificacoes.ts`; `src/components/settings/PreferenciasNotificacao.tsx`; `src/components/portal/PortalMeusDadosTab.tsx`; `src/hooks/usePreferenciasNotificacao.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste Deno: email_alertas=false gera 0 linhas tipo email para a pessoa e mantém o push
  - [ ] Teste Deno: pessoa sem linha de preferência recebe os dois canais
  - [ ] Teste Deno: aviso de segurança sai mesmo com tudo desligado
  - [ ] `rg -l portal_notificacoes_settings supabase/functions` inclui notificacao e processar-agendamentos
  - [ ] Conta de teste: push_subscriptions com 1 linha e fila com status de enviado, ou o motivo push_sem_vapid registrado na PR
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: ui-ux-desi-0036, ui-ux-desi-0327, ui-ux-desi-0328, ui-ux-desi-0362, ui-ux-desi-0937, ui-ux-desi-1149 → resolvido (E109)
- **Evidência a anexar:** Saída dos testes Deno e as linhas da fila da conta de teste, sem dado pessoal.
- **Rollback:** Reverter a PR e publicar a função anterior pelo canonical-edge-functions.yml.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E110 — Testar o caminho completo das 5 funções de dinheiro (CNAB, PIX, férias, 13º e guias) e do webhook

- **Rastreio:** `AUD-17-2`, `testes-qua-1292`, `testes-qua-1536`, `testes-qua-1306`, `testes-qua-1632`, `testes-qua-1666`, `testes-qua-1542`, `testes-qua-0954`, `testes-qua-0962`, `testes-qua-0973` e mais 6 (seção 7)
- **Onda · ordem:** 3 · depois de E025, E026, E065, E086, E089 · paralelizável com E090, E091, E093, E094, E095, E096, E097, E099 e mais 3 (CSV)
- **Objetivo de negócio:** Garantir que arquivo de banco, lote PIX, férias, 13º e guia não saiam com valor errado nem em dobro sem o CI reprovar.
- **Tipo:** teste automatizado · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Hoje cnab-remessa e pix-lote não têm nenhum teste (scripts/.edge-tests-baseline.json, 30 funções sem teste). calcular-ferias só testa a gravação da auditoria (auditoria.test.ts); 13º e gerar-guias testam avos, alíquotas e código de barras, mas não o pedido inteiro. As funções chamam Deno.serve direto (cnab-remessa/index.ts:52, pix-lote/index.ts:92, calcular-ferias/index.ts:44), então o teste não consegue importá-las. O padrão certo já existe em calcular-folha/index.ts:62 e :964. webhook_test.ts:28 e parte de index.test.ts:78-87 testam cópia da lógica, não o handler. Não há arquivo CNAB de referência.
- **Escopo, fazer:**
  1. Nas 5 funções, exportar o handler e trocar o final por `if (import.meta.main) Deno.serve(handler)`, com o cliente do banco injetável; nenhuma mudança de regra.
  2. cnab-remessa: item com CPF inválido e valor 0 = 422; soma acima do teto = 422 AMOUNT_ABOVE_LIMIT; repetir a mesma Idempotency-Key devolve a mesma remessa; falha ao gravar itens desfaz a remessa; dois pedidos usam sequenciais diferentes.
  3. pix-lote: soma diferente do total declarado é recusada; teto do lote; criador não aprova o próprio lote; mesmo aprovador não conta duas vezes; lote acima do limite exige 2 aprovações.
  4. calcular-ferias e 13º: férias simples, com abono, em dobro, com dependentes e com faltas reduzindo dias; comparar com src/calculators (não copiar número da própria edge). gerar-guias: competência sem folha avisa estimativa.
  5. Exportar os schemas de entrada de dctfweb, fgts-digital e calcular-rescisao e testar 1 caso válido e 3 inválidos de cada.
  6. webhook: trocar webhook_test.ts por casos no handler real (mesmo event_id 2x, timestamp velho, 2 simultâneos). bridge: caso 504 QUERY_TIMEOUT com fetch lento simulado, sem BRIDGE_URL.
  7. Criar 1 remessa e 1 retorno CNAB fictícios como referência e o teste de ida e volta em cnabService.
- **Escopo, NÃO fazer:** Não mudar cálculo, teto, permissão nem contrato; se um teste revelar valor errado, registrar e abrir correção separada. Não usar dado real de favorecido.
- **Arquivos e objetos:** `supabase/functions/cnab-remessa/index.ts`; `supabase/functions/pix-lote/index.ts`; `supabase/functions/calcular-ferias/index.ts`; `supabase/functions/calcular-13-salario/index.ts`; `supabase/functions/gerar-guias/index.ts`; `supabase/functions/webhook/webhook_test.ts`; `supabase/functions/external-db-bridge/timeout.test.ts`; `src/services/cnabService.ts`; `scripts/.edge-tests-baseline.json`
- **Checklist de conclusão:**
  - [ ] `deno test supabase/functions/cnab-remessa supabase/functions/pix-lote` termina com 0 failed e pelo menos 10 passed
  - [ ] `deno test supabase/functions/calcular-ferias supabase/functions/calcular-13-salario supabase/functions/gerar-guias` termina com 0 failed
  - [ ] `node scripts/ratchet-edge-tests.mjs --list` não lista mais cnab-remessa nem pix-lote
  - [ ] `grep -c console.log supabase/functions/webhook/webhook_test.ts` devolve 0 ou o arquivo não existe
  - [ ] Trocar de propósito a soma do CNAB em cópia local faz o teste falhar (saída anexada)
  - [ ] Após o deploy, as 5 funções respondem 401 sem token
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 16 IDs de E110 na seção 7 → resolvido (E110)
- **Evidência a anexar:** Saída dos testes, da quebra proposital e id do deploy em canonical-edge-functions.yml.
- **Rollback:** Reverter a PR e republicar a versão anterior das 5 funções pelo canonical-edge-functions.yml.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E111 — Pagar salários só pelo servidor: ligar a flag, ler o retorno do banco e marcar a folha como paga

- **Rastreio:** `QA-071`, `VA-19`, `folha-paga-0742`, `folha-paga-0003`, `folha-paga-0451`, `folha-paga-0454`, `folha-paga-0390`, `folha-paga-0613`, `folha-paga-0028`, `folha-paga-0145` e mais 12 (seção 7)
- **Onda · ordem:** 3 · depois de E021, E025, E026, E086, E110 · paralelizável com E088, E092, E097, E099, E100, E102, E103, E105 e mais 3 (CSV)
- **Objetivo de negócio:** Todo pagamento fica registrado e auditado no servidor, e a folha muda para "paga" quando o banco confirma.
- **Tipo:** integração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D01
- **Contexto mínimo:** A flag VITE_PAGAMENTO_VIA_EDGE escolhe entre servidor e navegador em CNABDialog (:40,164-172), PagamentoBancarioWizard (:39-44), FinanceiroBancarioPage (:154-156) e CalculoFolhaWizard (:427), e o PIX ainda usa generatePIXBatch no navegador. Nenhum código leva a folha a "paga", embora o banco aceite fechada → paga. O retorno é lido no navegador e altera folha_itens dali. QA-071 é a única etapa QA em aberto; AUD-1-1 pede fechar a escrita direta.
- **Escopo, fazer:**
  1. Trocar CNAB e PIX das quatro telas para as edges, com CNAB 400 selecionável.
  2. Enviar o retorno bancário ao servidor e marcar cada item; quando todos os itens estiverem pagos, mudar a folha para "paga" com auditoria.
  3. Rodar uma competência de teste e então ligar a flag na Vercel (variável de produção).
  4. Depois de um ciclo real sem erro, apagar generateCNAB240, generateCNAB400, generatePIXBatch e a gravação de status enviado pelo cliente.
  5. Migration que deixa folha_itens, cnab_* e pix_* só para leitura no navegador; escrita apenas por edge ou RPC.
  6. Testes de FinanceiroBancarioPage e de FolhaStatus com todos os status.
  7. Validar o cabeçalho e os totais do arquivo de retorno do banco e gravar a trilha do caminho que hoje roda no navegador, até ele ser desligado.
- **Escopo, NÃO fazer:** Não enviar dinheiro de verdade no teste. Não contratar banco ou PSP (D48): o arquivo ou lote continua sendo levado ao banco por uma pessoa.
- **Arquivos e objetos:** `src/components/folha/CNABDialog.tsx`; `src/components/folha/PagamentoBancarioWizard.tsx`; `src/pages/FinanceiroBancarioPage.tsx`; `src/components/folha/CalculoFolhaWizard.tsx`; `src/services/cnabService.ts`; supabase/migrations/<nova>.sql + .verify.sql
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a flag em produção e a restrição de escrita
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Remessa de teste pela tela gera linha de auditoria CNAB_REMESSA_GERADA em produção
  - [ ] Retorno de teste com todos os itens pagos muda folhas_pagamento.status para paga
  - [ ] rg "generateCNAB|generatePIXBatch" src retorna 0 fora de testes
  - [ ] UPDATE em folha_itens com sessão de RH pelo cliente é negado pela policy
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 22 IDs de E111 na seção 7 → resolvido (E111)
- **Evidência a anexar:** Id do deploy com a flag, SELECT da auditoria e do status e resultado do .verify.sql.
- **Rollback:** Desligar a flag; até a remoção do código antigo ela devolve o fluxo anterior. Migration de volta das policies.
- **Se travar:** Sem resposta à D01: Executar E025 e E026 e deixar a flag desligada; E111 espera a resposta. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E112 — Verificar a onda 3 (Avisos e canais) antes de liberar a onda 4

- **Rastreio:** os 288 IDs das etapas E087 a E111; amostra: `ponto-jorn-0482`, `VA-06`, `ferias-afa-0010`, `ferias-afa-0148`, `VA-07`, `rescisao-d-0131`, `VA-17`, `documentos-0172`, `admissao-o-0002`, `colaborado-0232`, `AUD-10-2`, `AUD-10-1`
- **Onda · ordem:** 3 · depois de todas da onda (E087–E111) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: rotina que falha avisa alguém, e e-mail, WhatsApp, relógio e pagamento pelo servidor funcionam de ponta a ponta.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 25 etapas (E087 a E111). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 25 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] cron.job_run_details dos últimos 7 dias sem rotina com 100% de falha
  - [ ] Um envio real por canal ligado, com a situação gravada
  - [ ] Falha provocada em ambiente de teste chega ao canal escolhido pelo dono
  - [ ] Primeiro lote do relógio com contagem igual à do equipamento
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 4 — Limpeza

> Sai do caminho o que ninguém usa, para o resto do plano mexer em menos arquivos.

#### E113 — Remover 40 tabelas vazias que nenhuma tela, função ou integração usa

- **Rastreio:** `DP-0067`, `DP-0081`, `DP-0091`, `DP-0105`, `banco-migr-0461`, `banco-migr-0463`, `banco-migr-0802`, `banco-migr-1138`, `banco-migr-1184`, `banco-migr-1278` e mais 64 (seção 7)
- **Onda · ordem:** 4 · depois de E112 · paralelizável com E114, E115, E116, E120
- **Objetivo de negócio:** Menos superfície para erro e vazamento: sai o que nunca foi usado e fica só o que o sistema de fato usa.
- **Tipo:** limpeza · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D34
- **Contexto mínimo:** São 40 tabelas com 0 linhas exatas em 25/12, sem gravação no código e sem view ou função que as leia, salvo rate_limit_config (só check_rate_limit, que ninguém chama). Várias têm substituta viva: itens_folha por folha_itens, treinamento_feedbacks por treinamento_feedback, ponto_ajustes por solicitacoes_ajuste_ponto, auth_gov_br_sessions por govbr_auth_state, role_permissions por permissions. health_checks só é contada, sempre zero, em healthcheck/index.ts:44 e metrics/index.ts:63. guias_impostos nem existe e ainda aparece em external-db-bridge/validation.ts:110. Ficam fora vinculos e configuracoes_alertas, que estão em uso, e os catálogos com chave estrangeira de outra tabela (D48).
- **Escopo, fazer:**
  1. Repetir no dia a contagem, a busca pelo nome inteiro no código (inclusive super("tabela") de BaseService) e a consulta a pg_depend; se outra etapa do plano tiver ligado alguma tabela (recrutamento, SST, ponto, webauthn), tirá-la do lote.
  2. Lote: catalogo_infracoes, beneficio_arquivos, beneficio_regras_elegibilidade, beneficio_utilizacao, cargo_faixas_salariais, competencias_matriz, treinamento_feedbacks, folha_assinaturas, folha_eventos_auditoria, historico_calculos_folha, itens_folha, provisao_auditoria, automacao_logs, logs_sincronizacao, taxas_cambio, medidas_disciplinares_anexos, parametros_fiscais, premiacoes_alertas, premiacoes_cenarios_simulacao, workflows_config, ponto_ajustes, ponto_auditoria_fraude, ponto_regras_aprovacao, ponto_seguranca_blacklist, recrutamento_agendamentos, triagem_notas, vaga_entrevistas, vaga_etapas, auth_gov_br_sessions, password_history, password_reset_config, password_reset_requests, permissao_perfis, permissao_recursos, role_permissions, sec_seal_events, webauthn_challenges, webauthn_credentials, tipos_estabilidade, rate_limit_config.
  3. Primeiro PR, só código: tirar as referências em external-db-bridge/tableCatalog.ts e validation.ts (com guias_impostos), healthcheck, metrics, cache/index.ts:47, src/mocks/gestaoMock/esquema.ts, tableColumns.ts, rótulos de competencias_matriz na auditoria de avaliação e os hooks useTiposDeficiencia, useTiposAdmissao e useTiposEstabilidade.
  4. Exportar o DDL das tabelas para supabase/rollback/ antes de remover.
  5. Migration: para cada tabela, contar as linhas e abortar se houver alguma, depois DROP TABLE sem CASCADE; remover também a view vw_matriz_nine_box (0 consumidores), check_rate_limit se seguir sem chamador, e os domínios dp_timestamp e dp_uuid.
  6. Atualizar docs/ninebox-mapa-fontes.md com a decisão sobre a view e regerar o inventário do banco.
- **Escopo, NÃO fazer:** Não usar CASCADE, não remover partição de dp_audit_log, tabelas do onboarding modelo B nem catálogo com chave estrangeira de outra tabela. Não incluir curriculos_arquivos, sst_cat_anexos, sst_cat_testemunhas, tipos_deficiencia, tipos_admissao, onboarding_documentos_obrigatorios, health_checks: outras etapas deste plano passam a usá-las.
- **Arquivos e objetos:** supabase/migrations/<nova>_remove_tabelas_sem_uso.sql + .verify.sql; `supabase/rollback/<nova>_remove_tabelas_sem_uso_rollback.sql`; .github/workflows/canonical-migrations.yml (somente a lista do lote); `supabase/functions/external-db-bridge/tableCatalog.ts`; `supabase/functions/external-db-bridge/validation.ts`; `supabase/functions/healthcheck/index.ts`; `supabase/functions/metrics/index.ts`; `supabase/functions/cache/index.ts`; `src/schemas/tableColumns.ts`; `src/hooks/useTabelasReferencia.ts`; `src/services/tabelasReferenciaService.ts`; `src/services/colaboradorDetalhesService.ts`; `docs/ninebox-mapa-fontes.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de remover as tabelas
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] SQL: to_regclass de cada uma das 40 tabelas retorna nulo
  - [ ] grep -rnwE com os nomes do lote em src/ e supabase/functions/ devolve 0 linhas
  - [ ] npm run build e os testes de useExecutiveDashboard e vinculoService com 0 falhas
  - [ ] GET na edge healthcheck responde 200 depois do deploy
  - [ ] inventario/estado/banco.json regenerado: tabelas_orfas sem nenhum nome do lote
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 74 IDs de E113 na seção 7 → resolvido (E113)
- **Evidência a anexar:** Contagem zero por tabela no dia, DDL salvo e inventário regenerado.
- **Rollback:** Executar o DDL salvo em supabase/rollback/. Não há dado a recuperar, porque a migration aborta se achar linha.
- **Se travar:** Sem resposta à D34: Fazer só o PR que limpa as referências no código e deixar a migration de remoção aberta, sem aplicar. Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E114 — Órfãos do ponto: painel de exceções com o que é útil e remoção das telas e códigos mortos

- **Rastreio:** `VA-02`, `VA-04`, `ponto-jorn-0537`, `ponto-jorn-0296`, `ponto-jorn-0623`, `ponto-jorn-0359`, `ponto-jorn-0460`, `ponto-jorn-0459`, `ponto-jorn-0466`, `ponto-jorn-0530` e mais 35 (seção 7)
- **Onda · ordem:** 4 · depois de E029, E087, E112 · paralelizável com E113, E115, E116, E117, E118, E119, E120
- **Objetivo de negócio:** O RH ganha uma lista única do que precisa conferir, e some a tela de Escalas que grava sem efeito.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O menu tem duas telas de escala (AppSidebar.tsx:160 e 162); EscalasPage grava em escalas (0 linhas) que nenhum cálculo lê, enquanto a que vale, escalas_trabalho, tem 96 linhas em Turnos & Escalas. O banco já registra exceções que ninguém vê: conformidade_ponto_logs (fora do raio, sem localização, sem foto), pontos_abertos, excecoes_ponto e o alerta de velocidade impossível. As fotos ficam com status pendente à espera de conferência que não tem tela (QA-043). usePonto, pontosService, intervaloService, ajustesPontoService e 8 métodos de viewsService não têm chamador.
- **Escopo, fazer:**
  1. Criar a aba "Exceções" em Ponto: batidas fora do raio, sem latitude/longitude, com foto pendente, com anomalia, dias em aberto e falta de intervalo; filtros por período e colaborador e exportação CSV.
  2. Na foto pendente, botões Conferida e Divergente, gravando biometria_status validado/invalido e quem conferiu; mostrar a foto por link temporário de 5 minutos.
  3. Remover EscalasPage, o item de menu e a constante de tipos; redirecionar /escalas para /turnos.
  4. Remover usePonto, pontosService, ajustesPontoService/periodosPontoService, intervaloService/useConfiguracoesIntervalo, configAfastamentosService.salvar, useMotivosAfastamento, batidasPontoService.ajustar/excluir e os métodos de viewsService sem uso (batidasDia, batidasResumo, folhaPontoMensal, kpiPontoResumo, faltasMensal, bancoHorasSaldo, alertasCompensacao, saldoCompensacaoMensal, feriasResumo), com seus testes.
  5. Remover de src/calculators as funções sem chamador de sobreaviso, prontidão, salário-maternidade e auxílio-doença; tirar update/remove de useFerias e documentar "cancelar e recriar".
  6. CRUD_README.md: apagar PontoToolbar, FeriasToolbar e AfastamentosToolbar.
- **Escopo, NÃO fazer:** Não apagar tabela nem view do banco; manter pontoAbertoService/usePontosAbertos, que passam a ser usados; não marcar foto de mês com espelho assinado (o gatilho trg_revogar_espelho_ao_alterar_batida revoga a assinatura em qualquer alteração): bloquear e avisar; batida do relógio é só leitura.
- **Arquivos e objetos:** `src/pages/EscalasPage.tsx`; `src/components/layout/AppSidebar.tsx`; `src/App.tsx`; `src/services/tabelas/viewsService.ts`; `src/services/pontosService.ts`; `src/hooks/usePonto.ts`; `src/services/intervaloService.ts`; `src/hooks/usePontosAbertos.ts`; `src/calculators/beneficios.ts`; `CRUD_README.md`; `public.conformidade_ponto_logs`
- **Checklist de conclusão:**
  - [ ] grep -rwn 'EscalasPage\|usePonto\|pontosService\|intervaloService' src --include=*.ts --include=*.tsx não devolve nada
  - [ ] GET /escalas no app publicado leva a /turnos
  - [ ] grep -rn 'usePontosAbertos' src/components src/pages devolve pelo menos 1 uso
  - [ ] Teste da aba Exceções cobre foto conferida, foto divergente e filtro por período e passa no CI
  - [ ] grep -n 'PontoToolbar\|FeriasToolbar\|AfastamentosToolbar' CRUD_README.md não devolve nada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 45 IDs de E114 na seção 7 → resolvido (E114)
- **Evidência a anexar:** Saída dos greps, print da aba Exceções e a lista de arquivos removidos.
- **Rollback:** Reverter a PR (sem mudança no banco).
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E115 — Remover código e funções órfãos de onboarding antigo, contratos, assinatura e OCR

- **Rastreio:** `VA-35`, `VA-36`, `admissao-o-0138`, `admissao-o-0142`, `admissao-o-0143`, `admissao-o-0253`, `admissao-o-0424`, `documentos-0188`, `documentos-0216`, `documentos-0250` e mais 42 (seção 7)
- **Onda · ordem:** 4 · depois de E067, E112 · paralelizável com E113, E114, E116, E117, E118, E119
- **Objetivo de negócio:** Menos código morto e nenhuma função publicada sem uso.
- **Tipo:** limpeza · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D23
- **Contexto mínimo:** Sem nenhuma tela que chame: edges process-document-ocr e assinaturaDigital, useAssinaturaDigital.ts (mais fraco que o fluxo real), useContratos/contratoService, 4 dos 5 services de tabelas/documentosService.ts, viewsService.colaboradoresCompleto, AdmissaoChecklist.tsx (só o tipo é importado) e as mutações iniciar/avançar de useAdmissaoWorkflow. O modelo antigo de onboarding ainda é lido como reserva em useDesenvolvimentoColaborador.ts:130 e :149 e tem 6 linhas e 27 tarefas em produção. O documento oficial diz que essas escritas já foram removidas.
- **Escopo, fazer:**
  1. Rodar a conferência de convergência do modelo antigo (.verify.sql de 20261119170000) e registrar o resultado
  2. Com zero pendência, remover a leitura reserva e o onboardingService; com pendência, remover só as escritas
  3. Remover hooks, services e componentes listados e seus testes, movendo o tipo Documento
  4. Remover exports mortos de useColaboradorDetalhes e useTabelasReferencia que as etapas E130 e E149 não usarem
  5. Unificar os dois SignaturePad (ajuste de peso de fonte incluso) e renomear um CamposCustomizadosTab
  6. Apagar seeds sem dado (cargos, cbos, cidades, cnaes, departamentos, sindicatos)
  7. Apagar as pastas das 2 edges, regenerar edges.json e desligar as publicadas
  8. Corrigir ONBOARDING_MODELO_B_DEPRECATED.md, prod-readiness.md (481, 615, 618) e CRUD_README.md
- **Escopo, NÃO fazer:** Não apagar tabela nem linha; manter documentoTemplatesService (usado na E067) e documentosAdmissaoService.
- **Arquivos e objetos:** supabase/functions/process-document-ocr, supabase/functions/assinaturaDigital; src/services/tabelas/rhService.ts, documentosService.ts, viewsService.ts; src/hooks/useAssinaturaDigital.ts, useContratos.ts, useAdmissaoWorkflow.ts, useDesenvolvimentoColaborador.ts; `src/components/admissao/`; `supabase/seeds/`; `docs/ONBOARDING_MODELO_B_DEPRECATED.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o desligamento das 2 edges publicadas
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] git grep "useAssinaturaDigital\|process-document-ocr\|contratoService\b" -- src supabase/functions retorna 0 linhas
  - [ ] Lista de edges de produção não contém as 2 funções
  - [ ] Resultado da conferência de convergência colado na PR
  - [ ] npm run typecheck e npm run lint:ci terminam com exit 0
  - [ ] grep -rnE "function SignaturePad" src retorna 1 linha
  - [ ] ls supabase/seeds mostra só arquivos com dado real
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 52 IDs de E115 na seção 7 → resolvido (E115)
- **Evidência a anexar:** Saída da conferência SQL, dos greps e do typecheck
- **Rollback:** Revert da PR e republicação das 2 edges pelo workflow
- **Se travar:** Sem resposta à D23: Remover só o código do site e deixar as funções publicadas até a sua autorização. Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E116 — Escrever e ensaiar a volta de versão pela Vercel, com metas só do que é medido

- **Rastreio:** `AUD-13-1`, `infra-ci-d-1002`, `infra-ci-d-0033`, `infra-ci-d-1000`, `infra-ci-d-0614`, `infra-ci-d-0993`, `infra-ci-d-0867`, `infra-ci-d-1107`, `infra-ci-d-0160`, `infra-ci-d-0646` e mais 25 (seção 7)
- **Onda · ordem:** 4 · depois de E112 · paralelizável com E113, E114, E115, E117, E118, E119, E120
- **Objetivo de negócio:** Se um deploy quebrar o ponto ou a folha, qualquer responsável volta a versão anterior em minutos seguindo um passo a passo já testado.
- **Tipo:** documentação · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** docs/ROLLBACK_DRILL.md manda reverter por Lovable e por um projeto Supabase antigo; seguir isso numa emergência não funciona. RESPOSTA_INCIDENTES.md e VERCEL_CONFIG.md não citam a volta de versão da Vercel. docs/SLO.md cita alertas do diretório monitoring/, nunca implantado. DEPLOYMENT, ENVIRONMENT, PERFORMANCE e TROUBLESHOOTING descrevem peças que o sistema não tem, como Redis e VITE_API_URL.
- **Escopo, fazer:**
  1. Escrever infra/runbooks/ROLLBACK_VERCEL.md: achar o último deploy bom, reverter, conferir o build-sha, religar o deploy automático e o que fazer se houve migration junto
  2. Ensaiar uma vez fora do horário de ponto, voltando 1 deploy e retornando, com horários anotados
  3. SLO.md: manter só disponibilidade, latência e erro da ponte, cada um com a consulta que mede; login, ponto, folha e eSocial ficam "ainda não medido"
  4. Juntar release, incidente e post-mortem numa página com modelo, incluindo a tag Git por release com notas geradas pelo GitHub
  5. Corrigir ou arquivar os 4 documentos errados e preencher docs/CUTOVER_VALIDACAO.md; em VERCEL_CONFIG.md, registrar o domínio de produção
- **Escopo, NÃO fazer:** Não criar automação de rollback, não reverter migration no ensaio e não prometer número sem medição.
- **Arquivos e objetos:** infra/runbooks/ROLLBACK_VERCEL.md (novo); `docs/ROLLBACK_DRILL.md`; `docs/SLO.md`; `docs/DEPLOYMENT.md`; `docs/ENVIRONMENT.md`; `docs/PERFORMANCE.md`; `docs/TROUBLESHOOTING.md`; `docs/CUTOVER_VALIDACAO.md`; `infra/runbooks/VERCEL_CONFIG.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono para a data do ensaio registrada na PR (quem/quando)
  - [ ] Ensaio registrado: ids dos 2 deploys, hora de início e fim, total ≤ 5 min ou a diferença explicada
  - [ ] curl da página inicial mostra o build-sha antigo durante o ensaio e o da main ao final
  - [ ] grep -ri "lovable" docs/ROLLBACK_DRILL.md e grep -ri "redis\|VITE_API_URL" nos 4 documentos = 0 linhas
  - [ ] Cada meta de docs/SLO.md tem a consulta e o valor medido no dia
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 35 IDs de E116 na seção 7 → resolvido (E116)
- **Evidência a anexar:** Tabela do ensaio com ids de deploy e tempos no próprio runbook.
- **Rollback:** No ensaio, promover de novo o deploy atual; os documentos voltam por revert da PR.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E117 — Retirar 6 funções de servidor sem uso, os arquivos mortos delas e o botão "Limpar Cache" sem efeito

- **Rastreio:** `edge-funct-0252`, `edge-funct-0357`, `edge-funct-0562`, `edge-funct-0567`, `edge-funct-0569`, `edge-funct-0260`, `edge-funct-0463`, `edge-funct-0262`, `integracoe-0388`, `integracoe-0517` e mais 48 (seção 7)
- **Onda · ordem:** 4 · depois de E040, E112 · paralelizável com E114, E115, E116, E118, E119, E120
- **Objetivo de negócio:** Menos portas abertas para manter e nenhum botão na tela que finge fazer algo.
- **Tipo:** limpeza · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Sem chamador no aplicativo hoje: relatorio, criptografia, rateLimit, integracao e importacao (os métodos correspondentes em src/services/edgeFunctionsService.ts:717-757 não são usados em tela). integracao responde 501 e grava em colunas que integracao_logs não tem. cache guarda dados só na memória da instância, então "Limpar Cache" (SystemHealthTab.tsx:137, SystemStatusCard.tsx:134, MorningBriefing.tsx:293) não limpa o sistema. Os config.ts de 10 funções não são importados por ninguém. warmup saiu do repositório, mas a exclusão no ar ficou pendente (docs/agentes/decisoes-e-gaps.md, QA-183).
- **Escopo, fazer:**
  1. Refazer o grep de chamadores (src, e2e, scripts, .github, supabase/migrations) para as 6 funções e anexar; se alguma tiver chamador, tirá-la da lista.
  2. Remover as pastas das 6 funções: relatorio, criptografia, rateLimit, integracao, importacao e cache. auditoria e backup: registrar em docs/agentes/decisoes-e-gaps.md o motivo de manter ou, com zero chamador, propor a retirada.
  3. Remover os métodos correspondentes de edgeFunctionsService.ts e seus testes; tirar o botão "Limpar Cache" das três telas.
  4. Remover config.ts de backup-automatico, calcular-13-salario, calcular-ferias, calcular-folha, calcular-rescisao, enviar-esocial, enviar-relatorio, gerar-guias, gerar-holerite e processar-ponto.
  5. Atualizar scripts/audit-edge-authz.mjs, scripts/inventario/validar-funcionalidades.mjs e o texto de sincronizar-bitrix que cita a edge importacao.
  6. Depois do merge e com aprovação, apagar as 6 funções e a warmup no projeto Supabase com supabase functions delete, uma por vez, relendo a lista.
- **Escopo, NÃO fazer:** Não remover admissao-publica, OCR, _shared/ocr.ts, tabelas-dominio, cnab-remessa nem pix-lote. assinaturaDigital e process-document-ocr saem na E115; gerar-holerite passa a ser usada na E138. Não apagar tabelas nem alterar a tela de Importação.
- **Arquivos e objetos:** `supabase/functions/relatorio/`; `supabase/functions/criptografia/`; `supabase/functions/rateLimit/`; `supabase/functions/integracao/`; `supabase/functions/importacao/`; `supabase/functions/cache/`; `src/services/edgeFunctionsService.ts`; `src/components/settings/SystemHealthTab.tsx`; `src/components/dashboard/SystemStatusCard.tsx`; `src/components/dashboard/MorningBriefing.tsx`; `scripts/audit-edge-authz.mjs`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a exclusão das funções no projeto Supabase
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] `ls -d` das 6 pastas em supabase/functions devolve "No such file" para todas
  - [ ] `ls supabase/functions/*/config.ts` lista no máximo sincronizar-bitrix (tratada na E118)
  - [ ] `grep -rn "Limpar Cache" src --include=*.tsx` devolve 0 linhas
  - [ ] `npm run typecheck`, `npm run test` e `node scripts/audit-edge-authz.mjs` terminam com código 0
  - [ ] `supabase functions list` depois da exclusão não mostra as 6 funções nem warmup
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 58 IDs de E117 na seção 7 → resolvido (E117)
- **Evidência a anexar:** Resultado do grep de chamadores, lista remota antes e depois, prints das três telas sem o botão.
- **Rollback:** Reverter a PR traz o código de volta e canonical-edge-functions.yml republica as funções.
- **Se travar:** Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E118 — Concluir a retirada do Bitrix24: colunas, tabelas e função que só responde "descontinuado"

- **Rastreio:** `integracoe-0582`, `integracoe-0186`, `integracoe-0320`, `integracoe-0547`, `edge-funct-0038`
- **Onda · ordem:** 4 · depois de E112 · paralelizável com E114, E115, E116, E117, E119, E120
- **Objetivo de negócio:** O sistema fica sem resto de uma integração que o dono já desligou.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O dono cortou o Bitrix24 (RB-206, #1805) e o DP virou a origem do cadastro. docs/bitrix24/INVENTARIO-SUBSTITUICAO.md mediu o resto: bitrix24_config e bitrix24_sync_logs com 0 linhas, 3 colunas em colaboradores com 0 de 16 preenchidas, nenhuma rotina agendada. A PR #1860, aberta, já traz a migration 20261223120000_remove_residuo_bitrix24 e o .verify.sql. A função sincronizar-bitrix só devolve 410 e ainda carrega _legado, config.ts e um teste.
- **Escopo, fazer:**
  1. Revisar a #1860 contra a main de hoje: conflitos em types.ts e tableColumns.ts, e a visão v_colaboradores_pii_projetada, que ainda expõe as 3 colunas bitrix_*.
  2. Repetir a consulta do inventário, seção 5, e confirmar tudo zerado.
  3. Com aprovação, aplicar a migration por canonical-migrations.yml em modo validate e depois apply.
  4. Na mesma branch ou em PR seguinte, remover supabase/functions/sincronizar-bitrix, preservando _legado em tag arquivo/*, como manda o inventário.
  5. Apagar a função no projeto Supabase e corrigir docs/MAPA_API.md, que ainda a lista como parcial.
  6. Marcar o inventário como concluído, com a data e o run.
- **Escopo, NÃO fazer:** Não reativar a sincronização nem criar substituto novo. Não remover _shared/sanitize.ts, que protege qualquer integração. Não tocar em outras colunas de colaboradores.
- **Arquivos e objetos:** PR #1860; supabase/migrations/20261223120000_remove_residuo_bitrix24.sql (na PR); tabelas bitrix24_config e bitrix24_sync_logs; colunas colaboradores.bitrix_id, bitrix_sync_status, bitrix_ultima_sync; visão v_colaboradores_pii_projetada; `supabase/functions/sincronizar-bitrix/`; `docs/bitrix24/INVENTARIO-SUBSTITUICAO.md`; `docs/MAPA_API.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a remoção das tabelas, das colunas e da função
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Consulta antes do apply: 0 linhas nas duas tabelas e 0 colaboradores com bitrix_id
  - [ ] `SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND column_name LIKE 'bitrix%'` devolve 0 depois do apply
  - [ ] O .verify.sql da migration devolve ok no run do canonical-migrations.yml
  - [ ] `ls supabase/functions/sincronizar-bitrix` devolve "No such file"
  - [ ] A lista de colaboradores abre com os mesmos 16 registros após o apply
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: edge-funct-0038, integracoe-0186, integracoe-0320, integracoe-0547, integracoe-0582 → resolvido (E118)
- **Evidência a anexar:** Consulta antes e depois, link do run da migration, print da lista de colaboradores.
- **Rollback:** Migration de reversão recria tabelas e colunas vazias (não há dado a recuperar); o código volta por revert.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E119 — Remover do navegador a camada morta de geração de capas e provar o que fica no servidor

- **Rastreio:** `treinament-0238`, `treinament-0226`, `treinament-0234`, `treinament-0233`, `treinament-0163`, `treinament-0248`, `treinament-0249`, `treinament-0260`, `treinament-0273`, `treinament-0423` e mais 23 (seção 7)
- **Onda · ordem:** 4 · depois de E112 · paralelizável com E114, E115, E116, E117, E118
- **Objetivo de negócio:** Menos código sem uso para manter e nenhum risco de alguém ligar por engano uma função paga.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D39
- **Contexto mínimo:** O plano de resgate mandou descartar a geração de capas no cliente, mas os arquivos vieram junto: src/services/trainingImages/{provider,request,briefing,hash}.ts, três testes deles e os reexports em index.ts:39-71; service.ts ainda tem solicitarGeracaoImagem, sem nenhum chamador. A leitura (useTrainingImages, TrainingCover) é usada e fica. guardrails.test.ts (:51-60) testa justamente a parte morta. A bateria SQL local (scripts/training-images-local/run-tests.mjs) estava quebrada por um caminho de migration que voltou a existir em 05/12, porém não há registro de execução nem atalho no package.json.
- **Escopo, fazer:**
  1. Reduzir index.ts a paths, config, types, leitura de storage e leitura de service.
  2. Tirar de service.ts a solicitação de geração, o controle de tentativas e os imports de provider/request; tirar de storage.ts enviarImagemGerada, validarArquivoDeCapa e o tipo de upload.
  3. Excluir provider.ts, request.ts, briefing.ts, hash.ts, parity.test.ts, briefing.test.ts e hash.test.ts.
  4. Podar trainingImages.test.ts (manter leitura, isolamento por empresa e query keys) e reapontar guardrails.test.ts para supabase/functions/_shared/trainingImages/openaiProvider.ts.
  5. Exportar useTrainingImages em src/hooks/index.ts.
  6. Criar no package.json test:images:local, test:images:pipeline e test:images:http, fora do ci:verify, e rodar o primeiro uma vez em Postgres local descartável, colando a saída na PR.
  7. Corrigir a nota de resgate no topo de docs/treinamentos-imagens-homologacao.md, que diz que os scripts não estão na main.
- **Escopo, NÃO fazer:** Não tocar nas edges training-image-*, nas tabelas training_image* nem no config.toml: mudar o config.toml republica todas as edges. Não ligar nenhuma flag. Nunca rodar a bateria contra produção.
- **Arquivos e objetos:** `src/services/trainingImages/index.ts`; `src/services/trainingImages/service.ts`; `src/services/trainingImages/storage.ts`; `src/services/trainingImages/__tests__/guardrails.test.ts`; `src/services/trainingImages/__tests__/trainingImages.test.ts`; `src/hooks/index.ts`; `package.json`; `docs/treinamentos-imagens-homologacao.md`
- **Checklist de conclusão:**
  - [ ] ls src/services/trainingImages/provider.ts request.ts briefing.ts hash.ts (mesma pasta) devolve "No such file" nos quatro
  - [ ] grep -rn "solicitarGeracaoImagem" src devolve 0 linhas
  - [ ] npx vitest run src/services/trainingImages termina com 0 falhas
  - [ ] npm run typecheck e npm run typecheck:tests terminam com código 0
  - [ ] node scripts/training-images-local/run-tests.mjs termina com código 0, ou a falha exata está colada na PR
  - [ ] grep -c "test:images" package.json devolve 3
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 33 IDs de E119 na seção 7 → resolvido (E119)
- **Evidência a anexar:** Saída dos testes, da bateria local e dos grep.
- **Rollback:** git revert.
- **Se travar:** Sem resposta à D39: Fica desligado, como hoje; só a parte sem uso no navegador é removida (etapa E119). Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E120 — Remover código sem uso e unificar máscaras: hooks, serviços, utilitários e geradores

- **Rastreio:** `VA-61`, `relatorios-0311`, `relatorios-0382`, `outros-0609`, `outros-0450`, `outros-0546`, `outros-0566`, `outros-0567`, `outros-0568`, `outros-0291` e mais 31 (seção 7)
- **Onda · ordem:** 4 · depois de E078, E112 · paralelizável com E113, E114, E116, E117, E118
- **Objetivo de negócio:** Menos código parado para manter e uma só regra de máscara de CNPJ, telefone e CEP.
- **Tipo:** limpeza · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Sem chamador fora de testes: src/utils/cursorPagination.ts, src/calculators/folhaCompleta.ts, classes de src/errors/AppError.ts, src/components/ui/stat-card.tsx, seis funções de src/lib/utils.ts (sleep a formatBytes), 6 serviços de rhService.ts, useNavigationGuard, useAssinaturaDigital, usePonto, dashboardTime, cepSchema, FERIAS_ERROR_CODES, formatPercent, useLocalStorage e useActionStateHelper. cnpj-input, phone-input e cep-input têm cópia própria das máscaras de src/lib/masks.ts, que é testada. A edge relatorio (308 linhas) não é chamada por tela alguma; o inventário a conta como usada por engano. A página de Premiações grava um sinal de sessão que ninguém lê (PremiacoesPage.tsx:148). As funções de servidor sem tela saem na E117.
- **Escopo, fazer:**
  1. Confirmar cada órfão com grep em src, e2e, scripts e supabase; tirar da lista o que tiver ganhado uso.
  2. Remover em commits por grupo: utilitários/tipos (types/index.ts), hooks sem uso de useNovasTabelas.ts, 6 serviços de rhService.ts, mocks órfãos de colaboradoresMock.ts e testes que só cobriam o removido.
  3. Máscaras: CNPJInput, PhoneInput e CEPInput passam a importar maskCNPJ, maskPhone e maskCEP.
  4. Remover scripts/index.js e os 4 geradores, com a entrada em scripts/automation.config.json e docs/AUTOMACAO_LOCAL.md; criar o script npm graph:setup, que a documentação já cita.
  5. Remover o sinal de sessão de Premiações, a comparação com status "efetivado" (useProximosEventos.ts:70) e renomear a interface PendenciaItem de PendenciasDialog.tsx; duplicata de formatBytes em backupService.ts usa a de utils.
- **Escopo, NÃO fazer:** Não remover o que tiver chamador real, nem useFeriasCursor (usado no calendário); não apagar tabela; não refatorar telas; não excluir edge publicada por fora do processo.
- **Arquivos e objetos:** `src/utils/cursorPagination.ts`; `src/calculators/folhaCompleta.ts`; `src/errors/AppError.ts`; `src/lib/utils.ts`; `src/lib/masks.ts`; `src/components/ui/cnpj-input.tsx`; `src/components/ui/phone-input.tsx`; `src/components/ui/cep-input.tsx`; `src/hooks/useNovasTabelas.ts`; `src/services/tabelas/rhService.ts`; `scripts/index.js`; `package.json`
- **Checklist de conclusão:**
  - [x] npm run typecheck, npm run lint:ci e npx vitest run terminam com código 0
  - [x] Teste dos 3 campos: digitar 11 dígitos em telefone produz o mesmo texto de maskPhone
  - [x] npm run graph:setup existe (npm run lista o script)
  - [x] npm run audit:bundle não aumenta em relação à main
  - [x] Gate de automação local (automation-local.yml) verde após tirar os geradores
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [x] Inventário atualizado: os 41 IDs de E120 na seção 7 → resolvido (E120)
- **Evidência a anexar:** Tabela órfão → resultado do grep e saídas dos comandos.
- **Execução (E120, 31/12/2026):** branch `claude/chore-e120-codigo-sem-uso-261231-1615` (commit no ramo, sem PR — ordem 10591 do mural aguarda a #2219 entrar; DP com 23 PRs > limite 20). Local: typecheck ok, typecheck:tests ok, `vitest run` 250 arquivos/2802 testes ok, `eslint` 0 erros, `lint:ci` 0, prettier ok, `build` ok, `automation doctor --static` healthy, `automation test` ok, `audit:bundle` dentro do orçamento (js 8322 ≤ 8806 KB). Máscaras: `maskCNPJ`/`maskPhone`/`maskCEP` de `src/lib/masks.ts` (teste `src/components/ui/__tests__/mascaras-inputs.test.tsx`); `formatBytes` do `backupService` passou a usar `src/lib/utils.ts`. `stat-card.tsx` mantido (uso real em `ConferenciaCadastroPage.tsx`); `useFeriasCursor`, `calcularAdicionalNoturno` e `calcularDescontoVT` mantidos (uso real). Pendente: PR/CI/deploy/produção.
- **Rollback:** Reverter a PR ou o commit do grupo afetado; nada foi apagado do banco.
- **Se travar:** Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E121 — Verificar a onda 4 (Limpeza) antes de liberar a onda 5

- **Rastreio:** os 343 IDs das etapas E113 a E120; amostra: `DP-0044`, `VA-02`, `VA-35`, `AUD-13-1`, `VA-46`, `edge-funct-0038`, `treinament-0041`, `VA-61`
- **Onda · ordem:** 4 · depois de todas da onda (E113–E120) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: sai do caminho o que ninguém usa, para o resto do plano mexer em menos arquivos.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 8 etapas (E113 a E120). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 8 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] `npm run typecheck`, `npm run test` e `npm run build` com código 0 na base
  - [ ] Lista de funções no ar = lista do repositório
  - [ ] Abrir as 10 telas mais usadas depois da limpeza: 0 erro no console
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 5 — Regras no banco

> O banco recusa dado inválido, e os dados-base do eSocial ficam corretos.

#### E122 — Ligar as 17 regras de dado criadas desligadas e exigir a empresa em toda linha de negócio

- **Rastreio:** `VA-52`, `AUD-6-10`, `QA-152`, `banco-migr-0157`, `banco-migr-0568`, `banco-migr-0750`, `banco-migr-0890`, `banco-migr-1488`, `banco-migr-1489`, `banco-migr-1352`
- **Onda · ordem:** 5 · depois de E113, E121 · paralelizável com E123, E127, E128, E129, E131, E132, E134
- **Objetivo de negócio:** CPF inválido, valor negativo e linha sem empresa passam a ser recusados pelo banco, inclusive em dado antigo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Há 17 CHECKs em public marcados NOT VALID (colaboradores, dependentes, folhas_pagamento, holerites, férias, afastamentos, adiantamentos, desligamentos, esocial_eventos, cnab_remessas, premiacoes_pagamentos). Em 25/12 foram conferidos CPF, e-mail corporativo, nome, competência, férias e adiantamento: zero linha fora da regra. empresa_id aceita nulo em 111 tabelas, mas só 10 têm linha nula, 6 delas de log. Dezoito colunas de data são texto (ex.: desligamentos.data_aviso_previo).
- **Escopo, fazer:**
  1. Rodar a consulta de violação de cada um dos 17 CHECKs e anexar o resultado; com zero violação, VALIDATE CONSTRAINT em migration própria.
  2. SET NOT NULL em empresa_id nas tabelas de negócio com zero linha nula, excluindo logs, catálogos globais e as que saem na E113; corrigir antes a linha nula de departamentos.
  3. Converter para date as colunas de data em text cujo conteúdo esteja 100% em formato AAAA-MM-DD ou vazio, ajustando o tipo no front.
  4. Trava no CI: scripts/audit-migration-style.mjs reprova CHECK novo com NOT VALID sem VALIDATE em até uma migration seguinte, com exceção anotada contendo responsável e prazo.
  5. Teste em Postgres descartável com uma linha válida e uma inválida por regra.
- **Escopo, NÃO fazer:** Não corrigir dado em silêncio: linha fora da regra vai listada (só id e tabela) para decisão. Não mexer em unicidade de CPF, que é da E037. Os status ficam na E124, na E026 e na E126.
- **Arquivos e objetos:** supabase/migrations/<nova>_validate_checks.sql + .verify.sql; supabase/migrations/<nova>_empresa_id_not_null_lote2.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); `scripts/audit-migration-style.mjs`; `scripts/tests/audit-migration-style.test.mjs`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as regras em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL: select count(*) from pg_constraint where contype='c' and not convalidated and connamespace='public'::regnamespace retorna 0
  - [ ] SQL: INSERT com valor fora da regra em banco descartável devolve erro 23514
  - [ ] node --test scripts/tests/audit-migration-style.test.mjs com 0 falhas, incluindo o caso NOT VALID
  - [ ] npm run typecheck com 0 erros após a conversão das datas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E122 na seção 7 → resolvido (E122)
- **Evidência a anexar:** Contagem de violações por regra (sem dado pessoal), saída dos sidecars e dos testes.
- **Rollback:** DROP CONSTRAINT ou DROP NOT NULL por migration compensadora; as colunas convertidas voltam a text sem perda.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E123 — Regerar os tipos do banco e reprovar no CI quando ficarem velhos

- **Rastreio:** `banco-migr-0161`, `banco-migr-0164`, `banco-migr-0235`, `banco-migr-0252`, `banco-migr-0333`, `banco-migr-0575`, `banco-migr-0578`, `banco-migr-0747`, `banco-migr-0849`, `banco-migr-1496` e mais 19 (seção 7)
- **Onda · ordem:** 5 · depois de E113, E121 · paralelizável com E122, E124, E125, E129, E130, E131, E133
- **Objetivo de negócio:** O código passa a conhecer todas as colunas reais, e um campo inexistente é pego antes de chegar ao usuário.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Comparação de types.ts com o catálogo de 25/12: 48 tabelas ou views sem tipo (trct, grrf, outbox, evento_destinos, config_retencao, views mv_* etc.) e 26 com colunas divergentes, como feedbacks_360_consolidacoes sem 8 colunas e colaboradores_publicos com um campo que não existe. O CI só tem uma trava de tabela ausente que aceita exceções (scripts/.types-drift-baseline.json) e scripts/regenerate-supabase-types.sh é manual e usa a CLI sem versão fixa. src/integrations/supabase/index.ts não é importado por ninguém.
- **Escopo, fazer:**
  1. Fixar a versão da CLI supabase em regenerate-supabase-types.sh e gerar types.ts do projeto canônico; não editar à mão.
  2. Corrigir os erros de compilação que aparecerem, trocando casts "as never" ligados a tabelas que agora têm tipo; regerar src/schemas/tableColumns.ts.
  3. Conferir as funções que só existiam no arquivo antigo (candidatura_na_minha_empresa, empresa_do_colaborador, seal_enforce): remover a chamada, se houver.
  4. Reduzir scripts/.types-drift-baseline.json às tabelas que existem só em migration antiga e às partições, cada entrada com motivo e responsável.
  5. Passo novo no job ao vivo do ci.yml: gerar os tipos em arquivo temporário e comparar; diferença reprova na main e vira aviso em PR.
  6. Apagar src/integrations/supabase/index.ts.
- **Escopo, NÃO fazer:** Não mudar o banco para caber no tipo e não aproveitar a PR para trocar select("*") ou refatorar serviços.
- **Arquivos e objetos:** `src/integrations/supabase/types.ts`; `src/schemas/tableColumns.ts`; `scripts/regenerate-supabase-types.sh`; `scripts/audit-types-drift.mjs`; `scripts/.types-drift-baseline.json`; src/integrations/supabase/index.ts (remover); `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de alterar o ci.yml
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] npm run typecheck, typecheck:tests e typecheck:e2e com 0 erros
  - [ ] Comparação types.ts x catálogo: 0 coluna divergente e 0 tabela sem tipo, fora partições de dp_audit_log
  - [ ] npm run gen:table-columns -- --check sai com código 0
  - [ ] Run do CI com o passo novo verde; em branch de teste com uma coluna retirada do types.ts, o passo falha
  - [ ] ls src/integrations/supabase/index.ts devolve "No such file"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 29 IDs de E123 na seção 7 → resolvido (E123)
- **Evidência a anexar:** Resumo do diff (tabelas e colunas), run verde e run vermelho do teste negativo.
- **Rollback:** Reverter o PR; nada muda no banco.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E124 — Travar no banco os status válidos de SST, desempenho, recrutamento, cursos, integrações e filas

- **Rastreio:** `VA-32`, `sst-saude--0096`, `sst-saude--0093`, `sst-saude--0097`, `sst-saude--0212`, `avaliacao--0045`, `avaliacao--0046`, `recrutamen-0018`, `recrutamen-0019`, `treinament-0048` e mais 20 (seção 7)
- **Onda · ordem:** 5 · depois de E076, E113, E121 · paralelizável com E123, E127, E128, E129, E131, E132, E134
- **Objetivo de negócio:** Nenhum registro fica com situação inventada, que some dos filtros, dos painéis e dos relatórios.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O lote 1 de status (20261215093000) cobriu só 2 colunas e ainda há 74 em texto livre. Dez são desta frente. Conferido em 25/12 em produção: sst_incidentes.status tem padrão "investigacao", mas há linha com "em_investigacao" e outra com "fechado"; candidaturas.status mistura "ativo" (5) e "em_andamento" (11); candidaturas.etapa tem "contratacao" e "contratado" para a mesma fase; sst_programas tem "ativo" e "vencido", enquanto a tela grava "vigente". Ciclos, vagas, entrevistas, turmas e ASOs já têm CHECK. Também falta recalcular o prazo da CAT quando a data ou o óbito mudam: o gatilho tr_calcular_prazo_cat só roda na inclusão, e hoje só a tela corrige.
- **Escopo, fazer:**
  1. Listar os valores que o código grava e lê em cada coluna: sst_incidentes.status, sst_cat.status_esocial, sst_exposicao_riscos.status_esocial, sst_programas.status, feedbacks_360.status, metas_okrs.status, candidaturas.etapa e .status, recrutamento_agendamentos.status, inscricoes_cursos.status.
  2. Segundo grupo, na mesma lista: status de integracoes, logs_integracoes, webhook_logs, webhooks, webhooks_config, whatsapp_config, whatsapp_mensagens_logs, whatsapp_templates, canal_etica, idempotency_keys, workflows_execucoes e filas internas (as que a E113 remover saem da lista).
  3. Escrever docs/contexto/regras/manual/status-validos.md com valores e passagens permitidas, e usar a mesma lista em constantes do front.
  4. Migration canônica: normalizar os valores divergentes, criar os CHECK como NOT VALID e validar na sequência; ajustar o padrão da coluna quando divergir da lista.
  5. Para sst_cat.situacao_geradora, não criar CHECK: há texto antigo; a lista fica na tela (E152).
  6. Ampliar o gatilho de prazo da CAT para UPDATE de data_acidente e houve_obito, com a mesma regra de hoje e sem tocar em CAT já transmitida.
  7. Sidecar .verify.sql que confira cada CHECK, tente um valor inválido em transação revertida e prove o recálculo.
- **Escopo, NÃO fazer:** Não apagar linha alguma. Não criar enum. Não mudar a regra do prazo legal. Não mexer em colunas que já têm CHECK. As colunas de dinheiro ficam na E026 e as de guias e eSocial na E126.
- **Arquivos e objetos:** supabase/migrations/<timestamp>_status_validos_talentos.sql + .verify.sql (novos); docs/contexto/regras/manual/status-validos.md (novo); `src/constants/workflow-status.ts`; `src/components/recrutamento/pipelineEtapas.ts`; `src/components/sst/SSTIncidentesTab.tsx`; `public.calcular_prazo_cat()`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a normalização e os CHECK
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) em pg_constraint devolve 1 CHECK de status validado (convalidated = true) para cada coluna da lista final
  - [ ] SELECT DISTINCT status FROM candidaturas só devolve valores da lista documentada
  - [ ] O .verify.sql prova que INSERT com status inválido falha com 23514
  - [ ] O .verify.sql prova que mudar data_acidente de CAT pendente altera prazo_limite_envio
  - [ ] npx vitest run src/components/recrutamento src/components/sst termina com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 30 IDs de E124 na seção 7 → resolvido (E124)
- **Evidência a anexar:** Contagens antes e depois por coluna, run do canonical-migrations.yml (validate, apply, verify).
- **Rollback:** Migration reversa com DROP CONSTRAINT e o corpo anterior do gatilho; guardar a lista de linhas normalizadas com o valor antigo.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E125 — Dados-base do eSocial: natureza das rubricas, categorias de trabalhador e lotação tributária

- **Rastreio:** `esocial-fi-0248`, `esocial-fi-0311`, `esocial-fi-0362`, `esocial-fi-0594`, `colaborado-0130`
- **Onda · ordem:** 5 · depois de E057, E121 · paralelizável com E123, E128, E129, E131, E132, E134
- **Objetivo de negócio:** Sem esses cadastros nenhum evento de remuneração sai correto, nem pelo sistema nem pelo contador.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** rubricas_folha tem 33 linhas e colunas natureza_rubrica e codigo_esocial, mas a carga canônica deixou codigo_esocial vazio de propósito (migration 20261209140000:22). categorias_trabalhador e lotacoes têm 0 linhas; o hook useCategoriasTrabalhador existe sem nenhuma tela que o use. RubricasDialog não mostra esses campos. O seed supabase/seeds/rubricas_seed.sql insere linhas vazias em tabela que não existe.
- **Escopo, fazer:**
  1. Levantar com o contador a natureza (Tabela 3) e as incidências de cada uma das 33 rubricas; entregar como planilha revisada.
  2. Migration canônica de dados com sidecar: preencher natureza_rubrica e codigo_esocial, carregar categorias_trabalhador com os códigos da Tabela 1 usados pela empresa e criar a lotação tributária padrão de cada empresa.
  3. Conferir se lotacoes serve para lotação tributária (código, tipo e FPAS); se faltar coluna, incluir na mesma migration.
  4. Exibir e validar natureza e código em RubricasDialog, com a validação que já existe em rubricaValidator.ts.
  5. Usar useCategoriasTrabalhador no campo de categoria da admissão e do cadastro do colaborador.
  6. Gerar S-1005, S-1010 e S-1020 a partir desses cadastros; apagar o seed inválido.
- **Escopo, NÃO fazer:** Não mudar incidência de rubrica sem o aceite do contador; não recalcular folha passada; não inventar código para rubrica sem definição (deixar pendente e listar).
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; `public.rubricas_folha`; `public.categorias_trabalhador`; `public.lotacoes`; `src/components/folha/RubricasDialog.tsx`; `src/schemas/esocial/rubricaValidator.ts`; `src/hooks/useTabelasReferencia.ts`; `supabase/seeds/rubricas_seed.sql`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de gravar os dados em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) de rubricas ativas sem natureza_rubrica retorna 0 ou a lista pendente assinada pelo contador
  - [ ] SELECT count(*) FROM categorias_trabalhador retorna maior que 0
  - [ ] Cada empresa ativa tem ao menos 1 lotação tributária
  - [ ] Teste: o formulário de rubrica recusa natureza fora do formato
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: colaborado-0130, esocial-fi-0248, esocial-fi-0311, esocial-fi-0362, esocial-fi-0594 → resolvido (E125)
- **Evidência a anexar:** Planilha aceita pelo contador, run de apply/verify e contagens depois.
- **Rollback:** Nova migration devolvendo os campos a nulo e removendo as linhas carregadas (IDs listados no cabeçalho).
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E126 — Domínio de status fechado no banco e rótulo próprio para evento simulado

- **Rastreio:** `esocial-fi-0432`, `esocial-fi-0433`, `esocial-fi-0435`, `esocial-fi-0447`, `esocial-fi-0449`, `esocial-fi-0453`, `esocial-fi-0457`, `esocial-fi-0693`, `rescisao-d-0184`, `rescisao-d-0185` e mais 9 (seção 7)
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E129, E131, E134
- **Objetivo de negócio:** Impedir situação escrita errada em guia, evento e homologação, que hoje some de filtros e totais.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As colunas de status de eventos eSocial, lotes, logs, DCTFWeb, guias, SEFIP, lançamentos contábeis e provisões são texto livre. O lote 1 do QA 152 (migration 20261215093000) só cobriu cnab_remessas e premiacoes_pagamentos, com o molde NOT VALID a repetir. homologacoes_rescisao não tem CHECK em etapa nem status. Na tela, evento "simulado" aparece como aviso genérico e não tem filtro (ESocialPage.tsx).
- **Escopo, fazer:**
  1. Levantar os valores reais: literais gravados no código e SELECT status, count(*) em cada tabela.
  2. Migration canônica com sidecar, CHECK NOT VALID e depois VALIDATE onde não houver legado: admissoes.status_esocial, dctfweb_declaracoes, esocial_eventos, esocial_lotes, esocial_transmissao_logs, folhas_pagamento.esocial_status, guias_fgts, guias_fgts_digital, guias_inss, lancamentos_contabeis, provisao_logs, sefip_arquivos e homologacoes_rescisao (etapa e status).
  3. Em provisao_logs adotar PROCESSANDO, CONCLUIDO e ERRO, que são os valores do código.
  4. Acrescentar as colunas pedidas para guias e DCTFWeb: protocolo oficial, ambiente, data de aceite e motivo de rejeição.
  5. Espelhar os valores em src/constants/workflow-status.ts e usá-los nas telas; criar rótulo e filtro "Simulado" no eSocial.
- **Escopo, NÃO fazer:** Não renomear valores já gravados sem listar as linhas; não criar gatilho de transição nesta PR; não incluir tabelas de outras áreas.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; supabase/migrations/20261215093000_status_checks_lote1.sql (molde); `src/constants/workflow-status.ts`; `src/pages/ESocialPage.tsx`; `supabase/functions/calcular-provisoes/index.ts`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar os CHECKs em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] pg_constraint lista CHECK de status nas 13 tabelas
  - [ ] INSERT com status inventado falha em cada tabela no banco de teste; os valores usados pelo código passam
  - [ ] Teste de tela: evento simulado mostra o rótulo "Simulado" e é achado pelo filtro
  - [ ] Sidecar .verify.sql devolve só "ok"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E126 na seção 7 → resolvido (E126)
- **Evidência a anexar:** Tabela valor × contagem por coluna, run de apply/verify.
- **Rollback:** Nova migration com DROP CONSTRAINT e DROP COLUMN das colunas novas (vazias).
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E127 — eSocial: um único gerador de XML por evento, no leiaute vigente e conferido contra o XSD oficial

- **Rastreio:** `VA-40`, `esocial-fi-0282`, `esocial-fi-0284`, `esocial-fi-0289`, `esocial-fi-0293`, `esocial-fi-0296`, `esocial-fi-0402`, `esocial-fi-0585`, `esocial-fi-0592`, `esocial-fi-0698` e mais 21 (seção 7)
- **Onda · ordem:** 5 · depois de E121, E125 · paralelizável com E122, E124, E129, E130, E131, E133, E134
- **Objetivo de negócio:** O arquivo gerado passa a ter o formato do governo e nunca leva dado inventado.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D02
- **Contexto mínimo:** Há dois geradores divergentes: src/utils/esocialXmlGenerator.ts (versão v_S_01_02_00, sem escape, com CPF 00000000000 e matrícula "MAT"+data) e montarXMLEvento em enviar-esocial/index.ts (v_S_01_01_00, defaults semelhantes). Só S-1000, S-2200 e S-2299 têm corpo; os demais viram JSON dentro do XML. Não há nenhum .xsd no repositório. Existe ainda um enviar-esocial/signer.ts de 48 linhas sem importador.
- **Escopo, fazer:**
  1. Baixar da fonte oficial os XSD da versão vigente, versionar em pasta própria com origem, data e hash, e escolher o leiaute por uma constante única.
  2. Criar um módulo compartilhado com um montador por evento, escape em todos os campos e nome de tag, namespace e Id oficiais; usar o mesmo módulo no front e na edge e apagar os geradores antigos e o signer.ts órfão.
  3. Cobrir S-1000, S-1005, S-1010, S-1020, S-1200, S-1210, S-1298, S-1299, S-2200, S-2205, S-2206, S-2210, S-2220, S-2230, S-2240, S-2299, S-2300, S-2399 e S-3000; entregar em PRs por família se passar de 800 linhas.
  4. Campo obrigatório ausente gera erro com o nome do campo, nunca valor padrão.
  5. Teste que gera um exemplo de cada evento e valida com xmllint contra o XSD (⚠ confirmar disponibilidade no CI; se exigir mudar workflow, pedir aprovação do dono).
  6. Rodar a validação no servidor antes de aceitar o evento.
- **Escopo, NÃO fazer:** Não assinar nem transmitir; não montar eventos de ente público, avulso ou rural; não manter o modo JSON dentro de CDATA.
- **Arquivos e objetos:** `src/utils/esocialXmlGenerator.ts`; `supabase/functions/enviar-esocial/index.ts`; `supabase/functions/enviar-esocial/s2299.ts`; `supabase/functions/enviar-esocial/signer.ts`; supabase/functions/_shared/<módulo novo>
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] `xmllint --noout --schema` aprova o exemplo dos 19 eventos
  - [ ] `grep -rnE "0{11}|CDATA" src/utils/esocialXmlGenerator.ts supabase/functions/enviar-esocial/index.ts` retorna 0 linhas ou arquivo inexistente
  - [ ] Teste: nome com & e < sai escapado e o XML continua válido
  - [ ] Teste: S-2200 sem CPF falha citando cpfTrab
  - [ ] Teste: front e edge produzem o mesmo XML para a mesma entrada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 31 IDs de E127 na seção 7 → resolvido (E127)
- **Evidência a anexar:** Saída do validador por evento e origem dos XSD.
- **Rollback:** Reverter a PR e republicar a edge anterior; nenhum evento gravado hoje (0 linhas).
- **Se travar:** Sem resposta à D02: Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo. Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E128 — eSocial: validadores com todos os campos obrigatórios do leiaute vigente

- **Rastreio:** `esocial-fi-0042`, `esocial-fi-0043`, `esocial-fi-0044`, `esocial-fi-0051`, `esocial-fi-0052`, `esocial-fi-0054`, `esocial-fi-0065`, `esocial-fi-0068`, `esocial-fi-0132`, `esocial-fi-0133` e mais 9 (seção 7)
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E122, E124, E125, E129, E130, E131, E133, E134
- **Objetivo de negócio:** Evento incompleto é barrado no sistema, com o nome do campo que falta, e não pelo governo dias depois.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em src/schemas/esocial/naoPeriodicosValidators.ts, motivo do desligamento, data de alteração e categoria são só aviso; faltam S-2298 e S-8299; validarS5001 e validarS5011 descrevem o leiaute errado de eventos que só o governo emite. A auditoria (ESocialAuditDialog) não chama validarEvento.
- **Escopo, fazer:**
  1. Tornar obrigatórios no validador os campos do leiaute em S-2200, S-2205, S-2206, S-2299, S-2300 e S-2306, citando a versão do leiaute em comentário.
  2. Criar S-2298 e S-8299; retirar S-5001 e S-5011 do mapa.
  3. Alinhar os nomes de campo entre visualizador e validador e validar o horário contratual (S-2200 e S-2206).
  4. Rodar validarEvento em cada evento no diálogo de auditoria.
  5. Completar os testes de casos inválidos citados nos IDs.
- **Escopo, NÃO fazer:** Não criar S-1202, S-1207, S-2190, S-1260 ou S-1270. Não mexer no XML (é da E127) nem na tela de criação (é da E146).
- **Arquivos e objetos:** `src/schemas/esocial/index.ts`; `src/schemas/esocial/naoPeriodicosValidators.ts`; `src/schemas/esocial/periodicosValidators.ts`; `src/components/esocial/ESocialAuditDialog.tsx`
- **Checklist de conclusão:**
  - [ ] Teste: S-2299 sem mtvDeslig e S-2205 sem dtAlteracao retornam valid=false
  - [ ] validarEvento reconhece S-2298 e S-8299 e não reconhece S-5001
  - [ ] Teste: o diálogo de auditoria lista o campo que falta em evento incompleto
  - [ ] `npx vitest run src/schemas/esocial` com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E128 na seção 7 → resolvido (E128)
- **Evidência a anexar:** Saída dos testes e tabela evento × campos obrigatórios conferida com o leiaute oficial.
- **Rollback:** Reverter a PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E129 — Movimentações: toda troca de cargo, salário ou departamento fica no histórico

- **Rastreio:** `colaborado-0023`, `colaborado-0126`, `colaborado-0173`, `colaborado-0180`, `colaborado-0182`, `colaborado-0184`, `colaborado-0206`, `colaborado-0237`, `colaborado-0331`, `colaborado-0383`
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E122, E123, E124, E125, E126, E127, E128, E131 e mais 3 (CSV)
- **Objetivo de negócio:** A linha do tempo mostra a carreira completa e serve de prova em reclamação trabalhista.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** historico_cargo tem 0 linhas e nenhum código escreve nela, mas a linha do tempo a consulta (useHistoricoColaborador.ts:390). A promoção em MovimentacoesPage.tsx grava histórico salarial, não de cargo; mudar cargo ou salário direto na ficha (ColaboradorFormPage) não grava nenhum dos dois. As gravações vivem dentro da página, com lista de colunas permitidas e sem validação de valores, e a página não tem teste.
- **Escopo, fazer:**
  1. Extrair para src/services/movimentacaoService.ts o salvar/excluir de promoção e transferência, mantendo a regra de vigência e a reversão que já existem
  2. Schemas Zod: promoção (colaborador, cargo novo, salário maior que 0, vigência, motivo) e transferência (origem diferente do destino, vigência)
  3. Gravar historico_cargo quando o cargo mudar, na promoção e na edição da ficha
  4. Na edição da ficha, mudança de salário pede motivo e vigência e grava historico_salarial
  5. Permitir corrigir e excluir registro em HistoricoSalarialTab, só RH
  6. Testes do service e da página: criar, vigência futura não altera cadastro, falha reverte, excluir
- **Escopo, NÃO fazer:** Não criar gatilho no banco, não recalcular folha passada, não preencher histórico retroativo sem fonte.
- **Arquivos e objetos:** `src/pages/MovimentacoesPage.tsx`; src/services/movimentacaoService.ts (novo); `src/pages/ColaboradorFormPage.tsx`; `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx`; `src/services/colaboradorDetalhesService.ts`; tabelas historico_cargo e historico_salarial
- **Checklist de conclusão:**
  - [ ] Teste: promoção vigente grava 1 linha em historico_cargo e 1 em historico_salarial
  - [ ] Teste: vigência futura não altera colaboradores
  - [ ] Teste: editar só o telefone na ficha não grava histórico
  - [ ] Salário 0 ou transferência para o mesmo departamento é recusado com mensagem
  - [ ] grep -c "supabase" src/pages/MovimentacoesPage.tsx não encontra .insert, .update nem .delete
  - [ ] npx vitest run Movimentacoes movimentacaoService termina com 0 failed
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E129 na seção 7 → resolvido (E129)
- **Evidência a anexar:** Saída do vitest e captura da linha do tempo com dado de teste
- **Rollback:** Revert da PR; registros de histórico já gravados permanecem
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E130 — Ficha do colaborador com os campos que o eSocial exige: raça/cor, nacionalidade, instrução, endereço e CTPS

- **Rastreio:** `colaborado-0286`, `colaborado-0287`, `colaborado-0288`, `colaborado-0290`, `colaborado-0291`, `colaborado-0374`, `colaborado-0463`, `colaborado-0517`, `colaborado-0625`, `colaborado-0358`
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E123, E127, E128, E131, E132, E134
- **Objetivo de negócio:** O cadastro passa a ter os dados reais que o S-2200 precisa, em vez de valores padrão.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O formulário não tem raça/cor, nacionalidade, grau de instrução, data de emissão do RG, centro de custo nem local de trabalho, embora colaboradores tenha as colunas (etnia, nacionalidade_id, escolaridade, rg_data_emissao, centro_custo_id, local_trabalho_id). Os catálogos etnias, nacionalidades, paises, tipos_deficiencia, tipos_admissao e descricoes_logradouro estão com 0 linhas e nenhuma tela usa os hooks deles. PCDTab.tsx:21 usa lista fixa. dependentes não tem gatilho de updated_at.
- **Escopo, fazer:**
  1. Migration com a carga dos catálogos pelas tabelas oficiais do eSocial (com código), incluindo categorias, tipos de visto, gênero de documento e motivos citados em colaborado-0463
  2. Coluna de tipo de logradouro em colaboradores e empresas
  3. Campos com seletor de catálogo no formulário, gravados no payload; obrigatórios só para CLT novo
  4. Mostrar o CBO herdado do cargo na ficha
  5. Trocar a lista fixa de deficiência pelo catálogo
  6. Gatilho de updated_at em dependentes e CHECK em formacoes_academicas.situacao (concluido, cursando, trancado, incompleto)
  7. Indicar na ficha os campos do eSocial faltantes
  8. Combinar com o agente eSocial os nomes lidos na montagem do S-2200
- **Escopo, NÃO fazer:** Não transmitir evento, não preencher raça/cor por suposição (é autodeclaração), não criar várias lotações.
- **Arquivos e objetos:** src/pages/ColaboradorFormPage.tsx, colaboradorFormSchema.ts, colaboradorPayload.ts; `src/hooks/useTabelasReferencia.ts`; src/components/colaborador-detalhes/PCDTab.tsx, FormacaoTab.tsx; tabelas etnias, nacionalidades, paises, tipos_deficiencia, tipos_admissao, descricoes_logradouro, dependentes, formacoes_academicas
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a carga dos catálogos e as colunas novas
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM etnias retorna 6 e FROM nacionalidades é maior que 100
  - [ ] Nenhuma linha de catálogo com codigo_esocial nulo onde a coluna existe
  - [ ] Salvar colaborador de teste grava etnia, nacionalidade_id e escolaridade
  - [ ] UPDATE em dependente de teste muda updated_at
  - [ ] Teste do formulário: CLT novo sem raça/cor mostra opção "não informado" e grava o código correspondente
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E130 na seção 7 → resolvido (E130)
- **Evidência a anexar:** Contagens dos catálogos, fonte oficial citada na PR e saída do vitest
- **Rollback:** Revert do front; catálogos podem ficar; migration de reversão remove colunas novas vazias
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E131 — Alinhar a proteção da main ao que está ligado e vigiar mudanças de permissão todo dia

- **Rastreio:** `AUD-20-1`, `AUD-8-1`, `AUD-8-2`, `DP-0163`, `QA-293`, `VA-57`, `infra-ci-d-0730`, `infra-ci-d-0848`, `infra-ci-d-0883`, `infra-ci-d-1074` e mais 37 (seção 7)
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E122, E123, E124, E125, E126, E127, E128, E129 e mais 4 (CSV)
- **Objetivo de negócio:** A regra que impede merge com teste vermelho fica documentada, conferida diariamente e igual à que o GitHub aplica.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29
- **Contexto mínimo:** O ruleset vivo já não permite bypass e exige 12 checks (lido em 25/12), mas infra/github/ruleset-main.json ainda diz bypass "always", e AGENTS.md:87 e arquitetura.md:84 falam em 10 checks: reaplicar o arquivo reabriria a porta. O segredo SETTINGS_GUARD_TOKEN não existe (issue #539), então a vigia não enxerga quem pode furar a regra. O ambiente Production não exige revisor. O check "Supabase Preview" está vermelho na main sem ser obrigatório.
- **Escopo, fazer:**
  1. Igualar o baseline ao ruleset vivo: sem bypass, 12 checks; registrar por que a simulação P0 fica de fora
  2. Dono: criar token de leitura administrativa com validade e gravá-lo como SETTINGS_GUARD_TOKEN
  3. Dono: decidir revisor no ambiente Production (D29) e desligar o Supabase Branching, apagando as 2 previews (⚠ confirmar no painel)
  4. Runbook do bypass: como reabrir em emergência, por quanto tempo e como auditar
  5. Corrigir CONTRIBUTING.md:41, CODEOWNERS, AGENTS.md, arquitetura.md e CANONICAL_WORKFLOWS.md (aprovação :30 x :189 e lista de quem usa cada segredo de banco)
  6. workflows-report.yml:74: usar credencial que dispare os checks da PR; decidir a PR #1988 e a branch computador_local
- **Escopo, NÃO fazer:** Não baixar o número de checks, não criar bypass para agentes e não guardar token com permissão de escrita.
- **Arquivos e objetos:** `infra/github/ruleset-main.json`; `.github/workflows/settings-guard.yml`; `.github/workflows/ruleset-sync.yml`; `.github/workflows/workflows-report.yml`; `AGENTS.md`; `CONTRIBUTING.md`; `docs/agentes/arquitetura.md`; `infra/runbooks/CANONICAL_WORKFLOWS.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de criar o token, mudar o ambiente Production e desligar o Branching
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] GET /rulesets/21934736 e infra/github/ruleset-main.json com diff vazio em checks e bypass_actors
  - [ ] Runs de Settings Guard e Ruleset Sync = success, sem aviso de campo não verificável; issue #539 fechada
  - [ ] GET /environments/Production mostra a regra escolhida na D29
  - [ ] Commit novo na main sem o status "Supabase Preview" em falha
  - [ ] grep "10 checks\|9 checks" em AGENTS.md, docs/agentes e .github/CODEOWNERS = 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 47 IDs de E131 na seção 7 → resolvido (E131)
- **Evidência a anexar:** Respostas da API (sem token) e links dos 2 runs na PR.
- **Rollback:** Reverter a PR; no GitHub, remover o revisor e apagar o token.
- **Se travar:** Sem resposta à D29: Vale a A; a E131 entrega o resto sem mudar o ambiente Production. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E132 — Validar a entrada e testar o contrato das funções de servidor que ainda aceitam corpo livre

- **Rastreio:** `AUD-19-3`, `edge-funct-0524`, `edge-funct-0117`, `edge-funct-0477`, `edge-funct-0354`, `edge-funct-0393`, `edge-funct-0359`, `edge-funct-0447`, `edge-funct-0401`, `integracoe-0303` e mais 22 (seção 7)
- **Onda · ordem:** 5 · depois de E117, E121 · paralelizável com E122, E124, E125, E129, E130, E131, E133, E134
- **Objetivo de negócio:** Dado malformado é recusado com mensagem clara em vez de virar erro interno ou cálculo errado.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Leem o corpo sem schema de campos: admissao-publica, processar-ponto, parse-afdt, gerar-pgr, alertas-dp, folha-metrics, limpeza, metabase-embed, processar-agendamentos, zapp-sync-identidades e training-image-generate (varredura de 25/12 em supabase/functions). O padrão da casa já existe: validateRequest em _shared/contract.ts, resposta 422 VALIDATION_ERROR com campos. O medidor scripts/ratchet-edge-tests.mjs acusa 28 funções sem teste. O auditor scripts/audit-edge-authz.mjs passa hoje, mas nenhum workflow o executa.
- **Escopo, fazer:**
  1. Criar schema Zod estrito para as 11 funções, começando por admissao-publica e processar-ponto, e validar com validateRequest; quem não recebe corpo recusa corpo não vazio.
  2. Trocar respostas de erro próprias dessas funções pelo formato {error:{code,message,fields}} e status 422, conferindo antes o que cada tela lê.
  3. Escrever teste Deno do handler para as funções sem teste que ficarem após a E117, na ordem: exportacao, dctfweb, fgts-digital, gerar-aej, gerar-afd, consultarCNPJ, consultarCEP, healthcheck, alertas-preditivos.
  4. Cada teste cobre corpo válido, corpo inválido (422), sem sessão (401) e método errado (405), com rede e banco simulados.
  5. Em enviar-relatorio, testar o handler inteiro nos modos manual e interno.
  6. Ligar no ci.yml os passos node scripts/audit-edge-authz.mjs e node --test scripts/tests/audit-edge-authz.test.mjs.
  7. Baixar o baseline com node scripts/ratchet-edge-tests.mjs --write.
  8. Incluir parse-afdt na lista de funções com teste (ponto-jorn-0300).
- **Escopo, NÃO fazer:** Não mudar regra de cálculo nem de autorização. Não chamar serviço externo real nos testes. Não escrever teste para função que a E117 remove. Testes de cnab-remessa e pix-lote ficam com a área de folha.
- **Arquivos e objetos:** `supabase/functions/admissao-publica/index.ts`; `supabase/functions/processar-ponto/index.ts`; `supabase/functions/parse-afdt/index.ts`; `supabase/functions/gerar-pgr/index.ts`; `supabase/functions/folha-metrics/index.ts`; `supabase/functions/zapp-sync-identidades/index.ts`; `supabase/functions/_shared/contract.ts`; `scripts/audit-edge-authz.mjs`; `scripts/ratchet-edge-tests.mjs`; `.github/workflows/ci.yml`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a mudança no ci.yml
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Nas 11 funções listadas, `grep -lE "validateRequest|safeParse" index.ts` encontra as 11
  - [ ] `deno test supabase/functions/` termina com 0 falhas
  - [ ] Teste de admissao-publica e de processar-ponto com campo desconhecido recebe 422 e código VALIDATION_ERROR
  - [ ] `node scripts/ratchet-edge-tests.mjs` imprime no máximo 14 funções sem teste e o baseline foi regravado
  - [ ] O run do ci.yml mostra o passo audit-edge-authz com sucesso
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 32 IDs de E132 na seção 7 → resolvido (E132)
- **Evidência a anexar:** Saída do deno test, do medidor antes e depois, link do run do CI.
- **Rollback:** Reverter a PR; republicar as funções alteradas pela versão anterior.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E133 — Corrigir no banco 4 falhas da aprovação do Nine-Box e testar gravações simultâneas

- **Rastreio:** `avaliacao--0089`, `avaliacao--0090`, `avaliacao--0091`, `avaliacao--0092`, `avaliacao--0176`, `avaliacao--0256`, `avaliacao--0257`, `avaliacao--0258`, `avaliacao--0259`
- **Onda · ordem:** 5 · depois de E121 · paralelizável com E123, E127, E128, E129, E131, E132, E134
- **Objetivo de negócio:** Dois cliques ou duas pessoas ao mesmo tempo não geram aprovação duplicada nem nota antiga no resultado.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As quatro correções da issue 571 continuam abertas; lido em 25/12 o corpo das funções em produção. sincronizar_consolidacao_avaliacao calcula a versão sem trava por colaborador e ciclo. enviar_avaliacao_ao_gestor monta a chave de repetição, mas só a grava no fim: o reenvio com a mesma chave atualiza e audita de novo. editar_feedback_seguro muda nota_geral e deixa a coluna performance com o valor antigo. decidir_aprovacao_gestor tira a foto aprovada só de nota_geral (⚠ reler o corpo antes de mudar). Não existe teste com duas conexões reais; os testes citados na documentação usaram uma só.
- **Escopo, fazer:**
  1. Migration canônica com as funções completas, lidas de pg_get_functiondef no dia: trava pg_advisory_xact_lock por colaborador e ciclo antes de calcular a versão.
  2. Em enviar_avaliacao_ao_gestor, consultar feedbacks_360_operacoes pela chave antes do UPSERT e devolver o resultado salvo com idempotente = true.
  3. Em editar_feedback_seguro, igualar performance à nota nova no mesmo UPDATE.
  4. Em decidir_aprovacao_gestor, usar coalesce(performance, nota_geral) na projeção, no filtro e no cálculo.
  5. Criar índice único parcial em feedbacks_360_validacoes_potencial (feedback_id, versao_avaliacao), depois de provar que não há duplicata.
  6. Criar script de teste em Postgres descartável com duas sessões, no padrão de scripts/training-images-local/concurrency-dual.sql: C1 criar com a mesma chave, C2 concluir x cancelar, C3 validar x reabrir, C4 duas validações, e a mesma chave com ação diferente.
  7. Sidecar .verify.sql que confira os corpos novos e as permissões de execução.
- **Escopo, NÃO fazer:** Não mudar quem pode aprovar. Não recalcular aprovações já gravadas (3 linhas). Não rodar o teste de concorrência em produção.
- **Arquivos e objetos:** supabase/migrations/<timestamp>_ninebox_idempotencia_e_trava.sql + .verify.sql (novos); scripts/ninebox-concorrencia/ (novo); `public.sincronizar_consolidacao_avaliacao()`; `public.enviar_avaliacao_ao_gestor()`; `public.editar_feedback_seguro()`; `public.decidir_aprovacao_gestor()`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as funções alteradas
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] SELECT prosrc LIKE '%pg_advisory_xact_lock%' para sincronizar_consolidacao_avaliacao devolve true
  - [ ] Teste de duas sessões C1 termina com 1 linha em feedbacks_360 e 1 em feedbacks_360_operacoes
  - [ ] Teste C2 termina com 1 sucesso, 1 erro transicao_invalida e 1 linha de auditoria
  - [ ] Reenviar com a mesma chave devolve idempotente = true e não aumenta audit_log
  - [ ] has_function_privilege('anon', ...) devolve false para as 4 funções
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E133 na seção 7 → resolvido (E133)
- **Evidência a anexar:** Saída do script de concorrência, run do canonical-migrations.yml e dos sidecars.
- **Rollback:** Migration reversa com os corpos anteriores, salvos na PR antes da troca.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E134 — Ligar as checagens de código desligadas, por pasta, e trocar as conversões forçadas por tipos reais

- **Rastreio:** `AUD-18-1`, `AUD-18-2`, `AUD-18-3`, `AUD-15-1`, `AUD-15-2`, `AUD-12-5`, `testes-qua-1502`, `testes-qua-1503`, `testes-qua-1529`, `testes-qua-1532` e mais 36 (seção 7)
- **Onda · ordem:** 5 · depois de E121, E123 · paralelizável com E122, E124, E125, E126, E127, E128, E129, E130 e mais 3 (CSV)
- **Objetivo de negócio:** Coluna renomeada ou campo inexistente vira erro na hora de programar, não tela quebrada para o usuário.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Há 64 tabelas em scripts/.types-drift-baseline.json sem tipo, 47 conversões forçadas "as unknown as QueryBuilder" e 17 "(supabase as any)" fora de testes. no-unused-vars está desligado (eslint.config.js:40), testes e e2e são ignorados pelo lint (:18-23) e "any" é liberado em avaliação e treinamentos (56 nos 3 arquivos maiores). tsconfig.json mantém 4 flags desligadas. Há 7 arquivos com validador próprio de CPF/CNPJ além de src/lib/documentos.ts, e 22 arquivos de produção importam src/mocks (só ativos em desenvolvimento).
- **Escopo, fazer:**
  1. Com os tipos já regerados na E123: trocar as conversões forçadas dos services (cnabService primeiro) e as 17 RPCs por chamada tipada.
  2. Tipar avaliacaoService (21 any), AvaliacaoPage (20) e TreinamentosPage (15) e retirar a exceção do eslint; tipar os any das edges e incluí-las no ratchet.
  3. Ligar no-unused-vars como aviso com orçamento que só cai, exhaustive-deps como erro, no-console com exceção do loggerService e motivo obrigatório em eslint-disable (70 hoje); lint:ci com 0 avisos.
  4. Bloco de lint para testes e e2e com no-floating-promises e proibição de teste isolado (.only).
  5. tsconfig por pasta: noUncheckedIndexedAccess em calculators, folha e CNAB; depois noImplicitReturns e noFallthroughCases no projeto.
  6. CPF/CNPJ: apontar as cópias (masks, hooks/validators, encryptionService, importacao, schemas/esocial/helpers, cpf-input, cnpj-input) para src/lib/documentos.ts, junto da PR #1980.
  7. Órfãos sem importador (cursorPagination, folhaCompleta, automacaoService, dominioAlterdataService, LoginForm, NotificationList/Item, PageContainer): apagar com seus testes após busca vazia; checar ciclos de import no CI; barrar novo import de src/mocks fora da lista atual. Fechar PLANO_REFATORACAO_TIPOS* e CODE_REVIEW.md com os números.
  8. Regra de lint que impede tela de consultar o banco direto (AUD-1-2), com a contagem atual como teto que só cai.
- **Escopo, NÃO fazer:** Não mudar comportamento nem formatar o repositório inteiro. Não editar types.ts à mão. Não apagar arquivo com PR aberta que o use.
- **Arquivos e objetos:** `src/integrations/supabase/types.ts`; `eslint.config.js`; `tsconfig.json`; `scripts/.types-drift-baseline.json`; `src/services/avaliacaoService.ts`; `src/services/cnabService.ts`; `src/lib/documentos.ts`; `src/utils/cursorPagination.ts`; `PLANO_REFATORACAO_TIPOS.md`
- **Checklist de conclusão:**
  - [ ] `npm run typecheck && npm run typecheck:tests && npm run typecheck:edge` terminam com código 0
  - [ ] `npm run audit:types-drift` passa com baseline menor que 64 tabelas
  - [ ] Busca por "as unknown as QueryBuilder" fora de testes devolve 0 (hoje 47)
  - [ ] `grep -n "no-unused-vars" eslint.config.js` não mostra "off"
  - [ ] `eslint src --max-warnings=0` termina com código 0
  - [ ] Os 7 arquivos aceitam e recusam a mesma lista de 20 documentos (teste de paridade)
  - [ ] `ls src/utils/cursorPagination.ts` não encontra arquivo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 46 IDs de E134 na seção 7 → resolvido (E134)
- **Evidência a anexar:** Contagens antes/depois e run de Type Check e Lint.
- **Rollback:** Reverter a PR do bloco com problema; cada bloco é um commit separado.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E135 — Verificar a onda 5 (Regras no banco) antes de liberar a onda 6

- **Rastreio:** os 297 IDs das etapas E122 a E134; amostra: `AUD-6-10`, `banco-migr-0161`, `VA-32`, `colaborado-0130`, `esocial-fi-0432`, `VA-40`, `esocial-fi-0042`, `colaborado-0023`, `colaborado-0286`, `AUD-20-1`, `AUD-19-3`, `avaliacao--0089`
- **Onda · ordem:** 5 · depois de todas da onda (E122–E134) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: o banco recusa dado inválido, e os dados-base do eSocial ficam corretos.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 13 etapas (E122 a E134). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 13 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] SQL: CHECK não validado em public = 0
  - [ ] Tipos gerados do banco = arquivo do repositório (comparação no CI verde)
  - [ ] Um evento eSocial de cada tipo usado passa no XSD oficial em ambiente de teste
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 6 — Completar

> Telas que criam e não editam, ou mostram e não salvam, passam a fechar o ciclo.

#### E136 — Rodada de 13º na folha: 1ª e 2ª parcela gravadas em itens e holerite, com INSS e IRRF próprios

- **Rastreio:** `VA-20`, `folha-paga-0820`, `folha-paga-0740`, `folha-paga-0725`, `folha-paga-0032`, `folha-paga-0760`, `folha-paga-0179`, `folha-paga-0193`, `folha-paga-0387`, `folha-paga-0274` e mais 1 (seção 7)
- **Onda · ordem:** 6 · depois de E019, E058, E059, E135 · paralelizável com E139, E140, E142, E146, E147, E148, E149, E151 e mais 14 (CSV)
- **Objetivo de negócio:** O 13º de todos sai do sistema com holerite e valor certo, sem planilha por fora.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** calcular-folha usa PAYROLL_TYPE = "mensal" fixo e calcular-13-salario só simula: grava audit_log e devolve números. A 2ª parcela desconta metade do bruto, e não o que foi de fato pago na 1ª. O banco já aceita o tipo 13_segunda (há uma folha de 2025-12 sem itens; ver D07), e folhas_pagamento é única por empresa, competência e tipo. Os avos com regra de 15 dias já estão corretos em avos.ts.
- **Escopo, fazer:**
  1. Criar a rodada de 13º no servidor (lote por empresa e parcela) reutilizando avos.ts, as médias de E059 e as RPCs qa198_*.
  2. 1ª parcela: 50% sem desconto, abatendo o que já foi adiantado nas férias. 2ª parcela: bruto do ano menos o valor realmente pago na 1ª.
  3. INSS e IRRF do 13º calculados à parte da folha mensal, com rubricas próprias.
  4. Completar o schema da folha com tipo, totais ≥ 0 e empresa obrigatória; fechar e reabrir aceitam o tipo.
  5. Testes Deno: ano cheio, admissão no meio do ano, afastamento, dependentes, 1ª paga nas férias.
- **Escopo, NÃO fazer:** Não criar agora folha complementar nem de adiantamento (D48). Não pagar automaticamente: segue o fluxo de E111.
- **Arquivos e objetos:** `supabase/functions/calcular-13-salario/index.ts`; `supabase/functions/calcular-13-salario/avos.ts`; `supabase/functions/calcular-folha/index.ts`; `src/schemas/folha.ts`; tabelas folhas_pagamento, folha_itens, holerites
- **Checklist de conclusão:**
  - [ ] Rodada da 1ª parcela em empresa de teste cria 1 folha 13_primeira e 1 item por colaborador com desconto 0
  - [ ] deno test: 2ª parcela = bruto do ano − 1ª paga − INSS − IRRF, em centavos
  - [ ] Repetir a rodada não duplica: COUNT de itens igual ao da primeira execução
  - [ ] deno test: folha mensal de dezembro não muda de INSS e IRRF com o 13º no mesmo mês
  - [ ] Teste do schema recusa total negativo e folha sem empresa
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E136 na seção 7 → resolvido (E136)
- **Evidência a anexar:** Saída dos testes e SELECT das duas folhas de teste com totais.
- **Rollback:** Republicar as edges anteriores e excluir as folhas de teste ainda abertas.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E137 — Tela para rodar o 13º: escolher parcela, conferir por colaborador, fechar e pagar

- **Rastreio:** `folha-paga-0178`, `folha-paga-0097`
- **Onda · ordem:** 6 · depois de E135, E136 · paralelizável com E138, E139, E140, E141, E142, E143, E144, E145 e mais 21 (CSV)
- **Objetivo de negócio:** O RH roda a 1ª parcela até 30/11 e a 2ª até 20/12 pela mesma tela da folha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A tela de cálculo só trabalha com a folha mensal; o 13º aparece apenas em Simulador13Dialog.tsx, que não grava nada. FolhaPage já lista a coluna tipo (:66,76,214), então a folha de 13º apareceria no histórico sem mudança. Não há spec E2E do 13º nem antecipação da 1ª parcela em lote fora das férias (folha-paga-0178).
- **Escopo, fazer:**
  1. Adicionar a escolha do tipo (mensal, 13º 1ª parcela, 13º 2ª parcela) em FolhaPagamentoPage e no wizard, chamando a rodada de E136.
  2. Mostrar por colaborador: avos, média, bruto, já adiantado, INSS, IRRF e líquido, com alerta de quem ficou de fora e por quê.
  3. Avisar os prazos legais de 30/11 e 20/12 na própria tela.
  4. Permitir a 1ª parcela antecipada para um grupo escolhido, em qualquer mês entre fevereiro e novembro.
  5. Reaproveitar fechar, distribuir holerite e pagar da folha mensal.
  6. Spec Playwright do 13º conferindo os valores de um caso de referência.
- **Escopo, NÃO fazer:** Não duplicar a tela da folha nem calcular no navegador. Não remover o simulador.
- **Arquivos e objetos:** `src/pages/FolhaPagamentoPage.tsx`; `src/components/folha/CalculoFolhaWizard.tsx`; `src/pages/FolhaPage.tsx`; e2e/authenticated/decimo13.spec.ts (novo)
- **Checklist de conclusão:**
  - [ ] Teste: escolher "13º 1ª parcela" envia o tipo certo à edge e lista os colaboradores com avos
  - [ ] decimo13.spec.ts passa: 1ª parcela, 2ª parcela e fechamento com os valores do caso de referência
  - [ ] Rodar a antecipação para 2 colaboradores cria itens só para esses 2
  - [ ] Colaborador já adiantado nas férias aparece com o valor abatido na 1ª parcela
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: folha-paga-0097, folha-paga-0178 → resolvido (E137)
- **Evidência a anexar:** Relatório do Playwright e capturas das duas parcelas.
- **Rollback:** Reverter o PR; a rodada do servidor continua disponível.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E138 — Holerite no portal: o colaborador baixa o PDF e dá ciência; destino da edge gerar-holerite definido

- **Rastreio:** `folha-paga-0746`, `folha-paga-0741`, `folha-paga-0817`, `folha-paga-0729`, `folha-paga-0349`, `folha-paga-1000`, `folha-paga-0317`, `folha-paga-0453`, `folha-paga-0373`, `folha-paga-0096` e mais 9 (seção 7)
- **Onda · ordem:** 6 · depois de E014, E019, E135 · paralelizável com E137, E139, E146, E147, E149, E152, E154, E156 e mais 10 (CSV)
- **Objetivo de negócio:** O colaborador recebe e confirma o holerite sozinho, com registro de data, sem o RH mandar arquivo.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** PortalFinanceiroTab.tsx mostra só competência, bruto e líquido. gerar-holerite já monta o holerite a partir da folha persistida (montar.ts, com testes) e não tem chamador; assinarHolerite e gerarDadosHolerite também não. As policies deixam o próprio colaborador ler o holerite de folha fechada ou paga, mas só o RH grava, então a ciência precisa de uma função própria. O banco já protege holerite assinado contra alteração e exclusão.
- **Escopo, fazer:**
  1. Fazer gerar-holerite devolver o PDF do holerite do próprio colaborador (ou de qualquer um para o RH), com empregador, eventos e bases.
  2. Guardar o PDF em bucket privado e entregar por endereço assinado de curta duração.
  3. RPC de ciência: só o titular, só folha fechada ou paga, grava data e hash uma única vez.
  4. Portal: botões Baixar e Dar ciência, com carregando, erro e estado já assinado; Holerites do RH mostra quem falta dar ciência.
  5. Remover gerarDadosHolerite e assinarHolerite do front depois da troca e usar o schema de holerite no pedido.
  6. Testes Deno por papel (titular, RH, colega, outra empresa) em gerar e distribuir, e spec holerite.spec.ts.
- **Escopo, NÃO fazer:** Não chamar de assinatura digital com certificado: é ciência eletrônica. Não liberar gravação direta em holerites para o colaborador.
- **Arquivos e objetos:** `supabase/functions/gerar-holerite/index.ts`; `supabase/functions/gerar-holerite/montar.ts`; `src/components/portal/PortalFinanceiroTab.tsx`; `src/pages/HoleritesPage.tsx`; supabase/migrations/<nova>.sql + .verify.sql; bucket privado de holerites (novo)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o bucket e a RPC de ciência
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] deno test: titular 200, RH 200, colega 403 e outra empresa 403
  - [ ] Endereço assinado abre o PDF e, após expirar, responde 400 ou 403
  - [ ] Dar ciência grava data e hash; a segunda tentativa não altera a linha
  - [ ] holerite.spec.ts passa: colaborador baixa o PDF e dá ciência
  - [ ] rg "gerarDadosHolerite|assinarHolerite" src retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E138 na seção 7 → resolvido (E138)
- **Evidência a anexar:** Saída dos testes por papel, PDF de teste sem dado real e SELECT da ciência.
- **Rollback:** Republicar a edge anterior, reverter o front e migration de volta da RPC; o bucket pode ficar vazio.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E139 — Relatórios de folha, encargos, benefícios e férias com escolha de mês, período e departamento

- **Rastreio:** `folha-paga-0236`, `folha-paga-0237`, `folha-paga-0204`, `folha-paga-0205`, `folha-paga-0206`, `folha-paga-0207`, `folha-paga-0208`, `folha-paga-0209`, `beneficios-0140`, `folha-paga-0909` e mais 8 (seção 7)
- **Onda · ordem:** 6 · depois de E058, E060, E077, E135 · paralelizável com E136, E137, E138, E142, E145, E146, E150, E153 e mais 5 (CSV)
- **Objetivo de negócio:** O dono e o contador tiram a folha de qualquer mês, comparada com a anterior, sem pedir planilha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** RelatoriosPage.tsx:134-260,347-358 já tem a folha sintética e a folha_analitica, mas só da competência atual, sem escolha de mês. O relatório de encargos não traz IRRF nem histórico. Não há visão anual, comparativa, por departamento ou por rubrica, e a exportação CSV da folha tem colunas fixas (folha-paga-0909). O cartão de Férias promete "próximas ou vencidas" e só busca as próximas; o banco já tem v_ferias_alertas_criticos com vencimento e risco de dobra. "Folha" e "Encargos" exibem total_inss_patronal, que hoje sai vazio.
- **Escopo, fazer:**
  1. Barra de filtros comum na aba Exportar: competência ou intervalo e departamento, aplicados na consulta e escritos no título do arquivo.
  2. Folha analítica: colaborador × rubrica com bases de INSS, FGTS e IRRF. Sintética: total por rubrica e por departamento, encargos patronais e número de colaboradores.
  3. Anual (12 meses com total) e comparativo entre duas competências, com variação por rubrica e por colaborador.
  4. Encargos: INSS do segurado, FGTS e IRRF somados de folha_itens; patronal, RAT e terceiros do cabeçalho gravado pela E058. Enquanto o motor não gravar, tirar total_inss_patronal das colunas.
  5. Férias: unir as próximas às vencidas e a vencer de v_ferias_alertas_criticos, com data limite e risco de dobra.
  6. Benefícios: custo por tipo e por colaborador a partir de beneficios_colaboradores.
  7. Exportar em PDF e CSV, com escolha de colunas salva no navegador.
  8. Teste da RelatoriosPage: cada relatório monta colunas certas, respeita filtros e mostra vazio e erro.
- **Escopo, NÃO fazer:** Não criar projeção nem número estimado. Não consultar mais de uma empresa por vez. Não criar relatório novo (é da E162) nem alterar o motor da folha.
- **Arquivos e objetos:** `src/pages/RelatoriosPage.tsx`; `src/components/relatorios/RelatoriosExportTab.tsx`; src/services/ (consultas dos relatórios, ⚠ confirmar arquivo); src/pages/__tests__/RelatoriosPage.test.tsx (novo); `public.folhas_pagamento`; `public.folha_itens`; `public.beneficios_colaboradores`; `public.v_ferias_alertas_criticos`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] Teste: trocar a competência muda o filtro da consulta e o título do relatório
  - [ ] Total líquido da folha analítica = SUM(total_liquido) de folha_itens da competência no SELECT
  - [ ] Relatório anual de empresa de teste mostra 12 colunas e total igual à soma delas
  - [ ] Comparativo de dois meses mostra diferença igual a mês B − mês A por rubrica
  - [ ] CSV exportado tem só as colunas escolhidas, com separador e acentos corretos ao reabrir
  - [ ] Soma dos departamentos = total geral (diferença até R$ 0,01)
  - [ ] Relatório de férias lista os mesmos períodos de v_ferias_alertas_criticos da empresa (contagem igual)
  - [ ] `npx vitest run RelatoriosPage` termina com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 18 IDs de E139 na seção 7 → resolvido (E139)
- **Evidência a anexar:** PDF e CSV de teste com dados fictícios, SELECT de conferência e saída do vitest.
- **Rollback:** Reverter o PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E140 — Banco de horas: tela de regras, liquidação do que venceu e fim do saldo divergente

- **Rastreio:** `ponto-jorn-0449`, `ponto-jorn-0380`, `ponto-jorn-0486`, `ponto-jorn-0502`, `ponto-jorn-0155`, `ponto-jorn-0194`, `ponto-jorn-0227`, `ponto-jorn-0246`, `ponto-jorn-0341`, `ponto-jorn-0215` e mais 7 (seção 7)
- **Onda · ordem:** 6 · depois de E024, E087, E135 · paralelizável com E136, E137, E141, E143, E144, E146, E147, E149 e mais 14 (CSV)
- **Objetivo de negócio:** O RH define prazo e teto do banco de horas e trata o saldo vencido antes que vire passivo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D18
- **Contexto mínimo:** O lançamento manual já existe (LancamentoBancoHorasDialog) e o teto já é aplicado na apuração (processar-ponto/tetoBancoHoras.ts). Faltam a regra e o fim do ciclo: useSalvarBancoHorasConfig não tem tela que o chame e banco_horas_config tem 0 linhas, então valem só os padrões; crédito vencido aparece na tela, mas não há ação de pagar ou zerar. A função get_colaborador_banco_horas soma colunas vazias de registros_ponto e devolveria outro saldo. solicitacoes_hora_extra não tem trava de horas nem de status no banco.
- **Escopo, fazer:**
  1. Criar o cartão "Regras do banco de horas" em Regras de Ponto (InlineTabs.tsx): tipo de acordo, prazo em meses (1 a 12, conforme o acordo), saldo máximo e alerta de saldo negativo, gravando com useSalvarBancoHorasConfig.
  2. BancoHorasPage: acrescentar "Liquidar vencido" por pessoa, com as opções pagar ou compensar, que lança um débito com motivo padronizado e registro de quem fez.
  3. Migration: remover get_colaborador_banco_horas; criar em solicitacoes_hora_extra CHECK de horas entre 0,5 e 24 e de status pendente/aprovada/rejeitada, após conferir as 15 linhas atuais.
  4. Exportar a lista de valores vencidos marcados como pagar, para a folha lançar.
  5. Testes: BancoHorasPage (listar, lançar, liquidar), useBancoHoras, HorasExtrasPage (criar, aprovar) e um caso de crédito que vence passando por tetoBancoHoras até o saldo.
- **Escopo, NÃO fazer:** Não lançar verba na folha automaticamente; não apagar lançamento: a liquidação é um débito novo; não mexer nos 25 lançamentos existentes.
- **Arquivos e objetos:** `src/components/settings/InlineTabs.tsx`; `src/pages/BancoHorasPage.tsx`; `src/hooks/useBancoHoras.ts`; `src/hooks/useNovasTabelas.ts`; `src/services/bancoHorasConfigService.ts`; `src/components/banco-horas/bancoHorasComum.ts`; `public.get_colaborador_banco_horas`; `public.solicitacoes_hora_extra`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SELECT count(*) FROM banco_horas_config retorna 2 (uma linha por empresa) depois que o RH salva a tela
  - [ ] SELECT to_regprocedure('public.get_colaborador_banco_horas(uuid)') retorna nulo
  - [ ] INSERT de teste com 25 horas em solicitacoes_hora_extra é recusado, com ROLLBACK, no .verify.sql
  - [ ] Testes de BancoHorasPage e HorasExtrasPage passam no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 17 IDs de E140 na seção 7 → resolvido (E140)
- **Evidência a anexar:** Run da migration, print da tela de regras e contagens.
- **Rollback:** Migration que recria a função e retira os CHECKs; reverter a PR do front.
- **Se travar:** Sem resposta à D18: Criar a tela com os valores de (A) sugeridos e sem gravar; o RH só salva depois da sua resposta. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E141 — Espelho de ponto do mês por colaborador, para conferir e imprimir antes de assinar

- **Rastreio:** `ponto-jorn-0518`, `ponto-jorn-0130`, `ponto-jorn-0642`, `ponto-jorn-0193`, `ponto-jorn-0513`, `ponto-jorn-0131`, `ponto-jorn-0124`, `ponto-jorn-0367`, `ponto-jorn-0476`, `ponto-jorn-0565`
- **Onda · ordem:** 6 · depois de E029, E087, E135 · paralelizável com E137, E140, E142, E146, E147, E148, E149, E151 e mais 14 (CSV)
- **Objetivo de negócio:** Colaborador e RH veem o mês dia a dia, com totais e PDF, e o trabalhador recebe comprovante da batida.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Hoje a assinatura do espelho mostra só o total de batidas e o código de integridade (AssinarEspelhoDialog.tsx); não existe tela nem PDF do mês. O dono decidiu em 21/11 que a assinatura continua no papel e que o sistema mostra, calcula e imprime (plano Henry). A fonte certa já existe: registros_ponto traz entradas, saídas e horas; batidas_ponto traz a origem. A view vw_espelho_ponto_mensal traz só a primeira entrada e uma saída por dia, menos do que a tela precisa. afd_geracoes e aej_geracoes têm 0 linhas: os arquivos fiscais nunca foram gerados em produção.
- **Escopo, fazer:**
  1. Criar src/services/ponto/espelhoMensalService.ts: por colaborador e competência, juntar registros_ponto, batidas_ponto, feriados, férias, afastamentos e saldo do banco de horas, com filtro de empresa.
  2. Criar EspelhoMensal.tsx em src/components/ponto: calendário do mês com marcações, trabalhadas, extras 50/100, noturnas, faltas e totais; abrir na aba Espelhos de PontoPage e na ficha do colaborador.
  3. Gerar PDF de uma pessoa ou de todas da competência, com espaço de assinatura e o código de integridade de assinar_espelho_ponto quando houver.
  4. Após cada batida, oferecer "Baixar comprovante" com data, hora, tipo, empresa, trabalhador e o selo hash_integridade.
  5. Gerar 1 AFD e 1 AEJ de um mês em produção para provar que as funções respondem.
  6. Testes do serviço (dia sem batida, feriado, turno que vira a noite, férias) e do componente; .verify.sql ou teste de permissão de gerar_canonical_espelho_ponto (dono, RH, outra empresa).
- **Escopo, NÃO fazer:** Não chamar o comprovante de "REP-P homologado"; não recalcular horas no navegador: usar o que a apuração gravou; não consultar vw_espelho_ponto_mensal.
- **Arquivos e objetos:** `src/components/ponto/AssinarEspelhoDialog.tsx`; `src/components/ponto/EspelhosPapelPanel.tsx`; `src/pages/PontoPage.tsx`; `src/services/ponto/espelhosAssinadosService.ts`; src/services/ponto/espelhoMensalService.ts (novo); src/components/ponto/EspelhoMensal.tsx (novo); `supabase/functions/gerar-afd/index.ts`; `supabase/functions/gerar-aej/index.ts`
- **Checklist de conclusão:**
  - [ ] Testes de espelhoMensalService cobrem os 4 cenários e passam no CI
  - [ ] Totais do PDF de 1 colaborador batem com SELECT sum(horas_trabalhadas) da mesma competência (diferença 0)
  - [ ] O PDF em lote de uma competência tem 1 página ou mais por colaborador ativo com registro
  - [ ] SELECT (SELECT count(*) FROM afd_geracoes)>0 AND (SELECT count(*) FROM aej_geracoes)>0 retorna true
  - [ ] Comprovante baixado após uma batida de teste mostra o mesmo hash_integridade da linha gravada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E141 na seção 7 → resolvido (E141)
- **Evidência a anexar:** PDF de exemplo com dados fictícios, consulta de totais e status 200 das duas edges.
- **Rollback:** Reverter a PR; nenhuma tabela muda.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E142 — Regras de ausência no banco: sem sobreposição, CID acima de 15 dias e perda do direito a férias

- **Rastreio:** `ferias-afa-0127`, `ferias-afa-0011`, `ferias-afa-0201`, `ferias-afa-0101`, `ferias-afa-0371`, `ferias-afa-0126`, `ferias-afa-0330`, `ferias-afa-0331`, `ferias-afa-0027`, `ponto-jorn-0353` e mais 2 (seção 7)
- **Onda · ordem:** 6 · depois de E032, E135 · paralelizável com E136, E137, E139, E141, E143, E144, E146, E147 e mais 15 (CSV)
- **Objetivo de negócio:** O sistema impede afastamento em cima de férias, soma recaídas da mesma doença e zera férias perdidas por lei.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** afastamentos só tem travas de datas coerentes e dias não negativos: nada impede dois afastamentos no mesmo período nem afastamento sobre férias. O formulário avisa que a mesma doença em 60 dias soma para os 15 dias da empresa (AfastamentoForm.tsx:234), mas não faz a conta. A perda do direito a férias só considera mais de 32 faltas (trg_periodos_aquisitivos_recalc_dias); falta o afastamento do art. 133. validar_split_ferias soma dias de gozo e ignora abono e saldo. cid10 tem 6 códigos, e a edição apaga o CID (AfastamentosPage.tsx:486). A coluna updated_at de faltas nunca muda.
- **Escopo, fazer:**
  1. Migration: função e gatilho que recusam afastamento sobreposto a outro ativo ou a férias aprovadas/em gozo, com mensagem clara; antes, listar conflitos entre as 3 linhas atuais.
  2. Gatilho em afastamentos que marca perdeu_direito quando, no período aquisitivo, houver mais de 6 meses de benefício por doença/acidente ou mais de 30 dias de licença remunerada, com motivo_perda preenchido; reversível se o afastamento for corrigido.
  3. validar_split_ferias: recusar quando gozo mais abono passar de dias_direito.
  4. Gatilho updated_at em faltas, reaproveitando update_updated_at_column.
  5. Carga da tabela CID-10 oficial em migration própria, com origem e versão citadas.
  6. Front: exigir CID, número do atestado e CRM quando passar de 15 dias (schemas/afastamento.ts), manter o CID ao editar, somar os afastamentos do mesmo CID em 60 dias na divisão empresa/INSS e mostrar o total.
  7. Testes: .verify.sql com casos positivos e negativos; schema; useAfastamentosRecentes; e2e de registro, edição e exclusão.
- **Escopo, NÃO fazer:** Não gerar evento do eSocial aqui; não bloquear correção de afastamento encerrado além do que já existe; não cancelar férias automaticamente: só recusar e explicar.
- **Arquivos e objetos:** `public.afastamentos`; `public.periodos_aquisitivos`; `public.validar_split_ferias`; `public.faltas`; `public.cid10`; `src/schemas/afastamento.ts`; `src/components/afastamentos/AfastamentoForm.tsx`; `src/pages/AfastamentosPage.tsx`; e2e/authenticated/afastamentos.spec.ts (novo)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as migrations e a carga do CID-10
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] O .verify.sql recusa afastamento sobreposto, aceita o adjacente e marca perda de direito com 181 dias, tudo com ROLLBACK
  - [ ] O .verify.sql recusa 25 dias de gozo com 10 de abono no mesmo período de 30
  - [ ] SELECT count(*) FROM cid10 retorna mais de 10000
  - [ ] Editar um afastamento com CID mantém o mesmo cid_id (teste)
  - [ ] e2e de afastamentos passa no CI
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E142 na seção 7 → resolvido (E142)
- **Evidência a anexar:** Runs das migrations, saída do .verify.sql e contagem da cid10.
- **Rollback:** Migration que remove os gatilhos e restaura validar_split_ferias; a carga do CID pode ficar.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E143 — eSocial periódicos: S-1200 com todas as verbas, S-1210 com data real, fechamento e reabertura

- **Rastreio:** `esocial-fi-0256`, `esocial-fi-0257`, `esocial-fi-0371`, `esocial-fi-0398`, `esocial-fi-0477`, `esocial-fi-0595`, `esocial-fi-0596`, `esocial-fi-0623`, `esocial-fi-0721`, `testes-qua-1147`
- **Onda · ordem:** 6 · depois de E093, E125, E127, E135 · paralelizável com E137, E140, E142, E147, E148, E149, E151, E152 e mais 13 (CSV)
- **Objetivo de negócio:** A folha do mês vira um conjunto de eventos conferível com os holerites.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D02
- **Contexto mínimo:** O CNPJ já foi corrigido, mas gerarEventosPeriodo (src/services/esocialService.ts) manda só três verbas com códigos fixos 1000, 9201 e 9202, sem codLotacao, que o próprio validarS1200 exige: o evento nasce inválido. O S-1210 usa a data de hoje como data de pagamento. S-1298 e S-1299 têm validador, mas nada os cria e não estão em tiposEvento. As rubricas de cada item estão em folha_itens.detalhes.detalheEventos (calcular-folha/index.ts:772).
- **Escopo, fazer:**
  1. Montar detVerbas com todas as rubricas de detalheEventos, usando o código cadastrado; somar e comparar com total_proventos e total_descontos do item, recusando diferença.
  2. Incluir codLotacao, matrícula e categoria do colaborador; ordenar para gerar S-1010/S-1020 antes do S-1200.
  3. Usar folhas_pagamento.data_pagamento no S-1210 e não gerar se estiver vazia.
  4. Exigir folha fechada; validar com validarEvento antes de gravar e informar na tela quantos ficaram inválidos e por quê.
  5. Criar S-1299 quando a folha estiver fechada e todos os S-1200/S-1210 tiverem recibo; criar S-1298 ao reabrir competência já fechada no eSocial; incluir ambos no seletor e no painel da folha.
  6. Mover a geração para o servidor, em transação, com chave por colaborador e competência.
- **Escopo, NÃO fazer:** Não transmitir; não alterar valores da folha; não reabrir folha automaticamente; não gerar evento de competência anterior sem pedido explícito.
- **Arquivos e objetos:** `src/services/esocialService.ts`; `src/hooks/useESocial.ts`; `src/pages/ESocialPage.tsx`; `src/components/folha/FolhaESocialSync.tsx`; `supabase/functions/fechar-folha/index.ts`; `supabase/functions/reabrir-folha/index.ts`; `src/schemas/esocial/periodicosValidators.ts`
- **Checklist de conclusão:**
  - [ ] `grep -nE "codRubr: '(1000|9201|9202)'" src/services/esocialService.ts` retorna 0 linhas
  - [ ] Teste: evento gerado passa em validarS1200 com valid=true
  - [ ] Teste: soma das verbas é igual ao total do item, em centavos
  - [ ] Teste: S-1210 usa data_pagamento da folha; sem data, não é criado
  - [ ] Teste: segunda geração da mesma competência cria 0 eventos
  - [ ] Teste: S-1299 não é criado com S-1200 sem recibo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 10 IDs de E143 na seção 7 → resolvido (E143)
- **Evidência a anexar:** Testes e exemplo de uma competência de teste comparada aos holerites.
- **Rollback:** Reverter a PR; excluir só eventos pendentes gerados no teste.
- **Se travar:** Sem resposta à D02: Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E144 — Rescisão → S-2299 automático, prazo de 10 dias e guia de FGTS rescisório

- **Rastreio:** `esocial-fi-0221`, `esocial-fi-0268`, `esocial-fi-0269`, `esocial-fi-0600`, `rescisao-d-0065`, `rescisao-d-0119`, `rescisao-d-0252`, `rescisao-d-0260`, `esocial-fi-0266`
- **Onda · ordem:** 6 · depois de E034, E093, E127, E135 · paralelizável com E137, E140, E142, E146, E148, E149, E151, E152 e mais 13 (CSV)
- **Objetivo de negócio:** Evitar multa por atraso no desligamento e no recolhimento da multa de FGTS.
- **Tipo:** integração · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D02
- **Contexto mínimo:** O S-2299 hoje é um item manual do checklist (DesligamentoChecklist.tsx) e só nasce sozinho em justa causa por medida disciplinar; o montador do XML já está ligado. A função pagar_desligamento grava a multa em grrf (migration 20261210011000), mas nenhuma tela lê grrf (0 usos em src). A edge fgts-digital aceita tipo "rescisorio" e "complementar", porém a tela só envia "mensal". O prazo de 10 dias já é calculado em desligamentosDerivacoes.ts:90.
- **Escopo, fazer:**
  1. Ao concluir o cálculo, criar ou atualizar um rascunho S-2299 ligado ao desligamento, com motivo mapeado de tipos_desligamento.codigo_esocial, aviso, data projetada e verbas de verbas_rescisorias.
  2. Concentrar o mapa tipo → código do motivo em um único arquivo usado também por TIPO_LABELS.
  3. Marcar checklist_esocial só quando houver recibo registrado (etapa E093), não por clique.
  4. Criar no detalhe a ação "Registrar guia FGTS rescisório", que chama fgts-digital com tipo rescisorio, valor da multa mais FGTS da rescisão, e vínculo ao desligamento; permitir também complementar na tela de guias.
  5. Listar as guias de grrf no detalhe, com situação e registro do recolhimento.
  6. Mostrar os dois prazos (pagamento e S-2299) na faixa de atenção.
- **Escopo, NÃO fazer:** Não emitir guia oficial nem transmitir; não gerar código de barras; não criar S-2299 para desligamento cancelado; não alterar a RPC de pagamento.
- **Arquivos e objetos:** `src/services/rescisaoService.ts`; `src/components/desligamentos/DesligamentoChecklist.tsx`; `src/components/desligamentos/DesligamentoDetailSheet.tsx`; `src/components/desligamentos/desligamentosDerivacoes.ts`; `src/services/edgeFunctionsService.ts`; `supabase/functions/fgts-digital/index.ts`; `public.grrf`; `public.tipos_desligamento`
- **Checklist de conclusão:**
  - [ ] Teste: calcular uma rescisão cria 1 evento S-2299 pendente que passa em validarS2299; recalcular atualiza o mesmo
  - [ ] Teste: todos os tipos do enum têm código de motivo; tipo sem código bloqueia com aviso
  - [ ] Teste: a guia rescisória é enviada com tipo "rescisorio" e o valor da multa mais FGTS
  - [ ] Teste: checklist_esocial não pode ser marcado sem recibo
  - [ ] Teste: com 9 dias mostra "vence amanhã" e com 11 dias mostra atraso, para os dois prazos
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E144 na seção 7 → resolvido (E144)
- **Evidência a anexar:** Saída dos testes e prints do detalhe do desligamento.
- **Rollback:** Reverter a PR; remover rascunhos S-2299 pendentes criados no teste.
- **Se travar:** Sem resposta à D02: Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E145 — Guias: gravar a DARF, cancelar guia, guardar protocolo oficial e avisar o vencimento

- **Rastreio:** `esocial-fi-0020`, `esocial-fi-0215`, `esocial-fi-0222`, `esocial-fi-0224`, `esocial-fi-0240`, `esocial-fi-0459`, `esocial-fi-0460`, `esocial-fi-0618`, `esocial-fi-0672`, `esocial-fi-0695` e mais 5 (seção 7)
- **Onda · ordem:** 6 · depois de E065, E126, E135 · paralelizável com E137, E139, E146, E147, E149, E152, E154, E156 e mais 10 (CSV)
- **Objetivo de negócio:** O RH acompanha cada imposto do cálculo ao pagamento em um só lugar, sem esquecer prazo.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D14
- **Contexto mínimo:** gerar-guias calcula a DARF e a devolve em nao_persistidas porque não há tabela; a legada darfs nunca foi aplicada e está vetada (QA-067). A baixa manual marcarPaga não tem onError (ObrigacoesFiscaisPage.tsx, só existem onError nas linhas 210 e 268), então a falha some. O formulário não valida valor nem data. Não existe cancelar guia, protocolo oficial nem alerta: alertas-dp não cita guias.
- **Escopo, fazer:**
  1. Migration canônica com sidecar: tabela guias_darf (empresa, competência, código de receita, valor, vencimento, status com CHECK, pagamento, protocolo oficial), 4 policies com pode_gerir_rh e índice único por competência e código.
  2. Gravar a DARF em gerar-guias e listar na aba DARF com baixa, como as demais.
  3. Criar cancelamento com motivo e auditoria (status cancelada, sem apagar), liberando nova emissão; ajustar o índice e o filtro de duplicidade.
  4. Adicionar onError em marcarPaga e esquema Zod único para o formulário (tipo, valor maior que zero, vencimento), com os códigos de receita em uma constante.
  5. Permitir informar protocolo oficial e data de FGTS Digital e DCTFWeb (colunas da etapa E126); excluir simulação fiscal própria.
  6. Exportar CSV das guias por competência (GPS, FGTS, DARF).
  7. Incluir em alertas-dp os avisos de guia a vencer em 5 dias e vencida, usando os vencimentos gravados, e um resumo por mês na tela.
- **Escopo, NÃO fazer:** Não usar o nome darfs; não apagar guia; não calcular outros tributos (PIS, Cofins, CSLL, IRPJ); não emitir documento oficial.
- **Arquivos e objetos:** supabase/migrations/<nova>.sql e .verify.sql; `supabase/functions/gerar-guias/index.ts`; `supabase/functions/alertas-dp/index.ts`; `src/pages/ObrigacoesFiscaisPage.tsx`; `src/components/obrigacoes/DarfTab.tsx`; `src/components/obrigacoes/GuiasTable.tsx`; src/schemas/<esquema de guias novo>
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de criar a tabela em produção
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] to_regclass('public.guias_darf') não é nulo, com RLS ligada e 4 policies
  - [ ] Teste Deno: gerar TODAS grava 1 DARF e nao_persistidas volta vazio
  - [ ] Teste: erro na baixa mostra aviso ao usuário
  - [ ] Teste: cancelar guia permite gerar de novo a mesma competência; sem cancelar, bloqueia
  - [ ] Teste: guia com vencimento em 5 dias gera 1 alerta; guia paga não gera
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 15 IDs de E145 na seção 7 → resolvido (E145)
- **Evidência a anexar:** Run de apply/verify, testes e prints das abas.
- **Rollback:** Reverter o front e a edge; nova migration removendo guias_darf se estiver vazia.
- **Se travar:** Sem resposta à D14: Executar (A); nada é apagado, pois as tabelas de guia estão vazias. Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E146 — eSocial: formulário para criar, corrigir, retificar e excluir evento direto na tela

- **Rastreio:** `esocial-fi-0246`, `esocial-fi-0337`, `esocial-fi-0417`, `esocial-fi-0603`, `esocial-fi-0053`, `esocial-fi-0134`, `esocial-fi-0135`, `esocial-fi-0136`, `esocial-fi-0137`, `esocial-fi-0230` e mais 14 (seção 7)
- **Onda · ordem:** 6 · depois de E128, E135 · paralelizável com E136, E137, E138, E139, E140, E141, E142, E144 e mais 20 (CSV)
- **Objetivo de negócio:** O evento criado na tela deixa de nascer vazio e o RH corrige sem depender de programador.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O diálogo "Criar Evento" grava só o tipo (ESocialPage.tsx, handleCriar) e chama o serviço direto, sem aviso nem recarga da lista. Os componentes S-xxxx só exibem.
- **Escopo, fazer:**
  1. Criar um formulário guiado por definição de campos por tipo, com dados vindos do cadastro (S-1000 e S-1005 de empresas, demais do colaborador), para criar e editar evento pendente; usar mutação com aviso e recarga.
  2. Criar visualizadores para S-1000, S-1005, S-1010, S-1020, S-1280, S-1298, S-1299 e S-3000 com um componente genérico baseado na mesma definição.
  3. Ações "Retificar" (indicador 2 e recibo anterior) e "Excluir no eSocial" (S-3000) em evento com recibo.
  4. Filtros por tipo e competência; tirar S-2400 do seletor e apagar os 4 arquivos de reexportação de 2 linhas.
- **Escopo, NÃO fazer:** Não transmitir; não permitir editar evento com recibo (só retificar); não criar S-1202, S-1207, S-2190, S-1260 ou S-1270.
- **Arquivos e objetos:** `src/pages/ESocialPage.tsx`; `src/hooks/useESocial.ts`; `src/components/esocial/ESocialEventViewer.tsx`; src/components/esocial/S1200Remuneracao.tsx (e os outros 3 shims)
- **Checklist de conclusão:**
  - [ ] Teste: criar S-2206 pelo formulário grava dados preenchidos e a lista atualiza sem recarregar a página
  - [ ] Teste: excluir evento com recibo cria S-3000 com nrRecEvt igual ao recibo
  - [ ] Teste: filtro por tipo e competência reduz a lista
  - [ ] `npx vitest run src/components/__tests__ src/pages/__tests__` com 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 24 IDs de E146 na seção 7 → resolvido (E146)
- **Evidência a anexar:** Saída dos testes e prints do formulário, retificação e filtros.
- **Rollback:** Reverter a PR.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E147 — Desligamento: termo de rescisão completo, quitação, histórico e indicadores corretos

- **Rastreio:** `rescisao-d-0111`, `rescisao-d-0175`, `rescisao-d-0239`, `rescisao-d-0251`, `rescisao-d-0258`, `rescisao-d-0288`, `rescisao-d-0366`, `rescisao-d-0371`, `rescisao-d-0383`, `rescisao-d-0414` e mais 2 (seção 7)
- **Onda · ordem:** 6 · depois de E034, E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E145 e mais 20 (CSV) · externo: PRs de design abertas em Desligamentos
- **Objetivo de negócio:** O RH entrega ao colaborador documentos completos e enxerga quem aprovou cada etapa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** gerarPDFRescisao (src/utils/rescisaoPDF.ts:160) gera um termo genérico, sem os campos do modelo oficial, e "Termo de Homologação" aparece como disponível sem arquivo. O detalhe não mostra as linhas de homologacoes_rescisao. DesligamentoKPIs.tsx:13 não conta "pago" como concluído. desligamentoExcel.ts usa tipos que não existem no banco (com_justa_causa, acordo_mutuo, termino_contrato), então a planilha sai com texto cru. Há um caractere invisível (BOM) no início de DesligamentoDetailSheet.tsx.
- **Escopo, fazer:**
  1. Completar o termo de rescisão com os campos do modelo oficial (identificação, causa, código de afastamento, verbas com rubrica, descontos, líquido) e o número gravado em trct quando pago; confirmar o modelo vigente na fonte oficial.
  2. Gerar termo de quitação/homologação e permitir anexar o documento assinado em bucket privado.
  3. Mostrar no detalhe a linha do tempo das 4 conferências (quem, quando, parecer) e permitir escrever o parecer.
  4. Registrar assistência do sindicato (sindicato, data, ressalvas) no parecer estruturado da homologação; se exigir coluna nova, separar em PR com aprovação.
  5. Refazer DesligamentoKPIs com MetricCard, tendência de 30 dias (variacaoRecente) e "pago" como concluído, com testes.
  6. Usar TIPO_LABELS e STATUS_LABELS de desligamentosComum.ts na planilha; renomear o StatusBadge local para DesligamentoStatusBadge; remover o BOM.
- **Escopo, NÃO fazer:** Não criar as tabelas legadas recibos_rescisao ou rescisao_homologacoes; não assinar pelo colaborador; não mudar cálculo; coordenar com as PRs abertas #1884, #1885 e #1960 que tocam os mesmos arquivos.
- **Arquivos e objetos:** `src/utils/rescisaoPDF.ts`; `src/utils/desligamentoExcel.ts`; `src/components/desligamentos/DesligamentoKPIs.tsx`; `src/components/desligamentos/DesligamentoDetailSheet.tsx`; `src/components/desligamentos/DesligamentoStatusBadge.tsx`; `src/services/rescisaoService.ts`
- **Checklist de conclusão:**
  - [ ] Teste: planilha mostra rótulo para os 6 tipos do enum e para status pago
  - [ ] Teste: indicador de concluídos conta registro com status pago
  - [ ] Teste: o PDF contém causa, líquido e número do termo
  - [ ] Teste: detalhe lista as conferências gravadas com data e parecer
  - [ ] `head -c 3 src/components/desligamentos/DesligamentoDetailSheet.tsx | xxd -p` não retorna efbbbf
  - [ ] `grep -rn "function StatusBadge" src/components/desligamentos` retorna 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E147 na seção 7 → resolvido (E147)
- **Evidência a anexar:** PDFs de exemplo com dados fictícios, planilha e prints.
- **Rollback:** Reverter a PR.
- **Se travar:** Se a pendência externa (PRs de design abertas em Desligamentos) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E148 — Onboarding por kit: kit gravável, tarefas geradas do kit e entrega por pessoa

- **Rastreio:** `VA-18`, `admissao-o-0012`, `admissao-o-0144`, `admissao-o-0174`, `admissao-o-0177`, `admissao-o-0259`, `admissao-o-0276`, `admissao-o-0291`, `admissao-o-0350`, `admissao-o-0045` e mais 2 (seção 7)
- **Onda · ordem:** 6 · depois de E018, E135 · paralelizável com E136, E137, E141, E143, E144, E146, E147, E149 e mais 14 (CSV)
- **Objetivo de negócio:** Cada admissão nasce com as tarefas certas do cargo e o RH vê quem já recebeu crachá, notebook e uniforme.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A regra de onboarding_kits compara com uma empresa no login (get_auth_empresa_id) que nenhum dos 14 usuários tem: ninguém consegue ler nem criar kit, e a tabela está vazia. Toda admissão recebe as mesmas 3 tarefas fixas (fn_create_default_onboarding_tasks). A tela pode criar e excluir tarefa, mas não atribuir responsável, e o nome dele só aparece para a própria pessoa. onboarding_documentos_obrigatorios tem a mesma regra e nenhuma tela.
- **Escopo, fazer:**
  1. Trocar a regra das duas tabelas para vínculo real com a empresa e escrita de RH
  2. Ligar kit a cargo (kit padrão da empresa quando não houver) e admissão a kit
  3. Função do gatilho cria uma tarefa por item do kit (equipamento ou documento obrigatório); sem kit, mantém as 3 atuais
  4. Marcar item como entregue com data e quem entregou; GestaoKits mostra recebidos e pendentes
  5. Escolher o kit na nova admissão e editar título, prazo e responsável da tarefa
  6. RPC que devolve nome de usuários da mesma empresa para exibir o responsável
  7. Validar kit e tarefa com Zod e filtrar por empresa em concluirTarefa, atualizarKit e definirAtivoKit; ligar ativar/inativar kit
  8. Testes de GestaoKits e do service
- **Escopo, NÃO fazer:** Não ressuscitar o modelo antigo (onboarding_templates/onboarding_colaborador), não alterar tarefas já criadas (60).
- **Arquivos e objetos:** tabelas onboarding_kits, onboarding_documentos_obrigatorios, tarefas_onboarding, admissoes; função fn_create_default_onboarding_tasks; `src/services/onboardingJornadaService.ts`; src/components/admissoes/GestaoKits.tsx, KitOnboardingDialog.tsx, NovaAdmissaoDialog.tsx, OnboardingDetalheDialog.tsx; `src/pages/OnboardingPage.tsx`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar as novas regras de acesso, colunas e a troca do gatilho
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Usuário de RH cria kit pela tela e SELECT count(*) FROM onboarding_kits sobe 1
  - [ ] Usuário de outra empresa lê 0 kits
  - [ ] Admissão de teste com kit de 5 itens gera 5 tarefas; sem kit gera 3
  - [ ] Marcar entrega grava data e autor, e GestaoKits mostra 1 recebido
  - [ ] Nome do responsável aparece para outro usuário da mesma empresa
  - [ ] SELECT count(*) FROM tarefas_onboarding das admissões antigas não muda
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 12 IDs de E148 na seção 7 → resolvido (E148)
- **Evidência a anexar:** Saída do .verify.sql, do vitest e captura do kit de teste
- **Rollback:** Migration de reversão com a função e as regras anteriores; novas colunas ficam vazias
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E149 — Ficha do colaborador: corrigir dependente, anotação e histórico de contrato sem apagar e recadastrar

- **Rastreio:** `colaborado-0019`, `colaborado-0028`, `colaborado-0185`, `colaborado-0186`, `colaborado-0277`, `colaborado-0380`, `colaborado-0472`, `colaborado-0722`, `colaborado-0847`, `documentos-0249` e mais 5 (seção 7)
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 21 (CSV)
- **Objetivo de negócio:** O RH corrige um dado errado na hora, sem perder o registro nem errar IRRF e salário-família.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** DependentesTab.tsx só cria e exclui; useAtualizarDependente existe sem uso. AnotacoesTab e HistoricoContratosTab também não editam. Além disso, useHistoricoContratos.ts:21 cria sem empresa_id, e a regra do banco exige a empresa: a gravação falha sempre (0 linhas em produção). Em contas bancárias, criar uma segunda conta principal é barrado, mas editar uma secundária para principal não (atualizarContaBancaria em tabelasReferenciaService.ts), o que pode mandar salário para a conta errada.
- **Escopo, fazer:**
  1. Reaproveitar o diálogo de dependente para editar, com IRRF, salário-família e plano de saúde
  2. Edição de anotação e de histórico de contrato no mesmo padrão
  3. Enviar empresa_id na criação do histórico de contrato
  4. Na atualização de conta com principal = true, recusar se já houver outra principal do mesmo colaborador, ou trocar as duas com confirmação
  5. Remover a interface Dependente sem uso de src/types/entities.ts
  6. Testes: editar dependente, criar histórico com empresa, segunda conta principal recusada
- **Escopo, NÃO fazer:** Não criar página /dependentes geral, não mudar cálculo de IRRF, não criar índice no banco nesta etapa.
- **Arquivos e objetos:** `src/components/colaborador-detalhes/DependentesTab.tsx`; `src/components/colaborador-detalhes/AnotacoesTab.tsx`; `src/components/colaborador-detalhes/HistoricoContratosTab.tsx`; `src/hooks/useHistoricoContratos.ts`; `src/services/historicoContratoService.ts`; `src/services/tabelasReferenciaService.ts`; `src/types/entities.ts`
- **Checklist de conclusão:**
  - [ ] grep -rn "useAtualizarDependente" src/components retorna pelo menos 1 linha
  - [ ] Teste de edição de dependente chama atualizar 1 vez e não chama criar nem excluir
  - [ ] Teste de criação de histórico envia empresa_id preenchido
  - [ ] Teste de segunda conta principal na edição retorna a mensagem de recusa ou a troca confirmada
  - [ ] grep -n "interface Dependente" src/types/entities.ts retorna 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 15 IDs de E149 na seção 7 → resolvido (E149)
- **Evidência a anexar:** Saída do vitest e captura do diálogo de edição
- **Rollback:** Revert da PR
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E150 — Contrato e medida disciplinar em PDF de verdade, com o primeiro contrato rodado de ponta a ponta

- **Rastreio:** `colaborado-0551`, `colaborado-0556`, `documentos-0122`, `documentos-0123`, `documentos-0192`, `documentos-0235`, `documentos-0248`, `documentos-0280`, `documentos-0395`
- **Onda · ordem:** 6 · depois de E042, E135 · paralelizável com E137, E139, E140, E142, E146, E147, E148, E149 e mais 15 (CSV)
- **Objetivo de negócio:** O colaborador recebe um PDF imutável, e a empresa comprova que o fluxo inteiro funciona.
- **Tipo:** edge-function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** gerar-contrato-pdf/index.ts:176-180 e gerar-medida-disciplinar-pdf/index.ts:199-204 gravam página HTML com nome de PDF; o botão da tela pública diz "Ler contrato completo (PDF)". Nenhuma das duas tem teste próprio. O fluxo gerar → link → assinar → verificar nunca rodou: contratos_gerados, contrato_assinatura_tokens e medidas_disciplinares têm 0 linhas. gerar-holerite e o recibo da assinatura já existem por outros caminhos; não há edge gerar-recibo.
- **Escopo, fazer:**
  1. Criar gerador compartilhado com pdf-lib (já usado em gerar-pgr/index.ts:4) que desenha títulos, parágrafos e assinaturas do HTML dos modelos
  2. Gravar .pdf com contentType application/pdf e calcular o sha256 sobre o PDF
  3. Testes Deno das duas edges: sem login 401, sem perfil 403, sucesso começa com %PDF, hash confere
  4. Registrar em decisoes-e-gaps.md que o recibo sai do navegador (reciboAssinaturaPdf.ts) e não por edge própria
  5. Em admissão de teste: gerar contrato, criar link, abrir prévia, assinar, conferir em /verificar-contrato e apagar o dado de teste pelo caminho permitido
  6. Repetir com uma medida em rascunho, sem aplicar
- **Escopo, NÃO fazer:** Não usar pessoa real, não aplicar medida, não mexer no texto dos modelos; não remover HTML dos tipos aceitos no bucket (mudança de banco).
- **Arquivos e objetos:** `supabase/functions/gerar-contrato-pdf/index.ts`; `supabase/functions/gerar-medida-disciplinar-pdf/index.ts`; supabase/functions/_shared/ (gerador novo); `src/pages/AssinarContratoPage.tsx`; `src/pages/VerificarContratoPage.tsx`
- **Checklist de conclusão:**
  - [ ] deno test das 2 edges termina com 0 failed
  - [ ] Os primeiros 4 bytes do arquivo gravado são %PDF
  - [ ] sha256sum do arquivo baixado é igual a contratos_gerados.sha256
  - [ ] Contrato de teste passa por gerado, enviado e assinado (SELECT status)
  - [ ] /verificar-contrato/<hash> mostra válido para o hash real e inválido para hash inventado
  - [ ] grep -rn "text/html" nas 2 edges retorna 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E150 na seção 7 → resolvido (E150)
- **Evidência a anexar:** PDF de teste sem dado real, saída do deno test e SELECT dos status
- **Rollback:** Republicar a versão anterior das edges; arquivos já gerados continuam abrindo
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E151 — Tela de documentos: validade com alerta, correção dos dados e versões guardadas

- **Rastreio:** `documentos-0005`, `documentos-0022`, `documentos-0080`, `documentos-0081`, `documentos-0091`, `documentos-0092`, `documentos-0099`, `documentos-0340`, `documentos-0355`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E141, E143, E144, E146, E147, E149 e mais 14 (CSV)
- **Objetivo de negócio:** Documento vencido aparece antes de virar multa, e trocar o arquivo não apaga o anterior.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** documentos tem data_validade, observacoes e validado, mas DocumentosPage não mostra nem edita nenhum deles, e documentoService.ts só lista. A ficha do colaborador já calcula prazos (PrazosAlertasCard.tsx). DocumentoTimeline lê documentos_historico, onde nada escreve (0 linhas, nenhum gatilho), e cuja regra só mostra o que o próprio usuário fez. Se a consulta falha, a linha do tempo não avisa.
- **Escopo, fazer:**
  1. Coluna Validade com selo (vencido, vence em 30 dias) e filtro por situação
  2. Diálogo de detalhes para editar nome, tipo, colaborador, validade e observações e marcar como validado, só RH
  3. Service com vencendo, pendentes e marcar como validado
  4. Gatilho que grava em documentos_historico a cada troca de arquivo, com autor e número da versão, e regra de leitura por empresa
  5. Ação "Enviar nova versão" que preserva o arquivo anterior e permite abrir ou restaurar uma versão
  6. Linha do tempo com autor real e estado de erro
  7. Testes do schema de documento e das versões
- **Escopo, NÃO fazer:** Não criar classificação por IA, pastas em árvore nem apagar arquivos antigos.
- **Arquivos e objetos:** `src/pages/DocumentosPage.tsx`; `src/services/documentoService.ts`; `src/schemas/documento.ts`; `src/components/documents/DocumentoTimeline.tsx`; tabelas documentos e documentos_historico
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o gatilho e a regra de leitura do histórico
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] Trocar o arquivo de um documento de teste cria 1 linha em documentos_historico
  - [ ] A versão anterior abre por link assinado (HTTP 200)
  - [ ] RH de outra empresa lê 0 linhas do histórico
  - [ ] Documento com validade de ontem mostra o selo "Vencido" (teste)
  - [ ] Consulta de histórico em erro mostra mensagem de falha (teste)
  - [ ] npx vitest run documento termina com 0 failed
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E151 na seção 7 → resolvido (E151)
- **Evidência a anexar:** Saída do .verify.sql e do vitest, captura da tela com dado de teste
- **Rollback:** Migration de reversão remove o gatilho; revert do front; histórico gravado permanece
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E152 — CAT: anexar atestado e boletim, cadastrar testemunhas e escolher a situação geradora em lista

- **Rastreio:** `VA-29`, `sst-saude--0163`, `sst-saude--0173`, `sst-saude--0071`, `sst-saude--0094`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** A comunicação de acidente fica completa e com provas guardadas, o que protege a empresa em fiscalização ou processo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As tabelas sst_cat_anexos e sst_cat_testemunhas existem, com policy por empresa e 0 linhas, mas nenhum arquivo de src ou de edge as usa fora de catálogos gerados. AdminCatPage.tsx não tem seção para elas e "situação geradora" é texto livre (:39 e :376). A geração do S-2210 já existe na Central eSocial, só que a partir de sst_incidentes (src/utils/esocialEventosSST.ts, PR #1577), não da CAT; a tela da CAT continua sem protocolo nem documento para imprimir.
- **Escopo, fazer:**
  1. Criar um serviço de CAT (listar, anexar e remover arquivo; listar, criar, editar e excluir testemunha) sobre as duas tabelas, validando com validateTablePayload.
  2. Guardar os arquivos no bucket documentos em <empresa_id>/cat/<cat_id>/..., com os tipos aceitos pelo CHECK (atestado, bo, laudo, foto, outros); abrir por URL assinada; remover o arquivo se o INSERT falhar.
  3. Adicionar em AdminCatPage as seções Anexos e Testemunhas no detalhe, somente leitura depois da transmissão (regra podeEditarCat).
  4. Trocar o Textarea de situação geradora por seleção com a tabela do eSocial, mantendo visível o valor antigo em texto; ⚠ confirmar a tabela na versão vigente do leiaute.
  5. Gerar PDF da CAT com os dados da tela, testemunhas e lista de anexos (jsPDF já é usado no projeto).
  6. Teste que renderize AdminCatPage: lista, criação, anexo, testemunha e bloqueio depois do envio.
- **Escopo, NÃO fazer:** Não transmitir evento a partir desta tela e não mudar o S-2210: isso é da área eSocial. CPF de testemunha não entra em log nem em nome de arquivo.
- **Arquivos e objetos:** `src/pages/AdminCatPage.tsx`; `src/pages/adminCatEdicao.ts`; src/services/sst/catService.ts (novo); `public.sst_cat_anexos`; `public.sst_cat_testemunhas`; bucket documentos
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep -rn "sst_cat_anexos" src/services devolve ao menos 1 linha
  - [ ] grep -rn "sst_cat_testemunhas" src/services devolve ao menos 1 linha
  - [ ] Teste de AdminCatPage cobre anexo, testemunha e bloqueio pós-envio com 0 falhas
  - [ ] Na empresa E2E, após anexar 1 arquivo, SELECT count(*) FROM sst_cat_anexos da CAT de teste devolve 1
  - [ ] O PDF gerado contém o número da CAT e o nome da testemunha (asserção no teste)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-29, sst-saude--0071, sst-saude--0094, sst-saude--0163, sst-saude--0173 → resolvido (E152)
- **Evidência a anexar:** Resumo dos testes, contagem SQL e PDF de exemplo da empresa E2E.
- **Rollback:** git revert; as linhas criadas permanecem nas tabelas sem uso.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E153 — eSocial: gerar admissão completa, alterações, afastamento, estagiário e SST a partir dos cadastros

- **Rastreio:** `esocial-fi-0259`, `esocial-fi-0354`, `esocial-fi-0476`, `esocial-fi-0597`, `esocial-fi-0598`, `esocial-fi-0599`, `esocial-fi-0601`, `esocial-fi-0602`, `esocial-fi-0627`, `esocial-fi-0648` e mais 12 (seção 7)
- **Onda · ordem:** 6 · depois de E093, E125, E130, E135, E146, E152 · paralelizável com E136, E137, E139, E141, E143, E144, E147, E149 e mais 13 (CSV)
- **Objetivo de negócio:** O RH deixa de redigitar no eSocial o que já foi registrado no sistema e vê o prazo de cada envio.
- **Tipo:** integração · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D02
- **Contexto mínimo:** A função claim_admission_esocial_event cria o S-2200 com só 5 campos (migration 20260912204000). S-2206 só nasce de medida disciplinar; nada gera S-2205, S-2230, S-2300 ou S-2399. O botão de SST (commit c9c452ec) gera S-2210 de sst_incidentes e S-2220 de asos, mas a CAT real fica em sst_cat, que não recebe retorno, e S-2240 não tem origem ligada.
- **Escopo, fazer:**
  1. Completar o S-2200 com endereço, sexo, raça/cor, estado civil, instrução, categoria, CBO, salário, jornada e matrícula; listar o que falta antes de criar (altera função do banco: migration com sidecar).
  2. Criar rascunho de S-2230 ao aprovar ou encerrar afastamento, com motivo da tabela oficial e prazo calculado.
  3. Criar rascunho de S-2205 em alteração cadastral relevante e de S-2206 em mudança de cargo, salário ou jornada, sem duplicar no mesmo dia.
  4. Criar S-2300 e S-2399 a partir de dados_estagiario.
  5. Gerar S-2210 a partir de sst_cat, devolvendo status e recibo à CAT, e parar de usar sst_incidentes para isso; gerar S-2240 a partir da exposição a riscos.
  6. Alinhar os nomes de campo dos rascunhos aos validadores e mostrar pendências com prazo no cartão já existente.
- **Escopo, NÃO fazer:** Não transmitir; não gerar retroativo em massa; não duplicar o S-2299 (etapa E144); não alterar regras de aprovação de afastamento ou CAT.
- **Arquivos e objetos:** `public.claim_admission_esocial_event`; `src/utils/esocialEventosSST.ts`; `src/hooks/useESocialPendencias.ts`; `src/components/esocial/ESocialPendenciasCard.tsx`; `public.sst_cat`; `public.afastamentos`; `public.dados_estagiario`; supabase/migrations/<nova>.sql e .verify.sql
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar funções e gatilhos em produção
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] Teste: S-2200 criado de admissão completa passa no validador; incompleta lista os campos
  - [ ] Banco de teste: aprovar afastamento cria 1 rascunho S-2230; repetir não cria outro
  - [ ] Banco de teste: mudar salário cria S-2206; mudar telefone não cria
  - [ ] Teste: S-2210 lê sst_cat e o recibo registrado volta para protocolo_esocial da CAT
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 22 IDs de E153 na seção 7 → resolvido (E153)
- **Evidência a anexar:** Log do banco de teste por evento e prints das pendências.
- **Rollback:** Nova migration removendo gatilhos e restaurando a função anterior; revert do front.
- **Se travar:** Sem resposta à D02: Seguir com (A): os itens de transmissão ficam adiados e a etapa E093 cria o registro manual do recibo. Serviço externo sem credencial ou fora do ar: registrar a resposta, marcar ⛔ e não simular sucesso.

#### E154 — Ficha de EPI em PDF assinado e entrega de EPI ligada à ficha do colaborador

- **Rastreio:** `sst-saude--0176`, `sst-saude--0073`, `sst-saude--0075`, `sst-saude--0014`, `sst-saude--0011`, `sst-saude--0017`, `sst-saude--0052`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 21 (CSV)
- **Objetivo de negócio:** A empresa consegue provar, com um documento por pessoa, que entregou EPI válido e que a pessoa assinou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Existem dois caminhos que não se falam: /epis grava epis_entregas (8 linhas; EPIsPage.tsx:160) e /admin/sst/epis grava epis_fichas, epis_fichas_itens e a assinatura com hash (AdminEpisFichasPage.tsx:150 a :226). Hoje há 1 ficha, 0 itens e 0 assinaturas. Nenhuma das telas gera PDF. A tabela epis tem duas colunas para a mesma validade do CA (validade_ca e ca_validade), herança do plano de uma tabela "cas" que nunca foi criada. Não há schema nem lista de categorias de EPI.
- **Escopo, fazer:**
  1. Gerar o PDF da ficha (empresa, colaborador, itens com CA, validade e quantidade, assinatura, data e hash) na AdminEpisFichasPage, disponível só com status assinada.
  2. Ao registrar entrega em /epis, oferecer "gerar ficha para assinatura", que cria a ficha com o item correspondente e grava em epis_fichas.metadata o id da entrega; mostrar em /epis se a entrega já tem ficha assinada.
  3. Escolher uma coluna de validade do CA para leitura e escrita (a usada pela tela, com reserva na outra) e alertar CA vencido antes de entregar.
  4. Criar schema Zod de EPI e de entrega e a lista de categorias, usados pelos formulários de /epis.
  5. Testes de EPIsPage (cadastro, CA vencido, entrega que gera ficha) e de AdminEpisFichasPage (criar, assinar, PDF).
- **Escopo, NÃO fazer:** Não criar tabela de CA nem consultar o Ministério do Trabalho. Não remover coluna do banco. Não editar entrega já assinada (gatilho impedir_alteracao_epi_entrega_assinada).
- **Arquivos e objetos:** `src/pages/AdminEpisFichasPage.tsx`; `src/pages/EPIsPage.tsx`; `src/services/episService.ts`; `src/components/sst/SignaturePad.tsx`; `public.epis_fichas`; `public.epis_entregas`
- **Checklist de conclusão:**
  - [ ] Teste prova que o PDF da ficha assinada contém CA, quantidade e hash
  - [ ] Teste prova que entrega com CA vencido é recusada ou exige confirmação explícita
  - [ ] Teste prova que a entrega gera 1 ficha e 1 item
  - [ ] npx vitest run src/pages/__tests__/EPIsPage.test.tsx src/pages/__tests__/AdminEpisFichasPage.test.tsx termina com 0 falhas
  - [ ] Na empresa E2E, uma ficha assinada tem 1 linha em epis_fichas_assinaturas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 7 IDs de E154 na seção 7 → resolvido (E154)
- **Evidência a anexar:** Resumo dos testes e PDF de exemplo da empresa E2E.
- **Rollback:** git revert; fichas criadas continuam válidas.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E155 — PGR e LTCAT com nível de risco, plano de ação e declarações reais, sem texto fixo

- **Rastreio:** `sst-saude--0182`, `sst-saude--0034`, `sst-saude--0035`, `sst-saude--0174`, `sst-saude--0036`, `sst-saude--0029`, `sst-saude--0057`, `sst-saude--0068`, `sst-saude--0069`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E137, E139, E146, E147, E149, E152, E154, E156 e mais 10 (CSV)
- **Objetivo de negócio:** Os documentos de segurança que a empresa emite passam a conter o que a norma pede, em vez de um parágrafo igual para todos.
- **Tipo:** edge-function · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O cadastro de riscos já funciona (SSTRiscosTab, etapa QA-160) e alimenta o PGR. Mas gerar-pgr/index.ts:263 escreve o plano de ação como texto fixo, sem responsável nem prazo, e sst_riscos_ambientais não tem probabilidade, severidade nem medida de controle; a matriz que aparece na aba Programas é só ilustrativa. No LTCAT, GerarLtcatOsButton.tsx:199 grava sempre "aposentadoria especial: não aplicável", uma afirmação que ninguém fez. sst_exposicao_riscos (1 linha) só é lida. As duas edges não têm teste próprio, e gerar-pgr valida empresa_id apenas como texto (:60).
- **Escopo, fazer:**
  1. Migration canônica com .verify.sql: em sst_riscos_ambientais, colunas opcionais probabilidade e severidade (1 a 5), medidas de controle e GHE/setor; e tabela sst_plano_acao (risco, o quê, responsável, prazo, situação, empresa_id) com RLS por empresa no molde de sst_riscos_ambientais.
  2. Na aba Riscos, editar esses campos, mostrar o nível calculado e manter as ações do risco.
  3. gerar-pgr: ler níveis e plano de ação e montar as seções; sem ação cadastrada, escrever "sem ação cadastrada" e avisar na tela antes de emitir; validar empresa_id com UUID.
  4. LTCAT: pedir a conclusão sobre aposentadoria especial ao responsável (aplicável, não aplicável ou não avaliado), sem valor padrão, e levar medições e agentes dos riscos.
  5. Na aba Riscos, permitir vincular colaborador ao agente (sst_exposicao_riscos), base do S-2240, com policy de escrita na mesma migration.
  6. Extrair a montagem dos documentos para módulo puro e cobrir as duas edges com testes Deno: sem sessão, papel errado, empresa inválida, sucesso e versão anterior arquivada.
- **Escopo, NÃO fazer:** Não prometer validade jurídica nem assinatura ICP-Brasil. Não alterar PGR ou LTCAT já emitidos. Não enviar S-2240 aqui. O destino de sst_regimento_interno (3 linhas de tabela de infrações) fica como está.
- **Arquivos e objetos:** `supabase/functions/gerar-pgr/index.ts`; `supabase/functions/gerar-ltcat-os/index.ts`; `src/components/sst/SSTRiscosTab.tsx`; `src/components/sst/GerarLtcatOsButton.tsx`; `src/hooks/useSstRiscos.ts`; supabase/migrations/<timestamp>_sst_nivel_risco_plano_acao.sql + .verify.sql (novos); `public.sst_riscos_ambientais`; `public.sst_exposicao_riscos`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar a migration de nível de risco e plano de ação
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] SELECT relrowsecurity FROM pg_class WHERE relname='sst_plano_acao' devolve true
  - [ ] deno test nas pastas gerar-pgr e gerar-ltcat-os termina com 0 falhas
  - [ ] POST em gerar-pgr com empresa_id inválido devolve 400
  - [ ] Teste prova que o PGR contém responsável e prazo de uma ação cadastrada
  - [ ] grep -n "aplicavel: false" src/components/sst/GerarLtcatOsButton.tsx devolve 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso; canonical-edge-functions.yml em sucesso e versão nova no ar; Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 9 IDs de E155 na seção 7 → resolvido (E155)
- **Evidência a anexar:** Run das migrations e do deploy das edges, saída dos testes e PDF de PGR da empresa E2E.
- **Rollback:** Reverter o front e republicar as edges anteriores; colunas novas são opcionais e podem ficar.
- **Se travar:** Versão nova com erro no ar: republicar a anterior pela esteira, colar o log e marcar ⛔.

#### E156 — Treinamentos: editar treinamento e trilha, excluir turma, respeitar permissão e mostrar avanço na trilha

- **Rastreio:** `treinament-0112`, `treinament-0177`, `treinament-0061`, `treinament-0057`, `treinament-0384`, `treinament-0028`, `treinament-0027`, `treinament-0467`, `treinament-0460`, `treinament-0033` e mais 11 (seção 7)
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** O RH corrige um cadastro sem apagar e refazer, e cada pessoa vê quanto falta na sua trilha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Editar curso e editar turma já funcionam (PR #1018). Continuam faltando: editar treinamento (treinamentosService em TreinamentosPage.tsx:97 só tem listar, criar e excluir; TreinamentoAcoes.tsx diz que Editar não existe), editar trilha (catalogoCursoService.ts não tem atualizarTrilha) e excluir turma. TreinamentosPage.tsx:226 libera criar turma para todos com podeCriarTurma = true, embora usePermissions já exista na main. A trilha declara que não registra etapa concluída (TrilhaDetalheDialog.tsx:153) e o filtro Categoria fica desligado (TrilhasFiltros.tsx:129), mas os dois dados podem ser deduzidos: cada etapa é um curso, e inscricoes_cursos guarda a conclusão.
- **Escopo, fazer:**
  1. Mover o CRUD de treinamentos para um serviço com atualizar filtrado por empresa_id e ligar o Editar no menu da linha, reaproveitando o formulário.
  2. Criar atualizarTrilha e excluirInstancia em catalogoCursoService e ligá-los em TrilhaCard/TrilhaDetalheDialog e TurmaDetalheDialog, com confirmação; recusar a exclusão de turma em curso ou concluída.
  3. Em criarInstancia e atualizarInstancia, ler antes o curso da empresa ativa e recusar curso de outra empresa, para não gravar turma sem empresa.
  4. Trocar podeCriarTurma por usePermissions (recurso e ação ⚠ confirmar na tabela permissions) e aplicar às demais ações de escrita da página.
  5. Calcular etapas concluídas da trilha por colaborador cruzando trilhas_cursos com inscricoes_cursos concluídas; mostrar "X de Y" e remover o aviso.
  6. Ligar o filtro Categoria pelas categorias dos cursos da trilha.
  7. Em getCertificado, exigir empresaId e filtrar por ele.
  8. Criar src/pages/__tests__/TreinamentosPage.test.tsx: listar, editar treinamento e trilha, sem permissão, certificado sem arquivo (baixa PDF) e com arquivo http (nova aba), vincular e desvincular curso.
- **Escopo, NÃO fazer:** Não criar tabela de progresso nem coluna de categoria. Não apagar inscrição: cancelar por status já atende. Não tipar de novo o que já compila só por estética.
- **Arquivos e objetos:** `src/pages/TreinamentosPage.tsx`; `src/services/catalogoCursoService.ts`; `src/components/treinamentos/TreinamentoAcoes.tsx`; `src/components/treinamentos/TrilhaDetalheDialog.tsx`; `src/components/treinamentos/TrilhasFiltros.tsx`; `src/components/treinamentos/TrilhaCard.tsx`; `src/components/treinamentos/TurmaDetalheDialog.tsx`; `src/hooks/usePermissions.ts`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep -n "podeCriarTurma = true" src/pages/TreinamentosPage.tsx devolve 0 linhas
  - [ ] grep -c "atualizarTrilha" src/services/catalogoCursoService.ts devolve 1 ou mais
  - [ ] npx vitest run src/pages/__tests__/TreinamentosPage.test.tsx src/services/__tests__/catalogoCursoService.test.ts src/components/treinamentos termina com 0 falhas
  - [ ] Teste com 2 de 3 cursos concluídos mostra "2 de 3" na trilha
  - [ ] Na empresa E2E, turma criada pela tela aparece em SELECT id, empresa_id FROM treinamento_instancias com empresa_id preenchido
  - [ ] Na empresa E2E, marcar inscrição como concluída cria 1 linha em treinamento_certificados
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 21 IDs de E156 na seção 7 → resolvido (E156)
- **Evidência a anexar:** Resumo dos testes e as duas consultas SQL na empresa E2E.
- **Rollback:** git revert; sem mudança de esquema.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E157 — Pós-curso: colaborador avalia o treinamento e o RH vê reciclagem de NR a vencer

- **Rastreio:** `treinament-0109`, `treinament-0135`, `treinament-0136`, `treinament-0062`, `sst-saude--0044`
- **Onda · ordem:** 6 · depois de E135, E156 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** O RH sabe quais treinamentos obrigatórios estão vencendo por pessoa e se os cursos valeram a pena.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** catalogoCursoService.registrarFeedback (:237) existe e só é chamado em teste; a tabela treinamento_feedback está pronta, com notas de 1 a 5 e policy por empresa, e tem 0 linhas. Há uma segunda tabela quase igual, treinamento_feedbacks, com 0 linhas e nenhum uso. Os cursos têm nr_relacionada e obrigatorio, e os certificados têm data_validade, que certificadosDerivacoes.ts já classifica; mas não existe visão por NR nem lista de quem precisa reciclar.
- **Escopo, fazer:**
  1. Na inscrição concluída, oferecer "Avaliar curso" (satisfação, aplicabilidade, comentário) ao próprio colaborador no Portal e ao RH em Inscrições, chamando registrarFeedback; impedir segunda avaliação da mesma inscrição.
  2. Mostrar média e comentários no detalhe do curso, sem identificar quem escreveu para quem não é RH.
  3. Criar em Treinamentos o painel "Reciclagem de NR": para cada curso obrigatório com NR, colaboradores ativos sem certificado, vencidos e a vencer em 60 dias, com o botão Inscrever.
  4. No cadastro do curso, tornar a NR uma lista padronizada (NR-6, NR-10, NR-35 etc.), aceitando o texto já gravado.
  5. Registrar em docs que treinamento_feedbacks é duplicada e não deve ser usada; a remoção fica para a área de banco.
  6. Testes do formulário, da trava de duplicidade e das quatro situações de NR.
- **Escopo, NÃO fazer:** Não criar matriz cargo x NR em tabela nova: sem ela, a regra é "curso obrigatório vale para todos os ativos", dita na tela. Não enviar e-mail automático.
- **Arquivos e objetos:** `src/services/catalogoCursoService.ts`; `src/pages/TreinamentosPage.tsx`; `src/components/treinamentos/InscricoesPainel.tsx`; `src/components/treinamentos/certificadosDerivacoes.ts`; `src/pages/PortalPage.tsx`; `public.treinamento_feedback`
- **Checklist de conclusão:**
  - [ ] grep -rln "registrarFeedback" src --include=*.tsx devolve ao menos 1 arquivo de tela
  - [ ] Teste prova que a segunda avaliação da mesma inscrição é recusada
  - [ ] Teste do painel de NR cobre sem certificado, vencido, a vencer e válido
  - [ ] npx vitest run src/components/treinamentos src/services/__tests__/catalogoCursoService.test.ts termina com 0 falhas
  - [ ] Na empresa E2E, SELECT count(*) FROM treinamento_feedback da inscrição avaliada devolve 1
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: sst-saude--0044, treinament-0062, treinament-0109, treinament-0135, treinament-0136 → resolvido (E157)
- **Evidência a anexar:** Resumo dos testes, contagem SQL e captura do painel de NR.
- **Rollback:** git revert; as avaliações gravadas permanecem.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E158 — Desempenho: editar ciclo, meta e PDI sem precisar excluir e recriar

- **Rastreio:** `avaliacao--0001`, `avaliacao--0003`, `avaliacao--0083`, `avaliacao--0022`, `avaliacao--0066`, `edge-funct-0133`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** Um erro de data ou de texto é corrigido na hora, sem perder o histórico ligado ao ciclo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** src/services/avaliacaoService.ts cria e exclui ciclos, metas, PDIs e competências, mas só tem atualização para feedback e para o percentual do PDI (atualizarProgressoPDI, :145). Um ciclo com data errada não pode ser corrigido e, tendo dependências, nem excluído (gatilho bloquear_exclusao_ciclo_com_dependencias). Metas também não têm como registrar avanço. Hoje há 5 ciclos, 0 metas e 0 PDIs. A página AvaliacaoPage não tem teste sem o modo de demonstração, nem há prova automática de que o ciclo persiste.
- **Escopo, fazer:**
  1. Criar atualizarCiclo, atualizarMeta, atualizarPDI e atualizarCompetencia no serviço, com empresa_id obrigatório, validateTablePayload e a mesma trava de permissão da criação.
  2. Fazer NovoCicloDialog, NovaMetaDialog e NovoPdiDialog aceitarem um registro inicial e virarem também edição; ligar "Editar" em TodosCiclosTable, MetaCard, PdiCard e CompetenciasTab.
  3. Em metas, permitir informar valor_atual e progresso; no ciclo, respeitar as passagens de status que o gatilho ciclos_status_transition aceita e mostrar a recusa em português.
  4. Criar teste de AvaliacaoPage com serviço simulado, sem VITE_DESEMPENHO_MOCK: criar, editar e finalizar.
  5. Criar um spec E2E que cria ciclo na empresa E2E, recarrega, edita, tenta excluir com meta vinculada (recusa), exclui a meta e o ciclo ao final.
- **Escopo, NÃO fazer:** Não editar ciclo concluído, a não ser descrição. Não criar histórico de metas nem fases do ciclo no banco (ver D48). Não alterar a aparência protegida de docs/protegido.
- **Arquivos e objetos:** `src/services/avaliacaoService.ts`; `src/pages/AvaliacaoPage.tsx`; `src/components/avaliacao/NovoCicloDialog.tsx`; `src/components/avaliacao/NovaMetaDialog.tsx`; `src/components/avaliacao/NovoPdiDialog.tsx`; `src/components/avaliacao/CompetenciasTab.tsx`; `src/components/avaliacao/TodosCiclosTable.tsx`; e2e/authenticated/desempenho-ciclos.spec.ts (novo)
- **Checklist de conclusão:**
  - [ ] grep -cE "async atualizar(Ciclo|Meta|PDI|Competencia)" src/services/avaliacaoService.ts devolve 4
  - [ ] npx vitest run src/services/__tests__/avaliacaoService.test.ts src/pages/__tests__/AvaliacaoPage.test.tsx termina com 0 falhas
  - [ ] Teste prova que atualizar sem empresaId é recusado
  - [ ] O spec novo aparece como passed, e não skipped, no relatório do e2e.yml
  - [ ] npm run verificar:layout termina com código 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: avaliacao--0001, avaliacao--0003, avaliacao--0022, avaliacao--0066, avaliacao--0083, edge-funct-0133 → resolvido (E158)
- **Evidência a anexar:** Resumo dos testes e link do relatório Playwright.
- **Rollback:** git revert.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E159 — Nine-Box na tela: reabrir com motivo, comparar com o ciclo anterior e fixar a regra de quem decide

- **Rastreio:** `avaliacao--0174`, `avaliacao--0093`, `avaliacao--0096`, `avaliacao--0099`, `avaliacao--0215`, `avaliacao--0141`, `avaliacao--0214`, `avaliacao--0124`, `avaliacao--0394`, `avaliacao--0042` e mais 14 (seção 7)
- **Onda · ordem:** 6 · depois de E074, E133, E135 · paralelizável com E136, E137, E138, E139, E140, E141, E142, E143 e mais 21 (CSV)
- **Objetivo de negócio:** O RH consegue corrigir uma avaliação concluída e enxergar a evolução das pessoas, com uma única regra de aprovação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D26
- **Contexto mínimo:** O servidor já aceita reabrir, mas a tela esconde a ação (FeedbackAcoesRodape.tsx:614). O comparativo com o ciclo anterior fica sempre "Sem histórico", porque a página só busca o ciclo escolhido (AvaliacaoPage.tsx:884 a :892). A chave que evita gravação repetida na edição usa só o id (:577), então a segunda edição com outro texto pode dar conflito. O botão "Validar potencial" aparece sempre desligado (aprovacaoGestor.ts:605), porque o código decidiu que a aprovação do gestor é final, enquanto documentos e funções auxiliares contam outra regra. Duplicatas suspeitas são detectadas (registrosSinalizados) e nunca mostradas. As funções do fluxo não estão em types.ts.
- **Escopo, fazer:**
  1. Mostrar "Reabrir" para quem o servidor autoriza, com justificativa obrigatória; ações indisponíveis aparecem desligadas com o motivo.
  2. Buscar consolidações e aprovações do ciclo anterior da mesma empresa e passá-las ao NineBoxTab.
  3. Incluir um resumo do conteúdo editado na chave de idempotência da edição.
  4. Em FeedbacksTab.tsx (:218, :558), guardar só o id do detalhe e derivar o item da lista atual.
  5. Usar DialogoDevolucao no rodapé, no lugar da cópia (FeedbackAcoesRodape.tsx:835 em diante).
  6. Mostrar no detalhe do ponto o aviso de possível duplicata e o motivo.
  7. Aplicar a decisão D26: na recomendada, remover o botão e o passo de validação do RH, validacaoAplicavel e seus testes; declarar que só status concluido entra no cálculo (nulo ou legado fica fora) e alinhar STATUS_QUE_NAO_CONSOLIDAM a pendente e cancelado; decisão só vale com gestor vinculado.
  8. Regenerar types.ts e tirar os casts any das funções listar_historico_feedback, enviar_avaliacao_ao_gestor e pode_aprovar_colaborador.
  9. Testes de useHistoricoFeedback e E2E de devolver com justificativa e reenviar.
- **Escopo, NÃO fazer:** Não apagar a tabela nem a função de validação de potencial (2 linhas de histórico). Não recalcular pontos já aprovados. Não alterar a aparência protegida além do necessário.
- **Arquivos e objetos:** `src/components/avaliacao/FeedbackAcoesRodape.tsx`; `src/pages/AvaliacaoPage.tsx`; `src/components/avaliacao/FeedbacksTab.tsx`; `src/components/avaliacao/NineBoxTab.tsx`; `src/components/avaliacao/aprovacaoGestor.ts`; `src/components/avaliacao/motorAvaliacao360.ts`; `src/components/avaliacao/nineBoxConsolidacao.ts`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] grep -n "acao !== 'reabrir'" src/components/avaliacao/FeedbackAcoesRodape.tsx devolve 0 linhas
  - [ ] Teste prova que duas edições com textos diferentes geram chaves diferentes
  - [ ] Teste do NineBoxTab com dado do ciclo anterior mostra a variação
  - [ ] grep -rn "validacaoAplicavel" src devolve 0 linhas (se a decisão for a A)
  - [ ] grep -c "enviar_avaliacao_ao_gestor" src/integrations/supabase/types.ts devolve 1 ou mais
  - [ ] npx vitest run src/components/__tests__ src/components/avaliacao termina com 0 falhas
  - [ ] ninebox-aprovacao.spec.ts, com devolver e reenviar, passa no e2e.yml
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 24 IDs de E159 na seção 7 → resolvido (E159)
- **Evidência a anexar:** Resumo dos testes, link do E2E e captura do comparativo.
- **Rollback:** git revert.
- **Se travar:** Sem resposta à D26: Seguir a (A); a função de validação continua guardada no banco, então voltar atrás é possível. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E160 — Recrutamento: guardar o currículo no sistema com prazo de descarte e restringir o e-mail do candidato

- **Rastreio:** `VA-62`, `recrutamen-0036`, `recrutamen-0094`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** O currículo deixa de circular por fora, sem controle, e os dados do candidato seguem a LGPD.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D27
- **Contexto mínimo:** O bucket recrutamento-curriculos (10 MB, PDF, imagem e Word) e a tabela curriculos_arquivos estão prontos e com acesso por empresa, mas nenhuma tela os usa: 0 linhas para 16 candidatos. No quadro do funil, o botão de contato abre o e-mail completo para qualquer papel (RecrutamentoPage.tsx:720 a :728), com um comentário dizendo que isso aguarda decisão do dono; no detalhe do candidato, o mesmo dado já é mascarado por usePiiMask.
- **Escopo, fazer:**
  1. Criar no recrutamentoService: enviar currículo (arquivo em <empresa_id>/<candidato_id>/..., depois a linha em curriculos_arquivos, removendo o arquivo se a linha falhar), listar, abrir por URL assinada e excluir.
  2. Adicionar o currículo em CandidatoFormDialog (cadastro e edição) e em CandidatoDetalhesDialog (ver, trocar, excluir), só para quem gere RH.
  3. Ao excluir candidato, remover antes os arquivos do bucket: a linha some em cascata, o arquivo não.
  4. Criar em Candidatos o filtro "currículos vencidos", com o prazo da decisão D27 contado do encerramento da candidatura, e o descarte em lote com confirmação; incluir a categoria em lgpd_politicas_retencao fica para a área de segurança.
  5. Registrar o acesso ao currículo com registrarAcessoPII, como já é feito no certificado de treinamento.
  6. No funil, mostrar o contato por e-mail só quando pii.canViewPii for verdadeiro.
  7. Testes de envio, falha no meio, exclusão, vencidos e papel sem permissão.
- **Escopo, NÃO fazer:** Não ler o conteúdo do currículo nem usar IA. Não criar página pública de candidatura. Não descartar nada automaticamente.
- **Arquivos e objetos:** `src/services/recrutamentoService.ts`; `src/components/recrutamento/CandidatoFormDialog.tsx`; `src/components/recrutamento/CandidatoDetalhesDialog.tsx`; `src/pages/RecrutamentoPage.tsx`; `src/hooks/usePiiMask.ts`; `public.curriculos_arquivos`; bucket recrutamento-curriculos
- **Checklist de conclusão:**
  - [ ] grep -rln "curriculos_arquivos" src/services devolve 1 arquivo
  - [ ] Teste prova que falha no INSERT remove o arquivo enviado
  - [ ] Teste prova que papel sem acesso a dado pessoal não recebe o botão de e-mail
  - [ ] npx vitest run src/components/recrutamento src/services/__tests__/recrutamentoService.test.ts src/pages/__tests__ termina com 0 falhas
  - [ ] Na empresa E2E, após 1 envio, SELECT count(*) FROM curriculos_arquivos devolve 1 e a exclusão leva a 0, sem objeto restante no bucket
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-62, recrutamen-0036, recrutamen-0094 → resolvido (E160)
- **Evidência a anexar:** Resumo dos testes e as contagens SQL e do bucket.
- **Rollback:** git revert; arquivos enviados continuam no bucket privado.
- **Se travar:** Sem resposta à D27: Usar 12 meses como filtro; nada é apagado sem alguém do RH confirmar. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E161 — Recrutamento: agenda de entrevistas com remarcar, cancelar e registrar parecer

- **Rastreio:** `VA-63`, `recrutamen-0035`
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 20 (CSV)
- **Objetivo de negócio:** O RH vê as entrevistas da semana em um só lugar e não perde o parecer de quem entrevistou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Já é possível registrar uma entrevista no histórico do candidato (RegistrarEventoHistorico.tsx, PR #1032), que grava em recrutamento_entrevistas (2 linhas). Mas não há visão de agenda nem como remarcar, cancelar ou dar nota depois. Ao lado existem três tabelas para o mesmo assunto, todas com 0 linhas e sem uso: recrutamento_agendamentos, vaga_entrevistas e triagem_notas. As permissões de recrutamento_agendamentos já foram corrigidas (4 regras por empresa).
- **Escopo, fazer:**
  1. Adotar recrutamento_entrevistas como fonte única: tem tipo e status com valores travados, nota de 1 a 5, local ou link, entrevistador e empresa preenchida por gatilho.
  2. Adicionar no serviço: listar entrevistas por período com candidato e vaga, remarcar (status reagendada e nova data), cancelar e concluir com nota e parecer.
  3. Criar a aba Agenda em RecrutamentoPage: próximas, atrasadas sem parecer e concluídas, com filtro por vaga e entrevistador; em cada linha, remarcar, cancelar e registrar parecer.
  4. No detalhe do candidato, permitir as mesmas ações na linha do tempo e registrar a nota de triagem como anotação com nota da candidatura (nota_geral), sem usar triagem_notas.
  5. Impedir dois compromissos do mesmo entrevistador no mesmo horário, com aviso que pode ser confirmado.
  6. Documentar em docs que as três tabelas vazias não devem ser usadas e passar a remoção à área de banco.
  7. Testes de serviço e da aba.
- **Escopo, NÃO fazer:** Não criar funil configurável por vaga (vaga_etapas), que fica adiado em D48. Não integrar com Google Agenda nem enviar convite. Não gravar em recrutamento_agendamentos.
- **Arquivos e objetos:** `src/services/recrutamentoService.ts`; `src/pages/RecrutamentoPage.tsx`; `src/components/recrutamento/CandidatoTimeline.tsx`; `src/components/recrutamento/RegistrarEventoHistorico.tsx`; src/components/recrutamento/AgendaEntrevistas.tsx (novo); `public.recrutamento_entrevistas`
- **Checklist de conclusão:**
  - [ ] npx vitest run src/components/recrutamento src/services/__tests__/recrutamentoService.test.ts termina com 0 falhas
  - [ ] Teste prova remarcar, cancelar e concluir com nota de 1 a 5
  - [ ] Teste prova o aviso de conflito de horário do mesmo entrevistador
  - [ ] grep -rnE "recrutamento_agendamentos|vaga_entrevistas|triagem_notas" src/services src/components devolve 0 linhas
  - [ ] Na empresa E2E, entrevista remarcada aparece com status reagendada em SELECT status FROM recrutamento_entrevistas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: VA-63, recrutamen-0035 → resolvido (E161)
- **Evidência a anexar:** Resumo dos testes, SELECT e captura da aba Agenda.
- **Rollback:** git revert.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E162 — Novos relatórios exportáveis: rescisões, ponto mensal, faltas, vencimentos, quadro, custo e salários

- **Rastreio:** `relatorios-0132`, `relatorios-0133`, `relatorios-0134`, `relatorios-0442`, `relatorios-0440`, `relatorios-0144`, `relatorios-0158`, `relatorios-0209`, `relatorios-0159`, `relatorios-0367` e mais 6 (seção 7)
- **Onda · ordem:** 6 · depois de E135, E139 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 21 (CSV)
- **Objetivo de negócio:** Os pedidos comuns do dono e da contabilidade saem do sistema em um clique, sem planilha à parte.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os relatórios citados nos planos antigos não existem em /relatorios: rescisões, ponto mensal, absenteísmo, compliance, evolução do quadro, custo por colaborador e comparativo/evolução salarial. As fontes já estão no banco, por empresa: desligamentos (2 linhas), vw_folha_ponto_mensal, vw_faltas_mensal, v_contratos_vencendo, vw_cadastro_incompleto e provisoes_folha, todas na lista da bridge; a série do quadro vem de get_indicadores_pessoal, porque mv_headcount_daily não é legível pela tela. historico_salarial e faltas têm 0 linhas, então esses dois nascem vazios até haver uso.
- **Escopo, fazer:**
  1. Registrar cada relatório num arquivo por definição (id, título, consulta, colunas), sem aumentar RelatoriosPage.tsx, com os filtros de E139.
  2. Rescisões: tipo, motivo, datas, verbas e líquido de desligamentos.
  3. Ponto mensal: dias trabalhados e completos por pessoa. Faltas: dias e percentual por departamento, com a mesma fórmula de get_indicadores_pessoal.
  4. Vencimentos: contratos a vencer e cadastros incompletos (férias ficam em E139).
  5. Quadro: evolução mensal com admissões, desligamentos e saldo, a partir da série de get_indicadores_pessoal, e foto atual por departamento a partir de colaboradores.
  6. Custo por colaborador: proventos + FGTS + provisões + encargo patronal estimado; salários: mínimo, mediana e máximo por cargo e departamento, ocultando grupos com menos de 3 pessoas, e linha do tempo de historico_salarial.
  7. Conferir que cada visão está na lista da bridge e tem leitura por empresa; se não, deixar o relatório fora e registrar a pendência para banco.
- **Escopo, NÃO fazer:** Não criar visão, função ou tabela; não montar construtor livre; não exibir salário individual a quem não tem permissão de RH; não incluir CID ou motivo médico.
- **Arquivos e objetos:** src/components/relatorios/definicoes/*.ts (novos); `src/pages/RelatoriosPage.tsx`; `public.desligamentos`; `public.vw_folha_ponto_mensal`; `public.vw_faltas_mensal`; `public.v_contratos_vencendo`; `public.vw_cadastro_incompleto`; `src/hooks/useIndicadoresPessoal.ts`; `public.provisoes_folha`
- **Checklist de conclusão:**
  - [ ] Os 7 relatórios aparecem na aba Exportar e baixam CSV, Excel e PDF (teste percorre os 7 ids)
  - [ ] Rescisões: número de linhas = SELECT count(*) FROM desligamentos da empresa no período
  - [ ] Quadro: total do último mês = colaboradores ativos da empresa em SQL
  - [ ] Teste: cargo com 2 pessoas aparece sem mínimo, mediana e máximo
  - [ ] Usuário sem auditoria.read não abre /relatorios (teste de rota)
  - [ ] npx vitest run das definições → 0 falhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 16 IDs de E162 na seção 7 → resolvido (E162)
- **Evidência a anexar:** Tabela relatório × SQL de conferência e saída dos testes.
- **Rollback:** Reverter a PR; relatórios somem da lista sem afetar dados.
- **Se travar:** PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E163 — Aliviar a primeira carga do login: painel, PDF, planilha e gráficos só quando forem usados

- **Rastreio:** `AUD-14-3`, `ui-ux-desi-0051`, `ui-ux-desi-1125`, `ui-ux-desi-1167`, `ui-ux-desi-1124`, `ui-ux-desi-0301`, `ui-ux-desi-1207`, `ui-ux-desi-0298`, `ui-ux-desi-0055`, `ui-ux-desi-1175` e mais 9 (seção 7)
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E140, E141, E142, E143, E144 e mais 19 (CSV) · externo: PR #1930 no orçamento de pacote
- **Objetivo de negócio:** Abrir /login deixa de baixar o código do painel, de PDF e de gráficos.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** App.tsx:16-19 importa a DashboardPage junto com o login. Ela puxa exportService.ts:1-3 (jspdf, autotable, papaparse) por PendenciasDetailDialog.tsx:47 e os gráficos por MetabaseEmbed.tsx:36. É a causa do AUD-14-3 (~940 KB gzip medidos na auditoria). O orçamento (scripts/.bundle-budget.json) limita o total, não a entrada. São 3 famílias e 13 pesos de fonte vindos do Google (index.html:27-30), e a pré-busca pós-login usa chaves que nenhuma tela lê (AuthContext.tsx:296-336).
- **Escopo, fazer:**
  1. Tornar DashboardPage lazy em App.tsx.
  2. Trocar por import() no clique: jspdf/autotable/papaparse em exportService, GeradorDocumentosPage:22, TreinamentosPage:30, folhaPagamentoService:2-3 e utils de PDF; exceljs em utils/importacao/parser.ts:1.
  3. Servir as fontes do próprio domínio, só com os pesos usados, e pôr preconnect para o Supabase.
  4. Pré-buscar com as chaves reais (user-empresas) ou apagar a pré-busca.
  5. Pôr loading="lazy" nas 10 imagens de lista e detalhe sem ele (PdiCard:141, TrainingCover:237 etc.).
  6. Chamar z.config({ jitless: true }) no início do main.tsx.
  7. Em check-bundle-budget.mjs, somar em gzip os arquivos que o index.html carrega e falhar acima do teto.
- **Escopo, NÃO fazer:** Não aumentar tetos do orçamento. Não trocar de família de fonte: tipografia é do PLANO-150, que deixou fonte no próprio domínio como proposta ao dono. A PR #1930 mexe no mesmo JSON; rebasear.
- **Arquivos e objetos:** `src/App.tsx`; `src/services/exportService.ts`; `src/utils/importacao/parser.ts`; `src/contexts/AuthContext.tsx`; `index.html`; `src/main.tsx`; `scripts/check-bundle-budget.mjs`; `scripts/.bundle-budget.json`
- **Checklist de conclusão:**
  - [ ] Após `npm run build`, nenhum arquivo de jspdf, recharts ou exceljs aparece entre os carregados pelo dist/index.html
  - [ ] `npm run audit:bundle` imprime o peso gzip da entrada e sai com código 0
  - [ ] `rg -n "^import .*(jspdf|papaparse)" src/services/exportService.ts src/services/folhaPagamentoService.ts` só devolve imports de tipo
  - [ ] `rg -n "fonts.googleapis" index.html` devolve 0 linhas
  - [ ] Na prévia da Vercel, /login responde com content-encoding br ou gzip
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 19 IDs de E163 na seção 7 → resolvido (E163)
- **Evidência a anexar:** Peso gzip da entrada antes e depois, na descrição da PR.
- **Rollback:** Reverter a PR; é só empacotamento.
- **Se travar:** Se a pendência externa (PR #1930 no orçamento de pacote) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E164 — Teclado e leitor de tela: avisar a troca de tela, pular para o conteúdo e fechar janelas manuais

- **Rastreio:** `ui-ux-desi-0101`, `ui-ux-desi-0255`, `ui-ux-desi-0309`, `ui-ux-desi-0312`, `ui-ux-desi-0401`, `ui-ux-desi-0403`, `ui-ux-desi-0404`, `ui-ux-desi-0406`, `ui-ux-desi-0256`, `ui-ux-desi-1128` e mais 1 (seção 7)
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E139, E140, E141, E142, E143 e mais 21 (CSV) · externo: E125, E127 e E128 do PLANO-150
- **Objetivo de negócio:** Quem usa teclado ou leitor de tela sabe que a tela mudou e não fica preso nem perdido.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Ao trocar de rota nada recebe foco nem é anunciado (PageTransition.tsx:215-255). O atalho "pular para o conteúdo" só existe no MainLayout.tsx:72-77, depois do menu; as rotas públicas (login, redefinir senha, quiosque de ponto, assinar e verificar contrato, ciência de medida, contratação) não têm atalho nem <main>. MobileQuickActions.tsx:135-165 e GuidedTour.tsx:88-105 são janelas feitas à mão, sem role, Escape ou foco preso.
- **Escopo, fazer:**
  1. Criar um anunciador de rota único: move o foco ao título da tela e publica o nome dela em aria-live="polite".
  2. Mover o atalho de pular para o primeiro elemento da página e criar um PublicLayout com <main id="main-content"> para as rotas públicas de App.tsx:207-223 e 780.
  3. Trocar os dois overlays manuais por Dialog/Sheet do Radix, já usados no sistema.
  4. Dar texto alternativo aos 6 AvatarImage sem ele: user-profile-menu:60,77, EmployeeRow:33, GerenciamentoPeriodos:185, CardProgramacao:95, FeriasTable:85.
  5. Anunciar em aria-live o total de resultados quando um filtro muda nas listas do EntityPageContainer.
- **Escopo, NÃO fazer:** Não refazer o que o PLANO-150 cobre: gaveta do menu (E127), devolver foco (E128), Provisões/Workflows (E134), rótulos (E135), nome de ícone (E136) e anel de foco (E137). A E125 muda a chave da transição: fazer depois dela.
- **Arquivos e objetos:** `src/components/layout/MainLayout.tsx`; `src/App.tsx`; `src/components/layout/MobileQuickActions.tsx`; `src/components/onboarding/GuidedTour.tsx`; `src/components/ui/user-profile-menu.tsx`; `src/components/ferias/FeriasTable.tsx`
- **Checklist de conclusão:**
  - [ ] Teste novo: ao navegar de /colaboradores para /ferias, document.activeElement é o título e a região aria-live contém "Férias"
  - [ ] Teste novo: o primeiro Tab em /login foca o atalho de pular para o conteúdo
  - [ ] Teste novo: Escape fecha MobileQuickActions e GuidedTour
  - [ ] `rg -n "<AvatarImage" src --glob "!**/__tests__/**" | rg -v "alt="` devolve 0 linhas (conferir as quebradas em várias linhas)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 11 IDs de E164 na seção 7 → resolvido (E164)
- **Evidência a anexar:** Saída dos testes e gravação curta navegando só com o teclado.
- **Rollback:** Reverter a PR.
- **Se travar:** Se a pendência externa (E125, E127 e E128 do PLANO-150) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E165 — Aplicativo instalável de verdade: ícones, aviso de versão nova e aviso de sem conexão

- **Rastreio:** `ui-ux-desi-0034`, `ui-ux-desi-0344`, `ui-ux-desi-0365`, `ui-ux-desi-0366`, `ui-ux-desi-1134`, `ui-ux-desi-1141`, `ui-ux-desi-1145`, `ui-ux-desi-1156`, `ui-ux-desi-0786`, `ui-ux-desi-1041` e mais 5 (seção 7)
- **Onda · ordem:** 6 · depois de E135 · paralelizável com E136, E137, E138, E139, E140, E141, E142, E143 e mais 20 (CSV)
- **Objetivo de negócio:** Dá para instalar no celular, saber que há versão nova e que a internet caiu, sem guardar dado de pessoal.
- **Tipo:** código-front · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D45
- **Contexto mínimo:** public/manifest.json só tem ícone SVG embutido; faltam PNG, apple-touch-icon e theme-color. O service worker troca de versão sozinho (sw-custom.js:144-146) e a tela não avisa: main.tsx:179-190 não escuta updatefound. Sem internet, a navegação cai em /index.html (:225), e só as telas de ponto percebem a queda. vite.config.pwa.ts é sobra de um plugin que não existe. O teste do service worker (sw-routing.test.mjs) não roda no CI.
- **Escopo, fazer:**
  1. Gerar PNG 192, 512 e 512 maskable e apple-touch-icon a partir da marca atual; citar no manifest e no index.html, com theme-color.
  2. Criar public/offline.html sem dado algum e usá-lo como resposta de navegação sem rede.
  3. Trocar o skipWaiting automático pela mensagem SKIP_WAITING já existente (:329-338), enviada quando a pessoa toca em "Atualizar" no aviso.
  4. Criar useOnlineStatus e uma faixa global "Sem conexão: o que você salvar agora não será enviado"; no ponto, manter o texto da fila.
  5. Apagar vite.config.pwa.ts.
  6. Renomear o teste para inventario-sw-routing.test.mjs, que entra no comando atual do ci.yml:496, e atualizar scripts/automation.config.json:2639,2644 e docs/AUTOMACAO_LOCAL.md:186.
- **Escopo, NÃO fazer:** Não guardar resposta do Supabase no cache (regra E-037). Não trocar por Workbox. Fila offline fora do ponto depende de D45.
- **Arquivos e objetos:** `public/manifest.json`; `public/sw-custom.js`; `public/offline.html`; `index.html`; `src/main.tsx`; `vite.config.pwa.ts`; `scripts/tests/sw-routing.test.mjs`; `scripts/automation.config.json`
- **Checklist de conclusão:**
  - [ ] `node --test scripts/tests/inventario-*.test.mjs` inclui os casos do service worker e passa
  - [ ] Na prévia, /manifest.json responde 200 com tipo JSON e lista PNG 192 e 512
  - [ ] Teste de navegador: com a rede cortada, abrir uma rota mostra offline.html
  - [ ] Teste de navegador: versão nova em espera mostra o aviso e só recarrega após o toque
  - [ ] Teste do service worker: chamada ao Supabase não aparece em nenhum cache
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 15 IDs de E165 na seção 7 → resolvido (E165)
- **Evidência a anexar:** Captura do pedido de instalação no Android e saída dos testes.
- **Rollback:** Reverter a PR e subir CACHE_VERSION para os aparelhos descartarem o cache.
- **Se travar:** Sem resposta à D45: Vale A. PR aberta nos mesmos arquivos ou permissão negada pelo banco: parar, colar o erro exato e marcar ⛔.

#### E166 — Remover o código de tela que ninguém usa e os estilos sem dono

- **Rastreio:** `DP-0034`, `DP-0011`, `DP-0013`, `DP-0014`, `DP-0004`, `DP-0012`, `ui-ux-desi-1095`, `ui-ux-desi-1093`, `ui-ux-desi-1260`, `ui-ux-desi-0938` e mais 48 (seção 7)
- **Onda · ordem:** 6 · depois de E046, E135, E165 · paralelizável com E136, E137, E138, E139, E140, E141, E142, E143 e mais 21 (CSV)
- **Objetivo de negócio:** O repositório deixa de ter arquivo de tela sem uso, e a busca volta a mostrar só o que vale.
- **Tipo:** limpeza · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D47
- **Contexto mínimo:** Restam arquivos sem nenhum import em produção: stat-card, NotificationItem/List, LoginForm, 8 barris index.ts, folhaCompleta, cnabLayoutService, encryptionService, cursorPagination, EmpresaSwitcher, useNavigationGuard, useLocalStorage, use-mobile, useActionStateHelper com validators e quatro exports de useMediaQuery. Há também cores de outros sistemas (--tasks, --gravacoes, --sales, --zapp, --loggi, --rank-*) em index.css:184-212. O docs/auditoria/AUDITORIA_ORFAOS_2026-12-17.md marcou os barris e o useActionStateHelper como intencionais.
- **Escopo, fazer:**
  1. Reconferir cada arquivo com rg por caminho e por nome exportado no dia da PR; apagar só o que der 0 fora de teste, com o teste dele.
  2. Barris e useActionStateHelper: apagar os de 0 import e trocar "intencional" por "removido" no documento de órfãos, com o motivo.
  3. Tirar os tokens e classes sem uso (.glass-dark, .hover-lift, .hover-scale, .hover-glow, level-up, xp-pop) de index.css e tailwind.config.js; manter --store, usado em 7 arquivos.
  4. Definir scrollbar-thin ou retirá-lo do AppSidebar.
  5. Trocar os 4 usos de gradient em DashboardPage.tsx:543,557,568,577 e apagar a prop de MetricCard.tsx:58; apagar a gravação nunca lida em PremiacoesPage.tsx:148 e applySessionRef em AuthContext.tsx:175.
  6. Conforme D47, apagar ou manter dominioAlterdataService, automacaoService, useTracing e tracedService.
- **Escopo, NÃO fazer:** Não mexer em primitivo de src/components/ui ainda usado nem no submenu de dropdown-menu.tsx. Sem mudança visual.
- **Arquivos e objetos:** `src/components/ui/stat-card.tsx`; `src/components/notifications/`; `src/components/auth/`; `src/hooks/validators.ts`; `src/calculators/folhaCompleta.ts`; `src/index.css`; `tailwind.config.js`; `docs/auditoria/AUDITORIA_ORFAOS_2026-12-17.md`
- **Checklist de conclusão:**
  - [ ] `npm run build` e `npm run lint:ci` terminam com código 0
  - [ ] A descrição da PR traz a tabela arquivo → contagem de imports = 0
  - [ ] `rg -n -e "--(tasks|gravacoes|sales|zapp|loggi|rank-)" src tailwind.config.js` devolve 0 linhas
  - [ ] `rg -n "dp-premiacoes-roi-kpi-acesso|applySessionRef" src` devolve 0 linhas
  - [ ] js_total do orçamento de bundle igual ou menor que antes
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 58 IDs de E166 na seção 7 → resolvido (E166)
- **Evidência a anexar:** Tabela de imports e o diff só de remoção.
- **Rollback:** Reverter a PR; o git guarda os arquivos.
- **Se travar:** Sem resposta à D47: A E166 mantém só esses 4 arquivos e apaga o resto. Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E167 — Verificar a onda 6 (Completar) antes de liberar a onda 7

- **Rastreio:** os 427 IDs das etapas E136 a E166; amostra: `VA-20`, `folha-paga-0097`, `folha-paga-0096`, `beneficios-0140`, `VA-23`, `ponto-jorn-0124`, `ferias-afa-0009`, `esocial-fi-0256`, `esocial-fi-0221`, `esocial-fi-0020`, `esocial-fi-0053`, `rescisao-d-0111`
- **Onda · ordem:** 6 · depois de todas da onda (E136–E166) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: telas que criam e não editam, ou mostram e não salvam, passam a fechar o ciclo.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 31 etapas (E136 a E166). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 31 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] Cada tela da onda: criar, editar e excluir ou anular, com registro na trilha (tabela tela × ação anexada)
  - [ ] Relatórios da onda: total do arquivo = consulta no banco
  - [ ] Portal do colaborador com usuário de teste mostra só os próprios dados
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Onda 7 — Provar e documentar

> Testes barram o erro antes da publicação, e os documentos dizem o que o sistema faz hoje.

#### E168 — Governança de segurança: calendário automático, runbooks, matriz de acesso e registros LGPD

- **Rastreio:** `QA-044`, `seguranca--0657`, `seguranca--0851`, `seguranca--0883`, `seguranca--0953`, `seguranca--0996`, `seguranca--1000`, `seguranca--1002`, `seguranca--1347`, `seguranca--1384` e mais 31 (seção 7)
- **Onda · ordem:** 7 · depois de E010, E015, E048, E167 · paralelizável com E170, E172, E173, E174, E175, E177, E178, E179 e mais 8 (CSV)
- **Objetivo de negócio:** As rotinas de segurança passam a ter data, responsável e registro, em vez de depender de memória.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D03, D12
- **Contexto mínimo:** RESPOSTA_INCIDENTES.md traz o DPO como "(designar)". O label security-incident não existe em infra/github/labels.json. docs/MONITORING.md:141 e :184 apontam para infra/runbooks/SECURITY.md, que não existe. MATRIZ_PAPEIS.md está desatualizada e docs/SECURITY.md é genérico. As 3 perguntas da QA-044 sobre o provedor de IA seguem abertas (decisoes-e-gaps.md:270-289).
- **Escopo, fazer:**
  1. Workflow agendado que abre issue: trimestral (RPCs públicas e grants de anon, acesso de emergência em staging, simulado de incidente, dado pessoal em logs e cache) e semestral (rotação de segredos por idade) (0657, 0861, 0953, 1002, 1383, 1385).
  2. Criar runbook SECURITY.md, label e modelo de issue de incidente, modelo de pós-incidente com decisão sobre ANPD e pasta de registros; corrigir o link do ISSUE_TEMPLATE (0883, 0996, 1000, 1021, 1386).
  3. BREAK_GLASS.md: conferir conta, fator, validade de até 4 h, dupla aprovação e caminho alternativo; registrar só sim/não (0851, 0852, 0853, 0859, 0860).
  4. Gerar do catálogo a matriz papel × tabela × comando e a de rota × guarda, com script que acusa diferença (0348, 0457, 1347).
  5. Reescrever docs/SECURITY.md com o fluxo real de login e a avaliação dos algoritmos em uso (0139, 0347, 0349).
  6. ROPA e RIPD: inventário de dado pessoal gerado do schema, contrato de dados do Sentry e do provedor de IA, e os 20 buckets com justificativa (0738, 1003, 1384, QA-044).
  7. Encarregado, plantão e jurídico: o repositório cita só o papel; nomes e contatos ficam em local privado (0882, 0997). Registro de grants e trava de concorrência do pedido LGPD conforme a etapa E048 (0866).
- **Escopo, NÃO fazer:** Não publicar nome, e-mail ou telefone. Não descrever falha aberta nos documentos. Não rodar simulado em produção.
- **Arquivos e objetos:** .github/workflows/ (novo); `infra/github/labels.json`; `.github/ISSUE_TEMPLATE/config.yml`; `infra/runbooks/RESPOSTA_INCIDENTES.md`; `infra/runbooks/BREAK_GLASS.md`; `docs/SECURITY.md`; `docs/lgpd/ROPA.md`; `docs/lgpd/RIPD.md`; `docs/seguranca/MATRIZ_PAPEIS.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar o workflow agendado
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Execução manual do workflow abre 1 issue por rotina, com label, e a segunda execução não duplica
  - [ ] Verificador de links: 0 link quebrado em docs/MONITORING.md e ISSUE_TEMPLATE/config.yml
  - [ ] Script da matriz roda no CI e retorna 0 diferença contra o catálogo
  - [ ] Documento de buckets lista os mesmos nomes de storage.buckets
  - [ ] grep "(designar)" em infra/runbooks retorna 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 41 IDs de E168 na seção 7 → resolvido (E168)
- **Evidência a anexar:** Link do run e das issues abertas, saída do verificador e das matrizes.
- **Rollback:** Desativar o workflow e reverter a PR; fechar as issues de teste.
- **Se travar:** Sem resposta à D12: Aplicar as proteções da etapa E041 e a trava de conclusão da etapa E048, sem executar anonimização; QA-046 (linhas antigas), página de privacidade, termos e purga ficam paradas. Sem resposta à D03: Preparar inventário e roteiro, não trocar nada e lembrar o dono toda semana. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E169 — Tirar índices e gatilhos repetidos e completar os que faltam

- **Rastreio:** `AUD-4-2`, `AUD-4-5`, `AUD-6-6`, `banco-migr-0187`, `banco-migr-0758`, `banco-migr-0774`, `banco-migr-1490`, `banco-migr-1491`, `banco-migr-1686`, `folha-paga-0722` e mais 4 (seção 7)
- **Onda · ordem:** 7 · depois de E113, E167 · paralelizável com E170, E171, E172, E173, E174, E175, E176, E177 e mais 12 (CSV)
- **Objetivo de negócio:** Cada alteração de colaborador ou folha passa a gerar um registro de auditoria só, e o banco fica mais leve.
- **Tipo:** banco-DDL · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Leitura de 25/12: nenhuma chave estrangeira sem índice (resolvido em 20261207100000 e 20261209131500), mas 39 grupos de índices iguais, vários com sufixo _fk criados em cima dos existentes, e 26 tabelas com empresa_id sem índice. colaboradores e folhas_pagamento gravam auditoria por dois gatilhos (log_audit_change e process_audit_log); 16 tabelas repetem o gatilho de updated_at e folhas_pagamento repete o de folha fechada. audit_log_unified_archive não tem chave primária (0 linhas). idle_in_transaction_session_timeout está em 0.
- **Escopo, fazer:**
  1. Listar os 39 grupos comparando pg_get_indexdef inteiro, com ordem ASC/DESC e NULLS: em 12/12 seis índices foram derrubados por engano (#1465).
  2. Migration de índices: manter o que sustenta constraint ou tem mais uso em pg_stat_user_indexes, remover o outro; criar índice em empresa_id nas 26 tabelas, menos as que saem na E113.
  3. Migration de gatilhos: remover o updated_at repetido em 16 tabelas e um dos dois de folha fechada; em colaboradores e folhas_pagamento, manter um só gatilho de auditoria depois de verificar qual destino cada tela lê.
  4. Criar a chave primária em audit_log_unified_archive (id) e definir idle_in_transaction_session_timeout de 60 s para authenticated e authenticator.
  5. Script de verificação que reprova FK sem índice e índice repetido no job ao vivo, com EXPLAIN de antes e depois das 3 consultas de colaboradores, ponto e folha na PR.
- **Escopo, NÃO fazer:** Não remover índice único ou de constraint, não usar VACUUM FULL e não criar índice sem consulta que o use, salvo empresa_id.
- **Arquivos e objetos:** supabase/migrations/<nova>_indices_repetidos.sql + .verify.sql; supabase/migrations/<nova>_gatilhos_repetidos.sql + .verify.sql; supabase/migrations/<nova>_pk_archive_timeouts.sql + .verify.sql; .github/workflows/canonical-migrations.yml (somente a lista do lote); scripts/audit-indices.mjs (novo); `docs/agentes/banco-indices-2026-12-07.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de remover índices e gatilhos
  - [ ] Estado anterior registrado (definições atuais e contagem de linhas) antes de aplicar
  - [ ] SQL de grupos repetidos (definição completa) retorna 0 linhas em public
  - [ ] SQL de tabelas com empresa_id sem índice retorna 0 linhas, fora as exceções do sidecar
  - [ ] SQL: um UPDATE em colaboradores, dentro de transação desfeita em banco descartável, gera exatamente 1 registro de auditoria
  - [ ] SQL: pg_constraint com contype='p' em audit_log_unified_archive = 1
  - [ ] Os 3 EXPLAIN de depois usam índice (sem Seq Scan novo)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: canonical-migrations.yml com validate, apply e verify em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 14 IDs de E169 na seção 7 → resolvido (E169)
- **Evidência a anexar:** Lista de grupos antes/depois, EXPLAINs e saída dos sidecars.
- **Rollback:** Migration compensadora com o CREATE INDEX e CREATE TRIGGER originais, gerados por pg_get_indexdef e pg_get_triggerdef antes da remoção.
- **Se travar:** Violação de dado ou falha no .verify.sql: não forçar; reverter pela esteira, colar o erro exato e marcar ⛔.

#### E170 — Encerrar o passivo de migrations antigas e corrigir os documentos do banco

- **Rastreio:** `AUD-4-6`, `DP-0151`, `banco-migr-0002`, `banco-migr-0143`, `banco-migr-0488`, `banco-migr-0518`, `banco-migr-0741`, `banco-migr-1229`, `banco-migr-1547`, `banco-migr-1742` e mais 217 (seção 7)
- **Onda · ordem:** 7 · depois de E123, E167 · paralelizável com E168, E169, E172, E173, E174, E176, E177, E178 e mais 9 (CSV)
- **Objetivo de negócio:** Quem abrir o repositório passa a saber o que vale no banco, sem confundir arquivo antigo com pendência.
- **Tipo:** documentação · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D35
- **Contexto mínimo:** O ledger lido em 25/12 tem 1.331 versões, todas com arquivo; do lado do repositório, 22 arquivos seguem fora dele, já classificados em docs/auditoria/CLASSIFICACAO_MIGRATIONS_2026-12-14.md (substituídos, exemplo ou vazios). Migrations de 2024 e 2025 ainda declaram dezenas de tabelas e colunas que nunca existiram em produção (QA-067 em docs/agentes/decisoes-e-gaps.md). docs/DATABASE.md e docs/MIGRATION.md são modelos vazios, MIGRATIONS.md:73 aponta para _template.sql, que não existe, ROLLBACK_SCHEMA.md:62-66 cita script e pasta inexistentes, e os 10 arquivos de supabase/seeds inserem linhas sem conteúdo.
- **Escopo, fazer:**
  1. Escrever docs/adr/0008-migrations-legadas-e-baseline.md com a decisão D35 e o efeito: quais arquivos são história, qual é o ponto de partida e que o ledger não será reescrito.
  2. Criar docs/auditoria/MIGRATIONS_LEGADAS.json com uma linha por versão fora do ledger e por tabela, coluna ou view só declarada (as dos IDs desta etapa): nome, arquivo de origem, substituta e destino "histórico".
  3. Ensinar audit-types-drift.mjs e o gerador de inventário a ler esse arquivo, para a lista deixar de aparecer como pendência.
  4. Estender audit-migration-style.mjs: reprovar DROP TABLE, DROP COLUMN, RENAME, TRUNCATE, DELETE ou UPDATE sem WHERE sem anotação, e SECURITY DEFINER sem REVOKE no mesmo arquivo.
  5. Reescrever DATABASE.md e MIGRATION.md em até 80 linhas (esquema real, esteira canônica, onde está cada runbook), citar a tabela oficial de férias e de ponto, e corrigir MIGRATIONS.md, ROLLBACK_SCHEMA.md e GRANTS_REVOGADOS.md:17 e :30.
  6. Remover supabase/seeds e mover para docs/_archive os 4 scripts secfix_*.sql, registrando o efeito medido, e remover os 5 documentos e 5 SQLs de Nine Box nomeados em banco-migr-1743 a 1753 (e só eles).
  7. Registrar no ADR os objetos vivos sem fonte no repositório: finalizar_feedback_base, funções do pgaudit e o papel dp_ci_auditor.
- **Escopo, NÃO fazer:** Não apagar, renomear nem editar arquivo de supabase/migrations que já esteja no ledger, e não gravar no ledger por fora da esteira.
- **Arquivos e objetos:** docs/adr/0008-migrations-legadas-e-baseline.md (novo); docs/auditoria/MIGRATIONS_LEGADAS.json (novo); `scripts/audit-types-drift.mjs`; `scripts/audit-migration-style.mjs`; `scripts/tests/audit-migration-style.test.mjs`; `docs/DATABASE.md`; `docs/MIGRATION.md`; `infra/runbooks/MIGRATIONS.md`; `infra/runbooks/ROLLBACK_SCHEMA.md`; `infra/runbooks/GRANTS_REVOGADOS.md`; `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md`; supabase/seeds/ (remover); `docs/NINEBOX-ESTABILIZACAO-PRODUCAO.md`; `docs/RECUPERACAO-FEEDBACKS.md`; `docs/HOMOLOGACAO-CANCELAMENTO-REAL.md`; `docs/ninebox-homologacao-aprovacao-real.md`
- **Checklist de conclusão:**
  - [ ] jq "[.[]|select(.tipo==\"versao\")]|length" em MIGRATIONS_LEGADAS.json devolve 22
  - [ ] npm run audit:types-drift sai com código 0
  - [ ] Teste do lint: migration de exemplo com DROP COLUMN sem anotação sai com código 1 e com anotação sai com 0
  - [ ] git diff --name-only origin/main -- supabase/migrations devolve vazio
  - [ ] grep -rn "_template.sql\|check-db-schema\|migration-health" infra scripts devolve 0 linhas
  - [ ] ls supabase/seeds devolve "No such file"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 227 IDs de E170 na seção 7 → resolvido (E170)
- **Evidência a anexar:** ADR, arquivo de mapa e saída dos dois auditores.
- **Rollback:** Reverter o PR; só documentos e verificações mudam.
- **Se travar:** Sem resposta à D35: Seguir (A), que não altera produção e pode ser revista depois. Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E171 — Restaurar o esquema do banco do zero no CI, duas vezes, e comparar com produção

- **Rastreio:** `banco-migr-0147`, `banco-migr-0162`, `banco-migr-0173`, `banco-migr-0520`, `banco-migr-0642`, `banco-migr-0743`, `banco-migr-0770`, `banco-migr-0817`, `banco-migr-1492`, `banco-migr-1533` e mais 30 (seção 7)
- **Onda · ordem:** 7 · depois de E167, E170 · paralelizável com E169, E172, E173, E174, E175, E176, E177, E178 e mais 11 (CSV)
- **Objetivo de negócio:** Provar toda semana que o banco pode ser recriado do zero e avisar se alguém mudou produção por fora da esteira.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D35
- **Contexto mínimo:** Existe um retrato do esquema em supabase/baseline/20260831_canonical, com ordem de restauração validada à mão, mas ele é de 31/08 e o banco já recebeu centenas de migrations; o retrato de 20260924 não traz condição de policy, configuração de função nem permissões. O teste rebaseline-artifact.test.mjs só confere texto. scripts/db/schema-inventory.sql e classify-migration-drift.mjs existem e nenhum workflow os usa; o replay do histórico completo parou na 529ª migration (SIMULACAO_PRE_EXECUCAO_2026-09-10.md:30).
- **Escopo, fazer:**
  1. Gerar um novo retrato sem dados pela esteira somente leitura (roles, schema public, auth, storage, cron, policies, permissões e configuração de funções), em supabase/baseline/<data>, com manifest.sha256.
  2. Criar scripts/db/restaurar-baseline.sh, que sobe Postgres 17 descartável com a imagem fixada por digest já usada em scripts/tests, restaura na ordem do README e aplica as migrations posteriores ao retrato.
  3. Rodar duas vezes em bancos vazios, gerar o inventário com schema-inventory.sql e exigir o mesmo hash; casos negativos: extensão ausente e execução pela metade.
  4. Comparar com o inventário de produção lido pelo papel ci_auditor, por categoria (tabelas, colunas, restrições, índices, funções, gatilhos, policies, permissões), com lista de ruído justificada.
  5. Workflow semanal e manual que publica só o resumo e abre issue na divergência; ler também as permissões de papéis com login, para achar papel sem fonte.
  6. Atualizar o runbook: os gates B e C passam a ser este job; escrever quando regerar o retrato.
- **Escopo, NÃO fazer:** Não criar projeto Supabase novo (D48), não incluir dado real no retrato, não ativar squash em produção e não deixar o job obrigatório nas PRs nas 4 primeiras semanas.
- **Arquivos e objetos:** supabase/baseline/<data>/ (novo); scripts/db/restaurar-baseline.sh (novo); `scripts/db/schema-inventory.sql`; `scripts/db/classify-migration-drift.mjs`; .github/workflows/restore-baseline-semanal.yml (novo); `infra/runbooks/RECONCILIACAO_DRIFT_MIGRATIONS.md`; scripts/build-rebaseline.mjs (leitura)
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de incluir o workflow novo
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] sha256sum -c manifest.sha256 sai com código 0
  - [ ] Run do workflow: hash da restauração 1 igual ao da restauração 2
  - [ ] Comparação com produção: 0 diferença fora da lista de ruído
  - [ ] Teste negativo: coluna extra criada no banco descartável faz o job falhar
  - [ ] grep por COPY e INSERT de tabelas de negócio no retrato devolve 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 40 IDs de E171 na seção 7 → resolvido (E171)
- **Evidência a anexar:** Run verde com os dois hashes, run vermelho do teste negativo e resumo da comparação.
- **Rollback:** Desligar o workflow e reverter o PR; produção não é tocada.
- **Se travar:** Sem resposta à D35: Seguir (A), que não altera produção e pode ser revista depois. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E172 — Limpeza da folha: cálculos sem uso, services órfãos, cargas falsas e documentos com números de 2024

- **Rastreio:** `folha-paga-0638`, `folha-paga-0776`, `folha-paga-0737`, `folha-paga-0747`, `folha-paga-0671`, `folha-paga-0673`, `folha-paga-0421`, `folha-paga-0925`, `beneficios-0224`, `folha-paga-0720` e mais 29 (seção 7)
- **Onda · ordem:** 7 · depois de E021, E058, E059, E061, E167 · paralelizável com E168, E169, E170, E171, E174, E175, E176, E177 e mais 9 (CSV)
- **Objetivo de negócio:** Quem mexer na folha depois encontra um cálculo só e documentos que dizem a verdade.
- **Tipo:** limpeza · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D48
- **Contexto mínimo:** folhaCompleta.ts é um terceiro motor sem chamador, e calcularDSR existe em dobro (beneficios.ts e trabalhista-base.ts). fgtsService (src/services/index.ts) aplica 8% fixo e não é usado; useValeTransporte, colaboradorBeneficiosService, esocialLotesService, lancamentosFolhaService e parte de calculoBeneficiosService também não. As cargas bancos_seed, rubricas_seed e tabelas_inss_seed são de exemplo. docs/FOLHA.md ainda usa INSS e IRRF de 2024.
- **Escopo, fazer:**
  1. Listar cada função de src/calculators sem chamador e apagar as que o motor do servidor já cobre: folhaCompleta, líquido, pensão, DSR duplicado, FGTS, encargos e VT/VA/plano do front.
  2. Manter, com um comentário apontando D48, as que esperam decisão: PLR, comissão, gratificação, diárias, quilometragem, transferência, sobreaviso e prontidão.
  3. Remover os services e hooks órfãos citados e os testes que só os cobriam.
  4. Trocar as três cargas falsas por dados reais ou apagá-las; marcar simulate_irrf.cjs como histórico ou fazê-lo importar o motor atual.
  5. Atualizar docs/FOLHA.md, docs/guides/folha-pagamento.md, QA_SIMULATION_REPORT.md, docs/prod-readiness.md (contagem de policies), CRUD_README.md e o painel de compliance.
  6. Criar docs/contabilidade/mapeamento-rubricas.md com as rubricas em uso e as contas a confirmar com o contador.
- **Escopo, NÃO fazer:** Não apagar tabela nem migration. Não apagar função com chamador em edge ou teste de paridade. Não inventar conta contábil: marcar como pendente.
- **Arquivos e objetos:** `src/calculators/`; `src/services/index.ts`; `src/services/calculoBeneficiosService.ts`; `src/services/tabelas/folhaService.ts`; `src/hooks/useValeTransporte.ts`; `supabase/seeds/`; `docs/FOLHA.md`; `QA_SIMULATION_REPORT.md`; `scripts/simulacao/simulate_irrf.cjs`
- **Checklist de conclusão:**
  - [ ] rg "folhaCompleta|fgtsService|useValeTransporte|esocialLotesService|lancamentosFolhaService" src retorna 0
  - [ ] rg "function calcularDSR" src retorna 1 resultado
  - [ ] tsc e vitest terminam com 0 erro após a remoção
  - [ ] rg "2024" docs/FOLHA.md não acha tabela de INSS ou IRRF como vigente
  - [ ] mapeamento-rubricas.md lista 100% dos códigos emitidos pela edge, com conta ou "pendente"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: Vercel em Ready no SHA do merge
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 39 IDs de E172 na seção 7 → resolvido (E172)
- **Evidência a anexar:** Lista antes e depois das funções sem chamador e saída de tsc e vitest.
- **Rollback:** Reverter o PR; tudo está no histórico do Git.
- **Se travar:** Sem resposta à D48: Seguir com (A). Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E173 — Documentação de eSocial, guias e rescisão igual ao que o sistema faz hoje

- **Rastreio:** `esocial-fi-0210`, `esocial-fi-0464`, `esocial-fi-0475`, `esocial-fi-0522`, `esocial-fi-0523`, `esocial-fi-0608`, `esocial-fi-0684`, `esocial-fi-0725`, `rescisao-d-0261`
- **Onda · ordem:** 7 · depois de E092, E127, E146, E167 · paralelizável com E168, E169, E170, E171, E174, E175, E176, E177 e mais 11 (CSV)
- **Objetivo de negócio:** Quem consultar os documentos para de confiar em entregas marcadas como prontas que não existem.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** docs/ESOCIAL.md ensina a importar gerarXMLEvento de "@/utils/esocial", que não existe. docs/ESOCIAL_EVENTOS.md promete retificação. docs/V17_CHECKLIST.md marca 35/35 validadores (o mapa tem 28), S-8299, 15 serviços de governo e 10 hooks inexistentes. docs/CALCULO_RESCISAO.md usa fórmula de férias com 1.33 e diz gerar guia de FGTS e seguro-desemprego. decisoes-e-gaps.md (QA-067) ainda lista trct e grrf como inexistentes, mas elas foram criadas em 11/12.
- **Escopo, fazer:**
  1. Reescrever ESOCIAL.md e ESOCIAL_EVENTOS.md com os eventos reais, origem de cada um, validação, registro de recibo e o aviso de que não há transmissão.
  2. Reescrever CALCULO_RESCISAO.md a partir de rescisaoCalc.ts e motor.ts, com exemplo numérico conferido por teste.
  3. Corrigir V17_CHECKLIST.md e a validação "Zod" declarada para eSocial (são funções próprias), com nota de correção e data.
  4. Tirar trct e grrf da lista do QA-067 e acrescentar mv_esocial_status como nunca aplicada.
  5. Corrigir em prod-readiness.md o número de policies de guias_fgts_digital (4).
- **Escopo, NÃO fazer:** Não descrever como pronto o que depende de etapa não mergeada; não publicar detalhe de falha aberta; não apagar documentos históricos, só anotar a correção.
- **Arquivos e objetos:** `docs/ESOCIAL.md`; `docs/ESOCIAL_EVENTOS.md`; `docs/CALCULO_RESCISAO.md`; `docs/V17_CHECKLIST.md`; `docs/agentes/decisoes-e-gaps.md`; `docs/prod-readiness.md`
- **Checklist de conclusão:**
  - [ ] `grep -n "gerarXMLEvento" docs/ESOCIAL.md` retorna 0 linhas
  - [ ] `grep -n "35/35" docs/V17_CHECKLIST.md` só aparece com nota de correção
  - [ ] `grep -n "1.33" docs/CALCULO_RESCISAO.md` retorna 0 linhas
  - [ ] A quantidade de validadores no documento é igual à de src/schemas/esocial/index.ts
  - [ ] Todo caminho de arquivo citado nos 4 guias existe no repositório (saída de um laço com test -e)
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 9 IDs de E173 na seção 7 → resolvido (E173)
- **Evidência a anexar:** Diff dos documentos e saída da checagem de caminhos.
- **Rollback:** Reverter a PR.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E174 — Testes das telas de cadastro e documentos sem cobertura e do fluxo de admissão no navegador

- **Rastreio:** `admissao-o-0008`, `admissao-o-0017`, `admissao-o-0023`, `admissao-o-0056`, `admissao-o-0097`, `colaborado-0018`, `colaborado-0326`, `colaborado-0601`, `documentos-0125`, `documentos-0129` e mais 29 (seção 7)
- **Onda · ordem:** 7 · depois de E042, E067, E070, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E175, E176 e mais 11 (CSV)
- **Objetivo de negócio:** Uma mudança que quebre cadastro, documento ou admissão reprova antes de ir ao ar.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Não têm nenhum teste que abra a página: Cargos, CentrosCusto, LocaisTrabalho, Lotacoes, PlanoCargosSalarios, Sindicatos, Empresas, Perfil, Documentos, AssinarContrato (só um E2E de contratos a cita), Assinaturas, ContratoTemplates e VerificarContrato. ColaboradorDetalhesAbas.test.tsx só lê o código-fonte. No E2E, modulos-criticos.spec.ts cobre 8 rotas e nenhuma de cadastro, documentos ou onboarding. O E2E autenticado roda contra o banco de produção, então gravação exige limpeza garantida.
- **Escopo, fazer:**
  1. Criar teste de página (abre, lista, cria, edita, exclui ou inativa, erro) para as 13 telas citadas
  2. Testar a ColaboradorDetalhesPage renderizando e trocando de aba, com services simulados
  3. Testar o formulário de colaborador: sem empresa ativa, colaborador de outra empresa e falha de rede
  4. Testar useJornadaOnboarding, useVinculos, cargoService, KanbanCard, KanbanColumn, OnboardingCard e OnboardingDetalheDialog
  5. Acrescentar a ROTAS_CRITICAS: /cargos, /departamentos, /organograma, /empresas, /feriados, /portal, /perfil, /usuarios, /documentos, /assinaturas, /gerador-documentos, /admissoes e /onboarding, somente leitura
  6. Spec do fluxo de admissão e do portal /contratacao com respostas simuladas no navegador, sem gravar em produção
- **Escopo, NÃO fazer:** Não criar dado em produção pelo E2E, não testar componente que não existe, não baixar o piso de cobertura.
- **Arquivos e objetos:** src/pages/__tests__/ (novos); src/hooks/__tests__/useJornadaOnboarding.test.ts e useVinculos.test.ts (novos); `e2e/authenticated/modulos-criticos.spec.ts`; e2e/authenticated/admissao-fluxo.spec.ts e e2e/public/contratacao.spec.ts (novos)
- **Checklist de conclusão:**
  - [ ] ls src/pages/__tests__ mostra 1 arquivo novo para cada uma das 13 telas
  - [ ] npx vitest run src/pages src/hooks termina com 0 failed
  - [ ] npx playwright test --list mostra 13 rotas novas em modulos-criticos e os 2 specs novos
  - [ ] Job Playwright E2E da PR termina em success
  - [ ] SELECT count(*) FROM admissoes é igual antes e depois do run do E2E
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 39 IDs de E174 na seção 7 → resolvido (E174)
- **Evidência a anexar:** Link do run de CI com os totais de teste
- **Rollback:** Revert da PR (só testes)
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E175 — Remover configuração morta: monitoramento falso, Docker sem uso e ferramentas nunca ligadas

- **Rastreio:** `AUD-8-4`, `QA-299`, `AUD-10-4`, `AUD-20-2`, `infra-ci-d-0863`, `infra-ci-d-0717`, `infra-ci-d-0869`, `infra-ci-d-1029`, `infra-ci-d-1036`, `infra-ci-d-1050` e mais 67 (seção 7)
- **Onda · ordem:** 7 · depois de E116, E167 · paralelizável com E168, E169, E171, E172, E173, E174, E177, E178 e mais 5 (CSV)
- **Objetivo de negócio:** O repositório passa a mostrar só o que está ligado, e ninguém mais conta com painel, alerta ou release que não existe.
- **Tipo:** limpeza · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D31
- **Contexto mínimo:** monitoring/ é um conjunto de arquivos de exemplo com alvo fictício; docker/ tem 5 esqueletos; renovate, semantic-release, commitlint, stylelint, CodeClimate e Sonar têm arquivo de configuração sem execução; scripts/deploy.sh e rollback.sh só saem com erro. Há 146 arquivos scripts/_tmp-* versionados, donos dos 6 alertas CodeQL abertos. A produção é Vercel (docs/agentes/arquitetura.md). Dockerfile.prod foi consertado no #1468, mas nenhum workflow o constrói (QA-299).
- **Escopo, fazer:**
  1. Provar que cada arquivo não tem uso (busca em src, scripts, workflows e package.json) e anexar a lista
  2. Apagar monitoring/, docker/, as configurações sem execução, os 2 scripts de erro, o .orig e os scripts/_tmp-*
  3. Conforme D31: arquivar Dockerfiles, compose e nginx.conf em docs/_archive e fechar a PR #1865, ajustando securityHeadersParity.test.ts; ou mantê-los com build no CI
  4. Tirar do package.json autoprefixer, @lovable.dev/cloud-auth-js e @dnd-kit/sortable, se a busca confirmar zero uso
  5. Corrigir as linhas falsas de docs/LEVANTAMENTO_FUNCIONALIDADES.md (29, 65, 72, 78, 84, 86, 87) e DOCS_MONITORING.md
- **Escopo, NÃO fazer:** Não apagar src/components nem scripts chamados pelo CI, e não tocar em supabase/baseline.
- **Arquivos e objetos:** `monitoring/`; `docker/`; `renovate.json`; `release.config.js`; `releaserc.json`; `commitlint.config.js`; `stylelint.config.js`; `sonar-project.properties`; `scripts/deploy.sh`; `scripts/rollback.sh`; `scripts/_tmp-*`; `package.json`; `docs/LEVANTAMENTO_FUNCIONALIDADES.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de apagar os arquivos e o destino do Docker (D31)
  - [ ] Estado anterior registrado (versão no ar e, se houver dado, contagem de linhas) antes de aplicar
  - [ ] git ls-files 'scripts/_tmp-*' monitoring docker | wc -l = 0
  - [ ] API de code scanning: 0 alertas abertos em scripts/_tmp-*
  - [ ] npm ci && npm run build && npm run ci:verify terminam com código 0
  - [ ] 12 checks obrigatórios da PR = success
  - [ ] grep de next-themes, vaul, input-otp e embla em LEVANTAMENTO_FUNCIONALIDADES.md = 0 linhas
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 77 IDs de E175 na seção 7 → resolvido (E175)
- **Evidência a anexar:** Lista de arquivos com a busca de uso zero e consulta dos alertas CodeQL.
- **Rollback:** git revert da PR devolve todos os arquivos; nada em produção depende deles.
- **Se travar:** Sem resposta à D31: Fica como está até a E175; os itens de container continuam parados. Apareceu um uso real: tirar o item do lote, registrar onde é usado e seguir com o resto.

#### E176 — Fechar as frestas do CI: versões fixas, travas que faltam e cache abaixo de 3 GB

- **Rastreio:** `AUD-14-4`, `infra-ci-d-1526`, `infra-ci-d-1138`, `infra-ci-d-0852`, `infra-ci-d-0889`, `infra-ci-d-1230`, `infra-ci-d-1263`, `infra-ci-d-1555`, `infra-ci-d-0586`, `infra-ci-d-1257` e mais 107 (seção 7)
- **Onda · ordem:** 7 · depois de E167, E175 · paralelizável com E169, E170, E171, E172, E173, E174, E177, E178 e mais 5 (CSV)
- **Objetivo de negócio:** O robô de testes passa a barrar sozinho os defeitos que hoje só um leitor atento pegaria, e fica igual de um dia para o outro.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O Deno roda em v2.x flutuante (ci.yml:365 e canonical-edge-functions.yml:71,144). audit-db-search-path.mjs não reprova função SECURITY DEFINER sem search_path (hoje são 0). Nada confere console.log no pacote final nem a CSP de index.html:17. O Lighthouse aceita desempenho 0,5 e publica o relatório em endereço público. O cache do Actions tem 10,7 GB, para meta de 3.
- **Escopo, fazer:**
  1. Fixar Deno e npm exatos e trocar ${{ }} em run por env (ci.yml:551-559); no gitleaks, cancelar só em PR
  2. Travas novas com teste de caso ruim: SECURITY DEFINER sem search_path, console.log em dist, CSP do index.html igual à do vercel.json, projeto Supabase diferente do canônico no build, manifest.sha256 da baseline e lockfile adulterado
  3. Lighthouse: reusar o dist do Build, relatório em artefato e pisos no valor medido menos 5 pontos; budget de pacote no tamanho atual
  4. lint:ci com 0 avisos; build sem gerar PDF; resumo do smoke com URL e SHA
  5. Acertar registros errados de automation.config.json, labels.json, lint-staged, graph:setup e snapshot.py:1268; em gerar.mjs:676, ignorar variáveis do próprio CI; vigiar docs/agentes junto com AGENTS.md
  6. Apagar caches antigos e limitar as chaves
  7. CodeQL, Dependabot e exceções do npm audit: confirmar o que está ativo, tratar os alertas abertos e escrever a regra de exceção.
- **Escopo, NÃO fazer:** Não renomear checks obrigatórios, não baixar piso para passar e não unir os workflows canônicos.
- **Arquivos e objetos:** `.github/workflows/ci.yml`; `.github/workflows/canonical-edge-functions.yml`; `.github/workflows/gitleaks.yml`; `scripts/audit-db-search-path.mjs`; `scripts/audit-edge-authz.mjs`; `lighthouserc.cjs`; `scripts/.bundle-budget.json`; `scripts/automation.config.json`; `package.json`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada na PR (quem/quando) antes de alterar workflows e apagar caches
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] Cada trava nova tem teste em que o caso ruim sai com código ≠ 0 (lista e run do CI)
  - [ ] grep "deno-version: v2.x" em .github/workflows = 0 linhas
  - [ ] npm run lint:ci com --max-warnings=0 termina com código 0
  - [ ] API de cache do Actions informa ≤ 3 GB após a limpeza
  - [ ] lighthouserc.cjs sem temporary-public-storage e run do Lighthouse na main = success
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 117 IDs de E176 na seção 7 → resolvido (E176)
- **Evidência a anexar:** Link do run do CI com os testes negativos e resposta da API de cache.
- **Rollback:** Reverter a PR; caches são recriados sozinhos.
- **Se travar:** Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E177 — Documentar as integrações como elas são e apagar os documentos de API que descrevem o que não existe

- **Rastreio:** `integracoe-0042`, `integracoe-0460`, `edge-funct-0362`, `edge-funct-0381`, `edge-funct-0390`, `edge-funct-0380`, `edge-funct-0220`, `edge-funct-0200`, `edge-funct-0285`, `edge-funct-0079` e mais 5 (seção 7)
- **Onda · ordem:** 7 · depois de E100, E117, E118, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E174, E175 e mais 10 (CSV)
- **Objetivo de negócio:** Quem for conectar ou consertar algo encontra a informação certa, sem perder tempo com documento falso.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** docs/INTEGRATIONS.md, INTEGRACOES.md e INTEGRATION.md são texto genérico. docs/api/ tem 37 arquivos com rotas GET/POST que não existem (ex.: docs/api/integracoes.md); a pasta tinha sido apagada na #310 e voltou na #965. docs/AUDIT_APIS_EXTERNAS.md:58-110 descreve Evolution em contêiner, ICP-Brasil e Gotenberg, que o sistema não usa. infra/runbooks/BRIDGE_PERFORMANCE.md lista como pendentes itens já resolvidos e manda configurar BRIDGE_TRUSTED_PROXY_HEADER, que nenhum código lê. docs/agentes/arquitetura.md:103 fala em 97 RPCs.
- **Escopo, fazer:**
  1. Reunir os três arquivos de integração num só docs/INTEGRACOES.md, com ficha por integração: Zapp/WhatsApp, Resend, push, gov.br, CEP/CNPJ, DeepSeek, Metabase, relógio de ponto, malha de eventos e APIs para outros sistemas. Cada ficha: para que serve, função, nomes das chaves, onde configurar, como testar, erro comum.
  2. Confirmar que docs/api/ não corresponde a rota real e apagá-la de novo; ajustar links.
  3. Corrigir AUDIT_APIS_EXTERNAS.md e retirar a constante gotenberg de _shared/safe-fetch.ts:106 e :179.
  4. Atualizar BRIDGE_PERFORMANCE.md: itens resolvidos com arquivo e linha, decisão de não ter cache de leitura, IP pelo último valor de x-forwarded-for.
  5. Atualizar docs/MAPA_API.md com todas as funções da main: autenticação, CSRF, validação e quem chama, tirando sincronizar-bitrix e migrate-helper; listar os arquivos que falam direto com o banco sem o gateway (IPBlockingTab, securityService, piiAccessLogService, useDataAccessLog, useTrilhaAuditoriaUnificada, useObservabilidadeDp, AdminSecurityPage) e o motivo.
  6. Marcar F2, F3, F9 e F10 de docs/auditoria/estado/08-edge-functions.md como superados, com prova atual.
  7. Trocar em docs/agentes/arquitetura.md:102-103 a contagem fixa pelo comando que a calcula.
- **Escopo, NÃO fazer:** Não criar OpenAPI nem cliente gerado. Não escrever valor de chave, endereço interno ou dado de pessoa. Não descrever falha de segurança aberta: citar o ID. Não mudar comportamento de código além de retirar a constante sem uso.
- **Arquivos e objetos:** `docs/INTEGRACOES.md`; `docs/INTEGRATIONS.md`; `docs/INTEGRATION.md`; `docs/api/`; `docs/AUDIT_APIS_EXTERNAS.md`; `docs/MAPA_API.md`; `docs/agentes/arquitetura.md`; `docs/auditoria/estado/08-edge-functions.md`; `infra/runbooks/BRIDGE_PERFORMANCE.md`; `supabase/functions/_shared/safe-fetch.ts`
- **Checklist de conclusão:**
  - [ ] `ls docs/api docs/INTEGRATIONS.md docs/INTEGRATION.md` devolve "No such file" para os três
  - [ ] `grep -rniE "gotenberg|BRy|Soluti" docs/AUDIT_APIS_EXTERNAS.md supabase/functions` devolve 0 linhas
  - [ ] `grep -c BRIDGE_TRUSTED_PROXY_HEADER infra/runbooks/BRIDGE_PERFORMANCE.md` devolve 0
  - [ ] O número de funções na tabela de docs/MAPA_API.md é igual ao de pastas com index.ts em supabase/functions
  - [ ] O verificador de links do repositório, ou grep por "docs/api/", não acha referência quebrada
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 15 IDs de E177 na seção 7 → resolvido (E177)
- **Evidência a anexar:** Diff dos documentos e saída dos comandos do checklist.
- **Rollback:** Reverter a PR.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E178 — Arrumar os documentos do Nine-Box e de SST e trocar roteiros manuais por um teste de segurança

- **Rastreio:** `avaliacao--0332`, `avaliacao--0333`, `avaliacao--0346`, `avaliacao--0366`, `avaliacao--0375`, `avaliacao--0378`, `avaliacao--0331`, `avaliacao--0171`, `avaliacao--0186`, `sst-saude--0019` e mais 44 (seção 7)
- **Onda · ordem:** 7 · depois de E159, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E174, E175 e mais 12 (CSV)
- **Objetivo de negócio:** Quem for mexer no sistema lê uma regra só e atual, e o isolamento entre empresas é provado por teste, não por roteiro nunca executado.
- **Tipo:** documentação · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D26
- **Contexto mínimo:** Há 20 arquivos ninebox*/NINEBOX* soltos em docs/, vários com o aviso "nada aqui foi executado" e alguns já descartados por decisão, mas ainda na main. Dois scripts SQL (auditoria e segurança) citam um roteiro de outubro e nunca rodaram contra as funções atuais; o caso 18 usa um feedback inexistente e não prova nada. Existe o ciclo HOMOLOG-NB em produção com 6 avaliações de teste e um colaborador de teste. docs/SAUDE_OCUPACIONAL.md tem 33 linhas genéricas.
- **Escopo, fazer:**
  1. Criar docs/desempenho/ com regras-operacao.md, conclusao-feedback.md, ciclos-persistencia-e-exclusao.md, fila-aprovacao-gestor.md, mapa-fontes.md e plano-finalizacao-historico.md, movidos dos atuais com git mv; no topo de cada um, a nota de que as migrations de 15/11/2026 endureceram as regras; trocar as citações a arquivos _tmp-* e tmp-integracao-ninebox pela migration 20261022090000 e registrar a regra decidida em D26.
  2. Remover fotos e roteiros obsoletos: NINEBOX-ESTABILIZACAO-PRODUCAO, aprovacao-gestor-implantacao, homologacao-aprovacao-real, RECUPERACAO-FEEDBACKS, HOMOLOGACAO-CANCELAMENTO-REAL, ninebox-homologacao, homologacao-funcional, implantacao-minima, validacao-banco.sql e os dois scripts de vínculo de conta; os demais ninebox* vão para docs/desempenho/. Conferir antes quem os cita (há referências em useNineboxHomologacao.ts e no spec ninebox-aprovacao). Isso também tira identificador pessoal dos documentos (ver avaliacao--0332).
  3. Mover os scripts para docs/desempenho/sql/, ambos em transação somente leitura ou com ROLLBACK, sem identificador real; acrescentar os casos de autoaprovação, ciclo e colaborador de empresas diferentes e exceção de homologação; reescrever o caso 18 com feedback real.
  4. Transformar os casos de segurança e a massa A/B/C (resultado 4,26) em um script que roda em Postgres descartável, com nome e pasta que scripts/tests/run-shard.sh descubra sozinho, para entrar no CI sem editar workflow.
  5. Rodar em produção só as consultas de leitura da auditoria e do inventário HOMOLOG-NB e anexar os números; propor ao dono, sem executar, manter ou limpar.
  6. Corrigir as linhas erradas: 07-componentes.md:58, anexo-C:203, prod-readiness.md:531 e :754 (1 policy), DESEMPENHO-LAYOUT-PROTEGIDO.md:5 e :176 (.clinerules para AGENTS.md) e a versão do baseline para 2.
  7. Reescrever docs/SAUDE_OCUPACIONAL.md com as telas e tabelas reais.
- **Escopo, NÃO fazer:** Não apagar dado de homologação. Não executar script de escrita em produção. Não remover a view vw_matriz_nine_box: registrar como passo separado da área de banco. Não colar identificadores ou nomes nos documentos.
- **Arquivos e objetos:** `docs/NINEBOX-OPERACAO-DEFINITIVA.md`; `docs/ninebox-mapa-fontes.md`; `docs/ninebox-plano-finalizacao.md`; `docs/ninebox-testes-seguranca.sql`; `docs/ninebox-auditoria-banco.sql`; `docs/protegido/desempenho-layout.baseline.json`; `docs/auditoria/estado/07-componentes.md`; `docs/SAUDE_OCUPACIONAL.md`
- **Checklist de conclusão:**
  - [ ] ls docs/ninebox* docs/NINEBOX* devolve 0 arquivos e ls docs/desempenho lista ao menos 6
  - [ ] grep -rnE "_tmp-validar|tmp-integracao-ninebox|clinerules" docs/desempenho docs/protegido devolve 0 linhas
  - [ ] grep -rnE "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}" docs/desempenho devolve 0 linhas
  - [ ] O script de segurança do Nine-Box roda em Postgres descartável com 0 falhas e inclui o caso de outra empresa
  - [ ] Contagens da auditoria (somente leitura) anexadas à PR
  - [ ] Links para os arquivos movidos resolvem: grep dos nomes antigos em src, e2e e scripts devolve 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 54 IDs de E178 na seção 7 → resolvido (E178)
- **Evidência a anexar:** Lista de arquivos movidos e removidos, saída do script e números das consultas.
- **Rollback:** git revert (os documentos continuam no histórico).
- **Se travar:** Sem resposta à D26: Seguir a (A); a função de validação continua guardada no banco, então voltar atrás é possível. Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E179 — Trocar a API e os guias inventados por referência gerada do código

- **Rastreio:** `outros-0595`, `outros-0630`, `outros-0372`, `outros-0128`, `outros-0342`, `AUD-7-5`, `outros-0345`, `outros-0346`, `outros-0349`, `outros-0334` e mais 16 (seção 7)
- **Onda · ordem:** 7 · depois de E167 · paralelizável com E168, E169, E170, E171, E173, E174, E178, E180 e mais 4 (CSV)
- **Objetivo de negócio:** Quem integra ou opera o sistema deixa de seguir endereços e telas que não existem.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** docs/api tem 37 arquivos (2.051 linhas) que descrevem um REST inexistente, como GET /relatorios e DELETE /relatorios/:id em docs/api/relatorios.md; eles tinham sido removidos na #310 e voltaram na #965. Em docs/guides, 31 dos 33 arquivos têm o mesmo corpo, só com o título trocado. A API real é a external-db-bridge mais as edge functions: inventario/estado/edges.json lista 79 com segredos lidos e chamadores, e docs/MAPA_API.md cobre cerca de 20.
- **Escopo, fazer:**
  1. Remover docs/api/*.md e os 31 guias iguais; conferir antes, por hash, que nenhum tem texto próprio. Preservar os 2 diferentes, corrigindo folha-pagamento.md.
  2. Criar scripts/docs/gerar-referencia-api.mjs que lê supabase/functions, config.toml e edges.json e grava docs/api/REFERENCIA.md: função, método, autenticação, corpo aceito (schema Zod quando houver) e quem chama.
  3. Gerar docs/api/openapi.yaml só para a bridge e as funções com schema Zod reconhecido; as demais entram com aviso "corpo não descrito".
  4. Escrever à mão, a partir do código da bridge: limites por minuto, erros (401/403/429/503), paginação, filtros aceitos e assinatura do webhook (x-timestamp + HMAC).
  5. Gerar um diagrama de entidades em Mermaid por domínio a partir de inventario/estado/banco.json, se ele tiver as chaves estrangeiras ⚠ confirmar.
  6. Script npm docs:api com opção --check que falha quando o arquivo está desatualizado.
- **Escopo, NÃO fazer:** Não publicar segredo, endereço interno sensível nem detalhe de falha aberta; não criar coleção Postman/Insomnia ou SDK; não mudar código das funções; não adicionar o check ao CI sem aprovação do dono.
- **Arquivos e objetos:** `docs/api/`; `docs/guides/`; `docs/MAPA_API.md`; `inventario/estado/edges.json`; `inventario/estado/banco.json`; scripts/docs/gerar-referencia-api.mjs (novo); `package.json`
- **Checklist de conclusão:**
  - [ ] Pontos ⚠ conferidos: resultado registrado no plano e decisão de fluxo (seguir, ajustar ou bloquear)
  - [ ] grep -rn "### GET /\|### DELETE /" docs/api retorna 0 linhas
  - [ ] Número de funções em REFERENCIA.md = número de pastas com index.ts em supabase/functions
  - [ ] node scripts/docs/gerar-referencia-api.mjs --check termina com código 0 e, com uma função fictícia a mais, com código 1
  - [ ] Hash do corpo dos guias restantes não se repete (uniq -d vazio)
  - [ ] openapi.yaml passa em validador OpenAPI 3 sem erro
  - [ ] Verificação de segredos do CI da PR termina verde
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 26 IDs de E179 na seção 7 → resolvido (E179)
- **Evidência a anexar:** Lista dos arquivos removidos com hash, saída do --check e do validador.
- **Rollback:** Reverter a PR; arquivos voltam do Git.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E180 — Marcar como histórico ou corrigir os documentos que anunciam entregas que não existem

- **Rastreio:** `outros-0635`, `outros-0634`, `outros-0632`, `outros-0600`, `outros-0633`, `outros-0642`, `outros-0625`, `outros-0610`, `relatorios-0464`, `relatorios-0361` e mais 60 (seção 7)
- **Onda · ordem:** 7 · depois de E167 · paralelizável com E168, E169, E171, E174, E175, E176, E179, E182 e mais 6 (CSV)
- **Objetivo de negócio:** Dono e agentes param de decidir por documentos que dizem "100% pronto" ou pedem o que já foi descartado.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Há 32 .md na raiz e 110 direto em docs/ (377 com subpastas). Continuam como atuais: docs/V17_CHECKLIST.md (116 services .real, nenhum existe), docs/AUDIT_REPORT.md e AUDIT_REPORT_V7.md (100%), docs/ANALISE_BACKEND_VS_FRONTEND.md (195/195), docs/LISTA_ARQUIVOS_PENDENTES_V13.md (944 pendentes), ROADMAP.md de 2025 e docs/RELEASE_NOTES.md com data de exemplo. BACKLOG_11_ITEMS.md diz que o Metabase foi removido, mas a edge metabase-embed existe. Os planos de 50 e 100 etapas têm caixas desmarcadas sem relação com o que foi entregue.
- **Escopo, fazer:**
  1. Criar docs/_archive/relatorios/ e mover para lá: V17_CHECKLIST, V17_INDEX, LISTA_ARQUIVOS_PENDENTES_V13, LEVANTAMENTO_FUNCIONALIDADES, ANALISE_BACKEND_VS_FRONTEND, AUDIT_REPORT*, ROADMAP (os dois), RELEASE_NOTES, AUDITORIA_SISTEMA_COMPLETA e relatórios soltos da raiz sem uso por script.
  2. Antes de mover, grep do nome em scripts, workflows, AGENTS.md e docs; ajustar links ou deixar arquivo-ponte.
  3. No topo de cada um: "Histórico em DD/MM; estado atual em inventario/estado e docs/qa/05-PROGRESSO.md".
  4. Na lista V13, registrar que as constantes e pastas ausentes foram descartadas por não terem uso.
  5. Cabeçalho "superado" nos planos E50, E51 e 100 etapas, em docs/auditoria/estado/01..11, nas auditorias de 10/09, em 01_FALHAS_E_GAPS, EXECUCAO_PLANO_100, REVISAO_* e MIGRATIONS_ORFAS_MURI §18.4, sem reescrever o conteúdo.
  6. Corrigir afirmação falsa nos que seguem ativos: BACKUP.md, ROTACAO_SEGREDOS.md, prod-readiness.md (contagem dos 78 itens), BACKLOG_11_ITEMS.md e PLANO_MELHORIAS.md.
- **Escopo, NÃO fazer:** Não apagar documento; não marcar etapa antiga como concluída sem prova; não mexer em docs/qa nem em docs/auditoria-design; não quebrar caminho lido por scripts (validate-plan-50.mjs lê os planos).
- **Arquivos e objetos:** `docs/V17_CHECKLIST.md`; `docs/V17_INDEX.md`; `docs/LISTA_ARQUIVOS_PENDENTES_V13.md`; `docs/AUDIT_REPORT.md`; `docs/AUDIT_REPORT_V7.md`; `docs/ANALISE_BACKEND_VS_FRONTEND.md`; `ROADMAP.md`; `docs/ROADMAP.md`; `BACKLOG_11_ITEMS.md`; `docs/BACKUP.md`; `docs/prod-readiness.md`; `docs/auditoria/`; `scripts/validate-plan-50.mjs`
- **Checklist de conclusão:**
  - [ ] git log --follow de cada arquivo movido mostra o histórico (movido com git mv)
  - [ ] grep -rlE "100% pronto|0 shells|944 arquivos" docs *.md só lista arquivos em docs/_archive
  - [ ] npm run audit:plan50 e o gate de automação local terminam com código 0
  - [ ] Cada documento superado listado na PR tem o cabeçalho (grep -L "Histórico\|Superado" na lista retorna vazio)
  - [ ] Busca de links para os arquivos movidos não encontra caminho quebrado
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 70 IDs de E180 na seção 7 → resolvido (E180)
- **Evidência a anexar:** Tabela arquivo → destino → motivo e saída dos comandos.
- **Rollback:** Reverter a PR; nada foi apagado.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E181 — Documentos de entrada certos: README, arquitetura, ADRs, CHANGELOG, índice e checador de links

- **Rastreio:** `AUD-7-2`, `AUD-7-3`, `AUD-7-4`, `AUD-1-4`, `outros-0538`, `outros-0607`, `outros-0608`, `outros-0541`, `outros-0645`, `outros-0629` e mais 23 (seção 7)
- **Onda · ordem:** 7 · depois de E167, E180 · paralelizável com E168, E169, E171, E172, E173, E174, E178, E184 e mais 3 (CSV)
- **Objetivo de negócio:** Um agente novo lê um só caminho confiável e não erra versão, deploy ou regra do projeto.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** docs/agentes/arquitetura.md lista React 19.2.8, Vite 8.1.4, Vitest 4.1.10 e Playwright 1.61.1; package.json tem 19.3.1, ^8.4.1, 5.1.2 e 1.65.2. O ADR 0001 diz React 18, o 0007 diz Cypress e os 0005/0006 descrevem um padrão Result cujo arquivo já foi removido. docs/INDEX.md aponta caminhos docs/docs inexistentes, um link mem:// e uma auditoria ausente. O CHANGELOG parou em 27/07/2026 e o README (35 linhas) em 27/09/2026. docs/SETUP.md e TROUBLESHOOTING.md são esqueletos.
- **Escopo, fazer:**
  1. Corrigir a tabela de versões e "self-hosted" em arquitetura.md; script scripts/docs/versoes.mjs que a compara com package.json.
  2. README: instalação, variáveis (.env.example), comandos, deploy, links canônicos; SETUP, CONTRIBUTING e TESTING_GUIDE curtos, coerentes com AGENTS.md e scripts reais; SCRIPTS_GUIDE sem os 9 scripts inexistentes.
  3. ADRs: atualizar 0001 e 0007, marcar 0005/0006 superados, criar índice e modelo e escrever os que faltam a partir de decisoes-e-gaps.md: npm único, bridge, migrations canônicas, deploy, isolamento por empresa e TypeScript < 6.1.
  4. Uma página de integrações (estado real, segredo por nome, como testar) no lugar das três duplicadas; COMPONENTS/COMPONENTES e DEVELOPMENT/DESENVOLVIMENTO unificados.
  5. SECURITY.md com as práticas já públicas; TROUBLESHOOTING com casos reais (CSRF, 429, RLS, deploy, PWA); guia de deploy e diagrama de componentes em ARCHITECTURE.md.
  6. CHANGELOG: gerar entradas a partir dos commits squash por script npm, ordenar versões e alinhar a versão do package.json.
  7. INDEX com links válidos, dono e data de verificação; script npm docs:links que falha em link relativo quebrado.
- **Escopo, NÃO fazer:** Não incluir falha aberta, segredo ou e-mail pessoal; não alterar .github/workflows (ligar os checks ao CI é pedido à infra, com aprovação do dono); não mudar regra de AGENTS.md; não escrever manual de usuário (D42).
- **Arquivos e objetos:** `README.md`; `docs/agentes/arquitetura.md`; `docs/adr/`; `CHANGELOG.md`; `docs/INDEX.md`; `CONTRIBUTING.md`; `SCRIPTS_GUIDE.md`; `docs/SETUP.md`; `docs/TESTING_GUIDE.md`; `docs/TROUBLESHOOTING.md`; `SECURITY.md`; `ARCHITECTURE.md`; `docs/INTEGRACOES.md`; `docs/INTEGRATION.md`; `docs/INTEGRATIONS.md`; scripts/docs/ (novo); `package.json`
- **Checklist de conclusão:**
  - [ ] npm run docs:links termina com código 0 e com link quebrado de propósito termina com 1
  - [ ] node scripts/docs/versoes.mjs termina com código 0
  - [ ] Todo "npm run X" citado em README, SCRIPTS_GUIDE e TESTING_GUIDE existe em package.json (script de conferência com 0 faltas)
  - [ ] grep -rn "Cypress\|React 18" docs/adr retorna 0 linhas fora de trecho marcado como superado
  - [ ] docs/adr/README.md lista todos os ADRs com status (contagem igual à de arquivos)
  - [ ] CHANGELOG.md tem a entrada de dezembro de 2026 no topo
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 33 IDs de E181 na seção 7 → resolvido (E181)
- **Evidência a anexar:** Saída dos três scripts e lista de documentos alterados.
- **Rollback:** Reverter a PR; só documentação e scripts de leitura.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E182 — Medir acessibilidade e largura de celular no teste de navegador, com linha de base que só desce

- **Rastreio:** `ui-ux-desi-1127`, `ui-ux-desi-0077`, `ui-ux-desi-0078`, `ui-ux-desi-0257`, `ui-ux-desi-0266`, `ui-ux-desi-0317`, `ui-ux-desi-1001`, `ui-ux-desi-1183`, `ui-ux-desi-0069`, `ui-ux-desi-1039` e mais 8 (seção 7)
- **Onda · ordem:** 7 · depois de E164, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E174, E177 e mais 6 (CSV)
- **Objetivo de negócio:** O CI reprova quando uma tela ganha erro novo de acessibilidade ou passa a rolar de lado no celular.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Não há axe no package.json, no eslint nem no e2e. O Lighthouse exige 0,8 de acessibilidade só em /login e /verificar-contrato (lighthouserc.cjs). O Playwright já tem os projetos public, authenticated e mobile-smoke; o public roda em PR e o completo roda na main, então dá para acrescentar testes sem tocar em workflow. O PLANO-150 deixou o axe só como proposta ao dono. Os itens de contraste, ARIA e WCAG da auditoria nunca foram medidos: sem número não há como dizer que passaram.
- **Escopo, fazer:**
  1. Instalar @axe-core/playwright como dependência de desenvolvimento.
  2. Criar e2e/public/acessibilidade.spec.ts (login, redefinir senha, verificar contrato) e e2e/authenticated/acessibilidade.spec.ts com 12 telas: dashboard, colaboradores, ficha, férias, folha, ponto, eSocial, benefícios, documentos, SST, relatórios e configurações.
  3. Gravar em e2e/acessibilidade-baseline.json a contagem de falhas sérias e críticas por tela; o teste falha se subir e pede para baixar o número quando cair.
  4. Criar em e2e/mobile um teste a 375 px que exige scrollWidth <= innerWidth nas mesmas telas.
  5. No teste do /login, abrir com idioma do navegador en-US e falhar em qualquer pageerror: cobre o "Incorrect locale information" do u1039.
- **Escopo, NÃO fazer:** Não alterar workflow nem lighthouserc.cjs. Não corrigir cor ou espaçamento aqui: cada falha vira nota na etapa E0NN certa do PLANO-150. Não usar dado real de colaborador.
- **Arquivos e objetos:** `package.json`; `e2e/public/acessibilidade.spec.ts`; `e2e/authenticated/acessibilidade.spec.ts`; `e2e/mobile/largura-celular.spec.ts`; `e2e/acessibilidade-baseline.json`; `playwright.config.ts`
- **Checklist de conclusão:**
  - [ ] `npx playwright test --project=public acessibilidade` termina com 0 falhas
  - [ ] Run do E2E na main lista as 12 telas com a contagem de cada uma
  - [ ] Prova negativa: retirar o rótulo de um campo do /login faz o teste falhar (link do run)
  - [ ] O teste de 375 px roda em 12 telas e lista as que estouram
  - [ ] Abrir /login em en-US registra 0 pageerror
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 18 IDs de E182 na seção 7 → resolvido (E182)
- **Evidência a anexar:** Tabela de falhas por tela na descrição da PR e o link dos dois runs.
- **Rollback:** Reverter a PR; só há arquivos de teste e uma dependência de desenvolvimento.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E183 — Corrigir a documentação de tela que declara peças inexistentes e publicar o catálogo real

- **Rastreio:** `ui-ux-desi-0999`, `ui-ux-desi-1023`, `ui-ux-desi-1015`, `ui-ux-desi-1017`, `ui-ux-desi-1018`, `ui-ux-desi-1252`, `ui-ux-desi-1353`, `ui-ux-desi-1376`, `ui-ux-desi-1461`, `ui-ux-desi-0432` e mais 57 (seção 7)
- **Onda · ordem:** 7 · depois de E166, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E174, E177 e mais 5 (CSV)
- **Objetivo de negócio:** Quem ler os documentos encontra só o que existe, com o caminho do arquivo.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** AUDITORIA_SISTEMA_COMPLETA.md:248 fala em 139 stories e não há Storybook. AUDIT_REPORT_V7.md:45-121 declara 15 telas de celular, 20 peças de acessibilidade e 142 stories. CRUD_README.md descreve 18 funções, como useCRUD, que não existem. HOOKS.md cita usePagination e useFilter. LEVANTAMENTO_FUNCIONALIDADES.md chama de roxa a cor principal, que é limão, e lista animações sem CSS. ACCESSIBILITY.md afirma ter axe automatizado. DESEMPENHO-LAYOUT-PROTEGIDO.md:5,176 cita .clinerules inexistente, e dois documentos citam `npm run test:e2e:layout`, que não existe.
- **Escopo, fazer:**
  1. Pôr no topo de cada relatório antigo a faixa "Histórico: números não conferem com o código" e o link para o documento vigente, sem reescrever o corpo.
  2. Reescrever CRUD_README.md com o que existe: EntityPageContainer, DataTableToolbar, useGenericCrud, useSavedFilters e ConfirmDialog.
  3. Refazer HOOKS.md a partir de src/hooks e corrigir cores e animações no LEVANTAMENTO.
  4. Unir COMPONENTS.md e COMPONENTES.md num só docs/COMPONENTES.md por família: formulário, tabela, janela, gráfico, navegação, aviso, exibição, layout e ícones, com arquivo e exemplo real.
  5. Marcar MIGRATION_GUIDE.md como feito: package.json já usa react-router-dom 7 e zod 4.
  6. Trocar .clinerules e test:e2e:layout por `npm run verificar:layout`.
  7. Criar um teste inventario-docs-ui.test.mjs que falha se caminho src/ citado em COMPONENTES.md ou HOOKS.md não existir.
- **Escopo, NÃO fazer:** Não criar peça só para o documento ficar verdadeiro. Não duplicar o PADRAO-ALVO.md: apontar para ele.
- **Arquivos e objetos:** `CRUD_README.md`; `docs/HOOKS.md`; `docs/COMPONENTES.md`; `docs/COMPONENTS.md`; `docs/LEVANTAMENTO_FUNCIONALIDADES.md`; `docs/AUDIT_REPORT_V7.md`; `docs/ACCESSIBILITY.md`; `MIGRATION_GUIDE.md`
- **Checklist de conclusão:**
  - [ ] `node --test scripts/tests/inventario-docs-ui.test.mjs` passa e falha com um caminho inventado
  - [ ] `rg -n "useCRUD|useFulltextSearch|useVersioning" CRUD_README.md docs/HOOKS.md` devolve 0 linhas
  - [ ] `rg -n "test:e2e:layout|\.clinerules" docs/protegido docs/ninebox-aprovacao-gestor-ui.md docs/ESCALA-GLOBAL-DESIGN-SYSTEM.md` devolve 0 linhas
  - [ ] COMPONENTES.md tem as 9 famílias e cada uma cita ao menos 1 arquivo de src
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 67 IDs de E183 na seção 7 → resolvido (E183)
- **Evidência a anexar:** Saída do teste novo e a lista dos documentos marcados como histórico.
- **Rollback:** Reverter a PR.
- **Se travar:** Fonte divergente do código: vale o código; anotar em "Achados fora de escopo".

#### E184 — Entregar a PR #1864: E2E logado só de leitura barrando merge e portão de segundo fator exercitado

- **Rastreio:** `QA-269`, `QA-282`, `testes-qua-0001`, `testes-qua-0007`, `testes-qua-1412`, `testes-qua-1554`, `testes-qua-1754`, `testes-qua-1802`, `testes-qua-1792`, `testes-qua-1517` e mais 26 (seção 7)
- **Onda · ordem:** 7 · depois de E167 · paralelizável com E169, E170, E171, E172, E173, E174, E175, E176 e mais 9 (CSV) · externo: PR #1864
- **Objetivo de negócio:** Tela logada quebrada e falha no segundo fator são pegas antes do merge, não depois de publicadas.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D32
- **Contexto mínimo:** O E2E logado só roda depois do merge (e2e.yml:111-119) e está verde em 14 dos últimos 15 pushes na main. A PR #1864, aberta, cria o projeto somente-leitura, a guarda e mfa-gate.spec.ts (etapas QA 269 e 282). Hoje o job usa VITE_E2E_BYPASS_MFA (e2e.yml:149), então o portão nunca é testado. Só há 2 perfis (admin e não-admin), auth.setup.ts tem e-mail padrão embutido e alguns testes públicos são pulados em silêncio porque leem VITE_SUPABASE_ANON_KEY em vez da chave publicável.
- **Escopo, fazer:**
  1. Atualizar a #1864 com a main, resolver conflitos e comparar com o resgate #1934, fechando a que sobrar.
  2. audit-checklist: registrar o ouvinte de console antes de abrir a página e falhar se houver erro; apagar as cópias soltas e2e/audit-checklist.spec.ts e e2e/fuzz-testing.spec.ts, que nenhum projeto roda.
  3. mfa-gate: sem bypass, /admin/* exige o segundo fator; sessão expirada e fator inconsistente voltam ao login.
  4. Unificar o nome da chave em api-auth-errors.spec.ts e reset-password*.spec.ts; no CI, falta de variável reprova em vez de pular. Sem Mailosaur configurado, remover o teste que depende dele.
  5. Remover o e-mail padrão de e2e/auth.setup.ts e criar os perfis RH e gestor com scripts/provision-e2e-users.mjs, conferindo que nenhum tem papel a mais.
  6. Acrescentar os testes de segurança vizinhos: rota admin sem segundo fator, upload de certificado por não-admin e tabela proibida pela bridge, e o laço rota x papel.
  7. Depois de 3 execuções verdes, incluir o check no ruleset.
- **Escopo, NÃO fazer:** Não dar a código de PR credencial que escreve. Não rodar PR de fork ou Dependabot com segredo. Não desligar o E2E pós-merge.
- **Arquivos e objetos:** `.github/workflows/e2e.yml`; `playwright.config.ts`; `e2e/authenticated/audit-checklist.spec.ts`; `e2e/audit-checklist.spec.ts`; `e2e/fuzz-testing.spec.ts`; `e2e/auth.setup.ts`; `e2e/public/api-auth-errors.spec.ts`; `scripts/provision-e2e-users.mjs`; `infra/github/ruleset-main.json`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar workflow, contas de teste e ruleset
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] `npx playwright test --list --project=authenticated-readonly` lista pelo menos 4 arquivos
  - [ ] Run de PR mostra o job somente-leitura verde e a guarda recusando uma escrita de prova
  - [ ] mfa-gate.spec.ts passa em job sem VITE_E2E_BYPASS_MFA
  - [ ] API do ruleset 21934736 lista o novo check
  - [ ] `grep -c "@teste.local" e2e/auth.setup.ts` devolve 0
  - [ ] Relatório público do CI mostra 0 testes pulados por variável ausente
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 36 IDs de E184 na seção 7 → resolvido (E184)
- **Evidência a anexar:** Links dos 3 runs verdes, saída da guarda e JSON do ruleset.
- **Rollback:** Retirar o check do ruleset primeiro e depois reverter a PR; desativar as contas novas.
- **Se travar:** Sem resposta à D32: Atualizar a PR e rodar como aviso, sem bloquear publicação. Se a pendência externa (PR #1864) seguir aberta nos mesmos arquivos: não abrir outra por cima, marcar ⛔ e avisar. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E185 — Testes que reprovam erro de valor: edges fiscais, calculadora, desligamento e contabilidade

- **Rastreio:** `esocial-fi-0017`, `esocial-fi-0347`, `esocial-fi-0377`, `esocial-fi-0424`, `esocial-fi-0425`, `esocial-fi-0426`, `esocial-fi-0428`, `rescisao-d-0027`, `rescisao-d-0142`, `rescisao-d-0176` e mais 18 (seção 7)
- **Onda · ordem:** 7 · depois de E034, E044, E065, E092, E093, E167, E184 · paralelizável com E168, E169, E170, E171, E172, E173, E175, E176 e mais 8 (CSV)
- **Objetivo de negócio:** Erro em imposto ou rescisão passa a ser pego antes de chegar à produção.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** dctfweb e fgts-digital só têm index.ts, sem teste do handler; gerar-guias e calcular-rescisao testam os módulos, não a autorização e a resposta. O CI já descobre sozinho todo *.test.ts em supabase/functions. O E2E da calculadora (22 linhas) só confere que a tela abre. Não há teste das páginas Desligamentos, Contabilidade e Canal, e o do eSocial cobre só o botão de SST. O envio individual em useESocial só tem teste de existência da função.
- **Escopo, fazer:**
  1. Extrair o handler onde for preciso e testar em Deno dctfweb, fgts-digital, gerar-guias e calcular-rescisao: 401, 403 de usuário comum e de outra empresa, 422, sucesso, repetição com a mesma chave, duplicidade.
  2. Em enviar-esocial, cobrir evento inexistente, indisponível (503) e já enviado; os casos de rejeição e recibo entram pelo registro manual.
  3. Teste de tela da calculadora com entradas conhecidas conferindo saldo, aviso, férias, 13º, multa e líquido.
  4. Testes das páginas DesligamentosPage, ESocialPage, ContabilidadePage e CanalContabilidadePage: carregando, vazio, erro e ação principal.
  5. Hook useESocial: sucesso e erro no envio, lote vazio e lote com falha total.
  6. E2E: cálculo de rescisão com valores conferidos; criar → calcular → homologar com dados de teste isolados; criar evento eSocial e registrar recibo; abrir contabilidade e exportar.
- **Escopo, NÃO fazer:** Não gravar em produção; não usar skip silencioso nem catch vazio; não mudar regra de negócio para o teste passar; não alterar workflows.
- **Arquivos e objetos:** `supabase/functions/dctfweb/`; `supabase/functions/fgts-digital/`; `supabase/functions/gerar-guias/`; `supabase/functions/calcular-rescisao/`; `src/pages/__tests__/`; `src/hooks/__tests__/useESocial.test.ts`; `e2e/authenticated/calculadora-rescisao.spec.ts`; `e2e/authenticated/esocial.spec.ts`
- **Checklist de conclusão:**
  - [ ] Existe ao menos 1 arquivo *.test.ts que importa o handler em cada uma das 4 edges
  - [ ] `deno test --allow-env --allow-read --allow-net supabase/functions/` com 0 failed
  - [ ] Trocar a multa de 40% por 30% em cópia local faz o teste da calculadora falhar (saída anexada)
  - [ ] `npx vitest run` dos arquivos novos com 0 falhas
  - [ ] Run do E2E com os cenários novos em "passed", não "skipped"
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 28 IDs de E185 na seção 7 → resolvido (E185)
- **Evidência a anexar:** Runs de CI e a prova de que o teste falha com valor errado.
- **Rollback:** Reverter a PR; só há arquivos de teste e extração sem mudança de comportamento.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E186 — Testar no navegador os fluxos de dinheiro: folha, holerite, férias, rescisão e desligamento

- **Rastreio:** `testes-qua-0008`, `testes-qua-1209`, `testes-qua-1210`, `testes-qua-1211`, `testes-qua-1293`, `testes-qua-1298`, `testes-qua-1541`, `testes-qua-1249`, `testes-qua-1376`, `testes-qua-1884` e mais 1 (seção 7)
- **Onda · ordem:** 7 · depois de E167, E184 · paralelizável com E168, E169, E170, E171, E173, E174, E175, E176 e mais 9 (CSV)
- **Objetivo de negócio:** Saber em cada publicação que o RH consegue calcular, fechar e pagar com o valor certo.
- **Tipo:** teste automatizado · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Os testes de folha e holerite só abrem a tela e conferem o título (modulos-criticos.spec.ts:8-17); post-cutover-smoke.spec.ts diz "mostra competência", mas não confere. calculadora-rescisao.spec.ts só verifica que campos e botão aparecem. ferias.spec.ts lista e filtra, sem solicitar nem aprovar. Não existe spec de desligamento, admissão até a folha ou benefício. A empresa sintética já recebe colaboradores e uma folha aberta em ensure-fixtures.mjs:117-133.
- **Escopo, fazer:**
  1. Ampliar ensure-fixtures.mjs: 3 colaboradores fictícios com salários de faixas diferentes, 1 benefício e folha aberta recriada a cada execução.
  2. folha.spec.ts: escolher competência (conferir na tela), calcular, conferir INSS, IRRF, FGTS e líquido, fechar, ver bloqueio de edição, reabrir com motivo e fechar de novo.
  3. holerite.spec.ts: gerar o holerite da folha fechada e comparar o líquido com o da folha.
  4. calculadora-rescisao: preencher dispensa sem justa causa e pedido de demissão e conferir saldo, 13º, férias, multa e líquido.
  5. ferias: solicitar como colaborador, aprovar como gestor e depois RH, e provar que o RH não aprova antes do gestor.
  6. desligamento.spec.ts: abrir, calcular, avançar etapas e parar antes do pagamento; benefício aparece no desconto; guia gerada aparece como estimativa ou calculada.
  7. O valor esperado vem de src/calculators importado no teste, nunca digitado. Isolar seletores em 1 arquivo por tela (e2e/paginas/).
- **Escopo, NÃO fazer:** Não transmitir eSocial, não pagar, não enviar e-mail/WhatsApp e não tocar em outra empresa além da sintética. Se o banco de teste de E085 já existir, rodar nele.
- **Arquivos e objetos:** `e2e/authenticated/calculadora-rescisao.spec.ts`; `e2e/authenticated/ferias.spec.ts`; `e2e/authenticated/post-cutover-smoke.spec.ts`; `scripts/e2e/ensure-fixtures.mjs`; `e2e/cleanup/seed-cleanup.spec.ts`; `src/components/folha/ReabrirFolhaDialog.tsx`; `src/components/folha/CalculoFolhaWizard.tsx`
- **Checklist de conclusão:**
  - [ ] `npx playwright test folha holerite desligamento ferias calculadora-rescisao --project=authenticated` termina com 0 failed e 0 skipped
  - [ ] folha.spec.ts confere 4 valores (INSS, IRRF, FGTS, líquido) com igualdade em centavos
  - [ ] Trocar uma alíquota em cópia local faz folha.spec.ts falhar
  - [ ] SQL: contagem de folhas alteradas em outras empresas durante o run = 0
  - [ ] SQL: 0 envios novos em esocial_transmissao_logs da empresa sintética
  - [ ] 3 execuções seguidas na main verdes
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 11 IDs de E186 na seção 7 → resolvido (E186)
- **Evidência a anexar:** Links dos 3 runs, relatório do Playwright e resultado das 2 consultas.
- **Rollback:** Reverter a PR; rodar a limpeza da empresa sintética.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E187 — Testar no navegador cadastro, admissão, ponto e documentos, e abrir todas as rotas uma vez

- **Rastreio:** `AUD-17-5`, `testes-qua-1208`, `testes-qua-1212`, `testes-qua-1213`, `testes-qua-1377`, `testes-qua-1861`, `testes-qua-1661`, `testes-qua-0826`, `testes-qua-1184`, `testes-qua-1657` e mais 32 (seção 7)
- **Onda · ordem:** 7 · depois de E167, E184 · paralelizável com E168, E169, E170, E171, E172, E173, E174, E177 e mais 3 (CSV)
- **Objetivo de negócio:** Tela em branco ou cadastro que não salva deixa de ser descoberto pelo usuário.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Há 125 endereços em inventario/estado/rotas.json e o E2E abre cerca de 8 com verificação. Não existe spec que crie colaborador, envie documento, bata ponto, monte workflow ou visite endereço inexistente. 10 testes de contratos, eSocial, colaborador e recrutamento se pulam quando falta dado (ex.: esocial.spec.ts:33 e :72, contratos.spec.ts:36). Não há nenhuma verificação automática de acessibilidade (axe ausente do package.json).
- **Escopo, fazer:**
  1. Completar os dados fictícios: 1 contrato, 1 evento eSocial com erro, 1 vaga com cartões em toda coluna; trocar os test.skip por falha. Rodar scripts/e2e/verify-seed.mjs antes da suíte. CPFs só de faixa marcada como fictícia, com checagem que reprova outro.
  2. varredura-rotas.spec.ts: ler rotas.json e, em cada rota do menu, exigir título, nenhum erro de página e não cair no login; imprimir rotas cobertas/total. Incluir "/" e endereço inexistente (tela 404 com volta).
  3. colaborador: criar, editar, inativar; voltar/avançar do navegador sem perder a tela.
  4. admissão/contratação digital: preencher, enviar e tratar campo inválido; documentos: enviar PDF, baixar e excluir.
  5. ponto no celular: bater com localização simulada e pedir ajuste; eSocial: reenviar o evento com erro com a resposta do governo simulada.
  6. workflows: criar/salvar, barrar ciclo, reordenar, ver registro, excluir; configurações: alterar, recarregar, conferir; portal do colaborador: ver só o próprio holerite; notificações: marcar como lida.
  7. axe em login, ponto, folha, férias, colaboradores, documentos, portal e dashboard: gravar a contagem atual de erros graves e reprovar se subir.
- **Escopo, NÃO fazer:** Não enviar nada ao governo, WhatsApp ou e-mail. Não corrigir acessibilidade aqui (vai para a área de telas). Teste de carga k6 fica adiado em D48.
- **Arquivos e objetos:** `scripts/e2e/ensure-fixtures.mjs`; `scripts/e2e/verify-seed.mjs`; `inventario/estado/rotas.json`; `e2e/authenticated/esocial.spec.ts`; `e2e/authenticated/contratos.spec.ts`; `e2e/mobile/ponto.spec.ts`; `src/components/workflows/WorkflowDesigner.tsx`; package.json (dependência @axe-core/playwright)
- **Checklist de conclusão:**
  - [ ] `grep -rn "test.skip(" e2e/authenticated | grep -v homolog | wc -l` devolve 0
  - [ ] Log da varredura mostra 100% das rotas do menu abertas e 0 erro de página
  - [ ] Specs de colaborador, documentos, contratação, workflow e notificações passam 3 vezes seguidas na main
  - [ ] Rota inexistente mostra a página 404 com link de volta
  - [ ] Arquivo de referência do axe versionado e run com contagem igual ou menor
  - [ ] `node scripts/e2e/verify-seed.mjs` termina com código 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 42 IDs de E187 na seção 7 → resolvido (E187)
- **Evidência a anexar:** Links dos runs, log de cobertura de rotas e arquivo de referência do axe.
- **Rollback:** Reverter a PR e limpar os dados fictícios da empresa sintética.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E188 — Medir a cobertura real, pôr piso nos módulos de dinheiro e ligar ou apagar checagens paradas

- **Rastreio:** `AUD-17-1`, `testes-qua-0083`, `testes-qua-1504`, `testes-qua-1550`, `testes-qua-1539`, `AUD-12-3`, `AUD-15-5`, `testes-qua-1351`, `testes-qua-2069`, `testes-qua-1823` e mais 27 (seção 7)
- **Onda · ordem:** 7 · depois de E084, E167 · paralelizável com E169, E170, E171, E172, E173, E174, E177, E178 e mais 5 (CSV)
- **Objetivo de negócio:** O número de qualidade mostrado passa a ser verdadeiro e só pode subir onde erro custa dinheiro.
- **Tipo:** CI/infra · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D33
- **Contexto mínimo:** vitest.config.ts não tem coverage.include, então arquivo nunca importado por teste não entra na conta: os 78,14% de linhas anotados em 07/12 podem estar inflados. O piso é geral (72/57/61/68), sem exigência maior para folha, rescisão ou CNAB, e o ADR 0004:16 promete 80%. Há checagens que ninguém roda: sw-routing.test.mjs, verificar:layout, commitlint, stylelint, sonar e o Renovate, que duplica o Dependabot. `gerar-rotas.mjs --check` reprova hoje (rotas.json desatualizado).
- **Escopo, fazer:**
  1. Acrescentar coverage.include src/**/*.{ts,tsx} e o formato lcov; medir uma vez e gravar o piso geral 1 ponto abaixo do medido.
  2. Piso por pasta conforme D33: calculators 90%; services de folha, rescisão, férias e CNAB, contexts/auth 80%; components, hooks, pages e lib no valor medido.
  3. Ligar no CI: scripts/tests/sw-routing.test.mjs, `npm run verificar:layout` e gerar-rotas --check, regenerando rotas.json antes.
  4. commitlint: validar o título da PR ou apagar a config; stylelint e sonar-project.properties: apagar (sem dependência nem job); Renovate: apagar renovate.json e ficar com Dependabot.
  5. Gates escritos e soltos (audit-edge-authz, audit-schema-drift, k6, provision): registrar em scripts/automation.config.json quais rodam e onde; corrigir os 3 chamadores errados.
  6. Scripts npm que os documentos citam: criar test:images:local/pipeline/http e test:e2e:layout.
  7. Corrigir documentos: ADR 0004 e TESTING_GUIDE (piso real e MSW sem uso), E2E_TESTING (porta 4173, repetição só na main), ARCHITECTURE:124 (test:bridge não existe), 02_MATRIZ_TESTES_E2E com números atuais, CRUD_README e CONTRIBUTING (.lintstagedrc.json).
- **Escopo, NÃO fazer:** Não baixar piso para passar, não escrever teste vazio para subir número e não perseguir 95-100%. Não incluir ferramenta paga.
- **Arquivos e objetos:** `vitest.config.ts`; `.github/workflows/ci.yml`; `scripts/tests/sw-routing.test.mjs`; `inventario/estado/rotas.json`; `renovate.json`; `stylelint.config.js`; `sonar-project.properties`; `commitlint.config.js`; `docs/adr/0004-testing-strategy.md`; `package.json`; `ARCHITECTURE.md`
- **Checklist de conclusão:**
  - [ ] Aprovação do dono registrada (quem/quando) antes de aplicar mudanças em .github e nos pisos
  - [ ] Configuração anterior registrada na PR antes de aplicar
  - [ ] `grep -n "include" vitest.config.ts` mostra src/** dentro de coverage
  - [ ] `npm run test:coverage` termina com código 0 e o resumo lista piso por pasta
  - [ ] `node scripts/inventario/gerar-rotas.mjs --check` termina com código 0
  - [ ] Run do CI mostra sw-routing e verificar:layout executados
  - [ ] `ls renovate.json stylelint.config.js sonar-project.properties` não encontra arquivo
  - [ ] `npm run` lista test:images:local e test:e2e:layout
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Deploy confirmado: primeiro run na base depois do merge em sucesso
  - [ ] Comportamento verificado em produção com consulta, log ou requisição real colada na PR
  - [ ] Inventário atualizado: os 37 IDs de E188 na seção 7 → resolvido (E188)
- **Evidência a anexar:** Resumo de cobertura antes/depois e link do run.
- **Rollback:** Reverter a PR; pisos e arquivos apagados voltam pelo git.
- **Se travar:** Sem resposta à D33: Corrigir só a medição e manter os pisos atuais, sem mudar o que barra publicação. Falta de acesso ao painel ou segredo ausente: listar só o nome do que falta, marcar ⛔ e pedir ao dono.

#### E189 — Cobrir telas, componentes e hooks que hoje não têm nenhum teste

- **Rastreio:** `colaborado-0492`, `integracoe-0309`, `integracoe-0310`, `outros-0443`, `ponto-jorn-0055`, `ponto-jorn-0302`, `ponto-jorn-0307`, `ponto-jorn-0310`, `seguranca--0158`, `seguranca--0323` e mais 72 (seção 7)
- **Onda · ordem:** 7 · depois de E084, E167 · paralelizável com E168, E169, E170, E171, E172, E173, E175, E176 e mais 11 (CSV)
- **Objetivo de negócio:** Uma tela que quebra, um botão que some ou uma consulta sem empresa aparece no teste, e não no uso do RH.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Páginas de jornada, turnos, divergências de ponto, clínicas, vínculos, login e administração não têm teste próprio, nem os campos de CEP, CNPJ, telefone, máscara e data. ErrorBoundary, MfaGate e AppError também não. A lista exata está nos IDs.
- **Escopo, fazer:**
  1. Regressões: useDesligamentos, useBeneficios e useWebhooksAvancados não consultam sem empresa; soltar cartão em Concluída/Cancelada no kanban de admissões; usePermissions em carregamento nega; useFolha criar/fechar; colaboradorService atualizar.
  2. Hooks sem teste: useVinculos, useJornadaOnboarding, useAlertasPreditivos e useAfastamentos.
  3. Componentes com regra: campos CEP, CNPJ, telefone, máscara e data; paginação; busca global; erro com "tentar de novo"; Header e MainLayout; ErrorBoundary; AppError; ThemeProvider; motionMode.
  4. Páginas (carregando, erro, vazio e ação principal): Folha, Desligamentos, Férias, Documentos, Contratação, Jornadas, Turnos, Divergências de ponto, Clínicas, Vínculos, Promo Brindes, Auditoria, Login, retorno de login, Segurança, Controle de Acesso e Configurações.
- **Escopo, NÃO fazer:** Não testar peça visual de base (cartão, tabela, separador). Não alterar comportamento: divergência vira correção separada. Não repetir página que outra etapa já cobriu.
- **Arquivos e objetos:** `src/pages/__tests__/`; `src/components/__tests__/`; `src/hooks/__tests__/`; `src/errors/ErrorBoundary.tsx`; `src/components/ui/cep-input.tsx`
- **Checklist de conclusão:**
  - [ ] Existem e passam testes de cep-input, cnpj-input, phone-input e ErrorBoundary
  - [ ] AdmissoesKanban.test.tsx tem casos para Concluída e Cancelada
  - [ ] Cada página citada tem arquivo em src/pages/__tests__ com caso de erro e de vazio (lista página × arquivo na PR)
  - [ ] `npm run test` termina com 0 falhas e `npm run audit:ratchet-weak` com código 0
  - [ ] PR mergeada na base com CI verde (link)
  - [ ] Inventário atualizado: os 82 IDs de E189 na seção 7 → resolvido (E189)
- **Evidência a anexar:** Saída do vitest e tabela página × arquivo de teste.
- **Rollback:** Reverter a PR; só arquivos de teste mudam.
- **Se travar:** Teste novo revela defeito real: não ajustar o teste; anotar o defeito em "Achados fora de escopo" e deixar o caso marcado com o ID.

#### E190 — Verificar a onda 7 (Provar e documentar) antes de liberar o fechamento

- **Rastreio:** os 1122 IDs das etapas E168 a E189; amostra: `QA-044`, `AUD-4-2`, `AUD-4-6`, `banco-migr-0147`, `beneficios-0019`, `esocial-fi-0210`, `admissao-o-0008`, `AUD-10-4`, `AUD-14-4`, `edge-funct-0079`, `avaliacao--0136`, `AUD-7-5`
- **Onda · ordem:** 7 · depois de todas da onda (E168–E189) · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que o ganho da onda existe de verdade: testes barram o erro antes da publicação, e os documentos dizem o que o sistema faz hoje.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A onda tem 22 etapas (E168 a E189). Quem executou não verifica o próprio trabalho: esta etapa é feita por outro agente, só leitura.
- **Escopo, fazer:**
  1. Conferir, etapa por etapa, status, PR, deploy e evidência; abrir a evidência, não confiar na marca.
  2. Repetir em produção ou no banco de teste as provas da lista abaixo e colar o resultado.
  3. Etapa ⛔ ou ↩: registrar o motivo, o efeito nas ondas seguintes e se alguma dependência precisa mudar.
  4. Conferir CI, erros novos e rotinas agendadas desde o início da onda.
- **Escopo, NÃO fazer:** Não corrigir nada aqui: defeito encontrado vira etapa reaberta (se for da onda) ou linha em "Achados fora de escopo".
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Todas as 22 etapas estão ✅, ⛔ com motivo ou ↩ com motivo (0 em branco)
  - [ ] Os testes no navegador da onda rodam verdes 3 vezes seguidas
  - [ ] Restauração do esquema do zero com 0 diferença fora da lista de ruído
  - [ ] Checador de links dos documentos com 0 link quebrado
  - [ ] Resultado registrado no plano e decisão de fluxo escrita: seguir, seguir com ressalva ou parar
- **Evidência a anexar:** Tabela etapa × prova × resultado, com links e saídas de consulta sem dado pessoal.
- **Rollback:** Não se aplica: só leitura. Se a decisão for parar, as etapas da onda seguinte ficam ⛔ até a causa ser resolvida.
- **Se travar:** Prova que não pode ser repetida: marcar a etapa correspondente como não verificada, dizer por quê e não liberar as que dependem dela.

### Fechamento

> Conferir o que foi feito, corrigir o inventário e decidir o próximo ciclo.

#### E191 — Corrigir os documentos de acompanhamento que a auditoria achou falsos ou vencidos

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `QA-061`, `QA-062`, `VA-24`, `AUD-4-7`
- **Onda · ordem:** fechamento · depois de E190 · paralelizável com nenhuma
- **Objetivo de negócio:** Quem abrir o repositório lê o estado real, e não uma promessa antiga.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As ondas corrigem os documentos de cada assunto. Sobram os de acompanhamento: docs/qa/05-PROGRESSO.md, docs/agentes/decisoes-e-gaps.md, docs/prod-readiness.md e o índice, que ainda podem dizer "feito" ou "falta" sobre itens que mudaram.
- **Escopo, fazer:**
  1. Ler os 4 documentos e marcar cada afirmação de estado.
  2. Conferir cada uma com a evidência da etapa correspondente ou com o código.
  3. Corrigir a linha ou marcar como histórico com data e link.
  4. Rodar o checador de links.
- **Escopo, NÃO fazer:** Não reescrever histórico: o que valia na época fica, com a data. Não anunciar como pronto o que está ⛔.
- **Arquivos e objetos:** `docs/qa/05-PROGRESSO.md`; `docs/agentes/decisoes-e-gaps.md`; `docs/prod-readiness.md`; `docs/INDEX.md`
- **Checklist de conclusão:**
  - [ ] Cada afirmação "concluído" dos 4 documentos tem link para PR ou etapa
  - [ ] 0 link quebrado nos 4 documentos
  - [ ] As 16 etapas de QA abertas em 25/12 têm estado novo com prova
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Tabela afirmação × prova e saída do checador.
- **Rollback:** Reverter a PR.
- **Se travar:** Afirmação sem prova possível: escrever "não verificado" e o motivo.

#### E192 — Reconciliar o inventário: cada item da auditoria com o estado final e a prova

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `DP-0156`, `VA-59`, `QA-152`, `AUD-6-7`
- **Onda · ordem:** fechamento · depois de E191 · paralelizável com nenhuma
- **Objetivo de negócio:** Os 8.155 itens abertos deixam de ser uma lista morta: cada um tem fim ou motivo.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** O inventário vive em três auditorias (29/11, 05/12 e 14/12). As etapas marcam os IDs que fecham; falta juntar tudo num lugar só e achar os que ficaram sem marca.
- **Escopo, fazer:**
  1. Gerar por script o estado final de cada ID a partir do CSV do plano e da matriz.
  2. Conferir por amostra de 5% (mínimo 100 IDs) se a prova sustenta o estado.
  3. IDs de etapa ⛔ ou ↩ voltam a "aberto", com o motivo.
  4. Gravar o arquivo final e apontar para ele nas três auditorias.
- **Escopo, NÃO fazer:** Não editar as linhas originais das auditorias: acrescentar o arquivo novo e o link. Não fechar ID sem prova.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/inventario-final.csv (novo); `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.csv`; `docs/auditoria/RECONFERENCIA_2026-12-05/README.md`
- **Checklist de conclusão:**
  - [ ] inventario-final.csv tem exatamente os IDs da matriz (diferença 0)
  - [ ] Amostra de 5% conferida, com a taxa de erro escrita; acima de 2%, a conferência vira total
  - [ ] Contagem por estado publicada no plano
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Saída do script e planilha da amostra.
- **Rollback:** Reverter a PR.
- **Se travar:** IDs duplicados entre auditorias com estados diferentes: vale o mais recente com prova; listar os casos.

#### E193 — Rever com o dono o que foi adiado, um grupo por vez

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `QA-050`, `QA-054`, `outros-0654`, `outros-0659`
- **Onda · ordem:** fechamento · depois de E192 · paralelizável com nenhuma
- **Objetivo de negócio:** Adiado não vira esquecido: cada grupo ganha destino novo ou sai da lista.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D48
- **Contexto mínimo:** Os itens adiados estão na seção 8 do plano, por decisão e por área, cada um com o motivo. Vários dependiam de volume, contrato ou uso que pode ter mudado durante a execução.
- **Escopo, fazer:**
  1. Montar uma página por grupo: o que é, o que mudou desde 25/12, custo e recomendação.
  2. Pedir ao dono: entra no próximo ciclo, continua adiado ou descarta.
  3. Registrar a resposta com data e atualizar a matriz.
- **Escopo, NÃO fazer:** Não começar item adiado nesta etapa. Não recomendar por estar "quase pronto": só por uso ou risco.
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; `docs/agentes/decisoes-e-gaps.md`
- **Checklist de conclusão:**
  - [ ] Os 12 grupos têm resposta com data ou a marca "sem resposta: continua adiado"
  - [ ] Matriz atualizada com a nova situação
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Tabela grupo × resposta × data.
- **Rollback:** Resposta nova substitui a anterior, com data.
- **Se travar:** Sem resposta: continua adiado; nada é descartado por silêncio.

#### E194 — Conferir por amostra os itens excluídos do plano

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `testes-qua-1691`, `seguranca--1231`, `DP-0157`, `DP-0158`
- **Onda · ordem:** fechamento · depois de E192 · paralelizável com nenhuma
- **Objetivo de negócio:** Garantir que nada útil saiu do plano por engano.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** A seção 8 lista os itens excluídos por já estarem resolvidos, substituídos, descartados ou sem ação. A decisão foi tomada lendo código e banco em 25/12; um erro de leitura aqui faria um item sumir.
- **Escopo, fazer:**
  1. Sortear 10% dos excluídos de cada motivo (semente fixa, escrita no documento).
  2. Reabrir o arquivo ou a consulta citada em cada um e confirmar.
  3. Item excluído por engano volta para a lista do próximo ciclo, com a prova.
- **Escopo, NÃO fazer:** Não corrigir o item encontrado. Não trocar a amostra depois de ver o resultado.
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.csv`; docs/plano-execucao-2026-12-25/amostra-excluidos.md (novo)
- **Checklist de conclusão:**
  - [ ] Amostra com semente, tamanho por motivo e resultado de cada ID
  - [ ] Taxa de erro por motivo escrita; acima de 3%, o motivo inteiro é relido
  - [ ] Itens recuperados listados com ID e prova
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** amostra-excluidos.md com as provas.
- **Rollback:** Reverter a PR.
- **Se travar:** Prova depende de painel sem acesso: marcar o ID como não verificado.

#### E195 — Reauditar o dinheiro: folha, benefícios, férias, rescisão, guias e pagamento

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `folha-paga-0738`, `esocial-fi-0022`, `VA-23`, `rescisao-d-0317`
- **Onda · ordem:** fechamento · depois de E190 · paralelizável com nenhuma
- **Objetivo de negócio:** Confirmar, com casos fechados, que ninguém recebe a mais nem a menos.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As ondas 1, 2, 3 e 6 mudaram o motor da folha, os encargos, as férias, a rescisão, as guias e o arquivo do banco. Cada etapa provou a sua parte; falta provar o conjunto.
- **Escopo, fazer:**
  1. Montar 6 casos completos com pessoas fictícias: admissão no meio do mês, férias com abono, afastamento, 13º, consignado com teto e rescisão.
  2. Calcular cada caso fora do sistema e pedir a conferência do contador.
  3. Rodar os casos no sistema, do cálculo ao arquivo do banco, sem enviar nada.
  4. Comparar centavo a centavo e explicar cada diferença.
- **Escopo, NÃO fazer:** Não usar dado de colaborador real. Não enviar arquivo ao banco nem evento ao governo. Não corrigir aqui.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/reauditoria-dinheiro.md (novo); `supabase/functions/calcular-folha/`; `src/calculators/`
- **Checklist de conclusão:**
  - [ ] 6 casos com valor esperado, valor do sistema e diferença de até R$ 0,01
  - [ ] Conferência do contador registrada (data, sem nome)
  - [ ] IDs reabertos listados (ou "nenhum")
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Planilha dos casos e saída do sistema.
- **Rollback:** Não se aplica: só leitura em banco de teste.
- **Se travar:** Contador sem resposta: publicar com a marca "sem conferência externa".

#### E196 — Reauditar acesso, trilha e dados pessoais nas áreas mexidas

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `AUD-3-3`, `AUD-3-5`, `VA-53`, `seguranca--1108`
- **Onda · ordem:** fechamento · depois de E190 · paralelizável com nenhuma
- **Objetivo de negócio:** Provar que cada papel vê e altera só o que deve, depois de todas as mudanças.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** As regras de acesso foram mexidas em várias etapas e por agentes diferentes. O teste automático cobre a matriz principal; esta etapa procura o que ficou entre uma etapa e outra.
- **Escopo, fazer:**
  1. Rodar a matriz papel × tabela × operação e a de rota × guarda e comparar com a de E001.
  2. Rodar os avisos de segurança do Supabase e os verificadores do repositório.
  3. Conferir a trilha: 10 ações sensíveis de teste geram 10 linhas com autor.
  4. Conferir uma exclusão e um acesso de titular (LGPD) com pessoa fictícia.
- **Escopo, NÃO fazer:** Não publicar detalhe de falha aberta: citar só o ID e avisar o dono em particular. Não corrigir aqui.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/reauditoria-acesso.md (novo); `scripts/audit-rls-tenant-open.mjs`; `scripts/audit-secdef-authz.mjs`
- **Checklist de conclusão:**
  - [ ] Matriz com 0 divergência fora das exceções aprovadas
  - [ ] Avisos de segurança de nível alto = 0 ou com exceção registrada
  - [ ] 10 de 10 ações sensíveis na trilha
  - [ ] IDs reabertos listados (ou "nenhum")
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Saída da matriz e contagens, sem descrever exposição.
- **Rollback:** Não se aplica: só leitura e banco de teste.
- **Se travar:** Achado grave: parar, avisar o dono em particular e não escrever no repositório.

#### E197 — Reauditar cadastro, admissão, ponto, SST, treinamento e telas

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `VA-07`, `VA-13`, `VA-32`, `VA-45`
- **Onda · ordem:** fechamento · depois de E190 · paralelizável com nenhuma
- **Objetivo de negócio:** Ver o sistema como o RH vê: começar, corrigir e terminar cada tarefa.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Muitos itens da auditoria eram telas que criavam e não editavam, ou mostravam sucesso sem gravar. Cada etapa corrigiu a sua; falta percorrer os fluxos inteiros.
- **Escopo, fazer:**
  1. Percorrer com usuário de teste 12 fluxos: cadastro, importação, admissão até o contrato, ponto do mês, ajuste, férias, atestado, documento com validade, EPI, CAT, treinamento e avaliação.
  2. Em cada um: criar, corrigir, desfazer e conferir o registro no banco.
  3. Repetir 4 deles no celular e só pelo teclado.
- **Escopo, NÃO fazer:** Não usar pessoa real. Não corrigir aqui.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/reauditoria-fluxos.md (novo)
- **Checklist de conclusão:**
  - [ ] 12 fluxos com resultado passo a passo: passou, falhou ou não existe
  - [ ] Registro no banco conferido por consulta em cada fluxo
  - [ ] 4 fluxos no celular e 4 no teclado com resultado
  - [ ] IDs reabertos listados (ou "nenhum")
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Tabela fluxo × passo, com capturas sem dado pessoal.
- **Rollback:** Apagar os registros fictícios criados, pelo próprio sistema.
- **Se travar:** Fluxo depende de item ⛔: registrar até onde vai e por quê.

#### E198 — Observar o sistema por 7 dias depois da última mudança

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `infra-ci-d-1000`, `testes-qua-1750`, `AUD-4-3`
- **Onda · ordem:** fechamento · depois de E195, E196, E197 · paralelizável com nenhuma
- **Objetivo de negócio:** Confirmar que tudo continua de pé sem ninguém empurrar.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Rotina, cópia de segurança, aviso e telemetria só se provam com o tempo. A comparação é com a linha de base registrada em E001.
- **Escopo, fazer:**
  1. Todo dia: rotinas, cópia de segurança, erros novos, tempo de resposta e verificações da main.
  2. No sétimo dia, comparar com a linha de base.
  3. Fazer um ensaio de volta de versão pela Vercel.
- **Escopo, NÃO fazer:** Não aplicar mudança do plano durante a janela, salvo correção urgente registrada.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/observacao-7-dias.md (novo); `docs/plano-execucao-2026-12-25/linha-de-base.md`
- **Checklist de conclusão:**
  - [ ] 7 linhas diárias preenchidas com número, não com "ok"
  - [ ] Rotinas com falha em 7 dias = 0
  - [ ] 7 cópias de segurança concluídas e 1 restaurada
  - [ ] Erros novos por dia menores ou iguais aos da linha de base
  - [ ] Tempo do ensaio de volta de versão registrado em minutos
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Tabela diária com consultas e links.
- **Rollback:** Não se aplica: observação.
- **Se travar:** Falha no meio: corrigir por etapa própria e recomeçar a contagem de 7 dias.

#### E199 — Publicar o relatório final de cobertura do plano

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `outros-0654`, `testes-qua-1691`, `VA-52`
- **Onda · ordem:** fechamento · depois de E192, E193, E194, E198 · paralelizável com nenhuma
- **Objetivo de negócio:** O dono vê em uma página o que foi pedido, o que foi entregue e o que ficou.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Todos os dados já existem no CSV, no inventário final e nas três reauditorias. O relatório só junta e explica em língua de negócio.
- **Escopo, fazer:**
  1. Contar etapas ✅, ⛔ e ↩ e itens fechados, adiados e reabertos, por área.
  2. Escrever 10 linhas de efeito no negócio, com número antes e depois.
  3. Listar o que não foi feito e por quê, sem suavizar.
  4. Listar as aprovações do dono usadas nas etapas R3, com data.
- **Escopo, NÃO fazer:** Não usar "100%" sem a conta ao lado. Não incluir nome de pessoa.
- **Arquivos e objetos:** docs/plano-execucao-2026-12-25/RELATORIO_FINAL.md (novo); `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Soma dos estados das etapas = 200
  - [ ] Soma dos estados dos itens = total da matriz
  - [ ] Toda etapa R3 concluída tem aprovação com data
  - [ ] Resumo com no máximo 10 linhas
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Script de contagem e o relatório.
- **Rollback:** Reverter a PR.
- **Se travar:** Números não fecham: publicar só depois de achar a diferença.

#### E200 — Encerrar o plano: triar os achados fora de escopo e abrir a lista do próximo ciclo

- **Rastreio:** apoia (fechados em outras etapas ou listados na seção 8): `infra-ci-d-0867`, `outros-0659`, `DP-0156`
- **Onda · ordem:** fechamento · depois de E199 · paralelizável com nenhuma
- **Objetivo de negócio:** O próximo ciclo começa de uma lista curta e verdadeira, e não de outra auditoria do zero.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Durante a execução os agentes anotam o que acharam e não corrigiram na seção 9. Itens reabertos e recuperados também precisam de destino.
- **Escopo, fazer:**
  1. Classificar cada achado: já resolvido, entra no próximo ciclo ou descartado com motivo.
  2. Juntar com os itens reabertos, os recuperados e os adiados que o dono puxou.
  3. Ordenar por efeito no negócio e entregar ao dono os 10 primeiros.
  4. Marcar o plano como encerrado, com data, e apagar as branches das etapas já mergeadas.
- **Escopo, NÃO fazer:** Não apagar branch de outro agente. Não começar o próximo ciclo aqui.
- **Arquivos e objetos:** `docs/plano-execucao-2026-12-25/PLANO_200_ETAPAS.md`; docs/plano-execucao-2026-12-25/proximo-ciclo.md (novo)
- **Checklist de conclusão:**
  - [ ] 0 linha da seção 9 sem destino
  - [ ] proximo-ciclo.md com origem (ID ou etapa) em cada linha
  - [ ] Cabeçalho do plano diz "encerrado em <data>"
  - [ ] Lista de branches do plano ainda abertas = 0 ou com motivo
  - [ ] PR mergeada na base com CI verde (link)
- **Evidência a anexar:** Seção 9 triada e lista nova.
- **Rollback:** Reabrir o plano por PR, com o motivo.
- **Se travar:** Achado sem dono claro: entra no próximo ciclo como pergunta ao dono.

## 7. Matriz de rastreabilidade

Cada um dos 8.155 itens abertos aparece uma única vez, aqui ou na seção 8. A mesma matriz, com uma linha por item, está em [matriz_rastreabilidade.csv](matriz_rastreabilidade.csv). Leitura: `banco-migr-` 0147, 0162 = `banco-migr-0147` e `banco-migr-0162`.

| Frente | Itens abertos | Em etapa | Adiados | Excluídos |
|---|---:|---:|---:|---:|
| Atualização de 14/12 (DP) | 163 | 71 | 12 | 80 |
| Atualização de 14/12 (VA) | 65 | 49 | 8 | 8 |
| Etapas de QA | 16 | 12 | 4 | 0 |
| Reconferência (AUD) | 93 | 71 | 11 | 11 |
| admissao-onboarding | 126 | 78 | 10 | 38 |
| avaliacao-ninebox-feedback | 129 | 90 | 12 | 27 |
| banco-migrations-rls | 628 | 450 | 59 | 119 |
| beneficios-descontos-consignado | 125 | 53 | 39 | 33 |
| colaboradores-cadastros-organizacao | 318 | 149 | 43 | 126 |
| documentos-contratos-assinatura | 144 | 72 | 31 | 41 |
| edge-functions-backend | 249 | 147 | 61 | 41 |
| esocial-fiscal-guias | 345 | 202 | 85 | 58 |
| ferias-afastamentos | 135 | 55 | 16 | 64 |
| folha-pagamento | 408 | 236 | 56 | 116 |
| infra-ci-deploy-observabilidade | 680 | 319 | 148 | 213 |
| integracoes-externas | 315 | 131 | 91 | 93 |
| outros | 464 | 206 | 118 | 140 |
| ponto-jornada | 266 | 123 | 41 | 102 |
| recrutamento-selecao | 28 | 11 | 8 | 9 |
| relatorios-dashboards-ia | 314 | 91 | 88 | 135 |
| rescisao-desligamento | 127 | 72 | 12 | 43 |
| seguranca-rbac-lgpd-auditoria | 585 | 314 | 84 | 187 |
| sst-saude-ocupacional | 88 | 54 | 22 | 12 |
| testes-qualidade | 1.344 | 311 | 154 | 879 |
| treinamentos | 125 | 59 | 50 | 16 |
| ui-ux-design-system-pwa | 875 | 196 | 472 | 207 |
| **Total** | **8.155** | **3.622** | **1.735** | **2.798** |

| Etapa | IDs que ela fecha |
|---|---|
| E005 (2) | `banco-migr-` 0597 · `infra-ci-d-` 0603 |
| E006 (9) | `AUD-11-` 3 · `esocial-fi-` 0155 · `folha-paga-` 0049, 0242, 0286, 0306, 0381, 0685, 0734 |
| E007 (14) | `AUD-4-` 7 · `banco-migr-` 0544, 0623, 0640, 0658, 0660, 1271, 1455, 1527, 1538, 1754 · `edge-funct-` 0063 · `seguranca--` 0074 · `testes-qua-` 1642 |
| E008 (12) | `AUD-4-` 3 · `AUD-6-` 7 · `DP-` 0068 · `banco-migr-` 0759, 0772, 0809, 0826, 0839, 1486, 1487 · `seguranca--` 0712 · `ui-ux-desi-` 1085 |
| E009 (23) | `infra-ci-d-` 0006, 0089, 0325, 0506, 0643, 0866, 0980, 0998, 1004, 1040, 1057, 1065, 1078, 1143, 1149, 1169, 1376, 1477, 1612, 1614, 1631 · `outros-` 0373 · `seguranca--` 0905 |
| E010 (37) | `QA-` 059 · `edge-funct-` 0471 · `infra-ci-d-` 0314, 0352, 0770, 0822, 1120, 1574 · `outros-` 0026, 0034 · `seguranca--` 0358, 0363, 0460, 0471, 0761, 0850, 0890, 0891, 0892, 0893, 0894, 0898, 0900, 0901, 0908, 0917, 0958, 1001, 1107, 1108, 1219, 1232, 1323, 1342, 1344 · `testes-qua-` 1609, 1679 |
| E011 (10) | `AUD-2-` 4 · `seguranca--` 0152, 0330, 0396, 0785, 0792, 0951, 1113, 1122, 1223 |
| E012 (2) | `AUD-2-` 2 · `seguranca--` 1114 |
| E013 (48) | `VA-` 53 · `banco-migr-` 0004, 0013, 0075, 0127, 0135, 0140, 0179, 0190, 0317, 0318, 0321, 0335, 0350, 0394, 0428, 0447, 0485, 0490, 0546, 0549, 0565, 0636, 0709, 0723, 0731, 0732, 0733, 0737, 0757, 0765, 0766, 0811, 1337, 1610, 1625, 1627, 1635, 1641, 1652, 1657, 1667, 1682, 1696, 1729 · `folha-paga-` 0826, 0914 · `ui-ux-desi-` 0926 |
| E014 (27) | `AUD-16-` 1 · `DP-` 0140 · `banco-migr-` 0503, 0504, 0505, 0513, 0548, 0551, 0555, 0560, 0706, 0736, 0740, 0771, 0786, 0789, 0872, 1550, 1595, 1642, 1688, 1720 · `infra-ci-d-` 1105, 1508 · `outros-` 0489 · `seguranca--` 0025, 0823 |
| E015 (19) | `AUD-16-` 3 · `AUD-3-` 3, 5 · `edge-funct-` 0472 · `seguranca--` 0017, 0355, 0372, 0374, 0656, 0716, 0719, 0720, 0725, 0828, 0864, 0949, 1340, 1346, 1370 |
| E016 (5) | `VA-` 11 · `esocial-fi-` 0527, 0528 · `rescisao-d-` 0145, 0158 |
| E017 (8) | `VA-` 13 · `admissao-o-` 0157, 0158, 0164, 0193 · `documentos-` 0114, 0119, 0215 |
| E018 (9) | `AUD-11-` 6 · `admissao-o-` 0081, 0084, 0115, 0117, 0129, 0224 · `outros-` 0653 · `rescisao-d-` 0125 |
| E019 (27) | `AUD-6-` 2 · `folha-paga-` 0316, 0371, 0460, 0461, 0467, 0469, 0471, 0473, 0476, 0482, 0505, 0518, 0520, 0525, 0526, 0527, 0528, 0529, 0530, 0531, 0532, 0533, 0535, 0536, 0590, 0907 |
| E020 (11) | `folha-paga-` 0357, 0496, 0506, 0507, 0508, 0510, 0512, 0513, 0537, 0724 · `seguranca--` 0745 |
| E021 (18) | `AUD-1-` 1 · `AUD-14-` 2 · `banco-migr-` 1500 · `folha-paga-` 0026, 0118, 0313, 0392, 0504, 0674, 0676, 0682, 0733, 0750, 0752, 0785, 0823, 0835, 0837 |
| E022 (12) | `folha-paga-` 0036, 0238, 0340, 0341, 0367, 0393, 0395, 0646, 0664, 0828, 0847, 0848 |
| E023 (3) | `folha-paga-` 0604, 0605, 0832 |
| E024 (7) | `beneficios-` 0243, 0244 · `folha-paga-` 0459, 0692, 0702, 0807, 0918 |
| E025 (9) | `folha-paga-` 0408, 0614, 0813, 0833, 0984 · `integracoe-` 0254, 0255, 0256, 0471 |
| E026 (26) | `AUD-6-` 1, 4 · `beneficios-` 0156, 0165, 0166, 0167, 0168, 0169, 0170, 0171 · `folha-paga-` 0398, 0407, 0409, 0410, 0411, 0412, 0413, 0414, 0415, 0417, 0440, 0723 · `integracoe-` 0268, 0292, 0409, 0410 |
| E027 (14) | `VA-` 22, 25 · `beneficios-` 0012, 0145, 0154, 0158, 0159, 0162, 0194, 0235, 0246 · `folha-paga-` 0034, 0386, 0739 |
| E028 (5) | `avaliacao--` 0194, 0237, 0246, 0275, 0276 |
| E029 (16) | `VA-` 01 · `ponto-jorn-` 0018, 0170, 0183, 0226, 0239, 0243, 0251, 0252, 0389, 0475, 0479, 0515, 0536, 0552, 0643 |
| E030 (7) | `ponto-jorn-` 0267, 0314, 0382, 0467, 0472, 0528, 0641 |
| E031 (8) | `ferias-afa-` 0146 · `outros-` 0321 · `ponto-jorn-` 0110, 0111, 0118, 0452, 0556, 0575 |
| E032 (4) | `ferias-afa-` 0135, 0145, 0197, 0370 |
| E033 (4) | `esocial-fi-` 0213, 0214, 0216, 0610 |
| E034 (22) | `rescisao-d-` 0001, 0003, 0007, 0008, 0069, 0088, 0120, 0133, 0134, 0136, 0157, 0205, 0220, 0225, 0238, 0283, 0285, 0314, 0318, 0333, 0337, 0365 |
| E035 (8) | `VA-` 15 · `banco-migr-` 0698, 0751, 1353 · `rescisao-d-` 0139, 0163, 0310, 0311 |
| E036 (5) | `AUD-6-` 5 · `banco-migr-` 0148, 0163, 1354, 1355 |
| E037 (5) | `AUD-6-` 8, 9 · `QA-` 153 · `banco-migr-` 0749, 1350 |
| E038 (5) | `edge-funct-` 0158, 0337, 0398, 0470, 0518 |
| E039 (8) | `edge-funct-` 0090, 0101, 0102, 0104, 0129 · `infra-ci-d-` 0416, 0417 · `seguranca--` 0760 |
| E040 (31) | `documentos-` 0308 · `edge-funct-` 0023, 0249, 0265, 0266, 0267, 0269, 0270, 0278, 0282, 0297, 0299, 0344, 0348, 0349, 0351, 0353, 0385, 0395, 0406, 0413, 0433, 0446, 0448, 0455, 0503, 0575, 0580, 0581 · `outros-` 0022, 0033 |
| E041 (15) | `seguranca--` 0350, 0361, 0378, 0384, 0567, 0727, 0736, 0825, 0835, 0846, 0847, 0954, 1345 · `sst-saude--` 0184, 0185 |
| E042 (8) | `admissao-o-` 0040, 0072, 0096, 0132, 0254, 0256, 0257 · `documentos-` 0282 |
| E043 (3) | `ponto-jorn-` 0413, 0442, 0447 |
| E044 (41) | `VA-` 24, 41 · `esocial-fi-` 0022, 0023, 0024, 0025, 0028, 0098, 0157, 0158, 0159, 0161, 0241, 0242, 0243, 0264, 0265, 0267, 0278, 0325, 0326, 0327, 0328, 0541, 0542, 0554, 0556, 0573, 0578, 0613, 0614, 0615, 0661, 0669, 0670 · `integracoe-` 0039, 0225, 0383, 0401, 0506 · `relatorios-` 0287 |
| E045 (7) | `VA-` 34, 37 · `colaborado-` 0471, 0543, 0544, 0547, 0548 |
| E046 (12) | `infra-ci-d-` 0281 · `ui-ux-desi-` 0001, 0048, 0049, 0804, 0929, 0980, 0992, 1071, 1077, 1109, 1178 — resolvido (E046) |
| E048 (27) | `AUD-16-` 5 · `VA-` 47 · `integracoe-` 0077 · `seguranca--` 0082, 0132, 0172, 0246, 0262, 0274, 0275, 0376, 0379, 0488, 0664, 0674, 0675, 0677, 0692, 0733, 0737, 0808, 0955, 0963, 0978, 1004 · `testes-qua-` 1686, 1687 |
| E049 (18) | `AUD-3-` 4 · `seguranca--` 0272, 0425, 0426, 0445, 0451, 0454, 0801, 0994, 0999, 1064, 1120, 1265, 1390, 1392, 1393, 1407, 1432 |
| E050 (38) | `AUD-2-` 3 · `infra-ci-d-` 1055 · `seguranca--` 0019, 0180, 0206, 0238, 0326, 0435, 0456, 0470, 0658, 0667, 0673, 0701, 0710, 0730, 0759, 0805, 0816, 0907, 0943, 1110, 1116, 1220, 1360, 1363, 1373, 1379, 1387, 1524 · `testes-qua-` 1618, 1619, 1622, 1623, 1624, 1625, 1627, 1631 |
| E051 (10) | `seguranca--` 0351, 0408, 0409, 0439, 0440, 0446, 0447, 0796, 0802, 0814 |
| E052 (14) | `QA-` 056 · `VA-` 48 · `seguranca--` 0402, 0403, 0416, 0429, 0655, 0678, 0732, 0742, 0952, 0957, 1040 · `testes-qua-` 1674 |
| E053 (17) | `AUD-16-` 2 · `edge-funct-` 0554 · `seguranca--` 0316, 0317, 0318, 0357, 0362, 0367, 0431, 0432, 0433, 0444, 0493, 0806, 0918, 1226, 1227 |
| E054 (5) | `banco-migr-` 0793, 0799, 1618 · `folha-paga-` 0606 · `seguranca--` 0988 |
| E055 (6) | `folha-paga-` 0055, 0211, 0215, 0216, 0565, 0701 |
| E056 (16) | `folha-paga-` 0078, 0278, 0279, 0280, 0290, 0391, 0495, 0501, 0503, 0514, 0652, 0655, 0657, 0787, 0800 · `seguranca--` 0979 |
| E057 (17) | `ferias-afa-` 0301 · `folha-paga-` 0080, 0187, 0396, 0497, 0498, 0499, 0500, 0521, 0732, 0770, 0783, 0791, 0796 · `ponto-jorn-` 0040, 0525, 0534 |
| E058 (8) | `folha-paga-` 0037, 0052, 0189, 0332, 0388, 0700, 0738, 0821 |
| E059 (5) | `folha-paga-` 0044, 0185, 0704, 0762, 0779 |
| E060 (14) | `beneficios-` 0003, 0004, 0009, 0010, 0015, 0039, 0046, 0150, 0160, 0206, 0214, 0216, 0241, 0309 |
| E061 (9) | `VA-` 21 · `beneficios-` 0045, 0147, 0217, 0238, 0242, 0252, 0316 · `folha-paga-` 0382 |
| E062 (3) | `VA-` 05 · `ponto-jorn-` 0503 · `seguranca--` 1481 |
| E063 (8) | `ponto-jorn-` 0253, 0308, 0415, 0498, 0501, 0505, 0563, 0616 |
| E064 (13) | `ferias-afa-` 0084, 0104, 0105, 0106, 0111, 0121, 0265, 0318, 0406 · `outros-` 0435 · `ponto-jorn-` 0063, 0121 · `relatorios-` 0147 |
| E065 (8) | `AUD-11-` 2, 4 · `edge-funct-` 0141 · `esocial-fi-` 0373, 0567, 0609, 0612 · `folha-paga-` 0121 |
| E066 (6) | `rescisao-d-` 0078, 0091, 0166, 0170, 0171, 0253 |
| E067 (8) | `VA-` 33 · `documentos-` 0008, 0009, 0079, 0130, 0241, 0268, 0338 |
| E068 (19) | `colaborado-` 0319, 0615, 0716, 0737, 0746, 0747, 0749, 0782, 0807, 0809, 0811, 0812, 0820, 0822, 0933, 0937, 0938, 0940, 0948 |
| E069 (11) | `VA-` 64 · `colaborado-` 0314, 0323, 0465, 0466, 0494, 0553, 0622, 0626, 0627, 0632 |
| E070 (12) | `VA-` 14 · `admissao-o-` 0080, 0152, 0175, 0181, 0213, 0255, 0278, 0320, 0324, 0325, 0333 |
| E071 (38) | `AUD-19-` 1, 2 · `colaborado-` 0014, 0015, 0016, 0017, 0037, 0038, 0039, 0040, 0041, 0136, 0193, 0202, 0209, 0211, 0214, 0215, 0233, 0313, 0404, 0415, 0416, 0443, 0454, 0537, 0653, 0654 · `edge-funct-` 0039, 0040 · `outros-` 0205, 0279, 0281, 0284, 0285, 0286, 0288, 0718 |
| E072 (17) | `AUD-14-` 5 · `edge-funct-` 0139, 0322, 0356, 0358, 0391, 0499, 0502, 0508, 0509, 0511, 0513, 0516, 0526, 0531 · `integracoe-` 0280 · `sst-saude--` 0061 |
| E073 (12) | `VA-` 44 · `integracoe-` 0298, 0299, 0373, 0389, 0426, 0450, 0488, 0495, 0622, 0624 · `seguranca--` 0972 |
| E074 (5) | `avaliacao--` 0015, 0018, 0087, 0113, 0291 |
| E075 (11) | `VA-` 26 · `banco-migr-` 0526 · `sst-saude--` 0001, 0013, 0016, 0051, 0053, 0054, 0076, 0151, 0156 |
| E076 (7) | `VA-` 28 · `sst-saude--` 0021, 0031, 0074, 0077, 0149, 0179 |
| E077 (2) | `relatorios-` 0288, 0604 |
| E078 (14) | `VA-` 60 · `outros-` 0790, 0793 · `relatorios-` 0045, 0229, 0278, 0279, 0281, 0289, 0435, 0452, 0557, 0579, 0581 |
| E079 (19) | `infra-ci-d-` 1015 · `outros-` 0490 · `relatorios-` 0009, 0015, 0216, 0220, 0267, 0290, 0320, 0394, 0397, 0411, 0477, 0569, 0573, 0580, 0587, 0589, 0600 |
| E080 (3) | `relatorios-` 0165, 0366, 0438 |
| E081 (5) | `colaborado-` 0628 · `relatorios-` 0399, 0400, 0514 · `rescisao-d-` 0317 |
| E082 (5) | `outros-` 0428, 0445, 0597, 0676, 0703 |
| E083 (11) | `AUD-11-` 5 · `VA-` 45 · `ui-ux-desi-` 0294, 0509, 0920, 0923, 0925, 0927, 0932, 1044, 1399 |
| E084 (37) | `banco-migr-` 1501 · `folha-paga-` 0679 · `integracoe-` 0041 · `ponto-jorn-` 0225, 0311 · `seguranca--` 0177 · `sst-saude--` 0002, 0003 · `testes-qua-` 0040, 0045, 0053, 0070, 0424, 0830, 0892, 0911, 0924, 0942, 0947, 0950, 0951, 0956, 0959, 0964, 1104, 1188, 1231, 1233, 1247, 1405, 1413, 1416, 1510, 1673, 2041, 2042, 2061 |
| E085 (101) | `AUD-17-` 3 · `QA-` 061, 062 · `banco-migr-` 0006, 0184, 0561, 0586, 0738, 0753, 1356, 1457, 1458, 1459, 1460, 1461, 1462, 1484, 1485, 1499, 1502, 1509, 1510, 1512, 1513, 1514, 1515, 1531, 1532, 1539, 1786 · `colaborado-` 0483 · `folha-paga-` 0680 · `infra-ci-d-` 1133, 1134, 1136 · `outros-` 0023, 0024, 0025, 0036 · `seguranca--` 0494, 0495, 0824, 0826, 0827, 0829, 0833, 1023, 1068, 1069, 1071, 1072, 1085, 1086, 1087, 1098, 1099, 1103, 1221, 1225, 1234 · `sst-saude--` 0158, 0159 · `testes-qua-` 1258, 1290, 1403, 1404, 1408, 1505, 1537, 1549, 1552, 1559, 1570, 1572, 1576, 1577, 1578, 1579, 1581, 1582, 1583, 1596, 1597, 1603, 1604, 1620, 1626, 1628, 1630, 1633, 1672, 1723, 1757, 1790, 1850, 1851, 1852, 2086, 2087, 2088, 2089 |
| E087 (5) | `ponto-jorn-` 0482, 0506, 0507, 0517, 0620 |
| E088 (3) | `VA-` 06 · `ponto-jorn-` 0519, 0520 |
| E089 (12) | `ferias-afa-` 0010, 0021, 0129, 0130, 0144, 0211, 0302, 0306, 0307, 0313, 0317, 0319 |
| E090 (7) | `ferias-afa-` 0148, 0220, 0224, 0226, 0232, 0234, 0413 |
| E091 (3) | `VA-` 07 · `ferias-afa-` 0094, 0300 |
| E092 (6) | `rescisao-d-` 0131, 0254, 0255, 0256, 0257, 0291 |
| E093 (6) | `VA-` 17, 42 · `esocial-fi-` 0416, 0548, 0628 · `infra-ci-d-` 0842 |
| E094 (8) | `documentos-` 0172, 0198, 0208, 0210, 0214, 0278, 0285 · `ui-ux-desi-` 1150 |
| E095 (7) | `admissao-o-` 0002, 0011, 0121, 0180 · `colaborado-` 0359, 0795, 0956 |
| E096 (7) | `colaborado-` 0232, 0235, 0304 · `documentos-` 0171, 0173, 0174, 0207 |
| E097 (36) | `AUD-10-` 2 · `AUD-9-` 2 · `VA-` 54 · `infra-ci-d-` 0031, 0045, 0057, 0064, 0085, 0147, 0177, 0178, 0179, 0180, 0181, 0182, 0188, 0190, 0192, 0219, 0226, 0227, 0228, 0575, 0716, 1005, 1059, 1060, 1171, 1172, 1381, 1382, 1467, 1489, 1511, 1569 · `ui-ux-desi-` 1129 |
| E098 (18) | `AUD-10-` 1 · `infra-ci-d-` 0225, 0595, 0597, 0600, 0623, 0645, 0792, 0854, 1003, 1013, 1016, 1019, 1048, 1383, 1384, 1559, 1670 |
| E099 (27) | `AUD-9-` 4 · `VA-` 55 · `infra-ci-d-` 0032, 0144, 0229, 0351, 0437, 0551, 0969, 1001, 1053, 1111, 1112, 1114, 1115, 1117, 1233, 1312, 1332, 1496 · `integracoe-` 0503 · `seguranca--` 1410 · `testes-qua-` 1546, 1607, 1608, 1610, 1611 |
| E100 (25) | `edge-funct-` 0016, 0320, 0336, 0500 · `integracoe-` 0014, 0062, 0063, 0207, 0227, 0277, 0290, 0342, 0349, 0385, 0392, 0417, 0418, 0449, 0461, 0483, 0509, 0541, 0543, 0546, 0578 |
| E101 (8) | `integracoe-` 0066, 0068, 0185, 0228, 0308, 0347, 0348, 0408 |
| E102 (8) | `integracoe-` 0183, 0208, 0245, 0295, 0307, 0375, 0376, 0455 |
| E103 (25) | `edge-funct-` 0081, 0370, 0462, 0491, 0497 · `folha-paga-` 0630 · `infra-ci-d-` 0013, 0594 · `integracoe-` 0296, 0301, 0387, 0396, 0435, 0442, 0453, 0467, 0475, 0492, 0510, 0511, 0518, 0560, 0631, 0634 · `outros-` 0708 |
| E104 (8) | `edge-funct-` 0059, 0060, 0061, 0062, 0367, 0460, 0578 · `integracoe-` 0454 |
| E105 (4) | `VA-` 27 · `sst-saude--` 0070, 0169, 0172 |
| E106 (4) | `VA-` 59 · `outros-` 0563 · `relatorios-` 0329, 0404 |
| E107 (10) | `VA-` 58 · `relatorios-` 0109, 0268, 0299, 0378, 0379, 0398, 0443, 0454, 0602 |
| E108 (7) | `relatorios-` 0312, 0313, 0316, 0377, 0381, 0447, 0491 |
| E109 (6) | `ui-ux-desi-` 0036, 0327, 0328, 0362, 0937, 1149 |
| E110 (16) | `AUD-17-` 2 · `esocial-fi-` 0423, 0427 · `infra-ci-d-` 1139 · `integracoe-` 0094, 0260 · `testes-qua-` 0954, 0962, 0973, 1292, 1306, 1470, 1536, 1542, 1632, 1666 |
| E111 (22) | `QA-` 071 · `VA-` 19 · `edge-funct-` 0504, 0557, 0558 · `folha-paga-` 0003, 0028, 0145, 0390, 0451, 0454, 0613, 0742 · `integracoe-` 0273, 0276, 0278, 0287, 0344, 0345, 0470, 0473, 0568 |
| E113 (74) | `DP-` 0044, 0045, 0046, 0047, 0048, 0049, 0050, 0053, 0056, 0063, 0064, 0066, 0067, 0069, 0070, 0073, 0075, 0076, 0077, 0078, 0079, 0080, 0081, 0082, 0083, 0084, 0085, 0086, 0087, 0088, 0091, 0092, 0093, 0094, 0095, 0098, 0100, 0101, 0102, 0103, 0105, 0106, 0108 · `banco-migr-` 0120, 0320, 0461, 0463, 0802, 0806, 0958, 0960, 0961, 0971, 0985, 1089, 1122, 1124, 1126, 1127, 1132, 1138, 1142, 1150, 1169, 1172, 1175, 1177, 1184, 1239, 1278 · `folha-paga-` 0710, 0917 · `outros-` 0690 · `sst-saude--` 0166 |
| E114 (45) | `VA-` 02, 04 · `banco-migr-` 0110 · `ferias-afa-` 0089, 0090, 0153, 0195, 0363, 0396, 0397 · `ponto-jorn-` 0024, 0038, 0116, 0127, 0128, 0132, 0154, 0219, 0293, 0296, 0304, 0336, 0359, 0362, 0363, 0364, 0365, 0366, 0368, 0369, 0371, 0372, 0410, 0458, 0459, 0460, 0461, 0466, 0530, 0537, 0623, 0650, 0654, 0660 · `seguranca--` 0339 |
| E115 (52) | `VA-` 35, 36 · `admissao-o-` 0050, 0086, 0138, 0142, 0143, 0163, 0166, 0192, 0232, 0239, 0242, 0253, 0400, 0401, 0402, 0403, 0404, 0405, 0406, 0424, 0426, 0428, 0429 · `colaborado-` 0322, 0362, 0363, 0364, 0365, 0366, 0367, 0376, 0468, 0469, 0572, 0681, 0682, 0683 · `documentos-` 0006, 0016, 0120, 0121, 0124, 0188, 0216, 0219, 0247, 0250, 0253, 0254, 0345 |
| E116 (35) | `AUD-13-` 1 · `infra-ci-d-` 0030, 0033, 0034, 0068, 0070, 0129, 0160, 0348, 0596, 0614, 0615, 0616, 0617, 0618, 0619, 0621, 0646, 0719, 0720, 0800, 0867, 0870, 0993, 1000, 1002, 1107, 1124, 1159, 1170, 1174, 1510, 1572 · `testes-qua-` 1617, 1689 |
| E117 (58) | `VA-` 46 · `colaborado-` 0352 · `edge-funct-` 0027, 0028, 0029, 0030, 0031, 0032, 0033, 0034, 0035, 0037, 0051, 0070, 0076, 0077, 0088, 0166, 0252, 0258, 0259, 0260, 0262, 0268, 0357, 0372, 0463, 0561, 0562, 0567, 0569 · `infra-ci-d-` 0165, 0169, 0558, 0647 · `integracoe-` 0302, 0305, 0312, 0339, 0388, 0489, 0517 · `seguranca--` 0142, 0472, 0475, 0476, 0479, 0480, 0481, 0626, 0627, 0659, 0660, 0661, 0756, 0989, 1256, 1258 |
| E118 (5) | `edge-funct-` 0038 · `integracoe-` 0186, 0320, 0547, 0582 |
| E119 (33) | `treinament-` 0041, 0163, 0221, 0226, 0233, 0234, 0235, 0237, 0238, 0239, 0240, 0241, 0242, 0243, 0244, 0245, 0246, 0248, 0249, 0258, 0260, 0262, 0268, 0269, 0270, 0271, 0272, 0273, 0275, 0423, 0429, 0445, 0446 |
| E120 (41) | `VA-` 61 · `integracoe-` 0421 · `outros-` 0012, 0094, 0177, 0244, 0246, 0253, 0256, 0267, 0287, 0291, 0292, 0293, 0295, 0309, 0379, 0381, 0392, 0398, 0402, 0419, 0450, 0454, 0502, 0546, 0566, 0567, 0568, 0576, 0609, 0646, 0700, 0770 · `relatorios-` 0083, 0305, 0311, 0314, 0340, 0382, 0549 |
| E122 (10) | `AUD-6-` 10 · `QA-` 152 · `VA-` 52 · `banco-migr-` 0157, 0568, 0750, 0890, 1352, 1488, 1489 |
| E123 (29) | `banco-migr-` 0161, 0164, 0228, 0229, 0235, 0243, 0251, 0252, 0256, 0259, 0265, 0272, 0273, 0274, 0278, 0280, 0284, 0285, 0286, 0289, 0333, 0575, 0578, 0579, 0747, 0849, 1495, 1496 · `infra-ci-d-` 1147 |
| E124 (30) | `VA-` 32 · `avaliacao--` 0045, 0046 · `infra-ci-d-` 0411, 0412, 0413, 0414, 0415 · `integracoe-` 0321, 0322, 0323, 0324, 0325, 0326, 0327, 0328, 0329 · `outros-` 0474, 0475 · `recrutamen-` 0018, 0019, 0021 · `seguranca--` 0565, 0566 · `sst-saude--` 0093, 0095, 0096, 0097, 0212 · `treinament-` 0048 |
| E125 (5) | `colaborado-` 0130 · `esocial-fi-` 0248, 0311, 0362, 0594 |
| E126 (19) | `esocial-fi-` 0432, 0433, 0434, 0435, 0447, 0448, 0449, 0450, 0451, 0452, 0453, 0454, 0455, 0456, 0457, 0458, 0693 · `rescisao-d-` 0184, 0185 |
| E127 (31) | `VA-` 40 · `esocial-fi-` 0108, 0260, 0280, 0282, 0284, 0285, 0286, 0287, 0289, 0290, 0291, 0292, 0293, 0294, 0295, 0296, 0297, 0298, 0299, 0300, 0301, 0302, 0303, 0353, 0402, 0585, 0592, 0698, 0703 · `testes-qua-` 1671 |
| E128 (19) | `esocial-fi-` 0042, 0043, 0044, 0051, 0052, 0054, 0065, 0068, 0132, 0133, 0145, 0178, 0262, 0478, 0521, 0557, 0570, 0586 · `ponto-jorn-` 0045 |
| E129 (10) | `colaborado-` 0023, 0126, 0173, 0180, 0182, 0184, 0206, 0237, 0331, 0383 |
| E130 (10) | `colaborado-` 0286, 0287, 0288, 0290, 0291, 0358, 0374, 0463, 0517, 0625 |
| E131 (47) | `AUD-20-` 1 · `AUD-8-` 1, 2 · `DP-` 0163 · `QA-` 293 · `VA-` 57 · `banco-migr-` 1464, 1465, 1467, 1481, 1482, 1483 · `infra-ci-d-` 0008, 0344, 0349, 0474, 0730, 0732, 0750, 0848, 0874, 0875, 0877, 0880, 0883, 0930, 0958, 0978, 0988, 1022, 1025, 1074, 1182, 1209, 1235, 1648 · `integracoe-` 0500 · `outros-` 0027, 0037, 0573 · `seguranca--` 1128, 1129, 1144, 1157, 1158, 1173, 1212 |
| E132 (32) | `AUD-19-` 3 · `banco-migr-` 1504, 1506, 1507 · `edge-funct-` 0089, 0117, 0155, 0167, 0168, 0308, 0350, 0354, 0359, 0393, 0400, 0401, 0402, 0447, 0477, 0524, 0576 · `integracoe-` 0248, 0303, 0304, 0632 · `outros-` 0506, 0606 · `ponto-jorn-` 0298, 0299, 0300 · `seguranca--` 0568, 0645 |
| E133 (9) | `avaliacao--` 0089, 0090, 0091, 0092, 0176, 0256, 0257, 0258, 0259 |
| E134 (46) | `AUD-1-` 2 · `AUD-12-` 1, 4, 5 · `AUD-15-` 1, 2, 4 · `AUD-18-` 1, 2, 3 · `infra-ci-d-` 0266 · `testes-qua-` 0044, 0538, 1254, 1303, 1304, 1322, 1323, 1389, 1421, 1422, 1458, 1481, 1487, 1492, 1496, 1501, 1502, 1503, 1528, 1529, 1530, 1532, 1640, 1794, 1796, 1827, 1830, 1842, 1870, 1871, 1877, 1882, 1889, 2033, 2037 |
| E136 (11) | `VA-` 20 · `folha-paga-` 0032, 0179, 0193, 0252, 0274, 0387, 0725, 0740, 0760, 0820 |
| E137 (2) | `folha-paga-` 0097, 0178 |
| E138 (19) | `folha-paga-` 0096, 0192, 0197, 0243, 0272, 0317, 0339, 0349, 0373, 0453, 0667, 0668, 0729, 0741, 0746, 0792, 0817, 0938, 1000 |
| E139 (18) | `beneficios-` 0140 · `folha-paga-` 0204, 0205, 0206, 0207, 0208, 0209, 0236, 0237, 0289, 0909 · `relatorios-` 0050, 0129, 0130, 0131, 0136, 0258, 0441 |
| E140 (17) | `VA-` 23 · `folha-paga-` 0259, 0608 · `ponto-jorn-` 0048, 0053, 0155, 0194, 0215, 0227, 0246, 0303, 0306, 0341, 0380, 0449, 0486, 0502 |
| E141 (10) | `ponto-jorn-` 0124, 0130, 0131, 0193, 0367, 0476, 0513, 0518, 0565, 0642 |
| E142 (12) | `ferias-afa-` 0009, 0011, 0027, 0101, 0126, 0127, 0201, 0330, 0331, 0371, 0402 · `ponto-jorn-` 0353 |
| E143 (10) | `esocial-fi-` 0256, 0257, 0371, 0398, 0477, 0595, 0596, 0623, 0721 · `testes-qua-` 1147 |
| E144 (9) | `esocial-fi-` 0221, 0266, 0268, 0269, 0600 · `rescisao-d-` 0065, 0119, 0252, 0260 |
| E145 (15) | `esocial-fi-` 0020, 0215, 0222, 0223, 0224, 0226, 0240, 0459, 0460, 0530, 0551, 0618, 0672, 0695 · `outros-` 0591 |
| E146 (24) | `esocial-fi-` 0053, 0134, 0135, 0136, 0137, 0230, 0232, 0233, 0235, 0236, 0237, 0238, 0246, 0247, 0249, 0255, 0337, 0339, 0344, 0357, 0417, 0562, 0593, 0603 |
| E147 (12) | `rescisao-d-` 0111, 0175, 0239, 0251, 0258, 0288, 0366, 0371, 0374, 0383, 0407, 0414 |
| E148 (12) | `VA-` 18 · `admissao-o-` 0012, 0045, 0082, 0144, 0174, 0177, 0259, 0276, 0291, 0350 · `documentos-` 0077 |
| E149 (15) | `beneficios-` 0318 · `colaborado-` 0019, 0028, 0185, 0186, 0187, 0245, 0265, 0277, 0278, 0380, 0472, 0722, 0847 · `documentos-` 0249 |
| E150 (9) | `colaborado-` 0551, 0556 · `documentos-` 0122, 0123, 0192, 0235, 0248, 0280, 0395 |
| E151 (9) | `documentos-` 0005, 0022, 0080, 0081, 0091, 0092, 0099, 0340, 0355 |
| E152 (5) | `VA-` 29 · `sst-saude--` 0071, 0094, 0163, 0173 |
| E153 (22) | `DP-` 0161 · `admissao-o-` 0001, 0003, 0090, 0151, 0179, 0381 · `esocial-fi-` 0259, 0261, 0354, 0476, 0597, 0598, 0599, 0601, 0602, 0627, 0648 · `ferias-afa-` 0316 · `outros-` 0735, 0737, 0739 |
| E154 (7) | `sst-saude--` 0011, 0014, 0017, 0052, 0073, 0075, 0176 |
| E155 (9) | `sst-saude--` 0029, 0034, 0035, 0036, 0057, 0068, 0069, 0174, 0182 |
| E156 (21) | `treinament-` 0001, 0027, 0028, 0033, 0057, 0061, 0112, 0177, 0290, 0291, 0309, 0319, 0357, 0369, 0371, 0381, 0384, 0386, 0460, 0461, 0467 |
| E157 (5) | `sst-saude--` 0044 · `treinament-` 0062, 0109, 0135, 0136 |
| E158 (6) | `avaliacao--` 0001, 0003, 0022, 0066, 0083 · `edge-funct-` 0133 |
| E159 (24) | `avaliacao--` 0024, 0041, 0042, 0043, 0093, 0096, 0099, 0124, 0133, 0134, 0135, 0141, 0143, 0174, 0201, 0202, 0214, 0215, 0252, 0255, 0394 · `relatorios-` 0478, 0479 · `seguranca--` 1056 |
| E160 (3) | `VA-` 62 · `recrutamen-` 0036, 0094 |
| E161 (2) | `VA-` 63 · `recrutamen-` 0035 |
| E162 (16) | `banco-migr-` 0116 · `colaborado-` 0294 · `folha-paga-` 0287, 0288 · `relatorios-` 0132, 0133, 0134, 0141, 0144, 0158, 0159, 0207, 0209, 0367, 0440, 0442 |
| E163 (19) | `AUD-14-` 3 · `testes-qua-` 1675 · `ui-ux-desi-` 0051, 0055, 0056, 0057, 0064, 0298, 0301, 0426, 0427, 0428, 0429, 0935, 1124, 1125, 1167, 1175, 1207 |
| E164 (11) | `testes-qua-` 1685 · `ui-ux-desi-` 0101, 0255, 0256, 0309, 0312, 0401, 0403, 0404, 0406, 1128 |
| E165 (15) | `ui-ux-desi-` 0034, 0038, 0215, 0344, 0365, 0366, 0784, 0786, 1016, 1041, 1134, 1141, 1145, 1156, 1206 |
| E166 (58) | `DP-` 0004, 0010, 0011, 0012, 0013, 0014, 0015, 0019, 0020, 0021, 0022, 0023, 0024, 0025, 0026, 0027, 0030, 0031, 0032, 0033, 0034, 0035 · `integracoe-` 0231 · `recrutamen-` 0012 · `ui-ux-desi-` 0324, 0325, 0667, 0734, 0747, 0748, 0781, 0884, 0938, 1086, 1087, 1088, 1089, 1093, 1095, 1188, 1199, 1202, 1239, 1260, 1261, 1263, 1265, 1266, 1271, 1272, 1273, 1281, 1285, 1287, 1288, 1289, 1292, 1388 |
| E168 (41) | `QA-` 044 · `banco-migr-` 1454, 1498, 1505, 1508, 1517, 1523, 1698 · `edge-funct-` 0492 · `infra-ci-d-` 0648 · `seguranca--` 0139, 0347, 0348, 0349, 0457, 0657, 0738, 0851, 0852, 0853, 0859, 0860, 0861, 0866, 0882, 0883, 0888, 0953, 0977, 0995, 0996, 0997, 1000, 1002, 1003, 1021, 1347, 1383, 1384, 1385, 1386 |
| E169 (14) | `AUD-4-` 2, 5 · `AUD-6-` 6 · `banco-migr-` 0187, 0758, 0774, 1490, 1491, 1686 · `folha-paga-` 0722 · `outros-` 0030, 0031, 0032 · `seguranca--` 1028 |
| E170 (227) | `AUD-4-` 6 · `DP-` 0151 · `banco-migr-` 0002, 0005, 0058, 0068, 0069, 0121, 0124, 0143, 0146, 0205, 0206, 0212, 0213, 0214, 0215, 0216, 0217, 0218, 0219, 0220, 0221, 0222, 0223, 0224, 0225, 0226, 0227, 0230, 0231, 0232, 0233, 0234, 0236, 0237, 0238, 0239, 0240, 0241, 0242, 0244, 0245, 0246, 0247, 0248, 0249, 0250, 0253, 0254, 0255, 0257, 0258, 0260, 0261, 0262, 0263, 0264, 0267, 0268, 0269, 0270, 0271, 0276, 0277, 0279, 0281, 0283, 0287, 0288, 0290, 0291, 0292, 0352, 0353, 0470, 0488, 0497, 0498, 0499, 0511, 0512, 0514, 0515, 0516, 0517, 0518, 0528, 0573, 0601, 0602, 0626, 0641, 0645, 0648, 0649, 0655, 0661, 0662, 0692, 0693, 0695, 0741, 0742, 0745, 0798, 0814, 0816, 0819, 0821, 0843, 0844, 0845, 0846, 0856, 0865, 0866, 0870, 0877, 0880, 0883, 0895, 0896, 0897, 0899, 0900, 0901, 0902, 0903, 0904, 0905, 0906, 0907, 0909, 0910, 0911, 0912, 0913, 0915, 0916, 0917, 0918, 0919, 0920, 0922, 0923, 0924, 0925, 0926, 0927, 0928, 0930, 0931, 0932, 0933, 0934, 0935, 0937, 0938, 1225, 1229, 1231, 1410, 1472, 1476, 1477, 1530, 1547, 1613, 1689, 1710, 1711, 1742, 1743, 1744, 1745, 1746, 1747, 1748, 1749, 1750, 1751, 1752, 1753 · `colaborado-` 0368, 0369, 0370, 0371, 0373 · `documentos-` 0175, 0176, 0177, 0178, 0179, 0180, 0185, 0288 · `infra-ci-d-` 0424, 1068, 1069, 1076 · `integracoe-` 0333, 0335, 0336 · `outros-` 0476, 0478, 0479, 0480, 0481, 0483, 0484, 0487, 0590 · `ponto-jorn-` 0553 · `relatorios-` 0335 · `seguranca--` 0577, 0578, 0579, 0581, 0595, 0600, 0607, 0608, 0762, 0769, 1027, 1048 |
| E171 (40) | `banco-migr-` 0147, 0154, 0162, 0172, 0173, 0191, 0193, 0293, 0520, 0521, 0621, 0642, 0646, 0743, 0770, 0813, 0817, 1346, 1469, 1470, 1471, 1478, 1479, 1492, 1493, 1494, 1533, 1697 · `outros-` 0018, 0019, 0020, 0021 · `testes-qua-` 1557, 1634, 1635, 1636, 1637, 1638, 1639, 1641 |
| E172 (39) | `beneficios-` 0019, 0054, 0055, 0062, 0098, 0099, 0100, 0101, 0223, 0224, 0334 · `folha-paga-` 0043, 0092, 0093, 0190, 0351, 0420, 0421, 0422, 0457, 0567, 0570, 0588, 0638, 0671, 0673, 0720, 0737, 0744, 0747, 0776, 0825, 0861, 0877, 0886, 0925, 0989 · `integracoe-` 0215, 0419 |
| E173 (9) | `esocial-fi-` 0210, 0464, 0475, 0522, 0523, 0608, 0684, 0725 · `rescisao-d-` 0261 |
| E174 (39) | `admissao-o-` 0008, 0017, 0023, 0035, 0056, 0070, 0097 · `colaborado-` 0013, 0018, 0105, 0163, 0164, 0165, 0166, 0174, 0175, 0176, 0178, 0258, 0260, 0292, 0324, 0325, 0326, 0329, 0330, 0333, 0334, 0336, 0601 · `documentos-` 0040, 0053, 0054, 0055, 0125, 0126, 0127, 0129, 0132 |
| E175 (77) | `AUD-10-` 4 · `AUD-20-` 2 · `AUD-8-` 4 · `DP-` 0040 · `QA-` 299 · `edge-funct-` 0573 · `infra-ci-d-` 0075, 0076, 0077, 0094, 0116, 0118, 0121, 0122, 0142, 0149, 0150, 0193, 0194, 0204, 0205, 0206, 0207, 0209, 0213, 0214, 0218, 0220, 0221, 0251, 0365, 0512, 0534, 0565, 0566, 0582, 0627, 0628, 0632, 0633, 0636, 0674, 0675, 0717, 0859, 0863, 0869, 0922, 0968, 1029, 1033, 1036, 1037, 1038, 1050, 1051, 1052, 1056, 1064, 1096, 1160, 1165, 1166, 1361, 1556, 1589, 1599, 1602, 1604, 1606, 1608, 1609, 1628, 1630 · `integracoe-` 0423, 0502 · `outros-` 0013 |
| E176 (117) | `AUD-14-` 4 · `banco-migr-` 0356, 0360, 0364, 0392, 0850, 1367, 1368, 1369, 1379, 1386, 1389, 1394, 1397, 1400, 1405, 1432, 1433, 1456, 1516, 1518, 1519, 1520, 1524, 1529 · `edge-funct-` 0418, 0423, 0424, 0427, 0428, 0436 · `infra-ci-d-` 0029, 0055, 0056, 0299, 0300, 0301, 0302, 0336, 0363, 0364, 0373, 0375, 0376, 0377, 0380, 0381, 0382, 0488, 0505, 0517, 0532, 0586, 0591, 0821, 0844, 0852, 0889, 0899, 0902, 0936, 0945, 0951, 0953, 0970, 0971, 1028, 1034, 1067, 1138, 1142, 1162, 1164, 1201, 1230, 1246, 1252, 1257, 1263, 1311, 1378, 1403, 1405, 1490, 1526, 1555, 1571, 1573 · `seguranca--` 0642, 0771, 0772, 0845, 1024, 1141, 1143, 1152, 1161, 1162, 1165, 1183, 1260, 1371 · `testes-qua-` 1516, 1643, 1644, 1659, 1696, 1711, 1722, 1724, 1725, 1730, 1733, 1737, 1748, 1749, 1750 |
| E177 (15) | `edge-funct-` 0079, 0185, 0200, 0220, 0221, 0285, 0291, 0362, 0380, 0381, 0390, 0510, 0539 · `integracoe-` 0042, 0460 |
| E178 (54) | `avaliacao--` 0136, 0159, 0171, 0179, 0182, 0184, 0186, 0281, 0283, 0284, 0296, 0330, 0331, 0332, 0333, 0345, 0346, 0347, 0349, 0350, 0351, 0352, 0353, 0357, 0360, 0362, 0364, 0366, 0367, 0368, 0369, 0370, 0372, 0373, 0374, 0375, 0376, 0377, 0378, 0379, 0381, 0383 · `banco-migr-` 1257, 1280, 1289 · `recrutamen-` 0059 · `seguranca--` 1081, 1084 · `sst-saude--` 0019 · `testes-qua-` 1574, 1580, 1585, 1586, 1588 |
| E179 (26) | `AUD-7-` 5 · `outros-` 0128, 0327, 0328, 0329, 0330, 0331, 0332, 0333, 0334, 0335, 0336, 0337, 0338, 0339, 0340, 0341, 0342, 0345, 0346, 0347, 0348, 0349, 0372, 0595, 0630 |
| E180 (70) | `AUD-7-` 1 · `outros-` 0006, 0017, 0320, 0520, 0522, 0523, 0524, 0530, 0531, 0532, 0533, 0572, 0582, 0585, 0592, 0593, 0600, 0610, 0611, 0612, 0613, 0614, 0624, 0625, 0626, 0627, 0632, 0633, 0634, 0635, 0636, 0637, 0642, 0662, 0677, 0740, 0741, 0742, 0743, 0744, 0745, 0746, 0747, 0748, 0749, 0750, 0751, 0752, 0753, 0754, 0755, 0756, 0757, 0758, 0759, 0760, 0762, 0763, 0764, 0765, 0766, 0769 · `relatorios-` 0361, 0370, 0374, 0464, 0470 · `seguranca--` 1451, 1511 |
| E181 (33) | `AUD-1-` 4 · `AUD-7-` 2, 3, 4 · `banco-migr-` 1528 · `infra-ci-d-` 0454 · `outros-` 0102, 0103, 0104, 0105, 0124, 0127, 0131, 0132, 0137, 0143, 0144, 0440, 0519, 0529, 0538, 0541, 0542, 0607, 0608, 0617, 0629, 0644, 0645, 0720, 0825 · `testes-qua-` 1680, 1682 |
| E182 (18) | `banco-migr-` 1525 · `ui-ux-desi-` 0021, 0069, 0077, 0078, 0257, 0258, 0266, 0317, 0405, 0414, 0584, 0587, 1001, 1024, 1039, 1127, 1183 |
| E183 (67) | `outros-` 0226 · `ui-ux-desi-` 0010, 0270, 0432, 0433, 0436, 0444, 0445, 0446, 0447, 0448, 0449, 0450, 0451, 0787, 0999, 1003, 1004, 1015, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1118, 1163, 1216, 1217, 1226, 1231, 1233, 1234, 1235, 1236, 1237, 1240, 1241, 1245, 1246, 1248, 1249, 1250, 1251, 1252, 1264, 1279, 1353, 1355, 1356, 1357, 1358, 1359, 1360, 1362, 1364, 1365, 1367, 1368, 1372, 1373, 1374, 1375, 1376, 1377, 1461 |
| E184 (36) | `AUD-5-` 1 · `QA-` 269, 282 · `infra-ci-d-` 0723, 1121, 1126, 1127, 1128, 1129, 1130, 1131, 1132 · `seguranca--` 0004, 0359, 0383, 0387, 0388, 0686, 0874, 1022 · `testes-qua-` 0001, 0007, 1300, 1395, 1412, 1517, 1538, 1554, 1621, 1651, 1664, 1754, 1792, 1802, 1803, 2099 |
| E185 (28) | `banco-migr-` 1503 · `esocial-fi-` 0017, 0160, 0163, 0166, 0169, 0212, 0347, 0377, 0424, 0425, 0426, 0428, 0429, 0696 · `folha-paga-` 0103 · `integracoe-` 0507 · `rescisao-d-` 0026, 0027, 0035, 0045, 0046, 0053, 0067, 0115, 0142, 0176, 0292 |
| E186 (11) | `testes-qua-` 0008, 1209, 1210, 1211, 1249, 1261, 1293, 1298, 1376, 1541, 1884 |
| E187 (42) | `AUD-17-` 5 · `avaliacao--` 0011 · `documentos-` 0255 · `infra-ci-d-` 0088, 0157, 1140 · `ponto-jorn-` 0224 · `recrutamen-` 0024, 0026, 0027 · `relatorios-` 0010 · `seguranca--` 0062, 0095, 0096 · `testes-qua-` 0054, 0077, 0548, 0647, 0772, 0776, 0777, 0778, 0826, 0984, 0985, 0987, 0988, 0989, 1184, 1208, 1212, 1213, 1214, 1234, 1334, 1377, 1385, 1657, 1661, 1684, 1861, 2040 |
| E188 (37) | `AUD-12-` 3 · `AUD-15-` 5 · `AUD-17-` 1 · `seguranca--` 1233 · `testes-qua-` 0080, 0082, 0083, 0418, 0419, 0420, 0421, 0422, 1252, 1335, 1340, 1351, 1353, 1383, 1396, 1471, 1504, 1539, 1543, 1545, 1548, 1550, 1676, 1823, 1874, 2038, 2039, 2069, 2083, 2104, 2107, 2111, 2117 |
| E189 (82) | `colaborado-` 0492 · `integracoe-` 0309, 0310 · `outros-` 0443 · `ponto-jorn-` 0055, 0302, 0307, 0310 · `seguranca--` 0158, 0323, 0324, 0337, 0338, 0482, 0483, 0484, 0485, 0487, 0489 · `sst-saude--` 0072 · `testes-qua-` 0079, 0110, 0137, 0191, 0222, 0237, 0270, 0369, 0382, 0413, 0450, 0451, 0453, 0454, 0455, 0465, 0469, 0471, 0514, 0517, 0519, 0560, 0564, 0577, 0578, 0604, 0638, 0664, 0667, 0670, 0688, 0689, 0696, 0698, 0707, 0747, 0750, 0835, 0837, 0843, 0844, 0852, 1107, 1125, 1199, 1232, 1987, 1989, 1991, 1992, 1996, 1997, 1998, 2002, 2079 · `ui-ux-desi-` 0972, 0973, 0975, 0981, 0982, 0983, 1420 |

## 8. Apêndice: itens fora das etapas

O motivo de cada item, em uma linha, está na coluna `motivo` de [matriz_rastreabilidade.csv](matriz_rastreabilidade.csv). Aqui aparecem escritos os motivos que valem para 4 itens ou mais.

### 8.1 Excluídos

#### Já resolvido (conferido no código ou no banco) — 805

- Type Check e Lint verdes no commit 171b09e9 (check-runs 159956751572 e 159956751337) e Unit Tests verdes na main em 9b2a547b (159796998686): `admissao-o-` 0313, 0326, 0335, 0344, 0357, 0368, 0375, 0388, 0420 · `colaborado-` 0772, 0854, 0864, 0877, 0900, 0920 · `documentos-` 0371, 0391
- CI da main verde no run 51736978809 (110b2a3b, 25/12): Type Check, Lint, Unit Tests, Build e bundle: `testes-qua-` 1283, 1295, 1388, 1390, 1417, 1419, 1423, 1425, 1429, 1818, 1819, 1820, 1821, 1822, 2100
- E2E autenticado da main verde: run 51742593310 em 171b09e9 e 14 dos 15 últimos pushes: `testes-qua-` 0050, 1282, 1401, 1500, 1540, 1693, 1701, 1731, 1743, 1751, 1817, 1824, 1853, 1863, 1864
- primitivo de layout sem uso removido (#965, 9209aeae): `ui-ux-desi-` 0942, 0943, 0944, 0945, 0946, 0947, 0948, 0949, 0950, 0951, 0952, 0953, 0954, 0964, 0976
- migration 20261212050000 aplicada e _shared/adicionaisRisco.ts usado em calcular-folha e no lote: `folha-paga-` 0041, 0042, 0174, 0175, 0181, 0182, 0595, 0736, 0766, 0767, 0780
- job presente em cron.job e succeeded nos últimos 7 dias (db/cron.txt): `seguranca--` 0469, 0619, 0620, 0621, 0622, 0623, 1017, 1018, 1019
- Dockerfile.prod copia nginx.conf para conf.d/default.conf e usa USER nginx (#1468); docker-compose.prod.yml usa wget e não tem mais redis: `infra-ci-d-` 0309, 0679, 0681, 0861, 0862, 1030, 1031, 1032
- UsuariosPage.tsx convida, vincula empresa e desativa pela edge admin-usuarios: `seguranca--` 0075, 0329, 0334, 0335, 0803, 1394, 1426, 1427
- arquivo sem uso removido de src/components/ui (#1540, 237c8d48): `ui-ux-desi-` 0955, 0957, 0958, 0959, 0960, 0963, 0977, 0978
- ligados em src/integrations/supabase/client.ts:8-9, com trava de desenvolvimento (#1585, 05e2fb5f): `DP-` 0001, 0002, 0003, 0005, 0006, 0008, 0017, 0028
- run 51736978809 do ci.yml na main (25/12/2026): job "Integridade do banco canônico (live)" com os passos de search_path, selos, RLS, SECURITY DEFINER e ledger em SUCCESS, sem pular: `banco-migr-` 0189, 0566, 0650, 0651, 0652, 0783, 0889, 1623
- use-toast.ts e animate/tabs.tsx removidos (#1544, 57c15ed8): `ui-ux-desi-` 0941, 0965, 0966, 0967, 0968, 0969, 0979, 0991
- botão e diálogo de reabrir em FolhaPagamentoPage.tsx:321-323 com ReabrirFolhaDialog (#1710): `folha-paga-` 0135, 0509, 0511, 0599, 0612, 0669
- deployments Production de 25/12 com o SHA da main (171b09e9, 110b2a3b) e build-sha conferido pelo smoke (vite.config.ts injeta a meta tag): `infra-ci-d-` 0661, 0662, 0728, 0772, 1412, 1677
- branch-hygiene-audit.yml rodou em 21/12 e atualizou as issues #579 (KPI) e #580 (higiene): `infra-ci-d-` 0731, 0956, 1210, 1426, 1429
- ledger 20261217043000 reapontou o cron diário para refresh_dashboard_views(); 7 execuções com sucesso em 7 dias (db/outros.json): `relatorios-` 0332, 0344, 0345, 0466, 0513
- testes executados no job Unit Tests com sucesso, run 51736978809 do ci.yml na main (110b2a3b, 25/12): `avaliacao--` 0338, 0340, 0342, 0343, 0344
- CPF, PIS e salário são projetados por papel no servidor (etapa QA 052, view v_colaboradores_pii_projetada) e os testes unitários da main estão verdes: `colaborado-` 0758, 0806, 0829, 0941
- DesligamentoDetailSheet.tsx:261 grava em_andamento e a etapa calculo_rescisao; ORDEM_ETAPAS deriva de DESLIGAMENTO_ETAPA (workflow-status.ts:100): `rescisao-d-` 0177, 0282, 0334, 0335
- DesligamentoDetailSheet.tsx:318 chama processarPagamento, que fecha o vínculo em rescisaoService.ts:505: `colaborado-` 0846, 0857, 0862, 0869
- OnboardingDashboard.tsx removido na main (etapa QA 179, commit 9209aeae); AdmissoesDashboard é o vivo: `admissao-o-` 0093, 0249, 0328, 0334
- PR #1014 (CandidatoFormDialog.tsx: criar, editar, excluir) e PR #1032 (RegistrarEventoHistorico.tsx: entrevista, teste, anotação); PDI tem aba em /avaliacao: `recrutamen-` 0001, 0003, 0028, 0029
- PRs #106, #145 e #584 constam como MERGED na API do GitHub: `infra-ci-d-` 0709, 1099, 1322, 1394
- cards SaudeResumoCard e AlertasProximasCard existem em src/components/dashboard/SaudeResumoCard.tsx e estão na DashboardPage (PR #1654): `relatorios-` 0574, 0575, 0582, 0588
- cbo 2.694, cnae 1.332, faixas_irrf 10 e faixas_inss 8 linhas em produção (20261214200000 e 20261214210000 no ledger): `banco-migr-` 0464, 0465, 0466, 0467
- check "Validar e publicar Edge Functions no canônico" verde na main 171b09e9; SUPABASE_ACCESS_TOKEN do ambiente renovado em 21/12: `infra-ci-d-` 0593, 0727, 0806, 1544
- faixas_inss (8 linhas) e faixas_irrf (10) com ano em produção, lidas por faixasTributariasService.ts: `folha-paga-` 0029, 0030, 0073, 0235
- ledger de produção contém 20261129140000 (revoga record_failed_login/check_login_lock de authenticated): `AUD-16-` 7 · `AUD-2-` 1 · `seguranca--` 0441, 0715
- src/components/obrigacoes/GerarDctfWebDialog.tsx chama edgeFunctionsService.gerarDctfWeb a partir da aba DCTFWeb (commit 0d6d4780, #1019): `esocial-fi-` 0026, 0244, 0420, 0566
- src/services/telemetriaService.ts:63 usa as RPCs dp_telemetria_listar/dp_telemetria_purgar (existem no banco); sem acesso direto à tabela: `infra-ci-d-` 0390, 0696, 0703, 1469
- tabela trct/grrf existe em produção com 4 policies e CHECK de status (migration 20261211210000:42 e :69): `rescisao-d-` 0187, 0188, 0192, 0197
- view existe em produção no catálogo de 25/12/2026 (db/tabelas.txt): `banco-migr-` 0502, 0506, 0507, 0510
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (588): `AUD-1-` 3 · `AUD-13-` 3, 4 · `AUD-3-` 1, 2 · `AUD-4-` 1 · `AUD-6-` 3 · `AUD-X-` 1 · `DP-` 0007, 0009, 0016, 0018, 0029, 0036, 0037, 0038, 0039, 0041, 0042, 0043, 0052, 0061, 0062, 0107, 0109, 0110, 0111, 0112, 0113, 0114, 0115, 0116, 0117, 0118, 0119, 0120, 0139, 0144, 0145, 0146, 0149, 0150, 0152, 0153, 0154, 0155, 0156, 0157, 0158, 0159, 0160, 0162 · `VA-` 08, 10, 12, 49, 50, 65 · `admissao-o-` 0095, 0124, 0125, 0126, 0127, 0128, 0170, 0260 · `avaliacao--` 0021, 0026, 0027, 0028, 0070, 0094, 0097, 0181, 0204, 0228, 0277, 0278, 0279 · `banco-migr-` 0043, 0160, 0176, 0266, 0275, 0311, 0312, 0313, 0314, 0315, 0319, 0322, 0323, 0324, 0325, 0326, 0327, 0328, 0329, 0330, 0355, 0407, 0408, 0409, 0434, 0472, 0474, 0475, 0494, 0535, 0539, 0556, 0637, 0670, 0748, 0761, 0764, 0782, 0795, 0805, 0807, 0808, 0825, 0827, 0828, 0829, 0833, 0837, 0838, 0840, 0841, 0842, 0871, 0898, 0921, 0936, 1134, 1152, 1223, 1230, 1449, 1463, 1644, 1704, 1708, 1795 · `beneficios-` 0063, 0135, 0139, 0157, 0163, 0176, 0177, 0227, 0359 · `colaborado-` 0030, 0043, 0116, 0119, 0120, 0157, 0285, 0327, 0335, 0340, 0346, 0348, 0349, 0350, 0351, 0377, 0378, 0458, 0460, 0546, 0614, 0652, 0790, 0796, 0799 · `documentos-` 0088, 0108, 0112, 0115, 0117, 0131, 0212, 0220, 0242, 0279, 0283, 0284, 0310 · `edge-funct-` 0036, 0052, 0078, 0091, 0107, 0108, 0134, 0140, 0161, 0162, 0169, 0170, 0171, 0199, 0257, 0342, 0352, 0386, 0394, 0456, 0457, 0468, 0474, 0487, 0512, 0520, 0523, 0540, 0556, 0559, 0570 · `esocial-fi-` 0001, 0002, 0154, 0381, 0387, 0392, 0419, 0422, 0438, 0461, 0463, 0646, 0681, 0700 · `ferias-afa-` 0071, 0080, 0119, 0143, 0152, 0184, 0187, 0190, 0191, 0193, 0199, 0213, 0248, 0249, 0271, 0281, 0282, 0283, 0285, 0295, 0296, 0322, 0323, 0324, 0325, 0333, 0367, 0369, 0378, 0384 · `folha-paga-` 0020, 0045, 0188, 0307, 0323, 0327, 0328, 0330, 0358, 0389, 0394, 0416, 0432, 0441, 0442, 0443, 0444, 0445, 0447, 0448, 0502, 0636, 0696, 0735, 0763, 0788, 0790 · `infra-ci-d-` 0038, 0066, 0170, 0174, 0191, 0256, 0291, 0357, 0358, 0371, 0372, 0383, 0392, 0427, 0432, 0433, 0438, 0639, 0649, 0669, 0698, 0711, 0729, 0841, 0941, 1011, 1018, 1070, 1072, 1098, 1103, 1110, 1137, 1148, 1250, 1254, 1261, 1373, 1404, 1414, 1420, 1461, 1481, 1500, 1506, 1507, 1524, 1551, 1553, 1669 · `integracoe-` 0025, 0097, 0099, 0318, 0319, 0337, 0497, 0516, 0557, 0623 · `outros-` 0016, 0029, 0378, 0383, 0433, 0434, 0444, 0451, 0457, 0482, 0485, 0486, 0488, 0603, 0620, 0641, 0647, 0648, 0650, 0670, 0710, 0724, 0736, 0771 · `ponto-jorn-` 0007, 0016, 0021, 0022, 0023, 0026, 0031, 0036, 0042, 0101, 0123, 0137, 0171, 0190, 0220, 0244, 0247, 0271, 0280, 0283, 0297, 0301, 0305, 0316, 0317, 0318, 0323, 0343, 0405, 0448, 0454, 0457, 0473, 0573, 0607, 0640 · `recrutamen-` 0052 · `relatorios-` 0049, 0257, 0284, 0286, 0292, 0300, 0307, 0315, 0317, 0324, 0334, 0336, 0376, 0436, 0468, 0570 · `rescisao-d-` 0147, 0151, 0191, 0240, 0296 · `seguranca--` 0007, 0046, 0052, 0056, 0079, 0136, 0151, 0154, 0201, 0264, 0268, 0356, 0368, 0370, 0373, 0375, 0397, 0430, 0486, 0491, 0496, 0573, 0574, 0575, 0580, 0591, 0592, 0593, 0598, 0603, 0604, 0605, 0606, 0609, 0643, 0724, 0728, 0740, 0758, 0869, 0875, 0877, 0899, 0944, 0976, 0986, 0987, 0998, 1029, 1046, 1065, 1102, 1109, 1118, 1244, 1326, 1456 · `sst-saude--` 0041, 0067, 0078 · `testes-qua-` 0072, 0279, 0280, 0281, 0475, 0476, 0515, 0528, 0632, 0730, 0765, 0851, 0925, 0936, 0937, 1086, 1089, 1094, 1101, 1146, 1148, 1171, 1181, 1285, 1289, 1326, 1327, 1406, 1410, 1411, 1420, 1439, 1575, 1589, 1590, 1591, 1593, 1598, 1599, 1616, 1660, 1719, 1732, 1738, 1834, 1872, 1880, 1963, 1982, 1983, 1988, 1993, 1995, 2007, 2025, 2067, 2068, 2106 · `treinament-` 0043, 0044, 0134, 0193, 0212, 0228, 0250, 0385 · `ui-ux-desi-` 0005, 0006, 0007, 0254, 0314, 0323, 0341, 0829, 0924, 0961, 0962, 0984, 1035, 1097, 1098, 1101, 1102, 1119, 1131, 1132, 1200, 1204, 1354, 1361, 1370, 1390

#### Substituído por outra solução em uso — 810

- infra por código (Kubernetes, Helm, Terraform, Ansible) arquivada em docs/_archive/infra-experimental, CDK nunca existiu; produção é Vercel + Supabase (docs/agentes/arquitetura.md): `infra-ci-d-` 0039, 0123, 0124, 0125, 0126, 0195, 0196, 0197, 0198, 0199, 0200, 0564, 0579, 0581, 0663, 0664, 0665, 0666
- demonstração feita no cliente Supabase (client.ts:8-9), sem tocar nos hooks (#1585): `ui-ux-desi-` 1411, 1421, 1422, 1423, 1424, 1425, 1426, 1427, 1428, 1429, 1430, 1431, 1432, 1433, 1434
- lógica em src/calculators, com teste em src/calculators/__tests__ (beneficios, impostos, rescisao, calculatorExtra, scenarios): `testes-qua-` 0895, 0896, 0897, 0898, 0899, 0900, 0901, 0902, 0903, 0904, 0905, 0906, 0907, 0908, 0909
- arquivo index.ts/tipo de pasta que não existe na arquitetura atual (sem src/features); os módulos são importados direto: `admissao-o-` 0005, 0006, 0062, 0063 · `colaborado-` 0003, 0004, 0005, 0006, 0007, 0008, 0009 · `documentos-` 0003
- telas atuais usam páginas próprias; o componente do teste não existe hoje (equivalentes: ColaboradoresPage e ColaboradorFormPage, com teste, e ColaboradorDetalhesPage, na E174): `colaborado-` 0067, 0068, 0069, 0070, 0071, 0072, 0073, 0074, 0075, 0141, 0142, 0143
- papel coberto por MetricCard, HeadcountOverviewCard, DepartmentsCard, AnalyticsSection, QuickActionsGrid e DashboardHeader em src/components/dashboard: `relatorios-` 0234, 0235, 0237, 0239, 0240, 0241, 0242, 0243, 0244, 0246, 0248
- estado do servidor/cache é do TanStack Query (src/lib/queryClient.ts), service worker (public/sw-custom.js) e cabeçalhos da Vercel: `infra-ci-d-` 0161, 0164, 0166, 0168, 0171, 0172, 0173, 0271, 0275, 0287
- nome de plano antigo; a função é cumprida por ESocialPage, ESocialEventViewer, ESocialTimeline e tabs.tsx, que têm testes em src/components/__tests__: `esocial-fi-` 0180, 0181, 0182, 0183, 0201, 0202, 0205, 0333, 0336, 0338
- coberto por E048 (classes sem CSS, já concluída em #1938) do PLANO-150 (docs/auditoria-design): `ui-ux-desi-` 0483, 0496, 1275, 1277, 1278, 1280, 1282, 1283, 1291
- componente/hook trocado por GlobalAuditLogTab, UnifiedAuditSection e useTrilhaAuditoriaUnificada, que têm teste: `seguranca--` 0117, 0118, 0119, 0120, 0121, 0122, 0123, 0140
- SignaturePad, AssinaturasPage e AssinarContratoPage; o componente do teste não existe hoje: `documentos-` 0023, 0024, 0025, 0026, 0035, 0036, 0056
- exportação feita direto em src/pages/BackupPage.tsx + src/services/backupService.ts, com teste próprio: `infra-ci-d-` 0058, 0059, 0060, 0061, 0062, 0063, 0279
- src/lib/masks.ts, com teste em src/lib/__tests__/masks.test.ts: `testes-qua-` 0910, 0912, 0913, 0915, 0916, 0933, 0939
- FeriadosPage.tsx, com teste src/pages/__tests__/FeriadosPage.test.tsx: `colaborado-` 0087, 0088, 0089, 0090, 0109, 0139
- estrutura por pages/services/hooks; o barrel previsto não tem consumidor: `seguranca--` 0038, 0040, 0041, 0042, 0043, 0044
- tipos gerados do Supabase, src/schemas/folha.ts e workflow-status.ts cobrem o domínio: `folha-paga-` 0261, 0262, 0263, 0264, 0265, 0598
- DocumentosPage.tsx concentra lista, filtro e envio; o teste dela está na E174: `documentos-` 0030, 0046, 0047, 0048, 0356
- EmpresaFormPage tem teste e EmpresasPage entra na E174; o componente citado não existe hoje: `colaborado-` 0081, 0082, 0083, 0084, 0085
- NovoDepartamentoDialog e DepartamentosPage, ambos com teste: `colaborado-` 0076, 0077, 0078, 0079, 0080
- avisos de prazo e pendência já saem no painel (useAlertasPreditivos, usePendencias, useContratosVencendo): `ui-ux-desi-` 0329, 0330, 0331, 0332, 0333
- cards e diálogo de cargo ficam em CargosPage.tsx; o teste da página está na E174: `colaborado-` 0063, 0064, 0065, 0066, 0140
- entrada validada por Zod na edge calcular-rescisao/index.ts, validateTablePayload no service e CHECKs do banco: `rescisao-d-` 0083, 0112, 0113, 0114, 0348
- gráficos usam recharts direto com a dica única src/components/ui/tooltipGrafico: `relatorios-` 0222, 0259, 0260, 0262, 0263
- nome de plano antigo; a contabilidade usa contabilidadeService/canalContabilidadeService e as páginas Contabilidade e Canal: `esocial-fi-` 0184, 0185, 0189, 0200, 0204
- react-hook-form com zod e forms/FormField.tsx: `ui-ux-desi-` 0669, 0769, 0770, 0807, 0814
- src/utils/format.ts e dateLocal.ts, com testes format.test.ts e dateLocal.test.ts: `testes-qua-` 0918, 0919, 0929, 0930, 0932
- tipos gerados do banco em src/integrations/supabase/types.ts cobrem o domínio: `beneficios-` 0119, 0120, 0121, 0122, 0123
- useDesligamentos.ts e rescisaoService.ts cobrem listagem e mutações, com testes próprios: `rescisao-d-` 0018, 0019, 0033, 0034, 0048
- HoleritesPage e gerar-holerite cobrem o holerite; hook e service únicos não foram adotados: `folha-paga-` 0038, 0051, 0107, 0109
- UsuariosPage.tsx, com teste src/pages/__tests__/UsuariosPage.test.tsx: `colaborado-` 0104, 0111, 0154, 0155
- a pasta citada não existe em src/components; as peças são importadas pelo arquivo (organização por domínio): `ui-ux-desi-` 0011, 0012, 0013, 0014
- deploy de produção pela integração Git da Vercel (docs/agentes/arquitetura.md, tabela de workflows: deploy.yml só valida o build): `infra-ci-d-` 0037, 0090, 0259, 0571
- exames reais estão em asos e exames_agendamentos; decisoes-e-gaps.md (QA-067) registra a tabela como nunca aplicada e a não aplicar: `sst-saude--` 0098, 0100, 0102, 0104
- formulários vivem nas páginas EmpresaFormPage, EmpresasPage, ColaboradorFormPage e PerfilPage, todas em rota: `colaborado-` 0280, 0281, 0282, 0283
- gestão de usuários vive em UsuariosPage.tsx com a edge admin-usuarios, que valida os dados: `seguranca--` 0060, 1412, 1416, 1421
- lista, cartões e diálogo estão em BeneficiosPage e AdesoesBeneficioDialog, com testes: `beneficios-` 0030, 0031, 0032, 0138
- movimentos de pulso, entrada e escala em ui/motion-presets.ts e tailwind.config.js: `ui-ux-desi-` 0495, 0497, 0498, 0499
- os arquivos foram trazidos e estão em uso na ficha (AfastamentosTab, SSTResumoTab, ComplianceTab): `colaborado-` 0841, 0842, 0843, 0845
- pasta citada não existe; os testes vivem em src/components/__tests__ e em cada domínio: `ui-ux-desi-` 0015, 0017, 0018, 0019
- rotinas por pg_cron (40 jobs ativos) e agendador-edge.yml: `infra-ci-d-` 0277, 0284, 0294, 1020
- usePermissions com cache do react-query faz o papel do Context: `seguranca--` 0134, 0146, 0297, 0299
- useQuery/useMutation do React Query fazem esse papel em src/hooks: `ui-ux-desi-` 0751, 0766, 0783, 0806
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (535): `AUD-17-` 4 · `VA-` 16, 30 · `admissao-o-` 0021, 0024, 0026, 0027, 0028, 0029, 0030, 0149, 0261, 0262, 0271 · `avaliacao--` 0047, 0052, 0254 · `banco-migr-` 0051, 0063, 0071, 0073, 0078, 0080, 0082, 0087, 0089, 0090, 0091, 0094, 0107, 0108, 0109, 0112, 0113, 0114, 0398, 0399, 0628, 0672, 0800, 1722 · `beneficios-` 0005, 0006, 0007, 0023, 0027, 0038, 0052, 0053, 0056, 0088, 0097, 0172, 0173, 0174, 0175 · `colaborado-` 0025, 0029, 0048, 0049, 0055, 0091, 0092, 0093, 0094, 0103, 0138, 0147, 0149, 0150, 0151, 0152, 0158, 0203, 0204, 0372, 0440, 0457, 0482, 0684, 0685, 0755, 0761 · `documentos-` 0004, 0028, 0029, 0034, 0042, 0049, 0050, 0051, 0067, 0069, 0071, 0074 · `edge-funct-` 0001, 0047, 0054, 0058, 0093, 0132, 0143, 0363, 0493 · `esocial-fi-` 0071, 0164, 0167, 0168, 0179, 0198, 0203, 0330, 0331, 0462 · `ferias-afa-` 0025, 0035, 0036, 0039, 0040, 0041, 0042, 0043, 0044, 0045, 0047, 0048, 0049, 0050, 0051, 0055, 0056, 0067, 0068, 0069, 0070, 0078, 0091, 0092, 0096, 0186, 0189, 0408 · `folha-paga-` 0021, 0022, 0027, 0035, 0053, 0054, 0101, 0104, 0108, 0110, 0111, 0112, 0113, 0116, 0117, 0122, 0201, 0202, 0229, 0245, 0260, 0285, 0375, 0418, 0423, 0424, 0425, 0426, 0427, 0428, 0429, 0430, 0431, 0433, 0434, 0435, 0436, 0437, 0438, 0439, 0486, 0491, 0596, 0908, 0931 · `infra-ci-d-` 0051, 0087, 0137, 0151, 0187, 0201, 0238, 0244, 0261, 0269, 0272, 0273, 0282, 0286, 0303, 0421, 0430, 0431, 1046, 1073, 1113, 1135, 1333, 1345, 1431, 1486, 1554, 1638, 1649 · `integracoe-` 0022, 0036, 0038, 0049, 0065, 0101, 0103, 0107, 0109, 0110, 0112, 0113, 0114, 0115, 0116, 0141, 0184, 0187, 0213, 0216, 0219, 0220, 0221, 0224, 0233, 0234, 0236, 0238, 0241, 0242, 0249, 0263, 0282, 0297, 0306, 0313, 0356, 0381, 0457, 0462, 0524, 0539, 0540, 0575, 0630 · `outros-` 0014, 0063, 0081, 0088, 0089, 0097, 0123, 0163, 0165, 0245, 0322, 0354, 0377, 0391, 0396, 0403, 0413, 0421, 0504, 0726, 0761, 0772 · `ponto-jorn-` 0027, 0046, 0056, 0064, 0065, 0066, 0067, 0068, 0070, 0074, 0076, 0077, 0078, 0079, 0080, 0082, 0100, 0143, 0167, 0180, 0189, 0198, 0200, 0201, 0207, 0231, 0352, 0354, 0358, 0360, 0361, 0414, 0511, 0622, 0624, 0655, 0665, 0670, 0684, 0685, 0686, 0687, 0688, 0691, 0693, 0695 · `recrutamen-` 0022, 0023 · `relatorios-` 0027, 0036, 0037, 0044, 0051, 0137, 0213, 0215, 0223, 0224, 0225, 0249, 0265, 0310, 0330, 0331, 0333, 0337, 0342, 0343, 0586 · `rescisao-d-` 0023, 0024, 0025, 0060, 0072, 0104, 0105, 0106 · `seguranca--` 0039, 0047, 0083, 0084, 0113, 0125, 0126, 0127, 0137, 0144, 0149, 0153, 0173, 0174, 0176, 0178, 0301, 0308, 0309, 0320, 0322, 0327, 0336, 0344, 0423, 0448, 0584, 0587, 0589, 0596, 0610, 0628, 0681, 0682, 0938, 1328, 1413, 1423, 1429, 1433 · `sst-saude--` 0004, 0007, 0020, 0101, 0103 · `testes-qua-` 0062, 0063, 0066, 0078, 0146, 0213, 0214, 0615, 0786, 0917, 0920, 0921, 0923, 0927, 0928, 0935, 0938, 0940, 1081, 1088, 1096, 1105, 1134, 1135, 1144, 1152, 1155, 1170, 1177, 1328, 1594, 1601, 1602, 1999, 2019, 2023, 2052, 2076 · `treinament-` 0050, 0051, 0052, 0053 · `ui-ux-desi-` 0030, 0120, 0211, 0214, 0219, 0223, 0226, 0230, 0232, 0252, 0253, 0279, 0282, 0283, 0284, 0313, 0315, 0316, 0326, 0335, 0336, 0337, 0340, 0345, 0355, 0373, 0381, 0382, 0383, 0384, 0385, 0386, 0387, 0388, 0389, 0390, 0391, 0392, 0393, 0394, 0395, 0396, 0400, 0402, 0435, 0437, 0438, 0439, 0440, 0441, 0442, 0443, 0464, 0488, 0489, 0505, 0641, 0650, 0658, 0672, 0773, 0797, 0811, 0820, 0821, 0823, 0824, 0830, 0831, 0833, 0855, 0868, 0870, 0872, 0875, 0879, 0880, 0894, 0902, 0913, 0915, 0917, 0928, 1030, 1058, 1059, 1381, 1442

#### Descartado por decisão registrada ou por não fazer sentido — 917

- o componente/hook/serviço do título não existe em src nem é importado; sem alvo para testar ou expandir: `relatorios-` 0052, 0053, 0054, 0055, 0056, 0057, 0058, 0059, 0060, 0061, 0063, 0065, 0066, 0067, 0068, 0069, 0070, 0071, 0072, 0074, 0075, 0076, 0077, 0078, 0079, 0080, 0081, 0082, 0084, 0085, 0086, 0087, 0088, 0089, 0091, 0092, 0093, 0094, 0095, 0096, 0097, 0098, 0099, 0104, 0105, 0106, 0107, 0111, 0113, 0114, 0115, 0116, 0117, 0118, 0119, 0120, 0121, 0122, 0126, 0228, 0264
- plano V15 arquivado em docs/_archive/PLANO_IMPLEMENTACAO_V15_EXAUSTIVO.md; o arquivo não existe e nada o importa: `outros-` 0040, 0041, 0042, 0043, 0044, 0045, 0046, 0047, 0048, 0049, 0050, 0051, 0052, 0053, 0054, 0055, 0056, 0057, 0058, 0059, 0061, 0062, 0064, 0065, 0066, 0067, 0068, 0069, 0070, 0071, 0072, 0073, 0074, 0075, 0077, 0078, 0079, 0080, 0082, 0083, 0084, 0085, 0086, 0087, 0090, 0091, 0092, 0093, 0095, 0096, 0098, 0099, 0100 · `relatorios-` 0005, 0006, 0007, 0008
- padrão .real.ts abandonado (nenhum arquivo em src); planos V17 a V19 estão em docs/_archive: `outros-` 0147, 0148, 0154, 0155, 0156, 0158, 0159, 0160, 0161 · `relatorios-` 0042, 0043, 0046, 0047
- componentes do plano arquivado não existem em src; os reais têm testes próprios: `testes-qua-` 0520, 0521, 0522, 0524, 0525, 0526, 0527, 0529, 0530, 0531, 0532
- tabela/função legada nunca aplicada; docs/agentes/decisoes-e-gaps.md:533-549 (QA-067) manda não escrever código contra ela: `rescisao-d-` 0186, 0189, 0193, 0194, 0195, 0196, 0198, 0199
- módulo-alvo não existe em src/utils nem src/lib na main 171b09e9: `testes-qua-` 0064, 0065, 0067, 0073, 0074, 0075, 0076
- 20261013130000 trocou os crons antigos; o nome não consta em db/cron.txt: `seguranca--` 0611, 0613, 0614, 0616, 0617, 0618
- página não existe em src/pages (ls), logo não há fluxo a testar: `testes-qua-` 0773, 0774, 0775, 0779, 0780, 0781
- encryptionService.ts:11-25 registra que cifra de dado pessoal não fica no navegador: `seguranca--` 0150, 0155, 0175, 0306, 0307
- 20261215120000 tirou a purga da agenda por regra do dono "nada é apagado": `seguranca--` 1008, 1015, 1016, 1020
- arquivo-índice do plano V15 não existe; helpers em src/test/ são importados direto: `testes-qua-` 0029, 0030, 0031, 0032
- ledger 20261210050000 retirou as funções órfãs; a limpeza roda por outros crons: `seguranca--` 0582, 0583, 0585, 0594
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (731): `avaliacao--` 0054, 0221 · `banco-migr-` 0446 · `esocial-fi-` 0014, 0015 · `ferias-afa-` 0182, 0185 · `infra-ci-d-` 0252 · `integracoe-` 0009, 0043, 0044, 0045, 0046, 0047, 0048, 0050, 0051, 0053, 0055, 0058, 0059, 0060, 0064, 0067, 0085, 0093, 0100, 0102, 0246, 0247, 0382, 0610, 0611, 0612, 0613, 0614, 0615, 0616, 0617, 0618, 0619, 0620 · `ponto-jorn-` 0344, 0345, 0346, 0347, 0348, 0350, 0351, 0355, 0356, 0357 · `recrutamen-` 0147 · `relatorios-` 0064 · `rescisao-d-` 0005, 0006 · `seguranca--` 0576, 0586, 0588, 0590, 0848, 1077 · `testes-qua-` 0046, 0092, 0093, 0094, 0095, 0096, 0097, 0098, 0099, 0100, 0102, 0103, 0105, 0106, 0107, 0109, 0112, 0114, 0115, 0120, 0126, 0127, 0128, 0129, 0130, 0131, 0132, 0133, 0134, 0135, 0136, 0138, 0139, 0141, 0142, 0143, 0144, 0147, 0149, 0150, 0151, 0152, 0153, 0154, 0155, 0157, 0158, 0159, 0160, 0162, 0164, 0165, 0167, 0169, 0171, 0172, 0173, 0174, 0175, 0176, 0177, 0178, 0179, 0180, 0181, 0182, 0183, 0184, 0185, 0187, 0188, 0189, 0190, 0192, 0193, 0194, 0195, 0196, 0197, 0198, 0199, 0200, 0201, 0202, 0203, 0204, 0205, 0206, 0207, 0210, 0211, 0212, 0219, 0221, 0223, 0224, 0225, 0226, 0227, 0228, 0229, 0230, 0231, 0234, 0235, 0236, 0238, 0240, 0241, 0242, 0243, 0244, 0245, 0246, 0247, 0248, 0249, 0251, 0252, 0254, 0255, 0256, 0257, 0258, 0259, 0260, 0261, 0262, 0263, 0264, 0265, 0272, 0273, 0276, 0277, 0278, 0282, 0283, 0284, 0285, 0286, 0287, 0289, 0290, 0291, 0292, 0293, 0294, 0295, 0296, 0297, 0299, 0303, 0314, 0332, 0333, 0357, 0358, 0361, 0362, 0363, 0364, 0365, 0366, 0368, 0370, 0371, 0372, 0373, 0374, 0375, 0376, 0377, 0378, 0379, 0380, 0381, 0383, 0384, 0385, 0386, 0387, 0389, 0392, 0393, 0394, 0396, 0399, 0400, 0401, 0402, 0403, 0404, 0405, 0406, 0408, 0409, 0410, 0411, 0412, 0414, 0415, 0430, 0431, 0432, 0433, 0434, 0435, 0436, 0440, 0442, 0443, 0444, 0445, 0446, 0447, 0452, 0456, 0457, 0458, 0459, 0460, 0461, 0463, 0464, 0467, 0470, 0472, 0474, 0479, 0480, 0484, 0513, 0533, 0539, 0540, 0541, 0543, 0544, 0556, 0557, 0559, 0561, 0562, 0563, 0566, 0567, 0568, 0569, 0570, 0571, 0574, 0575, 0576, 0579, 0580, 0581, 0582, 0583, 0584, 0585, 0586, 0587, 0588, 0589, 0590, 0593, 0594, 0595, 0596, 0597, 0598, 0599, 0600, 0601, 0602, 0603, 0605, 0606, 0607, 0608, 0609, 0610, 0611, 0612, 0613, 0614, 0616, 0617, 0618, 0621, 0622, 0624, 0625, 0626, 0627, 0628, 0629, 0630, 0631, 0633, 0634, 0635, 0637, 0639, 0640, 0641, 0642, 0643, 0650, 0651, 0652, 0659, 0660, 0661, 0662, 0666, 0668, 0669, 0671, 0672, 0673, 0674, 0675, 0676, 0677, 0678, 0679, 0680, 0681, 0683, 0684, 0685, 0686, 0687, 0690, 0691, 0692, 0693, 0694, 0695, 0697, 0699, 0701, 0702, 0703, 0704, 0705, 0706, 0708, 0709, 0710, 0711, 0712, 0713, 0714, 0715, 0716, 0717, 0718, 0720, 0721, 0722, 0723, 0726, 0729, 0733, 0734, 0738, 0740, 0743, 0744, 0748, 0749, 0754, 0759, 0784, 0785, 0787, 0788, 0789, 0790, 0791, 0792, 0793, 0794, 0795, 0796, 0797, 0798, 0799, 0800, 0801, 0802, 0803, 0804, 0805, 0806, 0807, 0808, 0809, 0810, 0811, 0812, 0813, 0814, 0815, 0816, 0817, 0818, 0819, 0820, 0821, 0822, 0823, 0824, 0825, 0833, 0834, 0836, 0838, 0839, 0842, 0845, 0846, 0847, 0848, 0849, 0850, 0853, 0854, 0855, 0856, 0857, 0858, 0859, 0860, 0861, 0862, 0863, 0864, 0865, 0866, 0867, 0868, 0869, 0870, 0871, 0872, 0873, 0874, 0875, 0877, 0879, 0880, 0881, 0882, 0884, 0885, 0914, 0922, 0926, 0931, 0934, 0941, 0943, 0944, 0945, 0946, 0948, 0949, 0952, 0953, 0955, 0957, 0958, 0960, 0961, 0963, 0965, 0966, 0967, 0968, 0969, 0970, 0971, 0972, 0974, 0975, 0976, 0977, 0978, 0979, 0980, 0981, 0982, 0983, 0993, 0994, 0995, 0996, 0997, 0998, 0999, 1000, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1031, 1032, 1033, 1035, 1036, 1037, 1038, 1039, 1040, 1041, 1042, 1043, 1044, 1045, 1046, 1047, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059, 1060, 1061, 1062, 1063, 1064, 1065, 1066, 1067, 1068, 1069, 1071, 1072, 1073, 1074, 1077, 1079, 1084, 1085, 1087, 1091, 1092, 1095, 1097, 1100, 1102, 1103, 1108, 1109, 1110, 1112, 1114, 1115, 1116, 1117, 1119, 1120, 1121, 1122, 1123, 1124, 1126, 1127, 1128, 1129, 1130, 1131, 1132, 1133, 1136, 1137, 1138, 1139, 1140, 1141, 1142, 1143, 1145, 1149, 1150, 1151, 1153, 1154, 1156, 1157, 1158, 1161, 1162, 1164, 1165, 1166, 1168, 1169, 1172, 1173, 1174, 1175, 1176, 1179, 1180, 1182, 1183, 1220, 1235, 1236, 1237, 1238, 1314, 1713, 1746, 1957, 1958, 1959, 1960, 1961, 1962, 1964, 1965, 1967, 1968, 1969, 1970, 1971, 1972, 1973, 1974, 1976, 2012, 2021 · `ui-ux-desi-` 1158, 1161

#### Sem ação: registro histórico, regra vencida ou item sem conteúdo executável — 266

- métrica de tamanho ou contagem de arquivos, sem funcionalidade faltando: `outros-` 0162, 0405, 0407, 0408, 0415, 0416, 0418, 0424, 0514, 0515
- o plano não nomeia os itens; não há lista para conferir: `outros-` 0125, 0126, 0512, 0513, 0516, 0517, 0534, 0535, 0536 · `relatorios-` 0210
- scripts locais de sincronização na máquina do responsável; não participam do CI nem de produção: `infra-ci-d-` 0451, 0499, 0536, 0537, 0538, 0539, 0540, 0541, 0542
- componente/hook que não existe no código atual e sem função equivalente a testar: `colaborado-` 0062, 0102, 0144, 0145, 0146, 0153, 0156
- formato de seção de auditoria de julho; superado por docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29: `testes-qua-` 1262, 1263, 1264, 1265, 1268, 1269, 1272
- o plano de origem cita só uma quantidade, sem listar o que é; não há o que executar: `ui-ux-desi-` 0117, 0572, 0871, 0873, 1036, 1037, 1038
- padrões de arquitetura distribuída (sharding, event sourcing, CQRS, saga, mensageria, trava distribuída) não têm problema correspondente em um monólito Supabase; o banco já usa advisory lock onde precisa: `infra-ci-d-` 0241, 0245, 0246, 0247, 0248, 0249, 0250
- pede teste de componente que nunca existiu; FolhaPage e CalculoFolhaWizard têm testes tratados em E021: `folha-paga-` 0137, 0138, 0139, 0140, 0141, 0142, 0144
- só cita uma quantidade de itens, sem lista; os itens concretos têm ID próprio: `seguranca--` 0679, 0683, 0684, 0685, 0702, 0703, 0704
- contagem histórica de testes, sem lista nominal para conferir: `testes-qua-` 1301, 1360, 1364, 1436, 1573, 2103
- registro histórico de auditoria/plano anterior; o acompanhamento vigente é docs/qa/05-PROGRESSO.md: `infra-ci-d-` 0304, 0307, 0808, 0957, 0977, 1211
- atalho de script npm sem efeito; os equivalentes existem no package.json: `infra-ci-d-` 0101, 1633, 1634, 1635, 1647
- evento extinto na simplificação do eSocial (leiaute S-1.0); não há o que implementar: `esocial-fi-` 0049, 0050, 0130, 0131, 0352
- meta de tamanho/completude por arquivo, sem defeito associado: `testes-qua-` 1251, 1255, 1256, 1257, 1259
- coluna de texto/ordem do roteiro de backup, não é status; falso positivo da auditoria: `infra-ci-d-` 0407, 0408, 0409, 0410
- declaração antiga agregada, sem lista de itens ou de repositório fora deste projeto: `outros-` 0151, 0510, 0511, 0588
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (160): `DP-` 0055, 0058, 0059, 0060, 0104, 0121, 0122, 0123, 0124, 0125, 0126, 0127, 0128, 0129, 0130, 0131, 0132, 0133, 0134, 0135, 0136, 0137, 0138, 0141, 0142, 0143, 0147, 0148 · `admissao-o-` 0025, 0049 · `avaliacao--` 0076, 0078, 0341, 0380 · `banco-migr-` 0059, 0396, 0410, 0538, 0625, 0639, 1086, 1274, 1408, 1451, 1600, 1735 · `colaborado-` 0757 · `documentos-` 0045 · `edge-funct-` 0245 · `esocial-fi-` 0030, 0206, 0251, 0252, 0356, 0484, 0485, 0526 · `ferias-afa-` 0005, 0006, 0398, 0409 · `folha-paga-` 0157, 0158, 0160, 0586, 0587, 0658 · `infra-ci-d-` 0083, 0114, 0255, 0276, 0278, 0292, 0359, 0361, 0453, 0561, 0563, 0572, 0576, 0759, 0789, 0790, 0935, 0937, 1027, 1077, 1101, 1243, 1389, 1418, 1423, 1427, 1576, 1646 · `integracoe-` 0251, 0372, 0377, 0567 · `outros-` 0060, 0076, 0150, 0157, 0587, 0640, 0664, 0704, 0824 · `ponto-jorn-` 0011, 0012, 0013, 0081, 0086, 0090, 0091, 0390, 0678, 0689 · `recrutamen-` 0020 · `relatorios-` 0550, 0564 · `rescisao-d-` 0375, 0394 · `seguranca--` 0003, 0147, 0148, 0156, 0293, 0294, 0295, 0296, 0561, 0562, 0563, 0564, 0597, 0599, 0601, 0722, 1231 · `testes-qua-` 0081, 0088, 0423, 0769, 0770, 1186, 1187, 1216, 1391, 1690, 1691, 1826, 2053 · `treinament-` 0214, 0425, 0426, 0428 · `ui-ux-desi-` 0267, 0306, 0318

### 8.2 Adiados por decisão

#### D02 · Transmissão automática ao governo — 59

- transmitir ao governo exige certificado ICP-Brasil A1, cliente SOAP e assinatura XMLDSig; recomendação é não fazer agora: `VA-` 38, 39 · `esocial-fi-` 0011, 0021, 0096, 0217, 0307, 0310, 0414, 0533, 0555, 0589, 0590, 0606, 0635, 0653, 0659
- validador de evento que só o governo emite (retorno); escrever agora não teria entrada para validar: `esocial-fi-` 0066, 0067, 0069, 0070, 0140, 0141, 0143, 0144
- integração oficial com FGTS Digital/DCTFWeb depende de certificado e credencial do órgão; a tela já diz que é lançamento interno e a etapa 17 guarda o protocolo oficial: `VA-` 43 · `esocial-fi-` 0033, 0531, 0532, 0552, 0611, 0633
- lote real (envelope de até 50 eventos, protocolo e consulta) só tem uso com transmissão própria; a tabela esocial_lotes tem 0 linhas: `esocial-fi-` 0109, 0334, 0359, 0386, 0607, 0639
- o upload cifrado e a leitura do .pfx já existem (certParser.ts); editar/A3/conferir CNPJ/alerta de vencimento só valem quando houver certificado — hoje certificados_digitais tem 0 linhas: `esocial-fi-` 0035, 0304, 0574, 0591
- totalizadores S-5001/5002/5003 só chegam como retorno da transmissão própria; sem ela não há o que importar nem conciliar: `esocial-fi-` 0263, 0412, 0413, 0604
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (13): `edge-funct-` 0056 · `esocial-fi-` 0073, 0170, 0474, 0525, 0588, 0620, 0645 · `folha-paga-` 0075, 0240, 0819 · `integracoe-` 0081 · `seguranca--` 0278

#### D04 · Cópia de segurança: frequência, prazo e onde guardar — 3

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (3): `infra-ci-d-` 0097, 0288, 1613

#### D11 · Alcance do administrador, papéis novos e tela de permissões — 13

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (13): `seguranca--` 0053, 0135, 0184, 0290, 0300, 0331, 0415, 0419, 0913, 0920, 1224, 1397, 1425

#### D12 · LGPD: como atender exclusão sem contrariar a regra "nada é apagado" — 7

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (7): `QA-` 046 · `outros-` 0732 · `seguranca--` 0145, 0332, 0333, 1047, 1374

#### D15 · Obrigações extintas e o que vai para o contador — 23

- tributo ou declaração da empresa (não da folha), feito pelo contador; fora do sistema de RH: `esocial-fi-` 0270, 0271, 0272, 0273, 0274, 0275, 0277, 0279
- nota fiscal/tabela fiscal de mercadoria não é função do Departamento Pessoal: `esocial-fi-` 0345, 0346, 0361, 0363
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (11): `edge-funct-` 0053 · `esocial-fi-` 0619, 0634, 0660 · `integracoe-` 0406, 0414, 0458, 0465, 0469, 0556, 0569

#### D20 · Nível da assinatura dos contratos — 10

- assinatura ICP-Brasil/provedor externo tem custo por assinatura e não há nenhum contrato gerado ainda (contratos_gerados = 0): `documentos-` 0195, 0196, 0197, 0261, 0267, 0272, 0334
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (3): `admissao-o-` 0178 · `documentos-` 0109, 0213

#### D21 · Telas que prometem o que não fazem — 3

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (3): `colaborado-` 0562, 0623 · `seguranca--` 0665

#### D25 · Módulos legais de segurança do trabalho que não existem — 21

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (21): `VA-` 31 · `banco-migr-` 1166 · `sst-saude--` 0018, 0022, 0023, 0024, 0028, 0033, 0037, 0038, 0039, 0040, 0043, 0045, 0046, 0047, 0165, 0170, 0171, 0175, 0178

#### D28 · Para onde vão os avisos de falha — 3

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (3): `infra-ci-d-` 0222, 0223, 0367

#### D29 · Quanta aprovação humana exigir nas mudanças — 10

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (10): `infra-ci-d-` 0773, 0887, 0888, 0961, 1123, 1141, 1242, 1275 · `seguranca--` 1133, 1154

#### D30 · Ambiente de homologação separado — 16

- exige projeto Supabase de homologação separado (custo mensal novo e manutenção de dados); previews da Vercel e E2E na empresa sintética seguem cobrindo: `AUD-8-` 3 · `infra-ci-d-` 0012, 0036, 0049, 0268, 0345, 0865, 1079, 1125, 1144, 1168, 1387, 1388, 1681, 1683
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (1): `seguranca--` 0819

#### D31 · O caminho por Docker ainda é plano? — 5

- só faz sentido se o deploy por container virar plano oficial; hoje produção é Vercel e o caminho já funciona como contingência: `infra-ci-d-` 0132, 0159, 0864, 1119, 1167

#### D39 · Capas de treinamento criadas por inteligência artificial — 60

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (60): `edge-funct-` 0160, 0545, 0585, 0592, 0595, 0596, 0598, 0600, 0603 · `infra-ci-d-` 1678, 1680, 1682 · `integracoe-` 0625, 0640, 0641 · `testes-qua-` 2105, 2112 · `treinament-` 0009, 0010, 0011, 0015, 0017, 0018, 0019, 0021, 0022, 0026, 0054, 0055, 0063, 0064, 0065, 0069, 0070, 0071, 0072, 0073, 0090, 0118, 0120, 0155, 0168, 0190, 0209, 0211, 0215, 0216, 0218, 0220, 0287, 0434, 0441, 0444, 0455, 0456, 0458, 0459, 0464, 0466, 0468

#### D41 · Novos recursos de IA (currículo, sentimento, previsão, fraude) — 39

- tela de administração de modelo de IA: não existe modelo treinado para administrar: `relatorios-` 0174, 0175, 0176, 0178, 0179, 0180, 0181, 0182, 0183, 0184, 0185, 0186, 0187
- modelo treinado de rotatividade/faltas é inviável com 16 colaboradores e 2 desligamentos; as regras atuais ficam: `relatorios-` 0173, 0188, 0189, 0190, 0191, 0192, 0448
- análise de sentimento lê textos íntimos do pessoal; risco de LGPD e volume quase nulo: `relatorios-` 0161, 0194, 0195, 0196
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (15): `relatorios-` 0162, 0163, 0164, 0168, 0169, 0170, 0171, 0172, 0177, 0272, 0273, 0362, 0371, 0372, 0456

#### D42 · Manual do sistema, processos do RH e página de ajuda — 30

- passo a passo de processo: depende de o RH descrever como faz hoje: `outros-` 0133, 0352, 0353, 0355, 0356, 0357, 0358, 0359, 0360, 0361, 0362, 0363, 0364, 0365, 0366, 0367, 0368, 0369, 0370, 0371
- manual, perguntas frequentes e glossário: escrever depois que as telas pararem de mudar: `outros-` 0134, 0135, 0136, 0138
- páginas de ajuda, suporte, sobre e termos dentro do sistema: publicar junto com o manual: `outros-` 0376, 0727, 0733, 0734
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (2): `outros-` 0477 · `relatorios-` 0417

#### D43 · Painéis extras: orçamento de pessoal, Metabase e montador de relatórios — 8

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (8): `edge-funct-` 0068, 0069 · `relatorios-` 0395, 0405, 0439, 0445, 0450, 0518

#### D44 · Idioma das telas — 9

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (9): `ui-ux-desi-` 0040, 0042, 0043, 0044, 0045, 0046, 0047, 0544, 1142

#### D45 · Uso no celular além do ponto — 37

- cache local de dado de negócio é vedado hoje no service worker (E-037): `ui-ux-desi-` 0292, 0363, 0367, 0368
- fila offline só existe para o ponto (usePontoOffline) e drena com a tela aberta; ampliar é decisão do dono: `ui-ux-desi-` 0035, 0216, 0361, 0369
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (29): `ui-ux-desi-` 0039, 0070, 0072, 0075, 0338, 0339, 0348, 0349, 0350, 0351, 0352, 0353, 0354, 0356, 0357, 0358, 0359, 0374, 0375, 0376, 0377, 0378, 0379, 0380, 0577, 0581, 0903, 1133, 1144

#### D46 · Páginas de Termos, Privacidade, Ajuda, Suporte e Sobre — 8

- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (8): `ui-ux-desi-` 0234, 0236, 0237, 0238, 0239, 0876, 0878, 1051

#### D48 · O que fica para depois — 1.371

- ordenar, filtrar, buscar, comparar ou limitar já é feito em cada tela; utilitário comum é só organização: `outros-` 0251, 0252, 0254, 0255, 0258, 0310, 0388, 0390, 0393, 0394, 0395, 0397, 0400, 0401
- reunir acesso a dados num serviço é reorganização; a tela já funciona: `outros-` 0387 · `relatorios-` 0011, 0016, 0020, 0026, 0031, 0128, 0219, 0221, 0227, 0525
- esteira canonical-migrations.yml: lista de lote e ledger_count editados à mão (scripts/canonical-invariants.sql parado em 20261126163000): `banco-migr-` 0613, 0614, 0638, 0762, 1228, 1375, 1387, 1534
- ferramenta paga ou servidor próprio de observabilidade sem demanda atual; Sentry + healthcheck cobrem erro, desempenho e disponibilidade: `infra-ci-d-` 0215, 0216, 0217, 0347, 0767, 0768, 1043, 1561
- réplica de leitura custa mensalidade extra e só se justifica com p95 da ponte acima de 2 s; a telemetria mostra 107 consultas lentas no histórico, sem gargalo: `infra-ci-d-` 0240, 0243, 0760, 0762, 0763, 0765, 0766, 1566
- acabamento visual do painel; tratar junto do plano de design em andamento: `relatorios-` 0558, 0561, 0563, 0565, 0567, 0572, 0591
- centralizar textos, nomes, rotas ou chaves internas não muda nada para o usuário: `outros-` 0232, 0233, 0234, 0235, 0239, 0240, 0382
- componente visual extra sem tela que o peça: `relatorios-` 0217, 0236, 0245, 0247, 0251, 0254, 0577
- scripts de simulação antigos (legacy/manual): contrato da bridge já é testado no CI: `testes-qua-` 1299, 1311, 1336, 1337, 1338, 1339, 1366
- ajuste do pooler é do Supabase gerenciado e só vale com centenas de empresas; hoje há uma empresa real: `infra-ci-d-` 0242, 0752, 0753, 0754, 0755, 1567
- alerta por limite configurável depende de medições que não são gravadas (metricas_processamento parou em 15/12 e só tinha a rotina de retenção); primeiro o aviso único da E099: `infra-ci-d-` 0231, 0640, 1063, 1497, 1624, 1625
- automatizar a lista de migrations do workflow canônico mexe na única via de alteração do banco de produção; a lista fechada é lenta, porém segura e auditada: `infra-ci-d-` 0740, 0743, 0932, 0933, 0934, 1331
- catálogo com FK de outra tabela e hook pronto; ligar ao formulário só quando o cadastro completo do eSocial for exigido: `banco-migr-` 0988, 1147, 1148, 1170, 1173, 1180
- o trace_id já é gravado na telemetria da ponte; levar log central e trace_id às ~79 funções é refatoração ampla, melhor depois de o Sentry mostrar onde falta diagnóstico: `AUD-10-` 3 · `AUD-9-` 3 · `infra-ci-d-` 0346, 0856, 1155, 1570
- reorganização grande de código (rotas, camadas, arquivos longos) sem ganho visível e com risco de regressão: `outros-` 0439, 0604, 0622, 0652, 0655 · `relatorios-` 0434
- EFD-Reinf é módulo novo inteiro (tabelas, eventos, fechamento, transmissão) e depende do certificado: `esocial-fi-` 0027, 0162, 0245, 0329, 0617
- SMS exige provedor pago: `integracoe-` 0075, 0140, 0182, 0206, 0244
- Storybook em massa: ferramenta ausente e manutenção dobrada com a vitrine /design-system: `ui-ux-desi-` 0119, 0342, 0434, 0574, 0575
- comentário técnico ou vitrine de componentes; não muda o sistema para o RH: `outros-` 0263, 0264, 0265, 0375, 0425
- cores e movimento já estão sendo tratados pelo plano de design em andamento (E055 e seguintes): `outros-` 0236, 0238, 0260, 0262, 0389
- evento não se aplica à empresa hoje: não contrata avulso, não comercializa produção rural e não há processo cadastrado: `esocial-fi-` 0061, 0250, 0253, 0254, 0288
- meta de cobertura por contagem de arquivos, sem lista de críticos; os de dinheiro entram em E084: `testes-qua-` 0051, 0052, 0298, 1240, 1246
- monitor caseiro de memória/CPU/rede/quadros por segundo no navegador: custo de bateria e manutenção sem queixa de lentidão registrada: `infra-ci-d-` 0183, 0184, 0185, 0186, 0189
- métrica de uso de produto não foi pedida pela operação e abre tratamento de dado pessoal (LGPD) sem ganho definido: `infra-ci-d-` 0053, 0138, 0139, 0140, 0263
- painel dedicado novo: os números já aparecem no Executivo, em Indicadores ou na própria tela do módulo: `relatorios-` 0146, 0149, 0150, 0151, 0280
- rollback automático (sem pessoa) e publicação gradual são arquitetura nova; a E116 entrega o manual em poucos minutos com passo a passo ensaiado: `infra-ci-d-` 0044, 0048, 0133, 0134, 0135
- sem trava no CI contra select('*') novo e contra consulta direta em tela: `banco-migr-` 0755, 0777, 1497, 1521, 1522
- tipos internos de código; sem efeito para o usuário: `outros-` 0323, 0384, 0385, 0386 · `relatorios-` 0226
- utilitário de tela sem problema relatado (área de transferência, download, impressão, foco): `outros-` 0247, 0248, 0249, 0250 · `relatorios-` 0035
- build duplicado (GitHub e Vercel) é mantido de propósito: é o check obrigatório que mede o tamanho do pacote e valida também PR do robô de dependências: `AUD-5-` 3 · `infra-ci-d-` 0943, 1200, 1309
- coleções para programadores externos: não há sistema de terceiros consumindo esta API: `outros-` 0343, 0344, 0350, 0351
- criar/alterar/excluir colaborador ou ler empresas por API externa: a API de leitura já atende os outros sistemas e escrita externa abre risco: `colaborado-` 0050, 0051, 0052, 0053
- favoritar item: sem pedido: `ui-ux-desi-` 0598, 0607, 0685, 0699
- ferramenta de documentação visual/analítica de desenvolvimento, sem efeito para o RH: `infra-ci-d-` 0107, 0108, 0109, 0158
- gate de "mesma versão de tudo" (tipos, banco, buckets, rotinas, funções) é programa próprio; as partes já reprovam separadas em db-integrity-live e no inventário semanal: `infra-ci-d-` 1145, 1146, 1173, 1390
- gates de clones, ciclos, tamanho de arquivo e non-null assertion no CI: `outros-` 0438, 0441, 0605, 0618
- mesmo CPF em duas empresas do grupo: só uma empresa real cadastrada; exige trocar 3 travas únicas do banco: `colaborado-` 0320, 0595, 0602, 0611
- painel de erros/latência por requisição além de /admin/telemetria e /admin/operacao; sem uso recorrente que o justifique: `infra-ci-d-` 0428, 0429, 1502, 1558
- reaproveitar pedaços entre os 4 workflows canônicos e tirar o projeto fixo do YAML: a repetição é uma trava proposital contra apontar para o banco errado: `infra-ci-d-` 0202, 0967, 1303, 1304
- várias lotações por colaborador: a tabela lotacoes está vazia; a lotação principal já tem tela e permissão no banco: `colaborado-` 0527, 0733, 0743, 0744
- Com motivo próprio, uma linha por item na coluna `motivo` da matriz (1.144): `AUD-12-` 2 · `AUD-13-` 2 · `AUD-15-` 3 · `AUD-16-` 4, 6 · `AUD-4-` 4 · `AUD-5-` 2 · `DP-` 0051, 0054, 0057, 0065, 0071, 0072, 0074, 0089, 0090, 0096, 0097, 0099 · `QA-` 050, 305, 306 · `VA-` 03, 09, 51, 56 · `admissao-o-` 0022, 0031, 0058, 0059, 0060, 0065, 0067, 0118, 0122 · `avaliacao--` 0006, 0007, 0008, 0014, 0019, 0057, 0077, 0114, 0115, 0183, 0226, 0236 · `banco-migr-` 0062, 0072, 0077, 0081, 0083, 0084, 0085, 0086, 0088, 0092, 0093, 0095, 0100, 0103, 0104, 0117, 0357, 0395, 0406, 0421, 0583, 0647, 0735, 0754, 0756, 0794, 1176, 1178, 1179, 1344, 1357, 1473, 1474, 1619, 1691, 1715, 1730, 1737, 1738 · `beneficios-` 0033, 0066, 0067, 0068, 0069, 0070, 0071, 0072, 0075, 0076, 0077, 0078, 0079, 0080, 0081, 0082, 0083, 0084, 0085, 0086, 0087, 0115, 0116, 0117, 0118, 0133, 0185, 0187, 0219, 0220, 0230, 0237, 0239, 0240, 0247, 0306, 0307, 0310, 0400 · `colaborado-` 0020, 0191, 0192, 0195, 0196, 0228, 0234, 0239, 0256, 0257, 0284, 0289, 0293, 0295, 0389, 0392, 0403, 0405, 0495, 0496, 0497, 0499, 0501, 0510, 0539, 0621, 0800, 0803, 0805 · `documentos-` 0010, 0044, 0052, 0057, 0068, 0070, 0072, 0073, 0075, 0082, 0090, 0095, 0106, 0107, 0193, 0224, 0265, 0266, 0269, 0270, 0329, 0396 · `edge-funct-` 0022, 0025, 0043, 0044, 0045, 0046, 0048, 0049, 0055, 0057, 0064, 0065, 0066, 0071, 0073, 0074, 0116, 0147, 0149, 0241, 0246, 0273, 0301, 0302, 0303, 0306, 0321, 0330, 0332, 0335, 0340, 0341, 0355, 0364, 0365, 0366, 0368, 0387, 0392, 0403, 0404, 0405, 0473, 0479, 0494, 0515, 0522, 0533 · `esocial-fi-` 0029, 0031, 0032, 0258, 0364, 0365, 0473, 0568, 0616, 0644 · `ferias-afa-` 0103, 0107, 0173, 0174, 0175, 0176, 0177, 0178, 0179, 0180, 0181, 0188, 0299, 0312, 0314, 0391 · `folha-paga-` 0014, 0033, 0039, 0046, 0047, 0048, 0056, 0074, 0077, 0090, 0105, 0114, 0159, 0176, 0177, 0183, 0184, 0212, 0213, 0214, 0217, 0218, 0219, 0220, 0221, 0222, 0223, 0224, 0225, 0226, 0227, 0228, 0244, 0257, 0258, 0267, 0268, 0370, 0488, 0489, 0517, 0540, 0569, 0659, 0718, 0743, 0748, 0798, 0799, 0812, 0822, 0824, 0856 · `infra-ci-d-` 0025, 0163, 0175, 0224, 0230, 0232, 0235, 0236, 0237, 0280, 0289, 0290, 0293, 0295, 0353, 0369, 0480, 0590, 0734, 0735, 0868, 0926, 0960, 0972, 1021, 1151, 1156, 1157, 1163, 1249, 1337, 1363, 1366, 1380, 1386, 1392, 1395, 1411, 1509, 1548 · `integracoe-` 0002, 0004, 0010, 0013, 0023, 0072, 0073, 0079, 0087, 0088, 0089, 0091, 0095, 0104, 0105, 0106, 0108, 0111, 0117, 0118, 0119, 0120, 0121, 0122, 0123, 0124, 0125, 0127, 0128, 0129, 0130, 0131, 0132, 0133, 0134, 0135, 0136, 0172, 0173, 0174, 0176, 0178, 0179, 0181, 0200, 0201, 0211, 0214, 0217, 0218, 0222, 0223, 0230, 0232, 0235, 0237, 0239, 0240, 0243, 0250, 0368, 0369, 0370, 0386, 0399, 0400, 0441, 0459, 0464, 0466, 0481, 0486, 0572, 0637, 0638 · `outros-` 0182, 0183, 0184, 0186, 0188, 0192, 0196, 0197, 0198, 0230, 0259, 0306, 0324, 0325, 0326, 0409, 0414, 0420, 0461, 0509, 0527, 0569, 0638, 0639, 0654, 0659, 0661, 0674, 0675, 0681, 0706, 0709, 0717, 0723, 0819 · `ponto-jorn-` 0107, 0108, 0109, 0117, 0122, 0125, 0126, 0133, 0134, 0135, 0136, 0138, 0139, 0140, 0141, 0142, 0172, 0173, 0174, 0175, 0176, 0199, 0254, 0337, 0338, 0339, 0340, 0342, 0409, 0453, 0488, 0494, 0500, 0508, 0512, 0514, 0516, 0521, 0545, 0546, 0551 · `recrutamen-` 0005, 0006, 0034, 0037, 0038, 0149, 0150, 0151 · `relatorios-` 0013, 0033, 0034, 0143, 0156, 0157, 0304, 0338, 0437, 0512 · `rescisao-d-` 0009, 0062, 0089, 0172, 0174, 0210, 0249, 0259, 0286, 0287, 0295, 0342 · `seguranca--` 0034, 0078, 0081, 0090, 0092, 0168, 0181, 0183, 0196, 0197, 0198, 0199, 0205, 0207, 0253, 0257, 0258, 0263, 0265, 0267, 0269, 0270, 0280, 0282, 0287, 0288, 0289, 0305, 0314, 0340, 0341, 0342, 0343, 0382, 0400, 0458, 0629, 0630, 0739, 0747, 0774, 0915, 0916, 0919, 0937, 0947, 0956, 0966, 0973, 0974, 0975, 1119, 1121, 1228, 1229, 1245, 1257, 1331, 1332, 1372, 1411 · `sst-saude--` 0027, 0030, 0055 · `testes-qua-` 0034, 0042, 0043, 0048, 0068, 0069, 0071, 0084, 0101, 0104, 0108, 0111, 0113, 0163, 0186, 0232, 0266, 0267, 0268, 0269, 0271, 0425, 0426, 0428, 0466, 0468, 0473, 0477, 0478, 0481, 0482, 0516, 0518, 0523, 0534, 0535, 0536, 0537, 0542, 0545, 0546, 0547, 0549, 0550, 0553, 0558, 0636, 0648, 0649, 0719, 0724, 0725, 0727, 0728, 0731, 0732, 0735, 0736, 0739, 0742, 0745, 0746, 0752, 0753, 0755, 0757, 0758, 0760, 0761, 0762, 0763, 0764, 0766, 0767, 0768, 0829, 0831, 0876, 0878, 0883, 0986, 0990, 0991, 0992, 1106, 1206, 1223, 1226, 1253, 1274, 1305, 1312, 1313, 1331, 1368, 1369, 1384, 1387, 1392, 1397, 1414, 1418, 1433, 1444, 1512, 1544, 1555, 1612, 1613, 1653, 1655, 1662, 1665, 1667, 1668, 1670, 1677, 1678, 1681, 1736, 1800, 1808, 1810, 1814, 1833, 1845, 1869, 1873, 1881, 1890, 1893, 1920, 1984, 1986, 1994, 2000, 2003, 2006, 2051, 2062 · `treinament-` 0003, 0004, 0005, 0110, 0111, 0143, 0144 · `ui-ux-desi-` 0004, 0016, 0020, 0022, 0023, 0024, 0025, 0026, 0053, 0059, 0088, 0102, 0103, 0104, 0105, 0106, 0107, 0108, 0109, 0110, 0111, 0128, 0129, 0130, 0131, 0132, 0134, 0135, 0136, 0137, 0138, 0140, 0142, 0143, 0144, 0145, 0146, 0147, 0148, 0149, 0150, 0152, 0154, 0155, 0156, 0157, 0158, 0159, 0160, 0161, 0162, 0163, 0164, 0166, 0167, 0168, 0169, 0170, 0171, 0172, 0175, 0177, 0178, 0179, 0180, 0181, 0182, 0183, 0184, 0185, 0186, 0187, 0188, 0189, 0190, 0191, 0192, 0193, 0194, 0195, 0196, 0197, 0198, 0199, 0200, 0201, 0202, 0203, 0204, 0205, 0206, 0207, 0208, 0209, 0210, 0212, 0213, 0217, 0218, 0220, 0225, 0227, 0228, 0231, 0268, 0269, 0271, 0273, 0280, 0281, 0286, 0319, 0320, 0321, 0322, 0397, 0398, 0399, 0408, 0410, 0411, 0412, 0413, 0415, 0418, 0421, 0422, 0424, 0430, 0431, 0452, 0453, 0454, 0455, 0456, 0457, 0458, 0459, 0460, 0461, 0462, 0465, 0467, 0468, 0469, 0473, 0474, 0475, 0482, 0485, 0487, 0490, 0491, 0492, 0493, 0494, 0500, 0501, 0502, 0503, 0504, 0506, 0510, 0511, 0512, 0513, 0514, 0515, 0516, 0517, 0518, 0519, 0520, 0521, 0522, 0523, 0524, 0525, 0526, 0527, 0528, 0529, 0530, 0531, 0532, 0533, 0534, 0535, 0536, 0537, 0538, 0539, 0540, 0541, 0542, 0543, 0546, 0547, 0548, 0549, 0550, 0551, 0552, 0553, 0554, 0557, 0558, 0559, 0561, 0562, 0563, 0564, 0595, 0596, 0597, 0601, 0602, 0603, 0604, 0605, 0608, 0609, 0610, 0611, 0614, 0615, 0617, 0618, 0620, 0624, 0625, 0626, 0628, 0631, 0634, 0635, 0637, 0642, 0645, 0646, 0647, 0648, 0654, 0655, 0657, 0659, 0660, 0661, 0662, 0663, 0664, 0665, 0666, 0668, 0670, 0671, 0674, 0675, 0676, 0677, 0678, 0680, 0681, 0682, 0690, 0691, 0692, 0693, 0694, 0695, 0697, 0702, 0703, 0704, 0705, 0706, 0709, 0710, 0711, 0714, 0716, 0717, 0719, 0721, 0722, 0723, 0724, 0725, 0727, 0728, 0731, 0732, 0736, 0737, 0740, 0741, 0743, 0744, 0745, 0746, 0749, 0750, 0752, 0753, 0754, 0755, 0756, 0758, 0759, 0760, 0762, 0763, 0764, 0765, 0767, 0768, 0771, 0772, 0774, 0775, 0776, 0777, 0778, 0779, 0782, 0785, 0788, 0789, 0790, 0791, 0792, 0793, 0794, 0795, 0796, 0798, 0800, 0801, 0803, 0805, 0808, 0809, 0810, 0812, 0813, 0816, 0817, 0818, 0819, 0825, 0826, 0827, 0832, 0834, 0835, 0836, 0838, 0843, 0844, 0845, 0846, 0850, 0853, 0854, 0856, 0859, 0860, 0861, 0862, 0863, 0864, 0865, 0866, 0867, 0869, 0881, 0882, 0883, 0885, 0886, 0887, 0888, 0889, 0890, 0891, 0892, 0893, 0895, 0896, 0897, 0898, 0899, 0900, 0901, 0904, 0940, 0970, 0971, 0974, 1107, 1121, 1122, 1123, 1147, 1166, 1192, 1203, 1348, 1350

## 9. Achados fora de escopo

Preencher durante a execução. Uma linha por achado; quem encontra não corrige.

| Data | Etapa em que apareceu | O que foi visto (arquivo:linha) | Efeito no negócio | Destino |
|---|---|---|---|---|
| | | | | |
